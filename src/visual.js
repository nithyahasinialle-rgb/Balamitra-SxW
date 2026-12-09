/**
 * AI-assisted VISUAL OBSERVATION and referral support. It is not diagnosis.
 *
 * What it does: reference library, photo capture, an honest image-quality gate, a structured observation checklist,
 * consent, an audit trail and routing to ANM/PHC referral. What it does not do: name conditions, infer anything
 * genetic from a face, give probabilities, or treat "nothing ticked" as proof of health.
 * Illustrations are original line schematics made for this project (not copied from any textbook).
 */
const express = require("express");
const { need } = require("./auth");
const { nextId, audit, persist } = require("./store");
const { makeReferral } = require("./maternal");
const { analyse } = require("./visualModel");
const { istDate } = require("./clock");

const svg = (inner) => `<svg viewBox="0 0 120 90" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Schematic illustration">${inner}</svg>`;

const CATEGORIES = [
  { id: "EYES", title: "Eyes", intro: "Look at the eyes, lids and the area around them in good light.",
    photo: "Photograph both eyes together from the front at the child's eye level. Keep the face evenly lit. No flash.",
    svg: svg('<path d="M10 45 Q60 8 110 45 Q60 82 10 45Z"/><circle cx="60" cy="45" r="17"/><circle cx="60" cy="45" r="6" fill="currentColor"/>'),
    features: [{ id: "redness_discharge", label: "Redness, watering or discharge" }, { id: "eyes_not_aligned", label: "Eyes do not look aligned with each other" }, { id: "cloudy_pupil", label: "White or cloudy look in the dark centre" }, { id: "lid_droop_swelling", label: "Drooping or swollen eyelid" }, { id: "eye_injury", label: "Injury or sudden swelling around the eye", urgent: true }],
    ageNote: "Eyes can look slightly misaligned in very young infants. Note it anyway and let the health worker decide." },
  { id: "HEAD", title: "Head shape", intro: "Look at the shape of the head from the front, side and above.",
    photo: "Take one photo from above and one from the side with hair pulled back. Keep the child still and the head level.",
    svg: svg('<ellipse cx="60" cy="45" rx="30" ry="36"/><path d="M30 45 Q26 45 26 52 Q26 58 31 58 M90 45 Q94 45 94 52 Q94 58 89 58"/>'),
    features: [{ id: "flat_side", label: "One side looks flatter than the other" }, { id: "size_concern", label: "Head looks unusually large or small for the age (measurement needed by health staff)" }, { id: "soft_spot", label: "Soft spot on top looks bulging or sunken" }, { id: "swelling_lump", label: "Lump or swelling on the head" }],
    ageNote: "A soft spot is normal in young infants. Only note it if it looks bulging or sunken." },
  { id: "TONGUE", title: "Tongue appearance and colour", intro: "Look at the tongue and mouth with the child's mouth open, in good light.",
    photo: "Ask the child to open the mouth and stick the tongue out gently. Use daylight. Never force the mouth open.",
    svg: svg('<path d="M20 28 Q60 8 100 28 Q96 80 60 84 Q24 80 20 28Z"/><path d="M42 44 Q60 38 78 44 Q78 70 60 72 Q42 70 42 44Z"/><path d="M60 44 L60 66"/>'),
    features: [{ id: "colour_change", label: "Colour looks unusually pale, red or dark" }, { id: "white_patches", label: "White patches or thick coating" }, { id: "sores_cracks", label: "Sores, cracks or swelling" }, { id: "bluish", label: "Bluish colour of tongue or lips", urgent: true }],
    ageNote: "Many babies have a thin white milk coating. Note thick patches that do not wipe off." },
  { id: "FACE", title: "Facial characteristics needing professional assessment", intro: "Describe only what you can see, such as swelling or one side moving differently. Do not name a condition.",
    photo: "Photograph the face from the front with a neutral expression, evenly lit, hair off the face.",
    svg: svg('<circle cx="60" cy="45" r="34"/><circle cx="47" cy="40" r="3" fill="currentColor"/><circle cx="73" cy="40" r="3" fill="currentColor"/><path d="M46 58 Q60 68 74 58"/>'),
    features: [{ id: "face_swelling", label: "Swelling of the face" }, { id: "one_side_different", label: "One side of the face moves or looks different when smiling or crying" }, { id: "droop", label: "Drooping on one side" }, { id: "lip_mouth", label: "Opening or difference in the lip or mouth" }],
    ageNote: "Balamitra never infers a syndrome or genetic condition from a face. If anything worries you, ask the ANM." },
  { id: "NAILS", title: "Nail abnormalities", intro: "Look at the fingernails and toenails and the skin around them.",
    photo: "Place the hand flat on a plain background. Photograph all fingers together, then the thumb, in daylight.",
    svg: svg('<rect x="40" y="10" width="40" height="70" rx="18"/><path d="M48 20 Q60 12 72 20 L72 40 L48 40Z"/>'),
    features: [{ id: "pale", label: "Nails look very pale" }, { id: "curved_up", label: "Nails curve upwards like a spoon" }, { id: "pitting_ridges", label: "Pits, ridges or lines" }, { id: "thick_discoloured", label: "Thick or discoloured nails" }, { id: "swelling_pus", label: "Swelling or pus around the nail" }],
    ageNote: "Nail biting and small injuries are common. Note only marks that look new or are spreading." },
  { id: "LEGS", title: "Bone arrangement and leg orientation", intro: "Look at the legs while the child stands, with feet together and the child relaxed.",
    photo: "Photograph the child standing, from the front and the side, in light clothing, full body in frame.",
    svg: svg('<path d="M46 8 Q40 45 46 82"/><path d="M74 8 Q80 45 74 82"/><circle cx="43" cy="45" r="5"/><circle cx="77" cy="45" r="5"/>'),
    features: [{ id: "bowing", label: "Legs curve outwards at the knees" }, { id: "knock_knees", label: "Knees touch but ankles stay apart" }, { id: "feet_turn", label: "Feet turn clearly inwards or outwards" }, { id: "one_sided", label: "One leg looks different from the other" }, { id: "joint_swelling", label: "Swelling at wrists, knees or ankles" }],
    ageNote: "Mild leg bowing is common in toddlers. Note it if it is marked, one-sided or getting worse." },
  { id: "SPINE", title: "Spinal appearance", intro: "Look at the child's back while standing and while bending forward.",
    photo: "Photograph the bare back from behind, standing straight, then bending forward. Keep the child's privacy and a guardian present.",
    svg: svg('<path d="M60 8 L60 82"/><circle cx="60" cy="20" r="4"/><circle cx="60" cy="36" r="4"/><circle cx="60" cy="52" r="4"/><circle cx="60" cy="68" r="4"/><path d="M30 24 L90 24"/>'),
    features: [{ id: "curve", label: "A curve of the back is visible" }, { id: "shoulder_hip", label: "One shoulder or hip looks higher" }, { id: "hump", label: "A hump or lump on the back" }, { id: "base_mark", label: "Patch of hair, dimple or swelling at the base of the spine" }],
    ageNote: "Ask a guardian to be present and keep the child covered except for the back." },
  { id: "SKIN", title: "Skin lesions and visible skin conditions", intro: "Look at any rash, patch, sore or mark on the skin.",
    photo: "Photograph the area from about 20 cm in daylight, with a coin or pen next to it for size. Take one wider photo too.",
    svg: svg('<rect x="20" y="10" width="80" height="70" rx="10"/><circle cx="45" cy="35" r="6"/><circle cx="70" cy="48" r="8"/><circle cx="55" cy="62" r="4"/>'),
    features: [{ id: "rash", label: "Rash or red patches" }, { id: "sore_pus", label: "Open sore or pus" }, { id: "pale_patches", label: "Pale or white patches" }, { id: "scaly", label: "Scaly or itchy patches" }, { id: "unexplained_marks", label: "Bruises or marks the worker cannot explain", urgent: true }],
    ageNote: "If you worry that a child may have been hurt, follow the child protection process and call Childline 1098." }
];

const REFER_TEXT = "Share this record with the ANM or the PHC medical officer for professional assessment.";
const URGENT_TEXT = "Some of what you noted may need urgent care. Do not wait: take the child to the nearest health facility or call 108.";

// Image-quality thresholds, computed in the browser. They check usability only, not health.
const QUALITY = { minShortSide: 480, brightness: [50, 210], minSharpness: 60 };

function evaluateQuality(m) {
  const reasons = [];
  if (!m || typeof m !== "object") return { ok: false, reasons: ["No quality check was run on this photo."], metrics: null };
  const short = Math.min(Number(m.width) || 0, Number(m.height) || 0);
  if (short < QUALITY.minShortSide) reasons.push(`Photo is too small (${short}px). Move closer or use the camera.`);
  const b = Number(m.brightness);
  if (!(b >= QUALITY.brightness[0])) reasons.push("Photo is too dark. Move to daylight or a brighter spot.");
  else if (b > QUALITY.brightness[1]) reasons.push("Photo is too bright or washed out. Avoid flash and direct glare.");
  if (!(Number(m.sharpness) >= QUALITY.minSharpness)) reasons.push("Photo looks blurry. Hold the phone steady and tap to focus.");
  return { ok: reasons.length === 0, reasons, metrics: { width: m.width, height: m.height, brightness: Math.round(b), sharpness: Math.round(Number(m.sharpness)), computedOn: "device (browser)" }, thresholds: QUALITY };
}

const OUTCOMES = {
  NO_OBVIOUS_CONCERN: "No obvious visual concern identified in this image",
  FEATURE_NEEDS_PROFESSIONAL_ASSESSMENT: "Visible feature requiring professional assessment",
  IMAGE_QUALITY_INSUFFICIENT: "Image quality insufficient for assessment",
  UNABLE_TO_DETERMINE: "Unable to determine reliably"
};

function mount(app, ctx) {
  const { db } = ctx;
  const r = express.Router();

  r.get("/visual/library", need("visual:read"), (req, res) => res.json({
    disclaimer: "Observation support only. Not a diagnosis. Balamitra does not name conditions from photographs, does not infer genetic conditions from faces, and does not give probabilities.",
    illustrationsLicence: "Original line schematics made for this project, released under CC0. They show where to look, not what a condition looks like.",
    model: { enabled: false, note: "No clinically validated image-analysis model is enabled." },
    quality: QUALITY,
    categories: CATEGORIES
  }));

  r.post("/visual/observations", need("visual:write"), async (req, res) => {
    const b = req.body || {};
    const steps = [];
    const child = db.children.find((c) => c.id === b.childId);
    if (!child) return res.status(400).json({ error: "Select a child first." });
    steps.push({ step: "Child selected", detail: child.name });
    steps.push({ step: "Age retrieved from date of birth", detail: `${child.ageLabel} (${child.ageCategoryLabel})` });
    const cat = CATEGORIES.find((c) => c.id === b.category);
    if (!cat) return res.status(400).json({ error: "Choose an observation category." });
    steps.push({ step: "Category selected", detail: cat.title });
    const consent = b.consent || {};
    if (!consent.given || !String(consent.by || "").trim()) return res.status(400).json({ error: "Parent or guardian consent is required before a photo is stored. Record who gave it." });
    const img = String(b.imageDataUrl || "");
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(img);
    if (!m) return res.status(400).json({ error: "Attach a JPEG, PNG or WebP photo." });
    const bytes = Math.floor((m[2].length * 3) / 4);
    if (bytes > 900 * 1024) return res.status(413).json({ error: "Photo is too large. It was not saved." });
    steps.push({ step: "Photo received", detail: `${Math.round(bytes / 1024)} KB` });

    const quality = evaluateQuality(b.metrics);
    steps.push({ step: "Image quality checked", detail: quality.ok ? "Suitable" : quality.reasons.join(" ") });
    const model = await analyse({ imageDataUrl: img, category: cat.id, ageMonths: child.ageMonths });
    steps.push({ step: "Automated image model", detail: model.available ? model.name : "Not enabled (no clinically validated model)" });

    const ticked = [...new Set(Array.isArray(b.features) ? b.features : [])].filter((f) => cat.features.some((x) => x.id === f));
    const urgent = ticked.some((f) => (cat.features.find((x) => x.id === f) || {}).urgent);
    let outcome;
    if (!quality.ok) outcome = "IMAGE_QUALITY_INSUFFICIENT";
    else if (b.assessment === "UNSURE") outcome = "UNABLE_TO_DETERMINE";
    else if (ticked.length) outcome = "FEATURE_NEEDS_PROFESSIONAL_ASSESSMENT";
    else outcome = "NO_OBVIOUS_CONCERN";
    steps.push({ step: "Worker's structured observation", detail: ticked.length ? `${ticked.length} feature(s) noted` : b.assessment === "UNSURE" ? "Worker unsure" : "Nothing noted" });

    const id = nextId("vis");
    let referral = null;
    if (outcome === "FEATURE_NEEDS_PROFESSIONAL_ASSESSMENT") {
      referral = makeReferral(db, req.user, { subjectType: "CHILD", subjectId: child.id, reason: `Visual observation (${cat.title}): ${ticked.map((f) => cat.features.find((x) => x.id === f).label).join("; ")}`, source: "VISUAL_OBSERVATION", observationId: id, referredTo: b.referredTo || "ANM", urgent });
      steps.push({ step: "Referral created", detail: `Open referral to ${referral.referredTo}${urgent ? " (urgent)" : ""}` });
    }
    db.visualImages[id] = img;
    const rec = {
      id, childId: child.id, childName: child.name, ageMonthsAtCapture: child.ageMonths, ageCategory: child.ageCategory, category: cat.id, categoryTitle: cat.title,
      features: ticked, featureLabels: ticked.map((f) => cat.features.find((x) => x.id === f).label), assessment: b.assessment || (ticked.length ? "FEATURES" : "NONE"),
      workerNote: String(b.note || "").slice(0, 500), quality, model: { enabled: model.available, note: model.note || null },
      outcome, outcomeLabel: OUTCOMES[outcome], urgent, referralId: referral ? referral.id : null,
      consent: { given: true, by: String(consent.by).slice(0, 80), method: consent.method || "verbal", at: new Date().toISOString() },
      imageStored: true, createdBy: req.user.id, createdAt: new Date().toISOString(), date: istDate()
    };
    db.visualObservations.push(rec);
    audit(db, req.user, "VISUAL_OBSERVATION", "visual_observation", id, `${cat.title} for ${child.name}: ${OUTCOMES[outcome]}`, { via: b.via, clientOp: req.clientOp });
    persist(db);
    steps.push({ step: "Observation recorded", detail: id });
    res.json({
      ok: true, observation: rec, steps,
      guidance: outcome === "FEATURE_NEEDS_PROFESSIONAL_ASSESSMENT" ? (urgent ? URGENT_TEXT : REFER_TEXT)
        : outcome === "IMAGE_QUALITY_INSUFFICIENT" ? "Retake the photo using the tips above."
        : outcome === "UNABLE_TO_DETERMINE" ? "If you are still unsure, ask the ANM to look. A missed feature is not ruled out."
        : "No obvious visual concern was noted. This does not mean the child is healthy. Continue regular checks and ask the ANM if you are worried.",
      referral
    });
  });

  r.get("/visual/observations", need("visual:read"), (req, res) => {
    let rows = db.visualObservations;
    if (req.query.childId) rows = rows.filter((o) => o.childId === req.query.childId);
    res.json({ observations: rows.slice().reverse() });
  });
  r.get("/visual/observations/:id/image", need("visual:read"), (req, res) => {
    const img = db.visualImages[req.params.id];
    if (!img) return res.status(404).json({ error: "Photo not available (it may have been deleted after consent was withdrawn)." });
    audit(db, req.user, "VISUAL_IMAGE_VIEW", "visual_observation", req.params.id, "Photo viewed");
    res.json({ imageDataUrl: img });
  });
  r.post("/visual/observations/:id/withdraw-consent", need("visual:write"), (req, res) => {
    const o = db.visualObservations.find((x) => x.id === req.params.id);
    if (!o) return res.status(404).json({ error: "Not found." });
    delete db.visualImages[o.id]; o.imageStored = false; o.consent.withdrawnAt = new Date().toISOString();
    audit(db, req.user, "VISUAL_CONSENT_WITHDRAWN", "visual_observation", o.id, "Consent withdrawn, photo deleted");
    persist(db);
    res.json({ ok: true });
  });
  app.use("/api", r);
}

module.exports = { mount, CATEGORIES, OUTCOMES, evaluateQuality, QUALITY };
