/* Wander Venture – service worker (PWA)
   - Pre-caches the app shell so the site opens quickly and shows an offline page when there is no network.
   - Pages: network-first (visitors always get fresh content when online).
   - Same-origin static files: stale-while-revalidate.
   - Everything cross-origin (FormSubmit, Firebase, fonts, CDNs) and every non-GET request is NEVER touched,
     so enquiry submissions and the corporate portal behave exactly as before.
   Bump CACHE_VERSION on every deployment so old caches are cleaned up and updates reach installed apps. */
const CACHE_VERSION = "wv-2026-12-winter-v1";
const SHELL = [
  "/", "/index.html", "/offline.html", "/style.css", "/script.js", "/manifest.json",
  "/wv-upgrade.css", "/wv-home.css", "/wv-season.css",
  "/wv-forms.js", "/wv-modal.js", "/wv-content.js", "/wv-data.js", "/wv-home.js", "/wv-season.js",
  "/images/logo.png", "/icons/icon-192.png", "/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      Promise.all(SHELL.map((url) => cache.add(url).catch(() => null)))   // one missing file must not block install
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/__/")) return;                 // Firebase hosting helpers

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE_VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || caches.match("/offline.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      const fresh = fetch(req).then((res) => {
        if (res && res.ok && res.type === "basic") { const copy = res.clone(); caches.open(CACHE_VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || fresh;
    })
  );
});
