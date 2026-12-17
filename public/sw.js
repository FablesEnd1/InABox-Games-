// InABox Games app service worker.
// - Lets Chrome and ChromeOS install the site as an app.
// - Serves offline game packs (files under /offline/) from Cache Storage.
// - When the device is offline, opening the app shows the saved copy of the site.
// Nothing else is intercepted, so games, saves and the site's isolation headers
// behave exactly as in a normal tab while online.
const SHELL_CACHE = "inabox-offline-shell";
const PACK_PREFIX = "inabox-offline-pack-";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

async function fromPacks(request) {
  const names = (await caches.keys()).filter(name => name.startsWith(PACK_PREFIX));
  for (const name of names) {
    const hit = await (await caches.open(name)).match(request, { ignoreSearch: true });
    if (hit) return hit;
  }
  return null;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/offline/") && url.pathname !== "/offline/README.md") {
    event.respondWith(fromPacks(request).then(hit => hit || fetch(request)));
    return;
  }

  if (request.mode === "navigate" && self.navigator && self.navigator.onLine === false) {
    event.respondWith(
      fetch(request).catch(async () => (await (await caches.open(SHELL_CACHE)).match("/")) ||
        new Response("<!doctype html><meta charset=utf-8><title>Offline</title><body style='font:16px system-ui;background:#0a0f17;color:#e6ebf2;display:grid;place-items:center;height:100vh;margin:0'><p>You're offline. Open the app once while online, then download a pack in Settings → Offline games.</p>",
          { headers: { "Content-Type": "text/html; charset=utf-8" } }))
    );
  }
});
