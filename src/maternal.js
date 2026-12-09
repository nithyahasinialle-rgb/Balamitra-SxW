/**
 * Pregnancy and maternal nutrition, supplementary nutrition distribution, home visits, health-service
 * coordination and referrals. This is NOT antenatal diagnosis: no clinical measurement is accepted unless a
 * health professional or health record supplied it, and nothing here computes risk.
 */
const express = require("express");
const { need } = require("./auth");
const { nextId, audit, persist } = require("./store");
const { motherStatus, refreshChild } = require("./ageClass");
const { istDate, addDays, daysBetween } = require("./clock");
const { programme } = require("./config/programme");
const education = require("./education");

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
const bad = (res, msg, extra = {}) => res.status(400).json({ error: msg, ...extra });
const GROUPS = Object.keys(programme.distribution);

/** A real calendar date in YYYY-MM-DD. 2024-02-30 and 2023-02-29 are rejected, not rolled over to the next month. */
function validDate(s) {
  if (typeof s !== "string" || !DATE_RE.test(s)) return false;
  const d = new Date(s + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function decorateMother(db, m, today) {
  const status = motherStatus(m, new Date(today + "T12:00:00"));
  const open = (m.pregnancies || []).find((p) => !p.closedOn) || null;
  const visits = db.homeVisits.filter((v) => v.beneficiaryType === "MOTHER" && v.beneficiaryId === m.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const lastVisit = visits[0] ? visits[0].date : null;
  const last = (m.pregnancies || [])[m.pregnancies.length - 1];
  return {
    ...m, status,
    currentPregnancy: open,
    eddInDays: open ? daysBetween(today, open.edd) : null,
    lastHomeVisit: lastVisit,
    daysSinceVisit: lastVisit ? daysBetween(lastVisit, today) : null,
    visitDue: status !== "COMPLETED" && (!lastVisit || daysBetween(lastVisit, today) >= programme.homeVisitIntervalDays),
    linkedChildren: db.children.filter((c) => c.motherId === m.id).map((c) => ({ id: c.id, name: c.name, dob: c.dob, ageLabel: c.ageLabel, ageCategory: c.ageCategory })),
    lastOutcome: last ? last.outcome : null
  };
}

function groupMembers(db, group, today) {
  const now = new Date(today + "T12:00:00");
  if (group === "PREGNANT" || group === "LACTATING") {
    return db.mothers.filter((m) => motherStatus(m, now) === group).map((m) => ({ id: m.id, name: m.name, kind: "MOTHER" }));
  }
  return db.children.filter((c) => c.ageCategory === group).map((c) => ({ id: c.id, name: c.name, kind: "CHILD" }));
}

/** What a distribution record takes out of stock. */
function issuesOf(d) {
  const out = {};
  const n = d.served || 0;
  for (const item of d.items || []) out[item] = (out[item] || 0) + n * (programme.unitsPerServing[item] || 1);
  return out;
}
function stockSnapshot(db) {
  const rows = {};
  for (const item of Object.keys(programme.stockOpening)) rows[item] = { item, unit: programme.stockUnits[item], opening: programme.stockOpening[item], received: 0, issued: 0 };
  for (const r of db.stockReceipts) if (rows[r.item]) rows[r.item].received += r.quantity;
  for (const d of db.distributions) { if (d.superseded) continue; const is = issuesOf(d); for (const k of Object.keys(is)) if (rows[k]) rows[k].issued += is[k]; }
  for (const r of Object.values(rows)) { r.issued = Math.round(r.issued * 100) / 100; r.balance = Math.round((r.opening + r.received - r.issued) * 100) / 100; r.low = r.balance < r.opening * 0.1; }
  return Object.values(rows);
}

function makeReferral(db, user, { subjectType, subjectId, reason, source, observationId = null, referredTo = "ANM", followUpDate = null, urgent = false }) {
  const r = { id: nextId("ref"), subjectType, subjectId, reason, source, observationId, referredTo: programme.referralTargets.includes(referredTo) ? referredTo : "ANM", status: "OPEN", urgent: !!urgent, followUpDate, createdBy: user ? user.id : "system", createdAt: new Date().toISOString(), history: [{ at: new Date().toISOString(), status: "OPEN" }] };
  db.referrals.push(r);
  audit(db, user, "REFERRAL_CREATE", "referral", r.id, `${source}: ${reason}`);
  return r;
}

function mount(app, ctx) {
  const { db } = ctx;
  const r = express.Router();
  const today = () => istDate();

  // ---------- mothers ----------
  r.get("/maternal", need("maternal:read"), (req, res) => {
    const t = today();
    res.json({ mothers: db.mothers.map((m) => decorateMother(db, m, t)), programme: { label: programme.label, arogyaLakshmi: programme.arogyaLakshmi || null, lactatingSupportMonths: programme.lactatingSupportMonths } });
  });

  r.post("/maternal", need("maternal:write"), (req, res) => {
    const out = registerMother(ctx, req.user, req.body || {}, { via: (req.body || {}).via, clientOp: req.clientOp });
    if (out.error) return res.status(out.status || 400).json(out);
    res.json(out);
  });

  r.get("/maternal/:id", need("maternal:read"), (req, res) => {
    const m = db.mothers.find((x) => x.id === req.params.id);
    if (!m) return res.status(404).json({ error: "Mother not found." });
    const t = today();
    res.json({
      mother: decorateMother(db, m, t),
      distributions: db.distributions.filter((d) => !d.superseded && d.perBeneficiary && d.perBeneficiary.some((p) => p.id === m.id)).map((d) => ({ date: d.date, status: d.perBeneficiary.find((p) => p.id === m.id).status, items: d.items })).sort((a, b) => (a.date < b.date ? 1 : -1)),
      homeVisits: db.homeVisits.filter((v) => v.beneficiaryType === "MOTHER" && v.beneficiaryId === m.id).sort((a, b) => (a.date < b.date ? 1 : -1)),
      healthEvents: db.healthEvents.filter((v) => v.beneficiaryType === "MOTHER" && v.beneficiaryId === m.id),
      referrals: db.referrals.filter((x) => x.subjectType === "MOTHER" && x.subjectId === m.id)
    });
  });

  // ---------- birth transition ----------
  r.post("/maternal/:id/birth", need("maternal:write", "children:write"), (req, res) => {
    const m = db.mothers.find((x) => x.id === req.params.id);
    if (!m) return res.status(404).json({ error: "Mother not found." });
    const preg = (m.pregnancies || []).find((p) => !p.closedOn);
    if (!preg) return res.status(409).json({ error: "This mother has no open pregnancy to close.", code: "NO_OPEN_PREGNANCY" });
    const b = req.body || {};
    const t = today();
    const birthDate = b.birthDate || t;
    if (!validDate(birthDate) || birthDate > t) return bad(res, "Birth date must be today or earlier.");
    if (daysBetween(preg.registeredOn, birthDate) < -30) return bad(res, "Birth date is long before the pregnancy registration. Check the date.");
    const outcome = b.outcome === "NO_LIVE_BIRTH" ? "NO_LIVE_BIRTH" : "LIVE_BIRTH";
    const created = [];
    if (outcome === "LIVE_BIRTH") {
      const babies = Array.isArray(b.babies) && b.babies.length ? b.babies : [{ name: b.childName, sex: b.sex, birthWeightKg: b.birthWeightKg, weightSuppliedBy: b.weightSuppliedBy }];
      if (babies.length > 3) return bad(res, "More than 3 babies in one birth: please enter the extra records separately.");
      for (const [i, baby] of babies.entries()) {
        const nm = String(baby.name || "").trim();
        if (nm.length < 2) return bad(res, `Baby ${i + 1}: a name is required (use "Baby of ${m.name}" if not yet named).`);
        if (!["M", "F", "O"].includes(baby.sex)) return bad(res, `Baby ${i + 1}: choose M, F or O for sex.`);
        if (baby.birthWeightKg != null && baby.birthWeightKg !== "") {
          const w = Number(baby.birthWeightKg);
          if (!baby.weightSuppliedBy) return bad(res, "Birth weight can only be recorded when supplied by a health worker or the MCP card. Say who supplied it.");
          if (!(w >= 0.5 && w <= 6.5)) return bad(res, "Birth weight looks wrong. Enter it in kilograms (0.5 to 6.5).");
        }
      }
      for (const baby of babies) {
        const nm = String(baby.name).trim();
        const child = {
          id: nextId("child"), name: nm, gender: baby.sex, dob: birthDate, dobEstimated: false, ageYears: 0, preferredLanguage: "te",
          baselineNotes: `Born ${birthDate}. Linked to mother ${m.name} at birth transition.`, fatherName: b.fatherName || "", motherName: m.name, motherId: m.id,
          enrollmentId: `ICDS-TG-BCH-${new Date(birthDate + "T12:00:00").getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`, createdAtEpochMs: Date.now(),
          villageWard: m.village || "", aadhaarLast4: "", specialNeedsType: null, specialNeedsTitle: null, adaptiveDietPlan: null, pregnancyId: preg.id,
          birth: { place: b.deliveryPlace || "", multiple: babies.length > 1 }
        };
        refreshChild(child, new Date(t + "T12:00:00"));
        db.children.unshift(child);
        db.attendanceMap[child.id] = true;
        if (baby.birthWeightKg) db.growthObservations.push({ id: db.growthObservations.length + 1, childId: child.id, timestampEpochMs: new Date(birthDate + "T12:00:00").getTime(), weightKg: Number(baby.birthWeightKg), heightCm: null, notes: `Birth weight supplied by ${baby.weightSuppliedBy}`, suppliedBy: baby.weightSuppliedBy });
        created.push(child);
        audit(db, req.user, "CHILD_CREATE_FROM_BIRTH", "child", child.id, `Created newborn ${nm} linked to ${m.name}`, { via: b.via, clientOp: req.clientOp });
      }
    }
    preg.closedOn = t; preg.outcome = outcome; preg.birthDate = outcome === "LIVE_BIRTH" ? birthDate : null; preg.childId = created[0] ? created[0].id : null; preg.childIds = created.map((c) => c.id);
    db.healthEvents.push({ id: nextId("he"), beneficiaryType: "MOTHER", beneficiaryId: m.id, kind: "HEALTH_CHECKUP", date: null, scheduledFor: addDays(t, 7), status: "PLANNED", notes: "Post-delivery follow-up with ANM (auto-created at birth transition).", by: req.user.id, auto: true });
    audit(db, req.user, "PREGNANCY_CLOSE", "mother", m.id, `Pregnancy closed: ${outcome}`, { via: b.via, clientOp: req.clientOp });
    persist(db);
    res.json({ ok: true, mother: decorateMother(db, m, t), children: created.map((c) => ({ id: c.id, name: c.name, ageCategory: c.ageCategory, workflows: c.workflows })) });
  });

  // ---------- nutrition distribution ----------
  r.get("/distribution/meta", need("distribution:write", "registers:all"), (req, res) => {
    const t = today();
    const groups = GROUPS.map((g) => ({ group: g, label: programme.distribution[g].label, items: programme.distribution[g].items, members: groupMembers(db, g, t) }));
    res.json({ groups, stock: stockSnapshot(db), today: t, arogyaLakshmi: programme.arogyaLakshmi || null, doneToday: db.distributions.filter((d) => d.date === t && !d.superseded).map((d) => d.group) });
  });

  r.get("/distribution", need("distribution:write", "registers:all"), (req, res) => {
    const date = req.query.date;
    let rows = db.distributions.filter((d) => !d.superseded);
    if (date) rows = rows.filter((d) => d.date === date);
    res.json({ distributions: rows.sort((a, b) => (a.date < b.date ? 1 : -1)), stock: stockSnapshot(db) });
  });

  r.post("/distribution", need("distribution:write"), (req, res) => {
    const out = recordDistribution(ctx, req.user, req.body || {}, { via: (req.body || {}).via, clientOp: req.clientOp });
    if (out.error) return res.status(out.status || 400).json(out);
    res.json(out);
  });

  // ---------- home visits ----------
  r.post("/home-visits", need("homevisit:write"), (req, res) => {
    const out = recordHomeVisit(ctx, req.user, req.body || {}, { via: (req.body || {}).via, clientOp: req.clientOp });
    if (out.error) return res.status(out.status || 400).json(out);
    res.json(out);
  });

  // ---------- health service coordination ----------
  const KINDS = ["ANC_VISIT", "ANM_VISIT", "HEALTH_CHECKUP", "IMMUNISATION", "REFERRAL"];
  const STATUSES = ["PLANNED", "DONE", "MISSED", "REFERRED", "FOLLOW_UP_PENDING"];
  r.post("/health-events", need("health:write"), (req, res) => {
    const b = req.body || {};
    const t = today();
    if (!["MOTHER", "CHILD"].includes(b.beneficiaryType)) return bad(res, "Choose mother or child.");
    const exists = b.beneficiaryType === "MOTHER" ? db.mothers.some((m) => m.id === b.beneficiaryId) : db.children.some((c) => c.id === b.beneficiaryId);
    if (!exists) return bad(res, "Beneficiary not found.");
    if (!KINDS.includes(b.kind)) return bad(res, "Unknown coordination type.");
    const status = STATUSES.includes(b.status) ? b.status : "PLANNED";
    if (b.date && (!validDate(b.date) || b.date > t)) return bad(res, "A completed visit date cannot be in the future.");
    if (b.scheduledFor && !validDate(b.scheduledFor)) return bad(res, "Scheduled date is not valid.");
    let measurements = null;
    if (b.measurements && Object.keys(b.measurements).length) {
      if (!b.measurements.suppliedBy) return bad(res, "Medical measurements are only accepted when a health professional or health record supplied them. Say who supplied them.");
      measurements = { ...b.measurements }; delete measurements.interpretation; // Balamitra never interprets them
    }
    const dup = db.healthEvents.find((e) => e.beneficiaryId === b.beneficiaryId && e.kind === b.kind && (e.scheduledFor || e.date) === (b.scheduledFor || b.date) && e.status === status);
    if (dup) return res.status(409).json({ error: "This coordination entry already exists.", code: "DUPLICATE", existingId: dup.id });
    const e = { id: nextId("he"), beneficiaryType: b.beneficiaryType, beneficiaryId: b.beneficiaryId, kind: b.kind, date: b.date || null, scheduledFor: b.scheduledFor || null, status, notes: String(b.notes || "").slice(0, 500), measurements, by: req.user.id };
    db.healthEvents.push(e);
    let referral = null;
    if (b.kind === "REFERRAL" || status === "REFERRED") referral = makeReferral(db, req.user, { subjectType: b.beneficiaryType, subjectId: b.beneficiaryId, reason: e.notes || "Referral recorded", source: "HEALTH_COORDINATION", referredTo: b.referredTo || "ANM", followUpDate: b.scheduledFor || null });
    audit(db, req.user, "HEALTH_EVENT", "health_event", e.id, `${e.kind} ${e.status}`, { via: b.via, clientOp: req.clientOp });
    persist(db);
    res.json({ ok: true, event: e, referral });
  });

  r.patch("/health-events/:id", need("health:write"), (req, res) => {
    const e = db.healthEvents.find((x) => x.id === req.params.id);
    if (!e) return res.status(404).json({ error: "Not found." });
    if (!STATUSES.includes((req.body || {}).status)) return bad(res, "Unknown status.");
    e.status = req.body.status; if (req.body.status === "DONE" && !e.date) e.date = today();
    audit(db, req.user, "HEALTH_EVENT_UPDATE", "health_event", e.id, `Status ${e.status}`);
    persist(db);
    res.json({ ok: true, event: e });
  });

  // ---------- referrals ----------
  r.get("/referrals", need("referral:read", "concern:create"), (req, res) => {
    let rows = db.referrals;
    if (!req.user.perms.includes("referral:read")) rows = rows.filter((x) => x.createdBy === req.user.id);
    res.json({ referrals: rows.slice().reverse() });
  });
  r.post("/referrals", need("referral:write"), (req, res) => {
    const b = req.body || {};
    if (!["MOTHER", "CHILD"].includes(b.subjectType) || !b.subjectId || !String(b.reason || "").trim()) return bad(res, "Choose who this is for and give a reason.");
    const ref = makeReferral(db, req.user, { subjectType: b.subjectType, subjectId: b.subjectId, reason: String(b.reason).slice(0, 500), source: "MANUAL", referredTo: b.referredTo, followUpDate: b.followUpDate || null, urgent: !!b.urgent });
    persist(db);
    res.json({ ok: true, referral: ref });
  });
  // Teachers can raise a concern. It is routed to the worker as an open referral request, nothing more.
  r.post("/concerns", need("concern:create"), (req, res) => {
    const b = req.body || {};
    const child = db.children.find((c) => c.id === b.childId);
    if (!child || child.ageCategory !== "CHILD_3_6Y") return bad(res, "Choose a child in your class.");
    if (!String(b.note || "").trim()) return bad(res, "Describe what you noticed.");
    const ref = makeReferral(db, req.user, { subjectType: "CHILD", subjectId: child.id, reason: `Teacher concern: ${String(b.note).slice(0, 400)}`, source: "TEACHER_CONCERN", referredTo: "ANM" });
    persist(db);
    res.json({ ok: true, id: ref.id, message: "Sent to the Anganwadi worker." });
  });
  r.patch("/referrals/:id", need("referral:write"), (req, res) => {
    const x = db.referrals.find((q) => q.id === req.params.id);
    if (!x) return res.status(404).json({ error: "Not found." });
    const s = (req.body || {}).status;
    if (!["OPEN", "ACKNOWLEDGED", "COMPLETED"].includes(s)) return bad(res, "Unknown status.");
    x.status = s; x.history.push({ at: new Date().toISOString(), status: s });
    audit(db, req.user, "REFERRAL_UPDATE", "referral", x.id, `Status ${s}`);
    persist(db);
    res.json({ ok: true, referral: x });
  });

  r.get("/education", need("maternal:read", "children:read:all"), (req, res) => res.json({ topics: education }));

  app.use("/api", r);
}

/** Shared by the form route and the voice command executor. */
function registerMother(ctx, user, b, via) {
  const { db } = ctx;
  const name = String(b.name || "").trim();
    const ageGiven = b.age !== undefined && b.age !== null && b.age !== "";
  const age = ageGiven ? Number(b.age) : null;
    const t = istDate();
    const reg = b.registrationDate || t;
    const edd = b.edd || null;
    const errors = [];
    if (name.length < 2) errors.push("Mother's name is required.");
    if (ageGiven && (!Number.isInteger(age) || age < 12 || age > 55)) errors.push("Age must be a whole number between 12 and 55.");
    if (!validDate(reg) || reg > t) errors.push("Registration date must be today or earlier.");
    if (edd && (!validDate(edd) || daysBetween(reg, edd) < 0 || daysBetween(reg, edd) > 300)) errors.push("Expected delivery date must be within 300 days after registration.");
    if (b.contact && !/^[0-9X+\- ]{8,15}$/.test(String(b.contact))) errors.push("Contact number looks wrong.");
    if (errors.length) return { error: errors[0], errors, status: 400 };
    const dup = db.mothers.find((m) => norm(m.name) === norm(name) && motherStatus(m, new Date(t + "T12:00:00")) === "PREGNANT" && (!b.contact || !m.contact || m.contact === b.contact));
    if (dup) return { ...{ error: `${dup.name} already has an open pregnancy registration.`, code: "DUPLICATE", existingId: dup.id }, status: 409 };
    const m = {
      id: nextId("mother"), name, age, contact: b.contact || "", village: b.village || "", address: b.address || "", awcCode: user.awcCode,
      registrationDate: reg, pregnancies: [{ id: nextId("preg"), registeredOn: reg, edd, closedOn: null, outcome: null }],
      beneficiaryStatus: "ACTIVE", incomplete: [!ageGiven && "age", !b.contact && "contact", !edd && "edd", !b.address && !b.village && "address"].filter(Boolean),
      createdBy: user.id, via: (via && via.via) || "form"
    };
    db.mothers.push(m);
    audit(db, user, "MOTHER_REGISTER", "mother", m.id, `Registered ${name} as pregnant beneficiary`, via);
    persist(db);
    return { ok: true, mother: decorateMother(db, m, t), updated: ["pregnancy register", "nutrition distribution list", "home-visit schedule", "monthly report"] };
}

/** Shared by the form route and the voice command executor. Returns {ok,...} or {error,status}. */
function recordDistribution(ctx, user, b, via) {
  const { db } = ctx;
  const t = istDate();
  const group = b.group;
  if (!GROUPS.includes(group)) return { error: "Choose a beneficiary group.", status: 400 };
  const date = b.date || t;
  if (!validDate(date) || date > t) return { error: "Distribution date cannot be in the future.", status: 400 };
  if (daysBetween(date, t) > 31) return { error: "Records older than 31 days cannot be added here.", status: 400 };
  const allowed = programme.distribution[group].items;
  const items = (Array.isArray(b.items) && b.items.length ? b.items : allowed).filter((i) => allowed.includes(i));
  if (!items.length) return { error: "No valid items for this group.", status: 400 };
  const members = groupMembers(db, group, t);
  let served = Number(b.served), absent = Number(b.absent || 0), per = null, mode = "HEADCOUNT_ONLY";
  if (Array.isArray(b.perBeneficiary) && b.perBeneficiary.length) {
    const ids = new Set(members.map((m) => m.id));
    if (b.perBeneficiary.some((p) => !ids.has(p.id) || !["GIVEN", "ABSENT", "MISSED"].includes(p.status))) return { error: "A beneficiary in this record does not belong to this group.", status: 400 };
    per = b.perBeneficiary.map((p) => ({ id: p.id, status: p.status }));
    served = per.filter((p) => p.status === "GIVEN").length; absent = per.length - served; mode = "PER_BENEFICIARY";
  }
  if (!Number.isInteger(served) || served < 0 || !Number.isInteger(absent) || absent < 0) return { error: "Counts must be whole numbers.", status: 400 };
  if (served + absent === 0) return { error: "Enter how many were served or absent.", status: 400 };
  const warnings = [];
  if (mode === "HEADCOUNT_ONLY" && served + absent !== members.length) warnings.push(`You entered ${served + absent} but ${members.length} are registered in this group. Saved as a headcount only, so beneficiary-wise history is not updated.`);
  if (mode === "HEADCOUNT_ONLY" && served + absent === members.length) warnings.push("Counts match the register but no names were marked, so beneficiary-wise history is not updated.");
  const existing = db.distributions.find((d) => d.date === date && d.group === group && !d.superseded);
  if (existing && !b.replace) return { error: `A ${programme.distribution[group].label} distribution is already recorded for ${date}.`, code: "DUPLICATE", existing, status: 409 };
  if (existing) existing.superseded = true;
  const rec = { id: nextId("dist"), date, group, items, served, absent, perBeneficiary: per, mode, by: user.id, replaces: existing ? existing.id : null, createdAt: new Date().toISOString() };
  db.distributions.push(rec);
  // Enter once, update everywhere: attendance for child groups, nutrition history, stock, monthly report (derived).
  if (per && (group === "CHILD_3_6Y" || group === "CHILD_6M_3Y")) per.forEach((p) => { if (date === t) db.attendanceMap[p.id] = p.status === "GIVEN"; });
  if (per && (group === "CHILD_3_6Y" || group === "CHILD_6M_3Y")) per.filter((p) => p.status === "GIVEN").forEach((p) => db.nutritionObservations.push({ id: db.nutritionObservations.length + 1, childId: p.id, timestampEpochMs: new Date(date + "T12:00:00").getTime(), mealDetails: items.map((i) => ({ HOT_MEAL: "Hot cooked meal", THR: "Take-home ration", EGG: "Egg", MILK: "Milk" }[i])).join(", "), appetiteNotes: "Recorded from distribution register", hadIllness: false, source: "distribution" }));
  const stock = stockSnapshot(db);
  const lowStock = stock.filter((s) => s.balance < 0 || s.low).map((s) => `${s.item} stock is ${s.balance < 0 ? "below zero" : "running low"} (${s.balance} ${s.unit})`);
  audit(db, user, existing ? "DISTRIBUTION_REPLACE" : "DISTRIBUTION_RECORD", "distribution", rec.id, `${group}: ${served} served, ${absent} absent on ${date}`, via);
  persist(db);
  return { ok: true, distribution: rec, warnings, stockWarnings: lowStock, stock, updated: ["distribution register", "food stock", per ? "beneficiary history" : null, per && group.startsWith("CHILD") ? "attendance" : null, "monthly report"].filter(Boolean) };
}

function recordHomeVisit(ctx, user, b, via) {
  const { db } = ctx;
  const t = istDate();
  if (!["MOTHER", "CHILD"].includes(b.beneficiaryType)) return { error: "Choose mother or child.", status: 400 };
  const mother = b.beneficiaryType === "MOTHER" ? db.mothers.find((m) => m.id === b.beneficiaryId) : null;
  const child = b.beneficiaryType === "CHILD" ? db.children.find((c) => c.id === b.beneficiaryId) : null;
  if (!mother && !child) return { error: "Beneficiary not found.", status: 400 };
  const date = b.date || t;
  if (!validDate(date) || date > t) return { error: "Visit date cannot be in the future.", status: 400 };
  if (b.followUpDate && (!validDate(b.followUpDate) || b.followUpDate < date)) return { error: "Follow-up date must be on or after the visit date.", status: 400 };
  const dup = db.homeVisits.find((v) => v.beneficiaryId === b.beneficiaryId && v.date === date && !v.superseded);
  if (dup && !b.allowSecond) return { error: "A home visit for this person is already recorded on this date.", code: "DUPLICATE", existing: dup, status: 409 };
  const v = { id: nextId("hv"), date, beneficiaryType: b.beneficiaryType, beneficiaryId: b.beneficiaryId, counselling: !!b.counselling, topics: (b.topics || []).map(String).slice(0, 8), concerns: String(b.concerns || "").slice(0, 500), followUpDate: b.followUpDate || null, by: user.id, createdAt: new Date().toISOString() };
  db.homeVisits.push(v);
  audit(db, user, "HOME_VISIT", "home_visit", v.id, `Home visit for ${(mother || child).name}${v.counselling ? ", counselling provided" : ""}`, via);
  persist(db);
  return { ok: true, visit: v, who: (mother || child).name, updated: ["home visit register", "beneficiary record", v.followUpDate ? "follow-up reminders" : null, "monthly report"].filter(Boolean) };
}

module.exports = { mount, registerMother, recordDistribution, recordHomeVisit, makeReferral, decorateMother, groupMembers, stockSnapshot, issuesOf, validDate, norm };
