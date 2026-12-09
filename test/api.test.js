const test = require("node:test");
const assert = require("node:assert");
const { start, stop, call, login, reset } = require("./helpers");
const { normalise, classify } = require("../src/commands");

let W, T;
test.before(async () => { await start(); W = await login("ANGANWADI_WORKER"); T = await login("PREPRIMARY_TEACHER"); });
test.after(stop);
test.beforeEach(reset);

test("API requires sign-in; health is open", async () => {
  assert.equal((await call("GET", "/api/state")).status, 401);
  assert.equal((await call("GET", "/api/health")).status, 200);
});
test("wrong password rejected", async () => {
  assert.equal((await call("POST", "/api/auth/login", { body: { username: "aww.padmavathi", password: "nope" } })).status, 401);
  assert.equal((await call("POST", "/api/auth/login", { body: { username: "aww.padmavathi", password: "balamitra-demo" } })).status, 200);
});

test("RBAC: teacher sees only 3-6y children without sensitive fields", async () => {
  const s = (await call("GET", "/api/state", { token: T })).json;
  assert.ok(s.children.length > 0);
  assert.ok(s.children.every((c) => c.ageCategory === "CHILD_3_6Y"));
  assert.ok(s.children.every((c) => c.aadhaarLast4 === undefined && c.growthHistory === undefined && c.nutritionHistory === undefined));
});
test("RBAC: teacher blocked from maternal, growth, visual, distribution, csv", async () => {
  for (const [m, p] of [["GET", "/api/maternal"], ["POST", "/api/growth"], ["GET", "/api/visual/observations"], ["POST", "/api/distribution"], ["GET", "/api/poshan-csv"], ["GET", "/api/registers/pregnancy"], ["POST", "/api/children"]]) {
    const r = await call(m, p, { token: T, body: {} });
    assert.equal(r.status, 403, `${m} ${p} -> ${r.status}`);
  }
});
test("RBAC: teacher registers limited", async () => {
  const l = (await call("GET", "/api/registers", { token: T })).json.registers.map((r) => r.id);
  assert.ok(l.includes("preschool-attendance") && !l.includes("pregnancy") && !l.includes("referral"));
});

test("age categories come from DOB, with boundaries", async () => {
  const s = (await call("GET", "/api/state", { token: W })).json;
  const byName = Object.fromEntries(s.children.map((c) => [c.name, c]));
  assert.equal(byName.Kavya.ageCategory, "CHILD_0_6M");
  assert.equal(byName.Ananya.ageCategory, "CHILD_6M_3Y");
  assert.equal(byName.Vihaan.ageCategory, "CHILD_6M_3Y"); // 35 months, turns 3 in ~14 days
  assert.ok(byName.Vihaan.nextTransition);
});
test("registering a child by DOB classifies it; future DOB rejected", async () => {
  const r = await call("POST", "/api/children", { token: W, body: { name: "Tiny", dob: new Date(Date.now() - 100 * 86400000).toISOString().slice(0, 10), gender: "F" } });
  assert.equal(r.status, 200); assert.equal(r.json.ageCategory, "CHILD_0_6M");
  assert.equal((await call("POST", "/api/children", { token: W, body: { name: "Bad", dob: "2999-01-01" } })).status, 400);
});

test("maternal: register, duplicate blocked, birth creates linked child", async () => {
  const r = await call("POST", "/api/maternal", { token: W, body: { name: "Test Mother", age: 25, edd: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10) } });
  assert.equal(r.status, 200);
  const id = r.json.mother.id;
  assert.equal((await call("POST", "/api/maternal", { token: W, body: { name: "Test Mother" } })).status, 409);
  const b = await call("POST", `/api/maternal/${id}/birth`, { token: W, body: { birthDate: new Date().toISOString().slice(0, 10), babies: [{ name: "Baby Test", sex: "F" }] } });
  assert.equal(b.status, 200, JSON.stringify(b.json));
  const s = (await call("GET", "/api/state", { token: W })).json;
  const baby = s.children.find((c) => c.name === "Baby Test");
  assert.ok(baby && baby.ageCategory === "CHILD_0_6M" && baby.motherId === id);
  const m = (await call("GET", `/api/maternal/${id}`, { token: W })).json;
  assert.ok(JSON.stringify(m).includes("LIVE_BIRTH"));
});
test("maternal: birth weight only with source", async () => {
  const id = (await call("POST", "/api/maternal", { token: W, body: { name: "Weighty Mother" } })).json.mother.id;
  const r = await call("POST", `/api/maternal/${id}/birth`, { token: W, body: { birthDate: new Date().toISOString().slice(0, 10), babies: [{ name: "B", sex: "M", birthWeightKg: 3 }] } });
  assert.equal(r.status, 400);
});

test("distribution: duplicate blocked, replace works, stock deducts", async () => {
  const body = { group: "PREGNANT", served: 4, absent: 1, date: undefined };
  const before = (await call("GET", "/api/registers/stock", { token: W })).json.rows.find((x) => x.id === "EGG").balance;
  const a = await call("POST", "/api/distribution", { token: W, body });
  assert.equal(a.status, 200);
  assert.equal((await call("POST", "/api/distribution", { token: W, body })).status, 409);
  assert.equal((await call("POST", "/api/distribution", { token: W, body: { ...body, replace: true, served: 3 } })).status, 200);
  const after = (await call("GET", "/api/registers/stock", { token: W })).json.rows.find((x) => x.id === "EGG").balance;
  assert.equal(before - after, 3);
});

test("growth: ENTER ONCE updates profile, register and report", async () => {
  const s = (await call("GET", "/api/state", { token: W })).json;
  const c = s.children.find((x) => x.name === "Ananya");
  const g = await call("POST", "/api/growth", { token: W, body: { childId: c.id, weightKg: 8.4 } });
  assert.equal(g.status, 200);
  const s2 = (await call("GET", "/api/state", { token: W })).json;
  assert.equal(s2.children.find((x) => x.id === c.id).latestWeightKg, 8.4);
  const reg = (await call("GET", "/api/registers/growth", { token: W })).json.rows.find((r) => r.id === c.id);
  assert.equal(reg.weight, 8.4); assert.equal(reg.status, "Up to date");
  assert.equal((await call("POST", "/api/growth", { token: W, body: { childId: c.id, weightKg: 84 } })).status, 400);
});

test("preschool attendance syncs the live register; locked unless replaced", async () => {
  const p = (await call("GET", "/api/preschool", { token: T })).json;
  const ids = p.children.map((c) => c.id);
  const r = await call("POST", "/api/preschool/attendance", { token: T, body: { presentIds: ids.slice(1) } });
  assert.equal(r.status, 200);
  assert.equal((await call("POST", "/api/preschool/attendance", { token: T, body: { presentIds: ids } })).status, 409);
  const s = (await call("GET", "/api/state", { token: T })).json;
  assert.equal(s.attendanceMap[ids[0]], false);
});

test("visual: consent required; quality gate; outcomes limited to four", async () => {
  const lib = (await call("GET", "/api/visual/library", { token: W })).json;
  assert.equal(lib.categories.length, 8);
  const s = (await call("GET", "/api/state", { token: W })).json;
  const c = s.children[0];
  const noConsent = await call("POST", "/api/visual/observations", { token: W, body: { childId: c.id, category: lib.categories[0].id } });
  assert.equal(noConsent.status, 400);
});

test("tasks and monthly report are role-filtered", async () => {
  const wt = (await call("GET", "/api/tasks", { token: W })).json.tasks;
  assert.ok(wt.length > 0);
  const tt = (await call("GET", "/api/tasks", { token: T })).json.tasks;
  assert.ok(tt.every((x) => ["preschool_attendance", "activity", "learning"].includes(x.kind)));
  const rep = (await call("GET", "/api/reports/monthly", { token: T })).json;
  assert.equal(rep.maternal, undefined); assert.ok(rep.preschool);
  const full = (await call("GET", "/api/reports/monthly?lang=te", { token: W })).json;
  assert.ok(full.maternal && full.summary.length > 2 && full.summaryLang === "te");
});

test("commands: normalise numbers", () => {
  assert.equal(normalise("twenty four pregnant women"), "24 pregnant women");
  assert.equal(normalise("weight eight point four kg"), "weight 8.4 kg");
  assert.equal(normalise("२४ गर्भवती"), "24 गर्भवती");
});
test("commands: classification across languages", () => {
  assert.equal(classify(normalise("Distributed nutrition to 24 pregnant women, 2 absent")), "DISTRIBUTION");
  assert.equal(classify(normalise("Complete preschool attendance with 22 present")), "PRESCHOOL_ATTENDANCE");
  assert.equal(classify(normalise("Record weight 8.4 kg for Chitti")), "RECORD_GROWTH");
  assert.equal(classify(normalise("Register pregnant woman Swathi")), "REGISTER_PREGNANCY");
  assert.equal(classify(normalise("Show children aged 6 months to 3 years with missing growth")), "QUERY_MISSING_GROWTH");
  assert.equal(classify(normalise("Open registers")), "NAV");
});
test("commands: teacher cannot run maternal command", async () => {
  const r = await call("POST", "/api/commands/parse", { token: T, body: { text: "Register pregnant woman Lata" } });
  assert.equal(r.json.ok, false); assert.ok(r.json.denied);
  const e = await call("POST", "/api/commands/execute", { token: T, body: { text: "Register pregnant woman Lata" } });
  assert.equal(e.status, 403);
});
test("commands: preview does not write; execute writes once (idempotent)", async () => {
  const text = "Register pregnant woman Lata, age 23, due in 5 months";
  const p = await call("POST", "/api/commands/parse", { token: W, body: { text } });
  assert.equal(p.json.intent, "REGISTER_PREGNANCY"); assert.ok(p.json.canExecute);
  assert.equal((await call("GET", "/api/maternal", { token: W })).json.mothers.filter((m) => m.name === "Lata").length, 0);
  const e1 = await call("POST", "/api/commands/execute", { token: W, body: { text }, op: "op-1" });
  assert.equal(e1.status, 200, JSON.stringify(e1.json));
  const e2 = await call("POST", "/api/commands/execute", { token: W, body: { text }, op: "op-1" });
  assert.equal(e2.json.replayed, true);
  assert.equal((await call("GET", "/api/maternal", { token: W })).json.mothers.filter((m) => m.name === "Lata").length, 1);
  const aud = (await call("GET", "/api/audit", { token: W })).json.audit;
  assert.ok(aud.some((a) => a.action === "MOTHER_REGISTER" && a.via === "voice"));
});
test("commands: headcount mismatch warns and falls back to headcount-only", async () => {
  const p = (await call("POST", "/api/commands/parse", { token: W, body: { text: "Distributed nutrition to 24 pregnant women, 2 absent" } })).json;
  assert.equal(p.entities.served, 24); assert.equal(p.entities.absent, 2); assert.equal(p.entities.mode, "HEADCOUNT_ONLY");
  assert.ok(p.validation.warnings.length > 0);
  const e = await call("POST", "/api/commands/execute", { token: W, body: { text: "Distributed nutrition to 24 pregnant women, 2 absent" } });
  assert.equal(e.status, 200);
});
test("commands: weight sanity check blocks 84 kg", async () => {
  const p = (await call("POST", "/api/commands/parse", { token: W, body: { text: "Record weight 84 kg for Chitti" } })).json;
  assert.equal(p.canExecute, false); assert.ok(p.validation.errors.length);
});
test("commands: attendance asks who was absent, then completes", async () => {
  const text = "Complete preschool attendance with 2 present";
  const p = (await call("POST", "/api/commands/parse", { token: T, body: { text } })).json;
  assert.equal(p.canExecute, false);
  const need = p.needsInput.find((n) => n.key === "absentIds");
  assert.ok(need);
  const absentIds = need.options.slice(0, need.count).map((o) => o.value);
  const e = await call("POST", "/api/commands/execute", { token: T, body: { text, choices: { absentIds } } });
  assert.equal(e.status, 200, JSON.stringify(e.json));
});
test("commands: unknown text changes nothing", async () => {
  const p = (await call("POST", "/api/commands/parse", { token: W, body: { text: "blah blah" } })).json;
  assert.equal(p.ok, false);
});

test("visual: valid photo with consent records one of the four outcomes, never a diagnosis", async () => {
  const s = (await call("GET", "/api/state", { token: W })).json;
  const lib = (await call("GET", "/api/visual/library", { token: W })).json;
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  const base = { childId: s.children[0].id, category: lib.categories[0].id, consent: { given: true, by: "Mother" }, imageDataUrl: png };
  const poor = await call("POST", "/api/visual/observations", { token: W, body: { ...base, metrics: { width: 1, height: 1, brightness: 10, sharpness: 1 }, features: [] } });
  assert.equal(poor.status, 200);
  assert.equal(poor.json.observation.outcome, "IMAGE_QUALITY_INSUFFICIENT");
  const good = { width: 900, height: 900, brightness: 120, sharpness: 300 };
  const ok = await call("POST", "/api/visual/observations", { token: W, body: { ...base, metrics: good, features: [] } });
  assert.equal(ok.json.observation.outcome, "NO_OBVIOUS_CONCERN");
  assert.match(ok.json.guidance, /does not mean the child is healthy/);
  const feat = await call("POST", "/api/visual/observations", { token: W, body: { ...base, metrics: good, features: [lib.categories[0].features[0].id] } });
  assert.equal(feat.json.observation.outcome, "FEATURE_NEEDS_PROFESSIONAL_ASSESSMENT");
  assert.ok(feat.json.referral);
  const allowed = ["No obvious visual concern identified in this image", "Visible feature requiring professional assessment", "Image quality insufficient for assessment", "Unable to determine reliably"];
  for (const o of [poor, ok, feat]) assert.ok(allowed.includes(o.json.observation.outcomeLabel));
  // withdrawing consent deletes the stored photo
  const id = ok.json.observation.id;
  assert.equal((await call("POST", `/api/visual/observations/${id}/withdraw-consent`, { token: W })).status, 200);
  assert.equal((await call("GET", `/api/visual/observations/${id}/image`, { token: W })).status, 404);
});

test("lactating status ends after the support period; history kept", () => {
  const { motherStatus } = require("../src/ageClass");
  const m = { pregnancies: [{ closedOn: "2026-01-01", outcome: "LIVE_BIRTH", birthDate: "2026-01-01" }] };
  assert.equal(motherStatus(m, new Date("2026-05-01T12:00:00")), "LACTATING");
  assert.equal(motherStatus(m, new Date("2026-08-01T12:00:00")), "COMPLETED");
});

test("commands: Hindi and Telugu sentences are understood", async () => {
  const cases = [
    ["24 गर्भवती महिलाओं को पोषण दिया, 2 अनुपस्थित", "DISTRIBUTION"],
    ["24 మంది గర్భిణులకు పోషకాహారం ఇచ్చాను, 2 గైర్హాజరు", "DISTRIBUTION"],
    ["चिट्टी का वजन 8.4 किलो", "RECORD_GROWTH"],
    ["చిట్టి బరువు 8.4 కిలో", "RECORD_GROWTH"],
    ["आज की हाज़िरी 9 बच्चे उपस्थित", "PRESCHOOL_ATTENDANCE"]
  ];
  for (const [text, intent] of cases) {
    const p = (await call("POST", "/api/commands/parse", { token: W, body: { text } })).json;
    assert.equal(p.intent, intent, text);
  }
  const g = (await call("POST", "/api/commands/parse", { token: W, body: { text: "చిట్టి బరువు 8.4 కిలో" } })).json;
  assert.equal(g.entities.weightKg, 8.4);
});
test("commands: attendance larger than the class is rejected, not saved", async () => {
  const p = (await call("POST", "/api/commands/parse", { token: T, body: { text: "Complete preschool attendance with 22 present" } })).json;
  assert.equal(p.canExecute, false);
  assert.ok(p.validation.errors.some((e) => /only \d+ children/.test(e)));
});
test("commands: a same-day duplicate replay is reported as DUPLICATE so the device can offer Replace", async () => {
  reset(); W = await login("ANGANWADI_WORKER");
  const text = "Distributed nutrition to 2 pregnant women";
  const first = await call("POST", "/api/commands/execute", { token: W, body: { text } });
  assert.equal(first.status, 200);
  const again = await call("POST", "/api/commands/execute", { token: W, body: { text } });
  assert.equal(again.status, 409);
  assert.equal(again.json.code, "DUPLICATE");
  const replaced = await call("POST", "/api/commands/execute", { token: W, body: { text, choices: { replace: true } } });
  assert.equal(replaced.status, 200);
});
test("monthly summary uses singular and plural correctly", async () => {
  const r = (await call("GET", "/api/reports/monthly?lang=en", { token: W })).json;
  const s = r.summary.join(" ");
  assert.doesNotMatch(s, /\b1 (new registrations|births|times|groups|days|activities)\b/);
  assert.doesNotMatch(s, /\b1 children were\b|\b1 home visits were\b/);
});

// ---- edge-case regressions found in the 9 Dec positive/negative test run ----
test("voice registration keeps multi-word names and never takes a keyword as a name", async () => {
  const parse = async (text) => (await call("POST", "/api/commands/parse", { token: W, body: { text } })).json;
  assert.equal((await parse("Register pregnant woman Lakshmi Devi age 24")).entities.name, "Lakshmi Devi");
  assert.equal((await parse("Register pregnant woman Lata Kumari, 24 years")).entities.name, "Lata Kumari");
  assert.equal((await parse("Register Sita Rani as pregnant")).entities.name, "Sita Rani");
  assert.equal((await parse("Register pregnant woman Lata Kumari Reddy due in 5 months")).entities.name, "Lata Kumari Reddy");
  const v = await parse("Register pregnant woman Anitha from Bachupally aged 22");
  assert.equal(v.entities.name, "Anitha"); assert.equal(v.entities.village, "Bachupally");
  const none = await parse("Register pregnant woman age 24");
  assert.equal(none.entities.name, ""); assert.equal(none.canExecute, false);
});
test("child form: impossible ages, dates, weights and names are refused", async () => {
  const ch = (b) => call("POST", "/api/children", { token: W, body: b });
  for (const b of [{ name: "A", ageYears: -2 }, { name: "A", ageYears: 40 }, { name: "A" }, { name: "A", dob: "2024-02-30" }, { name: "A", dob: "2023-02-29" },
    { name: "A", dob: "2024-01-01", weightKg: "abc" }, { name: "A", dob: "2024-01-01", weightKg: 900 }, { name: "A", dob: "2024-01-01", heightCm: 5 },
    { name: 123, dob: "2024-01-01" }, { name: ["x"], dob: "2024-01-01" }, { name: "N".repeat(300), dob: "2024-01-01" }, { name: "A", dob: 20240101 }])
    assert.equal((await ch(b)).status, 400, JSON.stringify(b));
  assert.equal((await ch({ name: "Leap", dob: "2024-02-29" })).status, 200);
  assert.equal((await ch({ name: "Blank", dob: "2024-01-01", weightKg: "", heightCm: "" })).status, 200);
  assert.equal((await ch({ name: "Typed", ageYears: 4 })).status, 200);
});
test("child form: the same name and date of birth is not enrolled twice unless confirmed", async () => {
  const ch = (b) => call("POST", "/api/children", { token: W, body: b });
  assert.equal((await ch({ name: "Twin One", dob: "2024-05-05" })).status, 200);
  const dup = await ch({ name: "  twin ONE ", dob: "2024-05-05" });
  assert.equal(dup.status, 409); assert.equal(dup.json.code, "DUPLICATE_CHILD");
  assert.equal((await ch({ name: "Twin One", dob: "2024-05-05", allowDuplicate: true })).status, 200);
  assert.equal((await ch({ name: "Twin One", dob: "2024-05-06" })).status, 200);
});
test("Poshan CSV escapes quotes and defuses spreadsheet formulas", async () => {
  await call("POST", "/api/children", { token: W, body: { name: 'Say "hi"', dob: "2023-01-01" } });
  await call("POST", "/api/children", { token: W, body: { name: '=HYPERLINK("http://x")', dob: "2023-01-02" } });
  const csv = (await call("GET", "/api/poshan-csv", { token: W })).text;
  assert.match(csv, /"Say ""hi"""/);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/x""\)"/);
  assert.doesNotMatch(csv, /,"=HYPERLINK/);
});
test("pre-school attendance counts each child once and dates must be real", async () => {
  const r = await call("POST", "/api/preschool/attendance", { token: T, body: { presentIds: ["child_ramesh", "child_ramesh", "child_ramesh"] } });
  assert.equal(r.status, 200); assert.equal(r.json.present, 1);
  assert.equal((await call("POST", "/api/growth", { token: W, body: { childId: "child_chitti", weightKg: 9.2, date: "2026-04-31" } })).status, 400);
});

// ---------- final audit (9 Dec) ----------
const ageClass = require("../src/ageClass");
const auth = require("../src/auth");
test("age bands change exactly on the 6 month, 3 year and 6 year birthdays", () => {
  const at = (dob, d) => ageClass.classify(dob, new Date(d + "T12:00:00")).ageCategory;
  assert.equal(at("2026-06-09", "2026-12-08"), "CHILD_0_6M");
  assert.equal(at("2026-06-09", "2026-12-09"), "CHILD_6M_3Y");
  assert.equal(at("2023-12-09", "2026-12-08"), "CHILD_6M_3Y");
  assert.equal(at("2023-12-09", "2026-12-09"), "CHILD_3_6Y");
  assert.equal(at("2020-12-09", "2026-12-08"), "CHILD_3_6Y");
  assert.equal(at("2020-12-09", "2026-12-09"), "ABOVE_6Y");
  // A child born on 31 Aug turns 6 months on 1 Mar, and the predicted change date agrees.
  assert.equal(ageClass.nextTransition("2025-08-31", new Date("2026-02-28T12:00:00")).date, "2026-03-01");
});
test("one user can hold both roles and gets the union of permissions", async () => {
  const r = await call("POST", "/api/auth/login", { body: { username: "staff.lakshmi", password: "balamitra-demo" } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.user.roles, ["ANGANWADI_WORKER", "PREPRIMARY_TEACHER"]);
  const tok = r.json.token;
  assert.equal((await call("GET", "/api/maternal", { token: tok })).status, 200);
  assert.equal((await call("GET", "/api/preschool", { token: tok })).status, 200);
  const s = (await call("GET", "/api/state", { token: tok })).json;
  assert.ok(s.children.some((c) => c.ageCategory !== "CHILD_3_6Y"), "sees all age groups");
});
test("repeated wrong passwords lock the user ID", async () => {
  auth.resetLoginFailures();
  for (let i = 0; i < 5; i++) assert.equal((await call("POST", "/api/auth/login", { body: { username: "teacher.sunitha", password: "x" + i } })).status, 401);
  const locked = await call("POST", "/api/auth/login", { body: { username: "teacher.sunitha", password: "balamitra-demo" } });
  assert.equal(locked.status, 429); assert.equal(locked.json.code, "LOCKED");
  assert.equal((await call("POST", "/api/auth/login", { body: { username: "aww.padmavathi", password: "balamitra-demo" } })).status, 200, "other users unaffected");
  auth.resetLoginFailures();
});
test("hardening: security headers, JSON errors without paths, no prototype keys", async () => {
  const h = await call("GET", "/api/health");
  assert.equal(h.headers.get("x-powered-by"), null);
  assert.equal(h.headers.get("x-content-type-options"), "nosniff");
  assert.match(h.headers.get("content-security-policy") || "", /frame-ancestors 'self'/);
  const bad = await fetch(require("./helpers").baseUrl() + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
  assert.equal(bad.status, 400);
  const body = await bad.text();
  assert.doesNotMatch(body, /node_modules|at \w+ \(|[A-Z]:\\/);
  assert.equal(JSON.parse(body).error, "The request was not valid JSON.");
  for (const id of ["__proto__", "constructor", "toString"]) assert.equal((await call("GET", "/api/registers/" + id, { token: W })).status, 404, id);
});
test("Poshan CSV leaves unmeasured children blank instead of inventing a weight", async () => {
  await call("POST", "/api/children", { token: W, body: { name: "Nomeasure Kid", dob: "2023-03-03" } });
  const line = (await call("GET", "/api/poshan-csv", { token: W })).text.split("\n").find((l) => l.includes("Nomeasure Kid"));
  assert.ok(line); assert.doesNotMatch(line, /12\.5|,92/); assert.match(line, /Not measured/);
});
test("voice: Telugu and Hindi names match, hyphenated numbers and report requests parse", async () => {
  assert.equal(classify(normalise("Generate this month's report")), "NAV_REPORT");
  assert.match(normalise("Twenty-two children attended"), /22/);
  for (const text of ["అనన్య బరువు 8.4 కిలోలు", "अनन्या का वजन 8.4 किलो"]) {
    const p = (await call("POST", "/api/commands/parse", { token: W, body: { text } })).json;
    assert.equal(p.intent, "RECORD_GROWTH", text);
    assert.ok(JSON.stringify(p).includes("Ananya"), text);
  }
});
