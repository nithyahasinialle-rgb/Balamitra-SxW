/**
 * Activity photos with parent consent and manual child tagging.
 *
 * What it does: keeps classroom and centre activity photos on this device, tagged by hand with the children in them.
 * A photo is saved only when every tagged child has a parent's or guardian's consent on record, and the worker confirms
 * that every child who can be seen in the photo is tagged. Consent can be withdrawn at any time: every photo the child is
 * tagged in is then deleted. Every action is written to the audit trail.
 *
 * What it does not do: recognise or match faces. Automatic face matching is NOT enabled ("faceMatching: NOT_ENABLED").
 * It would need a verified method, a separate explicit consent and a privacy review first, so nothing here pretends to
 * identify a child from a face. Nothing is uploaded: in the Android app the photos stay in the database on the phone.
 */
const express = require("express");
const { need, can } = require("./auth");
const { nextId, audit, persist } = require("./store");
const { istDate } = require("./clock");

const MAX_BYTES = 900 * 1024; // one photo is one database row; this keeps it far below Android's 2 MB row limit
const METHODS = ["verbal", "signed", "thumbprint"];
const FACE_MATCHING = "NOT_ENABLED";

// FNV-1a over the image text: enough to refuse the same photo twice, not a security hash.
function fingerprint(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `${s.length.toString(36)}-${h.toString(36)}`;
}

function ensure(db) {
  if (!Array.isArray(db.activityMedia)) db.activityMedia = [];
  if (!db.mediaImages || typeof db.mediaImages !== "object") db.mediaImages = {};
  if (!db.mediaConsents || typeof db.mediaConsents !== "object") db.mediaConsents = {};
}

/** Children this user may photograph and tag: the teacher only the pre-school group, the worker every enrolled child. */
function allowedChildren(db, user) {
  const all = db.children.filter((c) => c.ageCategory !== "ABOVE_6Y");
  return can(user, "children:read:all") ? all : all.filter((c) => c.ageCategory === "CHILD_3_6Y");
}
const consentOf = (db, id) => { const c = db.mediaConsents[id]; return c && c.status === "GIVEN" ? c : null; };

function mount(app, ctx) {
  const { db } = ctx;
  ensure(db);
  const r = express.Router();

  r.get("/media/consents", need("media:read"), (req, res) => {
    ensure(db);
    res.json({
      faceMatching: FACE_MATCHING,
      children: allowedChildren(db, req.user).map((c) => {
        const k = db.mediaConsents[c.id];
        return { id: c.id, name: c.name, ageLabel: c.ageLabel, consent: k ? { status: k.status, by: k.by, method: k.method, givenAt: k.givenAt, withdrawnAt: k.withdrawnAt || null } : null };
      })
    });
  });

  r.post("/media/consents/:childId", need("media:write"), (req, res) => {
    ensure(db);
    const child = allowedChildren(db, req.user).find((c) => c.id === req.params.childId);
    if (!child) return res.status(404).json({ error: "Child not found for your role." });
    const b = req.body || {};
    const by = String(b.by || "").trim().slice(0, 80);
    if (!by) return res.status(400).json({ error: "Write who gave consent (the parent or guardian)." });
    const method = METHODS.includes(b.method) ? b.method : "verbal";
    db.mediaConsents[child.id] = { status: "GIVEN", by, method, scope: "activity_photos", givenAt: new Date().toISOString(), recordedBy: req.user.id, withdrawnAt: null };
    audit(db, req.user, "MEDIA_CONSENT_GIVEN", "child", child.id, `${child.name}: photo consent from ${by} (${method})`, { clientOp: req.clientOp });
    persist(db);
    res.json({ ok: true, consent: db.mediaConsents[child.id] });
  });

  r.post("/media/consents/:childId/withdraw", need("media:write"), (req, res) => {
    ensure(db);
    const child = allowedChildren(db, req.user).find((c) => c.id === req.params.childId);
    if (!child) return res.status(404).json({ error: "Child not found for your role." });
    const k = db.mediaConsents[child.id];
    if (!k || k.status !== "GIVEN") return res.status(400).json({ error: "There is no consent to withdraw for this child." });
    // Withdrawal deletes every photo the child is tagged in, including group photos: the child can be seen in them.
    const gone = db.activityMedia.filter((m) => m.childIds.includes(child.id));
    gone.forEach((m) => delete db.mediaImages[m.id]);
    db.activityMedia = db.activityMedia.filter((m) => !m.childIds.includes(child.id));
    k.status = "WITHDRAWN"; k.withdrawnAt = new Date().toISOString();
    audit(db, req.user, "MEDIA_CONSENT_WITHDRAWN", "child", child.id, `${child.name}: consent withdrawn, ${gone.length} photo(s) deleted`, { clientOp: req.clientOp });
    persist(db);
    res.json({ ok: true, deleted: gone.length });
  });

  r.get("/media", need("media:read"), (req, res) => {
    ensure(db);
    const ok = new Set(allowedChildren(db, req.user).map((c) => c.id));
    const names = Object.fromEntries(db.children.map((c) => [c.id, c.name]));
    const items = db.activityMedia.filter((m) => m.childIds.every((id) => ok.has(id))).slice().reverse()
      .map((m) => ({ ...m, children: m.childIds.map((id) => ({ id, name: names[id] || id })) }));
    res.json({ faceMatching: FACE_MATCHING, items });
  });

  r.get("/media/:id/image", need("media:read"), (req, res) => {
    ensure(db);
    const m = db.activityMedia.find((x) => x.id === req.params.id);
    const ok = new Set(allowedChildren(db, req.user).map((c) => c.id));
    if (!m || !m.childIds.every((id) => ok.has(id))) return res.status(404).json({ error: "Photo not found." });
    const img = db.mediaImages[m.id];
    if (!img) return res.status(404).json({ error: "Photo not available (it may have been deleted)." });
    res.json({ imageDataUrl: img });
  });

  r.post("/media", need("media:write"), (req, res) => {
    ensure(db);
    const b = req.body || {};
    const img = String(b.imageDataUrl || "");
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(img);
    if (!m) return res.status(400).json({ error: "Attach a JPEG, PNG or WebP photo." });
    const bytes = Math.floor((m[2].length * 3) / 4);
    if (bytes > MAX_BYTES) return res.status(413).json({ error: "Photo is too large. It was not saved." });
    const allowed = allowedChildren(db, req.user);
    const ids = [...new Set(Array.isArray(b.childIds) ? b.childIds.map(String) : [])];
    if (!ids.length) return res.status(400).json({ error: "Tag at least one child who is in the photo." });
    const unknown = ids.filter((id) => !allowed.some((c) => c.id === id));
    if (unknown.length) return res.status(400).json({ error: "One or more tagged children are not in your list." });
    const noConsent = ids.filter((id) => !consentOf(db, id)).map((id) => allowed.find((c) => c.id === id).name);
    if (noConsent.length) return res.status(400).json({ error: `No parent consent on record for: ${noConsent.join(", ")}. Nothing was saved.`, code: "NO_CONSENT", children: noConsent });
    if (b.allVisibleTagged !== true) return res.status(400).json({ error: "Confirm that every child who can be seen in the photo is tagged and has consent." });
    const fp = fingerprint(img);
    const dup = db.activityMedia.find((x) => x.fingerprint === fp);
    if (dup) return res.status(409).json({ error: "This photo is already saved.", code: "DUPLICATE", existing: dup.id });
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || "")) && b.date <= istDate() ? b.date : istDate();
    const item = {
      id: nextId("med"), date, caption: String(b.caption || "").trim().slice(0, 140), childIds: ids, bytes, fingerprint: fp,
      takenBy: req.user.id, createdAt: new Date().toISOString(), tagging: "MANUAL", faceMatching: FACE_MATCHING
    };
    db.activityMedia.push(item);
    db.mediaImages[item.id] = img;
    audit(db, req.user, "MEDIA_ADDED", "activity_media", item.id, `Activity photo, ${ids.length} child(ren) tagged by hand`, { clientOp: req.clientOp });
    persist(db);
    res.json({ ok: true, item, updated: ["activity photos"] });
  });

  r.put("/media/:id/tags", need("media:write"), (req, res) => {
    ensure(db);
    const item = db.activityMedia.find((x) => x.id === req.params.id);
    const allowed = allowedChildren(db, req.user);
    if (!item || !item.childIds.every((id) => allowed.some((c) => c.id === id))) return res.status(404).json({ error: "Photo not found." });
    const ids = [...new Set(Array.isArray((req.body || {}).childIds) ? req.body.childIds.map(String) : [])];
    if (!ids.length) return res.status(400).json({ error: "Tag at least one child, or delete the photo." });
    if (ids.some((id) => !allowed.some((c) => c.id === id))) return res.status(400).json({ error: "One or more tagged children are not in your list." });
    const noConsent = ids.filter((id) => !consentOf(db, id)).map((id) => allowed.find((c) => c.id === id).name);
    if (noConsent.length) return res.status(400).json({ error: `No parent consent on record for: ${noConsent.join(", ")}. Tags were not changed.`, code: "NO_CONSENT" });
    item.childIds = ids;
    audit(db, req.user, "MEDIA_RETAGGED", "activity_media", item.id, `Tags changed by hand: ${ids.length} child(ren)`, { clientOp: req.clientOp });
    persist(db);
    res.json({ ok: true, item });
  });

  r.delete("/media/:id", need("media:write"), (req, res) => {
    ensure(db);
    const item = db.activityMedia.find((x) => x.id === req.params.id);
    const allowed = allowedChildren(db, req.user);
    if (!item || !item.childIds.every((id) => allowed.some((c) => c.id === id))) return res.status(404).json({ error: "Photo not found." });
    db.activityMedia = db.activityMedia.filter((x) => x.id !== item.id);
    delete db.mediaImages[item.id];
    audit(db, req.user, "MEDIA_DELETED", "activity_media", item.id, "Activity photo deleted", { clientOp: req.clientOp });
    persist(db);
    res.json({ ok: true });
  });

  app.use("/api", r);
}

module.exports = { mount, fingerprint, FACE_MATCHING, MAX_BYTES };
