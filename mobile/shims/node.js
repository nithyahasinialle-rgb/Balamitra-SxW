/**
 * Stand-ins for the few Node built-ins the server code uses (fs, path, crypto, process, Buffer),
 * so it runs inside the app's WebView.
 *
 * Records: the server code saves its whole store as one JSON document (src/store.js, DATA_FILE). Here that save is
 * split into rows and only the collections that changed are written:
 *  - in the Android app, to the on-device SQLite database (window.BalamitraAndroid.dbLoad/dbSave, LocalDb.java);
 *  - in a plain browser (for testing), to localStorage in the same row format.
 * Lists are stored in chunks of 200 records ("children#0"), lookup tables one entry per row ("visualImages/<id>"),
 * anything else whole ("ops="). Records saved by version 1.1.0 (a JSON file) are migrated once.
 */
const DATA_NAME = "balamitra.json";
const CHUNK = 200;

const A = typeof window !== "undefined" && window.BalamitraAndroid && typeof window.BalamitraAndroid.dbLoad === "function" ? window.BalamitraAndroid : null;
const backend = A
  ? { load: () => A.dbLoad() || "", save: (payload) => A.dbSave(payload), legacy: () => (A.legacyData ? A.legacyData() || "" : ""), migrated: () => A.legacyMigrated && A.legacyMigrated() }
  : {
      load: () => localStorage.getItem("balamitra-rows") || "",
      save: (payload) => {
        const rows = JSON.parse(localStorage.getItem("balamitra-rows") || "[]");
        const p = JSON.parse(payload);
        const keep = rows.filter((r) => !(r[1] in p));
        Object.keys(p).forEach((c) => p[c].forEach(([k, d]) => keep.push([k, c, JSON.parse(d)])));
        localStorage.setItem("balamitra-rows", JSON.stringify(keep));
        return true;
      },
      legacy: () => localStorage.getItem("balamitra-db") || "",
      migrated: () => localStorage.removeItem("balamitra-db")
    };

function toRows(name, value) {
  if (Array.isArray(value)) {
    const rows = [];
    for (let i = 0; i < value.length || i === 0; i += CHUNK) rows.push([`${name}#${String(i / CHUNK).padStart(5, "0")}`, JSON.stringify(value.slice(i, i + CHUNK))]);
    return rows;
  }
  if (value && typeof value === "object" && Object.keys(value).length) return Object.keys(value).map((k) => [`${name}/${k}`, JSON.stringify(value[k])]);
  return [[`${name}=`, JSON.stringify(value === undefined ? null : value)]];
}
function fromRows(rows) {
  const out = {};
  const sorted = rows.slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  for (const [key, coll, data] of sorted) {
    const rest = key.slice(coll.length);
    if (rest[0] === "#") out[coll] = (out[coll] || []).concat(data);
    else if (rest[0] === "/") { out[coll] = out[coll] && !Array.isArray(out[coll]) ? out[coll] : {}; out[coll][rest.slice(1)] = data; }
    else out[coll] = data;
  }
  return out;
}

const last = {}; // collection -> the rows last written, as text
let migrating = false;
const storage = {
  read() {
    const raw = backend.load();
    if (raw) {
      const doc = fromRows(JSON.parse(raw));
      Object.keys(doc).forEach((c) => (last[c] = JSON.stringify(toRows(c, doc[c]))));
      return JSON.stringify(doc);
    }
    const legacy = backend.legacy();
    if (legacy) { migrating = true; return legacy; }
    return null;
  },
  write(text) {
    const doc = JSON.parse(text);
    const payload = {};
    for (const c of Object.keys(doc)) {
      const rows = toRows(c, doc[c]);
      const s = JSON.stringify(rows);
      if (last[c] !== s) payload[c] = rows;
    }
    if (!Object.keys(payload).length) return;
    if (backend.save(JSON.stringify(payload)) === false) { console.warn("Saving to the on-device database failed."); return; }
    Object.keys(payload).forEach((c) => (last[c] = JSON.stringify(payload[c])));
    if (migrating) { migrating = false; backend.migrated(); }
  }
};

let pending = null;
let loaded; // the first load, read once
const isData = (f) => typeof f === "string" && (f === DATA_NAME || f === DATA_NAME + ".tmp");
const fs = {
  existsSync: (f) => { if (!isData(f)) return false; if (loaded === undefined) loaded = storage.read(); return !!loaded; },
  readFileSync: (f) => { if (!isData(f)) throw new Error("ENOENT " + f); const t = loaded !== undefined ? loaded : storage.read(); loaded = undefined; return t; },
  writeFileSync: (f, s) => { if (!isData(f)) throw new Error("EACCES " + f); if (f.endsWith(".tmp")) pending = s; else storage.write(s); },
  renameSync: () => { if (pending != null) { storage.write(pending); pending = null; } },
  mkdirSync: () => {}
};

const path = {
  join: (...p) => p.filter(Boolean).join("/").replace(/\/+/g, "/"),
  dirname: (p) => String(p).split("/").slice(0, -1).join("/") || ".",
  resolve: (...p) => p.join("/")
};

// ---- SHA-256 (synchronous; WebCrypto is async only) ----
const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
function sha256(bytes) {
  const l = bytes.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n);
  m.set(bytes); m[l] = 0x80;
  const dv = new DataView(m.buffer); dv.setUint32(n - 4, l * 8); dv.setUint32(n - 8, Math.floor(l / 0x20000000));
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const W = new Uint32Array(64);
  const r = (x, s) => (x >>> s) | (x << (32 - s));
  for (let o = 0; o < n; o += 64) {
    for (let t = 0; t < 16; t++) W[t] = dv.getUint32(o + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = r(W[t - 15], 7) ^ r(W[t - 15], 18) ^ (W[t - 15] >>> 3), s1 = r(W[t - 2], 17) ^ r(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + W[t]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  const out = new Uint8Array(32); const ov = new DataView(out.buffer);
  H.forEach((v, i) => ov.setUint32(i * 4, v));
  return out;
}

const hex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
const withHex = (u8) => { u8.toString = (enc) => (enc === "hex" ? hex(u8) : new TextDecoder().decode(u8)); return u8; };
const utf8 = (s) => new TextEncoder().encode(String(s));

const crypto = {
  randomBytes: (n) => withHex(window.crypto.getRandomValues(new Uint8Array(n))),
  /** On-device password hash: iterated, salted SHA-256 (the server build uses scrypt). */
  scryptSync: (pw, salt, len) => {
    let h = sha256(utf8(salt + "\u0000" + pw));
    for (let i = 0; i < 2000; i++) { const x = new Uint8Array(h.length + 16); x.set(h); x.set(utf8(String(salt)).slice(0, 16), h.length); h = sha256(x); }
    return withHex(h.slice(0, len || 32));
  },
  timingSafeEqual: (a, b) => { if (a.length !== b.length) throw new Error("length"); let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }
};

const BufferShim = {
  from: (v, enc) => {
    if (v instanceof Uint8Array) return withHex(new Uint8Array(v));
    if (enc === "hex") { const s = String(v); const u = new Uint8Array(s.length >> 1); for (let i = 0; i < u.length; i++) u[i] = parseInt(s.substr(i * 2, 2), 16); return withHex(u); }
    return withHex(utf8(v));
  }
};

const exitHandlers = [];
const processShim = {
  env: { DATA_FILE: DATA_NAME },
  on: (ev, fn) => { if (ev === "exit") exitHandlers.push(fn); return processShim; },
  exit: () => {},
  runExit: () => exitHandlers.forEach((fn) => { try { fn(); } catch (e) { console.warn(e); } })
};

module.exports = { fs, path, crypto, Buffer: BufferShim, process: processShim, sha256, needsMigration: () => migrating, toRows, fromRows };
