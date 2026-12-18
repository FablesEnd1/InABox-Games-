// InABox Games app service worker.
// - Lets Chrome and ChromeOS install the site as an app.
// - Serves offline game packs (files under /offline/) from Cache Storage.
// - When the device is offline, opening the app shows the saved copy of the site,
//   its styles, pictures, game list and covers, and answers game-list requests
//   from the saved list, so the home page and downloaded games work with no internet.
// Nothing else is intercepted, so games, saves and the site's isolation headers
// behave exactly as in a normal tab while online.
const SHELL_CACHE = "inabox-offline-shell";
const PACK_PREFIX = "inabox-offline-pack-";
const OFFLINE_CATALOG_KEY = new URL("/__inabox-offline-catalog", self.location.origin).href;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

function isOffline() {
  return !!(self.navigator && self.navigator.onLine === false);
}

async function fromPacks(request) {
  const names = (await caches.keys()).filter(name => name.startsWith(PACK_PREFIX));
  for (const name of names) {
    const hit = await (await caches.open(name)).match(request, { ignoreSearch: true });
    if (hit) return hit;
  }
  return null;
}

// Files above the 25 MiB upload limit are stored as .part000, .part001, ...
// Joins them back into one response when the original file is requested.
async function fromParts(pathname) {
  const names = (await caches.keys()).filter(name => name.startsWith(PACK_PREFIX));
  let found = null;
  for (const name of names) {
    const cache = await caches.open(name);
    const first = await cache.match(pathname + ".part000", { ignoreSearch: true });
    if (first) { found = { cache, first }; break; }
  }
  if (!found) return null;
  const ext = (pathname.split(".").pop() || "").toLowerCase();
  const types = { wasm: "application/wasm", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", ogg: "audio/ogg", js: "text/javascript; charset=utf-8", json: "application/json", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", swf: "application/x-shockwave-flash" };
  const blobs = [];
  let i = 0;
  while (true) {
    const part = i === 0 ? found.first : await found.cache.match(pathname + ".part" + String(i).padStart(3, "0"), { ignoreSearch: true });
    if (!part) break;
    blobs.push(await part.blob());
    i++;
  }
  const body = new Blob(blobs);
  return new Response(body, { headers: { "Content-Type": types[ext] || "application/octet-stream", "Content-Length": String(body.size) } });
}

async function fromShell(request) {
  const cache = await caches.open(SHELL_CACHE);
  return cache.match(request, { ignoreSearch: true });
}

function offlinePage() {
  return new Response("<!doctype html><meta charset=utf-8><title>Offline</title><body style='font:16px system-ui;background:#0a0f17;color:#e6ebf2;display:grid;place-items:center;height:100vh;margin:0'><p>You're offline. Open the app once while online, then download a pack in Settings → Offline games.</p>",
    { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

async function cachedCatalogOr(request, method) {
  if (method === "getGames") {
    const cache = await caches.open(SHELL_CACHE);
    const hit = await cache.match(OFFLINE_CATALOG_KEY);
    if (hit) return hit;
    return new Response(JSON.stringify({ ok: false, error: "The game list is not saved on this device yet. Open the site online and download an offline pack." }),
      { status: 503, headers: { "Content-Type": "application/json; charset=utf-8" } });
  }
  return new Response(JSON.stringify({ ok: false, error: "You're offline. Connect to the internet to do this." }),
    { status: 503, headers: { "Content-Type": "application/json; charset=utf-8" } });
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  // Game list and other site API calls: online first, saved game list when offline.
  if (url.origin === self.location.origin && url.pathname === "/__inabox_api") {
    if (request.method !== "POST") return;
    event.respondWith((async () => {
      let method = "";
      try { method = String(JSON.parse(await request.clone().text()).method || ""); } catch (_) {}
      try { return await fetch(request); }
      catch (_) { return cachedCatalogOr(request, method); }
    })());
    return;
  }

  // Game covers and other site pictures hosted on other websites: only when
  // offline. Online they load straight from their sites, because passing them
  // through here made some covers fail to load.
  if (url.origin !== self.location.origin) {
    if (request.method !== "GET" || request.destination !== "image" || !isOffline()) return;
    event.respondWith((async () => {
      if (isOffline()) {
        const hit = await fromShell(request);
        if (hit) return hit;
      }
      try { return await fetch(request); }
      catch (_) { return (await fromShell(request)) || new Response("", { status: 504 }); }
    })());
    return;
  }

  if (request.method !== "GET") return;

  // Downloaded game files are served from the pack caches.
  if (url.pathname.startsWith("/offline/") && url.pathname !== "/offline/README.md") {
    event.respondWith((async () => {
      let hit = await fromPacks(request);
      if (!hit) {
        // Games are opened at /offline/<pack>/<game>/ ; serve the cached index.html.
        const dir = await fromPacks(new Request(url.pathname, { method: "GET" }));
        if (dir) hit = dir;
      }
      if (!hit && (url.pathname.endsWith("/") || !/\.[^/]+$/.test(url.pathname))) {
        // Also accept /offline/<pack>/<game> and /offline/<pack>/<game>/index.html forms.
        const indexUrl = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname + "/index.html";
        const viaDir = await caches.match(new Request(indexUrl, { method: "GET" }), { ignoreSearch: true });
        if (viaDir) hit = viaDir;
        else {
          for (const name of (await caches.keys()).filter(n => n.startsWith(PACK_PREFIX))) {
            const m = await (await caches.open(name)).match(indexUrl, { ignoreSearch: true });
            if (m) { hit = m; break; }
          }
        }
      }
      if (!hit) hit = await fromParts(url.pathname);
      if (hit) return hit;
      try { return await fetch(request); }
      catch (_) { return new Response("This game is not downloaded in any pack on this device.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
    })());
    return;
  }

  // Opening the app while offline shows the saved copy of the site.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.open(SHELL_CACHE)).match("/", { ignoreSearch: true }) || offlinePage())
    );
    return;
  }

  // Offline: serve the saved site files (styles, themes, icons, pack list) from the shell cache.
  if (isOffline()) {
    event.respondWith((async () => {
      const hit = await fromShell(request);
      if (hit) return hit;
      try { return await fetch(request); }
      catch (_) { return new Response("", { status: 504 }); }
    })());
  }
});
