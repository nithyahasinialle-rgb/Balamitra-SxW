/**
 * Programme rules. Everything a state or district might change lives here,
 * so nothing programme-specific is hard-coded in the engines.
 *
 * Override at start-up with PROGRAMME_STATE=TG|GENERIC or a JSON file in
 * PROGRAMME_CONFIG_FILE (shallow-merged over the chosen profile).
 */
const fs = require("fs");

const BASE = {
  state: "GENERIC",
  label: "Generic Poshan 2.0",
  // Age bands in whole months. [from, to). Source: Mission Saksham Anganwadi and Poshan 2.0
  // covers children 6 months to 6 years, with pre-school education for 3 to 6 years.
  ageBands: [
    { id: "CHILD_0_6M", fromMonths: 0, toMonths: 6, label: "0 to 6 months" },
    { id: "CHILD_6M_3Y", fromMonths: 6, toMonths: 36, label: "6 months to 3 years" },
    { id: "CHILD_3_6Y", fromMonths: 36, toMonths: 72, label: "3 to 6 years" }
  ],
  // Pregnant women and lactating mothers (up to 6 months after birth) get supplementary nutrition.
  lactatingSupportMonths: 6,
  // Days between growth measurements before a child shows up as "measurement pending".
  growthIntervalDays: 30,
  homeVisitIntervalDays: 30,
  // Distribution entitlements per beneficiary group. Not asserted as national rules:
  // each state sets its own, which is why they are configurable.
  distribution: {
    PREGNANT: { items: ["HOT_MEAL", "EGG", "MILK"], label: "Pregnant women" },
    LACTATING: { items: ["HOT_MEAL", "EGG", "MILK"], label: "Lactating mothers" },
    CHILD_6M_3Y: { items: ["THR"], label: "Children 6 months to 3 years (take-home ration)" },
    CHILD_3_6Y: { items: ["HOT_MEAL"], label: "Children 3 to 6 years (hot cooked meal)" }
  },
  unitsPerServing: { HOT_MEAL: 1, EGG: 1, MILK: 0.2, THR: 1 }, // MILK in litres, others in count
  stockUnits: { HOT_MEAL: "meals", EGG: "eggs", MILK: "litres", THR: "packets" },
  stockOpening: { HOT_MEAL: 600, EGG: 400, MILK: 120, THR: 300 },
  referralTargets: ["ANM", "PHC", "ASHA", "DEIC"]
};

const PROFILES = {
  GENERIC: BASE,
  TG: {
    ...BASE,
    state: "TG",
    label: "Telangana (Arogya Lakshmi)",
    // Arogya Lakshmi: one full meal a day at the AWC for pregnant and lactating women, with 200 ml milk
    // for 25 days a month and an egg each day (Government of Telangana scheme pages, read Dec 2026).
    // Verify current figures with the district WDCW office before relying on them.
    arogyaLakshmi: { mealDaysPerMonth: 25, milkMlPerServing: 200, milkDaysPerMonth: 25, eggsPerDay: 1 }
  }
};

function loadProfile() {
  const key = (process.env.PROGRAMME_STATE || "TG").toUpperCase();
  let p = PROFILES[key] || PROFILES.TG;
  const file = process.env.PROGRAMME_CONFIG_FILE;
  if (file && fs.existsSync(file)) {
    try { p = { ...p, ...JSON.parse(fs.readFileSync(file, "utf8")) }; } catch (e) { console.warn("Programme config ignored:", e.message); }
  }
  return p;
}

module.exports = { programme: loadProfile(), PROFILES, BASE };
