/**
 * Extra record stores and the audit trail. Everything is append-friendly so offline replays cannot
 * overwrite each other. Optional file persistence: set DATA_FILE=/app/data/balamitra.json.
 */
const fs = require("fs");
const { iso } = require("./ageClass");

let seq = 1000;
const nextId = (prefix) => `${prefix}_${(++seq).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function emptyExtras() {
  return {
    mothers: [], distributions: [], homeVisits: [], healthEvents: [], referrals: [],
    visualObservations: [], visualImages: {}, preschoolAttendance: {}, classroomActivities: [],
    stockReceipts: [], activityMedia: [], mediaImages: {}, mediaConsents: {}, audit: [], ops: {}
  };
}

function attach(db) {
  Object.assign(db, emptyExtras());
  return db;
}

function audit(db, user, action, entityType, entityId, summary, extra = {}) {
  const entry = {
    id: nextId("aud"), at: new Date().toISOString(), userId: user ? user.id : "system",
    role: user ? user.role : "SYSTEM", action, entityType, entityId, summary, via: extra.via || "form", clientOp: extra.clientOp || null
  };
  db.audit.push(entry);
  if (db.audit.length > 5000) db.audit.splice(0, db.audit.length - 5000);
  return entry;
}

const FILE = process.env.DATA_FILE;
const KEYS = ["children", "growthObservations", "nutritionObservations", "developmentObservations", "attendanceMap", "workerFeedbackLogs",
  "mothers", "distributions", "homeVisits", "healthEvents", "referrals", "visualObservations", "visualImages", "preschoolAttendance",
  "classroomActivities", "stockReceipts", "activityMedia", "mediaImages", "mediaConsents", "audit", "ops"];
let timer = null, dirty = null;
function flush() {
  if (!FILE || !dirty) return;
  clearTimeout(timer);
  const db = dirty; dirty = null;
  try {
    fs.mkdirSync(require("path").dirname(FILE), { recursive: true });
    const out = {}; KEYS.forEach((k) => (out[k] = db[k]));
    fs.writeFileSync(FILE + ".tmp", JSON.stringify(out));
    fs.renameSync(FILE + ".tmp", FILE);
  } catch (e) { console.warn("persist failed:", e.message); }
}
function persist(db) {
  if (!FILE) return;
  dirty = db;
  clearTimeout(timer);
  timer = setTimeout(flush, 300);
}
// Do not lose the last 300 ms of records when the container is stopped or restarted.
if (FILE) ["SIGTERM", "SIGINT"].forEach((sig) => process.on(sig, () => { flush(); process.exit(0); }));
process.on("exit", flush);
function restore(db) {
  if (!FILE || !fs.existsSync(FILE)) return false;
  try {
    const saved = JSON.parse(fs.readFileSync(FILE, "utf8"));
    KEYS.forEach((k) => { if (saved[k] !== undefined) db[k] = saved[k]; });
    return true;
  } catch (e) { console.warn("restore failed:", e.message); return false; }
}

module.exports = { attach, audit, nextId, persist, restore, iso };
