// IceGuard bolti app – a felület offline is megnyílik (a levelet úgyis a levelező küldi, ha lesz térerő)
const CACHE = "igbolt-1";
const FAJLOK = ["./", "index.html", "app.js?v=1", "style.css?v=1", "manifest.webmanifest", "ikon-192.png", "apple-touch-icon.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FAJLOK)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x))))
  .then(() => self.clients.claim())));
// hálózat előbb (frissítés), ha nincs: a mentett példány
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then(r => {
    const m = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, m));
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: false}).then(r => r || caches.match("index.html"))));
});
