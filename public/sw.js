// InABox Games app service worker.
// - Lets Chrome and ChromeOS install the site as an app.
// - Serves offline game packs (files under /offline/) from Cache Storage.
// - When the device is offline, opening the app shows the saved copy of the site,
//   its styles, pictures, game list and covers, and answers game-list requests
//   from the saved list, so the home page and downloaded games work with no internet.
// While online, pages and files come straight from the internet as in a normal tab;
// saved copies are used only when the internet doesn't answer.
const SHELL_CACHE = "inabox-offline-shell";
const PACK_PREFIX = "inabox-offline-pack-";
const OFFLINE_CATALOG_KEY = new URL("/__inabox-offline-catalog", self.location.origin).href;
// id -> downloaded copy, written by the page: { "/g/2048": "/offline/under-50-mb/2048/" }
const OFFLINE_MAP_KEY = new URL("/__inabox-offline-map", self.location.origin).href;
// A "no internet" that still says online (Wi-Fi with no internet) makes requests hang.
// Give up on the network after this long when a saved copy is ready.
const NAV_TIMEOUT_MS = 8000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

function isOffline() {
  return !!(self.navigator && self.navigator.onLine === false);
}

// Some saved copies were stored from a redirected download (for example
// .../index.html -> .../). Browsers refuse to open such a copy as a page, which showed
// Chrome's "No internet" screen for downloaded games. Serve a clean copy instead.
async function clean(response) {
  if (!response || !response.redirected) return response;
  const body = await response.blob();
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

async function fromPacks(request) {
  const names = (await caches.keys()).filter(name => name.startsWith(PACK_PREFIX));
  for (const name of names) {
    const hit = await (await caches.open(name)).match(request, { ignoreSearch: true });
    if (hit) return clean(hit);
  }
  return null;
}

// Games played online (not downloaded) load their small files from the game's
// bundle files (see tools/offline-bundle.js and /offline-bundles.json): a few
// requests instead of hundreds, which made games with many files load slowly.
// Bundles are held in memory for the last few games played; anything not in a
// bundle, or any trouble reading one, goes to the network as before.
const BUNDLE_INDEX_URL = "/offline-bundles.json";
const BUNDLE_BIG = 4 * 1024 * 1024;   // bundles over this start in the background
const BUNDLE_GAMES = 3;               // games whose bundles stay in memory
let bundleIndex = null;               // Promise<{ entry: [bundle paths] }>
const playGames = new Map();          // entry -> Promise<Map(path key -> { bundle, at, bytes, type })>
const playBundles = new Map();        // bundle path -> { promise, buf, size }
const pathKey = p => { try { return p.split("/").map(decodeURIComponent).join("/"); } catch (_) { return p; } };

function loadBundleIndex() {
  if (!bundleIndex) {
    bundleIndex = fetch(BUNDLE_INDEX_URL).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    bundleIndex.then(i => { if (!i || !Object.keys(i).length) setTimeout(() => { bundleIndex = null; }, 60000); });
  }
  return bundleIndex;
}
// Reads the list of files in a bundle from its start, with a range request.
async function bundleHead(path) {
  let size = 65536;
  for (let tries = 0; tries < 3; tries++) {
    const r = await fetch(path, { headers: { Range: "bytes=0-" + (size - 1) } });
    if (r.status !== 206 && r.status !== 200) return null;
    const buf = await r.arrayBuffer();
    if (buf.byteLength < 8 || new TextDecoder().decode(new Uint8Array(buf, 0, 4)) !== "IBX1") return null;
    const length = new DataView(buf).getUint32(4, true);
    if (8 + length > buf.byteLength) {
      if (r.status === 200) return null;
      size = 8 + length; continue;
    }
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, length)));
    return { files: Array.isArray(head && head.files) ? head.files : [], start: 8 + length };
  }
  return null;
}
function playGame(entry, paths) {
  let game = playGames.get(entry);
  if (game) { playGames.delete(entry); playGames.set(entry, game); return game; }
  game = (async () => {
    const map = new Map();
    await Promise.all(paths.map(async (bundle, order) => {
      const head = await bundleHead(bundle).catch(() => null);
      if (!head) return;
      let at = head.start;
      for (const [rel, bytes, type] of head.files) {
        const key = pathKey(entry + rel);
        if (!map.has(key)) map.set(key, { bundle, at, bytes, type, end: 0 });
        at += bytes;
      }
      playBundles.set(bundle, playBundles.get(bundle) || { promise: null, size: at });
    }));
    return map;
  })();
  playGames.set(entry, game);
  // Forget the bundles of games played longest ago.
  while (playGames.size > BUNDLE_GAMES) {
    const old = playGames.keys().next().value;
    playGames.delete(old);
    for (const b of playBundles.keys()) if (b.startsWith(old)) playBundles.delete(b);
  }
  return game;
}
function bundleBytes(bundle) {
  const b = playBundles.get(bundle);
  if (!b) return null;
  if (!b.promise) {
    b.promise = fetch(bundle).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)
      .then(buf => { b.buf = buf; if (!buf) b.promise = null; return buf; });
  }
  return b;
}
async function fromPlayBundle(request, url) {
  if (request.headers.has("range")) return null;
  const index = await loadBundleIndex();
  const entry = Object.keys(index).find(e => url.pathname.startsWith(e) || pathKey(url.pathname).startsWith(pathKey(e)));
  if (!entry || !Array.isArray(index[entry]) || !index[entry].length) return null;
  const file = (await playGame(entry, index[entry])).get(pathKey(url.pathname));
  if (!file) return null;
  const b = bundleBytes(file.bundle);
  if (!b) return null;
  // The first file wanted from a big bundle doesn't wait for all of it.
  if (!b.buf && (b.size || 0) > BUNDLE_BIG && !b.waited) { b.waited = true; return null; }
  const buf = b.buf || await b.promise;
  if (!buf || file.at + file.bytes > buf.byteLength) return null;
  return new Response(buf.slice(file.at, file.at + file.bytes), {
    headers: { "Content-Type": String(file.type || "application/octet-stream"), "Content-Length": String(file.bytes), "Cache-Control": "public, max-age=86400" },
  });
}

async function fetchWithTimeout(request, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try { return await fetch(request, { signal: controller.signal }); }
  finally { clearTimeout(timer); }
}

async function downloadedCopyFor(pathname) {
  try {
    const hit = await (await caches.open(SHELL_CACHE)).match(OFFLINE_MAP_KEY);
    if (!hit) return "";
    const map = await hit.json();
    const entry = map && map[pathname.replace(/\/+$/, "")];
    return typeof entry === "string" && entry.startsWith("/offline/") ? entry : "";
  } catch (_) { return ""; }
}

function gameOfflinePage() {
  return new Response("<!doctype html><meta charset=utf-8><title>No internet</title><body style='font:16px system-ui;background:#0a0f17;color:#e6ebf2;display:grid;place-items:center;height:100vh;margin:0;text-align:center;padding:20px;box-sizing:border-box'><div><p style='font-size:20px;margin:0 0 8px'>This game needs the internet</p><p style='opacity:.75;margin:0'>It isn't downloaded on this device. Connect to the internet, or pick a downloaded game.</p></div>",
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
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
  return clean(await cache.match(request, { ignoreSearch: true }));
}
// Pictures from other websites are matched by their full address: many covers share
// one address and differ only after "?" (for example Google's image links), and
// ignoring that part showed the same cover on every downloaded game.
async function pictureFromShell(request) {
  const cache = await caches.open(SHELL_CACHE);
  return clean(await cache.match(request));
}

// Downloaded games run on this site's own address, so a game that clears its storage
// (localStorage.clear(), deleting every cache or database) also wiped the site's
// list of downloaded games and the downloads themselves. This runs first in every
// downloaded game page and keeps the site's own data ("inabox_" keys, "inabox-"
// caches and databases) out of the game's reach.
const GAME_GUARD = "<script id=\"__inaboxGuard\">(function(){try{var P=Storage.prototype,C=P.clear,K=P.key,R=P.removeItem;" +
  "P.clear=function(){for(var i=this.length-1;i>=0;i--){var k=K.call(this,i);if(k!==null&&k.indexOf(\"inabox_\")!==0)R.call(this,k)}};" +
  "P.removeItem=function(k){if(String(k).indexOf(\"inabox_\")===0)return;return R.apply(this,arguments)};" +
  "if(self.CacheStorage){var D=CacheStorage.prototype[\"delete\"];CacheStorage.prototype[\"delete\"]=function(n){if(/^inabox-/.test(String(n)))return Promise.resolve(false);return D.apply(this,arguments)}}" +
  "if(self.IDBFactory){var F=IDBFactory.prototype,X=F.deleteDatabase;F.deleteDatabase=function(n){if(/^inabox-/.test(String(n)))n=\"__inabox_protected_no_op__\";return X.apply(this,[n].concat([].slice.call(arguments,1)))}}" +
  "}catch(e){}})();</script>" +
  // On-screen buttons, controllers and changed keys reach the game through this.
  "<script src=\"/game-keys.js\"></script>";
async function guarded(response) {
  if (!response || !/text\/html/i.test(response.headers.get("Content-Type") || "")) return response;
  const html = await response.text();
  if (html.includes("__inaboxGuard")) return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
  const m = /<head[^>]*>/i.exec(html) || /<html[^>]*>/i.exec(html);
  const at = m ? m.index + m[0].length : 0;
  const headers = new Headers(response.headers); headers.delete("Content-Length");
  return new Response(html.slice(0, at) + GAME_GUARD + html.slice(at), { status: response.status, statusText: response.statusText, headers });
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
        const hit = await pictureFromShell(request);
        if (hit) return hit;
      }
      try { return await fetch(request); }
      catch (_) { return (await pictureFromShell(request)) || new Response("", { status: 504 }); }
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
      if (hit) hit = await clean(hit);
      if (!hit) hit = await fromParts(url.pathname);
      if (hit) return guarded(hit);
      if (!isOffline()) {
        const bundled = await fromPlayBundle(request, url).catch(() => null);
        if (bundled) return bundled;
      }
      try { return await fetch(request); }
      catch (_) { return new Response("This game is not downloaded in any pack on this device.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
    })());
    return;
  }

  // Pages: the internet first. With no internet (or a connection that hangs), the home
  // page opens the saved copy of the site, a game opens its downloaded copy, and a game
  // that isn't downloaded shows a short message instead of the whole site inside it.
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const isGame = url.pathname.startsWith("/g/");
      const inFrame = request.destination === "iframe" || request.destination === "frame";
      const shell = await caches.open(SHELL_CACHE);
      const copy = isGame ? await downloadedCopyFor(url.pathname) : "";
      const saved = !isGame && !inFrame ? await shell.match("/", { ignoreSearch: true }) : null;
      const fallback = async () => {
        if (copy) return Response.redirect(new URL(copy, self.location.origin).href, 302);
        if (isGame || inFrame) return gameOfflinePage();
        return (await clean(saved)) || offlinePage();
      };
      const hasFallback = !!(copy || saved);
      if (isOffline() && hasFallback) return fallback();
      try {
        const response = await (hasFallback ? fetchWithTimeout(request, NAV_TIMEOUT_MS) : fetch(request));
        if (response.status >= 500 && hasFallback) return fallback();
        // Keep the saved home page fresh after every online visit.
        if (!isGame && !inFrame && (url.pathname === "/" || url.pathname === "/index.html") && response.ok && response.type === "basic") {
          const copyToSave = response.clone();
          event.waitUntil((async () => {
            try { await shell.put("/", new Response(await copyToSave.blob(), { status: 200, headers: copyToSave.headers })); } catch (_) {}
          })());
        }
        return response;
      } catch (_) {
        return fallback();
      }
    })());
    return;
  }

  // Saved site files (styles, themes, icons, pack list): the internet first, the saved
  // copy when there is no internet, even if the device still says it is online.
  // Online game files and save requests are left alone.
  if (url.pathname.startsWith("/g/") || url.pathname.startsWith("/__") || request.headers.has("range")) {
    if (!isOffline()) return;
  }
  event.respondWith((async () => {
    if (isOffline()) {
      const hit = await fromShell(request);
      if (hit) return hit;
    }
    const saved = await fromShell(request);
    try {
      const response = await (saved ? fetchWithTimeout(request, NAV_TIMEOUT_MS) : fetch(request));
      if (saved && response.status >= 500) return saved;
      return response;
    } catch (error) {
      if (saved) return saved;
      throw error;
    }
  })());
});
