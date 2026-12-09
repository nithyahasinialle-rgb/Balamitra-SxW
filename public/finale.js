/**
 * Finale layer on top of the original app.js. It does not replace it:
 *  - the original Today / Observe / Children / Insights tabs still render exactly as before for the Anganwadi Worker;
 *  - this file adds role-based navigation, the command bar, the task list, sync status, account panel;
 *  - screens for Mothers, Registers, Pre-school and photo observation live in finale-screens.js.
 * New screens are built in English; finale-i18n.js shows them in Telugu or Hindi when that language is chosen.
 * The command bar's parser and the monthly report summary also understand / produce Telugu and Hindi.
 */
(function () {
  const esc = BM.esc;
  const $ = (s, r = document) => r.querySelector(s);
  const FIN = (window.FIN = {});
  FIN.esc = esc; FIN.$ = $;
  FIN.can = (p) => !!(BM.user && (BM.user.perms || []).includes(p));
  FIN.isTeacher = () => !!BM.user && !FIN.can("children:read:all");
  FIN.today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  FIN.field = (id, label, attrs = "", req = false) => `<div><label for="${id}" class="${req ? "req" : ""}" style="font-size:12px;font-weight:700;">${esc(label)}</label><input id="${id}" name="${id}" class="input" ${attrs} /></div>`;
  FIN.closeBtn = `<button class="btn btn-outline btn-sm" onclick="closeModal()" aria-label="Close">${svg("x", 14)}</button>`;
  FIN.after = async (r, okMsg) => {
    if (r.queued) { showToast("Saved on this device. It will sync when you are online."); return true; }
    if (r.ok) { showToast(okMsg || "Saved"); return true; }
    return false;
  };
  FIN.refresh = async () => { try { await fetchState(); } catch (e) { render(); } };

  // ---------- navigation by role ----------
  const ICON = {
    today: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    observe: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>',
    children: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    insights: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    mothers: '<circle cx="12" cy="7" r="4"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/><path d="M12 14v3"/>',
    registers: '<path d="M4 4h16v16H4z"/><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="14" x2="20" y2="14"/><line x1="10" y1="4" x2="10" y2="20"/>',
    preschool: '<path d="M2 9 12 4l10 5-10 5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>'
  };
  const NAVL = {
    mothers: { en: "Mothers", hi: "माताएं", te: "తల్లులు" }, registers: { en: "Registers", hi: "रजिस्टर", te: "రిజిస్టర్లు" }, preschool: { en: "Pre-school", hi: "प्री-स्कूल", te: "ప్రీస్కూల్" }
  };
  const WORKER_TABS = ["today", "mothers", "children", "observe", "registers", "insights"];
  const TEACHER_TABS = ["today", "preschool", "children", "registers"];
  // One person holding both roles (a small centre) gets the worker's screens plus the pre-school classroom.
  const BOTH_TABS = ["today", "mothers", "children", "preschool", "observe", "registers", "insights"];
  FIN.hasBothRoles = () => !!BM.user && Array.isArray(BM.user.roles) && BM.user.roles.length > 1;
  const origLabel = { today: "navToday", observe: "navObserve", children: "navChildren", insights: "navInsights" };
  function labelFor(id) { return origLabel[id] ? t(origLabel[id]) : (NAVL[id][appState.lang] || NAVL[id].en); }
  function buildNav() {
    const tabs = FIN.isTeacher() ? TEACHER_TABS : FIN.hasBothRoles() ? BOTH_TABS : WORKER_TABS;
    const nav = $(".bottom-nav");
    const key = tabs.join() + appState.lang;
    if (nav.dataset.key !== key) {
      nav.dataset.key = key;
      nav.className = "bottom-nav " + (tabs.length > 6 ? "six seven" : tabs.length > 5 ? "six" : "five");
      nav.innerHTML = tabs.map((id) => `<button class="nav-btn" data-tab="${id}"><svg class="nav-svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[id]}</svg><span class="nav-label" ${origLabel[id] ? `id="nav-${id}"` : ""}>${esc(labelFor(id))}</span></button>`).join("");
      nav.querySelectorAll(".nav-btn").forEach((b) => (b.onclick = () => { appState.tab = b.dataset.tab; if (b.dataset.tab !== "children") appState.selectedChildId = null; render(); }));
    }
    if (!tabs.includes(appState.tab)) appState.tab = "today";
  }

  // ---------- render hook ----------
  const origRender = window.render;
  window.render = function () {
    if (!BM.user) return;
    appState.workerName = `${BM.user.roleLabel}: ${BM.user.name}`;
    buildNav();
    const root = $("#main-content");
    const teacher = FIN.isTeacher();
    const ownTab = teacher || appState.tab === "mothers" || appState.tab === "registers" || appState.tab === "preschool";
    if (ownTab) {
      updateHeaderAndNav();
      if (typeof clockInterval !== "undefined" && clockInterval) { clearInterval(clockInterval); clockInterval = null; }
      FIN.renderOwn(root, appState.tab, teacher);
    } else {
      origRender();
      decorateWorker(root);
    }
    ensureChrome();
    if (window.BMI18N && FIN.lastLang !== appState.lang) { FIN.lastLang = appState.lang; BMI18N.refresh(); }
  };

  function decorateWorker(root) {
    if (appState.tab === "today") {
      const box = document.createElement("div"); box.id = "fin-tasks"; box.className = "fin-wrap"; box.style.paddingBottom = "0";
      root.prepend(box); FIN.loadTasks(box);
    }
    if (appState.tab === "children" && !appState.selectedChildId) decorateChildren(root);
    if (appState.tab === "observe") {
      const card = document.createElement("div"); card.className = "card card-gold";
      card.innerHTML = `<strong style="font-size:13px;">Photo observation (visual features)</strong><p class="fin-note" style="margin:4px 0 8px;">Parent consent, a quality check and your own structured checklist. It never names a condition.</p><button class="btn btn-primary" id="fin-open-visual">Start photo observation</button>`;
      root.prepend(card); $("#fin-open-visual").onclick = () => FIN.openVisual();
    }
  }
  const CATLAB = { CHILD_0_6M: ["0-6 months", "c0"], CHILD_6M_3Y: ["6 months-3 years", "c1"], CHILD_3_6Y: ["3-6 years", "c2"] };
  function decorateChildren(root) {
    root.querySelectorAll(".child-card[data-child-id]").forEach((card) => {
      const c = appState.children.find((x) => x.id === card.dataset.childId); if (!c) return;
      const [lab, cls] = CATLAB[c.ageCategory] || [c.ageCategoryLabel || "", ""];
      const host = card.querySelector("strong") || card;
      const b = document.createElement("span"); b.className = `tag age-badge ${cls}`; b.textContent = lab; host.after(b);
      if (c.dobEstimated) { const e = document.createElement("span"); e.className = "tag"; e.textContent = "DOB estimated"; e.title = "Date of birth was not recorded. Please confirm it."; b.after(e); }
      card.dataset.cat = c.ageCategory;
    });
    const label = root.querySelector(".section-label");
    if (label && !$("#fin-agefilter")) {
      const bar = document.createElement("div"); bar.id = "fin-agefilter"; bar.className = "fin-chips"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Filter by age group");
      const opts = [["", "All ages"], ["CHILD_0_6M", "0-6 months"], ["CHILD_6M_3Y", "6 months-3 years"], ["CHILD_3_6Y", "3-6 years"]];
      bar.innerHTML = opts.map(([v, l]) => `<button class="fin-chip ${(FIN.ageFilter || "") === v ? "active" : ""}" data-v="${v}">${l} (${v ? appState.children.filter((c) => c.ageCategory === v).length : appState.children.length})</button>`).join("");
      label.before(bar);
      const apply = () => root.querySelectorAll(".child-card[data-cat]").forEach((c) => (c.style.display = !FIN.ageFilter || c.dataset.cat === FIN.ageFilter ? "" : "none"));
      bar.querySelectorAll("button").forEach((b) => (b.onclick = () => { FIN.ageFilter = b.dataset.v; bar.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b)); apply(); }));
      apply();
    }
  }

  // ---------- tasks ----------
  FIN.loadTasks = async function (box) {
    const r = await BM.api("GET", "/api/tasks");
    if (!r.ok || !document.contains(box)) return;
    const tasks = r.json.tasks || [];
    box.innerHTML = `<div class="card" style="padding:12px;"><div class="fin-h"><strong style="font-size:14px;">Today's tasks</strong><span class="fin-note">${tasks.length ? tasks.length + " to do" : "All caught up"}${r.fromCache ? " (saved copy)" : ""}</span></div><p class="fin-note" style="margin:2px 0 8px;">Worked out from the records already entered. Nothing is guessed.</p><div class="fin-wrap" style="padding:0;gap:6px;">${FIN.taskList(tasks.slice(0, 6))}${tasks.length > 6 ? `<button class="btn btn-outline btn-sm" id="fin-more-tasks">Show all ${tasks.length}</button>` : ""}</div></div>`;
    bindTasks(box, tasks);
    const more = $("#fin-more-tasks", box); if (more) more.onclick = () => { box.querySelector(".fin-wrap").innerHTML = FIN.taskList(tasks); bindTasks(box, tasks); };
  };
  FIN.taskList = (tasks) => tasks.map((k, i) => `<button class="task p${k.priority}" data-i="${i}"><div><strong>${esc(k.title)}</strong><small>${esc(k.detail || "")}</small></div></button>`).join("") || `<div class="fin-ok">Nothing is overdue.</div>`;
  function bindTasks(box, tasks) { box.querySelectorAll(".task").forEach((b) => (b.onclick = () => FIN.go(tasks[Number(b.dataset.i)].target))); }
  FIN.go = function (target) {
    if (!target) return;
    closeModal();
    if (target.tab === "children" && target.childId) { appState.tab = "children"; appState.selectedChildId = target.childId; }
    else { appState.tab = target.tab; appState.selectedChildId = null; }
    FIN.pending = target; render();
  };

  // ---------- header chrome: sync chip, FAB ----------
  function ensureChrome() {
    const row = $(".header-row-2");
    if (row && !$("#sync-chip")) { const b = document.createElement("button"); b.id = "sync-chip"; b.type = "button"; b.onclick = () => FIN.openSync(); row.querySelector(".worker-chip").after(b); }
    if (!$("#cmd-fab")) {
      const f = document.createElement("button"); f.id = "cmd-fab"; f.className = "cmd-fab"; f.type = "button"; f.setAttribute("aria-label", "Open voice or typed command bar");
      f.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`;
      f.onclick = () => FIN.openCommand(); document.body.appendChild(f);
    }
    const dm = $("#btn-data-monitor span"); if (dm) dm.textContent = "Status";
    const dmb = $("#btn-data-monitor"); if (dmb) dmb.title = "Connection and saved records";
    paintChip();
  }
  function paintChip() {
    const c = $("#sync-chip"); if (!c) return;
    const pend = BM.queue.filter((i) => i.status === "pending").length, attn = BM.queue.filter((i) => i.status !== "pending").length;
    let txt = "Online, all synced", cls = "";
    if (!BM.online) { txt = `Offline${pend ? `, ${pend} saved on device` : ""}`; cls = "off"; }
    else if (BM.syncing) { txt = "Syncing…"; cls = "off"; }
    else if (attn) { txt = `${attn} need${attn === 1 ? "s" : ""} attention`; cls = "bad"; }
    else if (pend) { txt = `${pend} waiting to sync`; cls = "off"; }
    c.textContent = txt; c.className = cls; c.title = "Sync status. Tap for details.";
  }
  BM.onChange(() => { paintChip(); const p = $("#sync-panel"); if (p) FIN.paintSync(); });
  document.addEventListener("bm-synced", () => { if (BM.user) FIN.refresh(); });
  document.addEventListener("bm-login", (e) => { appState.workerName = `${e.detail.roleLabel}: ${e.detail.name}`; if (appState.children.length) render(); });

  // ---------- sync / status panel (replaces the old static "0 KB" monitor) ----------
  FIN.openSync = async function () {
    let h = {}; try { h = await (await fetch("/api/health")).json(); } catch (e) {}
    openModal(`<div class="row-between"><strong style="font-size:14px;">Connection and saved records</strong>${FIN.closeBtn}</div>
      <div id="sync-panel" class="fin-form"></div>
      <div class="fin-note">Server data is kept ${h.persistence === "file" ? "in a file on the server and survives a restart" : "in memory on the server. It is sample data and resets when the server restarts unless DATA_FILE is set"}. Records saved while offline stay on this device until they are sent. Opening the app offline works after one online visit. This is a web app (PWA), not a native Android or iOS app.</div>
      <button class="btn btn-dark" onclick="closeModal()">Close</button>`);
    FIN.paintSync();
  };
  FIN.paintSync = function () {
    const p = $("#sync-panel"); if (!p) return;
    const q = BM.queue;
    p.innerHTML = `<div class="${BM.online ? "fin-ok" : "fin-warn"}">${BM.online ? "Connected to the server." : "No connection. You can keep entering records; they are saved on this device."}</div>
      ${q.length ? q.map((i) => `<div class="card" style="padding:9px;"><div class="row-between"><strong style="font-size:13px;">${esc(i.label)}</strong><span class="tag ${i.status === "pending" ? "" : "sens"}">${i.status === "pending" ? "pending" : i.status}</span></div><div class="fin-note">${new Date(i.createdAt).toLocaleString("en-IN")}</div>${i.error ? `<div class="fin-err" style="margin-top:4px;">${esc(i.error)}</div>` : ""}<div class="fin-row" style="margin-top:6px;">${i.status === "conflict" ? `<button class="btn btn-primary btn-sm" data-act="replace" data-id="${esc(i.id)}">Replace with mine</button><button class="btn btn-outline btn-sm" data-act="discard" data-id="${esc(i.id)}">Keep the existing one</button>` : i.status === "error" ? `<button class="btn btn-outline btn-sm" data-act="retry" data-id="${esc(i.id)}">Try again</button><button class="btn btn-outline btn-sm" data-act="discard" data-id="${esc(i.id)}">Discard</button>` : ""}</div></div>`).join("") : `<div class="fin-note">Nothing is waiting. Every record is on the server.</div>`}
      <button class="btn btn-primary btn-sm" id="sync-now" ${BM.syncing ? "disabled" : ""}>Sync now</button>`;
    p.querySelectorAll("[data-act]").forEach((b) => (b.onclick = () => ({ replace: BM.replaceWithMine, discard: BM.discard, retry: BM.retry })[b.dataset.act](b.dataset.id)));
    $("#sync-now", p).onclick = () => BM.syncNow();
  };
  window.openDataMonitorModal = FIN.openSync;

  // ---------- account panel (replaces the old UI-only demo login) ----------
  window.openDemoLoginModal = function () {
    const u = BM.user || {};
    openModal(`<div class="row-between"><strong style="font-size:14px;">Signed in</strong>${FIN.closeBtn}</div>
      <div class="card"><div style="font-weight:800;">${esc(u.name)}</div><div class="fin-note">${esc(u.roleLabel)} · user ID ${esc(u.id)} · AWC ${esc(u.awcCode)}</div></div>
      <div class="fin-note">${FIN.isTeacher() ? "Your role shows only the 3 to 6 year pre-school group and classroom records. Maternal records, growth and nutrition history, and photos are not available to this role." : "Your role can use maternal, child, nutrition, growth, visual observation and reports."}</div>
      ${FIN.can("admin:reset") ? `<button class="btn btn-outline" id="fin-reset">Reload sample data</button>` : ""}
      <button class="btn btn-dark" id="fin-logout">Sign out</button>`);
    $("#fin-logout").onclick = () => BM.logout();
    const rs = $("#fin-reset"); if (rs) rs.onclick = async () => { if (!confirm(L("Reload the sample data? Records entered in this session will be removed."))) return; const r = await BM.api("POST", "/api/admin/reset"); if (r.ok) { closeModal(); showToast("Sample data reloaded"); FIN.refresh(); } };
  };
  const wc = $(".worker-chip"); if (wc) { wc.title = "Account"; wc.setAttribute("role", "button"); wc.tabIndex = 0; }

  // ---------- command bar: VOICE -> UNDERSTANDING -> ACTION -> CONFIRMATION -> EXECUTION ----------
  FIN.openCommand = async function (prefill) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    openModal(`<div class="row-between"><strong style="font-size:14px;">Voice or typed command</strong>${FIN.closeBtn}</div>
      <div class="fin-form">
        <label for="cmd-text">Say it with Wispr Flow, the mic button, or type it</label>
        <textarea id="cmd-text" name="command" class="cmd-text" aria-label="Command text" rows="3" autocomplete="off" autocapitalize="sentences" spellcheck="false" placeholder="For example: Distributed nutrition to 24 pregnant women, 2 absent"></textarea>
        <div class="fin-row">
          ${SR ? `<select id="cmd-lang" class="select" aria-label="Speech language" style="width:auto;padding:6px 10px;font-size:12px;"><option value="en-IN">English</option><option value="te-IN" ${appState.lang === "te" ? "selected" : ""}>తెలుగు</option><option value="hi-IN" ${appState.lang === "hi" ? "selected" : ""}>हिन्दी</option></select><button class="btn btn-outline" id="cmd-mic" type="button" aria-pressed="false">Mic</button>` : `<span class="fin-note">This browser has no built-in speech input. Use Wispr Flow or your keyboard's mic key.</span>`}
          <button class="btn btn-primary" id="cmd-go" type="button">Understand</button>
        </div>
        <div id="cmd-out" aria-live="polite"></div>
        <div id="cmd-sug"></div>
      </div>`);
    const ta = $("#cmd-text"); ta.value = prefill || ""; ta.focus();
    const st = { choices: {}, parsed: null };
    const out = $("#cmd-out");
    const run = async () => {
      const text = ta.value.trim(); if (!text) { out.innerHTML = `<div class="fin-err">Type or say something first.</div>`; return; }
      out.innerHTML = `<div class="fin-note">Understanding…</div>`;
      let r;
      try { r = await BM.api("POST", "/api/commands/parse", { text, choices: st.choices }); }
      catch (e) { offlineFallback(text); return; }
      if (!r.ok) { out.innerHTML = `<div class="fin-err">${esc(r.json.error || "Could not understand that.")}</div>`; return; }
      st.parsed = r.json; show(r.json);
    };
    const offlineFallback = (text) => {
      out.innerHTML = `<div class="fin-warn">No connection, so I cannot preview this command. You can save it on this device. It will be checked again by the server when you are online, and nothing is saved twice.</div><div class="fin-row" style="margin-top:6px;"><button class="btn btn-primary btn-sm" id="cmd-queue">Save command for later</button></div>`;
      $("#cmd-queue").onclick = async () => { const r = await BM.api("POST", "/api/commands/execute", { text, choices: st.choices }).catch(() => null); out.innerHTML = r && r.queued ? `<div class="fin-ok">Saved on this device. It will run when you are online.</div>` : `<div class="fin-err">Could not save it.</div>`; };
    };
    const show = (p) => {
      let h = "";
      if (p.preview && p.preview.summary) h += `<div class="cmd-preview"><div class="fin-h"><strong>${esc(p.label)}</strong>${p.module ? `<span class="tag">${esc(p.module)}</span>` : ""}</div><div style="font-size:14px;font-weight:700;">${esc(p.preview.summary)}</div>${p.preview.lines ? `<dl>${p.preview.lines.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : ""}`;
      else h += `<div class="cmd-preview">`;
      (p.validation.warnings || []).forEach((w) => (h += `<div class="fin-warn">${esc(w)}</div>`));
      (p.validation.errors || []).forEach((w) => (h += `<div class="fin-err">${esc(w)}</div>`));
      (p.needsInput || []).forEach((n, i) => (h += needsHtml(n, i)));
      if (p.result) h += resultHtml(p);
      if (p.canExecute && !p.readOnly && p.updates && p.updates.length) h += `<div class="fin-note">On confirm this updates: ${p.updates.map(esc).join(", ")}.</div>`;
      if (p.canExecute) h += `<div class="fin-row"><button class="btn btn-green" id="cmd-confirm">${p.readOnly ? (p.result && p.result.navigate ? "Open" : "Done") : "Confirm and save"}</button><button class="btn btn-outline" id="cmd-cancel">Cancel</button></div>`;
      else if ((p.denied || !p.ok) && !(p.validation.errors || []).some((e) => /Nothing was changed/.test(e))) h += `<div class="fin-note">Nothing was changed.</div>`;
      h += `</div>`; out.innerHTML = h;
      bindNeeds(p); const cf = $("#cmd-confirm"); if (cf) cf.onclick = () => confirm_(p); const cn = $("#cmd-cancel"); if (cn) cn.onclick = () => { out.innerHTML = ""; st.choices = {}; };
      if (!p.ok && p.suggestions) $("#cmd-sug").innerHTML = sug(p.suggestions);
    };
    const needsHtml = (n, i) => {
      const id = "need-" + i;
      if (n.type === "pickOne") return `<div><label for="${id}" style="font-size:12px;font-weight:700;">${esc(n.label)}</label><select id="${id}" class="select" data-k="${n.key}"><option value="">Choose…</option>${n.options.map((o) => `<option value="${esc(o.value)}" ${(st.choices[n.key] || n.default) === o.value ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></div>`;
      if (n.type === "pickMembers") { const cur = st.choices[n.key] || []; return `<fieldset style="border:none;padding:0;margin:0;"><legend style="font-size:12px;font-weight:700;">${esc(n.label)}${n.count ? ` (${cur.length} of ${n.count} ticked)` : ""}</legend><div class="checks" data-k="${n.key}">${n.options.map((o, j) => `<label><input type="checkbox" value="${esc(o.value)}" ${cur.includes(o.value) ? "checked" : ""} /> ${esc(o.label)}</label>`).join("")}</div></fieldset>`; }
      if (n.type === "confirm") return `<label style="display:flex;gap:8px;align-items:center;font-size:13px;font-weight:600;"><input type="checkbox" data-k="${n.key}" data-confirm="1" style="width:20px;height:20px;" ${st.choices[n.key] ? "checked" : ""} /> ${esc(n.label)}</label>`;
      return `<div><label for="${id}" style="font-size:12px;font-weight:700;">${esc(n.label)}</label><input id="${id}" class="input" data-k="${n.key}" type="${n.type === "number" ? "number" : "text"}" value="${esc(st.choices[n.key] || "")}" /></div>`;
    };
    const bindNeeds = (p) => {
      let t0; const re = () => { clearTimeout(t0); t0 = setTimeout(run, 250); };
      out.querySelectorAll("select[data-k]").forEach((s) => (s.onchange = () => { st.choices[s.dataset.k] = s.value; re(); }));
      out.querySelectorAll("input[data-k]:not([data-confirm])").forEach((s) => (s.onchange = () => { st.choices[s.dataset.k] = s.value; re(); }));
      out.querySelectorAll("input[data-confirm]").forEach((s) => (s.onchange = () => { st.choices[s.dataset.k] = s.checked; re(); }));
      out.querySelectorAll(".checks[data-k]").forEach((box) => box.querySelectorAll("input").forEach((c) => (c.onchange = () => { st.choices[box.dataset.k] = [...box.querySelectorAll("input:checked")].map((x) => x.value); re(); })));
    };
    const resultHtml = (p) => {
      const r = p.result;
      if (r.tasks) return `<div class="fin-wrap" style="padding:0;gap:6px;">${FIN.taskList(r.tasks.slice(0, 8))}</div>`;
      if (r.people) return r.people.length ? r.people.map((x) => `<div class="fin-item" style="cursor:default;"><div><strong>${esc(x.name)}</strong><small>${esc(x.detail)}</small></div></div>`).join("") : `<div class="fin-note">No one found with that name.</div>`;
      if (r.rows) return `<div class="fin-note">${esc(r.title)}</div>${r.rows.length ? `<div class="fin-table-wrap"><table class="fin-table"><thead><tr><th>Name</th><th>Age</th><th>Group</th></tr></thead><tbody>${r.rows.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.age)}</td><td>${esc(x.category)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="fin-ok">None. Everyone in that age range has a recent measurement.</div>`}`;
      return "";
    };
    const confirm_ = async (p) => {
      const btn = $("#cmd-confirm"); btn.disabled = true;
      let r;
      try { r = await BM.api("POST", "/api/commands/execute", { text: ta.value.trim(), choices: st.choices }); }
      catch (e) { out.innerHTML = `<div class="fin-err">Connection lost before saving. Use "Save command for later".</div>`; offlineFallback(ta.value.trim()); return; }
      if (r.queued) { out.innerHTML = `<div class="fin-ok">Saved on this device. It will be sent when you are online.</div>`; return; }
      if (!r.ok) { out.innerHTML = `<div class="fin-err">${esc(r.json.error || "Not saved.")}</div>`; show(r.json.parsed || p); return; }
      const j = r.json;
      if (j.readOnly && j.result && j.result.navigate) { closeModal(); appState.tab = j.result.navigate.tab; appState.selectedChildId = null; if (j.result.navigate.report) FIN.pending = { report: true }; render(); return; }
      if (j.readOnly) { closeModal(); return; }
      out.innerHTML = `<div class="fin-ok"><strong>Saved.</strong> ${esc(j.summary || "")}<br/>Updated: ${(j.updated || []).map(esc).join(", ")}.</div>${(j.warnings || []).map((w) => `<div class="fin-warn">${esc(w)}</div>`).join("")}${(j.stockWarnings || []).map((w) => `<div class="fin-warn">${esc(w)}</div>`).join("")}<div class="fin-row"><button class="btn btn-primary btn-sm" id="cmd-new">New command</button><button class="btn btn-outline btn-sm" onclick="closeModal()">Close</button></div>`;
      $("#cmd-new").onclick = () => { ta.value = ""; st.choices = {}; out.innerHTML = ""; ta.focus(); };
      FIN.refresh();
    };
    const sug = (list) => `<div class="fin-note">Try saying:</div><div class="cmd-sug">${list.map((s) => `<button type="button" data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div>`;
    BM.api("GET", "/api/commands/suggestions").then((r) => { if (r.ok && !out.innerHTML) { $("#cmd-sug").innerHTML = sug(r.json.suggestions); } }).catch(() => {});
    $("#cmd-sug").onclick = (e) => { const b = e.target.closest("[data-s]"); if (b) { ta.value = b.dataset.s; st.choices = {}; run(); } };
    $("#cmd-go").onclick = () => { st.choices = {}; run(); };
    ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); st.choices = {}; run(); } };
    if (SR) {
      let rec = null;
      $("#cmd-mic").onclick = () => {
        const b = $("#cmd-mic");
        if (rec) { rec.stop(); return; }
        rec = new SR(); rec.lang = $("#cmd-lang").value; rec.interimResults = true; rec.continuous = false;
        b.textContent = "Stop"; b.setAttribute("aria-pressed", "true");
        rec.onresult = (ev) => { ta.value = [...ev.results].map((x) => x[0].transcript).join(" "); };
        rec.onerror = () => { out.innerHTML = `<div class="fin-warn">The microphone could not be used. You can type, or use Wispr Flow.</div>`; };
        rec.onend = () => { rec = null; b.textContent = "Mic"; b.setAttribute("aria-pressed", "false"); if (ta.value.trim()) { st.choices = {}; run(); } };
        try { rec.start(); } catch (e) { rec = null; }
      };
    }
    if (prefill) run();
  };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !document.getElementById("login-gate")) { const m = document.getElementById("modal-root"); if (m && !m.classList.contains("hidden")) { closeModal(); return; } } if (e.altKey && (e.key === "v" || e.key === "V") && BM.user) { e.preventDefault(); FIN.openCommand(); } });

  // lightweight language switching keeps working: re-render rebuilds nav labels
  document.querySelectorAll(".lang-btn").forEach((b) => b.addEventListener("click", () => setTimeout(() => { if (BM.user) render(); }, 0)));
})();
