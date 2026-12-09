const http = require("http");
const { app, initDb, refreshAges } = require("../server");
let server, base;
async function start() { server = http.createServer(app); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; return base; }
function stop() { return new Promise((r) => server.close(r)); }
async function call(method, path, { token, body, op } = {}) {
  const r = await fetch(base + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}), ...(op ? { "x-client-op": op } : {}) }, body: body && method !== "GET" ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch (e) {}
  return { status: r.status, json, text, headers: r.headers };
}
async function login(role) { const r = await call("POST", "/api/auth/demo-login", { body: { role } }); return r.json.token; }
const reset = () => { initDb(); refreshAges(); };
module.exports = { start, stop, call, login, reset, baseUrl: () => base };
