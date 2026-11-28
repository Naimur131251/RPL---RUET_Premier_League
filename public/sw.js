/**
 * RPL service worker (Phase 11).
 *
 * Strategy:
 *  - Navigations: network-first, falling back to the cached page,
 *    then to the cached /offline page.
 *  - Static assets (/_next/static, /icons): cache-first.
 *  - Everything else (API calls to the Express server, sockets,
 *    cross-origin requests) is left completely alone — live data is
 *    never served from this cache.
 *
 * Registered by components/PwaRegister.tsx in production only.
 */
const CACHE_NAME = "rpl-cache-v1";
const OFFLINE_URL = "/offline";
const PRECACHE = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(PRECACHE);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Only same-origin GETs are handled; the Express API (another
  // origin/port) and Socket.io traffic pass straight through.
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, fresh.clone());
          return fresh;
        } catch {
          const cache = await caches.open(CACHE_NAME);
          const cachedPage = await cache.match(request);
          if (cachedPage) return cachedPage;
          const offline = await cache.match(OFFLINE_URL);
          if (offline) return offline;
          throw new Error("Offline and no fallback cached.");
        }
      })()
    );
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/")
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const hit = await cache.match(request);
        if (hit) return hit;
        const fresh = await fetch(request);
        cache.put(request, fresh.clone());
        return fresh;
      })()
    );
  }
});
