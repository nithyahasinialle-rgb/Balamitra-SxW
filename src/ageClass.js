/**
 * Age is always calculated from date of birth. A manually typed age is never trusted.
 * Bands come from config/programme.js so a state can change them without code changes.
 */
const { programme } = require("./config/programme");

const ABOVE_BAND = { id: "ABOVE_6Y", label: "Above 6 years (graduated to primary school)" };

// Which modules a record of each age band opens. UI and API both read this, so they cannot drift apart.
const WORKFLOWS = {
  PREGNANCY: ["maternal-register", "nutrition-distribution", "nutrition-counselling", "home-visit", "health-coordination", "referral"],
  CHILD_0_6M: ["newborn-record", "birth-details", "breastfeeding-education", "maternal-followup", "health-coordination", "growth-monitoring"],
  CHILD_6M_3Y: ["supplementary-nutrition", "growth-monitoring", "growth-chart", "early-stimulation", "parent-education", "nutrition-followup"],
  CHILD_3_6Y: ["supplementary-nutrition", "growth-monitoring", "preschool-attendance", "classroom-activities", "early-childhood-education", "learning-progress", "developmental-activities"],
  ABOVE_6Y: ["history-only"]
};

/** Local calendar date as YYYY-MM-DD (toISOString would shift the day in IST). */
function iso(d) {
  const z = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
}

function parseDob(dob) {
  if (!dob) return null;
  // A plain YYYY-MM-DD is a calendar day, read at local noon so no server time zone can shift it by a day.
  const d = dob instanceof Date ? dob : /^\d{4}-\d{2}-\d{2}$/.test(dob) ? new Date(dob + "T12:00:00") : new Date(dob);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Whole completed months between dob and `now`. Never negative. */
function ageInMonths(dob, now = new Date()) {
  const d = parseDob(dob);
  if (!d) return null;
  let months = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
  if (now.getDate() < d.getDate()) months -= 1;
  return Math.max(0, months);
}

function bandFor(months) {
  if (months == null) return null;
  const b = programme.ageBands.find((x) => months >= x.fromMonths && months < x.toMonths);
  return b || ABOVE_BAND;
}

function ageLabel(months) {
  if (months == null) return "Age unknown";
  if (months < 24) return `${months} month${months === 1 ? "" : "s"}`;
  const y = Math.floor(months / 12), m = months % 12;
  return m ? `${y} yr ${m} mo` : `${y} years`;
}

function classify(dob, now = new Date()) {
  const months = ageInMonths(dob, now);
  const band = bandFor(months);
  return {
    ageMonths: months,
    ageYears: months == null ? null : Math.floor(months / 12),
    ageLabel: ageLabel(months),
    ageCategory: band ? band.id : null,
    ageCategoryLabel: band ? band.label : "Unknown",
    workflows: band ? WORKFLOWS[band.id] : []
  };
}

/** Date on which this child moves into the next band, or null if already in the last band. */
function nextTransition(dob, now = new Date()) {
  const d = parseDob(dob);
  const months = ageInMonths(dob, now);
  if (!d || months == null) return null;
  const next = programme.ageBands.find((b) => b.fromMonths > months) ||
    (months < programme.ageBands[programme.ageBands.length - 1].toMonths ? null : null);
  const boundary = next ? next.fromMonths : (months < 72 ? 72 : null);
  if (boundary == null) return null;
  // Same rule as ageInMonths: a child born on the 31st turns N months on the 1st of the following month
  // when the target month is shorter (not on the 3rd, which plain Date overflow would give).
  const lastDay = new Date(d.getFullYear(), d.getMonth() + boundary + 1, 0).getDate();
  const t = d.getDate() <= lastDay ? new Date(d.getFullYear(), d.getMonth() + boundary, d.getDate()) : new Date(d.getFullYear(), d.getMonth() + boundary + 1, 1);
  return { date: iso(t), toCategory: next ? next.id : ABOVE_BAND.id };
}

/**
 * Seed and legacy records only have a typed age. Convert once into an estimated date of birth
 * (flagged dobEstimated so the worker is asked to confirm it). Real DOBs are never overwritten.
 */
function migrateLegacyAge(child, now = new Date()) {
  if (parseDob(child.dob)) return child;
  let h = 0;
  for (const ch of String(child.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  let months = (Number(child.ageYears) || 0) * 12 + (h % 12);
  months = Math.min(months, 71);
  const dob = new Date(now.getFullYear(), now.getMonth() - months, Math.min(now.getDate(), 28));
  child.dob = iso(dob);
  child.dobEstimated = true;
  return child;
}

/** Recompute derived age fields in place. Call on every read so transitions happen automatically. */
function refreshChild(child, now = new Date()) {
  const c = classify(child.dob, now);
  child.ageMonths = c.ageMonths;
  child.ageYears = c.ageYears;
  child.ageLabel = c.ageLabel;
  child.ageCategory = c.ageCategory;
  child.ageCategoryLabel = c.ageCategoryLabel;
  child.workflows = c.workflows;
  child.nextTransition = nextTransition(child.dob, now);
  return child;
}

/** Mothers: lactating support ends after programme.lactatingSupportMonths. History is kept. */
function motherStatus(mother, now = new Date()) {
  const open = (mother.pregnancies || []).find((p) => !p.closedOn);
  if (open) return "PREGNANT";
  const last = (mother.pregnancies || [])[ (mother.pregnancies || []).length - 1 ];
  if (last && last.outcome === "LIVE_BIRTH" && last.birthDate) {
    const m = ageInMonths(last.birthDate, now);
    return m != null && m < programme.lactatingSupportMonths ? "LACTATING" : "COMPLETED";
  }
  return "COMPLETED";
}

module.exports = { iso, WORKFLOWS, ABOVE_BAND, ageInMonths, bandFor, classify, refreshChild, migrateLegacyAge, nextTransition, motherStatus, ageLabel };
