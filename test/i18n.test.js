// Translator used by the finale screens (public/finale-i18n.js), run without a browser.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const vm = require("vm");

function load(lang) {
  const ctx = { appState: { lang }, window: {}, document: { body: null, documentElement: {}, addEventListener() {} }, MutationObserver: class { observe() {} takeRecords() {} }, NodeFilter: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname + "/../public/finale-i18n.js", "utf8").replace("})();", "this.BMI18N = window.BMI18N; this.L = window.L; })();"), ctx);
  return (s) => ctx.window.BMI18N.tr(s, lang);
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

test("i18n: names and unknown text are never altered; English is untouched", () => {
  const te = load("te"), en = load("en");
  assert.equal(te("Swathi"), "Swathi");
  assert.equal(te("Some sentence we have no translation for, honestly"), "Some sentence we have no translation for, honestly");
  assert.equal(en("Today's tasks"), "Today's tasks");
  assert.equal(te("Ramesh, Gopi"), "Ramesh, Gopi");
});
test("i18n: specific sentences win over general ones", () => {
  const te = load("te");
  assert.equal(te("Open referral to ANM (urgent)"), "ANMకి రిఫరల్ తెరిచారు (అత్యవసరం)");
  assert.equal(te("Open registers"), "రిజిస్టర్లు తెరవండి");
});
