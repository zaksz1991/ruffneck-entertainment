const CACHE_NAME = "ruffneck-kano-run-v1";
const PRECACHE_URLS = ["/", "/kano-run", "/manifest.json", "/icon-192.png", "/icon-512.png"];
const OFFLINE_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Offline | Kano Run</title><style>body{margin:0;font-family:system-ui,sans-serif;background:#0b0f19;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:1.5rem}.box{max-width:420px;background:#131b2e;border:1px solid #1e293b;border-radius:14px;padding:2rem 1.5rem}h1{color:#f59e0b;font-size:1.5rem}p{color:#94a3b8;line-height:1.6}button{background:#f59e0b;color:#0b0f19;border:none;padding:.75rem 1.4rem;font-weight:700;border-radius:8px;cursor:pointer;min-height:44px}</style></head><body><div class="box"><h1>You're Offline</h1><p>Kano Run needs a connection to load the live game. Check data or Wi-Fi and retry.</p><button onclick="location.reload()">Retry Connection</button></div></body></html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        PRECACHE_URLS.map((url) =>
          cache.add(url).catch(() => undefined)
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return response;
        })
        .catch(() =>
          caches.match(event.request).then(
            (cached) =>
              cached ||
              new Response(OFFLINE_HTML, {
                headers: { "Content-Type": "text/html; charset=utf-8" }
              })
          )
        )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return response;
        })
    )
  );
});
