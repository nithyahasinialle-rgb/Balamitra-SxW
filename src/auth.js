/**
 * Role-based access control with no extra dependencies.
 * - Passwords are hashed with scrypt. Sessions are random tokens held in memory.
 * - Demo accounts exist so `docker compose up` works with no setup. They are sample accounts,
 *   documented in the README. Set DEMO_QUICK_LOGIN=false to disable the one-tap demo sign-in,
 *   and DEMO_PASSWORD to change the demo password.
 */
const crypto = require("crypto");

const ROLES = {
  ANGANWADI_WORKER: {
    label: "Anganwadi Worker",
    // The worker runs the centre: mothers, nutrition, growth, home visits, referrals, registers, reports.
    perms: ["children:read:all", "children:write", "growth:write", "growth:read", "maternal:read", "maternal:write",
      "distribution:write", "homevisit:write", "health:write", "visual:write", "visual:read", "referral:write", "referral:read",
      "registers:all", "report:all", "voice:command", "attendance:write", "preschool:write", "activity:write", "learning:write",
      "audit:read", "csv:export", "admin:reset", "tasks:all", "media:read", "media:write"]
  },
  PREPRIMARY_TEACHER: {
    label: "Pre-Primary Teacher",
    // The teacher sees only the 3 to 6 year group and only what classroom work needs.
    // No maternal records, no 0 to 3 year children, no growth or nutrition history, no Aadhaar, no health photos.
    // Classroom activity photos only for the pre-school group, and only with parent consent (src/media.js).
    perms: ["children:read:preschool", "preschool:write", "activity:write", "learning:write", "concern:create",
      "registers:preschool", "report:preschool", "voice:command", "attendance:write", "tasks:preschool", "media:read", "media:write"]
  }
};

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "balamitra-demo";
const QUICK = process.env.DEMO_QUICK_LOGIN !== "false";

function hash(pw, salt) { return crypto.scryptSync(pw, salt, 32).toString("hex"); }
/** A user holds one or more roles (a small centre may have one person doing both jobs). Permissions are the union. */
function makeUser(id, roles, name, awc) {
  const salt = crypto.randomBytes(8).toString("hex");
  const list = [].concat(roles);
  return { id, roles: list, role: list.join("+"), name, awcCode: awc, salt, hash: hash(DEMO_PASSWORD, salt), sample: true };
}
const roleLabel = (u) => u.roles.map((r) => ROLES[r].label).join(" + ");
const permsOf = (u) => [...new Set(u.roles.flatMap((r) => ROLES[r].perms))];

const users = [
  makeUser("aww.padmavathi", "ANGANWADI_WORKER", "Smt. Padmavathi", "3601050201"),
  makeUser("teacher.sunitha", "PREPRIMARY_TEACHER", "Smt. Sunitha", "3601050201"),
  makeUser("staff.lakshmi", ["ANGANWADI_WORKER", "PREPRIMARY_TEACHER"], "Smt. Lakshmi (both roles)", "3601050201")
];

const sessions = new Map(); // token -> { userId, exp }
const TTL = 12 * 3600 * 1000;

function publicUser(u) {
  return { id: u.id, role: u.role, roles: u.roles, roleLabel: roleLabel(u), name: u.name, awcCode: u.awcCode, perms: permsOf(u) };
}
function issue(u) {
  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, { userId: u.id, exp: Date.now() + TTL });
  return { token, user: publicUser(u) };
}
// Repeated wrong passwords lock that user ID for a while, so a password cannot be guessed at speed.
const FAIL_LIMIT = 5, FAIL_WINDOW = 10 * 60 * 1000, LOCK_MS = 10 * 60 * 1000;
const failures = new Map(); // userId -> { count, first, lockedUntil }
function lockedFor(id) {
  const f = failures.get(id);
  return f && f.lockedUntil > Date.now() ? Math.ceil((f.lockedUntil - Date.now()) / 60000) : 0;
}
function login(username, password) {
  const id = String(username || "").trim().toLowerCase().slice(0, 80);
  const mins = lockedFor(id);
  if (mins) return { locked: true, minutes: mins };
  const u = users.find((x) => x.id === id);
  // Hash even for an unknown ID so response time does not reveal which IDs exist.
  const a = Buffer.from(hash(String(password || ""), u ? u.salt : "0000000000000000"), "hex");
  const ok = !!u && a.length === Buffer.from(u.hash, "hex").length && crypto.timingSafeEqual(a, Buffer.from(u.hash, "hex"));
  if (ok) { failures.delete(id); return issue(u); }
  const now = Date.now();
  const f = failures.get(id);
  const cur = f && now - f.first < FAIL_WINDOW ? f : { count: 0, first: now, lockedUntil: 0 };
  cur.count += 1;
  if (cur.count >= FAIL_LIMIT) cur.lockedUntil = now + LOCK_MS;
  failures.set(id, cur);
  if (failures.size > 5000) failures.clear(); // bound memory against ID spraying
  return null;
}
const resetLoginFailures = () => failures.clear();
function quickLogin(role) {
  if (!QUICK) return null;
  const u = users.find((x) => x.role === role);
  return u ? issue(u) : null;
}
function userFromReq(req) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  const s = token && sessions.get(token);
  if (!s || s.exp < Date.now()) { if (token) sessions.delete(token); return null; }
  const u = users.find((x) => x.id === s.userId);
  return u ? publicUser(u) : null;
}
const can = (user, perm) => !!user && user.perms.includes(perm);

function authenticate(req, res, next) {
  const open = req.path === "/health" || req.path.startsWith("/auth/");
  if (open) return next();
  const user = userFromReq(req);
  if (!user) return res.status(401).json({ error: "Please sign in.", code: "AUTH_REQUIRED" });
  req.user = user;
  next();
}
/** require(any of these permissions) */
const need = (...perms) => (req, res, next) =>
  perms.some((p) => can(req.user, p)) ? next() : res.status(403).json({ error: "Your role does not have access to this.", code: "FORBIDDEN", needs: perms });

function logout(req) {
  const h = req.headers.authorization || "";
  if (h.startsWith("Bearer ")) sessions.delete(h.slice(7));
}

module.exports = { ROLES, users, sessions, login, quickLogin, logout, authenticate, need, can, userFromReq, resetLoginFailures, quickEnabled: QUICK, demoUsers: users.map((u) => ({ id: u.id, role: u.role, roleLabel: roleLabel(u), name: u.name })) };
