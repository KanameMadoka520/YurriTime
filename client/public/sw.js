const CACHE_VERSION = "yurritime-shell-v1";
const APP_SHELL_URLS = [
  "/",
  "/manifest.webmanifest",
  "/icons/yurritime.svg",
  "/icons/yurritime-maskable.svg",
  "/icons/yurritime-192.png",
  "/icons/yurritime-512.png",
  "/icons/apple-touch-icon.png",
];
const CACHEABLE_EXTENSIONS = [
  ".css",
  ".js",
  ".html",
  ".svg",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".woff",
  ".woff2",
  ".webmanifest",
];
const BYPASS_PREFIXES = [
  "/api/",
  "/uploads/",
  "/__manus__/",
  "/oauth/",
  "/auth/",
  "/backups/",
];

function isSameOrigin(url) {
  return url.origin === self.location.origin;
}

function shouldBypassCache(url) {
  return BYPASS_PREFIXES.some(prefix => url.pathname.startsWith(prefix));
}

function isCacheableAppShellRequest(request) {
  if (request.method !== "GET") return false;

  const url = new URL(request.url);
  if (!isSameOrigin(url)) return false;
  if (shouldBypassCache(url)) return false;
  if (request.mode === "navigate") return true;
  if (url.pathname === "/" || url.pathname === "/index.html") return true;

  return CACHEABLE_EXTENSIONS.some(extension =>
    url.pathname.endsWith(extension)
  );
}

self.addEventListener("install", event => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then(cache => cache.addAll(APP_SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key !== CACHE_VERSION)
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (!isCacheableAppShellRequest(event.request)) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then(cache => {
            cache.put("/", copy);
          });
          return response;
        })
        .catch(() => caches.match("/") || caches.match("/index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      return fetch(event.request).then(response => {
        if (!response || response.status !== 200 || response.type !== "basic") {
          return response;
        }

        const copy = response.clone();
        caches.open(CACHE_VERSION).then(cache => {
          cache.put(event.request, copy);
        });
        return response;
      });
    })
  );
});
