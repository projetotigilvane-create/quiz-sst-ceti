// Guarda só a "casca" do app para abrir rápido e offline.
// Os dados (notas, turma) sempre vêm do servidor, nunca do cache.
const CACHE = "sst-quiz-v1";
const SHELL = ["./", "index.html", "manifest.webmanifest", "gabarito-comentado.pdf",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "qrcode.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // n8n: direto na rede
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html")))
  );
});
