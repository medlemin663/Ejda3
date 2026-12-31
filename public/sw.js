const CACHE_VERSION = "timinit-shell-v2";
const SHELL = [
  "/",
  "/offline.html",
  "/manifest.webmanifest",
  "/timinit.svg",
  "/timinit-maskable.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("timinit-shell-") && key !== CACHE_VERSION)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache authentication, API, Supabase, storage, or user-specific responses.
  if (
    url.pathname.startsWith("/auth/") ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/rest/") ||
    url.pathname.startsWith("/storage/") ||
    url.pathname.startsWith("/functions/") ||
    url.pathname.startsWith("/account")
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Only cache the public root document. Do not cache authenticated route HTML.
          if (url.pathname === "/" && response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.put("/", copy)));
          }
          return response;
        })
        .catch(async () => {
          if (url.pathname === "/") {
            return (await caches.match("/")) || caches.match("/offline.html");
          }
          return caches.match("/offline.html");
        }),
    );
    return;
  }

  // Cache only same-origin build assets and public app icons. Avoid arbitrary image URLs.
  const isBuildAsset = url.pathname.startsWith("/assets/");
  const isPublicIcon =
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/timinit.svg" ||
    url.pathname === "/timinit-maskable.svg";
  if (!isBuildAsset && !isPublicIcon && url.pathname !== "/manifest.webmanifest") return;

  event.respondWith(
    caches.match(request).then(async (cached) => {
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)));
      }
      return response;
    }),
  );
});
