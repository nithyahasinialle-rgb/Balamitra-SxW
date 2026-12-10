/**
 * Balamitra's one translation engine, for all five interface languages (en, te, hi, mr, kn).
 *
 * Text lives in public/locales/<lang>.js. Every screen builds its HTML in English source text; this engine shows it in
 * the chosen language by translating text nodes and the placeholder / aria-label / title attributes as they appear.
 * It remembers each node's English, so switching language re-translates the screen in place: the screen, any open
 * dialog and anything typed into a form stay exactly as they are.
 *
 * Names, numbers, dates and measurements inside a sentence are kept as they are (patterns capture them). Text inside
 * inputs and textareas, and anything marked data-noi18n, is never touched. Missing text falls back to English.
 *
 * API: BMI18N.setLang(l), BMI18N.lang(), BMI18N.tr(text, l), BMI18N.refresh(), L(text) for code that builds strings
 * outside the page (confirm dialogs, spoken prompts), BMI18N.key(name) for the named strings, BMI18N.missing() lists
 * English text seen on screen without a translation (for translators).
 */
(function () {
  const LANGS = ["en", "te", "hi", "mr", "kn"];
  const STORE_KEY = "balamitra-lang";
  const LOC = window.BM_LOCALES || {};
  const EN = LOC.en || { keys: {}, patterns: [] };

  // Per language: English -> translation, from the messages and from the named keys (en.keys[k] -> l.keys[k]).
  const DICT = {};
  for (const l of LANGS) {
    if (l === "en" || !LOC[l]) continue;
    const d = new Map();
    for (const k of Object.keys(EN.keys || {})) { const v = (LOC[l].keys || {})[k]; if (v && EN.keys[k]) d.set(EN.keys[k], v); }
    for (const [en, v] of Object.entries(LOC[l].messages || {})) if (v) d.set(en, v);
    DICT[l] = d;
  }

  let current = "en";
  try { const saved = localStorage.getItem(STORE_KEY); if (LANGS.includes(saved)) current = saved; } catch (e) {}
  const cur = () => current;

  function exact(s, l) {
    const d = DICT[l]; if (!d) return null;
    const v = d.get(s); if (v) return v;
    if (s.endsWith(":")) { const w = d.get(s.slice(0, -1)); if (w) return w + ":"; }
    if (s.endsWith(".")) { const w = d.get(s.slice(0, -1)); if (w && !/[.।]$/.test(w)) return w + (l === "hi" || l === "mr" ? "।" : "."); }
    const cap = s.charAt(0).toUpperCase() + s.slice(1); if (cap !== s) { const c = d.get(cap); if (c) return c; }
    return null;
  }
  const missing = new Set();
  function tr(s, l) {
    if (s == null) return s;
    const str = String(s); l = l || current;
    if (!str.trim() || l === "en" || !DICT[l]) return str;
    const hit = exact(str, l); if (hit) return hit;
    const pats = (LOC[l] && LOC[l].patterns) || {};
    for (const re of EN.patterns || []) {
      const m = str.match(re); if (!m) continue;
      const t = pats[re.source];
      if (!t) break; // a known sentence shape with no translation yet: keep English
      if (typeof t === "function") return t(m, (x) => tr(x, l));
      return t.replace(/([$@%])(\d)/g, (x, k, i) => { const v = m[i] || ""; return k === "$" ? v : k === "@" ? tr(v, l) : v.split(", ").map((p) => tr(p, l)).join(", "); });
    }
    // a plain list such as "Hot cooked meal, Egg, Milk": translated only when every part is a known phrase
    if (str.includes(", ")) { const parts = str.split(", ").map((p) => exact(p, l)); if (parts.every(Boolean)) return parts.join(", "); }
    // text already in an Indian script (names typed in Telugu, server text sent in the chosen language) is not missing
    if (/[A-Za-z]{3}/.test(str) && !/[\u0900-\u0DFF]/.test(str) && str.length < 300) missing.add(str);
    return str;
  }

  // ---------- page watcher ----------
  const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "CODE", "PRE", "SELECT"]);
  const ATTRS = ["placeholder", "aria-label", "title"];
  const textOrig = new WeakMap(); // text node -> { en, out }
  const attrOrig = new WeakMap(); // element -> { attr: { en, out } }
  let busy = false; // our own writes must not be re-read as new English

  function textNode(n, l) {
    const raw = n.nodeValue; if (raw == null) return;
    const rec = textOrig.get(n);
    const en = rec && raw === rec.out ? rec.en : raw;
    if (!/[A-Za-z]/.test(en)) return;
    const lead = en.match(/^\s*/)[0], trail = en.match(/\s*$/)[0], core = en.trim();
    const out = l === "en" ? en : lead + tr(core, l) + trail;
    if (out !== raw) n.nodeValue = out;
    if (out !== en) textOrig.set(n, { en, out }); else textOrig.delete(n);
  }
  function el(e, l) {
    if (!e.getAttribute || (e.closest && e.closest("[data-noi18n]"))) return;
    let recs = attrOrig.get(e);
    for (const a of ATTRS) {
      const raw = e.getAttribute(a); if (raw == null) continue;
      const rec = recs && recs[a];
      const en = rec && raw === rec.out ? rec.en : raw;
      if (!/[A-Za-z]/.test(en)) continue;
      const out = l === "en" ? en : tr(en, l);
      if (out !== raw) e.setAttribute(a, out);
      if (out !== en) { recs = recs || {}; recs[a] = { en, out }; attrOrig.set(e, recs); } else if (recs) delete recs[a];
    }
  }
  function inSkip(n) { const p = n.nodeType === 3 ? n.parentElement : n; return !p || (p.closest && (p.closest("[data-noi18n]") || p.closest("script,style,textarea,code,pre,select"))); }
  function walk(root, l) {
    if (!root) return;
    busy = true;
    try {
      if (root.nodeType === 3) { if (!inSkip(root)) textNode(root, l); return; }
      if (root.nodeType !== 1) return;
      if (root.closest && root.closest("[data-noi18n]")) return;
      el(root, l);
      if (SKIP.has(root.tagName)) { if (root.tagName === "SELECT") root.querySelectorAll("option").forEach((o) => o.firstChild && textNode(o.firstChild, l)); return; }
      const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.nodeType === 1 && (n.hasAttribute("data-noi18n") || ["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE"].includes(n.tagName)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
      });
      let n; while ((n = w.nextNode())) { if (n.nodeType === 3) textNode(n, l); else el(n, l); }
    } finally { busy = false; }
  }
  const obs = new MutationObserver((list) => {
    if (busy) return;
    const l = current; if (l === "en") return;
    for (const m of list) {
      if (m.type === "characterData") walk(m.target, l);
      else if (m.type === "attributes") { busy = true; try { el(m.target, l); } finally { busy = false; } }
      else m.addedNodes.forEach((n) => walk(n, l));
    }
    obs.takeRecords();
  });

  function applyDocLang(l) {
    const h = document.documentElement;
    h.lang = l;
    LANGS.forEach((x) => h.classList.toggle("lang-" + x, x === l));
  }
  function setLang(l) {
    if (!LANGS.includes(l)) l = "en";
    current = l;
    try { localStorage.setItem(STORE_KEY, l); } catch (e) {}
    if (typeof appState !== "undefined" && appState) appState.lang = l;
    applyDocLang(l);
    if (document.body) walk(document.body, l);
    obs.takeRecords();
    document.dispatchEvent(new CustomEvent("balamitra:lang", { detail: { lang: l } }));
  }
  function start() {
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    setLang(current);
  }

  window.BMI18N = {
    LANGS,
    lang: cur,
    tr,
    setLang,
    refresh: () => { if (document.body) walk(document.body, current); obs.takeRecords(); },
    key: (k) => { const l = LOC[current]; return (l && l.keys && l.keys[k]) || (EN.keys || {})[k] || k; },
    name: (l) => (LOC[l] && LOC[l].name) || l,
    missing: () => [...missing]
  };
  window.L = (s) => tr(s, current);
  if (typeof appState !== "undefined" && appState) appState.lang = current;
  applyDocLang(current);
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
