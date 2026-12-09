/** Screens added for the finale: Mothers, Registers, Pre-school, photo observation. All data comes from the server APIs. */
(function () {
  const { esc, $, can, field } = FIN;
  const api = (m, p, b) => BM.api(m, p, b);
  const TAG = { PREGNANT: ["Pregnant", "preg"], LACTATING: ["Lactating", "lact"], COMPLETED: ["Completed", ""] };
  const ageTag = { CHILD_0_6M: ["0-6 months", "c0"], CHILD_6M_3Y: ["6 months-3 years", "c1"], CHILD_3_6Y: ["3-6 years", "c2"] };
  const errBox = (m) => `<div class="fin-err" role="alert">${esc(m)}</div>`;
  const wrap = (html) => `<div class="fin-wrap">${html}</div>`;
  const offlineNote = (r) => (r.fromCache ? `<div class="fin-warn">Showing the saved copy from your last online visit.</div>` : "");

  FIN.renderOwn = function (root, tab, teacher) {
    const target = FIN.pending; FIN.pending = null;
    if (teacher) {
      if (tab === "today") return teacherToday(root);
      if (tab === "preschool") return preschool(root);
      if (tab === "children") return teacherChildren(root);
      if (tab === "registers") return registers(root, target);
    } else {
      if (tab === "mothers") return mothers(root, target);
      if (tab === "registers") return registers(root, target);
      if (tab === "preschool") return preschool(root);
    }
  };

  // ================= MOTHERS =================
  let mFilter = "ALL", mQuery = "";
  async function mothers(root, target) {
    root.innerHTML = wrap(`<div class="fin-note">Loading…</div>`);
    const r = await api("GET", "/api/maternal");
    if (!r.ok) { root.innerHTML = wrap(errBox(r.json.error || "Could not load mothers.")); return; }
    const list = r.json.mothers;
    const prog = r.json.programme || {};
    const draw = () => {
      const rows = list.filter((m) => (mFilter === "ALL" || m.status === mFilter) && (!mQuery || m.name.toLowerCase().includes(mQuery.toLowerCase())));
      const cnt = (s) => list.filter((m) => m.status === s).length;
      root.innerHTML = wrap(`
        <div class="fin-h"><div><h2>Mothers</h2><p class="fin-sub">${esc(prog.label || "")}. Pregnancy and lactating support. Medical advice comes from the ANM or doctor.</p></div></div>
        <div class="fin-row"><button class="btn btn-primary" id="m-add">Register pregnant woman</button><button class="btn btn-green" id="m-dist">Record nutrition</button><button class="btn btn-outline" id="m-edu">Nutrition education</button></div>
        <div class="fin-chips" role="group" aria-label="Filter mothers">${[["ALL", `All (${list.length})`], ["PREGNANT", `Pregnant (${cnt("PREGNANT")})`], ["LACTATING", `Lactating (${cnt("LACTATING")})`], ["COMPLETED", `Completed (${cnt("COMPLETED")})`]].map(([v, l]) => `<button class="fin-chip ${mFilter === v ? "active" : ""}" data-f="${v}">${l}</button>`).join("")}</div>
        <div><label for="m-q" class="fin-note">Search by name</label><input id="m-q" name="search" class="input" value="${esc(mQuery)}" placeholder="Name" autocomplete="off" /></div>
        ${offlineNote(r)}
        ${rows.map((m) => `<button class="fin-item" data-id="${esc(m.id)}"><div><strong>${esc(m.name)} <span class="tag ${TAG[m.status][1]}">${TAG[m.status][0]}</span>${m.visitDue ? ' <span class="tag sens">visit due</span>' : ""}${(m.incomplete || []).length ? ' <span class="tag">incomplete</span>' : ""}</strong><small>${m.status === "PREGNANT" ? `Expected delivery ${esc(m.currentPregnancy.edd || "not set")}${m.eddInDays != null && m.currentPregnancy.edd ? ` (${m.eddInDays >= 0 ? "in " + m.eddInDays + " days" : Math.abs(m.eddInDays) + " days ago"})` : ""}` : m.status === "LACTATING" ? `Baby: ${esc(m.linkedChildren.map((c) => c.name + " " + c.ageLabel).join(", ") || "not linked")}` : "Support period over. History kept."} · last visit ${esc(m.lastHomeVisit || "none yet")}</small></div><span aria-hidden="true">›</span></button>`).join("") || `<div class="fin-note">No one matches.</div>`}`);
      root.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { mFilter = b.dataset.f; draw(); }));
      const q = $("#m-q", root); q.oninput = () => { mQuery = q.value; const pos = q.selectionStart; draw(); const n = $("#m-q", root); n.focus(); n.setSelectionRange(pos, pos); };
      root.querySelectorAll(".fin-item[data-id]").forEach((b) => (b.onclick = () => motherDetail(b.dataset.id)));
      $("#m-add", root).onclick = () => registerMotherForm();
      $("#m-dist", root).onclick = () => distributionForm();
      $("#m-edu", root).onclick = () => education();
    };
    draw();
    if (target && target.motherId) motherDetail(target.motherId);
    if (target && target.panel === "distribution") distributionForm(target.group);
  }

  function registerMotherForm() {
    openModal(`<div class="row-between"><strong style="font-size:14px;">Register pregnant beneficiary</strong>${FIN.closeBtn}</div>
      <form class="fin-form" id="mf" autocomplete="off">
        ${field("mf-name", "Name", 'required', true)}
        <div class="grid-2">${field("mf-age", "Age (years, optional)", 'type="number" min="12" max="55"')}${field("mf-contact", "Mobile number (optional)", 'type="tel" inputmode="numeric"')}</div>
        ${field("mf-village", "Village or ward")}
        <div class="grid-2">${field("mf-reg", "Registration date", `type="date" max="${FIN.today()}" value="${FIN.today()}"`)}${field("mf-edd", "Expected delivery date (from health records)", 'type="date"')}</div>
        <div class="fin-note">Only the details you have are needed. Missing ones are marked incomplete and show up in your task list.</div>
        <div id="mf-err"></div><button class="btn btn-primary" type="submit">Register</button></form>`);
    $("#mf-name").focus();
    $("#mf").onsubmit = async (e) => {
      e.preventDefault();
      const b = { name: $("#mf-name").value.trim(), age: $("#mf-age").value, contact: $("#mf-contact").value, village: $("#mf-village").value, registrationDate: $("#mf-reg").value, edd: $("#mf-edd").value || null };
      const r = await api("POST", "/api/maternal", b);
      if (await FIN.after(r, `${b.name} registered`)) { closeModal(); FIN.refresh(); } else $("#mf-err").innerHTML = errBox(r.json.error || "Not saved.");
    };
  }

  async function motherDetail(id) {
    const r = await api("GET", "/api/maternal/" + encodeURIComponent(id));
    if (!r.ok) { showToast(r.json.error || "Could not open."); return; }
    const { mother: m, distributions, homeVisits, healthEvents, referrals } = r.json;
    openModal(`<div class="row-between"><strong style="font-size:15px;">${esc(m.name)} <span class="tag ${TAG[m.status][1]}">${TAG[m.status][0]}</span></strong>${FIN.closeBtn}</div>
      <div class="card" style="font-size:13px;line-height:1.6;">Age: ${m.age ?? "not recorded"} · Village: ${esc(m.village || "not recorded")}<br/>Registered: ${esc(m.registrationDate)}${m.currentPregnancy ? `<br/>Expected delivery: ${esc(m.currentPregnancy.edd || "not set")}` : ""}<br/>Last home visit: ${esc(m.lastHomeVisit || "none yet")}${(m.incomplete || []).length ? `<br/><span class="tag">Missing: ${esc(m.incomplete.join(", "))}</span>` : ""}</div>
      ${m.linkedChildren.length ? `<div><strong style="font-size:12.5px;">Linked children</strong>${m.linkedChildren.map((c) => `<div class="fin-note">${esc(c.name)}, ${esc(c.ageLabel)} (${esc((ageTag[c.ageCategory] || [""])[0])})</div>`).join("")}</div>` : ""}
      <div class="fin-row">${m.status !== "COMPLETED" ? `<button class="btn btn-primary btn-sm" id="md-visit">Record home visit</button>` : ""}${m.currentPregnancy ? `<button class="btn btn-green btn-sm" id="md-birth">Record birth</button>` : ""}<button class="btn btn-outline btn-sm" id="md-ref">Refer to ANM / PHC</button></div>
      ${section("Nutrition received", distributions.slice(0, 6).map((d) => `${esc(d.date)}: ${d.status === "GIVEN" ? "received" : "absent"}`))}
      ${section("Home visits", homeVisits.slice(0, 5).map((v) => `${esc(v.date)}${v.counselling ? ", counselling" : ""}${(v.topics || []).length ? " (" + esc(v.topics.join(", ")) + ")" : ""}${v.followUpDate ? ", follow-up " + esc(v.followUpDate) : ""}`))}
      ${section("Health services (from ANM / health records)", healthEvents.map((e) => `${esc(e.kind.replace(/_/g, " ").toLowerCase())}: ${esc(e.status.toLowerCase())} ${esc(e.date || e.scheduledFor || "")}`))}
      ${section("Referrals", referrals.map((x) => `${esc(x.reason)} (${esc(x.status.toLowerCase())})`))}
      <div class="fin-note">Balamitra records what the ANM or health record supplies. It does not interpret medical measurements or give diagnoses.</div>`);
    $("#md-visit") && ($("#md-visit").onclick = () => visitForm("MOTHER", m.id, m.name));
    $("#md-birth") && ($("#md-birth").onclick = () => birthForm(m));
    $("#md-ref").onclick = () => referralForm("MOTHER", m.id, m.name);
  }
  const section = (title, items) => `<div><strong style="font-size:12.5px;">${esc(title)}</strong>${items.length ? `<ul style="margin:3px 0 0 18px;padding:0;font-size:12px;">${items.map((i) => `<li>${i}</li>`).join("")}</ul>` : `<div class="fin-note">Nothing recorded.</div>`}</div>`;

  FIN.visitForm = visitForm;
  function visitForm(type, id, name) {
    openModal(`<div class="row-between"><strong style="font-size:14px;">Home visit: ${esc(name)}</strong>${FIN.closeBtn}</div>
      <form class="fin-form" id="vf">
        ${field("vf-date", "Date", `type="date" max="${FIN.today()}" value="${FIN.today()}"`)}
        <label style="display:flex;gap:8px;align-items:center;font-size:13px;"><input type="checkbox" id="vf-c" style="width:20px;height:20px;" /> Counselling given</label>
        <div><div style="font-size:12px;font-weight:700;">Topics discussed</div><div class="checks">${["Nutrition", "Breastfeeding", "Anaemia", "Hygiene", "Immunisation"].map((t) => `<label><input type="checkbox" name="vf-t" value="${t}" /> ${t}</label>`).join("")}</div></div>
        <div><label for="vf-n" style="font-size:12px;font-weight:700;">Questions or concerns raised</label><textarea id="vf-n" name="concerns" class="input" rows="2" maxlength="500"></textarea></div>
        ${field("vf-fu", "Follow-up date (optional)", 'type="date"')}
        <div id="vf-err"></div><button class="btn btn-primary" type="submit">Save visit</button></form>`);
    $("#vf").onsubmit = async (e) => {
      e.preventDefault();
      const b = { beneficiaryType: type, beneficiaryId: id, date: $("#vf-date").value, counselling: $("#vf-c").checked, topics: [...document.querySelectorAll('input[name="vf-t"]:checked')].map((x) => x.value), concerns: $("#vf-n").value, followUpDate: $("#vf-fu").value || undefined };
      const r = await api("POST", "/api/home-visits", b);
      if (await FIN.after(r, "Home visit saved")) { closeModal(); FIN.refresh(); } else $("#vf-err").innerHTML = errBox(r.json.error || "Not saved.");
    };
  }

  function birthForm(m) {
    openModal(`<div class="row-between"><strong style="font-size:14px;">Record birth: ${esc(m.name)}</strong>${FIN.closeBtn}</div>
      <form class="fin-form" id="bf">
        <div class="fin-note">This closes the pregnancy record (kept as history) and creates the baby's child record linked to the mother. The baby starts in the 0 to 6 month group automatically.</div>
        <div><label for="bf-o" style="font-size:12px;font-weight:700;">Outcome</label><select id="bf-o" class="select"><option value="LIVE_BIRTH">Live birth</option><option value="NO_LIVE_BIRTH">No live birth (record handled sensitively)</option></select></div>
        ${field("bf-date", "Date of birth", `type="date" max="${FIN.today()}" value="${FIN.today()}"`, true)}
        <div id="bf-baby" class="fin-form">${field("bf-name", "Baby's name", `value="Baby of ${esc(m.name)}"`, true)}
          <div><label for="bf-sex" style="font-size:12px;font-weight:700;">Sex</label><select id="bf-sex" class="select"><option value="F">Girl</option><option value="M">Boy</option><option value="O">Other</option></select></div>
          ${field("bf-w", "Birth weight in kg (only from the MCP card or health worker)", 'type="number" step="0.01" min="0.5" max="6.5" inputmode="decimal"')}
          ${field("bf-who", "Who supplied the birth weight?", 'placeholder="e.g. MCP card, ANM"')}</div>
        <div id="bf-err"></div><button class="btn btn-green" type="submit">Save birth</button></form>`);
    $("#bf-o").onchange = (e) => ($("#bf-baby").style.display = e.target.value === "LIVE_BIRTH" ? "" : "none");
    $("#bf").onsubmit = async (e) => {
      e.preventDefault();
      const live = $("#bf-o").value === "LIVE_BIRTH";
      const baby = { name: $("#bf-name").value, sex: $("#bf-sex").value };
      if ($("#bf-w").value) { baby.birthWeightKg = $("#bf-w").value; baby.weightSuppliedBy = $("#bf-who").value; }
      const r = await api("POST", `/api/maternal/${encodeURIComponent(m.id)}/birth`, { outcome: live ? "LIVE_BIRTH" : "NO_LIVE_BIRTH", birthDate: $("#bf-date").value, babies: live ? [baby] : undefined });
      if (await FIN.after(r, live ? "Birth recorded. Child record created." : "Recorded")) { closeModal(); FIN.refresh(); } else $("#bf-err").innerHTML = errBox(r.json.error || "Not saved.");
    };
  }

  function referralForm(type, id, name) {
    openModal(`<div class="row-between"><strong style="font-size:14px;">Refer: ${esc(name)}</strong>${FIN.closeBtn}</div>
      <form class="fin-form" id="rf"><div class="fin-note">This creates a referral for the ANM or PHC to see. It is a hand-over, not a diagnosis.</div>
        <div><label for="rf-to" style="font-size:12px;font-weight:700;">Refer to</label><select id="rf-to" class="select"><option>ANM</option><option>PHC</option><option>ASHA</option><option>DEIC</option></select></div>
        <div><label for="rf-r" class="req" style="font-size:12px;font-weight:700;">What did you notice or what is needed?</label><textarea id="rf-r" name="reason" class="input" rows="3" required maxlength="500"></textarea></div>
        <label style="display:flex;gap:8px;align-items:center;font-size:13px;"><input type="checkbox" id="rf-u" style="width:20px;height:20px;" /> Urgent</label>
        <div id="rf-err"></div><button class="btn btn-primary" type="submit">Create referral</button></form>`);
    $("#rf").onsubmit = async (e) => {
      e.preventDefault();
      const r = await api("POST", "/api/referrals", { subjectType: type, subjectId: id, reason: $("#rf-r").value, referredTo: $("#rf-to").value, urgent: $("#rf-u").checked });
      if (await FIN.after(r, "Referral created")) closeModal(); else $("#rf-err").innerHTML = errBox(r.json.error || "Not saved.");
    };
  }

  async function distributionForm(preGroup) {
    const r = await api("GET", "/api/distribution/meta");
    if (!r.ok) { showToast(r.json.error || "Could not load."); return; }
    const meta = r.json; let group = preGroup || "PREGNANT"; let mode = "NAMED";
    const draw = () => {
      const g = meta.groups.find((x) => x.group === group);
      const ITEM = { HOT_MEAL: "Hot cooked meal", EGG: "Egg", MILK: "Milk", THR: "Take-home ration" };
      const done = meta.doneToday.includes(group);
      openModal(`<div class="row-between"><strong style="font-size:14px;">Nutrition distribution, ${esc(meta.today)}</strong>${FIN.closeBtn}</div>
        <form class="fin-form" id="df">
          <div><label for="df-g" style="font-size:12px;font-weight:700;">Group</label><select id="df-g" class="select">${meta.groups.map((x) => `<option value="${x.group}" ${x.group === group ? "selected" : ""}>${esc(x.label)} (${x.members.length})</option>`).join("")}</select></div>
          ${done ? `<div class="fin-warn">Already recorded today. Saving again will ask you to confirm a replacement.</div>` : ""}
          <div><div style="font-size:12px;font-weight:700;">Items given</div><div class="checks">${g.items.map((i) => `<label><input type="checkbox" name="df-i" value="${i}" checked /> ${ITEM[i]}</label>`).join("")}</div></div>
          <div class="fin-chips"><button type="button" class="fin-chip ${mode === "NAMED" ? "active" : ""}" data-m="NAMED">Tick names (recommended)</button><button type="button" class="fin-chip ${mode === "COUNT" ? "active" : ""}" data-m="COUNT">Headcount only</button></div>
          ${mode === "NAMED" ? `<div class="checks" id="df-names" aria-label="Received today">${g.members.map((m) => `<label><input type="checkbox" value="${esc(m.id)}" checked /> ${esc(m.name)}</label>`).join("") || '<div class="fin-note">No one is registered in this group.</div>'}</div><div class="fin-note">Ticked = received. Unticked = absent. This updates each person's history, attendance and stock.</div>`
            : `<div class="grid-2">${field("df-s", "Served", 'type="number" min="0" inputmode="numeric"', true)}${field("df-a", "Absent", 'type="number" min="0" value="0" inputmode="numeric"')}</div><div class="fin-note">${g.members.length} are registered. A headcount does not update individual histories.</div>`}
          <div class="fin-note">Stock: ${meta.stock.map((s) => `${ITEM[s.item]} ${s.balance} ${s.unit}${s.low ? " (low)" : ""}`).join(" · ")}</div>
          ${meta.arogyaLakshmi ? `<div class="fin-note">Programme profile: Telangana Arogya Lakshmi style entitlement (hot meal, egg, 200 ml milk for pregnant and lactating women). Configurable for other states.</div>` : ""}
          <div id="df-err"></div><button class="btn btn-green" type="submit">Save distribution</button></form>`);
      $("#df-g").onchange = (e) => { group = e.target.value; draw(); };
      document.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { mode = b.dataset.m; draw(); }));
      $("#df").onsubmit = async (e) => {
        e.preventDefault();
        const items = [...document.querySelectorAll('input[name="df-i"]:checked')].map((x) => x.value);
        const body = { group, items };
        if (mode === "NAMED") body.perBeneficiary = [...document.querySelectorAll("#df-names input")].map((x) => ({ id: x.value, status: x.checked ? "GIVEN" : "ABSENT" }));
        else { body.served = Number($("#df-s").value); body.absent = Number($("#df-a").value || 0); }
        let res = await api("POST", "/api/distribution", body);
        if (res.status === 409 && res.json.code === "DUPLICATE") {
          if (!confirm(L(res.json.error) + "\n\n" + L("Replace the earlier record with this one?"))) return;
          res = await api("POST", "/api/distribution", { ...body, replace: true });
        }
        if (await FIN.after(res, "Distribution saved")) {
          closeModal(); const w = [...(res.json.warnings || []), ...(res.json.stockWarnings || [])]; if (w.length) showToast(w[0]); FIN.refresh();
        } else $("#df-err").innerHTML = errBox(res.json.error || "Not saved.");
      };
    };
    draw();
  }

  async function education() {
    const r = await api("GET", "/api/education");
    if (!r.ok) { showToast("Could not load."); return; }
    let lang = ["te", "hi"].includes(appState.lang) ? appState.lang : "en";
    const draw = () => {
      openModal(`<div class="row-between"><strong style="font-size:14px;">Nutrition education</strong>${FIN.closeBtn}</div>
        <div class="fin-chips">${[["en", "English"], ["te", "తెలుగు"], ["hi", "हिन्दी"]].map(([v, l]) => `<button class="fin-chip ${lang === v ? "active" : ""}" data-l="${v}">${l}</button>`).join("")}</div>
        ${r.json.topics.map((t) => `<div class="card"><strong>${esc(t.title[lang])}</strong><ul style="margin:4px 0 0 18px;padding:0;font-size:13px;">${t.points[lang].map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`).join("")}
        <div class="fin-note">General awareness messages only. No doses and no treatment advice: those come from the ANM or doctor. Telugu and Hindi text should be reviewed by a native speaker before field use.</div>`);
      document.querySelectorAll("[data-l]").forEach((b) => (b.onclick = () => { lang = b.dataset.l; draw(); }));
    };
    draw();
  }

  // ================= REGISTERS =================
  let regId = null;
  async function registers(root, target) {
    root.innerHTML = wrap(`<div class="fin-note">Loading…</div>`);
    const l = await api("GET", "/api/registers");
    if (!l.ok) { root.innerHTML = wrap(errBox(l.json.error || "Could not load.")); return; }
    const regs = l.json.registers;
    if (target && target.register) regId = target.register;
    if (!regId || !regs.some((x) => x.id === regId)) regId = regs[0] && regs[0].id;
    const draw = async () => {
      const r = regId ? await api("GET", "/api/registers/" + regId) : null;
      root.innerHTML = wrap(`<div class="fin-h"><div><h2>Registers</h2><p class="fin-sub">One entry updates every register and the monthly report. These are views of the same records.</p></div><button class="btn btn-dark btn-sm" id="rg-report">Monthly report</button></div>
        <div class="fin-chips" role="tablist" aria-label="Registers">${regs.map((x) => `<button role="tab" class="fin-chip ${x.id === regId ? "active" : ""}" data-r="${x.id}" aria-selected="${x.id === regId}">${esc(x.label)}</button>`).join("")}</div>
        ${r && r.ok ? `<div class="fin-h"><strong>${esc(r.json.title)} <span class="fin-note">(${r.json.count})</span> ${r.json.sensitive ? '<span class="tag sens">sensitive</span>' : ""}</strong><span class="fin-row" style="gap:6px;"><button class="btn btn-outline btn-sm" id="rg-csv">${BM.isAndroidApp ? "Share CSV" : "Download CSV"}</button><button class="btn btn-outline btn-sm" id="rg-print">Print / PDF</button></span></div><div class="fin-note">${esc(r.json.note)}</div>${offlineNote(r)}
        <div class="fin-table-wrap"><table class="fin-table"><thead><tr>${r.json.columns.map((c) => `<th scope="col">${esc(c.label)}</th>`).join("")}</tr></thead><tbody>${r.json.rows.map((row) => `<tr class="${row.flag ? "flag" : ""}">${r.json.columns.map((c) => `<td>${esc(row[c.key] ?? "")}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${r.json.columns.length}">No entries yet.</td></tr>`}</tbody></table></div>` : errBox(r ? r.json.error || "Could not load this register." : "No registers available.")}`);
      root.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { regId = b.dataset.r; draw(); }));
      $("#rg-report", root).onclick = () => report();
      const csv = $("#rg-csv", root); if (csv) csv.onclick = () => downloadCsv(r.json);
      const pr = $("#rg-print", root); if (pr) pr.onclick = () => BM.print(`Balamitra ${r.json.title} ${FIN.today()}`);
    };
    await draw();
    if (target && target.report) report();
  }
  function downloadCsv(d) {
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const text = [d.columns.map((c) => q(c.label)).join(","), ...d.rows.map((row) => d.columns.map((c) => q(row[c.key])).join(","))].join("\n");
    BM.saveFile(`balamitra-${d.id}-${FIN.today()}.csv`, text, "text/csv");
  }
  async function report(lang) {
    lang = lang || (["te", "hi"].includes(appState.lang) ? appState.lang : "en");
    const r = await api("GET", `/api/reports/monthly?lang=${lang}`);
    if (!r.ok) { showToast(r.json.error || "Could not build the report."); return; }
    const d = r.json;
    const kv = (o) => Object.entries(o).map(([k, v]) => `<tr><td>${esc(k.replace(/([A-Z])/g, " $1").toLowerCase())}</td><td><strong>${esc(v && typeof v === "object" ? Object.entries(v).map(([x, y]) => `${x}: ${y}`).join(", ") : v)}</strong></td></tr>`).join("");
    openModal(`<div class="row-between"><strong style="font-size:14px;">Monthly report, ${esc(d.month)}</strong>${FIN.closeBtn}</div>
      <div class="fin-chips">${[["en", "English"], ["te", "తెలుగు"], ["hi", "हिन्दी"]].map(([v, l]) => `<button class="fin-chip ${lang === v ? "active" : ""}" data-l="${v}">${l}</button>`).join("")}</div>
      <div class="card">${d.summary.map((s) => `<p style="margin:0 0 6px;font-size:13.5px;">${esc(s)}</p>`).join("")}</div>
      <div class="fin-note">${esc(d.basis)} Sample data.</div>
      ${["maternal", "nutrition", "growth", "homeVisits", "healthCoordination", "referrals", "visualObservations", "preschool"].filter((k) => d[k]).map((k) => `<div><strong style="font-size:12.5px;">${esc(k.replace(/([A-Z])/g, " $1"))}</strong><table class="fin-table" style="margin-top:3px;"><tbody>${kv(Object.fromEntries(Object.entries(d[k]).filter(([kk]) => kk !== "note" && kk !== "byGroup")))}</tbody></table>${d[k].note ? `<div class="fin-note">${esc(d[k].note)}</div>` : ""}</div>`).join("")}
      <div class="fin-row"><button class="btn btn-outline" id="rep-print">Print / PDF</button><button class="btn btn-dark" onclick="closeModal()">Close</button></div>`);
    document.querySelectorAll("[data-l]").forEach((b) => (b.onclick = () => report(b.dataset.l)));
    const rp = document.getElementById("rep-print"); if (rp) rp.onclick = () => BM.print(`Balamitra monthly report ${d.month}`);
  }

  // ================= PRE-SCHOOL (teacher) =================
  async function teacherToday(root) {
    root.innerHTML = wrap(`<div class="fin-h"><div><h2>Today</h2><p class="fin-sub">${esc(BM.user.name)} · pre-school (3 to 6 years) · ${esc(FIN.today())}</p></div></div><div id="fin-tasks"></div><div class="fin-row"><button class="btn btn-primary" id="t-att">Attendance and activities</button><button class="btn btn-outline" id="t-cmd">Say a command</button></div>`);
    $("#t-att", root).onclick = () => { appState.tab = "preschool"; render(); };
    $("#t-cmd", root).onclick = () => FIN.openCommand();
    FIN.loadTasks($("#fin-tasks", root));
  }

  async function preschool(root) {
    root.innerHTML = wrap(`<div class="fin-note">Loading…</div>`);
    const r = await api("GET", "/api/preschool");
    if (!r.ok) { root.innerHTML = wrap(errBox(r.json.error || "Could not load.")); return; }
    const d = r.json; let editing = !d.completedToday;
    const draw = () => {
      const present = d.children.filter((c) => c.present !== false).length;
      root.innerHTML = wrap(`<div class="fin-h"><div><h2>Pre-school</h2><p class="fin-sub">${esc(d.date)} · ${d.children.length} children registered</p></div></div>${offlineNote(r)}
        <div class="card"><div class="fin-h"><strong>Attendance</strong>${d.completedToday ? `<span class="tag" style="background:#E8F5E9;color:#1B5E20;">completed: ${present} present</span>` : ""}</div>
        ${editing ? `<form id="att-form"><div class="fin-chips" style="margin:6px 0;"><button type="button" class="fin-chip" id="att-all">All present</button><button type="button" class="fin-chip" id="att-none">Clear</button></div><div class="checks" id="att-list" role="group" aria-label="Present today">${d.children.map((c) => `<label><input type="checkbox" value="${esc(c.id)}" ${c.present === false ? "" : "checked"} /> ${esc(c.name)} <span class="fin-note">${esc(c.ageLabel)}</span></label>`).join("")}</div><div class="fin-note" id="att-count"></div><div id="att-err"></div><button class="btn btn-green" type="submit">${d.completedToday ? "Save changes" : "Complete attendance"}</button></form>` : `<div class="fin-note">Absent: ${esc(d.children.filter((c) => c.present === false).map((c) => c.name).join(", ") || "none")}</div><button class="btn btn-outline btn-sm" id="att-edit" style="margin-top:6px;">Edit attendance</button>`}</div>
        <div class="card"><strong>Classroom activity</strong><form class="fin-form" id="act-form" style="margin-top:6px;">${field("act-t", "Activity", 'placeholder="e.g. Rhymes and counting"', true)}<div class="grid-2"><div><label for="act-d" style="font-size:12px;font-weight:700;">Learning area</label><select id="act-d" class="select"><option value="COGNITIVE">Thinking</option><option value="COMMUNICATION">Language</option><option value="MOTOR">Movement</option><option value="SOCIAL_EMOTIONAL">Social and emotional</option></select></div>${field("act-p", "Children took part", 'type="number" min="0" inputmode="numeric"')}</div><div id="act-err"></div><button class="btn btn-primary" type="submit">Save activity</button></form>${d.activities.length ? `<div class="fin-note" style="margin-top:6px;">Today: ${d.activities.map((a) => esc(a.title)).join(", ")}</div>` : ""}</div>
        <div class="card"><strong>Learning note for a child</strong><form class="fin-form" id="lrn-form" style="margin-top:6px;"><div><label for="lrn-c" style="font-size:12px;font-weight:700;">Child</label><select id="lrn-c" class="select">${d.children.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select></div><div class="grid-2"><div><label for="lrn-d" style="font-size:12px;font-weight:700;">Learning area</label><select id="lrn-d" class="select"><option value="COGNITIVE">Thinking</option><option value="COMMUNICATION">Language</option><option value="MOTOR">Movement</option><option value="SOCIAL_EMOTIONAL">Social and emotional</option></select></div><div><label for="lrn-l" style="font-size:12px;font-weight:700;">Progress</label><select id="lrn-l" class="select"><option value="">Not rated</option><option value="EMERGING">Just starting</option><option value="DEVELOPING">Developing</option><option value="SECURE">Secure</option></select></div></div><div><label for="lrn-n" class="req" style="font-size:12px;font-weight:700;">What did you see?</label><textarea id="lrn-n" name="note" class="input" rows="2" required></textarea></div><div id="lrn-err"></div><button class="btn btn-primary" type="submit">Save note</button></form></div>`);
      const cnt = () => { const n = root.querySelectorAll("#att-list input:checked").length; const c = $("#att-count", root); if (c) c.textContent = `${n} of ${d.children.length} present`; };
      if (editing) {
        cnt(); root.querySelectorAll("#att-list input").forEach((i) => (i.onchange = cnt));
        $("#att-all", root).onclick = () => { root.querySelectorAll("#att-list input").forEach((i) => (i.checked = true)); cnt(); };
        $("#att-none", root).onclick = () => { root.querySelectorAll("#att-list input").forEach((i) => (i.checked = false)); cnt(); };
        $("#att-form", root).onsubmit = async (e) => {
          e.preventDefault();
          const ids = [...root.querySelectorAll("#att-list input:checked")].map((i) => i.value);
          const res = await api("POST", "/api/preschool/attendance", { presentIds: ids, replace: d.completedToday });
          if (await FIN.after(res, `Attendance saved: ${ids.length} present`)) { await FIN.refresh(); } else $("#att-err", root).innerHTML = errBox(res.json.error || "Not saved.");
        };
      } else $("#att-edit", root).onclick = () => { editing = true; draw(); };
      $("#act-form", root).onsubmit = async (e) => {
        e.preventDefault();
        const res = await api("POST", "/api/preschool/activities", { title: $("#act-t", root).value, domain: $("#act-d", root).value, participants: $("#act-p", root).value || undefined });
        if (await FIN.after(res, "Activity saved")) FIN.refresh(); else $("#act-err", root).innerHTML = errBox(res.json.error || "Not saved.");
      };
      $("#lrn-form", root).onsubmit = async (e) => {
        e.preventDefault();
        const res = await api("POST", "/api/preschool/learning", { childId: $("#lrn-c", root).value, domain: $("#lrn-d", root).value, level: $("#lrn-l", root).value || undefined, note: $("#lrn-n", root).value });
        if (await FIN.after(res, "Note saved")) { $("#lrn-n", root).value = ""; $("#lrn-err", root).innerHTML = ""; } else $("#lrn-err", root).innerHTML = errBox(res.json.error || "Not saved.");
      };
    };
    draw();
  }

  function teacherChildren(root) {
    const kids = appState.children;
    root.innerHTML = wrap(`<div class="fin-h"><div><h2>My class</h2><p class="fin-sub">${kids.length} children aged 3 to 6 years. Health, growth and family details are not shown to your role.</p></div></div>
      ${kids.map((c) => `<button class="fin-item" data-id="${esc(c.id)}"><div><strong>${esc(c.name)} <span class="tag c2">${esc(c.ageLabel)}</span></strong><small>${esc(c.recommendedActivity ? "Suggested activity: " + c.recommendedActivity.title : "")}</small></div><span aria-hidden="true">›</span></button>`).join("")}`);
    root.querySelectorAll(".fin-item[data-id]").forEach((b) => (b.onclick = () => {
      const c = kids.find((x) => x.id === b.dataset.id);
      openModal(`<div class="row-between"><strong style="font-size:15px;">${esc(c.name)}</strong>${FIN.closeBtn}</div>
        <div class="fin-note">${esc(c.ageLabel)} · ${esc(c.gender === "F" ? "Girl" : "Boy")}${c.specialNeedsTitle ? " · " + esc(c.specialNeedsTitle) : ""}</div>
        ${c.recommendedActivity ? `<div class="card card-gold"><strong style="font-size:13px;">Suggested activity: ${esc(c.recommendedActivity.title)}</strong><div class="fin-note">${esc(c.recommendedActivity.description || c.recommendedActivity.instructions || "")}</div></div>` : ""}
        ${section("Recent learning notes", (c.developmentHistory || []).slice(0, 5).map((d) => esc(d.observationText)))}
        <button class="btn btn-outline" id="tc-concern">Tell the Anganwadi worker about a concern</button>`);
      $("#tc-concern").onclick = () => {
        openModal(`<div class="row-between"><strong style="font-size:14px;">Concern about ${esc(c.name)}</strong>${FIN.closeBtn}</div><form class="fin-form" id="cf"><div class="fin-note">Goes to the Anganwadi worker, who can involve the ANM. You are not expected to judge what it is.</div><div><label for="cf-n" class="req" style="font-size:12px;font-weight:700;">What did you notice?</label><textarea id="cf-n" name="note" class="input" rows="3" required></textarea></div><div id="cf-err"></div><button class="btn btn-primary" type="submit">Send</button></form>`);
        $("#cf").onsubmit = async (e) => { e.preventDefault(); const r = await api("POST", "/api/concerns", { childId: c.id, note: $("#cf-n").value }); if (await FIN.after(r, "Sent to the Anganwadi worker")) closeModal(); else $("#cf-err").innerHTML = errBox(r.json.error || "Not sent."); };
      };
    }));
  }

  // ================= PHOTO OBSERVATION =================
  FIN.openVisual = async function (childId) {
    const lib = await api("GET", "/api/visual/library");
    if (!lib.ok) { showToast(lib.json.error || "Not available for your role."); return; }
    const L = lib.json; const kids = appState.children.filter((c) => c.ageCategory !== "ABOVE_6Y");
    const st = { cat: L.categories[0], child: childId || (kids[0] && kids[0].id), img: null, metrics: null, qual: null };
    const draw = () => {
      const c = st.cat; const child = kids.find((k) => k.id === st.child);
      openModal(`<div class="row-between"><strong style="font-size:14px;">Photo observation</strong>${FIN.closeBtn}</div>
        <div class="fin-warn">${esc(L.disclaimer)}</div>
        <form class="fin-form" id="vf2">
          <div><label for="vo-c" class="req" style="font-size:12px;font-weight:700;">1. Child</label><select id="vo-c" class="select">${kids.map((k) => `<option value="${esc(k.id)}" ${k.id === st.child ? "selected" : ""}>${esc(k.name)} (${esc(k.ageLabel)})</option>`).join("")}</select></div>
          <div><div style="font-size:12px;font-weight:700;">2. What are you looking at?</div><div class="fin-chips" role="group" aria-label="Category">${L.categories.map((x) => `<button type="button" class="fin-chip ${x.id === c.id ? "active" : ""}" data-c="${x.id}">${esc(x.title)}</button>`).join("")}</div></div>
          <div class="fin-row" style="align-items:flex-start;"><div class="vis-svg" aria-hidden="true">${c.svg}</div><div style="flex:1;font-size:12.5px;"><strong>Reference guide</strong><p style="margin:2px 0;">${esc(c.intro)}</p><p style="margin:2px 0;"><em>Photo tip:</em> ${esc(c.photo)}</p>${child ? `<p class="fin-note">For ${esc(child.ageLabel)}: ${esc(c.ageNote)}</p>` : ""}<p class="fin-note">${esc(L.illustrationsLicence)}</p></div></div>
          <div class="card" style="padding:9px;"><div style="font-size:12px;font-weight:700;">3. Consent</div><label style="display:flex;gap:8px;align-items:flex-start;font-size:12.5px;padding:4px 0;"><input type="checkbox" id="vo-consent" style="width:20px;height:20px;" /> The parent or guardian agreed to this photo being taken and kept in this record. They can ask for it to be deleted.</label>${field("vo-by", "Who gave consent?", 'placeholder="e.g. mother, Smt. X"')}<div><label for="vo-m" style="font-size:12px;font-weight:700;">How was consent given?</label><select id="vo-m" class="select"><option value="verbal">Spoken</option><option value="written">Written</option></select></div></div>
          <div><label for="vo-file" class="req" style="font-size:12px;font-weight:700;">4. Photo</label><input id="vo-file" type="file" accept="image/*" capture="environment" class="input" /><div id="vo-q" aria-live="polite"></div></div>
          <div><div style="font-size:12px;font-weight:700;">5. Your own observation (tick only what you can see)</div><div class="checks">${c.features.map((f) => `<label><input type="checkbox" name="vo-f" value="${f.id}" /> ${esc(f.label)}</label>`).join("")}<label><input type="checkbox" id="vo-unsure" /> I am not sure what I am seeing</label></div></div>
          ${field("vo-note", "Note (optional)", 'maxlength="500"')}
          <div id="vo-err"></div><button class="btn btn-primary" type="submit">Record observation</button>
        </form>`);
      $("#vo-c").onchange = (e) => { st.child = e.target.value; draw(); };
      document.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => { st.cat = L.categories.find((x) => x.id === b.dataset.c); draw(); }));
      $("#vo-file").onchange = async (e) => { if (e.target.files[0]) await prepare(e.target.files[0], L.quality); };
      if (st.img) showQ();
      $("#vf2").onsubmit = submit;
    };
    const showQ = () => { const q = $("#vo-q"); if (!q || !st.qual) return; q.innerHTML = `<img src="${st.img}" alt="Selected photo preview" style="max-width:160px;border-radius:10px;margin-top:6px;" />${st.qual.ok ? `<div class="fin-ok">Photo quality is fine (checked on this device).</div>` : `<div class="fin-warn">${st.qual.reasons.map(esc).join(" ")} You can still record it, but the result will say the image quality was not enough.</div>`}`; };
    async function prepare(file, Q) {
      const url = URL.createObjectURL(file); const im = new Image();
      await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = url; }).catch(() => {});
      if (!im.width) { $("#vo-q").innerHTML = errBox("That file could not be read as a photo."); return; }
      const scale = Math.min(1, 800 / Math.max(im.width, im.height));
      const cv = document.createElement("canvas"); cv.width = Math.round(im.width * scale); cv.height = Math.round(im.height * scale);
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
      // brightness and sharpness on a small grayscale copy
      const sm = document.createElement("canvas"); const s = Math.min(1, 160 / Math.max(im.width, im.height)); sm.width = Math.max(8, Math.round(im.width * s)); sm.height = Math.max(8, Math.round(im.height * s));
      const sx = sm.getContext("2d"); sx.drawImage(im, 0, 0, sm.width, sm.height);
      const px = sx.getImageData(0, 0, sm.width, sm.height).data; const g = new Float32Array(sm.width * sm.height); let sum = 0;
      for (let i = 0; i < g.length; i++) { g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; sum += g[i]; }
      let lap = [], W = sm.width; for (let y = 1; y < sm.height - 1; y++) for (let x = 1; x < W - 1; x++) lap.push(4 * g[y * W + x] - g[y * W + x - 1] - g[y * W + x + 1] - g[(y - 1) * W + x] - g[(y + 1) * W + x]);
      const mean = lap.reduce((a, b) => a + b, 0) / (lap.length || 1); const variance = lap.reduce((a, b) => a + (b - mean) ** 2, 0) / (lap.length || 1);
      st.metrics = { width: im.width, height: im.height, brightness: sum / g.length, sharpness: variance };
      st.img = cv.toDataURL("image/jpeg", 0.82); URL.revokeObjectURL(url);
      const reasons = []; const short = Math.min(im.width, im.height);
      if (short < Q.minShortSide) reasons.push("Photo is small."); if (st.metrics.brightness < Q.brightness[0]) reasons.push("Photo is dark."); if (st.metrics.brightness > Q.brightness[1]) reasons.push("Photo is washed out."); if (st.metrics.sharpness < Q.minSharpness) reasons.push("Photo looks blurry.");
      st.qual = { ok: !reasons.length, reasons }; showQ();
    }
    async function submit(e) {
      e.preventDefault(); const err = $("#vo-err");
      if (!st.img) { err.innerHTML = errBox("Take or choose a photo first."); return; }
      const feats = [...document.querySelectorAll('input[name="vo-f"]:checked')].map((x) => x.value);
      const body = { childId: st.child, category: st.cat.id, consent: { given: $("#vo-consent").checked, by: $("#vo-by").value, method: $("#vo-m").value }, imageDataUrl: st.img, metrics: st.metrics, features: feats, assessment: $("#vo-unsure").checked && !feats.length ? "UNSURE" : feats.length ? "FEATURES" : "NONE", note: $("#vo-note").value };
      const r = await api("POST", "/api/visual/observations", body);
      if (r.queued) { closeModal(); showToast("Saved on this device. The photo will upload when you are online."); return; }
      if (!r.ok) { err.innerHTML = errBox(r.json.error || "Not saved."); return; }
      const o = r.json.observation; const cls = o.outcome === "FEATURE_NEEDS_PROFESSIONAL_ASSESSMENT" ? "concern" : o.outcome === "NO_OBVIOUS_CONCERN" ? "ok" : "q";
      openModal(`<div class="row-between"><strong style="font-size:14px;">Observation recorded</strong>${FIN.closeBtn}</div>
        <div class="vis-outcome ${cls}" role="status">${esc(o.outcomeLabel)}</div><div class="fin-note">${esc(r.json.guidance)}</div>
        ${r.json.referral ? `<div class="fin-warn">A referral to ${esc(r.json.referral.referredTo)} was created${r.json.referral.urgent ? " (urgent)" : ""}. Find it in Registers, Referrals.</div>` : ""}
        <details><summary style="font-size:12.5px;font-weight:700;cursor:pointer;">What happened, step by step</summary><ol class="vis-steps">${r.json.steps.map((s) => `<li><strong>${esc(s.step)}:</strong> ${esc(s.detail)}</li>`).join("")}</ol></details>
        <div class="fin-note">This is observation support, not a diagnosis. Nothing here proves a child is healthy or unwell. Parents can withdraw consent and have the photo deleted.</div>
        <button class="btn btn-dark" onclick="closeModal()">Done</button>`);
      FIN.refresh();
    }
    draw();
  };

  // render again now that screens exist (initial render may have happened before this script ran)
  if (BM.user && typeof render === "function" && appState.children.length) render();
})();
