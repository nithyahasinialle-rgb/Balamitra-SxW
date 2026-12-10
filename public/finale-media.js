/**
 * Activity photos (src/media.js): parent consent per child, children tagged by hand, nothing recognised automatically.
 * Shown on the Pre-school screen for both roles; the server limits the teacher to the pre-school group.
 */
(function () {
  const { esc, $ } = FIN;
  const api = (m, p, b) => BM.api(m, p, b);
  const errBox = (m) => `<div class="fin-err" role="alert">${esc(m)}</div>`;
  const tr = (s) => (window.L ? L(s) : s);
  const NOTE = "Parent consent needed · tagged by hand · no face matching · stays on this phone";

  // Resize on the phone before saving: at most 1280 px on the long side, well under the 900 KB limit.
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error("x")); i.src = url; });
      for (const [max, q] of [[1280, 0.8], [1024, 0.7], [800, 0.6]]) {
        const s = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement("canvas"); cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s);
        cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
        const out = cv.toDataURL("image/jpeg", q);
        if (out.length * 0.75 < 850 * 1024) return out;
      }
      return null;
    } finally { URL.revokeObjectURL(url); }
  }

  const childList = (kids, checked, name) => kids.map((c) => {
    const ok = c.consent && c.consent.status === "GIVEN";
    return `<label class="check-row" style="display:flex;align-items:center;gap:10px;min-height:44px;${ok ? "" : "opacity:.6;"}">
      <input type="checkbox" name="${name}" value="${esc(c.id)}" ${checked.includes(c.id) ? "checked" : ""} ${ok ? "" : "disabled"} style="width:20px;height:20px;">
      <span><strong>${esc(c.name)}</strong> <span class="fin-note" style="display:inline;">${esc(c.ageLabel || "")}</span>${ok ? "" : ` <span class="tag sens">${esc(tr("no parent consent"))}</span>`}</span></label>`;
  }).join("");

  FIN.mediaCard = async function (box) {
    if (!box || !FIN.can("media:read")) return;
    box.innerHTML = `<div class="card"><strong>Activity photos</strong><div class="fin-note" style="margin-top:4px;">Loading…</div></div>`;
    const r = await api("GET", "/api/media");
    if (!r.ok) { box.innerHTML = `<div class="card"><strong>Activity photos</strong>${errBox(r.json.error || "Could not load.")}</div>`; return; }
    const items = r.json.items || [];
    box.innerHTML = `<div class="card"><div class="fin-h"><strong>Activity photos</strong><span class="tag">${items.length}</span></div>
      <div class="fin-note" style="margin:4px 0 10px;">${NOTE}</div>
      <div class="fin-row" style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn btn-primary" id="med-add">Add photo</button><button class="btn btn-outline" id="med-consent">Parent consent</button></div>
      <div id="med-list" style="display:flex;flex-direction:column;gap:10px;margin-top:12px;">${items.length ? items.map((m) => `
        <div class="fin-item" style="cursor:default;align-items:flex-start;flex-direction:column;" data-id="${esc(m.id)}">
          <div class="med-img" data-id="${esc(m.id)}" style="width:100%;aspect-ratio:4/3;border-radius:12px;background:var(--tag-bg);overflow:hidden;display:flex;align-items:center;justify-content:center;color:var(--subtle);font-size:12px;">Loading…</div>
          <div style="width:100%;"><strong>${esc(m.caption || "Activity photo")}</strong><small>${esc(m.date)} · ${m.children.map((c) => esc(c.name)).join(", ")}</small></div>
          <div style="display:flex;gap:8px;"><button class="btn btn-outline btn-sm med-tags" data-id="${esc(m.id)}">Edit tags</button><button class="btn btn-outline btn-sm med-del" data-id="${esc(m.id)}">Delete</button></div>
        </div>`).join("") : `<div class="fin-note">No activity photos yet.</div>`}</div></div>`;
    $("#med-add", box).onclick = () => addPhoto(box);
    $("#med-consent", box).onclick = () => consents(box);
    box.querySelectorAll(".med-del").forEach((b) => (b.onclick = async () => {
      if (!confirm(tr("Delete this photo from this phone? This cannot be undone."))) return;
      const res = await api("DELETE", `/api/media/${b.dataset.id}`);
      if (await FIN.after(res, "Photo deleted")) FIN.mediaCard(box);
    }));
    box.querySelectorAll(".med-tags").forEach((b) => (b.onclick = () => editTags(box, items.find((m) => m.id === b.dataset.id))));
    // Images load one by one so the list appears at once.
    for (const el of box.querySelectorAll(".med-img")) {
      const im = await api("GET", `/api/media/${el.dataset.id}/image`);
      if (im.ok && document.body.contains(el)) el.innerHTML = `<img src="${esc(im.json.imageDataUrl)}" alt="${esc(tr("Activity photo"))}" style="width:100%;height:100%;object-fit:cover;">`;
      else if (document.body.contains(el)) el.textContent = tr("Photo not available");
    }
  };

  async function loadKids() {
    const r = await api("GET", "/api/media/consents");
    return r.ok ? r.json.children : null;
  }

  async function addPhoto(box) {
    if (!BM.isAndroidApp && !BM.online) { showToast(tr("Photos can be added only while connected in the web version. The Android app saves them on the phone.")); return; }
    const kids = await loadKids(); if (!kids) { showToast(tr("Could not load.")); return; }
    const st = { img: null };
    openModal(`<div class="row-between"><strong style="font-size:14px;">Add activity photo</strong>${FIN.closeBtn}</div>
      <form class="fin-form" id="med-form">
        <div class="fin-note">${NOTE}</div>
        <div><label for="med-file" class="req">Photo</label><input id="med-file" type="file" accept="image/*" capture="environment" class="input"></div>
        <div id="med-prev"></div>
        ${FIN.field("med-cap", "What was the activity? (optional)", 'placeholder="e.g. Rhymes and counting"')}
        <div><div style="font-size:12.5px;font-weight:700;color:var(--muted);">Children in this photo (tag by hand)</div>
          <div class="checks" style="max-height:260px;overflow:auto;padding:4px 2px;">${childList(kids, [], "med-c")}</div>
          ${kids.some((c) => !c.consent || c.consent.status !== "GIVEN") ? `<div class="fin-note">Children without parent consent cannot be tagged. Do not save a photo in which they can be seen. Record consent first with “Parent consent”.</div>` : ""}</div>
        <label style="display:flex;gap:10px;align-items:flex-start;font-size:13px;font-weight:600;color:var(--text);"><input type="checkbox" id="med-all" style="width:20px;height:20px;margin-top:2px;"> <span>Every child who can be seen in this photo is tagged and has parent consent.</span></label>
        <div id="med-err"></div>
        <button class="btn btn-dark" type="submit">Save photo</button>
      </form>`);
    $("#med-file").onchange = async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      st.img = await shrink(f).catch(() => null);
      $("#med-prev").innerHTML = st.img ? `<img src="${st.img}" alt="" style="width:100%;border-radius:12px;">` : errBox(tr("This photo could not be read. Try another."));
    };
    $("#med-form").onsubmit = async (e) => {
      e.preventDefault();
      const err = $("#med-err");
      if (!st.img) { err.innerHTML = errBox(tr("Choose or take a photo first.")); return; }
      const ids = [...document.querySelectorAll('input[name="med-c"]:checked')].map((i) => i.value);
      const res = await api("POST", "/api/media", { imageDataUrl: st.img, caption: $("#med-cap").value, childIds: ids, allVisibleTagged: $("#med-all").checked });
      if (res.ok) { closeModal(); showToast(tr("Photo saved on this phone")); FIN.mediaCard(box); } else err.innerHTML = errBox(tr(res.json.error || "Not saved."));
    };
  }

  async function editTags(box, item) {
    const kids = await loadKids(); if (!kids || !item) return;
    openModal(`<div class="row-between"><strong style="font-size:14px;">Edit tags</strong>${FIN.closeBtn}</div>
      <form class="fin-form" id="tag-form"><div class="fin-note">Tag only children who can be seen in the photo.</div>
      <div class="checks" style="max-height:300px;overflow:auto;">${childList(kids, item.childIds, "tag-c")}</div><div id="tag-err"></div>
      <button class="btn btn-dark" type="submit">Save tags</button></form>`);
    $("#tag-form").onsubmit = async (e) => {
      e.preventDefault();
      const ids = [...document.querySelectorAll('input[name="tag-c"]:checked')].map((i) => i.value);
      const res = await api("PUT", `/api/media/${item.id}/tags`, { childIds: ids });
      if (res.ok) { closeModal(); showToast(tr("Tags saved")); FIN.mediaCard(box); } else $("#tag-err").innerHTML = errBox(tr(res.json.error || "Not saved."));
    };
  }

  async function consents(box) {
    const kids = await loadKids(); if (!kids) { showToast(tr("Could not load.")); return; }
    const row = (c) => {
      const k = c.consent; const given = k && k.status === "GIVEN";
      return `<div class="fin-item" style="cursor:default;flex-direction:column;align-items:stretch;">
        <div class="row-between"><div><strong>${esc(c.name)}</strong><small>${given ? `${esc(tr("Consent given by"))} ${esc(k.by)} (${esc(tr(k.method))}), ${esc(String(k.givenAt).slice(0, 10))}` : k ? `${esc(tr("Consent withdrawn"))} ${esc(String(k.withdrawnAt || "").slice(0, 10))}` : esc(tr("No consent recorded"))}</small></div>
        ${given ? `<button class="btn btn-outline btn-sm con-wd" data-id="${esc(c.id)}" data-name="${esc(c.name)}">Withdraw</button>` : ""}</div>
        ${given ? "" : `<form class="con-form" data-id="${esc(c.id)}" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          <input class="input" name="by" placeholder="${esc(tr("Parent or guardian name"))}" aria-label="${esc(tr("Parent or guardian name"))}" style="flex:1 1 150px;">
          <select class="select" name="method" aria-label="${esc(tr("How was consent given?"))}" style="flex:0 1 130px;"><option value="verbal">${esc(tr("verbal"))}</option><option value="signed">${esc(tr("signed"))}</option><option value="thumbprint">${esc(tr("thumbprint"))}</option></select>
          <button class="btn btn-dark btn-sm" type="submit">Record consent</button></form>`}
      </div>`;
    };
    openModal(`<div class="row-between"><strong style="font-size:14px;">Parent consent for activity photos</strong>${FIN.closeBtn}</div>
      <div class="fin-note" style="margin:6px 0 10px;">Ask the parent or guardian. Explain that photos of classroom activities stay on this phone, are not shared, and that they can withdraw at any time. Withdrawing deletes every photo their child is tagged in.</div>
      <div id="con-err"></div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:60vh;overflow:auto;">${kids.map(row).join("")}</div>`);
    document.querySelectorAll(".con-form").forEach((f) => (f.onsubmit = async (e) => {
      e.preventDefault();
      const res = await api("POST", `/api/media/consents/${f.dataset.id}`, { by: f.by.value, method: f.method.value });
      if (res.ok) { showToast(tr("Consent recorded")); consents(box); FIN.mediaCard(box); } else $("#con-err").innerHTML = errBox(tr(res.json.error || "Not saved."));
    }));
    document.querySelectorAll(".con-wd").forEach((b) => (b.onclick = async () => {
      if (!confirm(`${tr("Withdraw consent for")} ${b.dataset.name}? ${tr("Every photo this child is tagged in will be deleted from this phone. This cannot be undone.")}`)) return;
      const res = await api("POST", `/api/media/consents/${b.dataset.id}/withdraw`, {});
      if (res.ok) { showToast(`${tr("Consent withdrawn. Photos deleted:")} ${res.json.deleted}`); consents(box); FIN.mediaCard(box); } else $("#con-err").innerHTML = errBox(tr(res.json.error || "Not saved."));
    }));
  }
})();
