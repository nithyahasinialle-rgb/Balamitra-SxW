/**
 * Runs inside the app before the web app's own scripts. Starts Balamitra's server code in the page and answers
 * the page's /api/... requests from it, so the app works on its own with no server, no address and no internet.
 */
const node = require("node-shims");
const { app } = require("../server.js");
// Records saved by version 1.1.0 are written into the SQLite database straight away.
if (node.needsMigration()) { const srv = require("../server.js"); require("../src/store.js").persist(srv.db); }
const { sessions } = require("../src/auth.js");

// Keep sign-ins across app restarts (Android may close the app in the background). Expired ones are dropped.
const SESS_KEY = "balamitra-sessions";
try {
  const saved = JSON.parse(localStorage.getItem(SESS_KEY) || "[]");
  saved.forEach(([t, s]) => { if (s && s.exp > Date.now()) sessions.set(t, s); });
} catch (e) {}
const saveSessions = () => { try { localStorage.setItem(SESS_KEY, JSON.stringify([...sessions].filter(([, s]) => s.exp > Date.now()))); } catch (e) {} };

const realFetch = window.fetch.bind(window);
window.BalamitraStandalone = true;

async function answer(input, init) {
  const req0 = input instanceof Request ? input : null;
  const url = new URL(req0 ? req0.url : String(input), location.href);
  const method = String((init && init.method) || (req0 && req0.method) || "GET").toUpperCase();
  const headers = {};
  new Headers((init && init.headers) || (req0 && req0.headers) || {}).forEach((v, k) => (headers[k.toLowerCase()] = v));
  let raw = init && init.body != null ? init.body : req0 && method !== "GET" ? await req0.text() : "";
  if (raw && typeof raw !== "string") raw = await new Response(raw).text();
  const query = {};
  url.searchParams.forEach((v, k) => (query[k] = v));
  const req = { method, url: url.pathname + url.search, originalUrl: url.pathname + url.search, path: url.pathname, query, headers, params: {}, body: {} };
  if (raw && /json/i.test(headers["content-type"] || "application/json")) {
    try { req.body = JSON.parse(raw); } catch (e) {
      return new Response(JSON.stringify({ error: "The request was not valid JSON." }), { status: 400, headers: { "content-type": "application/json" } });
    }
  }
  const out = await app.dispatch(req);
  if (url.pathname.startsWith("/api/auth/")) saveSessions();
  return new Response(out.body, { status: out.status, headers: out.headers });
}

window.fetch = function (input, init) {
  let url;
  try { url = new URL(input instanceof Request ? input.url : String(input), location.href); } catch (e) { return realFetch(input, init); }
  if (url.origin === location.origin && url.pathname.startsWith("/api/")) return answer(input, init);
  return realFetch(input, init);
};

// The app's sign-in is kept in sessionStorage, which Android clears whenever it closes the app. On the phone,
// keep it in localStorage instead so the worker stays signed in until she signs out (or 12 hours pass).
try { const ls = window.localStorage; Object.defineProperty(window, "sessionStorage", { configurable: true, get: () => ls }); } catch (e) {}

// The data lives on this device, so the app is never "offline" for its own records.
try { Object.defineProperty(Navigator.prototype, "onLine", { configurable: true, get: () => true }); } catch (e) {}
window.addEventListener("offline", (e) => e.stopImmediatePropagation(), true);
// Pages come from the app itself; a service worker would only get in the way.
try { if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.resolve(); } catch (e) {}

// Save the last changes when the app goes to the background or closes.
const save = () => node.process.runExit();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") save(); });
window.addEventListener("pagehide", save);
