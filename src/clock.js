/** Dates in Indian Standard Time regardless of the server's own time zone (Docker runs in UTC). */
const TZ = "Asia/Kolkata";
function istDate(d = new Date()) { return d.toLocaleDateString("en-CA", { timeZone: TZ }); } // YYYY-MM-DD
/** A Date sitting at noon on the IST calendar day, so getFullYear/getMonth/getDate read the IST day. */
function istNow(d = new Date()) { return new Date(istDate(d) + "T12:00:00"); }
function addDays(isoDate, n) { const d = new Date(isoDate + "T12:00:00"); d.setDate(d.getDate() + n); return istDate(d); }
function daysBetween(a, b) { return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000); }
module.exports = { istDate, istNow, addDays, daysBetween, TZ };
