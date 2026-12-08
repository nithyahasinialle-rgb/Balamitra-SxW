/**
 * SAMPLE data for the finale demo. Every name, number and record here is invented.
 * It extends (never replaces) the original 15 sample children.
 */
const { istDate, addDays } = require("./clock");

function build(todayIso) {
  const D = (n) => addDays(todayIso, n);
  const base = { preferredLanguage: "te", villageWard: "Bachupally Ward-1", specialNeedsType: null, specialNeedsTitle: null, adaptiveDietPlan: null, sample: true };
  const t0 = Date.now();

  const mothers = [
    { id: "mother_swathi", name: "Swathi", age: 24, contact: "9XXXXXXX01", village: "Bachupally Ward-1", awcCode: "3601050201", registrationDate: D(-120), pregnancies: [{ id: "preg_swathi_1", registeredOn: D(-120), edd: D(40), closedOn: null, outcome: null }], sample: true },
    { id: "mother_rekha", name: "Rekha", age: 27, contact: "9XXXXXXX02", village: "Bachupally Ward-2", awcCode: "3601050201", registrationDate: D(-60), pregnancies: [{ id: "preg_rekha_1", registeredOn: D(-60), edd: D(95), closedOn: null, outcome: null }], sample: true },
    { id: "mother_anusha", name: "Anusha", age: 22, contact: "9XXXXXXX03", village: "Bachupally Ward-1", awcCode: "3601050201", registrationDate: D(-200), pregnancies: [{ id: "preg_anusha_1", registeredOn: D(-200), edd: D(12), closedOn: null, outcome: null }], sample: true },
    { id: "mother_meena", name: "Meena", age: 29, contact: "9XXXXXXX04", village: "Bachupally Ward-3", awcCode: "3601050201", registrationDate: D(-30), pregnancies: [{ id: "preg_meena_1", registeredOn: D(-30), edd: D(160), closedOn: null, outcome: null }], sample: true },
    { id: "mother_kamala", name: "Kamala", age: 31, contact: "9XXXXXXX05", village: "Bachupally Ward-2", awcCode: "3601050201", registrationDate: D(-45), pregnancies: [{ id: "preg_kamala_1", registeredOn: D(-45), edd: D(120), closedOn: null, outcome: null }], sample: true },
    { id: "mother_sarita", name: "Sarita", age: 26, contact: "9XXXXXXX06", village: "Bachupally Ward-1", awcCode: "3601050201", registrationDate: D(-330), pregnancies: [{ id: "preg_sarita_1", registeredOn: D(-330), edd: D(-62), closedOn: D(-60), outcome: "LIVE_BIRTH", birthDate: D(-60), childId: "child_kavya" }], sample: true },
    { id: "mother_bhargavi", name: "Bhargavi", age: 28, contact: "9XXXXXXX07", village: "Bachupally Ward-3", awcCode: "3601050201", registrationDate: D(-400), pregnancies: [{ id: "preg_bhargavi_1", registeredOn: D(-400), edd: D(-125), closedOn: D(-122), outcome: "LIVE_BIRTH", birthDate: D(-122), childId: "child_harsha" }], sample: true }
  ];

  const kid = (id, name, g, dob, extra = {}) => ({ id, name, gender: g, dob, ageYears: 0, baselineNotes: "Sample record.", fatherName: "Sri Guardian", motherName: "Smt. Guardian", enrollmentId: `ICDS-TG-BCH-2026-S${id.slice(-3)}`, createdAtEpochMs: t0, aadhaarLast4: "0000", ...base, ...extra });
  const children = [
    kid("child_kavya", "Kavya", "F", D(-60), { motherId: "mother_sarita", motherName: "Smt. Sarita", baselineNotes: "Newborn linked to mother at birth transition (sample)." }),
    kid("child_harsha", "Harsha", "M", D(-122), { motherId: "mother_bhargavi", motherName: "Smt. Bhargavi", baselineNotes: "Sample infant." }),
    kid("child_ananya", "Ananya", "F", (() => { const d = new Date(todayIso + "T12:00:00"); d.setMonth(d.getMonth() - 10); return istDate(d); })(), { baselineNotes: "Sample infant, about 10 months." }),
    kid("child_vihaan", "Vihaan", "M", (() => { const d = new Date(todayIso + "T12:00:00"); d.setMonth(d.getMonth() - 36); d.setDate(d.getDate() + 14); return istDate(d); })(), { baselineNotes: "Sample child. Turns 3 in about two weeks, so moves to the pre-school group automatically." })
  ];

  const g = (childId, daysAgo, w, h, note) => ({ id: 900 + Math.floor(Math.random() * 90000), childId, timestampEpochMs: t0 - daysAgo * 86400000, weightKg: w, heightCm: h, notes: note, source: "sample" });
  const growth = [g("child_kavya", 55, 3.4, 50, "Birth weight copied from MCP card (sample)"), g("child_harsha", 118, 3.1, 49, "Birth weight copied from MCP card (sample)"), g("child_harsha", 20, 6.2, 61, "Sample"), g("child_ananya", 40, 7.9, 69, "Sample")];

  const distributions = [];
  const present = ["mother_swathi", "mother_rekha", "mother_anusha", "mother_meena", "mother_kamala"];
  for (let i = 1; i <= 5; i++) {
    const date = D(-i); const absentId = present[i % present.length];
    distributions.push({ id: `dist_s_${i}`, date, group: "PREGNANT", items: ["HOT_MEAL", "EGG", "MILK"], served: 4, absent: 1, perBeneficiary: present.map((id) => ({ id, status: id === absentId ? "ABSENT" : "GIVEN" })), mode: "PER_BENEFICIARY", by: "aww.padmavathi", sample: true });
    distributions.push({ id: `dist_l_${i}`, date, group: "LACTATING", items: ["HOT_MEAL", "EGG", "MILK"], served: 2, absent: 0, perBeneficiary: [{ id: "mother_sarita", status: "GIVEN" }, { id: "mother_bhargavi", status: "GIVEN" }], mode: "PER_BENEFICIARY", by: "aww.padmavathi", sample: true });
  }

  const homeVisits = [
    { id: "hv_s_1", date: D(-9), beneficiaryType: "MOTHER", beneficiaryId: "mother_swathi", counselling: true, topics: ["Balanced diet", "Iron-rich foods"], concerns: "Asked about nausea in the mornings.", followUpDate: D(-1), by: "aww.padmavathi", sample: true },
    { id: "hv_s_2", date: D(-15), beneficiaryType: "MOTHER", beneficiaryId: "mother_sarita", counselling: true, topics: ["Breastfeeding"], concerns: "", followUpDate: null, by: "aww.padmavathi", sample: true }
  ];
  const healthEvents = [
    { id: "he_s_1", beneficiaryType: "MOTHER", beneficiaryId: "mother_swathi", kind: "ANC_VISIT", date: null, scheduledFor: D(3), status: "PLANNED", notes: "ANC visit at PHC with ANM (sample).", by: "aww.padmavathi", sample: true },
    { id: "he_s_2", beneficiaryType: "MOTHER", beneficiaryId: "mother_anusha", kind: "ANM_VISIT", date: D(-4), scheduledFor: null, status: "DONE", notes: "ANM visited; update from ANM record (sample).", by: "aww.padmavathi", sample: true },
    { id: "he_s_3", beneficiaryType: "CHILD", beneficiaryId: "child_kavya", kind: "IMMUNISATION", date: null, scheduledFor: D(-2), status: "MISSED", notes: "Due dose not taken (sample).", by: "aww.padmavathi", sample: true }
  ];
  const stockReceipts = [{ id: "rcpt_s_1", date: D(-20), item: "HOT_MEAL", quantity: 300, note: "Opening top-up (sample)" }];
  return { mothers, children, growth, distributions, homeVisits, healthEvents, stockReceipts };
}

module.exports = { build };
