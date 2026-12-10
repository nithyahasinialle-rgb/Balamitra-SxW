const express = require("express");
const path = require("path");
const fs = require("fs");

const seed = require("./src/seedData");
const { evaluateTrajectory, getTrajectorySummary, computeWhoZScoreProxy } = require("./src/growthEngine");
const { connectTheDots, getWhatChangedSummary } = require("./src/connectDotsEngine");
const { ageMilestones, getReferralGuidance } = require("./src/speechGuidelines");
const { parseVoiceObservation } = require("./src/voiceParser");
const auth = require("./src/auth");
const { attach, restore, persist, audit } = require("./src/store");
const { istNow, istDate } = require("./src/clock");
const { migrateLegacyAge, refreshChild } = require("./src/ageClass");
const finaleSeed = require("./src/seedFinale");
const { validDate } = require("./src/maternal");

const app = express();
const PORT = process.env.PORT || 3000;
app.disable("x-powered-by");

// Basic hardening headers. The CSP only blocks framing, plugins and base-URL tricks: the existing UI uses
// inline handlers, so a strict script policy would break it.
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(self), microphone=(self), geolocation=()",
    "Content-Security-Policy": "frame-ancestors 'self'; object-src 'none'; base-uri 'self'"
  });
  next();
});

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

// In-memory runtime store seeded from SeedData (demo only: new records reset on restart)
const db = {};
const ctx = { db };

/** Load the original sample data and the finale sample data. Used at start-up and by the worker's "reset demo data". */
function initDb() {
  const today = istDate();
  const extra = finaleSeed.build(today);
  Object.assign(db, {
    children: JSON.parse(JSON.stringify(seed.children)).concat(extra.children),
    growthObservations: JSON.parse(JSON.stringify(seed.growthObservations)).concat(extra.growth),
    nutritionObservations: JSON.parse(JSON.stringify(seed.nutritionObservations)),
    developmentObservations: JSON.parse(JSON.stringify(seed.developmentObservations)),
    attendanceMap: {},
    workerFeedbackLogs: []
  });
  attach(db);
  db.mothers = extra.mothers; db.distributions = extra.distributions; db.homeVisits = extra.homeVisits;
  db.healthEvents = extra.healthEvents; db.stockReceipts = extra.stockReceipts;
  db.children.forEach((c, idx) => { db.attendanceMap[c.id] = idx !== 5 && idx !== 13; });
}
initDb();
const restored = restore(db);

/** Age is always computed from the date of birth. Legacy records that only had a typed age get an estimated DOB (flagged). */
function refreshAges() {
  const now = istNow();
  db.children.forEach((c) => { migrateLegacyAge(c, now); refreshChild(c, now); });
}
refreshAges();

app.use("/api", (req, res, next) => { req.clientOp = String(req.headers["x-client-op"] || "").slice(0, 80) || null; refreshAges(); next(); });
app.use("/api", auth.authenticate);

app.post("/api/auth/login", (req, res) => {
  const out = auth.login((req.body || {}).username, (req.body || {}).password);
  if (out && out.locked) return res.status(429).json({ error: `Too many wrong passwords. Try again in ${out.minutes} minute${out.minutes === 1 ? "" : "s"}.`, code: "LOCKED" });
  if (!out) return res.status(401).json({ error: "Wrong user ID or password." });
  audit(db, out.user, "LOGIN", "session", out.user.id, "Signed in", { via: "password" });
  res.json(out);
});
app.post("/api/auth/demo-login", (req, res) => {
  const out = auth.quickLogin((req.body || {}).role);
  if (!out) return res.status(403).json({ error: "One-tap demo sign-in is switched off. Use your user ID and password." });
  audit(db, out.user, "LOGIN", "session", out.user.id, "Signed in (demo quick login)", { via: "demo" });
  res.json(out);
});
app.get("/api/auth/options", (req, res) => res.json({ quickLogin: auth.quickEnabled, demoUsers: auth.quickEnabled ? auth.demoUsers : [] }));
app.get("/api/auth/me", (req, res) => { const u = auth.userFromReq(req); u ? res.json({ user: u }) : res.status(401).json({ error: "Please sign in.", code: "AUTH_REQUIRED" }); });
app.post("/api/auth/logout", (req, res) => { auth.logout(req); res.json({ ok: true }); });

const isTeacher = (req) => !auth.can(req.user, "children:read:all");
const TEACHER_HIDDEN = ["growthHistory", "nutritionHistory", "whoMetrics", "multiDayNutrition", "connectDots", "whatChanged", "aadhaarLast4", "fatherName", "motherName", "motherId", "enrollmentId", "latestWeightKg", "latestHeightCm", "trajectoryStatus", "trajectorySummary", "baselineNotes", "adaptiveDietPlan"];
function projectChild(c, req) {
  if (!isTeacher(req)) return c;
  const o = { ...c }; TEACHER_HIDDEN.forEach((k) => delete o[k]); return o;
}

function enrichChild(child, lang = "en") {
  const growths = db.growthObservations
    .filter((g) => g.childId === child.id)
    .sort((a, b) => b.timestampEpochMs - a.timestampEpochMs);
  const nutritions = db.nutritionObservations
    .filter((n) => n.childId === child.id)
    .sort((a, b) => b.timestampEpochMs - a.timestampEpochMs);
  const developments = db.developmentObservations
    .filter((d) => d.childId === child.id)
    .sort((a, b) => b.timestampEpochMs - a.timestampEpochMs);

  const latestG = growths[0];
  const prevG = growths[1];
  const trajectoryStatus = latestG ? evaluateTrajectory(latestG.weightKg, prevG?.weightKg ?? null) : "STABLE";
  const trajectorySummary = latestG
    ? getTrajectorySummary(latestG.weightKg, prevG?.weightKg ?? null, lang)
    : "";
  const whoMetrics = latestG
    ? computeWhoZScoreProxy(child.ageYears, latestG.weightKg, latestG.heightCm, child.ageMonths)
    : { waz: 0, haz: 0, category: "Normal" };

  // Multi-Day Nutrition Intelligence (5-Day Strip + DDS Score)
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const daysStrip = dayNames.map((d, idx) => {
    const nLog = nutritions[idx % Math.max(nutritions.length, 1)];
    const txt = (nLog?.mealDetails || "Rice, dal").toLowerCase();
    return {
      dayLabel: d,
      foods: (nLog?.mealDetails || "Rice, dal").split(",").map((s) => s.trim()).slice(0, 2),
      hasProtein: /dal|egg|chana|milk|ragi|పప్పు|గుడ్డు|दाल|अंडा/.test(txt),
      hasVegetables: /spinach|moringa|palak|greens|veg|ఆకుకూర|पालक/.test(txt),
      hasFruits: /banana|fruit|అరటి|केला/.test(txt)
    };
  });
  const hasAnyProtein = daysStrip.some((d) => d.hasProtein);
  const hasAnyVeg = daysStrip.some((d) => d.hasVegetables);
  const hasAnyFruit = daysStrip.some((d) => d.hasFruits);
  const ddsScore = 2 + (hasAnyProtein ? 1 : 0) + (hasAnyVeg ? 1 : 0) + (hasAnyFruit ? 1 : 0);
  const multiDayNutrition = {
    dietaryDiversityScore: ddsScore,
    diversityRating: ddsScore >= 4
      ? (lang === "te" ? "మంచి ఆహార వైవిధ్యం" : lang === "hi" ? "अच्छा आहार विविधता स्कोर" : lang === "kn" ? "ಉತ್ತಮ ಆಹಾರ ವೈವಿಧ್ಯ" : lang === "mr" ? "उत्तम आहार विविधता" : "Strong Dietary Diversity")
      : (lang === "te" ? "మధ్యస్థ వైవిధ్యం — ఆకుకూరలు/పండ్లు పెంచండి" : lang === "hi" ? "मध्यम विविधता — हरी सब्ज़ी/फल जोड़ें" : lang === "kn" ? "ಮಧ್ಯಮ ವೈವಿಧ್ಯ — ಸೊಪ್ಪು/ಹಣ್ಣು ಸೇರಿಸಿ" : lang === "mr" ? "मध्यम विविधता — पालेभाज्या/फळे वाढवा" : "Moderate Diversity — Add Greens & Fruit"),
    daysStrip,
    mainObservation: child.specialNeedsType
      ? (lang === "te" ? "ప్రత్యేక పోషణ ప్రణాళికతో పాటు 5-రోజుల ఆహార సమతుల్యత ట్రాక్ చేయబడింది." : lang === "hi" ? "विशेष पोषण योजना के साथ 5-दिवसीय आहार पैटर्न ट्रैक किया गया।" : lang === "kn" ? "ವಿಶೇಷ ಪೋಷಣೆ ಯೋಜನೆಯೊಂದಿಗೆ 5 ದಿನಗಳ ಆಹಾರ ಕ್ರಮ ಗಮನಿಸಲಾಗಿದೆ." : lang === "mr" ? "विशेष पोषण योजनेसह 5 दिवसांचा आहार क्रम नोंदवला." : "5-day intake tracked alongside specialized adaptive feeding pattern.")
      : (lang === "te" ? "గత 5 రోజులలో కార్బోహైడ్రేట్ మరియు ప్రోటీన్ సమతుల్యత పరిశీలించబడింది." : lang === "hi" ? "पिछले 5 दिनों में अनाज व प्रोटीन संतुलन की समीक्षा की गई।" : lang === "kn" ? "ಕಳೆದ 5 ದಿನಗಳ ಧಾನ್ಯ ಮತ್ತು ಪ್ರೋಟೀನ್ ಸಮತೋಲನ ಪರಿಶೀಲಿಸಲಾಗಿದೆ." : lang === "mr" ? "मागील 5 दिवसांतील धान्य व प्रथिने संतुलन तपासले." : "5-day longitudinal meal pattern reviewed for protein and micronutrient balance."),
    actionableSuggestion: ddsScore < 5
      ? (lang === "te" ? "ఆకుకూర పప్పు (పాలకూర/మునగ) మరియు అరటిపండును వారంలో 3 సార్లు జోడించండి." : lang === "hi" ? "सप्ताह में 3 बार पालक/सहजन दाल और केला शामिल करें।" : lang === "kn" ? "ವಾರಕ್ಕೆ 3 ಬಾರಿ ಪಾಲಕ್/ನುಗ್ಗೆ ಸೊಪ್ಪಿನ ಬೇಳೆ ಮತ್ತು ಬಾಳೆಹಣ್ಣು ಸೇರಿಸಿ." : lang === "mr" ? "आठवड्यातून 3 वेळा पालक/शेवगा डाळ आणि केळी द्या." : "Include drumstick/spinach dal and seasonal banana 3x this week to reach DDS 5/5.")
      : (lang === "te" ? "అద్భుతమైన పోషకాహార వైవిధ్యం! ఇదే మెనూను కొనసాగించండి." : lang === "hi" ? "उत्कृष्ट आहार विविधता! यही पोषण क्रम जारी रखें।" : lang === "kn" ? "ಅತ್ಯುತ್ತಮ ಆಹಾರ ವೈವಿಧ್ಯ! ಇದೇ ಆಹಾರ ಕ್ರಮ ಮುಂದುವರಿಸಿ." : lang === "mr" ? "उत्कृष्ट आहार विविधता! हाच आहार क्रम सुरू ठेवा." : "Optimal 5/5 dietary diversity achieved. Sustain current AWC & home meal mix.")
  };

  // Personalized activity routing: prioritize specialNeedsType first
  let matchedActivity = seed.activities.find(
    (a) => child.specialNeedsType && a.specialNeedsTarget === child.specialNeedsType
  );
  if (!matchedActivity) {
    matchedActivity = seed.activities.find((a) => !a.specialNeedsTarget) || seed.activities[0];
  }
  const localizedAct = matchedActivity.localized[lang] || matchedActivity.localized.en;

  return {
    ...child,
    growthHistory: growths,
    nutritionHistory: nutritions,
    developmentHistory: developments,
    latestWeightKg: latestG?.weightKg ?? null,
    latestHeightCm: latestG?.heightCm ?? null,
    trajectoryStatus,
    trajectorySummary,
    whoMetrics,
    multiDayNutrition,
    connectDots: connectTheDots(child, growths, nutritions, developments, lang),
    whatChanged: getWhatChangedSummary(child, growths, developments, lang),
    speechGuidance: getReferralGuidance(child.ageYears, lang),
    recommendedActivity: {
      id: matchedActivity.id,
      durationMinutes: matchedActivity.durationMinutes,
      domain: matchedActivity.domain,
      ...localizedAct
    }
  };
}

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    app: "Balamitra Anganwadi Co-Pilot",
    mode: "Local server with in-memory sample data" + (process.env.DATA_FILE ? " (saved to DATA_FILE)" : ""),
    persistence: process.env.DATA_FILE ? "file" : "memory",
    quickLogin: auth.quickEnabled,
    programme: require("./src/config/programme").programme.state,
    bhashiniKeyStatus: process.env.BHASHINI_API_KEY ? "configured" : "key not set"
  });
});

app.get("/api/state", (req, res) => {
  const lang = ["en", "te", "hi", "kn", "mr"].includes(req.query.lang) ? req.query.lang : "en";
  let visible = db.children.filter((c) => c.ageCategory !== "ABOVE_6Y" || !isTeacher(req));
  if (isTeacher(req)) visible = db.children.filter((c) => c.ageCategory === "CHILD_3_6Y");
  const enrichedChildren = visible.map((c) => projectChild(enrichChild(c, lang), req));
  const attendanceMap = {}; visible.forEach((c) => (attendanceMap[c.id] = db.attendanceMap[c.id]));
  res.json({
    user: req.user,
    children: enrichedChildren,
    attendanceMap,
    speechMilestones: ageMilestones,
    workerFeedbackLogs: isTeacher(req) ? [] : db.workerFeedbackLogs.slice(-10)
  });
});

app.post("/api/voice/parse", auth.need("children:write"), (req, res) => {
  const { spokenText } = req.body || {};
  if (!spokenText || !spokenText.trim()) {
    return res.status(400).json({ error: "No voice transcript provided." });
  }
  const parsed = parseVoiceObservation(spokenText, db.children);
  res.json({ parsed });
});

app.post("/api/observations", auth.need("children:write"), (req, res) => {
  const { childId, name, ageYears, weightKg, heightCm, mealDetails, observationText, rawSpeech, hadIllness, needsFollowUp, domain } = req.body || {};
  const now = Date.now();
  let targetChild = db.children.find((c) => c.id === childId);

  if (!targetChild && name) {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    targetChild = {
      id: `child_${name.toLowerCase().replace(/[^a-z]/g, "")}_${suffix}`,
      name,
      ageYears: Number(ageYears) || 3,
      gender: "M",
      preferredLanguage: "te",
      baselineNotes: observationText || "Enrolled via voice intake.",
      fatherName: "Sri Guardian",
      motherName: "Smt. Guardian",
      enrollmentId: `ICDS-TG-BCH-2026-${suffix}`,
      createdAtEpochMs: now,
      villageWard: "Bachupally Ward-1",
      aadhaarLast4: String(suffix),
      specialNeedsType: null,
      specialNeedsTitle: null,
      adaptiveDietPlan: null
    };
    db.children.unshift(targetChild);
    db.attendanceMap[targetChild.id] = true;
  }

  if (!targetChild) {
    return res.status(400).json({ error: "Please select or name a child." });
  }

  if (weightKg) {
    db.growthObservations.push({
      id: db.growthObservations.length + 1,
      childId: targetChild.id,
      timestampEpochMs: now,
      weightKg: Number(weightKg),
      heightCm: heightCm ? Number(heightCm) : null,
      notes: "Recorded via Voice Intake"
    });
  }

  if (mealDetails) {
    db.nutritionObservations.push({
      id: db.nutritionObservations.length + 1,
      childId: targetChild.id,
      timestampEpochMs: now,
      mealDetails,
      appetiteNotes: hadIllness ? "Reported low appetite / illness" : "Recorded via voice",
      hadIllness: Boolean(hadIllness)
    });
  }

  if (observationText) {
    db.developmentObservations.push({
      id: db.developmentObservations.length + 1,
      childId: targetChild.id,
      timestampEpochMs: now,
      domain: domain || "COGNITIVE",
      observationText,
      needsFollowUp: Boolean(needsFollowUp),
      rawWorkerSpeech: rawSpeech || observationText
    });
  }

  res.json({ ok: true, childId: targetChild.id, childName: targetChild.name });
});

app.post("/api/children", auth.need("children:write"), (req, res) => {
  const { name, ageYears, dob, gender, fatherName, motherName, villageWard, weightKg, heightCm, notes } = req.body || {};
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ error: "Child name is required." });
  }
  if (name.trim().length > 100) return res.status(400).json({ error: "Child name is too long (100 characters at most)." });
  // Age comes from a real date of birth. A typed age is only the older fallback and must be a believable number.
  if (dob != null && dob !== "" && !validDate(dob)) return res.status(400).json({ error: "Date of birth must be a real date that is not in the future." });
  const hasDob = typeof dob === "string" && dob !== "";
  const typedAge = ageYears === undefined || ageYears === null || ageYears === "" ? null : Number(ageYears);
  if (!hasDob) {
    if (typedAge === null) return res.status(400).json({ error: "Give the date of birth (or at least an age in years)." });
    if (!Number.isFinite(typedAge) || typedAge < 0 || typedAge > 6) return res.status(400).json({ error: "Age must be between 0 and 6 years." });
  }
  // Admission measurements are checked the same way as the growth form, and are never turned into a made-up number.
  const hasW = weightKg !== undefined && weightKg !== null && weightKg !== "";
  const hasH = heightCm !== undefined && heightCm !== null && heightCm !== "";
  if (hasW && !(Number(weightKg) >= 1.5 && Number(weightKg) <= 35)) return res.status(400).json({ error: "Weight must be a number between 1.5 and 35 kg." });
  if (hasH && !(Number(heightCm) >= 40 && Number(heightCm) <= 140)) return res.status(400).json({ error: "Height must be a number between 40 and 140 cm." });
  const key = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
  const same = hasDob && !(req.body || {}).allowDuplicate && db.children.find((c) => c.dob === dob && key(c.name) === key(name));
  if (same) return res.status(409).json({ error: `${same.name} (born ${dob}) is already enrolled. Nothing was added.`, code: "DUPLICATE_CHILD", existing: { id: same.id, name: same.name } });
  const now = Date.now();
  let suffix = Math.floor(1000 + Math.random() * 9000);
  while (db.children.some((c) => c.enrollmentId.endsWith("-" + suffix))) suffix = Math.floor(1000 + Math.random() * 9000);
  const newChild = {
    id: `child_${name.toLowerCase().replace(/[^a-z]/g, "")}_${suffix}`,
    name: name.trim(),
    ageYears: typedAge === null ? 3 : typedAge,
    dob: dob || undefined,
    gender: gender === "F" ? "F" : "M",
    preferredLanguage: "te",
    baselineNotes: notes || "Newly enrolled at Bachupally Anganwadi Centre.",
    fatherName: fatherName || "Sri Guardian",
    motherName: motherName || "Smt. Guardian",
    enrollmentId: `ICDS-TG-BCH-2026-${suffix}`,
    createdAtEpochMs: now,
    villageWard: villageWard || "Bachupally Ward-1",
    aadhaarLast4: String(suffix),
    specialNeedsType: null,
    specialNeedsTitle: null,
    adaptiveDietPlan: null
  };
  if (hasDob) {
    if (dob > istDate()) return res.status(400).json({ error: "Date of birth must be a real date that is not in the future." });
  }
  migrateLegacyAge(newChild, istNow()); refreshChild(newChild, istNow());
  if (newChild.ageCategory === "ABOVE_6Y") return res.status(400).json({ error: "This child is older than the Anganwadi age range (6 years). Please check the date of birth." });
  db.children.unshift(newChild);
  db.attendanceMap[newChild.id] = true;
  audit(db, req.user, "CHILD_REGISTER", "child", newChild.id, `Registered ${newChild.name} (${newChild.ageLabel}, ${newChild.ageCategoryLabel})${newChild.dobEstimated ? ", date of birth estimated" : ""}`, { via: "form", clientOp: req.clientOp });
  persist(db);

  if (weightKg) {
    db.growthObservations.push({
      id: db.growthObservations.length + 1,
      childId: newChild.id,
      timestampEpochMs: now,
      weightKg: Number(weightKg),
      heightCm: heightCm ? Number(heightCm) : null,
      notes: "Baseline admission measurement"
    });
  }

  res.json({ ok: true, child: newChild, ageCategory: newChild.ageCategory, ageLabel: newChild.ageLabel, dobEstimated: !!newChild.dobEstimated });
});

app.post("/api/attendance/toggle", auth.need("attendance:write"), (req, res) => {
  const { childId } = req.body || {};
  const tgt = db.children.find((c) => c.id === childId);
  if (tgt && isTeacher(req) && tgt.ageCategory !== "CHILD_3_6Y") return res.status(403).json({ error: "Your role cannot change this child's attendance.", code: "FORBIDDEN" });
  if (childId && childId in db.attendanceMap) {
    db.attendanceMap[childId] = !db.attendanceMap[childId];
  }
  persist(db);
  res.json({ attendanceMap: db.attendanceMap });
});

app.post("/api/attendance/mark-all", auth.need("attendance:write"), (req, res) => {
  db.children.forEach((c) => { if (!isTeacher(req) || c.ageCategory === "CHILD_3_6Y") db.attendanceMap[c.id] = true; });
  persist(db);
  res.json({ attendanceMap: db.attendanceMap });
});

app.post("/api/activity-feedback", (req, res) => {
  const { childId, activityId, decision, notes } = req.body || {};
  db.workerFeedbackLogs.push({
    timestamp: Date.now(),
    childId,
    activityId,
    decision,
    notes: notes || ""
  });
  res.json({ ok: true });
});

app.post("/api/reobserve", auth.need("learning:write", "children:write"), (req, res) => {
  const { childId, activityTitle, outcome, notes } = req.body || {};
  if (!childId) return res.status(400).json({ error: "Missing childId" });
  const rc = db.children.find((c) => c.id === childId);
  if (rc && isTeacher(req) && rc.ageCategory !== "CHILD_3_6Y") return res.status(403).json({ error: "Your role cannot record for this child.", code: "FORBIDDEN" });
  const now = Date.now();
  const outcomeLabel =
    outcome === "COMPLETED_EASILY"
      ? "Completed Easily"
      : outcome === "NEEDED_HELP"
        ? "Needed Gentle Scaffolding"
        : "Disengaged / Fatigued";
  db.developmentObservations.push({
    id: db.developmentObservations.length + 1,
    childId,
    timestampEpochMs: now,
    domain: "COGNITIVE",
    observationText: `Post-Activity (${activityTitle || "ECD"}): ${outcomeLabel}. ${notes || ""}`.trim(),
    needsFollowUp: outcome !== "COMPLETED_EASILY",
    rawWorkerSpeech: notes || null
  });
  res.json({ ok: true });
});

/** CSV cell: quotes doubled, and a leading = + - @ (or tab/CR) is defused so a spreadsheet never runs it as a formula. */
function csvCell(v) {
  let s = String(v == null ? "" : v).replace(/[\r\n]+/g, " ");
  if (/^[=+\-@\t]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
app.get("/api/poshan-csv", auth.need("csv:export"), (req, res) => {
  const header = "Beneficiary_ID,Child_Name,Age_Months,Gender,Father_Name,Mother_Name,Aadhaar_Last4,Weight_Kg,Height_Cm,Growth_Category,THR_Given,Meal_Provided,Sync_Status";
  const rows = db.children.filter((c) => c.ageCategory !== "ABOVE_6Y").map((c) => {
    const latestG = db.growthObservations
      .filter((g) => g.childId === c.id)
      .sort((a, b) => b.timestampEpochMs - a.timestampEpochMs)[0];
    // No measurement on record means blank cells, never a made-up placeholder weight or height.
    const w = latestG && latestG.weightKg != null ? latestG.weightKg : "";
    const h = latestG && latestG.heightCm ? latestG.heightCm : "";
    const who = w === "" ? { category: "Not measured" } : computeWhoZScoreProxy(c.ageYears, w, h || null, c.ageMonths);
    const thr = c.ageCategory === "CHILD_6M_3Y" ? "Yes" : "No";
    const hcm = c.ageCategory === "CHILD_3_6Y" ? "Yes" : "No";
    return `${csvCell(c.enrollmentId)},${csvCell(c.name)},${c.ageMonths},${c.gender === "F" ? "Female" : "Male"},${csvCell(c.fatherName)},${csvCell(c.motherName)},${csvCell(c.aadhaarLast4)},${w},${h},${who.category},${thr},${hcm},Verified`;
  });
  res.type("text/csv").send([header, ...rows].join("\n"));
});

app.post("/api/admin/reset", auth.need("admin:reset"), (req, res) => {
  initDb(); refreshAges(); persist(db);
  audit(db, req.user, "RESET_DEMO_DATA", "system", "db", "Sample data reloaded");
  res.json({ ok: true });
});

require("./src/maternal").mount(app, ctx);
require("./src/records").mount(app, ctx);
require("./src/visual").mount(app, ctx);
require("./src/media").mount(app, ctx);
require("./src/registers").mount(app, ctx);
require("./src/commands").mount(app, ctx);

app.use("/api", (req, res) => res.status(404).json({ error: "Unknown API route." }));
// Errors are answered as short JSON. Stack traces and file paths stay in the server log.
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  const msg = err.type === "entity.too.large" ? "That upload is too large." : err.type === "entity.parse.failed" ? "The request was not valid JSON." : status >= 500 ? "Something went wrong on the server." : "The request could not be processed.";
  res.status(status).json({ error: msg });
});

if (require.main === module) app.listen(PORT, () => {
  console.log(`Balamitra Anganwadi Co-Pilot running on http://localhost:${PORT}`);
});

module.exports = { app, db, ctx, initDb, refreshAges };
