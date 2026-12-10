/**
 * Finale layer on top of the original app.js. It does not replace it:
 *  - the original Today / Observe / Children / Insights tabs still render exactly as before for the Anganwadi Worker;
 *  - this file adds role-based navigation, the command bar, the task list, sync status, account panel;
 *  - screens for Mothers, Registers, Pre-school and photo observation live in finale-screens.js.
 * Screens are built in English source text; i18n.js shows them in the chosen language (public/locales).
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
  FIN.shortName = (u) => String(u.name || "").replace(/\s*\(both roles\)$/, "");
  FIN.hasBothRoles = () => !!BM.user && Array.isArray(BM.user.roles) && BM.user.roles.length > 1;
  const origLabel = { today: "navToday", observe: "navObserve", children: "navChildren", insights: "navInsights" };
  function labelFor(id) { return origLabel[id] ? t(origLabel[id]) : NAVL[id].en; }
  function buildNav() {
    const tabs = FIN.isTeacher() ? TEACHER_TABS : FIN.hasBothRoles() ? BOTH_TABS : WORKER_TABS;
    const nav = $(".bottom-nav");
    const key = tabs.join();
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
    appState.workerName = FIN.shortName(BM.user);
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
  };

  function decorateWorker(root) {
    if (appState.tab === "today") {
      const box = document.createElement("div"); box.id = "fin-tasks"; box.className = "fin-wrap"; box.style.paddingBottom = "0";
      root.prepend(box); FIN.loadTasks(box);
    }
    if (appState.tab === "children" && !appState.selectedChildId) decorateChildren(root);
    if (appState.tab === "observe") {
      const card = document.createElement("div"); card.className = "card card-gold";
      card.innerHTML = `<strong style="font-size:15px;">Photo observation</strong><p class="fin-note" style="margin:2px 0 10px;">Never names a condition.</p><button class="btn btn-primary" id="fin-open-visual">Start photo observation</button>`;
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
      card.dataset.cat = c.ageCategory; if (c.specialNeedsType) card.dataset.sp = "1";
    });
    const label = root.querySelector(".section-label");
    if (label && !$("#fin-agefilter")) {
      const bar = document.createElement("div"); bar.id = "fin-agefilter"; bar.className = "fin-chips"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Filter by age group");
      const opts = [["", "All"], ["CHILD_0_6M", "0-6 months"], ["CHILD_6M_3Y", "6 months-3 years"], ["CHILD_3_6Y", "3-6 years"], ["SPECIAL", "Special care"]];
      const count = (v) => !v ? appState.children.length : v === "SPECIAL" ? appState.children.filter((c) => c.specialNeedsType).length : appState.children.filter((c) => c.ageCategory === v).length;
      bar.innerHTML = opts.map(([v, l]) => `<button class="fin-chip ${(FIN.ageFilter || "") === v ? "active" : ""}" data-v="${v}">${l} (${count(v)})</button>`).join("");
      label.before(bar);
      const apply = () => root.querySelectorAll(".child-card[data-cat]").forEach((c) => (c.style.display = !FIN.ageFilter || c.dataset.cat === FIN.ageFilter || (FIN.ageFilter === "SPECIAL" && c.dataset.sp) ? "" : "none"));
      bar.querySelectorAll("button").forEach((b) => (b.onclick = () => { FIN.ageFilter = b.dataset.v; bar.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b)); apply(); }));
      apply();
    }
  }

  // ---------- tasks ----------
  FIN.loadTasks = async function (box) {
    const r = await BM.api("GET", "/api/tasks");
    if (!r.ok || !document.contains(box)) return;
    const tasks = r.json.tasks || [];
    box.innerHTML = `<div class="card" style="padding:12px;"><div class="fin-h"><strong style="font-size:14px;">Today's tasks</strong><span class="fin-note">${tasks.length ? tasks.length + " to do" : "All caught up"}${r.fromCache ? " (saved copy)" : ""}</span></div><div style="height:8px"></div><div class="fin-wrap" style="padding:0;gap:6px;">${FIN.taskList(tasks.slice(0, 6))}${tasks.length > 6 ? `<button class="btn btn-outline btn-sm" id="fin-more-tasks">Show all ${tasks.length}</button>` : ""}</div></div>`;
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
      const f = document.createElement("button"); f.id = "cmd-fab"; f.className = "cmd-fab"; f.type = "button"; f.setAttribute("aria-label", "Speak to Balamitra");
      // Balamitra's own voice mark: a voice wave of five rounded bars. Original artwork, not Wispr Flow's logo.
      f.innerHTML = `<svg class="fab-icon" width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><g fill="currentColor"><rect x="3.5" y="12" width="3.4" height="8" rx="1.7"/><rect x="9.3" y="7" width="3.4" height="18" rx="1.7"/><rect x="15.1" y="3" width="3.4" height="26" rx="1.7"/><rect x="20.9" y="8.5" width="3.4" height="15" rx="1.7"/><rect x="26.7" y="12.5" width="3.4" height="7" rx="1.7"/></g></svg>`;
      f.setAttribute("aria-pressed", "false");
      f.onclick = () => {
        if (FIN.listener.isOn()) { FIN.listener.stop(); return; }               // tap while listening: stop
        const lb = document.getElementById("cmd-listen");
        if (lb && !lb.hidden) { lb.click(); return; }                          // sheet open: listen again
        FIN.openCommand(null, { voice: true });                                 // otherwise open and listen
      }; document.body.appendChild(f);
    }
    const dm = $("#btn-data-monitor span"); if (dm) dm.textContent = "Status";
    const dmb = $("#btn-data-monitor"); if (dmb) dmb.title = "Connection and saved records";
    paintChip();
  }
  function paintChip() {
    const c = $("#sync-chip"); if (!c) return;
    // The Android app keeps every record in its own database on the phone; there is no server to sync with.
    if (BM.isAndroidApp) { c.textContent = "Saved on this phone"; c.className = ""; c.title = "Where records are kept. Tap for details."; return; }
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
  document.addEventListener("bm-login", (e) => { appState.workerName = FIN.shortName(e.detail); if (appState.children.length) render(); });

  // ---------- sync / status panel (replaces the old static "0 KB" monitor) ----------
  FIN.openSync = async function () {
    if (BM.isAndroidApp) {
      const v = window.BalamitraAndroid && BalamitraAndroid.version ? BalamitraAndroid.version() : "";
      openModal(`<div class="row-between"><strong style="font-size:14px;">Where your records are kept</strong>${FIN.closeBtn}</div>
        <div class="fin-ok">Every record is saved in a database on this phone.</div>
        <div class="fin-note">Balamitra works without internet. Records stay after the app is closed, the phone restarts or the network drops. Nothing is sent to a server. Uninstalling the app or clearing its storage deletes the records, so export the registers (CSV) regularly.</div>
        <div class="fin-note">Speaking to the mic uses this phone's speech recognition, which may need internet unless the phone has the offline language pack. Wispr Flow always needs internet.</div>
        <div class="fin-note" data-noi18n>Balamitra ${esc(v)}</div>
        <button class="btn btn-dark" onclick="closeModal()">Close</button>`);
      return;
    }
    let h = {}; try { h = await (await fetch("/api/health")).json(); } catch (e) {}
    openModal(`<div class="row-between"><strong style="font-size:14px;">Connection and saved records</strong>${FIN.closeBtn}</div>
      <div id="sync-panel" class="fin-form"></div>
      <div class="fin-note">Server data is kept ${h.persistence === "file" ? "in a file on the server and survives a restart" : "in memory on the server. It is sample data and resets when the server restarts unless DATA_FILE is set"}. Records saved while offline stay on this device until they are sent. Opening the app offline works after one online visit. In a browser this is the web version; the Android app (Balamitra.apk) keeps everything on the phone.</div>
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
  // ---------- voice: what is available on this phone ----------
  // Wispr Flow is a separate app. On Android it dictates through its own Flow Bubble into whichever text box has
  // focus; it offers no SDK or intent for another app to start a dictation. So Balamitra never records audio itself
  // and never says Wispr is listening: it focuses its command box, shows the keyboard (the Flow Bubble appears with
  // it) and reads the words that arrive in the box.
  const LANG_NAME = { en: "English", te: "తెలుగు (Telugu)", hi: "हिन्दी (Hindi)", mr: "मराठी (Marathi)", kn: "ಕನ್ನಡ (Kannada)" };
  FIN.voiceEnv = function () {
    const A = window.BalamitraAndroid;
    let w = null; try { w = A && A.wisprStatus ? JSON.parse(A.wisprStatus()) : null; } catch (e) {}
    const online = A && A.online ? A.online() : navigator.onLine;
    return { app: !!A, wispr: w, online };
  };
  // ---------- one-tap listening ----------
  // The mic button listens with the phone's own speech recognition: Android's SpeechRecognizer in the app
  // (VoiceInput.java), the browser's Web Speech API elsewhere. This is not Wispr Flow and is never labelled as such.
  // Wispr Flow stays available through the keyboard ("Type or use Wispr Flow").
  const SPEECH_LANG = { en: "en-IN", te: "te-IN", hi: "hi-IN", mr: "mr-IN", kn: "kn-IN" };
  FIN.listener = (function () {
    const A = window.BalamitraAndroid;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let handler = null, rec = null, on = false;
    const emit = (e) => { if (e.type === "ready") { on = true; FIN.setListening(true); } if (e.type === "end" || e.type === "error") { on = false; FIN.setListening(false); } if (handler) handler(e); };
    window.BMVoice = { onEvent: emit };
    const kind = A && A.speechAvailable && A.speechAvailable() ? "android" : !A && SR ? "browser" : null;
    function start(lang) {
      if (!kind) return false;
      if (kind === "android") { A.startListening(lang); return true; }
      try {
        rec = new SR(); rec.lang = lang; rec.interimResults = true; rec.continuous = false;
        rec.onstart = () => emit({ type: "ready" });
        rec.onspeechstart = () => emit({ type: "speaking" });
        rec.onresult = (ev) => { const r = ev.results[ev.results.length - 1]; const text = [...ev.results].map((x) => x[0].transcript).join(" "); emit({ type: r.isFinal ? "final" : "partial", text }); };
        rec.onerror = (ev) => emit({ type: "error", message: ev.error === "no-speech" ? "nothing-heard" : ev.error === "network" ? "network" : ev.error === "not-allowed" ? "permission" : "other" });
        rec.onend = () => { rec = null; if (on) emit({ type: "end" }); };
        rec.start(); return true;
      } catch (e) { rec = null; return false; }
    }
    function stop() {
      if (kind === "android") A.stopListening(); else if (rec) { try { rec.abort(); } catch (e) {} rec = null; }
      if (on) emit({ type: "end" });
    }
    return { kind, start, stop, isOn: () => on, onEvent: (h) => (handler = h) };
  })();

  function voiceStatusHtml() {
    const v = FIN.voiceEnv(), lang = appState.lang || "en";
    const parts = [];
    if (FIN.listener.kind) parts.push(`<div class="voice-howto"><strong>${esc(L("Tap the mic and speak. Balamitra listens only while the mic is gold."))}</strong> <span>${esc(L("Listening uses this phone's speech recognition, not Wispr Flow."))}</span></div>`);
    if (!v.online) parts.push(`<div class="fin-warn"><strong>${esc(L("No internet."))}</strong> ${esc(L("Speech recognition may not work without internet unless this phone has the offline language pack. Wispr Flow needs internet. You can always type. Balamitra itself works without internet and saves everything on this phone."))}</div>`);
    if (v.app && v.wispr && !v.wispr.installed) parts.push(`<div class="fin-note">${esc(L("Wispr Flow is not installed on this phone."))} <button type="button" class="btn btn-outline btn-sm" id="get-wispr">${esc(L("Get Wispr Flow"))}</button> ${esc(L("Until then, type or use your keyboard's microphone."))}</div>`);
    else if (v.app && v.wispr && !v.wispr.androidOk) parts.push(`<div class="fin-note">${esc(L("Wispr Flow needs Android 13 or later. On this phone, type or use your keyboard's microphone."))}</div>`);
    else if (v.app && v.wispr && v.online) parts.push(`<div class="fin-note">${esc(L("For long notes, tap “Type or use Wispr Flow”, then tap the Wispr Flow bubble beside the keyboard and speak."))}</div>`);
    else if (!v.app) parts.push(`<div class="fin-note">${esc(L("Speak with Wispr Flow (Flow Bar on a computer, Flow Bubble on Android) into the box below, or type."))}</div>`);
    if (!v.app || (v.wispr && v.wispr.installed)) {
      const needsPick = ["te", "kn", "mr"].includes(lang);
      parts.push(`<details class="voice-lang"><summary>${esc(L("Wispr Flow language"))}: ${esc(LANG_NAME[lang] || "English")}</summary><p>${esc(L("Wispr Flow chooses its language from its own settings, not from Balamitra. In Wispr Flow open Settings, then Languages, select this language and tap Save."))}</p>${needsPick ? `<p>${esc(L("Wispr Flow does not recognise this language from speech by itself. Select it explicitly, and keep only one such language selected. If it is not in Wispr's list, Wispr Flow cannot dictate it: type instead."))}</p>` : ""}${lang === "hi" ? `<p>${esc(L("For mixed Hindi and English speech, select Hinglish in Wispr Flow."))}</p>` : ""}${v.app && v.wispr && v.wispr.installed ? `<button type="button" class="btn btn-outline btn-sm" id="open-wispr">${esc(L("Open Wispr Flow settings"))}</button>` : ""}</details>`);
    }
    return parts.join("");
  }

  // Spoken confirmation and correction, in the five interface languages.
  FIN.voice = (function () {
    const clean = (t) => String(t || "").trim().toLowerCase().replace(/[.!?।,\s]+$/u, "").replace(/^[\s,]+/, "");
    const YES = /^(yes|yeah|yep|yes please|ok|okay|confirm|save|save it|correct|right|go ahead|haan|haa|ha|हाँ|हां|हा|जी हाँ|ठीक है|सही है|सेव करो|सेव करें|पुष्टि करें|అవును|సరే|ఓకే|సేవ్ చేయి|సేవ్ చేయండి|కరెక్ట్|होय|हो|बरोबर|ठीक आहे|सेव्ह करा|ಹೌದು|ಸರಿ|ಓಕೆ|ಉಳಿಸಿ|ಸೇವ್ ಮಾಡಿ)$/u;
    const NO = /^(no|nope|cancel|stop|don't|do not|नहीं|ना|रद्द करो|रद्द करें|रद्द|వద్దు|రద్దు|రద్దు చేయి|కాదు|नाही|नको|रद्द करा|ಬೇಡ|ಇಲ್ಲ|ರದ್ದು|ರದ್ದು ಮಾಡಿ)$/u;
    const CUE = /^(no|not|actually|sorry|change it to|change to|make it|correction|it is|it's|नहीं|असल में|बदलो|కాదు|మార్చు|नाही|बदला|ಅಲ್ಲ|ಬದಲಿಸಿ)[,\s]+/iu;
    const NUM = /(\d+(?:\.\d+)?)\s*(kg|kilo|kilos|kilograms?|किलो|కిలో|కిలోలు|ಕಿಲೋ|cm|centimet(?:er|re)s?|सेमी|సెం\.?మీ|ಸೆಂ\.?ಮೀ)?/giu;
    const unitOf = (u) => !u ? "" : /^(kg|kilo|किलो|కిలో|ಕಿಲೋ)/iu.test(u) ? "kg" : "cm";
    /** "no, 8.6 kg" after "Ananya weight 8.4 kg" -> "Ananya weight 8.6 kg". Longer sentences replace the command. */
    function correct(prev, said) {
      const s = String(said).trim();
      const cue = CUE.test(s);
      const body = s.replace(CUE, "").trim();
      const nums = [...body.matchAll(NUM)];
      const prevNums = [...String(prev).matchAll(NUM)];
      if (nums.length === 1 && prevNums.length && (cue || body.split(/\s+/).length <= 3)) {
        const [, val, unit] = nums[0];
        const want = unitOf(unit);
        const target = prevNums.find((m) => want && unitOf(m[2]) === want) || prevNums[prevNums.length - 1];
        const end = target.index + (target[2] ? target[0].length : target[1].length);
        return prev.slice(0, target.index) + val + prev.slice(target.index + target[1].length, end) + prev.slice(end);
      }
      if (cue && body.split(/\s+/).length <= 3) return `${prev} ${body}`;
      return s;
    }
    return { isYes: (t) => YES.test(clean(t)), isNo: (t) => NO.test(clean(t)), correct };
  })();

  // The mic button changes colour only while Balamitra is waiting for voice input (the voice sheet is open).
  FIN.setListening = function (on) {
    const f = document.getElementById("cmd-fab"); if (!f) return;
    f.classList.toggle("listening", !!on); f.setAttribute("aria-pressed", on ? "true" : "false");
    f.setAttribute("aria-label", on ? "Listening. Tap to stop." : "Speak to Balamitra");
  };
  (function watchSheet() {
    const m = document.getElementById("modal-root");
    if (!m) { document.addEventListener("DOMContentLoaded", watchSheet); return; }
    new MutationObserver(() => { if (m.classList.contains("hidden") || !document.getElementById("cmd-text")) { if (FIN.listener && FIN.listener.isOn()) FIN.listener.stop(); FIN.setListening(false); } }).observe(m, { attributes: true, attributeFilter: ["class"], childList: true });
  })();

  FIN.openCommand = async function (prefill, opts) {
    opts = opts || {};
    openModal(`<div class="row-between"><strong style="font-size:15px;">Speak to Balamitra</strong>${FIN.closeBtn}</div>
      <ol class="voice-steps" aria-label="Steps">
        <li data-step="dictate">Speak or type</li><li data-step="understand">Balamitra understands</li><li data-step="confirm">You confirm</li><li data-step="save">Saved</li>
      </ol>
      <div id="voice-status" class="voice-status">${voiceStatusHtml()}</div>
      <div class="fin-form">
        <label for="cmd-text">Your words</label>
        <textarea id="cmd-text" name="command" class="cmd-text" aria-label="Your words" rows="3" autocomplete="off" autocapitalize="sentences" spellcheck="false" placeholder="For example: Record Ananya's weight as 8.4 kg"></textarea>
        <div id="voice-state" class="voice-state" role="status" aria-live="polite">Waiting for your words…</div>
        <div class="fin-row">
          <button class="btn btn-outline" id="cmd-listen" type="button" ${FIN.listener.kind ? "" : "hidden"}>Listen again</button>
          <button class="btn btn-outline" id="cmd-kb" type="button">Type or use Wispr Flow</button>
          <button class="btn btn-primary" id="cmd-go" type="button">Understand</button>
        </div>
        <div id="cmd-current" class="voice-current" hidden></div>
        <div id="cmd-out" aria-live="polite"></div>
        <div id="cmd-sug"></div>
      </div>`);
    const ta = $("#cmd-text");
    const st = { choices: {}, parsed: null, text: "", pending: null };
    const out = $("#cmd-out");
    const stateEl = $("#voice-state");
    const setStage = (k) => document.querySelectorAll(".voice-steps li").forEach((li) => { const order = ["dictate", "understand", "confirm", "save"]; li.classList.toggle("active", li.dataset.step === k); li.classList.toggle("done", order.indexOf(li.dataset.step) < order.indexOf(k)); });
    const say = (t) => { stateEl.textContent = L(t); };
    // Voice session: started by the mic tap; it keeps listening for "yes" / "no" / a correction after a preview and
    // stops after a save, a cancel, or when the sheet closes. Without speech recognition, words come from the keyboard.
    let voiceSession = !!opts.voice;
    const showKb = () => { ta.focus(); if (window.BalamitraAndroid && BalamitraAndroid.showKeyboard) BalamitraAndroid.showKeyboard(); };
    const listen = () => {
      ta.value = ""; lastLen = 0;
      if (voiceSession && FIN.listener.kind && FIN.listener.start(SPEECH_LANG[appState.lang] || "en-IN")) { say("Starting to listen…"); return; }
      showKb();
    };
    const listenAgain = () => { if (voiceSession) listen(); else { ta.value = ""; lastLen = 0; showKb(); } };
    FIN.listener.onEvent((e) => {
      if (!document.getElementById("cmd-text")) return;
      if (e.type === "ready") say("Listening… speak now.");
      else if (e.type === "speaking") say("Hearing you…");
      else if (e.type === "partial") { ta.value = e.text; lastLen = ta.value.length; }
      else if (e.type === "final") { ta.value = e.text || ""; lastLen = ta.value.length; if (ta.value.trim()) handleWords(); else say("Nothing was heard. Tap the mic to try again."); }
      else if (e.type === "error") {
        const msg = { "nothing-heard": "Nothing was heard. Tap the mic to try again.", network: "Speech recognition needs internet on this phone. Type instead, or download the offline language in the phone's speech settings.", permission: "Microphone permission was not given. Allow it in the phone's settings, or type.", language: "This phone's speech recognition does not support this language yet. Type instead, or switch the language.", busy: "The microphone is busy. Try again." }[e.message] || "Speech recognition did not work. Type instead.";
        say(msg);
      }
    });
    $("#cmd-listen").onclick = () => { voiceSession = true; st.choices = st.pending ? st.choices : {}; listen(); };
    $("#cmd-kb").onclick = () => { voiceSession = false; FIN.listener.stop(); say("Type, or tap the Wispr Flow bubble beside the keyboard and speak."); showKb(); };
    const showCurrent = () => {
      const c = $("#cmd-current"); if (!st.text) { c.hidden = true; return; }
      c.hidden = false; c.innerHTML = `<span>${esc(L("Command"))}:</span> <strong data-noi18n>${esc(st.text)}</strong> <button type="button" class="btn btn-outline btn-sm" id="cmd-edit">${esc(L("Edit"))}</button>`;
      $("#cmd-edit").onclick = () => { ta.value = st.text; st.pending = null; ta.focus(); };
    };
    const gw = $("#get-wispr"); if (gw) gw.onclick = () => BalamitraAndroid.openWisprStore();
    const ow = $("#open-wispr"); if (ow) ow.onclick = () => BalamitraAndroid.openWispr();
    const run = async (given) => {
      const text = (given != null ? given : st.text || ta.value).trim(); if (!text) { out.innerHTML = `<div class="fin-err">Type or say something first.</div>`; return; }
      st.text = text; showCurrent(); setStage("understand"); say("Understanding…");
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
      afterShow(p);
    };
    // After a preview: wait for a spoken "yes", "no" or a correction. The box is emptied first because Wispr Flow
    // only inserts into an empty text box.
    const afterShow = (p) => {
      if (p.canExecute) {
        st.pending = p; setStage("confirm");
        say(p.readOnly ? "Say “yes” to open it, or say something else." : "Check the details. Say “yes” to save, “no” to cancel, or say a correction such as “8.6 kg”.");
      } else { st.pending = null; setStage("understand"); say("Not ready yet. Say it again with the missing detail, or choose it above."); }
      listenAgain();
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
      const btn = $("#cmd-confirm"); if (btn) btn.disabled = true;
      let r;
      st.pending = null;
      try { r = await BM.api("POST", "/api/commands/execute", { text: st.text, choices: st.choices }); }
      catch (e) { out.innerHTML = `<div class="fin-err">Connection lost before saving. Use "Save command for later".</div>`; offlineFallback(st.text); return; }
      if (r.queued) { out.innerHTML = `<div class="fin-ok">Saved on this device. It will be sent when you are online.</div>`; return; }
      if (!r.ok) { out.innerHTML = `<div class="fin-err">${esc(r.json.error || "Not saved.")}</div>`; show(r.json.parsed || p); return; }
      const j = r.json;
      if (j.readOnly && j.result && j.result.navigate) { closeModal(); appState.tab = j.result.navigate.tab; appState.selectedChildId = null; if (j.result.navigate.report) FIN.pending = { report: true }; render(); return; }
      if (j.readOnly) { closeModal(); return; }
      out.innerHTML = `<div class="fin-ok"><strong>Saved.</strong> ${esc(j.summary || "")}<br/>Updated: ${(j.updated || []).map(esc).join(", ")}.</div>${(j.warnings || []).map((w) => `<div class="fin-warn">${esc(w)}</div>`).join("")}${(j.stockWarnings || []).map((w) => `<div class="fin-warn">${esc(w)}</div>`).join("")}<div class="fin-row"><button class="btn btn-primary btn-sm" id="cmd-new">New command</button><button class="btn btn-outline btn-sm" onclick="closeModal()">Close</button></div>`;
      setStage("save"); say("Saved. Tap the mic for the next command, or close.");
      st.text = ""; st.choices = {}; showCurrent(); voiceSession = false; FIN.listener.stop();
      $("#cmd-new").onclick = () => { st.text = ""; st.choices = {}; out.innerHTML = ""; setStage("dictate"); say("Waiting for your words…"); listenAgain(); };
      FIN.refresh();
    };
    const sug = (list) => `<div class="fin-note">Try saying:</div><div class="cmd-sug">${list.map((s) => `<button type="button" data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div>`;
    BM.api("GET", "/api/commands/suggestions?lang=" + encodeURIComponent((window.BMI18N && BMI18N.lang()) || "en")).then((r) => { if (r.ok && !out.innerHTML) { $("#cmd-sug").innerHTML = sug(r.json.suggestions); } }).catch(() => {});
    $("#cmd-sug").onclick = (e) => { const b = e.target.closest("[data-s]"); if (b) { st.choices = {}; st.pending = null; run(b.dataset.s); } };
    // One handler for every way words arrive (Wispr Flow, keyboard mic, typing): yes / no / correction / new command.
    const handleWords = () => {
      clearTimeout(settle); bigInsert = false;
      const words = ta.value.trim(); if (!words) return;
      if (st.pending) {
        if (FIN.voice.isYes(words)) { ta.value = ""; lastLen = 0; confirm_(st.pending); return; }
        if (FIN.voice.isNo(words)) { st.pending = null; st.text = ""; st.choices = {}; out.innerHTML = `<div class="fin-note">Cancelled. Nothing was changed.</div>`; showCurrent(); setStage("dictate"); say("Waiting for your words…"); voiceSession = false; FIN.listener.stop(); return; }
        const fixed = FIN.voice.correct(st.text, words);
        st.choices = {}; run(fixed); return;
      }
      st.choices = {}; run(words);
    };
    $("#cmd-go").onclick = handleWords;
    ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleWords(); } };
    // Dictated text arrives in one go; typed text arrives a letter at a time. Dictation is read automatically after a
    // short pause; typing waits for Enter or the Understand button.
    let lastLen = 0, bigInsert = false, settle = null;
    ta.addEventListener("input", () => {
      const len = ta.value.length;
      if (len - lastLen >= 6 || (st.pending && (FIN.voice.isYes(ta.value) || FIN.voice.isNo(ta.value)))) bigInsert = true;
      lastLen = len;
      if (!ta.value.trim()) return;
      if (!st.pending) setStage("dictate");
      say(bigInsert ? "Words received. Reading them in a moment…" : "Typing… press Enter or Understand when done.");
      clearTimeout(settle);
      if (bigInsert) settle = setTimeout(handleWords, 1300);
    });
    setStage("dictate");
    if (prefill) { voiceSession = false; run(prefill); } else if (opts.voice) listen(); else showKb();
  };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !document.getElementById("login-gate")) { const m = document.getElementById("modal-root"); if (m && !m.classList.contains("hidden")) { closeModal(); return; } } if (e.altKey && (e.key === "v" || e.key === "V") && BM.user) { e.preventDefault(); FIN.openCommand(); } });

})();
