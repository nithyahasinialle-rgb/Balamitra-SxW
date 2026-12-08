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
      "audit:read", "csv:export", "admin:reset", "tasks:all"]
  },
  PREPRIMARY_TEACHER: {
    label: "Pre-Primary Teacher",
    // The teacher sees only the 3 to 6 year group and only what classroom work needs.
    // No maternal records, no 0 to 3 year children, no growth or nutrition history, no Aadhaar, no images.
    perms: ["children:read:preschool", "preschool:write", "activity:write", "learning:write", "concern:create",
      "registers:preschool", "report:preschool", "voice:command", "attendance:write", "tasks:preschool"]
  }
};

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "balamitra-demo";
const QUICK = process.env.DEMO_QUICK_LOGIN !== "false";

function hash(pw, salt) { return crypto.scryptSync(pw, salt, 32).toString("hex"); }
function makeUser(id, role, name, awc) {
  const salt = crypto.randomBytes(8).toString("hex");
  return { id, role, name, awcCode: awc, salt, hash: hash(DEMO_PASSWORD, salt), sample: true };
}

const users = [
  makeUser("aww.padmavathi", "ANGANWADI_WORKER", "Smt. Padmavathi", "3601050201"),
  makeUser("teacher.sunitha", "PREPRIMARY_TEACHER", "Smt. Sunitha", "3601050201")
];

const sessions = new Map(); // token -> { userId, exp }
const TTL = 12 * 3600 * 1000;

function publicUser(u) {
  return { id: u.id, role: u.role, roleLabel: ROLES[u.role].label, name: u.name, awcCode: u.awcCode, perms: ROLES[u.role].perms };
}
function issue(u) {
  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, { userId: u.id, exp: Date.now() + TTL });
  return { token, user: publicUser(u) };
}
function login(username, password) {
  const u = users.find((x) => x.id === String(username || "").trim().toLowerCase());
  if (!u) return null;
  const a = Buffer.from(hash(String(password || ""), u.salt), "hex");
  const b = Buffer.from(u.hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? issue(u) : null;
}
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

module.exports = { ROLES, users, login, quickLogin, logout, authenticate, need, can, userFromReq, quickEnabled: QUICK, demoUsers: users.map((u) => ({ id: u.id, role: u.role, roleLabel: ROLES[u.role].label, name: u.name })) };
