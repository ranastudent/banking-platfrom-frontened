// Service worker: makes the demo installable. API answers and pages with account
// data are never cached; only this site's own static files are.
const CACHE = "bank-demo-v1";
const PRECACHE = ["/offline.html", "/manifest.webmanifest", "/icons/icon-192.png"];
const MAX_ENTRIES = 40;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function fromCacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  // A missing file is answered with index.html by the host; never keep that.
  if (response.ok && !(response.headers.get("content-type") || "").includes("text/html")) {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    const assets = keys.filter((k) => new URL(k.url).pathname.startsWith("/assets/"));
    await Promise.all(assets.slice(0, Math.max(0, assets.length - MAX_ENTRIES)).map((k) => cache.delete(k)));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    // Always the newest app from the network, so a deploy shows up at once.
    event.respondWith(fetch(request).catch(() => caches.match("/offline.html")));
    return;
  }
  // Built files have a hash in their name, so a cached copy can never be stale.
  if (url.pathname.startsWith("/assets/")) event.respondWith(fromCacheFirst(request));
});
