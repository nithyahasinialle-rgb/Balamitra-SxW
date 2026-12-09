/**
 * Growth measurements, preschool attendance, classroom activities, learning progress.
 * Each function is used by BOTH the form routes and the voice-command executor, so the same validation
 * and the same "enter once, update everywhere" effects apply however the data arrives.
 */
const express = require("express");
const { need } = require("./auth");
const { nextId, audit, persist } = require("./store");
const { istDate, daysBetween } = require("./clock");
const { programme } = require("./config/programme");
const { computeWhoZScoreProxy, evaluateTrajectory } = require("./growthEngine");
const { validDate } = require("./maternal");

const WEIGHT_MAX_BY_MONTHS = (m) => (m <= 12 ? 13 : m <= 36 ? 20 : m <= 72 ? 35 : 60);

function lastGrowth(db, childId) {
  return db.growthObservations.filter((g) => g.childId === childId).sort((a, b) => b.timestampEpochMs - a.timestampEpochMs)[0] || null;
}

/** Plain-number sanity checks only. Never an interpretation of the child's health. */
function checkMeasurement(db, child, weightKg, heightCm, date) {
  const errors = [], warnings = [];
  if (weightKg != null) {
    if (!(weightKg >= 1.5 && weightKg <= WEIGHT_MAX_BY_MONTHS(child.ageMonths))) errors.push(`${weightKg} kg does not look right for ${child.ageLabel}. Check the number and the scale (a dictation slip such as 84 for 8.4 is common).`);
  }
  if (heightCm != null && !(heightCm >= 40 && heightCm <= 140)) errors.push(`${heightCm} cm does not look right. Enter height in centimetres.`);
  const last = lastGrowth(db, child.id);
  if (!errors.length && weightKg != null && last) {
    const lastDate = new Date(last.timestampEpochMs).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    if (lastDate === date && Math.abs(last.weightKg - weightKg) < 0.001) errors.push(`This weight (${weightKg} kg) is already recorded for ${child.name} today.`);
    const days = daysBetween(lastDate, date);
    if (days >= 0 && days <= 60 && Math.abs(weightKg - last.weightKg) / last.weightKg > 0.25) warnings.push(`That is a big change from the last weight (${last.weightKg} kg on ${lastDate}). Please re-weigh to confirm.`);
  }
  return { errors, warnings };
}

function recordGrowth(ctx, user, b, via) {
  const { db } = ctx;
  const child = db.children.find((c) => c.id === b.childId);
  if (!child) return { error: "Choose a child.", status: 400 };
  if (child.ageCategory === "ABOVE_6Y") return { error: `${child.name} has moved beyond the Anganwadi age range. History is kept but new measurements are not recorded.`, status: 400 };
  const date = b.date || istDate();
  if (!validDate(date) || date > istDate()) return { error: "Measurement date cannot be in the future.", status: 400 };
  const w = b.weightKg === undefined || b.weightKg === null || b.weightKg === "" ? null : Number(b.weightKg);
  const h = b.heightCm === undefined || b.heightCm === null || b.heightCm === "" ? null : Number(b.heightCm);
  if (w == null && h == null) return { error: "Give a weight or a height.", status: 400 };
  if ((w != null && Number.isNaN(w)) || (h != null && Number.isNaN(h))) return { error: "Weight and height must be numbers.", status: 400 };
  const chk = checkMeasurement(db, child, w, h, date);
  if (chk.errors.length) return { error: chk.errors[0], errors: chk.errors, status: 400 };
  const prev = lastGrowth(db, child.id);
  const obs = { id: db.growthObservations.length + 1, childId: child.id, timestampEpochMs: date === istDate() ? Date.now() : new Date(date + "T12:00:00+05:30").getTime(), weightKg: w != null ? w : (prev ? prev.weightKg : null), heightCm: h, notes: b.notes || (via && via.via === "voice" ? "Recorded via voice command" : "Recorded in app"), by: user.id };
  if (obs.weightKg == null) return { error: "A first measurement needs a weight.", status: 400 };
  db.growthObservations.push(obs);
  const who = computeWhoZScoreProxy(child.ageYears, obs.weightKg, obs.heightCm, child.ageMonths);
  const traj = evaluateTrajectory(obs.weightKg, prev ? prev.weightKg : null);
  audit(db, user, "GROWTH_RECORD", "growth", String(obs.id), `${child.name}: ${obs.weightKg} kg${obs.heightCm ? `, ${obs.heightCm} cm` : ""}`, via);
  persist(db);
  return { ok: true, observation: obs, child: { id: child.id, name: child.name, ageLabel: child.ageLabel, ageCategory: child.ageCategory }, who, trajectory: traj, warnings: chk.warnings,
    updated: ["child profile", "growth history", "growth monitoring register", "monthly report"] };
}

function preschoolMembers(db) { return db.children.filter((c) => c.ageCategory === "CHILD_3_6Y"); }

/** presentIds is the source of truth. The caller works out presence from counts or names. */
function recordPreschoolAttendance(ctx, user, b, via) {
  const { db } = ctx;
  const t = istDate();
  const date = b.date || t;
  if (!validDate(date) || date > t) return { error: "Attendance date cannot be in the future.", status: 400 };
  const members = preschoolMembers(db);
  const ids = new Set(members.map((m) => m.id));
  const present = Array.isArray(b.presentIds) ? [...new Set(b.presentIds)] : null; // each child counts once
  if (!present) return { error: "Say who was present.", status: 400 };
  if (present.some((id) => !ids.has(id))) return { error: "Someone in this list is not in the pre-school group.", status: 400 };
  if (present.length > members.length) return { error: `More children present than are registered (${members.length}).`, status: 400 };
  const prev = db.preschoolAttendance[date];
  if (prev && prev._locked && !b.replace) return { error: `Pre-school attendance for ${date} is already completed.`, code: "DUPLICATE", status: 409, existing: summarise(db, date) };
  const map = {};
  members.forEach((m) => (map[m.id] = present.includes(m.id)));
  map._locked = true; map._by = user.id; map._at = new Date().toISOString();
  db.preschoolAttendance[date] = map;
  if (date === t) members.forEach((m) => (db.attendanceMap[m.id] = map[m.id])); // the original live register stays in step
  audit(db, user, prev ? "PRESCHOOL_ATTENDANCE_REPLACE" : "PRESCHOOL_ATTENDANCE", "attendance", date, `${present.length} of ${members.length} present`, via);
  persist(db);
  return { ok: true, date, present: present.length, total: members.length, updated: ["pre-school attendance register", "live attendance register", "monthly report"] };
}
function summarise(db, date) {
  const m = db.preschoolAttendance[date]; if (!m) return null;
  const ids = Object.keys(m).filter((k) => !k.startsWith("_"));
  return { date, present: ids.filter((k) => m[k]).length, total: ids.length };
}

function recordClassroomActivity(ctx, user, b, via) {
  const { db } = ctx;
  const t = istDate();
  const date = b.date || t;
  if (!validDate(date) || date > t) return { error: "Activity date cannot be in the future.", status: 400 };
  const title = String(b.title || "").trim();
  if (title.length < 2) return { error: "Say what the activity was.", status: 400 };
  const domain = ["COGNITIVE", "MOTOR", "COMMUNICATION", "SOCIAL_EMOTIONAL"].includes(b.domain) ? b.domain : "COGNITIVE";
  const att = summarise(db, date);
  const participants = b.participants != null && b.participants !== "" ? Number(b.participants) : att ? att.present : null;
  if (participants != null && (!Number.isInteger(participants) || participants < 0 || participants > preschoolMembers(db).length)) return { error: `Participants must be between 0 and ${preschoolMembers(db).length}.`, status: 400 };
  const dup = db.classroomActivities.find((a) => a.date === date && a.title.toLowerCase() === title.toLowerCase());
  if (dup && !b.allowDuplicate) return { error: "This activity is already recorded for that day.", code: "DUPLICATE", status: 409, existing: dup };
  const a = { id: nextId("act"), date, title, domain, participants, notes: String(b.notes || "").slice(0, 400), by: user.id };
  db.classroomActivities.push(a);
  audit(db, user, "CLASSROOM_ACTIVITY", "activity", a.id, `${title} (${participants ?? "?"} children)`, via);
  persist(db);
  return { ok: true, activity: a, updated: ["pre-school activity register", "monthly report"] };
}

const LEVELS = ["EMERGING", "DEVELOPING", "SECURE"];
function recordLearning(ctx, user, b, via) {
  const { db } = ctx;
  const child = db.children.find((c) => c.id === b.childId);
  if (!child || child.ageCategory !== "CHILD_3_6Y") return { error: "Choose a child in the pre-school group.", status: 400 };
  const domain = ["COGNITIVE", "MOTOR", "COMMUNICATION", "SOCIAL_EMOTIONAL"].includes(b.domain) ? b.domain : null;
  if (!domain) return { error: "Choose a learning area.", status: 400 };
  const text = String(b.note || "").trim();
  if (text.length < 3) return { error: "Write what you saw.", status: 400 };
  const level = LEVELS.includes(b.level) ? b.level : null;
  const obs = { id: db.developmentObservations.length + 1, childId: child.id, timestampEpochMs: Date.now(), domain, observationText: text + (level ? ` [${level.toLowerCase()}]` : ""), needsFollowUp: !!b.needsFollowUp, rawWorkerSpeech: text, level, by: user.id, source: "learning-progress" };
  db.developmentObservations.push(obs);
  audit(db, user, "LEARNING_PROGRESS", "development", String(obs.id), `${child.name}: ${domain}`, via);
  persist(db);
  return { ok: true, observation: obs, updated: ["child learning record", "pre-school activity register"] };
}

function mount(app, ctx) {
  const { db } = ctx;
  const r = express.Router();
  const via = (req) => ({ via: (req.body || {}).via, clientOp: req.clientOp });
  const send = (res, out) => (out.error ? res.status(out.status || 400).json(out) : res.json(out));

  r.post("/growth", need("growth:write"), (req, res) => send(res, recordGrowth(ctx, req.user, req.body || {}, via(req))));
  r.get("/preschool", need("preschool:write"), (req, res) => {
    const t = istDate();
    res.json({ date: t, children: preschoolMembers(db).map((c) => ({ id: c.id, name: c.name, ageLabel: c.ageLabel, gender: c.gender, specialNeedsTitle: c.specialNeedsTitle || null, present: (db.preschoolAttendance[t] || {})[c.id] ?? null })), completedToday: !!(db.preschoolAttendance[t] && db.preschoolAttendance[t]._locked), activities: db.classroomActivities.filter((a) => a.date === t) });
  });
  r.post("/preschool/attendance", need("preschool:write"), (req, res) => send(res, recordPreschoolAttendance(ctx, req.user, req.body || {}, via(req))));
  r.post("/preschool/activities", need("activity:write"), (req, res) => send(res, recordClassroomActivity(ctx, req.user, req.body || {}, via(req))));
  r.post("/preschool/learning", need("learning:write"), (req, res) => send(res, recordLearning(ctx, req.user, req.body || {}, via(req))));
  app.use("/api", r);
}

module.exports = { mount, recordGrowth, recordPreschoolAttendance, recordClassroomActivity, recordLearning, preschoolMembers, lastGrowth, checkMeasurement, summarise };
