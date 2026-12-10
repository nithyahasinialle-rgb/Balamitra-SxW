/**
 * Voice-to-action: VOICE -> UNDERSTANDING -> ACTION -> CONFIRMATION -> EXECUTION.
 *
 * "Voice" here means TEXT. Wispr Flow (or any dictation tool, or the keyboard) types into the command box.
 * Balamitra then understands the sentence with a transparent rule-based engine (English, Hindi, Telugu).
 * There is no language model in this path, so it works offline and with `docker compose up` and no keys.
 *
 * Safety design:
 *  - parse() never writes. It returns a preview, validation errors/warnings and anything still needed.
 *  - execute() re-parses the same text on the server, applies the user's explicit choices and re-validates,
 *    then calls the same functions the forms use. So voice and forms cannot drift apart.
 *  - Permissions are checked first, so a teacher's command can never touch maternal records.
 *  - Duplicates are blocked unless the user chose to replace. Every write is audited with via="voice".
 */
const express = require("express");
const { need, can } = require("./auth");
const { istDate, addDays, daysBetween } = require("./clock");
const { programme } = require("./config/programme");
const { CHILD_NAME_ALIASES, levenshtein } = require("./voiceParser");
const { audit } = require("./store");
const maternal = require("./maternal");
const records = require("./records");
const { buildTasks } = require("./registers");

// ---------- number normalisation ----------
const DIGITS = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9", "౦": "0", "౧": "1", "౨": "2", "౩": "3", "౪": "4", "౫": "5", "౬": "6", "౭": "7", "౮": "8", "౯": "9", "೦": "0", "೧": "1", "೨": "2", "೩": "3", "೪": "4", "೫": "5", "೬": "6", "೭": "7", "೮": "8", "೯": "9" };
const EN_UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
// Small Hindi/Telugu word lists. Dictation tools normally emit digits, so this is only a fallback.
const IN_WORDS = {
  एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, छः: 6, सात: 7, आठ: 8, नौ: 9, दस: 10, बीस: 20, बाईस: 22, चौबीस: 24, पच्चीस: 25, तीस: 30,
  ఒకటి: 1, రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5, ఆరు: 6, ఏడు: 7, ఎనిమిది: 8, తొమ్మిది: 9, పది: 10, ఇరవై: 20, "ఇరవై రెండు": 22, "ఇరవై నాలుగు": 24, "ఇరవై ఐదు": 25, ముప్పై: 30,
  // Marathi (words shared with Hindi are above)
  पाच: 5, सहा: 6, नऊ: 9, दहा: 10, वीस: 20, बावीस: 22, चोवीस: 24, पंचवीस: 25,
  // Kannada
  ಒಂದು: 1, ಎರಡು: 2, ಮೂರು: 3, ನಾಲ್ಕು: 4, ಐದು: 5, ಆರು: 6, ಏಳು: 7, ಎಂಟು: 8, ಒಂಬತ್ತು: 9, ಹತ್ತು: 10, ಇಪ್ಪತ್ತು: 20, ಇಪ್ಪತ್ತೆರಡು: 22, ಇಪ್ಪತ್ತನಾಲ್ಕು: 24, ಇಪ್ಪತ್ತೈದು: 25, ಮೂವತ್ತು: 30
};

function normalise(raw) {
  let s = String(raw || "").replace(/[०-९౦-౯]/g, (d) => DIGITS[d]).toLowerCase();
  s = s.replace(/[“”"]/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-(one|two|three|four|five|six|seven|eight|nine)\b/g, "$1 $2"); // "twenty-two"
  for (const w of Object.keys(IN_WORDS).sort((a, b) => b.length - a.length)) s = s.split(w).join(String(IN_WORDS[w]));
  const t = s.split(" "), out = [];
  for (let i = 0; i < t.length; i++) {
    const w = t[i].replace(/[.,;!?]+$/, "");
    if (EN_TENS[w] !== undefined) {
      const nx = (t[i + 1] || "").replace(/[.,;!?]+$/, "");
      if (EN_UNITS[nx] !== undefined && EN_UNITS[nx] > 0 && EN_UNITS[nx] < 10) { out.push(String(EN_TENS[w] + EN_UNITS[nx])); i++; } else out.push(String(EN_TENS[w]));
    } else if (EN_UNITS[w] !== undefined) out.push(String(EN_UNITS[w]));
    else out.push(t[i]);
  }
  return out.join(" ").replace(/(\d+)\s*(?:point|dot|दशमलव|दशांश|पॉइंट|పాయింట్|ಪಾಯಿಂಟ್|ದಶಮಾಂಶ)\s*(\d+)/g, "$1.$2");
}

// ---------- keyword bank (EN / HI / TE / MR / KN) ----------
const K = {
  preg: /pregnan|expectant|garbhi|गर्भवती|गर्भवति|गर्भिणी|గర్భిణి|గర్భిణీ|గర్భిణు|గర్భవతి|ಗರ್ಭಿಣಿ|ಗರ್ಭವತಿ/,
  lact: /lactat|breast ?feeding mother|nursing mother|स्तनपान|బాలింత|పాలిచ్చే|स्तनदा|ಹಾಲುಣಿಸುವ|ಬಾಣಂತಿ/,
  reg: /\b(register|enrol+|enroll|add)\b|पंजीकरण|पंजीकृत|दर्ज कर|నమోదు|రిజిస్టర్ చేయ|नोंदणी|नोंद करा|ನೋಂದಾಯಿಸ|ನೋಂದಣಿ/,
  nutrition: /nutrition|meal|\beggs?\b|\bmilk\b|\bthr\b|take[- ]home|ration|food|distribut|served|serve\b|पोषण|भोजन|खाना|अंडा|दूध|राशन|वितरण|పోషక|ఆహారం|భోజనం|గుడ్డు|పాలు|పంపిణీ|जेवण|अंडी|अंडे|आहार|वाटप|ಪೋಷಣೆ|ಪೌಷ್ಟಿಕ|ಊಟ|ಮೊಟ್ಟೆ|ಹಾಲು(?!ಣಿ)|ಪಡಿತರ|ವಿತರಣೆ|ವಿತರಿಸ/,
  attendance: /attendance|present\b|हाज़िरी|हाजिरी|उपस्थिति|(?<!अनु)उपस्थित|హాజరు|हजेरी|हजर|ಹಾಜರಾತಿ|ಹಾಜರ/,
  absent: /absent|missing|didn'?t come|did not come|not present|अनुपस्थित|गैर ?हाज़िर|गैरहाजिर|नहीं आ|గైర్హాజర|రాలేదు|गैरहजर|ಗೈರುಹಾಜರ\S*|ಗೈರು|ಬರಲಿಲ್ಲ/,
  visit: /home ?visit|visited|\bvisit\b|गृह भेंट|घर गई|घर गया|भेंट|ఇంటి సందర్శన|సందర్శన|ఇంటికి వెళ్ళ|गृहभेट|गृह भेट|घरी भेट|ಮನೆ ಭೇಟಿ|ಗೃಹ ಭೇಟಿ|ಭೇಟಿ/,
  counsel: /counsel|परामर्श|काउंसलिंग|కౌన్సెలింగ్|సలహా|समुपदेशन|ಸಮಾಲೋಚನೆ|ಸಲಹೆ/,
  weight: /weigh|weight|वजन|वज़न|బరువు|ತೂಕ/,
  height: /height|ऊंचाई|ऊँचाई|उंची|ఎత్తు|ಎತ್ತರ/,
  activity: /activit|rhyme|story|song|drawing|painting|clay|counting|puzzle|dance|storytelling|गतिविधि|कहानी|कविता|గతి విధి|కార్యకలాపం|కథ|పాట|उपक्रम|गोष्ट|गाणे|ಚಟುವಟಿಕೆ|ಕಥೆ|ಹಾಡು/,
  find: /^(?:find|search|show me|where is|look up|खोज|ढूंढ|వెతుకు|చూపించు)\b|(?:शोधा|ಹುಡುಕಿ|ಹುಡುಕು)$/,
  query: /\b(show|list|which|who|how many|find|display)\b|दिखाओ|कौन|कितने|చూపించు|ఎవరు|ఎంత మంది|दाखवा|कोण|किती|ತೋರಿಸ|ಯಾರು|ಎಷ್ಟು/,
  missingGrowth: /(missing|without|no|pending|overdue|not (?:been )?(?:measured|weighed)|yet to be)[^.]{0,30}(growth|weight|measure)|(growth|weight|measure)[^.]{0,30}(missing|pending|overdue|not (?:recorded|done))|माप.{0,10}(बाकी|नहीं)|కొలత.{0,10}(లేదు|మిగిలి)|मोजमाप.{0,10}(बाकी|नाही)|ಅಳತೆ.{0,10}(ಬಾಕಿ|ಇಲ್ಲ|ಆಗಿಲ್ಲ)/,
  report: /(monthly )?report|रिपोर्ट|నివేదిక|अहवाल|ವರದಿ/,
  tasks: /what (?:should|do) i do|today'?s (?:tasks?|work|to-?do)|\btasks?\b|to-?do|my day|आज (?:का|के) (?:काम|कार्य)|ఈ రోజు పనులు|నేటి పనులు|आज (?:मी )?काय कराव|आजची कामे|आजचे काम|ಇಂದು (?:ನಾನು )?ಏನು ಮಾಡಬೇಕು|ಇಂದಿನ ಕೆಲಸ/,
  nav: /^(?:open|go to|goto|show|take me to|switch to|खोल|ఓపెన్|తెరువ)\b|खोलो|తెరువు|తెరవండి|उघडा|ತೆರೆಯಿರಿ|ತೆರೆ$/
};
const NAV_TARGETS = [
  [/mothers?|pregnan\w*|maternal|माताएं|माताओं|माता|తల్లులు|గర్భిణ|ತಾಯಂದಿರ|ಗರ್ಭಿಣ/, "mothers"], [/registers?|रजिस्टर|नोंदवह्या|రిజిస్టర్|ರಿಜಿಸ್ಟರ್/, "registers"], [/children|child list|बच्चे|मुले|పిల్లలు|ಮಕ್ಕಳ/, "children"],
  [/pre-?school|class ?room|प्री-?स्कूल|पूर्व-?शाळा|ప్రీస్కూల్|ಪೂರ್ವ-?ಶಾಲೆ/, "preschool"], [/insights?|summary|अंतर्दृष्टि|అంతర్దృష్టి/, "insights"], [/observe|observation|image|photo|निरीक्षण|పరిశీలన/, "observe"], [/today|home\b|आज|ఈ రోజు|ಇಂದು/, "today"]
];

const PERM = {
  REGISTER_PREGNANCY: "maternal:write", DISTRIBUTION: "distribution:write", HOME_VISIT: "homevisit:write", RECORD_GROWTH: "growth:write",
  QUERY_MISSING_GROWTH: "growth:read", PRESCHOOL_ATTENDANCE: "attendance:write", CLASSROOM_ACTIVITY: "activity:write", NAV: "voice:command",
  NAV_REPORT: "voice:command", NAV_TASKS: "voice:command", QUERY_INCOMPLETE: "voice:command", FIND_PERSON: "voice:command", OBSERVATION: "voice:command"
};
const LABEL = {
  REGISTER_PREGNANCY: "Register a pregnant beneficiary", DISTRIBUTION: "Record nutrition distribution", HOME_VISIT: "Record a home visit", RECORD_GROWTH: "Record growth measurement",
  QUERY_MISSING_GROWTH: "Find children with growth measurement pending", PRESCHOOL_ATTENDANCE: "Record pre-school attendance", CLASSROOM_ACTIVITY: "Record a classroom activity",
  NAV: "Open a screen", NAV_REPORT: "Open the monthly report", NAV_TASKS: "Show today's tasks", QUERY_INCOMPLETE: "Show incomplete records", FIND_PERSON: "Find a beneficiary", OBSERVATION: "Record an observation", UNKNOWN: "Not understood"
};
const MODULE = { REGISTER_PREGNANCY: "Maternal", DISTRIBUTION: "Nutrition", HOME_VISIT: "Home visits", RECORD_GROWTH: "Growth", QUERY_MISSING_GROWTH: "Growth", PRESCHOOL_ATTENDANCE: "Pre-school", CLASSROOM_ACTIVITY: "Pre-school" };
const READ_ONLY = new Set(["NAV", "NAV_REPORT", "NAV_TASKS", "QUERY_INCOMPLETE", "FIND_PERSON", "QUERY_MISSING_GROWTH", "OBSERVATION", "UNKNOWN"]);

// ---------- people matching ----------
const hasLatin = (s) => /[a-z]/.test(s);

// ---------- Telugu / Devanagari name matching ----------
// Dictation in Telugu or Hindi writes names in that script ("అనన్య", "अनन्या"), while most records hold
// the Latin spelling ("Ananya"). A plain letter-by-letter transliteration plus a loose spelling key is
// enough to match names; it is never used to change what is stored.
// Both Unicode blocks share one layout, so one table (by offset from the block start) covers both.
const IND_CONS = { 0x15: "k", 0x16: "kh", 0x17: "g", 0x18: "gh", 0x19: "n", 0x1a: "ch", 0x1b: "chh", 0x1c: "j", 0x1d: "jh", 0x1e: "ny", 0x1f: "t", 0x20: "th", 0x21: "d", 0x22: "dh", 0x23: "n", 0x24: "t", 0x25: "th", 0x26: "d", 0x27: "dh", 0x28: "n", 0x2a: "p", 0x2b: "ph", 0x2c: "b", 0x2d: "bh", 0x2e: "m", 0x2f: "y", 0x30: "r", 0x31: "r", 0x32: "l", 0x33: "l", 0x35: "v", 0x36: "sh", 0x37: "sh", 0x38: "s", 0x39: "h" };
const IND_VOW = { 0x05: "a", 0x06: "aa", 0x07: "i", 0x08: "ii", 0x09: "u", 0x0a: "uu", 0x0b: "ri", 0x0e: "e", 0x0f: "e", 0x10: "ai", 0x12: "o", 0x13: "o", 0x14: "au" };
const IND_SIGN = { 0x3e: "aa", 0x3f: "i", 0x40: "ii", 0x41: "u", 0x42: "uu", 0x43: "ri", 0x46: "e", 0x47: "e", 0x48: "ai", 0x4a: "o", 0x4b: "o", 0x4c: "au" };
function translit(word) {
  let out = "";
  const ch = [...String(word)];
  for (let i = 0; i < ch.length; i++) {
    const cp = ch[i].codePointAt(0);
    const base = cp >= 0x0900 && cp <= 0x097f ? 0x0900 : cp >= 0x0c00 && cp <= 0x0c7f ? 0x0c00 : cp >= 0x0c80 && cp <= 0x0cff ? 0x0c80 : null;
    if (base === null) { out += ch[i]; continue; }
    const o = cp - base;
    if (IND_CONS[o]) {
      out += IND_CONS[o];
      let j = i + 1;
      while (j < ch.length && ch[j].codePointAt(0) - base === 0x3c) j++; // nukta
      const n = j < ch.length ? ch[j].codePointAt(0) - base : -1;
      if (n === 0x4d) i = j; // virama: no vowel
      else if (IND_SIGN[n]) { out += IND_SIGN[n]; i = j; }
      else out += "a";
    } else if (IND_VOW[o]) out += IND_VOW[o];
    else if (o === 0x01 || o === 0x02) out += "n"; // candrabindu, anusvara
    else if (o === 0x03) out += "h"; // visarga
  }
  return out;
}
const nameKey = (s) => String(s).toLowerCase().replace(/aa/g, "a").replace(/ee|ii/g, "i").replace(/oo|uu/g, "u").replace(/w/g, "v")
  .replace(/([kgcjtdpb])h/g, "$1").replace(/sh/g, "s").replace(/(.)\1+/g, "$1").replace(/[^a-z]/g, "");
/** Does a word written in Telugu or Devanagari match a Latin name? Case endings such as "-ని" / "-को" are allowed. */
// Kannada and Marathi add longer case endings to names ("ಲಕ್ಷ್ಮಿಯನ್ನು", "अनन्याचे"); they are tried without them too.
const CASE_ENDINGS = /(?:ಯನ್ನು|ನ್ನು|ಯವರ|ಳಿಗೆ|ಳನ್ನು|ಯ|ಳ|ಗೆ|च्या|ची|चे|चा|ला|ना|ने)$/;
function indicMatches(token, latinName) {
  const bare = String(token).replace(CASE_ENDINGS, "");
  if (bare !== token && bare.length >= 2 && indicMatches1(bare, latinName)) return true;
  return indicMatches1(token, latinName);
}
function indicMatches1(token, latinName) {
  const t = nameKey(translit(token)), a = nameKey(latinName);
  if (a.length < 3 || t.length < 3) return false;
  const trimA = (x) => x.replace(/a$/, "");
  if (t === a || trimA(t) === trimA(a)) return true;
  if (a.length >= 4 && t.startsWith(trimA(a)) && t.length - a.length <= 3) return true;
  return a.length >= 5 && levenshtein(trimA(t), trimA(a)) <= 1;
}
const isIndic = (s) => /[ऀ-ॿఀ-౿ಀ-೿]/.test(s);
function people(db, user, today) {
  const out = [];
  const teacher = !can(user, "children:read:all");
  for (const c of db.children) {
    if (teacher && c.ageCategory !== "CHILD_3_6Y") continue;
    if (c.ageCategory === "ABOVE_6Y") continue;
    out.push({ kind: "CHILD", id: c.id, name: c.name, aliases: (CHILD_NAME_ALIASES[c.id] || []).concat([c.name.toLowerCase()]), child: c });
  }
  if (!teacher && can(user, "maternal:read")) {
    for (const m of db.mothers) out.push({ kind: "MOTHER", id: m.id, name: m.name, aliases: [m.name.toLowerCase(), ...(m.aliases || [])], mother: m });
  }
  return out;
}
function findPeople(list, text) {
  const tokens = text.split(/[\s,.;:!?()]+/).filter(Boolean);
  const hits = [];
  for (const p of list) {
    let ok = false;
    for (const alias of p.aliases) {
      const first = alias.split(" ")[0];
      if (!hasLatin(first)) { if (text.includes(first)) { ok = true; break; } continue; }
      if (tokens.some((t) => t === first || (first.length >= 5 && t.length >= 4 && levenshtein(t, first) <= 1) || (t.length > first.length && t.startsWith(first) && /[^a-z]/.test(t.slice(first.length, first.length + 1) || " ")))) { ok = true; break; }
      if (tokens.some((t) => isIndic(t) && indicMatches(t, first))) { ok = true; break; }
    }
    if (ok) hits.push(p);
  }
  return hits;
}
const brief = (p) => ({ kind: p.kind, id: p.id, name: p.name, detail: p.kind === "CHILD" ? `${p.child.ageLabel}, child` : "mother" });

// ---------- small extractors ----------
const num = (s) => (s == null ? null : Number(s));
function rangeFrom(t) {
  const U = "(month|months|mo|m|महीने|महीन|నెలల|నెలలు|నెల|महिन्यांपासून|महिने|ತಿಂಗಳ|year|years|yr|yrs|y|साल|वर्ष|సంవత్సరాల|సంవత్సరం|ఏళ్ళ|ఏళ్ల|वर्षे|ವರ್ಷ)";
  const m = t.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${U}?[a-z]*\\s*(?:to|and|-|–|se|से|నుండి|నుంచి|మధ్య|ते|ರಿಂದ|ಇಂದ)\\s*(\\d+(?:\\.\\d+)?)\\s*${U}`));
  if (!m) return null;
  const yearish = (u) => /^(y|yr|yrs|year|years|साल|वर्ष|वर्षे|సంవత్సరాల|సంవత్సరం|ఏళ్ళ|ఏళ్ల|ವರ್ಷ)$/.test(u || "");
  const u2 = m[4], u1 = m[2] || m[4];
  const a = Number(m[1]) * (yearish(u1) ? 12 : 1), b = Number(m[3]) * (yearish(u2) ? 12 : 1);
  return a < b ? { minM: a, maxM: b } : { minM: b, maxM: a };
}
function followUp(t, today) {
  const iso = t.match(/follow[- ]?up[^0-9]{0,15}(\d{4}-\d{2}-\d{2})/); if (iso) return iso[1];
  const m = t.match(/follow[- ]?up[^0-9]{0,20}(\d+)\s*(day|days|week|weeks|दिन|हफ्ते|दिवस|आठवड|సప్తాహ|రోజులు|రోజుల|వారాల|వారాలు|ದಿನ|ವಾರ)/) || t.match(/(\d+)\s*(day|days|week|weeks|दिन|हफ्ते|రోజులు|వారాలు)[^.]{0,20}follow[- ]?up/);
  if (!m) return null;
  const n = Number(m[1]); const weeks = /week|हफ्ते|आठवड|వార|ವಾರ/.test(m[2]);
  return addDays(today, weeks ? n * 7 : n);
}
const TOPIC_WORDS = [[/breast ?feed|स्तनपान|తల్లిపాలు|ಸ್ತನ್ಯಪಾನ|ಎದೆಹಾಲು/, "Breastfeeding"], [/nutrition|diet|पोषण|आहार|ఆహారం|పోషక|ಪೋಷಣೆ|ಆಹಾರ/, "Nutrition"], [/anaemia|anemia|iron|रक्ताल्पता|రక్తహీనత/, "Anaemia"], [/hygiene|handwash|स्वच्छता|పరిశుభ్ర/, "Hygiene"], [/immunis|immuniz|vaccin|टीका|టీకా/, "Immunisation"]];

function groupFrom(t) {
  if (K.lact.test(t)) return "LACTATING";
  if (K.preg.test(t)) return "PREGNANT";
  if (/take[- ]?home|\bthr\b|toddler|6 ?(?:months?|m)\b[^.]{0,12}3 ?(?:years?|y)|0-?3|under 3|टीएचआर|టీహెచ్ఆర్|घरपोच|ಮನೆಗೆ ಪಡಿತರ/.test(t)) return "CHILD_6M_3Y";
  if (/pre-?school|3 ?(?:to|-) ?6|children|kids|बच्चे|बच्चों|मुले|मुलांना|పిల్లలు|పిల్లల|ಮಕ್ಕಳ/.test(t)) return "CHILD_3_6Y";
  return null;
}
function itemsFrom(t) {
  const out = [];
  if (/\beggs?\b|अंडा|अंडी|अंडे|గుడ్డు|ಮೊಟ್ಟೆ/.test(t)) out.push("EGG");
  if (/\bmilk\b|दूध|పాలు|ಹಾಲು(?!ಣಿ)/.test(t)) out.push("MILK");
  if (/\bmeal\b|hot|cooked|भोजन|खाना|जेवण|భోజనం|అన్నం|ಊಟ/.test(t)) out.push("HOT_MEAL");
  if (/\bthr\b|take[- ]?home|ration|राशन|घरपोच|టీహెచ్ఆర్|ಪಡಿತರ/.test(t)) out.push("THR");
  return out;
}

// ---------- classification ----------
function classify(t) {
  const noAbs = t.replace(new RegExp(K.absent.source, "g"), " "); // absent words must not look like attendance words
  if (K.report.test(t) && K.nav.test(t) || /^(?:monthly )?report$|monthly report|मासिक रिपोर्ट|నెలవారీ నివేదిక/.test(t)) return "NAV_REPORT";
  // "Generate this month's nutrition distribution report" asks to SEE a report; it must not record a distribution.
  if (K.report.test(t) && /\b(generate|create|prepare|make|view|get|download|print)\b|this month|last month|बनाओ|बनाएं|तैयार|दिखाओ|తయారు|చూపించు|ఇవ్వు|दाखवा|तयार करा|या महिन्या|ತೋರಿಸ|ತಯಾರಿಸ|ಈ ತಿಂಗಳ/.test(t)) return "NAV_REPORT";
  // "Show me all incomplete records" / "pending entries" / अधूरे रिकॉर्ड / అసంపూర్తి రికార్డులు / अपूर्ण नोंदी / ಅಪೂರ್ಣ ದಾಖಲೆಗಳು
  if (/\b(incomplete|unfinished|missing details|pending entries|pending records)\b|अधूर|अपूर्ण|అసంపూర్|పూర్తి కాని|ಅಪೂರ್ಣ/.test(t)) return "QUERY_INCOMPLETE";
  if (K.tasks.test(t) && !K.nutrition.test(t.replace(/today/g, ""))) return "NAV_TASKS";
  if (K.query.test(t) && K.missingGrowth.test(t)) return "QUERY_MISSING_GROWTH";
  if (K.nav.test(t) && NAV_TARGETS.some(([re]) => re.test(t)) && !/\d/.test(t) && !K.visit.test(t) && !(K.reg.test(t) && K.preg.test(t) && !/\bregisters\b/.test(t))) return "NAV";
  if (K.find.test(t) && !K.visit.test(t)) return "FIND_PERSON";
  if (K.visit.test(t)) return "HOME_VISIT";
  if (K.preg.test(t) && K.reg.test(t) && !K.nutrition.test(t.replace(/\bregister\b/g, ""))) return "REGISTER_PREGNANCY";
  if (K.nutrition.test(t) && !K.attendance.test(noAbs) && !K.weight.test(t)) return "DISTRIBUTION";
  if (K.attendance.test(noAbs)) return "PRESCHOOL_ATTENDANCE";
  if (K.activity.test(t)) return "CLASSROOM_ACTIVITY";
  if (K.weight.test(t) || /\d+(?:\.\d+)?\s*(?:kg|kgs|kilo|किलो|కిలో|కేజీ|ಕೆಜಿ|ಕಿಲೋ)/.test(t)) return "RECORD_GROWTH";
  if (/observ|noticed|saw|देखा|निरीक्षण|గమనించ|పరిశీల/.test(t)) return "OBSERVATION";
  return "UNKNOWN";
}

// ---------- parse ----------
function blank(intent, text) {
  return { ok: true, intent, label: LABEL[intent], module: MODULE[intent] || null, text, entities: {}, validation: { errors: [], warnings: [] }, needsInput: [], preview: null, updates: [], readOnly: READ_ONLY.has(intent), result: null, canExecute: false, plan: null };
}

function parse(ctx, user, rawText, choices = {}) {
  const { db } = ctx;
  const today = istDate();
  const text = normalise(rawText);
  const intent = classify(text);
  const out = blank(intent, rawText);
  out.normalised = text;
  const err = (m) => out.validation.errors.push(m);
  const warn = (m) => out.validation.warnings.push(m);
  if (!text) { out.ok = false; err("Nothing to understand yet. Type or dictate a command."); return out; }
  const perm = PERM[intent];
  if (perm && !can(user, perm)) {
    out.ok = false; out.denied = true;
    err(`Your role (${user.roleLabel}) cannot do this: "${LABEL[intent]}". Ask the Anganwadi Worker, or use the screens available to you.`);
    return out;
  }
  const list = people(db, user, today);

  if (intent === "UNKNOWN") {
    out.ok = false; err("I did not understand that. Nothing was changed.");
    out.suggestions = suggestions(user); return out;
  }
  if (intent === "NAV_REPORT") { out.result = { navigate: { tab: can(user, "report:all") ? "registers" : "preschool", report: true } }; out.preview = { summary: "Open the monthly report" }; out.canExecute = true; return out; }
  if (intent === "QUERY_INCOMPLETE") {
    // Records with something still to fill in, for this user's role only (buildTasks already applies the role).
    const kinds = ["incomplete", "dob", "growth", "preschool_attendance", "learning", "distribution", "followup"];
    const tasks = buildTasks(ctx, user, today).filter((x) => kinds.includes(x.kind));
    out.result = { tasks }; out.preview = { summary: tasks.length ? `${tasks.length} things still to complete` : "Nothing is incomplete right now" }; out.canExecute = true; return out;
  }
  if (intent === "NAV_TASKS") { out.result = { tasks: buildTasks(ctx, user, today) }; out.preview = { summary: "Today's tasks" }; out.canExecute = true; return out; }
  if (intent === "NAV") {
    const allowed = can(user, "children:read:all") ? null : ["preschool", "registers", "today", "children"];
    const hit = NAV_TARGETS.find(([re, tab]) => re.test(text) && (!allowed || allowed.includes(tab)));
    if (!hit) { out.ok = false; err("That screen is not available for your role."); return out; }
    out.result = { navigate: { tab: hit[1] } }; out.preview = { summary: `Open ${hit[1]}` }; out.canExecute = true; return out;
  }
  if (intent === "FIND_PERSON") {
    const hits = findPeople(list, text);
    out.result = { people: hits.map(brief) }; out.preview = { summary: hits.length ? `${hits.length} match${hits.length > 1 ? "es" : ""}` : "No one found with that name" }; out.canExecute = true; return out;
  }
  if (intent === "OBSERVATION") {
    out.result = { navigate: { tab: "observe", prefill: rawText } }; out.preview = { summary: "Open Observe with your words filled in. Nothing is saved yet." }; out.canExecute = true; return out;
  }

  if (intent === "QUERY_MISSING_GROWTH") {
    const r = rangeFrom(text) || { minM: 0, maxM: 72 };
    const cutoff = addDays(today, -programme.growthIntervalDays);
    const rows = db.children.filter((c) => c.ageCategory !== "ABOVE_6Y" && c.ageMonths >= r.minM && c.ageMonths < r.maxM).filter((c) => {
      const g = db.growthObservations.filter((x) => x.childId === c.id).sort((a, b) => b.timestampEpochMs - a.timestampEpochMs)[0];
      return !g || new Date(g.timestampEpochMs).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) < cutoff;
    }).map((c) => ({ id: c.id, name: c.name, age: c.ageLabel, category: c.ageCategoryLabel }));
    out.entities = { ageFromMonths: r.minM, ageToMonths: r.maxM };
    out.result = { title: `Children aged ${r.minM} to ${r.maxM} months with no growth measurement in ${programme.growthIntervalDays} days`, rows, count: rows.length };
    out.preview = { summary: `${rows.length} found` }; out.canExecute = true; return out;
  }

  // ----- writing intents -----
  if (intent === "REGISTER_PREGNANCY") {
    // A name can be up to three words ("Lakshmi Devi", "Lata Kumari Reddy"). It ends at a comma, a number, the end, or a keyword.
    const stop = /^(a|the|new|pregnant|woman|lady|mother|beneficiary|as|who|is|age|aged|from|village|due|expected|edd)$/i;
    const W = "[\\p{L}][\\p{L}\\p{M}]{1,20}";
    const END = "(?=\\s*(?:[,.\\d]|$)|\\s+(?:as|who|aged?|from|village|due|expected|edd|years?)\\b)";
    const cands = [
      rawText.match(/(?:named|called|name is|name|नाम|పేరు)\s*[:\-]?\s*([\p{L}][\p{L}\p{M} ]{1,30}?)(?=\s*(?:,|\.|aged|age|from|village|due|expected|edd|उम्र|వయస్సు|$))/iu),
      rawText.match(new RegExp("register(?:ed)?\\s+(?:a\\s+)?(?:new\\s+)?(?:pregnant\\s+(?:woman|lady|mother|beneficiary)\\s+)?(" + W + "(?:\\s+" + W + "){0,2}?)" + END, "iu")),
      rawText.match(new RegExp("pregnant\\s+(?:woman|lady|mother|beneficiary)\\s+(" + W + "(?:\\s+" + W + "){0,2}?)" + END, "iu")),
      // Telugu "లక్ష్మి అనే గర్భిణీ…", Hindi "लक्ष्मी नाम की गर्भवती…"
      rawText.match(/([\p{L}][\p{L}\p{M}]+(?:\s+[\p{L}][\p{L}\p{M}]+)?)\s+(?:అనే|అనబడే|नाम की|नामक|नाम वाली|नावाच्या|नावाची|ಎಂಬ|ಎಂಬುವ|ಹೆಸರಿನ)/u),
      // Kannada "ಲಕ್ಷ್ಮಿಯನ್ನು ಗರ್ಭಿಣಿಯಾಗಿ…", Marathi "लक्ष्मीची गर्भवती म्हणून…": the name comes first, with a case ending
      (() => { const m = rawText.trim().match(/^([\p{L}][\p{L}\p{M}]+)\s+(?:ಗರ್ಭಿಣಿ|ಗರ್ಭವತಿ|गर्भवती)/u); return m && /[ऀ-ॿಀ-೿]/.test(m[1]) ? [m[0], m[1].replace(CASE_ENDINGS, "")] : null; })()
    ];
    const cleanName = (s) => { const w = String(s || "").trim().split(/\s+/); while (w.length && stop.test(w[0])) w.shift(); return w.join(" "); };
    const found = cands.map((m) => (m ? cleanName(m[1]) : "")).find(Boolean);
    const name = found ? found.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : (choices.name || "");
    const age = (text.match(/(?:aged?|उम्र|वय|వయస్సు|ವಯಸ್ಸು)\s*(\d{2})\b/) || text.match(/\b(\d{2})\s*(?:years?|yrs?|साल|वर्ष|ఏళ్ళ|ఏళ్ల|సంవత్సరాల|ವರ್ಷ)/) || [])[1];
    const village = (rawText.match(/(?:from|in|village)\s+([\p{L}][\p{L}\p{M} ]{2,25}?)(?:\s+village)?(?=[,.]|\s+(?:due|expected|aged|age)|$)/iu) || [])[1];
    let edd = (text.match(/(?:due|edd|expected)[^0-9]{0,15}(\d{4}-\d{2}-\d{2})/) || [])[1] || null;
    const inM = text.match(/(?:due|expected|delivery)[^0-9]{0,12}in\s+(\d+)\s*(months?|weeks?)/);
    if (!edd && inM) edd = addDays(today, Number(inM[1]) * (/week/.test(inM[2]) ? 7 : 30));
    const contact = (text.match(/\b(\d{10})\b/) || [])[1];
    if (choices.name) out.entities.name = choices.name;
    out.entities = { name, age: age ? Number(age) : null, village: village || choices.village || "", edd, contact: contact || "" };
    if (!name) { out.needsInput.push({ key: "name", type: "text", label: "Mother's name", required: true }); err("I could not hear the woman's name."); }
    if (!age) warn("Age was not given. The record will be marked incomplete.");
    if (!edd) warn("Expected delivery date was not given. It can be added later.");
    out.plan = { call: "registerMother", args: { name, age: out.entities.age, village: out.entities.village, edd, contact: contact || "" } };
    out.preview = { summary: `Register ${name || "…"} as a pregnant beneficiary`, lines: [["Name", name || "-"], ["Age", age || "not given"], ["Village", out.entities.village || "not given"], ["Expected delivery", edd || "not given"]] };
    out.updates = ["pregnancy register", "nutrition distribution list", "home-visit schedule", "monthly report"];
    if (name) {
      const dup = db.mothers.find((m) => maternal.norm(m.name) === maternal.norm(name) && m.pregnancies.some((p) => !p.closedOn));
      if (dup) err(`${dup.name} already has an open pregnancy registration. Nothing was added.`);
    }
    out.canExecute = !out.validation.errors.length && !!name;
    return out;
  }

  if (intent === "DISTRIBUTION") {
    const group = choices.group || groupFrom(text);
    if (!group) { out.needsInput.push({ key: "group", type: "pickOne", label: "Which group?", required: true, options: Object.keys(programme.distribution).map((g) => ({ value: g, label: programme.distribution[g].label })) }); err("Which group was this for?"); out.plan = null; return out; }
    const members = maternal.groupMembers(db, group, today);
    const abs = text.match(/(\d+)\s*(?:were\s+|are\s+)?(?:absent|missing|not (?:present|available|come)|अनुपस्थित|गैर ?हाज़िर|गैरहजर|గైర్హాజర|ಗೈರು)/) || text.match(new RegExp(`${K.absent.source}\\D{0,8}(\\d+)`));
    let absent = abs ? Number(abs[1] || abs[2]) : 0;
    let rest = abs ? text.replace(abs[0], " ") : text;
    const sv = rest.match(/(?:to|served|gave|given|fed|दिया|ఇచ్చాను|ఇచ్చాం)\s+(\d+)/) || rest.match(/(\d+)\s*(?:were\s+)?(?:served|received|given|present|को|మందికి|\S*ಗೆ|\S+ना|\S+ला)/) || rest.match(/(\d+)/);
    let served = sv ? Number(sv[1]) : null;
    if (served === null) { out.needsInput.push({ key: "served", type: "number", label: "How many were served?", required: true }); if (choices.served != null) served = Number(choices.served); else err("I did not hear how many were served."); }
    const items = itemsFrom(text); const allowed = programme.distribution[group].items;
    const useItems = items.filter((i) => allowed.includes(i));
    if (items.length && !useItems.length) warn(`That item is not part of the ${programme.distribution[group].label} entitlement here. Using the standard items instead.`);
    // names in the sentence who were absent, if the counts match the register exactly
    const named = findPeople(list.filter((p) => members.some((m) => m.id === p.id)), text);
    let per = null;
    if (Array.isArray(choices.givenIds)) {
      per = members.map((m) => ({ id: m.id, status: choices.givenIds.includes(m.id) ? "GIVEN" : "ABSENT" }));
      served = per.filter((p) => p.status === "GIVEN").length; absent = per.length - served;
    } else if (served != null && served + absent === members.length && named.length && named.length === absent) {
      per = members.map((m) => ({ id: m.id, status: named.some((n) => n.id === m.id) ? "ABSENT" : "GIVEN" }));
    }
    out.entities = { group, groupLabel: programme.distribution[group].label, served, absent, items: useItems.length ? useItems : allowed, registered: members.length, mode: per ? "PER_BENEFICIARY" : "HEADCOUNT_ONLY" };
    if (served != null && !per) {
      if (served + absent !== members.length) warn(`You said ${served + absent} but ${members.length} are registered in this group. It will be saved as a headcount only. Tick names below to keep each person's history.`);
      out.needsInput.push({ key: "givenIds", type: "pickMembers", optional: true, label: "Optional: tick who received it, to update each person's history", options: members.map((m) => ({ value: m.id, label: m.name })) });
    }
    const dupe = db.distributions.find((d) => d.date === today && d.group === group && !d.superseded);
    if (dupe && !choices.replace) { out.needsInput.push({ key: "replace", type: "confirm", required: true, label: `A ${programme.distribution[group].label} distribution is already recorded for today (${dupe.served} served). Replace it?` }); err("Already recorded today. Choose Replace to overwrite it, or cancel."); }
    out.plan = { call: "recordDistribution", args: { group, served, absent, items: out.entities.items, perBeneficiary: per || undefined, replace: !!choices.replace } };
    out.preview = { summary: `${programme.distribution[group].label}: ${served ?? "?"} served, ${absent} absent`, lines: [["Group", programme.distribution[group].label], ["Items", out.entities.items.map((i) => ({ HOT_MEAL: "Hot cooked meal", EGG: "Egg", MILK: "Milk", THR: "Take-home ration" }[i] || i)).join(", ")], ["Served", served ?? "?"], ["Absent", absent], ["Entry", per ? "named (beneficiary history updated)" : "headcount only"]] };
    out.updates = ["distribution register", "food stock", per ? "beneficiary history" : null, per && group.startsWith("CHILD") ? "attendance" : null, "monthly report"].filter(Boolean);
    out.members = members.length;
    out.canExecute = !out.validation.errors.length && served != null;
    return out;
  }

  if (intent === "PRESCHOOL_ATTENDANCE") {
    const members = records.preschoolMembers(db); const total = members.length;
    const pm = text.match(/(\d+)\s*(?:children\s*)?(?:were\s+)?present|present\s*[:\-]?\s*(\d+)|(?:with|total)\s+(\d+)|(\d+)\s*(?:(?:बच्चे|बच्चों|मुले|పిల్లలు|మంది|ಮಕ್ಕಳು)\s*){0,2}(?:(?<!गैर)हजर|ಹಾಜರ|(?<!अनु)उपस्थित|मौजूद|(?<!గైర్)హాజరు)/);
    const allPresent = /all (?:the )?(?:children )?(?:are |were )?present|everyone|అందరూ|सर्व मुले|सगळी मुले|ಎಲ್ಲರೂ|ಎಲ್ಲಾ ಮಕ್ಕಳು|सब (?:बच्चे )?(?:उपस्थित|मौजूद)/.test(text);
    let present = allPresent ? total : pm ? Number(pm[1] || pm[2] || pm[3] || pm[4]) : null;
    const absentNames = findPeople(list.filter((p) => p.kind === "CHILD" && members.some((m) => m.id === p.id)), text);
    let absentIds = Array.isArray(choices.absentIds) ? choices.absentIds : absentNames.length && K.absent.test(text) ? absentNames.map((n) => n.id) : [];
    if (present == null && absentIds.length) present = total - absentIds.length;
    if (present == null) { out.needsInput.push({ key: "present", type: "number", label: "How many were present?", required: true }); err("I did not hear how many children were present."); out.canExecute = false; return out; }
    if (present > total) err(`You said ${present} present but only ${total} children are registered in the pre-school group.`);
    const need_ = total - present;
    if (!out.validation.errors.length && need_ > 0 && absentIds.length !== need_) {
      out.needsInput.push({ key: "absentIds", type: "pickMembers", required: true, count: need_, label: `Tick the ${need_} absent ${need_ === 1 ? "child" : "children"} (attendance is stored per child)`, options: members.map((m) => ({ value: m.id, label: m.name })) });
      err(`Tick exactly ${need_} absent ${need_ === 1 ? "child" : "children"} to complete attendance.`);
    }
    const presentIds = members.filter((m) => !absentIds.includes(m.id)).map((m) => m.id);
    const done = db.preschoolAttendance[today] && db.preschoolAttendance[today]._locked;
    if (done && !choices.replace) { out.needsInput.push({ key: "replace", type: "confirm", required: true, label: "Attendance is already completed for today. Replace it?" }); err("Already completed today."); }
    out.entities = { present, total, absent: Math.max(0, total - present), absentNames: members.filter((m) => absentIds.includes(m.id)).map((m) => m.name) };
    out.plan = { call: "recordPreschoolAttendance", args: { presentIds, replace: !!choices.replace } };
    out.preview = { summary: `Pre-school attendance: ${present} of ${total} present`, lines: [["Present", present], ["Absent", out.entities.absentNames.join(", ") || "none"]] };
    out.updates = ["pre-school attendance register", "live attendance register", "monthly report"];
    out.canExecute = !out.validation.errors.length;
    return out;
  }

  if (intent === "CLASSROOM_ACTIVITY") {
    const t = (rawText.match(/activity\s*(?:was|:|-)?\s*([^,.]{3,60})/i) || [])[1] || (text.match(/rhyme|story|song|drawing|painting|clay|counting|puzzle|dance|storytelling/) || [])[0] || "";
    const title = (choices.title || t).trim().replace(/^\w/, (c) => c.toUpperCase());
    const domain = /rhyme|story|song|storytelling/.test(text) ? "COMMUNICATION" : /draw|paint|clay|dance|ball/.test(text) ? "MOTOR" : /sharing|circle|group/.test(text) ? "SOCIAL_EMOTIONAL" : "COGNITIVE";
    const part = (text.match(/(\d+)\s*children/) || [])[1];
    out.entities = { title, domain, participants: part ? Number(part) : null };
    if (!title) { out.needsInput.push({ key: "title", type: "text", label: "What was the activity?", required: true }); err("What was the activity?"); }
    out.plan = { call: "recordClassroomActivity", args: { title, domain, participants: part ? Number(part) : undefined, allowDuplicate: !!choices.allowDuplicate } };
    out.preview = { summary: `Classroom activity: ${title || "…"}`, lines: [["Activity", title || "-"], ["Learning area", domain.replace(/_/g, " ").toLowerCase()], ["Children", part || "from today's attendance"]] };
    out.updates = ["pre-school activity register", "monthly report"];
    const dup = title && db.classroomActivities.find((a) => a.date === today && a.title.toLowerCase() === title.toLowerCase());
    if (dup && !choices.allowDuplicate) { out.needsInput.push({ key: "allowDuplicate", type: "confirm", required: true, label: "This activity is already recorded today. Add it again?" }); err("Already recorded today."); }
    out.canExecute = !out.validation.errors.length;
    return out;
  }

  if (intent === "RECORD_GROWTH") {
    const wm = text.match(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo|kilos|kilograms?|किलो|కిలో|కేజీ|కిలోలు|ಕೆಜಿ|ಕಿಲೋ)/) || text.match(/(?:weight|वजन|वज़न|బరువు|ತೂಕ)\D{0,12}(\d+(?:\.\d+)?)/);
    const hm = text.match(/(\d+(?:\.\d+)?)\s*(?:cm|centimet\w+|सेमी|సెం\.?మీ|ಸೆಂ\.?ಮೀ)/) || text.match(/(?:height|ऊंचाई|उंची|ఎత్తు|ಎತ್ತರ)\D{0,12}(\d+(?:\.\d+)?)/);
    const kids = list.filter((p) => p.kind === "CHILD");
    let hits = findPeople(kids, text);
    if (choices.childId) hits = kids.filter((k) => k.id === choices.childId);
    const w = wm ? Number(wm[1]) : null, h = hm ? Number(hm[1]) : null;
    out.entities = { weightKg: w, heightCm: h };
    if (hits.length > 1) { out.needsInput.push({ key: "childId", type: "pickOne", required: true, label: "Which child?", options: hits.map((p) => ({ value: p.id, label: `${p.name} (${p.child.ageLabel})` })) }); err("More than one child matches. Choose one."); return out; }
    if (!hits.length) { out.needsInput.push({ key: "childId", type: "pickOne", required: true, label: "Which child?", options: kids.map((p) => ({ value: p.id, label: `${p.name} (${p.child.ageLabel})` })) }); err("I could not match a child's name."); return out; }
    const child = hits[0].child;
    out.entities.child = { id: child.id, name: child.name, ageLabel: child.ageLabel, category: child.ageCategoryLabel };
    if (w == null && h == null) { err("I did not hear a weight or height."); return out; }
    const chk = records.checkMeasurement(db, child, w, h, today);
    chk.errors.forEach(err); chk.warnings.forEach(warn);
    out.plan = { call: "recordGrowth", args: { childId: child.id, weightKg: w, heightCm: h } };
    out.preview = { summary: `${child.name} (${child.ageLabel}): ${w != null ? w + " kg" : ""}${w != null && h != null ? ", " : ""}${h != null ? h + " cm" : ""}`, lines: [["Child", `${child.name}, ${child.ageLabel}`], ["Weight", w != null ? w + " kg" : "-"], ["Height", h != null ? h + " cm" : "-"]] };
    out.updates = ["child profile", "growth history", "growth monitoring register", "monthly report"];
    out.canExecute = !out.validation.errors.length;
    return out;
  }

  if (intent === "HOME_VISIT") {
    let hits = findPeople(list, text);
    let chosen = null;
    if (choices.who) { const [k, id] = String(choices.who).split(":"); chosen = hits.find((h) => h.kind === k && h.id === id) || list.find((p) => p.kind === k && p.id === id) || null; }
    if (!chosen && hits.length) chosen = hits.find((h) => h.kind === "MOTHER") || hits[0];
    if (hits.length > 1) out.needsInput.push({ key: "who", type: "pickOne", label: "More than one match. Who was visited?", default: chosen ? `${chosen.kind}:${chosen.id}` : null, options: hits.map((p) => ({ value: `${p.kind}:${p.id}`, label: `${p.name} (${brief(p).detail})` })) });
    if (!chosen) { out.needsInput.push({ key: "who", type: "pickOne", required: true, label: "Who was visited?", options: list.map((p) => ({ value: `${p.kind}:${p.id}`, label: `${p.name} (${brief(p).detail})` })) }); err("I could not match a name."); return out; }
    const counselling = K.counsel.test(text);
    const topics = TOPIC_WORDS.filter(([re]) => re.test(text)).map(([, n]) => n);
    const fu = followUp(text, today);
    out.entities = { who: { kind: chosen.kind, id: chosen.id, name: chosen.name }, counselling, topics, followUpDate: fu };
    out.plan = { call: "recordHomeVisit", args: { beneficiaryType: chosen.kind, beneficiaryId: chosen.id, counselling, topics, followUpDate: fu || undefined, concerns: choices.concerns || "" } };
    out.preview = { summary: `Home visit: ${chosen.name}${counselling ? ", counselling given" : ""}`, lines: [["Visited", `${chosen.name} (${brief(chosen).detail})`], ["Counselling", counselling ? "yes" : "no"], ["Topics", topics.join(", ") || "-"], ["Follow-up", fu || "none"]] };
    out.updates = ["home visit register", "beneficiary record", fu ? "follow-up reminders" : null, "monthly report"].filter(Boolean);
    const dup = db.homeVisits.find((v) => v.beneficiaryId === chosen.id && v.date === today);
    if (dup && !choices.allowSecond) { out.needsInput.push({ key: "allowSecond", type: "confirm", required: true, label: "A visit for this person is already recorded today. Add another?" }); err("Already recorded today."); }
    out.plan.args.allowSecond = !!choices.allowSecond;
    out.canExecute = !out.validation.errors.length;
    return out;
  }
  out.ok = false; err("I did not understand that."); return out;
}

// ---------- execute ----------
function run(ctx, user, plan, via) {
  const a = plan.args;
  switch (plan.call) {
    case "registerMother": return maternal.registerMother(ctx, user, a, via);
    case "recordDistribution": return maternal.recordDistribution(ctx, user, a, via);
    case "recordHomeVisit": return maternal.recordHomeVisit(ctx, user, a, via);
    case "recordGrowth": return records.recordGrowth(ctx, user, a, via);
    case "recordPreschoolAttendance": return records.recordPreschoolAttendance(ctx, user, a, via);
    case "recordClassroomActivity": return records.recordClassroomActivity(ctx, user, a, via);
    default: return { error: "Unknown action.", status: 400 };
  }
}

function execute(ctx, user, { text, choices = {}, clientOp = null }) {
  const { db } = ctx;
  if (clientOp && db.ops[clientOp]) return { status: 200, body: { ...db.ops[clientOp], replayed: true } };
  const p = parse(ctx, user, text, choices);
  if (p.denied) return { status: 403, body: { ok: false, error: p.validation.errors[0], code: "FORBIDDEN" } };
  if (!p.canExecute) {
    // A same-day duplicate is reported as DUPLICATE so an offline replay shows "Replace with mine / Keep the existing one".
    const dup = (p.needsInput || []).some((n) => ["replace", "allowDuplicate", "allowSecond"].includes(n.key));
    return { status: dup ? 409 : 422, body: { ok: false, error: p.validation.errors[0] || "Needs more information.", code: dup ? "DUPLICATE" : undefined, parsed: p } };
  }
  if (p.readOnly || !p.plan) return { status: 200, body: { ok: true, readOnly: true, result: p.result, parsed: p } };
  const r = run(ctx, user, p.plan, { via: "voice", clientOp });
  if (r.error) return { status: r.status || 400, body: { ok: false, error: r.error, code: r.code, parsed: p } };
  audit(db, user, "VOICE_COMMAND", "command", p.intent, `"${String(text).slice(0, 140)}" -> ${p.preview ? p.preview.summary : p.intent}`, { via: "voice", clientOp });
  const body = { ok: true, intent: p.intent, label: p.label, summary: p.preview.summary, updated: r.updated || p.updates, warnings: r.warnings || [], stockWarnings: r.stockWarnings || [], result: r };
  if (clientOp) db.ops[clientOp] = body;
  return { status: 200, body };
}

// Spoken examples in each language. Every one of them is checked to parse (test/commands-i18n.test.js).
const SUGGEST_WORKER = {
  te: ["కవిత అనే గర్భిణిని నమోదు చేయి, వయస్సు 24", "24 మంది గర్భిణులకు పోషకాహారం ఇచ్చాం, 2 గైర్హాజరు", "చిట్టి బరువు 8.4 కిలోలు", "రేఖ ఇంటి సందర్శన, పోషణపై సలహా", "6 నెలల నుండి 3 సంవత్సరాల పిల్లల కొలత లేదు చూపించు", "అసంపూర్తి రికార్డులు చూపించు", "ఈ రోజు పనులు"],
  hi: ["कविता नाम की गर्भवती महिला का पंजीकरण करो, उम्र 24", "24 गर्भवती महिलाओं को पोषण दिया, 2 अनुपस्थित", "चिट्टी का वजन 8.4 किलो", "रेखा के घर गृह भेंट, पोषण पर परामर्श", "6 महीने से 3 साल के बच्चों का माप बाकी दिखाओ", "अधूरे रिकॉर्ड दिखाओ", "आज का काम"],
  mr: ["कविता नावाच्या गर्भवती महिलेची नोंदणी करा, वय 24", "24 गर्भवती महिलांना पोषण दिले, 2 गैरहजर", "चिट्टीचे वजन 8.4 किलो नोंदवा", "रेखाच्या घरी गृहभेट, पोषणावर समुपदेशन", "6 महिने ते 3 वर्षे मुलांचे मोजमाप बाकी दाखवा", "सर्व अपूर्ण नोंदी दाखवा", "आज मी काय करावे"],
  kn: ["ಕವಿತಾ ಎಂಬ ಗರ್ಭಿಣಿಯನ್ನು ನೋಂದಾಯಿಸಿ, ವಯಸ್ಸು 24", "24 ಗರ್ಭಿಣಿಯರಿಗೆ ಪೋಷಣೆ ನೀಡಲಾಗಿದೆ, 2 ಗೈರು", "ಚಿಟ್ಟಿಯ ತೂಕ 8.4 ಕೆಜಿ ದಾಖಲಿಸಿ", "ರೇಖಾ ಮನೆ ಭೇಟಿ, ಪೋಷಣೆ ಬಗ್ಗೆ ಸಮಾಲೋಚನೆ", "6 ತಿಂಗಳಿಂದ 3 ವರ್ಷದ ಮಕ್ಕಳ ಅಳತೆ ಬಾಕಿ ತೋರಿಸಿ", "ಎಲ್ಲಾ ಅಪೂರ್ಣ ದಾಖಲೆಗಳನ್ನು ತೋರಿಸಿ", "ಇಂದು ನಾನು ಏನು ಮಾಡಬೇಕು"]
};
const SUGGEST_TEACHER = {
  te: ["8 మంది పిల్లలు హాజరు", "రిజిస్టర్లు తెరువు", "ఈ రోజు పనులు"],
  hi: ["8 बच्चे उपस्थित", "रजिस्टर खोलो", "आज का काम"],
  mr: ["8 मुले हजर", "नोंदवह्या उघडा", "आज मी काय करावे"],
  kn: ["8 ಮಕ್ಕಳು ಹಾಜರು", "ರಿಜಿಸ್ಟರ್ ತೆರೆಯಿರಿ", "ಇಂದು ನಾನು ಏನು ಮಾಡಬೇಕು"]
};
function suggestions(user, lang) {
  const teacher = !can(user, "children:read:all");
  const local = (teacher ? SUGGEST_TEACHER : SUGGEST_WORKER)[lang];
  if (local) return local;
  if (teacher) return ["Complete preschool attendance with 8 present", "Record classroom activity rhymes, 8 children", "Open registers", "What should I do today"];
  return [
    "Register pregnant woman Kavitha, age 24, due in 6 months",
    "Distributed nutrition to 24 pregnant women, 2 absent",
    "Record weight 8.4 kg for Chitti",
    "Home visit to Rekha, counselling on nutrition, follow up in 7 days",
    "Show children aged 6 months to 3 years with missing growth",
    "Complete preschool attendance with 8 present",
    "What should I do today"
  ];
}

function mount(app, ctx) {
  const r = express.Router();
  r.get("/commands/suggestions", need("voice:command"), (req, res) => res.json({ suggestions: suggestions(req.user, String(req.query.lang || "en")) }));
  r.post("/commands/parse", need("voice:command"), (req, res) => {
    const text = String((req.body || {}).text || "").slice(0, 600);
    res.json(parse(ctx, req.user, text, (req.body || {}).choices || {}));
  });
  r.post("/commands/execute", need("voice:command"), (req, res) => {
    const b = req.body || {};
    const out = execute(ctx, req.user, { text: String(b.text || "").slice(0, 600), choices: b.choices || {}, clientOp: req.clientOp || null });
    res.status(out.status).json(out.body);
  });
  app.use("/api", r);
}

module.exports = { SUGGEST_WORKER, SUGGEST_TEACHER, mount, parse, execute, normalise, classify, suggestions, rangeFrom, findPeople };
