// The interface translator (public/i18n.js with public/locales/*.js), run without a browser.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const vm = require("vm");

const LANGS = ["en", "te", "hi", "mr", "kn"];
function load(lang) {
  const store = { "balamitra-lang": lang };
  const ctx = {
    appState: { lang }, window: {}, console,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
    document: { body: null, documentElement: { classList: { remove() {}, add() {}, toggle() {} }, setAttribute() {}, lang: "" }, addEventListener() {}, dispatchEvent() {} },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    MutationObserver: class { observe() {} takeRecords() { return []; } }, NodeFilter: {}
  };
  vm.createContext(ctx);
  for (const l of LANGS) vm.runInContext(fs.readFileSync(`${__dirname}/../public/locales/${l}.js`, "utf8"), ctx);
  vm.runInContext(fs.readFileSync(__dirname + "/../public/i18n.js", "utf8"), ctx);
  const I = ctx.window.BMI18N;
  const tr = (s) => I.tr(s, lang);
  tr.api = I; tr.locales = ctx.window.BM_LOCALES;
  return tr;
}

test("i18n: fixed text, tasks with numbers and names, server messages", () => {
  const te = load("te"), hi = load("hi");
  assert.equal(te("Today's tasks"), "నేటి పనులు");
  assert.equal(hi("Today's tasks"), "आज के काम");
  assert.equal(te("11 children need a growth measurement"), "11 మంది పిల్లలకు ఎదుగుదల కొలత కావాలి");
  assert.equal(hi("Record today's nutrition: lactating mothers"), "आज का पोषण दर्ज करें: धात्री माताएं");
  assert.equal(te("Follow-up due: Swathi"), "తదుపరి సందర్శన బాకీ: Swathi");
  assert.equal(hi("2026-12-09 · 10 children registered"), "2026-12-09 · 10 बच्चे पंजीकृत");
  assert.equal(te("3 yr 11 mo"), "3 సం. 11 నె.");
  assert.equal(hi("Hot cooked meal, Egg, Milk"), "गर्म पका भोजन, अंडा, दूध");
  assert.equal(hi("Children 6 months to 3 years (take-home ration) (7)"), "6 माह से 3 वर्ष के बच्चे (घर ले जाने वाला राशन) (7)");
  assert.equal(te("Visible feature requiring professional assessment"), "నిపుణుల పరీక్ష అవసరమైన లక్షణం కనిపించింది");
});

test("i18n: Marathi and Kannada cover the same interface text", () => {
  const mr = load("mr"), kn = load("kn");
  assert.equal(mr("Today's tasks"), mr.locales.mr.messages["Today's tasks"]);
  assert.notEqual(mr("Today's tasks"), "Today's tasks");
  assert.notEqual(kn("Speak to Balamitra"), "Speak to Balamitra");
  assert.equal(kn("Open referral to PHC (urgent)"), "PHC ಗೆ ರೆಫರಲ್ ತೆರೆದಿದೆ (ತುರ್ತು)");
  assert.match(mr("Follow-up due: Swathi"), /Swathi/); // the name is kept
  assert.doesNotMatch(mr("Follow-up due: Swathi"), /Follow-up/);
  assert.match(kn("11 children need a growth measurement"), /^11 /); // the number is kept
});

test("i18n: every language has every message and every sentence pattern", () => {
  const en = load("en");
  const L = en.locales, keys = Object.keys(L.te.messages), pats = L.en.patterns.map((r) => r.source);
  for (const l of ["hi", "mr", "kn"]) {
    const missing = keys.filter((k) => !(k in L[l].messages));
    assert.deepEqual(missing, [], `${l} is missing messages`);
  }
  for (const l of ["te", "hi", "mr", "kn"]) {
    // "Report for <month>." is sent already translated by the server, so it has no pattern on purpose.
    const missing = pats.filter((p) => !(p in L[l].patterns) && p !== "^Report for (.+)\\.$");
    assert.deepEqual(missing, [], `${l} is missing sentence patterns`);
    const unknown = Object.keys(L[l].patterns).filter((p) => !pats.includes(p));
    assert.deepEqual(unknown, [], `${l} has patterns for sentences that no longer exist`);
  }
});

test("i18n: names and unknown text are never altered; English is untouched", () => {
  const te = load("te"), en = load("en"), kn = load("kn");
  assert.equal(te("Swathi"), "Swathi");
  assert.equal(kn("Ramesh, Gopi"), "Ramesh, Gopi");
  assert.equal(te("Some sentence we have no translation for, honestly"), "Some sentence we have no translation for, honestly");
  assert.equal(en("Today's tasks"), "Today's tasks");
  assert.equal(te("Ramesh, Gopi"), "Ramesh, Gopi");
});

test("i18n: specific sentences win over general ones", () => {
  const te = load("te");
  assert.equal(te("Open referral to ANM (urgent)"), "ANMకి రిఫరల్ తెరిచారు (అత్యవసరం)");
  assert.equal(te("Open registers"), "రిజిస్టర్లు తెరవండి");
});

test("i18n: the language choice is remembered", () => {
  const t = load("en");
  t.api.setLang("kn");
  assert.equal(t.api.lang(), "kn");
  const again = load("kn");
  assert.equal(again.api.lang(), "kn");
});
