// Activity photos: consent per child, manual tagging, withdrawal deletes, teacher limited to the pre-school group.
const test = require("node:test");
const assert = require("node:assert");
const { start, stop, call, login, reset } = require("./helpers");

test.before(start);
test.after(stop);
test.beforeEach(reset);

const IMG = "data:image/jpeg;base64," + "A".repeat(400);
const IMG2 = "data:image/jpeg;base64," + "B".repeat(400);

test("media: no photo without consent for every tagged child, and no automatic face matching", async () => {
  const W = await login("ANGANWADI_WORKER");
  let r = await call("POST", "/api/media", { token: W, body: { imageDataUrl: IMG, childIds: ["child_gopi"], allVisibleTagged: true } });
  assert.equal(r.status, 400); assert.equal(r.json.code, "NO_CONSENT");
  r = await call("POST", "/api/media/consents/child_gopi", { token: W, body: { by: "", method: "verbal" } });
  assert.equal(r.status, 400);
  r = await call("POST", "/api/media/consents/child_gopi", { token: W, body: { by: "Smt. Kamala (mother)", method: "signed" } });
  assert.equal(r.status, 200);
  r = await call("POST", "/api/media", { token: W, body: { imageDataUrl: IMG, childIds: ["child_gopi"] } });
  assert.equal(r.status, 400, "the worker must confirm every visible child is tagged");
  r = await call("POST", "/api/media", { token: W, body: { imageDataUrl: IMG, caption: "Rhymes", childIds: ["child_gopi"], allVisibleTagged: true } });
  assert.equal(r.status, 200);
  assert.equal(r.json.item.faceMatching, "NOT_ENABLED");
  assert.equal(r.json.item.tagging, "MANUAL");
  r = await call("POST", "/api/media", { token: W, body: { imageDataUrl: IMG, childIds: ["child_gopi"], allVisibleTagged: true } });
  assert.equal(r.status, 409, "the same photo is not saved twice");
  r = await call("POST", "/api/media", { token: W, body: { imageDataUrl: "data:image/jpeg;base64," + "A".repeat(1300000), childIds: ["child_gopi"], allVisibleTagged: true } });
  assert.equal(r.status, 413);
  r = await call("POST", "/api/media", { token: W, body: { imageDataUrl: "data:text/html;base64,PGI+", childIds: ["child_gopi"], allVisibleTagged: true } });
  assert.equal(r.status, 400);
});

test("media: withdrawing consent deletes every photo the child is tagged in, group photos included", async () => {
  const W = await login("ANGANWADI_WORKER");
  for (const id of ["child_gopi", "child_durga"]) await call("POST", `/api/media/consents/${id}`, { token: W, body: { by: "Parent", method: "verbal" } });
  await call("POST", "/api/media", { token: W, body: { imageDataUrl: IMG, childIds: ["child_gopi", "child_durga"], allVisibleTagged: true } });
  await call("POST", "/api/media", { token: W, body: { imageDataUrl: IMG2, childIds: ["child_durga"], allVisibleTagged: true } });
  let list = await call("GET", "/api/media", { token: W });
  assert.equal(list.json.items.length, 2);
  const r = await call("POST", "/api/media/consents/child_gopi/withdraw", { token: W });
  assert.equal(r.json.deleted, 1);
  list = await call("GET", "/api/media", { token: W });
  assert.equal(list.json.items.length, 1);
  assert.deepEqual(list.json.items[0].childIds, ["child_durga"]);
  const img = await call("GET", `/api/media/${list.json.items[0].id}/image`, { token: W });
  assert.equal(img.json.imageDataUrl, IMG2);
  // a child without consent cannot be added by re-tagging
  const t = await call("PUT", `/api/media/${list.json.items[0].id}/tags`, { token: W, body: { childIds: ["child_durga", "child_gopi"] } });
  assert.equal(t.status, 400);
  const audit = await call("GET", "/api/audit", { token: W });
  if (audit.status === 200) assert.ok(JSON.stringify(audit.json).includes("MEDIA_CONSENT_WITHDRAWN"));
});

test("media: the teacher works only with the pre-school group", async () => {
  const W = await login("ANGANWADI_WORKER"), T = await login("PREPRIMARY_TEACHER");
  const kids = (await call("GET", "/api/media/consents", { token: T })).json.children.map((c) => c.id);
  assert.ok(kids.includes("child_gopi"));
  assert.ok(!kids.includes("child_ananya"), "no infant in the teacher's list");
  let r = await call("POST", "/api/media/consents/child_ananya", { token: T, body: { by: "Parent", method: "verbal" } });
  assert.equal(r.status, 404);
  // a photo the worker took of an infant is not visible to the teacher
  await call("POST", "/api/media/consents/child_ananya", { token: W, body: { by: "Parent", method: "verbal" } });
  r = await call("POST", "/api/media", { token: W, body: { imageDataUrl: IMG, childIds: ["child_ananya"], allVisibleTagged: true } });
  assert.equal(r.status, 200);
  const list = await call("GET", "/api/media", { token: T });
  assert.equal(list.json.items.length, 0);
  assert.equal((await call("GET", `/api/media/${r.json.item.id}/image`, { token: T })).status, 404);
  assert.equal((await call("DELETE", `/api/media/${r.json.item.id}`, { token: T })).status, 404);
});
