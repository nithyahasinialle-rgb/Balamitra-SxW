/**
 * Loaded BEFORE app.js. It does three things the original app did not have:
 *  1. Sign-in. API calls wait until someone has signed in, so the original app.js needs no changes to its fetch calls.
 *  2. An offline write queue (IndexedDB). A record saved with no connection is kept on the device and sent later.
 *     Each queued write carries an X-Client-Op id, so the server ignores a replay of something it already saved.
 *  3. A small read cache so the app can reopen with no connection after at least one online visit on this device.
 * Nothing here is a native app. It is a web app that can be installed to the home screen (see manifest + sw.js).
 */
(function () {
  const TOKEN_KEY = "bm_token";
  const realFetch = window.fetch.bind(window);
  const USER_KEY = "bm_user";
  let token = sessionStorage.getItem(TOKEN_KEY) || "";
  let gate = null, resolveGate = null;
  // The last signed-in user is kept with the token (same tab only) so an offline reload can still open that user's saved copy.
  // It only decides which cached data to show; every request is still checked by the server.
  let savedUser = null; try { savedUser = token ? JSON.parse(sessionStorage.getItem(USER_KEY) || "null") : null; } catch (e) {}
  const BM = (window.BM = { user: savedUser, queue: [], syncing: false, online: navigator.onLine, listeners: [] });

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  BM.esc = esc;

  // ---------- exports and printing ----------
  // In the Balamitra Android app the page runs inside a WebView, which ignores file downloads and window.print().
  // The app adds a small bridge (window.BalamitraAndroid) that shares the file or opens Android's print screen
  // (which also offers "Save as PDF"). In a normal browser the usual download and print are used.
  const bridge = () => (window.BalamitraAndroid && typeof window.BalamitraAndroid.shareFile === "function" ? window.BalamitraAndroid : null);
  BM.isAndroidApp = !!bridge();
  BM.saveFile = (name, text, mime) => {
    const b = bridge();
    if (b) { b.shareFile(String(name), String(text), String(mime || "text/plain")); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: mime || "text/plain" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  BM.print = (title) => {
    const b = bridge();
    if (b && typeof b.print === "function") { b.print(String(title || document.title)); return; }
    window.print();
  };
  const opId = () => "op-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
  const emit = () => BM.listeners.forEach((f) => { try { f(); } catch (e) {} });
  BM.onChange = (f) => BM.listeners.push(f);

  // ---------- IndexedDB ----------
  let dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("no indexedDB"));
      const rq = indexedDB.open("balamitra", 1);
      rq.onupgradeneeded = () => { const d = rq.result; d.createObjectStore("queue", { keyPath: "id" }); d.createObjectStore("cache", { keyPath: "url" }); };
      rq.onsuccess = () => resolve(rq.result);
      rq.onerror = () => reject(rq.error);
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    try {
      const d = await idb();
      return await new Promise((res, rej) => { const t = d.transaction(store, mode); const out = fn(t.objectStore(store)); t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error); });
    } catch (e) { return undefined; }
  }
  const qAll = async () => ((await tx("queue", "readonly", (s) => s.getAll())) || []).sort((a, b) => a.createdAt - b.createdAt);
  const qPut = (item) => tx("queue", "readwrite", (s) => s.put(item));
  const qDel = (id) => tx("queue", "readwrite", (s) => s.delete(id));
  const cPut = (url, body) => tx("cache", "readwrite", (s) => s.put({ url, body, at: Date.now(), user: BM.user && BM.user.id }));
  const cGet = (url) => tx("cache", "readonly", (s) => s.get(url));
  const cClear = () => tx("cache", "readwrite", (s) => s.clear());
  async function refreshQueue() { BM.queue = await qAll(); emit(); }
  BM.refreshQueue = refreshQueue;

  const QUEUEABLE = [/^\/api\/growth$/, /^\/api\/distribution$/, /^\/api\/home-visits$/, /^\/api\/maternal$/, /^\/api\/preschool\//, /^\/api\/commands\/execute$/, /^\/api\/health-events$/, /^\/api\/concerns$/, /^\/api\/children$/, /^\/api\/referrals$/];
  const CACHEABLE = [/^\/api\/state/, /^\/api\/maternal/, /^\/api\/preschool$/, /^\/api\/registers/, /^\/api\/tasks/, /^\/api\/distribution\/meta/, /^\/api\/commands\/suggestions/, /^\/api\/visual\/library/, /^\/api\/education/, /^\/api\/reports\/monthly/];
  const pathOf = (u) => u.split("?")[0];
  const LABELS = [[/growth/, "Growth measurement"], [/distribution/, "Nutrition distribution"], [/home-visits/, "Home visit"], [/maternal$/, "Pregnancy registration"], [/preschool\/attendance/, "Pre-school attendance"], [/preschool\/activities/, "Classroom activity"], [/preschool\/learning/, "Learning note"], [/commands\/execute/, "Voice command"], [/children/, "Child registration"], [/health-events/, "Health event"], [/concerns/, "Concern"], [/referrals/, "Referral"]];
  const labelFor = (p) => (LABELS.find(([re]) => re.test(p)) || [0, "Record"])[1];

  function jsonResponse(obj, status = 200, headers = {}) {
    return new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", ...headers } });
  }

  // ---------- fetch wrapper ----------
  window.fetch = async function (input, init = {}) {
    const url = typeof input === "string" ? input : input.url;
    const p = pathOf(url);
    const isApi = url.startsWith("/api/");
    if (p === "/api/health") return realFetch(input, init).catch(() => jsonResponse({ status: "offline", offline: true }));
    if (!isApi || p.startsWith("/api/auth/")) return realFetch(input, init);
    if (!token) await (gate || requireLogin());
    const method = String(init.method || "GET").toUpperCase();
    const headers = { ...(init.headers || {}), authorization: "Bearer " + token };
    if (method !== "GET" && !headers["x-client-op"]) headers["x-client-op"] = opId();
    let r;
    try {
      r = await realFetch(url, { ...init, headers });
    } catch (netErr) {
      BM.online = false; emit();
      if (method === "GET") {
        const hit = CACHEABLE.some((re) => re.test(p)) ? await cGet(url) : null;
        if (hit && hit.user === (BM.user && BM.user.id)) return jsonResponse(hit.body, 200, { "x-from-cache": "1" });
        throw netErr;
      }
      if (QUEUEABLE.some((re) => re.test(p))) {
        const item = { id: headers["x-client-op"], url, method, body: init.body || null, label: labelFor(p), createdAt: Date.now(), status: "pending", user: BM.user && BM.user.id, error: null };
        await qPut(item); await refreshQueue();
        return jsonResponse({ ok: true, queued: true, offline: true, message: "Saved on this device. It will be sent when the connection returns.", updated: [] }, 202);
      }
      throw netErr;
    }
    BM.online = true;
    if (r.status === 401) {
      token = ""; sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(USER_KEY); BM.user = null;
      await (gate || requireLogin());
      return window.fetch(input, init);
    }
    if (method === "GET" && r.ok && CACHEABLE.some((re) => re.test(p))) { r.clone().json().then((b) => cPut(url, b)).catch(() => {}); }
    return r;
  };

  // ---------- sync ----------
  async function syncNow() {
    if (BM.syncing || !token) return;
    const items = (await qAll()).filter((i) => i.status === "pending");
    if (!items.length) { emit(); return; }
    BM.syncing = true; emit();
    for (const it of items) {
      try {
        const r = await realFetch(it.url, { method: it.method, headers: { "content-type": "application/json", authorization: "Bearer " + token, "x-client-op": it.id }, body: it.body });
        BM.online = true;
        if (r.status === 401) break;
        if (r.ok) { await qDel(it.id); continue; }
        let msg = ""; let code = ""; try { const j = await r.json(); msg = j.error || ""; code = j.code || ""; } catch (e) {}
        if (r.status >= 500) break;
        it.status = code === "DUPLICATE" ? "conflict" : "error"; it.error = msg || "Rejected by the server"; await qPut(it);
      } catch (e) { BM.online = false; break; }
    }
    BM.syncing = false; await refreshQueue();
    if (!BM.queue.some((i) => i.status === "pending")) document.dispatchEvent(new CustomEvent("bm-synced"));
  }
  BM.syncNow = syncNow;
  BM.discard = async (id) => { await qDel(id); await refreshQueue(); };
  BM.retry = async (id) => { const it = BM.queue.find((i) => i.id === id); if (!it) return; it.status = "pending"; it.error = null; await qPut(it); await refreshQueue(); syncNow(); };
  /** Conflict resolution: the server already has a record for that day. "Replace with mine" resends it with replace:true. */
  BM.replaceWithMine = async (id) => {
    const it = BM.queue.find((i) => i.id === id); if (!it) return;
    try {
      const b = JSON.parse(it.body || "{}");
      if (/commands\/execute/.test(it.url)) b.choices = { ...(b.choices || {}), replace: true, allowSecond: true, allowDuplicate: true }; else b.replace = true;
      it.body = JSON.stringify(b); it.id = opId(); await qDel(id);
      it.status = "pending"; it.error = null; await qPut(it); await refreshQueue(); syncNow();
    } catch (e) {}
  };
  window.addEventListener("online", () => { BM.online = true; emit(); syncNow(); });
  window.addEventListener("offline", () => { BM.online = false; emit(); });
  setInterval(() => { if (navigator.onLine) syncNow(); }, 20000);

  // ---------- sign-in ----------
  // While the sign-in screen is up, the app behind it is hidden from keyboard and screen readers.
  function shell(lock) {
    document.querySelectorAll("body > *:not(#login-gate):not(script)").forEach((n) => {
      if (lock) { n.setAttribute("inert", ""); n.setAttribute("aria-hidden", "true"); } else { n.removeAttribute("inert"); n.removeAttribute("aria-hidden"); }
    });
  }
  async function requireLogin() {
    if (gate) return gate;
    gate = new Promise((r) => (resolveGate = r));
    showLogin();
    return gate;
  }
  function done(out) {
    token = out.token; sessionStorage.setItem(TOKEN_KEY, token); BM.user = out.user; sessionStorage.setItem(USER_KEY, JSON.stringify(out.user));
    const el = document.getElementById("login-gate"); if (el) el.remove(); shell(false);
    gate = null; if (resolveGate) resolveGate(); resolveGate = null;
    refreshQueue().then(syncNow);
    document.dispatchEvent(new CustomEvent("bm-login", { detail: out.user }));
  }
  async function showLogin() {
    let opts = { quickLogin: false, demoUsers: [] };
    try { opts = await (await realFetch("/api/auth/options")).json(); } catch (e) {}
    const div = document.createElement("div");
    div.id = "login-gate"; div.className = "login-gate";
    div.innerHTML = `
      <form class="login-card" id="login-form" autocomplete="on">
        <img src="/balamitra_logo.png" alt="" class="login-logo" />
        <h1>Balamitra</h1>
        <p class="login-sub">Sign in to your Anganwadi workspace</p>
        ${opts.quickLogin ? `<div class="login-demo"><strong>Demo accounts (sample data)</strong>
          ${(opts.demoUsers || []).map((u) => `<button type="button" class="btn btn-primary" data-role="${esc(u.role)}">Continue as ${esc(u.roleLabel)}</button>`).join("")}
          <span class="login-hint">One tap, for evaluation. A real deployment turns this off (DEMO_QUICK_LOGIN=false).</span></div><div class="login-or">or sign in with an ID</div>` : ""}
        <label for="login-user">User ID</label>
        <input id="login-user" name="username" class="input" autocomplete="username" autocapitalize="none" />
        <label for="login-pass">Password</label>
        <input id="login-pass" name="password" type="password" class="input" autocomplete="current-password" />
        <div id="login-err" class="login-err" role="alert"></div>
        <button class="btn btn-dark" type="submit">Sign in</button>
      </form>`;
    document.body.appendChild(div); shell(true);
    const err = div.querySelector("#login-err");
    div.querySelectorAll("[data-role]").forEach((b) => (b.onclick = async () => {
      err.textContent = "";
      const r = await realFetch("/api/auth/demo-login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ role: b.dataset.role }) });
      const j = await r.json(); r.ok ? done(j) : (err.textContent = j.error || "Could not sign in.");
    }));
    div.querySelector("#login-form").onsubmit = async (e) => {
      e.preventDefault(); err.textContent = "";
      const r = await realFetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: div.querySelector("#login-user").value, password: div.querySelector("#login-pass").value }) });
      const j = await r.json(); r.ok ? done(j) : (err.textContent = j.error || "Could not sign in.");
    };
  }
  BM.logout = async () => {
    try { await realFetch("/api/auth/logout", { method: "POST", headers: { authorization: "Bearer " + token } }); } catch (e) {}
    token = ""; sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(USER_KEY); BM.user = null; await cClear();
    location.reload();
  };
  BM.api = async (method, path, body) => {
    const r = await window.fetch(path, { method, headers: { "content-type": "application/json" }, body: body && method !== "GET" ? JSON.stringify(body) : undefined });
    let json = null; try { json = await r.json(); } catch (e) {}
    return { ok: r.ok, status: r.status, json: json || {}, queued: r.status === 202 && json && json.queued, fromCache: r.headers.get("x-from-cache") === "1" };
  };

  // restore an existing session after a page reload
  if (token) {
    realFetch("/api/auth/me", { headers: { authorization: "Bearer " + token } }).then(async (r) => {
      if (r.ok) { BM.user = (await r.json()).user; sessionStorage.setItem(USER_KEY, JSON.stringify(BM.user)); document.dispatchEvent(new CustomEvent("bm-login", { detail: BM.user })); refreshQueue().then(syncNow); }
      else { token = ""; sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(USER_KEY); BM.user = null; }
    }).catch(() => {
      // Offline reload: keep the token and the saved user, and open the saved copy. Sync runs when the connection returns.
      BM.online = false; emit();
      if (BM.user) document.dispatchEvent(new CustomEvent("bm-login", { detail: BM.user }));
    });
  }
  refreshQueue();

  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
})();
