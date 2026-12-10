/**
 * Digital registers, the daily task assistant and the monthly report.
 *
 * ENTER ONCE. UPDATE EVERYWHERE: nothing here stores data of its own. Every register is a VIEW computed from the
 * same records the forms and voice commands write, so a single entry shows up in the profile, the register, the
 * stock count and the monthly report together.
 *
 * Honesty note: only some of these mirror real statutory registers (for example the child and attendance registers
 * and the Poshan Tracker export). The others (referral, stock, visual observation) are Balamitra working registers
 * modelled on typical Anganwadi record-keeping. They are not claimed to be mandatory government registers.
 */
const express = require("express");
const { need, can } = require("./auth");
const { istDate, addDays, daysBetween } = require("./clock");
const { programme } = require("./config/programme");
const { motherStatus } = require("./ageClass");
const { computeWhoZScoreProxy } = require("./growthEngine");
const { decorateMother, stockSnapshot, issuesOf, groupMembers } = require("./maternal");

const NOTE_STATUTORY = "Modelled on the usual Anganwadi register layout. Not every register here is a separate mandatory government register.";
const NOTE_WORKING = "A Balamitra working register built from the same records. It is not claimed to be a mandatory government register.";

const ITEM_LABEL = { HOT_MEAL: "Hot cooked meal", EGG: "Egg", MILK: "Milk", THR: "Take-home ration" };
const KIND_LABEL = { ANC_VISIT: "Antenatal visit", ANM_VISIT: "ANM visit", HEALTH_CHECKUP: "Health check-up", IMMUNISATION: "Immunisation", REFERRAL: "Referral" };
const OUTCOME_LABEL = {
  NO_OBVIOUS_CONCERN: "No obvious visual concern identified in this image",
  FEATURE_NEEDS_PROFESSIONAL_ASSESSMENT: "Visible feature requiring professional assessment",
  IMAGE_QUALITY_INSUFFICIENT: "Image quality insufficient for assessment",
  UNABLE_TO_DETERMINE: "Unable to determine reliably"
};
const SOURCE_LABEL = { VISUAL_OBSERVATION: "Visual observation", HEALTH_COORDINATION: "Health coordination", MANUAL: "Worker", TEACHER_CONCERN: "Teacher concern", GROWTH: "Growth", SPEECH: "Speech screener" };

const dateOf = (ms) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

function whoName(db, type, id) {
  if (type === "MOTHER") { const m = db.mothers.find((x) => x.id === id); return m ? m.name : id; }
  const c = db.children.find((x) => x.id === id); return c ? c.name : id;
}

function latestGrowth(db, childId) {
  return db.growthObservations.filter((g) => g.childId === childId).sort((a, b) => b.timestampEpochMs - a.timestampEpochMs)[0] || null;
}

function registerDefs(ctx, user, today) {
  const { db } = ctx;
  const now = new Date(today + "T12:00:00");
  const cutoff = addDays(today, -programme.growthIntervalDays);
  const mothers = db.mothers.map((m) => decorateMother(db, m, today));
  const isTeacher = !can(user, "children:read:all");
  const kids = isTeacher ? db.children.filter((c) => c.ageCategory === "CHILD_3_6Y") : db.children;

  return {
    pregnancy: () => ({ title: "Pregnancy beneficiary register", note: NOTE_STATUTORY, sensitive: true,
      columns: [["name", "Name"], ["age", "Age"], ["village", "Village / ward"], ["registrationDate", "Registered"], ["edd", "Expected delivery"], ["eddInDays", "Days to EDD"], ["lastHomeVisit", "Last home visit"], ["missing", "Missing details"]],
      rows: mothers.filter((m) => m.status === "PREGNANT").map((m) => ({ id: m.id, name: m.name, age: m.age ?? "", village: m.village || "", registrationDate: m.registrationDate, edd: m.currentPregnancy.edd || "", eddInDays: m.eddInDays ?? "", lastHomeVisit: m.lastHomeVisit || "none yet", missing: (m.incomplete || []).join(", "), flag: m.visitDue ? "visit due" : "" })) }),
    lactating: () => ({ title: "Lactating mother register", note: NOTE_STATUTORY, sensitive: true,
      columns: [["name", "Name"], ["age", "Age"], ["birthDate", "Delivery date"], ["baby", "Baby"], ["lastHomeVisit", "Last home visit"], ["supportEnds", "Support until"]],
      rows: mothers.filter((m) => m.status === "LACTATING").map((m) => { const last = m.pregnancies[m.pregnancies.length - 1]; const end = new Date(last.birthDate + "T12:00:00"); end.setMonth(end.getMonth() + programme.lactatingSupportMonths); return { id: m.id, name: m.name, age: m.age ?? "", birthDate: last.birthDate, baby: m.linkedChildren.map((c) => c.name).join(", "), lastHomeVisit: m.lastHomeVisit || "none yet", supportEnds: istDate(end), flag: m.visitDue ? "visit due" : "" }; }) }),
    children: () => ({ title: "Child beneficiary register", note: NOTE_STATUTORY, sensitive: !isTeacher,
      columns: isTeacher ? [["name", "Name"], ["gender", "Sex"], ["dob", "Date of birth"], ["age", "Age"], ["category", "Age group"]] : [["name", "Name"], ["gender", "Sex"], ["dob", "Date of birth"], ["age", "Age"], ["category", "Age group"], ["mother", "Mother"], ["lastWeight", "Last weight (kg)"], ["lastMeasured", "Measured on"], ["dobNote", "Date of birth"]],
      rows: kids.map((c) => { const g = latestGrowth(db, c.id); return { id: c.id, name: c.name, gender: c.gender, dob: c.dob, age: c.ageLabel, category: c.ageCategoryLabel, ...(isTeacher ? {} : { mother: c.motherName || "", lastWeight: g ? g.weightKg : "", lastMeasured: g ? dateOf(g.timestampEpochMs) : "", dobNote: c.dobEstimated ? "estimated, please confirm" : "" }) }; }) }),
    distribution: () => ({ title: "Nutrition distribution register", note: NOTE_STATUTORY,
      columns: [["date", "Date"], ["group", "Group"], ["items", "Items"], ["served", "Served"], ["absent", "Absent / missed"], ["mode", "Entry"], ["by", "Recorded by"]],
      rows: db.distributions.filter((d) => !d.superseded).sort((a, b) => (a.date < b.date ? 1 : -1)).map((d) => ({ id: d.id, date: d.date, group: programme.distribution[d.group].label, items: d.items.map((i) => ITEM_LABEL[i]).join(", "), served: d.served, absent: d.absent, mode: d.mode === "PER_BENEFICIARY" ? "named" : "headcount only", by: d.by })) }),
    attendance: () => ({ title: "Attendance register (today)", note: NOTE_STATUTORY,
      columns: [["name", "Name"], ["category", "Age group"], ["today", "Today"]],
      rows: kids.map((c) => ({ id: c.id, name: c.name, category: c.ageCategoryLabel, today: db.attendanceMap[c.id] === false ? "Absent" : "Present" })) }),
    growth: () => ({ title: "Growth monitoring register", note: NOTE_STATUTORY, sensitive: true,
      columns: [["name", "Name"], ["age", "Age"], ["category", "Age group"], ["weight", "Weight (kg)"], ["height", "Height (cm)"], ["measuredOn", "Measured on"], ["status", "Status"], ["waz", "Weight-for-age (proxy)"]],
      rows: db.children.filter((c) => c.ageCategory !== "ABOVE_6Y").map((c) => { const g = latestGrowth(db, c.id); const d = g ? dateOf(g.timestampEpochMs) : null; const who = g ? computeWhoZScoreProxy(c.ageYears, g.weightKg, g.heightCm, c.ageMonths) : null; return { id: c.id, name: c.name, age: c.ageLabel, category: c.ageCategoryLabel, weight: g ? g.weightKg : "", height: g && g.heightCm ? g.heightCm : "", measuredOn: d || "never", status: !d || d < cutoff ? "Measurement pending" : "Up to date", waz: who ? who.waz : "", pending: !d || d < cutoff }; }) }),
    homevisit: () => ({ title: "Home visit register", note: NOTE_WORKING, sensitive: true,
      columns: [["date", "Date"], ["who", "Beneficiary"], ["counselling", "Counselling"], ["topics", "Topics"], ["concerns", "Questions or concerns"], ["followUp", "Follow-up"]],
      rows: db.homeVisits.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map((v) => ({ id: v.id, date: v.date, who: whoName(db, v.beneficiaryType, v.beneficiaryId), counselling: v.counselling ? "Yes" : "No", topics: (v.topics || []).join(", "), concerns: v.concerns || "", followUp: v.followUpDate || "" })) }),
    health: () => ({ title: "Health service coordination register", note: NOTE_WORKING, sensitive: true,
      columns: [["who", "Beneficiary"], ["kind", "Type"], ["scheduled", "Scheduled"], ["date", "Done on"], ["status", "Status"], ["notes", "Notes"]],
      rows: db.healthEvents.slice().sort((a, b) => ((a.scheduledFor || a.date || "") < (b.scheduledFor || b.date || "") ? 1 : -1)).map((e) => ({ id: e.id, who: whoName(db, e.beneficiaryType, e.beneficiaryId), kind: KIND_LABEL[e.kind] || e.kind, scheduled: e.scheduledFor || "", date: e.date || "", status: e.status.replace(/_/g, " ").toLowerCase(), notes: e.notes || "", flag: e.status === "MISSED" ? "missed" : "" })) }),
    "preschool-attendance": () => ({ title: "Pre-school attendance register", note: NOTE_STATUTORY,
      columns: [["date", "Date"], ["present", "Present"], ["absent", "Absent"], ["total", "Registered"], ["percent", "Attendance"]],
      rows: Object.keys(db.preschoolAttendance).sort().reverse().map((date) => { const m = db.preschoolAttendance[date]; const ids = Object.keys(m).filter((k) => !k.startsWith("_")); const p = ids.filter((k) => m[k]).length; return { id: date, date, present: p, absent: ids.length - p, total: ids.length, percent: ids.length ? Math.round((p / ids.length) * 100) + "%" : "" }; }) }),
    "preschool-activity": () => ({ title: "Pre-school activity register", note: NOTE_WORKING,
      columns: [["date", "Date"], ["title", "Activity"], ["domain", "Learning area"], ["participants", "Children"], ["notes", "Notes"]],
      rows: db.classroomActivities.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map((a) => ({ id: a.id, date: a.date, title: a.title, domain: a.domain.replace(/_/g, " ").toLowerCase(), participants: a.participants ?? "", notes: a.notes })) }),
    referral: () => ({ title: "Referral register", note: NOTE_WORKING, sensitive: true,
      columns: [["date", "Date"], ["who", "For"], ["reason", "Reason"], ["source", "Raised from"], ["to", "Referred to"], ["status", "Status"]],
      rows: db.referrals.slice().reverse().map((r) => ({ id: r.id, date: r.createdAt.slice(0, 10), who: whoName(db, r.subjectType, r.subjectId), reason: r.reason, source: SOURCE_LABEL[r.source] || r.source, to: r.referredTo, status: r.status.toLowerCase() + (r.urgent ? " (urgent)" : ""), flag: r.urgent ? "urgent" : "" })) }),
    stock: () => ({ title: "Food stock register", note: NOTE_WORKING,
      columns: [["item", "Item"], ["unit", "Unit"], ["opening", "Opening"], ["received", "Received"], ["issued", "Issued"], ["balance", "Balance"]],
      rows: stockSnapshot(db).map((s) => ({ id: s.item, item: ITEM_LABEL[s.item], unit: s.unit, opening: s.opening, received: s.received, issued: s.issued, balance: s.balance, flag: s.low ? "low" : "" })) }),
    visual: () => ({ title: "Visual observation register", note: "Observation support only. These are not diagnoses.", sensitive: true,
      columns: [["date", "Date"], ["child", "Child"], ["age", "Age then"], ["category", "Area"], ["features", "Features noted"], ["outcome", "Outcome"], ["consent", "Consent"]],
      rows: db.visualObservations.slice().reverse().map((o) => ({ id: o.id, date: o.date, child: o.childName, age: `${o.ageMonthsAtCapture} mo`, category: o.categoryTitle, features: o.featureLabels.join("; "), outcome: OUTCOME_LABEL[o.outcome], consent: o.consent.withdrawnAt ? "withdrawn" : "given", flag: o.urgent ? "urgent" : "" })) })
  };
}

const TEACHER_REGISTERS = ["preschool-attendance", "preschool-activity", "children", "attendance"];
const LIST = [["pregnancy", "Pregnancy"], ["lactating", "Lactating mothers"], ["children", "Children"], ["distribution", "Nutrition"], ["attendance", "Attendance"], ["growth", "Growth"], ["homevisit", "Home visits"], ["health", "Health coordination"], ["preschool-attendance", "Pre-school attendance"], ["preschool-activity", "Pre-school activities"], ["referral", "Referrals"], ["stock", "Food stock"], ["visual", "Visual observations"]];

// ---------- daily task assistant and missing-record detection ----------
function buildTasks(ctx, user, today) {
  const { db } = ctx;
  const tasks = [];
  const add = (priority, kind, title, detail, target) => tasks.push({ id: kind + tasks.length, priority, kind, title, detail, target });
  const members = (g) => groupMembers(db, g, today);
  const pre = db.children.filter((c) => c.ageCategory === "CHILD_3_6Y");
  const attDone = db.preschoolAttendance[today] && db.preschoolAttendance[today]._locked;

  if (!can(user, "tasks:all")) {
    if (!attDone && pre.length) add(1, "preschool_attendance", "Complete today's pre-school attendance", `${pre.length} children in your class`, { tab: "preschool" });
    if (!db.classroomActivities.some((a) => a.date === today)) add(2, "activity", "Record today's classroom activity", "Nothing logged yet today", { tab: "preschool" });
    const month = today.slice(0, 7);
    const noNote = pre.filter((c) => !db.developmentObservations.some((d) => d.childId === c.id && new Date(d.timestampEpochMs).toISOString().slice(0, 7) === month));
    if (noNote.length) add(3, "learning", `${noNote.length} children have no learning note this month`, noNote.slice(0, 4).map((c) => c.name).join(", "), { tab: "preschool" });
    return tasks.sort((a, b) => a.priority - b.priority);
  }

  for (const g of ["PREGNANT", "LACTATING", "CHILD_3_6Y"]) {
    const ms = members(g);
    if (ms.length && !db.distributions.some((d) => d.date === today && d.group === g && !d.superseded)) add(1, "distribution", `Record today's nutrition: ${programme.distribution[g].label.toLowerCase()}`, `${ms.length} registered`, { tab: "mothers", panel: "distribution", group: g });
  }
  if (pre.length && !attDone) add(2, "preschool_attendance", "Pre-school attendance not completed today", `${pre.length} children`, { tab: "registers", register: "preschool-attendance" });
  const pending = db.children.filter((c) => c.ageCategory !== "ABOVE_6Y" && (() => { const g = latestGrowth(db, c.id); return !g || dateOf(g.timestampEpochMs) < addDays(today, -programme.growthIntervalDays); })());
  if (pending.length) add(2, "growth", `${pending.length} children need a growth measurement`, pending.slice(0, 4).map((c) => c.name).join(", ") + (pending.length > 4 ? "…" : ""), { tab: "registers", register: "growth" });
  const mothers = db.mothers.map((m) => decorateMother(db, m, today));
  for (const m of mothers.filter((x) => x.status === "PREGNANT" && x.eddInDays != null && x.eddInDays <= 14)) add(1, "edd", `${m.name}: delivery expected ${m.eddInDays <= 0 ? "now" : `in ${m.eddInDays} days`}`, "When the baby arrives, use Record birth to create the child's record.", { tab: "mothers", motherId: m.id });
  const due = mothers.filter((m) => m.visitDue && m.status !== "COMPLETED");
  if (due.length) add(3, "visit", `${due.length} mothers are due a home visit`, due.slice(0, 4).map((m) => m.name).join(", "), { tab: "registers", register: "pregnancy" });
  const fu = db.homeVisits.filter((v) => v.followUpDate && v.followUpDate <= today && !db.homeVisits.some((w) => w.beneficiaryId === v.beneficiaryId && w.date > v.date));
  for (const v of fu.slice(0, 3)) add(2, "followup", `Follow-up due: ${whoName(db, v.beneficiaryType, v.beneficiaryId)}`, `From the visit on ${v.date}`, { tab: "registers", register: "homevisit" });
  for (const e of db.healthEvents.filter((x) => x.status === "MISSED" || (x.status === "PLANNED" && x.scheduledFor && x.scheduledFor < today))) add(2, "health", `${KIND_LABEL[e.kind]} ${e.status === "MISSED" ? "missed" : "overdue"}: ${whoName(db, e.beneficiaryType, e.beneficiaryId)}`, e.notes || "", { tab: "registers", register: "health" });
  for (const r of db.referrals.filter((x) => x.status === "OPEN" && (x.urgent || daysBetween(x.createdAt.slice(0, 10), today) >= 7))) add(r.urgent ? 1 : 3, "referral", `${r.urgent ? "Urgent referral" : "Referral"} still open: ${whoName(db, r.subjectType, r.subjectId)}`, r.reason, { tab: "registers", register: "referral" });
  for (const m of mothers.filter((x) => x.status === "PREGNANT" && (x.incomplete || []).length)) add(4, "incomplete", `${m.name}: registration incomplete`, `Missing: ${m.incomplete.join(", ")}`, { tab: "mothers", motherId: m.id });
  const est = db.children.filter((c) => c.dobEstimated && c.ageCategory !== "ABOVE_6Y");
  if (est.length) add(4, "dob", `${est.length} children have an estimated date of birth`, "Confirm from the birth record so the age group stays right.", { tab: "registers", register: "children" });
  for (const c of db.children.filter((x) => x.nextTransition && daysBetween(today, x.nextTransition.date) <= 30 && daysBetween(today, x.nextTransition.date) >= 0)) add(4, "transition", `${c.name} moves to a new age group on ${c.nextTransition.date}`, "Workflows change automatically. History is kept.", { tab: "children", childId: c.id });
  for (const s of stockSnapshot(db).filter((x) => x.low)) add(2, "stock", `${ITEM_LABEL[s.item]} stock is low`, `${s.balance} ${s.unit} left`, { tab: "registers", register: "stock" });
  return tasks.sort((a, b) => a.priority - b.priority);
}

// ---------- monthly report ----------
function monthReport(ctx, user, month, lang) {
  const { db } = ctx;
  const today = istDate();
  const m = /^\d{4}-\d{2}$/.test(month || "") ? month : today.slice(0, 7);
  const inMonth = (d) => d && d.slice(0, 7) === m;
  const lastDay = m === today.slice(0, 7) ? today : istDate(new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0, 12));
  const out = { month: m, generatedOn: today, basis: "Calculated from the records entered in Balamitra. Not written by a language model.", sample: true };
  const teacherOnly = !can(user, "report:all");

  const pre = db.children.filter((c) => c.ageCategory === "CHILD_3_6Y");
  const attDays = Object.keys(db.preschoolAttendance).filter(inMonth);
  const att = attDays.map((d) => { const mm = db.preschoolAttendance[d]; const ids = Object.keys(mm).filter((k) => !k.startsWith("_")); return { d, p: ids.filter((k) => mm[k]).length, n: ids.length }; });
  out.preschool = { children: pre.length, attendanceDaysRecorded: att.length, averageAttendancePercent: att.length ? Math.round((att.reduce((a, x) => a + (x.n ? x.p / x.n : 0), 0) / att.length) * 100) : null, activitiesHeld: db.classroomActivities.filter((a) => inMonth(a.date)).length, learningNotes: db.developmentObservations.filter((d) => pre.some((c) => c.id === d.childId) && dateOf(d.timestampEpochMs).slice(0, 7) === m).length };
  if (teacherOnly) return withSummary(out, lang);

  const mothers = db.mothers.map((x) => decorateMother(db, x, today));
  out.maternal = { pregnantNow: mothers.filter((x) => x.status === "PREGNANT").length, lactatingNow: mothers.filter((x) => x.status === "LACTATING").length, newRegistrations: db.mothers.filter((x) => inMonth(x.registrationDate)).length, birthsRecorded: db.mothers.reduce((n, x) => n + x.pregnancies.filter((p) => inMonth(p.birthDate)).length, 0) };
  const cats = {}; db.children.forEach((c) => (cats[c.ageCategoryLabel] = (cats[c.ageCategoryLabel] || 0) + 1));
  out.childrenByAgeGroup = cats;

  const dists = db.distributions.filter((d) => !d.superseded && inMonth(d.date));
  const byGroup = {};
  const issued = {};
  for (const d of dists) {
    const g = (byGroup[d.group] = byGroup[d.group] || { label: programme.distribution[d.group].label, daysRecorded: 0, served: 0, absent: 0 });
    g.daysRecorded += 1; g.served += d.served; g.absent += d.absent;
    const is = issuesOf(d); for (const k of Object.keys(is)) issued[k] = Math.round(((issued[k] || 0) + is[k]) * 100) / 100;
  }
  const elapsed = daysBetween(m + "-01", lastDay) + 1;
  out.nutrition = { byGroup: Object.values(byGroup), issued: Object.fromEntries(Object.entries(issued).map(([k, v]) => [ITEM_LABEL[k], `${v} ${programme.stockUnits[k]}`])), daysElapsed: elapsed, missedDistributionDays: { PREGNANT: Math.max(0, elapsed - (byGroup.PREGNANT ? byGroup.PREGNANT.daysRecorded : 0)) }, note: "Days with no record are counted as missed. Holidays and Sundays are not subtracted." };
  const cutoff = addDays(today, -programme.growthIntervalDays);
  const gr = db.children.filter((c) => c.ageCategory !== "ABOVE_6Y");
  const latest = gr.map((c) => ({ c, g: latestGrowth(db, c.id) }));
  out.growth = { measuredThisMonth: gr.filter((c) => db.growthObservations.some((g) => g.childId === c.id && dateOf(g.timestampEpochMs).slice(0, 7) === m)).length, pending: latest.filter((x) => !x.g || dateOf(x.g.timestampEpochMs) < cutoff).length, belowExpectedRange: latest.filter((x) => x.g && computeWhoZScoreProxy(x.c.ageYears, x.g.weightKg, x.g.heightCm, x.c.ageMonths).waz < -2).length, note: "'Below expected range' uses an approximate WHO median proxy and is a prompt to ask health staff, not a diagnosis." };
  const hv = db.homeVisits.filter((v) => inMonth(v.date));
  out.homeVisits = { total: hv.length, withCounselling: hv.filter((v) => v.counselling).length, followUpsPending: db.homeVisits.filter((v) => v.followUpDate && v.followUpDate <= today && !db.homeVisits.some((w) => w.beneficiaryId === v.beneficiaryId && w.date > v.date)).length };
  const he = db.healthEvents; out.healthCoordination = { planned: he.filter((e) => e.status === "PLANNED").length, done: he.filter((e) => e.status === "DONE").length, missed: he.filter((e) => e.status === "MISSED").length };
  const rf = db.referrals; out.referrals = { raisedThisMonth: rf.filter((r) => inMonth(r.createdAt.slice(0, 10))).length, openNow: rf.filter((r) => r.status === "OPEN").length, completed: rf.filter((r) => r.status === "COMPLETED").length };
  out.visualObservations = { total: db.visualObservations.filter((o) => inMonth(o.date)).length, referredForProfessionalAssessment: db.visualObservations.filter((o) => inMonth(o.date) && o.outcome === "FEATURE_NEEDS_PROFESSIONAL_ASSESSMENT").length };
  out.stock = stockSnapshot(db).map((s) => ({ item: ITEM_LABEL[s.item], balance: `${s.balance} ${s.unit}`, low: s.low }));
  out.incompleteRecords = buildTasks(ctx, user, today).filter((t) => ["incomplete", "dob"].includes(t.kind)).length;
  return withSummary(out, lang);
}

function withSummary(o, lang) {
  const L = ["te", "hi", "mr", "kn"].includes(lang) ? lang : "en";
  const m = o.maternal, p = o.preschool, g = o.growth, n = o.nutrition, h = o.homeVisits;
  const served = n ? n.byGroup.reduce((a, x) => a + x.served, 0) : 0;
  const pl = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  const T = {
    en: [`Report for ${o.month}.`, m && `${m.pregnantNow} pregnant and ${m.lactatingNow} lactating ${m.pregnantNow + m.lactatingNow === 1 ? "mother is" : "mothers are"} registered; ${pl(m.newRegistrations, "new registration", "new registrations")} and ${pl(m.birthsRecorded, "birth", "births")} this month.`, n && `Supplementary nutrition was served ${pl(served, "time", "times")} across ${pl(n.byGroup.length, "group", "groups")}.`, g && `${g.measuredThisMonth === 1 ? "1 child was" : g.measuredThisMonth + " children were"} measured this month and ${g.pending} ${g.pending === 1 ? "is" : "are"} waiting for a measurement.`, h && `${h.total === 1 ? "1 home visit was" : h.total + " home visits were"} made, ${h.withCounselling} with counselling.`, `Pre-school: ${pl(p.attendanceDaysRecorded, "day", "days")} of attendance recorded${p.averageAttendancePercent != null ? `, average ${p.averageAttendancePercent}%` : ""}, ${pl(p.activitiesHeld, "activity", "activities")} held.`],
    hi: [`${o.month} की रिपोर्ट।`, m && `${m.pregnantNow} गर्भवती और ${m.lactatingNow} स्तनपान कराने वाली माताएँ पंजीकृत हैं; इस महीने ${m.newRegistrations} नए पंजीकरण और ${m.birthsRecorded} जन्म दर्ज हुए।`, n && `${n.byGroup.length} समूहों में कुल ${served} बार पूरक पोषण दिया गया।`, g && `इस महीने ${g.measuredThisMonth} बच्चों का माप हुआ और ${g.pending} का माप बाकी है।`, h && `${h.total} गृह भेंट हुईं, जिनमें ${h.withCounselling} में परामर्श दिया गया।`, `प्री-स्कूल: ${p.attendanceDaysRecorded} दिन की हाज़िरी दर्ज${p.averageAttendancePercent != null ? `, औसत ${p.averageAttendancePercent}%` : ""}, ${p.activitiesHeld} गतिविधियाँ हुईं।`],
    te: [`${o.month} నివేదిక.`, m && `${m.pregnantNow} మంది గర్భిణులు, ${m.lactatingNow} మంది బాలింతలు నమోదై ఉన్నారు; ఈ నెల ${m.newRegistrations} కొత్త నమోదులు, ${m.birthsRecorded} జననాలు నమోదయ్యాయి.`, n && `${n.byGroup.length} వర్గాలకు మొత్తం ${served} సార్లు అనుబంధ పోషకాహారం ఇచ్చారు.`, g && `ఈ నెల ${g.measuredThisMonth} మంది పిల్లలను కొలిచారు, ${g.pending} మందికి కొలత మిగిలి ఉంది.`, h && `${h.total} ఇంటి సందర్శనలు జరిగాయి, వాటిలో ${h.withCounselling}లో కౌన్సెలింగ్ ఇచ్చారు.`, `ప్రీస్కూల్: ${p.attendanceDaysRecorded} రోజుల హాజరు నమోదైంది${p.averageAttendancePercent != null ? `, సగటు ${p.averageAttendancePercent}%` : ""}, ${p.activitiesHeld} కార్యకలాపాలు జరిగాయి.`],
    mr: [`${o.month} चा अहवाल.`, m && `${m.pregnantNow} गर्भवती आणि ${m.lactatingNow} स्तनदा माता नोंदणीकृत आहेत; या महिन्यात ${m.newRegistrations} नवीन नोंदणी आणि ${m.birthsRecorded} जन्म नोंदवले.`, n && `${n.byGroup.length} गटांमध्ये एकूण ${served} वेळा पूरक पोषण दिले.`, g && `या महिन्यात ${g.measuredThisMonth} मुलांचे मोजमाप झाले आणि ${g.pending} मुलांचे मोजमाप बाकी आहे.`, h && `${h.total} गृहभेटी झाल्या, त्यापैकी ${h.withCounselling} मध्ये समुपदेशन दिले.`, `पूर्व-शाळा: ${p.attendanceDaysRecorded} दिवसांची हजेरी नोंदवली${p.averageAttendancePercent != null ? `, सरासरी ${p.averageAttendancePercent}%` : ""}, ${p.activitiesHeld} कृती घेतल्या.`],
    kn: [`${o.month} ರ ವರದಿ.`, m && `${m.pregnantNow} ಗರ್ಭಿಣಿಯರು ಮತ್ತು ${m.lactatingNow} ಹಾಲುಣಿಸುವ ತಾಯಂದಿರು ನೋಂದಾಯಿತರಾಗಿದ್ದಾರೆ; ಈ ತಿಂಗಳು ${m.newRegistrations} ಹೊಸ ನೋಂದಣಿಗಳು ಮತ್ತು ${m.birthsRecorded} ಜನನಗಳು ದಾಖಲಾಗಿವೆ.`, n && `${n.byGroup.length} ಗುಂಪುಗಳಲ್ಲಿ ಒಟ್ಟು ${served} ಬಾರಿ ಪೂರಕ ಪೋಷಣೆ ನೀಡಲಾಗಿದೆ.`, g && `ಈ ತಿಂಗಳು ${g.measuredThisMonth} ಮಕ್ಕಳನ್ನು ಅಳೆಯಲಾಗಿದೆ ಮತ್ತು ${g.pending} ಮಕ್ಕಳ ಅಳತೆ ಬಾಕಿ ಇದೆ.`, h && `${h.total} ಮನೆ ಭೇಟಿಗಳು ನಡೆದಿವೆ, ಅವುಗಳಲ್ಲಿ ${h.withCounselling} ರಲ್ಲಿ ಸಮಾಲೋಚನೆ ನೀಡಲಾಗಿದೆ.`, `ಪೂರ್ವ-ಶಾಲೆ: ${p.attendanceDaysRecorded} ದಿನಗಳ ಹಾಜರಾತಿ ದಾಖಲಾಗಿದೆ${p.averageAttendancePercent != null ? `, ಸರಾಸರಿ ${p.averageAttendancePercent}%` : ""}, ${p.activitiesHeld} ಚಟುವಟಿಕೆಗಳು ನಡೆದಿವೆ.`],
  };
  o.summary = T[L].filter(Boolean);
  o.summaryLang = L;
  return o;
}

function mount(app, ctx) {
  const { db } = ctx;
  const r = express.Router();

  r.get("/registers", (req, res) => {
    const allowed = can(req.user, "registers:all") ? LIST : can(req.user, "registers:preschool") ? LIST.filter(([id]) => TEACHER_REGISTERS.includes(id)) : [];
    res.json({ registers: allowed.map(([id, label]) => ({ id, label })) });
  });
  r.get("/registers/:id", (req, res) => {
    const id = req.params.id;
    const okAll = can(req.user, "registers:all"), okPre = can(req.user, "registers:preschool") && TEACHER_REGISTERS.includes(id);
    if (!okAll && !okPre) return res.status(403).json({ error: "Your role does not have access to this register.", code: "FORBIDDEN" });
    const defs = registerDefs(ctx, req.user, istDate());
    if (!Object.prototype.hasOwnProperty.call(defs, id) || typeof defs[id] !== "function") return res.status(404).json({ error: "Unknown register." });
    const d = defs[id]();
    res.json({ id, ...d, columns: d.columns.map(([key, label]) => ({ key, label })), count: d.rows.length });
  });
  r.get("/tasks", need("tasks:all", "tasks:preschool"), (req, res) => res.json({ date: istDate(), tasks: buildTasks(ctx, req.user, istDate()) }));
  r.get("/reports/monthly", need("report:all", "report:preschool"), (req, res) => res.json(monthReport(ctx, req.user, req.query.month, req.query.lang)));
  r.get("/audit", need("audit:read"), (req, res) => res.json({ audit: db.audit.slice(-Math.min(Number(req.query.limit) || 100, 500)).reverse() }));
  app.use("/api", r);
}

module.exports = { mount, buildTasks, monthReport, registerDefs };
