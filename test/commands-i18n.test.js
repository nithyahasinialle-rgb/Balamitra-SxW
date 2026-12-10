// Spoken commands in all five languages: the examples shown in the app and the touch-free examples.
const test = require("node:test");
const assert = require("node:assert");
const { start, stop, call, login, reset } = require("./helpers");

test.before(start);
test.after(stop);
test.beforeEach(reset);

const parse = (T, text) => call("POST", "/api/commands/parse", { token: T, body: { text } }).then((r) => r.json);

test("commands: every example shown to the worker parses in every language", async () => {
  const T = await login("ANGANWADI_WORKER");
  for (const lang of ["en", "te", "hi", "mr", "kn"]) {
    const s = (await call("GET", "/api/commands/suggestions?lang=" + lang, { token: T })).json.suggestions;
    assert.ok(s.length >= 5, lang);
    for (const text of s) {
      const p = await parse(T, text);
      assert.notEqual(p.intent, "UNKNOWN", `${lang}: ${text}`);
      // Ready to save, or asking one clear follow-up (such as which children were absent).
      assert.ok(p.canExecute || p.needsInput.length, `${lang}: ${text} -> ${p.intent} ${p.validation.errors.join("; ")}`);
    }
  }
});

test("commands: teacher examples parse, and none of them reaches maternal records", async () => {
  const T = await login("PREPRIMARY_TEACHER");
  for (const lang of ["en", "te", "hi", "mr", "kn"]) {
    const s = (await call("GET", "/api/commands/suggestions?lang=" + lang, { token: T })).json.suggestions;
    for (const text of s) {
      const p = await parse(T, text);
      assert.notEqual(p.intent, "UNKNOWN", `${lang}: ${text}`);
      assert.ok(!p.denied, `${lang}: ${text}`);
    }
  }
  const p = await parse(T, "ಲಕ್ಷ್ಮಿಯನ್ನು ಗರ್ಭಿಣಿಯಾಗಿ ನೋಂದಾಯಿಸಿ");
  assert.equal(p.intent, "REGISTER_PREGNANCY");
  assert.equal(p.denied, true);
});

test("commands: Kannada and Marathi details are read correctly", async () => {
  const T = await login("ANGANWADI_WORKER");
  let p = await parse(T, "ಅನನ್ಯಾಳ ತೂಕ 8.4 ಕೆಜಿ ದಾಖಲಿಸಿ");
  assert.equal(p.intent, "RECORD_GROWTH"); assert.equal(p.entities.weightKg, 8.4); assert.equal(p.entities.child.name, "Ananya");
  p = await parse(T, "अनन्याचे वजन आठ पॉइंट चार किलो नोंदवा");
  assert.equal(p.entities.weightKg, 8.4); assert.equal(p.entities.child.name, "Ananya");
  p = await parse(T, "24 ಗರ್ಭಿಣಿಯರಿಗೆ ಪೋಷಣೆ ನೀಡಲಾಗಿದೆ, 2 ಗೈರು");
  assert.equal(p.intent, "DISTRIBUTION"); assert.equal(p.entities.served, 24); assert.equal(p.entities.absent, 2);
  p = await parse(T, "ಲಕ್ಷ್ಮಿಯನ್ನು ಗರ್ಭಿಣಿಯಾಗಿ ನೋಂದಾಯಿಸಿ, ವಯಸ್ಸು 24");
  assert.equal(p.intent, "REGISTER_PREGNANCY"); assert.equal(p.entities.name, "ಲಕ್ಷ್ಮಿ"); assert.equal(p.entities.age, 24);
  p = await parse(T, "या महिन्याचा पोषण वाटप अहवाल दाखवा");
  assert.equal(p.intent, "NAV_REPORT");
  p = await parse(T, "6 ತಿಂಗಳಿಂದ 3 ವರ್ಷದ ಮಕ್ಕಳ ಅಳತೆ ಬಾಕಿ ತೋರಿಸಿ");
  assert.equal(p.intent, "QUERY_MISSING_GROWTH");
});
