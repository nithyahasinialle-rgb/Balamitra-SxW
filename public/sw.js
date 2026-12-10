/* Service worker: caches the app shell so Balamitra opens with no connection. It never caches /api responses
   (patient data stays in the app's own IndexedDB store, which is cleared on sign-out). */
const CACHE = "balamitra-shell-v5";
const SHELL = ["/", "/index.html", "/styles.css", "/finale.css", "/finale-core.js", "/app.js", "/finale.js", "/finale-screens.js", "/finale-media.js", "/i18n.js", "/locales/en.js", "/locales/te.js", "/locales/hi.js", "/locales/mr.js", "/locales/kn.js", "/balamitra_logo.png", "/manifest.webmanifest"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request).then((m) => m || caches.match("/index.html"))));
});
