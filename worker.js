import CODE_GAMES from "./code-games.js";
import EXTRA_GAMES from "./extra-games.js";
import COVER_MAP from "./cover-map.js";

// Extra games (open-source, loaded from CDNs such as jsDelivr) run at /g/<id>
// like the converted link games, and are added to the end of the game list.
Object.keys(EXTRA_GAMES).forEach(id => { if (!CODE_GAMES[id]) CODE_GAMES[id] = EXTRA_GAMES[id]; });

const API_PATH = "/__inabox_api";

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function withCrossOriginIsolation(response) {
  const headers = new Headers(response.headers);
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Embedder-Policy", "credentialless");
  headers.set("Origin-Agent-Cluster", "?1");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

// The library page normally uses Document-Isolation-Policy: it makes the page
// (and uploaded games inside it) cross-origin isolated for SharedArrayBuffer
// without forcing linked games into temporary credentialless storage, so
// their saves persist. The cookie inabox_iso=coep (set by inabox-saves.js in
// browsers that cannot isolate this way, e.g. older Chrome) selects the
// original COOP/COEP isolation on their next visit instead.
function withLibraryIsolation(response, request) {
  const cookie = request.headers.get("Cookie") || "";
  if (/(?:^|;\s*)inabox_iso=coep(?:;|$)/.test(cookie)) return withCrossOriginIsolation(response);
  const headers = new Headers(response.headers);
  headers.delete("Cross-Origin-Opener-Policy");
  headers.delete("Cross-Origin-Embedder-Policy");
  headers.set("Document-Isolation-Policy", "isolate-and-credentialless");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Apps Script ContentService responds to POST with a redirect to a temporary
// script.googleusercontent.com URL. Handle that redirect explicitly so the
// POST is sent only once, then retrieve the temporary response as a GET.
// Fetch the raw Index.html source from Apps Script, not its HtmlService iframe wrapper.


// Provide the small google.script.run interface used by the existing page.
// This is only a JavaScript bridge; it does not alter the page's HTML or styling.
function injectAppsScriptBridge(html) {
  // The site's COEP:credentialless policy also applies to nested frames.
  // Mark only external/embedded game frames credentialless so third-party
  // games can load without changing same-origin games' normal storage.
  // (Matches the line however the page words it: it has changed over time.)
  html = html.replace(
    /\n(\s*)const needsEmbedFetch = [^\n]*game\.hasEmbed\);/,
    (line, indent) => line + '\n' +
    indent + 'const externalGameUrl = !!source && new URL(source, location.href).origin !== location.origin;\n' +
    indent + 'gamePlayerFrame.credentialless = externalGameUrl || !!code || needsEmbedFetch;\n' +
    indent + 'if (!String(gamePlayerFrame.allow).includes("cross-origin-isolated")) gamePlayerFrame.allow = [gamePlayerFrame.allow, "cross-origin-isolated"].filter(Boolean).join("; ");'
  );
  if (html.includes("window.__INABOX_APPS_SCRIPT_BRIDGE__")) return html;

  const bridge = `<script>
(function () {
  if (window.__INABOX_APPS_SCRIPT_BRIDGE__) return;
  window.__INABOX_APPS_SCRIPT_BRIDGE__ = true;
  window.google = window.google || {};
  window.google.script = window.google.script || {};

  function makeRunner() {
    var successHandler = null;
    var failureHandler = null;
    var runner = new Proxy({}, {
      get: function (_target, property) {
        if (property === "withSuccessHandler") return function (fn) {
          successHandler = typeof fn === "function" ? fn : null;
          return runner;
        };
        if (property === "withFailureHandler") return function (fn) {
          failureHandler = typeof fn === "function" ? fn : null;
          return runner;
        };
        if (property === "withUserObject") return function () { return runner; };
        if (typeof property !== "string") return undefined;

        return function () {
          var args = Array.prototype.slice.call(arguments);
          var onSuccess = successHandler;
          var onFailure = failureHandler;
          successHandler = null;
          failureHandler = null;

          fetch("/__inabox_api", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ method: property, args: args })
          })
          .then(function (response) {
            return response.text().then(function (body) {
              var data;
              try { data = JSON.parse(body); }
              catch (_) { throw new Error("The game service returned an invalid response."); }
              if (!response.ok || !data.ok) throw new Error(data.error || ("Request failed (" + response.status + ")."));
              return data.result;
            });
          })
          .then(function (result) {
            // Add the hosted Unity title to the normal catalog response so it
            // appears in the library without needing a separate Apps Script row.
            if (property === "getGames" && Array.isArray(result)) {
              var howToFishUrl = "https://inabox-games.fables-end.workers.dev/games/how-to-fish.html";
              var alreadyListed = result.some(function (game) {
                return game && (game.playUrl === howToFishUrl || game.url === howToFishUrl ||
                  String(game.title || "").toLowerCase() === "how to fish");
              });
              if (!alreadyListed) {
                result.push({
                  title: "How to Fish",
                  url: howToFishUrl,
                  playUrl: howToFishUrl,
                  hasEmbed: false,
                  embedCode: ""
                });
              }
            }
            if (onSuccess) onSuccess(result);
          })
          .catch(function (error) {
            if (onFailure) onFailure({ message: error && error.message ? error.message : String(error) });
            else console.error("InABox Apps Script call failed:", property, error);
          });
          return runner;
        };
      }
    });
    return runner;
  }

  Object.defineProperty(window.google.script, "run", {
    configurable: true,
    get: makeRunner
  });
})();
</script>`;
  if (/<\/head\s*>/i.test(html)) return html.replace(/<\/head\s*>/i, bridge + "</head>");
  return bridge + html;
}

// Persistent game saves + the Refresh button live in /inabox-saves.js.
// Added to the library page only (not to standalone game pages).
function injectSaveSupport(html) {
  // Look for the tag itself: the page also names the file elsewhere (the list of
  // files saved for offline use), which used to stop the script being added.
  if (/<script[^>]+src=["']\/inabox-saves\.js["']/i.test(html)) return html;
  const tag = '<script src="/inabox-saves.js"></script>';
  if (/<\/head\s*>/i.test(html)) return html.replace(/<\/head\s*>/i, tag + "</head>");
  return tag + html;
}

// When Apps Script doesn't give a usable page, the site's own copy is served. That
// answer is remembered for 10 minutes, so visitors don't wait on Apps Script (about
// a second) each time; after that it is asked again.
let appsScriptPageUnusableUntil = 0;
async function serveAppsScriptPage(env) {
  if (Date.now() < appsScriptPageUnusableUntil) return null;
  const page = await fetchAppsScriptPage(env);
  if (!page) appsScriptPageUnusableUntil = Date.now() + 10 * 60 * 1000;
  return page;
}
async function fetchAppsScriptPage(env) {
  const configuredEndpoint = env.APPS_SCRIPT_EXEC_URL;
  if (!configuredEndpoint) return null;
  try {
    const pageUrl = new URL(configuredEndpoint);
    pageUrl.searchParams.set("raw", "1");
    const upstream = await fetch(pageUrl.toString(), {
      method: "GET",
      headers: {"Accept":"text/html, text/plain;q=0.9", "Cache-Control":"no-cache"},
      redirect: "follow"
    });
    if (!upstream.ok) return null;
    let html = await upstream.text();
    const lowerHtml = html.toLowerCase();
    if (!lowerHtml.includes("<html") || !lowerHtml.includes("</html>")) return null;
    // A non-raw HtmlService response is Google's wrapper, not the Index.html document.
    if (lowerHtml.includes("sandboxframe") || lowerHtml.includes("usercodeapppanel")) return null;

    html = injectSaveSupport(injectAppsScriptBridge(html));
    const headers = new Headers(upstream.headers);
    headers.delete("Content-Encoding");
    headers.delete("Content-Length");
    headers.delete("Content-Security-Policy");
    headers.set("Content-Type", "text/html; charset=utf-8");
    headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    headers.set("Pragma", "no-cache");
    headers.set("X-InABox-Page-Source", "google-apps-script-raw");
    return new Response(html, {status:200, headers});
  } catch (error) {
    console.error("Could not load the raw Apps Script homepage:", error);
    return null;
  }
}

async function callAppsScript(body, env) {
  const endpoint = env.APPS_SCRIPT_EXEC_URL;
  if (!endpoint) return jsonResponse({ok:false,error:"The Apps Script URL is not configured in Cloudflare."}, 500);

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {"Content-Type":"application/json", "Accept":"application/json"},
      body: body,
      redirect: "manual"
    });
  } catch (error) {
    return jsonResponse({ok:false,error:"Cloudflare could not contact Apps Script: " + String(error)}, 502);
  }

  let currentUrl = endpoint;
  for (let hop = 0; hop < 5; hop++) {
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("Location");
      if (!location) {
        return jsonResponse({ok:false,error:"Apps Script returned HTTP " + response.status + " without a redirect location."}, 502);
      }
      currentUrl = new URL(location, currentUrl).toString();
      try {
        response = await fetch(currentUrl, {
          method: "GET",
          headers: {"Accept":"application/json"},
          redirect: "manual"
        });
      } catch (error) {
        return jsonResponse({ok:false,error:"Could not retrieve the Apps Script response: " + String(error)}, 502);
      }
      // Google has had intermittent 404s while publishing ContentService's
      // one-time response URL. Retry only this GET, never the original POST.
      if (response.status === 404) {
        await wait(900);
        try {
          response = await fetch(currentUrl, {
            method: "GET",
            headers: {"Accept":"application/json"},
            redirect: "manual"
          });
        } catch (error) {
          return jsonResponse({ok:false,error:"Could not retry the Apps Script response: " + String(error)}, 502);
        }
      }
      continue;
    }

    const body = await response.text();
    let data;
    try {
      data = JSON.parse(body);
    } catch (_) {
      const contentType = response.headers.get("Content-Type") || "unknown";
      return jsonResponse({
        ok:false,
        error:"Apps Script returned HTTP " + response.status + " instead of JSON (Content-Type: " + contentType + ").",
        detail: body.slice(0, 500)
      }, 502);
    }
    return jsonResponse(data, response.ok ? 200 : response.status);
  }

  return jsonResponse({ok:false,error:"Apps Script redirected too many times."}, 502);
}

// ---- Game catalog cache ----
// Building the catalog in Apps Script takes ~15 seconds (its own cache only
// holds 100 KB, and the catalog is ~1.3 MB), so the Worker keeps the latest
// copy in memory and serves it immediately. A copy older than five minutes
// is still served, and refreshed in the background. Admin changes clear it.
// Memory is per Cloudflare server and cleared when the Worker restarts, so
// the first visitor after that waits for Apps Script once.
const CATALOG_FRESH_MS = 5 * 60 * 1000;
const CATALOG_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CATALOG_CHANGING_METHODS = new Set([
  "addGameToCatalog", "deleteGameFromCatalog", "saveGameEditsInCatalog_v2",
  "uploadSwfGame", "uploadArtworkForGame", "setPreferredArtworkForGame"
]);
let catalogCache = null;      // { body: string, savedAt: number }
let catalogRefresh = null;    // in-flight refresh promise

// Games from the first version of the library are still filed in the game list under
// their page on the old website. That address is never sent to a browser: it is
// replaced by GAME_ID_PREFIX on the way out and put back on the way in. The old
// address isn't written here; it is read from the game list itself.
const GAME_ID_PREFIX = "https://inaboxgames.local/library/";
const OLD_ID_PREFIX = /https:\/\/sites\.google\.com\/[^"'\\\/\s]+\/[^"'\\\/\s]+\/games-a-z\//g;
const SCRIPT_ACCOUNT = /(https:\/\/script\.google\.com)\/a\/macros\/[^"'\\\/\s]+\//g;
let oldIdPrefix = "";
function publicText(text) {
  const found = String(text).match(OLD_ID_PREFIX);
  if (found && !oldIdPrefix) oldIdPrefix = found[0];
  return String(text).replace(OLD_ID_PREFIX, GAME_ID_PREFIX).replace(SCRIPT_ACCOUNT, "$1/macros/");
}
async function callWithRealIds(body, env) {
  if (body.indexOf(GAME_ID_PREFIX) >= 0) {
    if (!oldIdPrefix) { try { await refreshCatalog(env); } catch (_) {} }
    if (!oldIdPrefix) return jsonResponse({ ok:false, error:"The game list could not be read. Please try again." }, 502);
    body = body.split(GAME_ID_PREFIX).join(oldIdPrefix);
  }
  const response = await callAppsScript(body, env);
  const headers = new Headers(response.headers);
  headers.delete("Content-Length"); headers.delete("Content-Encoding");
  return new Response(publicText(await response.text()), { status: response.status, headers });
}
let catalogGeneration = 0;    // bumps when an admin change clears the cache

// The catalog lists every game's picture links twice (imageCandidates and
// thumbnails hold the same list), and most entries are script files picked
// up by the artwork search, which can never show as a picture. Send one
// list, without the script files. The page reads either list.
const NOT_A_PICTURE = /\.(?:m?js|css|json|map|woff2?|ttf)$/i;

function isPictureLink(value) {
  if (typeof value !== "string") return true;
  try {
    const url = new URL(value);
    return !NOT_A_PICTURE.test(url.pathname) && !NOT_A_PICTURE.test(url.search);
  } catch (_) { return true; }
}

function slimGameLinks(game) {
  if (!game || typeof game !== "object") return;
  const list = Array.isArray(game.imageCandidates) ? game.imageCandidates
    : Array.isArray(game.thumbnails) ? game.thumbnails : null;
  if (!list) return;
  game.imageCandidates = list.filter(isPictureLink);
  delete game.thumbnails;
}

// Replaced with the site's own address when the list is sent (pictures
// need full addresses on the page).
const SITE_ORIGIN = "__INABOX_SITE_ORIGIN__";
function withSiteOrigin(body, request) {
  return body.indexOf(SITE_ORIGIN) < 0 ? body : body.split(SITE_ORIGIN).join(new URL(request.url).origin);
}
function simpleTitle(title) {
  return String(title || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}
// Listed games whose listed embed or address is broken, played from the site's own
// copy (the same files the offline download uses, in R2). Keyed by simpleTitle.
const OWN_COPY = {
  rimworld: "/offline/over-50-mb/rimworld/",
  rainworld: "/offline/over-50-mb/rain-world/",
  starbound: "/offline/over-50-mb/starbound/",
  escaperoad: "/offline/over-50-mb/escape-road/"
};
function useOwnCopy(game) {
  const path = game && OWN_COPY[simpleTitle(game.title)];
  if (!path) return;
  game.playUrl = SITE_ORIGIN + path;
  game.embedCode = "";
  game.hasEmbed = false;
}
const byTitle = (a, b) => String(a || "").localeCompare(String(b || ""), "en", { sensitivity: "base" });
// Adds the extra games that the catalog doesn't already have (by title).
function addExtraGames(list) {
  const have = new Set(list.map(game => simpleTitle(game && game.title)));
  Object.keys(EXTRA_GAMES).forEach(id => {
    const extra = EXTRA_GAMES[id];
    if (have.has(simpleTitle(extra.title))) return;
    have.add(simpleTitle(extra.title));
    const image = SITE_ORIGIN + "/game-covers/" + id + ".webp?v=2";
    // The list is in A-Z order, so each extra game goes in its place by title.
    const at = list.findIndex(game => byTitle(extra.title, game && game.title) < 0);
    list.splice(at < 0 ? list.length : at, 0, {
      title: extra.title, url: "inabox:extra/" + id, slug: id, playUrl: GAME_PATH + id,
      swfUrl: "", swfFileId: "", swfGame: false, embedCode: "", hasEmbed: false,
      help: "", categories: extra.categories || [], extraGame: true,
      thumbnail: image, preferredThumbnail: image, imageCandidates: [image], hasSavedArtwork: true
    });
  });
}

// Points each game at the site's own small copy of its cover, keeping the
// original address next in line in case the copy can't be shown.
function useLocalCover(game) {
  if (!game) return;
  const original = game.preferredThumbnail || game.thumbnail;
  // A few games have a saved "cover" that isn't a picture (a script file); those
  // use the copy made for that game, until a real cover is saved for it.
  const notAPicture = !original || /\.js(\?|$)/i.test(original);
  const id = (original && COVER_MAP[original]) || (notAPicture ? COVER_MAP["title:" + simpleTitle(game.title)] : "");
  if (!id) return;
  const local = SITE_ORIGIN + "/covers/" + id + ".webp?v=2"; // v=2: white covers at full brightness
  const rest = Array.isArray(game.imageCandidates) ? game.imageCandidates.filter(url => url !== local && url !== original) : [];
  game.originalThumbnail = original;
  game.preferredThumbnail = local;
  game.thumbnail = local;
  game.imageCandidates = [local, original].concat(rest);
}
function refreshCatalog(env) {
  if (catalogRefresh) return catalogRefresh;
  const generation = catalogGeneration;
  catalogRefresh = callAppsScript(JSON.stringify({ method: "getGames", args: [] }), env)
    .then(async response => {
      let text = publicText(await response.text());
      let ok = false;
      try {
        const data = JSON.parse(text);
        ok = response.status === 200 && data.ok === true;
        if (ok && Array.isArray(data.result)) {
          data.result.forEach(slimGameLinks);
          data.result.forEach(game => { if (game && game.playUrl) game.playUrl = gameAddress(game.playUrl); });
          data.result.forEach(useOwnCopy);
          data.result.forEach(useLocalCover);
          addExtraGames(data.result);
          const { entries } = await offlineInfo(env);
          data.result.forEach(game => {
            const entry = game && entries.get(simpleTitle(game.title));
            if (entry) game.r2Url = SITE_ORIGIN + entry;
          });
          text = JSON.stringify(data);
        }
      } catch (_) {}
      if (ok && generation === catalogGeneration) catalogCache = { body: text, savedAt: Date.now() };
      return { status: response.status, body: text };
    })
    .finally(() => { catalogRefresh = null; });
  return catalogRefresh;
}

function catalogResponse(body, status, source) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-InABox-Catalog": source
    }
  });
}

const reportLog = new Map(); // visitor -> times of recent reports
const EMBED_CACHE_MS = 30 * 60 * 1000;
const embedCache = new Map(); // game url -> { body, at, generation }
function embedCacheKey(gameUrl) { return new Request("https://inabox-embed-cache.invalid/" + encodeURIComponent(gameUrl)); }
function embedResponse(text, source) {
  return new Response(text, { status:200, headers:{ "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", "X-InABox-Embed": source } });
}

async function handleApi(request, env, ctx) {
  const body = await request.text();
  let method = "";
  try { method = String(JSON.parse(body).method || ""); } catch (_) {}

  if (method === "getGames") {
    const age = catalogCache ? Date.now() - catalogCache.savedAt : Infinity;
    if (catalogCache && age < CATALOG_MAX_AGE_MS) {
      if (age > CATALOG_FRESH_MS) ctx.waitUntil(refreshCatalog(env).catch(() => {}));
      return catalogResponse(withSiteOrigin(catalogCache.body, request), 200, age > CATALOG_FRESH_MS ? "stale" : "fresh");
    }
    const result = await refreshCatalog(env);
    return catalogResponse(withSiteOrigin(result.body, request), result.status, "origin");
  }

  // Player reports: at most 6 per visitor every 10 minutes.
  if (method === "reportGameProblem") {
    const who = request.headers.get("CF-Connecting-IP") || "local";
    const now = Date.now();
    const recent = (reportLog.get(who) || []).filter(t => now - t < 10 * 60 * 1000);
    if (recent.length >= 6) return jsonResponse({ ok:false, error:"Thanks! You've sent a lot of reports; try again in a few minutes." }, 429);
    recent.push(now); reportLog.set(who, recent);
    if (reportLog.size > 5000) reportLog.clear();
  }

  // Long embed codes aren't in the game list, so opening or changing those games
  // asks Apps Script, which takes 5-12 seconds. Answers are kept for 30 minutes
  // (in this Worker and in Cloudflare's cache) and dropped when a game changes.
  if (method === "getGameEmbed") {
    let gameUrl = "", fresh = false;
    try { const args = JSON.parse(body).args || []; gameUrl = String(args[0] || ""); fresh = args.length > 1; } catch (_) {}
    if (gameUrl) {
      // A second argument (sent after an admin edit) skips the saved copy.
      const hit = fresh ? null : embedCache.get(gameUrl);
      if (hit && hit.generation === catalogGeneration && Date.now() - hit.at < EMBED_CACHE_MS) return embedResponse(hit.body, "memory");
      const key = embedCacheKey(gameUrl);
      try {
        const cached = fresh ? null : await caches.default.match(key);
        if (cached) { const text = await cached.text(); embedCache.set(gameUrl, { body:text, at:Date.now(), generation:catalogGeneration }); return embedResponse(text, "edge"); }
      } catch (_) {}
      const response = await callWithRealIds(JSON.stringify({ method:"getGameEmbed", args:[gameUrl] }), env);
      const text = await response.text();
      let good = false;
      try { const data = JSON.parse(text); good = response.status === 200 && data && data.ok !== false && !data.error; } catch (_) {}
      if (good) {
        embedCache.set(gameUrl, { body:text, at:Date.now(), generation:catalogGeneration });
        try { ctx.waitUntil(caches.default.put(key, new Response(text, { headers:{ "Content-Type":"application/json", "Cache-Control":"public, max-age=" + (EMBED_CACHE_MS / 1000) } }))); } catch (_) {}
      }
      return new Response(text, { status: response.status, headers: response.headers });
    }
  }

  // A game edited in Admin Mode shows its /g/<id> address; saving it
  // unchanged keeps the real address in the catalog.
  let sendBody = body;
  if (method === "saveGameEditsInCatalog_v2") {
    try {
      const parsed = JSON.parse(body);
      if (Array.isArray(parsed.args) && typeof parsed.args[3] === "string") {
        parsed.args[3] = realGameAddress(parsed.args[3]);
        sendBody = JSON.stringify(parsed);
      }
    } catch (_) {}
  }
  let response = await callWithRealIds(sendBody, env);
  if (CATALOG_CHANGING_METHODS.has(method) && response.status === 200) {
    catalogGeneration++;
    catalogCache = null;
    embedCache.clear();
    try {
      const changedUrl = String((JSON.parse(body).args || [])[1] || "");
      if (/^https?:\/\//.test(changedUrl)) ctx.waitUntil(caches.default.delete(embedCacheKey(changedUrl)).catch(() => {}));
    } catch (_) {}
    // Load the new list now, so the next visitor doesn't wait for Apps Script.
    ctx.waitUntil(refreshCatalog(env).catch(() => {}));
    // Answers that describe a game use the same /g/<id> address as the list.
    try {
      const text = await response.text();
      let out = text;
      try {
        const data = JSON.parse(text);
        const walk = v => {
          if (Array.isArray(v)) v.forEach(walk);
          else if (v && typeof v === "object") {
            if (typeof v.playUrl === "string") v.playUrl = gameAddress(v.playUrl);
            Object.keys(v).forEach(k => walk(v[k]));
          }
        };
        walk(data);
        out = withSiteOrigin(JSON.stringify(data), request);
      } catch (_) {}
      response = new Response(out, { status: response.status, headers: response.headers });
    } catch (_) {}
  }
  return response;
}

// ---------------- Games that run from their code ----------------
// Link games listed in code-games.js run on this site at /g/<id> instead of
// being framed from their own website, so their saves belong to this site.
// Their real addresses stay inside the Worker: the game list sent to the
// browser, the game window and downloaded games only show /g/<id>.
//   /g/<id>          -> redirects to the game's page under /g/<id>/
//   /g/<id>/<file>   -> the file at the same place in the game's own folder
// Only files inside a listed game's own folder can be fetched, so this is not
// an open proxy.
const GAME_PATH = "/g/";
const PAGE_CACHE_MS = 10 * 60 * 1000;
const MAX_PAGE_BYTES = 25 * 1024 * 1024;
const CODE_GAME_BY_URL = {};
Object.keys(CODE_GAMES).forEach(id => { CODE_GAME_BY_URL[CODE_GAMES[id].url] = id; });
const pageCache = new Map(); // id -> { at, html }
const DROP_FILE_HEADERS = ["set-cookie", "content-security-policy", "content-security-policy-report-only",
  "x-frame-options", "content-encoding", "content-length", "transfer-encoding", "connection",
  "strict-transport-security", "report-to", "nel", "alt-svc", "cross-origin-opener-policy",
  "cross-origin-embedder-policy", "cross-origin-resource-policy", "access-control-allow-origin",
  "access-control-allow-credentials", "clear-site-data", "server", "via", "x-github-request-id",
  "x-served-by", "x-cache", "x-cache-hits", "x-timer", "x-fastly-request-id", "x-proxy-cache",
  "cf-ray", "x-goog-hash", "x-guploader-uploadid", "location", "link", "x-origin-cache"];

// CDNs that mirror GitHub (jsDelivr, raw GitHub) label web pages and often
// scripts as plain text; give files their real type from the file name.
const CDN_HOSTS = /^(cdn\.jsdelivr\.net|fastly\.jsdelivr\.net|raw\.githubusercontent\.com|cdn\.statically\.io)$/i;
const FILE_TYPES = {
  html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json",
  wasm: "application/wasm", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
  gif: "image/gif", webp: "image/webp", ico: "image/x-icon", mp3: "audio/mpeg", ogg: "audio/ogg",
  wav: "audio/wav", m4a: "audio/mp4", mp4: "video/mp4", webm: "video/webm", woff: "font/woff",
  woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", xml: "application/xml", txt: "text/plain; charset=utf-8"
};
function fixCdnContentType(target, headers) {
  let u;
  try { u = new URL(target); } catch (_) { return; }
  if (!CDN_HOSTS.test(u.hostname)) return;
  const m = /\.([a-z0-9]+)$/i.exec(u.pathname);
  const type = m && FILE_TYPES[m[1].toLowerCase()];
  if (type) headers.set("Content-Type", type);
  else if (/^text\/plain/i.test(headers.get("content-type") || "")) headers.set("Content-Type", "application/octet-stream");
}

// The address the game list uses for a listed game; anything else unchanged.
// Games first hosted on the owner's own Cloudflare account. Its address must never be
// sent to a browser, so they are known by the first part of it and always replaced.
const OWNER_HOSTED = {
  "dewdropdynastyfilepass": GAME_PATH + "dewdrop-dynasty",
  "forager-host": GAME_PATH + "forager",
  "rainworld": SITE_ORIGIN + OWN_COPY.rainworld,
  "starbound-host": SITE_ORIGIN + OWN_COPY.starbound
};
function gameAddress(playUrl) {
  const address = String(playUrl || "").trim();
  const owned = /^https?:\/\/([a-z0-9-]+)\.[a-z0-9-]+\.workers\.dev(?:\/|$)/i.exec(address);
  if (owned && Object.prototype.hasOwnProperty.call(OWNER_HOSTED, owned[1].toLowerCase())) return OWNER_HOSTED[owned[1].toLowerCase()];
  const id = CODE_GAME_BY_URL[address];
  return id ? GAME_PATH + id : playUrl;
}
// The real address behind /g/<id> (used when an admin saves a game unchanged).
function realGameAddress(value) {
  const m = /^(?:https?:\/\/[^\/]+)?\/g\/([A-Za-z0-9_-]+)\/?$/.exec(String(value || "").trim());
  return m && CODE_GAMES[m[1]] ? CODE_GAMES[m[1]].url : value;
}

// The folder a game's files are mirrored from, and the name of its page.
function gameFolder(game) {
  const u = new URL(game.url);
  if (game.root && game.url.indexOf(game.root) === 0) {
    // The game's files may sit anywhere in its repository.
    return { folder: game.root, page: game.url.slice(game.root.length).split("?")[0], search: u.search };
  }
  const folder = u.origin + u.pathname.slice(0, u.pathname.lastIndexOf("/") + 1);
  return { folder, page: u.pathname.slice(u.pathname.lastIndexOf("/") + 1), search: u.search };
}

// Google Apps Script web apps wrap the real page in Google's own frame;
// the page itself is the "userHtml" value passed to goog.script.init(...).
function appsScriptUserHtml(text) {
  const m = /goog\.script\.init\("((?:[^"\\]|\\.)*)"/.exec(text);
  if (!m) return null;
  try {
    const literal = m[1]
      .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => "\\u00" + h)
      .replace(/\\([^"\\\/bfnrtu])/g, "$1");
    const config = JSON.parse(JSON.parse('"' + literal + '"'));
    return typeof config.userHtml === "string" ? config.userHtml : null;
  } catch (_) {
    return null;
  }
}
function isAppsScript(url) {
  try { return /(^|\.)script\.google\.com$/i.test(new URL(url).hostname); } catch (_) { return false; }
}

function escapeHtmlAttr(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}
function insertAtHeadStart(html, tag) {
  const m = /<head(\s[^>]*)?>/i.exec(html) || /<html(\s[^>]*)?>/i.exec(html) || /<!doctype[^>]*>/i.exec(html);
  if (m) return html.slice(0, m.index + m[0].length) + tag + html.slice(m.index + m[0].length);
  return tag + html;
}

// Runs first inside every game page, before the game's own scripts.
// Gives the game its own storage area ("game:<id>:" localStorage keys,
// IndexedDB databases and caches), so games never overwrite each other's
// saves or the site's own data. In "site" mode, requests the game writes
// with its real address are sent to /g/<id>/... as well.
function gameFrame(ID, FOLDER, PREFIX) {
  function storageNamespace(ID) {
    if (window.__inaboxNamespace) return;
    window.__inaboxNamespace = ID;
    var P = "game:" + ID + ":";
    try {
      var S = Storage.prototype, real = window.localStorage;
      var get = S.getItem, set = S.setItem, rem = S.removeItem, key = S.key;
      var lenDesc = Object.getOwnPropertyDescriptor(S, "length");
      var len = function (st) { return lenDesc.get.call(st); };
      var mine = function () {
        var out = [];
        for (var i = 0; i < len(real); i++) {
          var k = key.call(real, i);
          if (k !== null && k.indexOf(P) === 0) out.push(k.slice(P.length));
        }
        return out;
      };
      var proxy;
      var isMine = function (st) { return st === proxy || st === real; };
      S.getItem = function (k) { return isMine(this) ? get.call(real, P + k) : get.apply(this, arguments); };
      S.setItem = function (k, v) { return isMine(this) ? set.call(real, P + k, v) : set.apply(this, arguments); };
      S.removeItem = function (k) { return isMine(this) ? rem.call(real, P + k) : rem.apply(this, arguments); };
      S.key = function (i) {
        if (!isMine(this)) return key.apply(this, arguments);
        var list = mine(); i = Number(i) | 0;
        return i >= 0 && i < list.length ? list[i] : null;
      };
      var clear = S.clear;
      S.clear = function () {
        if (!isMine(this)) return clear.apply(this, arguments);
        mine().forEach(function (k) { rem.call(real, P + k); });
      };
      Object.defineProperty(S, "length", { configurable: true, enumerable: lenDesc.enumerable,
        get: function () { return isMine(this) ? mine().length : lenDesc.get.call(this); } });
      proxy = new Proxy(Object.create(S), {
        get: function (t, prop) {
          if (typeof prop === "symbol") return S[prop];
          if (prop === "length") return mine().length;
          if (prop in S) return S[prop];
          var v = get.call(real, P + prop);
          return v === null ? undefined : v;
        },
        set: function (t, prop, value) {
          if (typeof prop === "symbol" || prop in S) return false;
          set.call(real, P + prop, String(value));
          return true;
        },
        has: function (t, prop) {
          if (typeof prop === "symbol" || prop in S) return prop in S;
          return get.call(real, P + prop) !== null;
        },
        deleteProperty: function (t, prop) {
          if (typeof prop !== "symbol") rem.call(real, P + prop);
          return true;
        },
        ownKeys: function () { return mine(); },
        getOwnPropertyDescriptor: function (t, prop) {
          if (typeof prop === "symbol") return undefined;
          var v = get.call(real, P + prop);
          return v === null ? undefined : { value: v, writable: true, enumerable: true, configurable: true };
        },
        defineProperty: function (t, prop, desc) {
          if (typeof prop === "symbol" || !("value" in desc)) return false;
          set.call(real, P + prop, String(desc.value));
          return true;
        }
      });
      Object.defineProperty(window, "localStorage", { configurable: true, enumerable: true, get: function () { return proxy; } });
    } catch (e) { console.warn("InABox: game storage area unavailable", e); }
    try {
      var F = IDBFactory.prototype, open = F.open, del = F.deleteDatabase, dbs = F.databases;
      F.open = function (name) {
        var args = Array.prototype.slice.call(arguments); args[0] = P + String(name);
        return open.apply(this, args);
      };
      F.deleteDatabase = function (name) {
        var args = Array.prototype.slice.call(arguments); args[0] = P + String(name);
        return del.apply(this, args);
      };
      if (dbs) F.databases = function () {
        return dbs.call(this).then(function (list) {
          return list.filter(function (d) { return d.name && d.name.indexOf(P) === 0; })
            .map(function (d) { return { name: d.name.slice(P.length), version: d.version }; });
        });
      };
      var nameDesc = Object.getOwnPropertyDescriptor(IDBDatabase.prototype, "name");
      if (nameDesc && nameDesc.get) Object.defineProperty(IDBDatabase.prototype, "name", {
        configurable: true, enumerable: nameDesc.enumerable,
        get: function () { var n = nameDesc.get.call(this); return n.indexOf(P) === 0 ? n.slice(P.length) : n; }
      });
    } catch (e) { console.warn("InABox: game database area unavailable", e); }
    try {
      var C = window.CacheStorage && CacheStorage.prototype;
      if (C) ["open", "has", "delete"].forEach(function (m) {
        var orig = C[m];
        C[m] = function (name) {
          var args = Array.prototype.slice.call(arguments); args[0] = P + String(name);
          return orig.apply(this, args);
        };
      });
      if (C && C.keys) {
        var keys = C.keys;
        C.keys = function () {
          return keys.call(this).then(function (list) {
            return list.filter(function (n) { return n.indexOf(P) === 0; }).map(function (n) { return n.slice(P.length); });
          });
        };
      }
    } catch (_) {}
  }

  if (ID) storageNamespace(ID);
  if (FOLDER) {
    var NativeURL = window.URL;
    var rewrite = function (value) {
      try {
        var u = new NativeURL(String(value), document.baseURI);
        if (u.href.indexOf(FOLDER) === 0) return location.origin + PREFIX + u.href.slice(FOLDER.length);
      } catch (_) {}
      return value;
    };
    try {
      var open = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function (method, url) {
        var args = Array.prototype.slice.call(arguments); args[1] = rewrite(url);
        return open.apply(this, args);
      };
    } catch (_) {}
    try {
      var nativeFetch = window.fetch;
      if (nativeFetch) window.fetch = function (input, init) {
        if (typeof input === "string" || input instanceof NativeURL) input = rewrite(input);
        else if (input && input.url && rewrite(input.url) !== input.url) input = new Request(rewrite(input.url), input);
        return nativeFetch.call(this, input, init);
      };
    } catch (_) {}
    try {
      var imgSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
      Object.defineProperty(HTMLImageElement.prototype, "src", { configurable: true, enumerable: imgSrc.enumerable,
        get: function () { return imgSrc.get.call(this); },
        set: function (v) { imgSrc.set.call(this, rewrite(v)); } });
    } catch (_) {}
  }
}
// When the worker is deployed, the bundler adds __name(...) calls inside functions to keep
// their names. gameFrame's source is copied into game pages, where __name doesn't exist,
// so it crashed there (saves weren't kept per game and file addresses weren't fixed).
// Give the copied source its own harmless __name.
const GAME_FRAME_SOURCE = "(function (__name) { return " + gameFrame.toString() + "; })(function (f) { return f; })";

function gameFrameTag(id, folder, prefix) {
  return "<script src=\"/game-keys.js\"></script><script>(" + GAME_FRAME_SOURCE + ")(" + JSON.stringify(id) + "," + JSON.stringify(folder || "") + "," +
    JSON.stringify(prefix) + ");<\/script>";
}

function notFound() {
  return new Response("Not Found", { status: 404, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
}

// The game's own page: from cache, or fetched (Apps Script pages unwrapped).
async function fetchGamePage(id, game, target) {
  const cached = pageCache.get(id);
  if (cached && cached.target === target && Date.now() - cached.at < PAGE_CACHE_MS) return cached;
  const response = await fetch(target, {
    redirect: "follow",
    headers: { "Accept": "text/html,application/xhtml+xml", "User-Agent": "Mozilla/5.0" }
  });
  if (!response.ok) return null;
  let html = await response.text();
  if (html.length > MAX_PAGE_BYTES) return null;
  if (isAppsScript(game.url)) {
    html = appsScriptUserHtml(html);
    if (html === null) return null;
  }
  // Hosts that send strict cross-origin headers (often games that need
  // SharedArrayBuffer) refuse to let their files load from another site,
  // so those games' files are served through /g/<id>/ as well.
  const corp = (response.headers.get("cross-origin-resource-policy") || "").toLowerCase();
  const coep = (response.headers.get("cross-origin-embedder-policy") || "").toLowerCase();
  const strict = corp === "same-origin" || corp === "same-site" || coep === "require-corp";
  const page = { at: Date.now(), target, html, strict, type: response.headers.get("content-type") || "text/html; charset=utf-8", finalUrl: response.url || target };
  pageCache.set(id, page);
  return page;
}

async function handleGame(request, env, url) {
  const m = /^\/g\/([A-Za-z0-9_-]+)(\/.*)?$/.exec(url.pathname);
  if (!m || !Object.prototype.hasOwnProperty.call(CODE_GAMES, m[1])) return notFound();
  const id = m[1], game = CODE_GAMES[id], prefix = GAME_PATH + id + "/";
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  // Games replaced by a copy kept on this site ("local" is a path here): open that
  // copy. "url" stays the address the game list knows the game by.
  if (game.local) {
    return new Response(null, { status: 302, headers: { Location: game.local + (url.search || ""), "Cache-Control": "no-store" } });
  }
  const { folder, page, search } = gameFolder(game);
  if (m[2] === undefined) {
    // /g/<id>: go to the game's page inside its folder (so the page's own
    // address works the same way it does on its real website).
    return new Response(null, { status: 302, headers: { Location: prefix + page + (url.search || ""), "Cache-Control": "no-store" } });
  }
  const rest = m[2].slice(1); // path inside the game's folder
  let target;
  try { target = new URL(rest + (url.search || ""), folder).href; } catch (_) { return notFound(); }
  if (target.indexOf(folder) !== 0) return notFound();
  const isPage = rest === page;
  if (isPage) {
    const realTarget = folder + page + (url.search || search);
    let loaded;
    try { loaded = await fetchGamePage(id, game, realTarget); } catch (_) { loaded = null; }
    if (!loaded) {
      return new Response("<!doctype html><body style=\"margin:0;background:#000;color:#aaa;font:15px system-ui,sans-serif;display:grid;place-items:center;height:100vh\">This game could not be loaded right now. Try Refresh.</body>",
        { status: 502, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    }
    let html = loaded.html, tags = "";
    const throughSite = game.mode === "site" || (loaded.strict && !isAppsScript(game.url));
    if (throughSite && game.mode !== "site") {
      // Point the page's own links to the game's files at /g/<id>/.
      html = html.split(folder).join(prefix);
    } else if (game.mode === "code" && !isAppsScript(game.url)) {
      // Files load from the game's own website, as they did before.
      const base = loaded.finalUrl;
      let hasBase = false;
      html = html.replace(/<base\b([^>]*?)\bhref\s*=\s*(["']?)([^"'\s>]*)\2([^>]*)>/i, (all, a, q, href, b) => {
        hasBase = true;
        let abs = base;
        try { abs = new URL(href, base).href; } catch (_) {}
        return "<base" + a + "href=\"" + escapeHtmlAttr(abs) + "\"" + b + ">";
      });
      if (!hasBase) tags += "<base href=\"" + escapeHtmlAttr(base) + "\">";
    }
    tags = gameFrameTag(id, throughSite ? folder : "", prefix) + tags;
    html = insertAtHeadStart(html, tags);
    return withLibraryIsolation(new Response(request.method === "HEAD" ? null : html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }
    }), request);
  }
  // Any other file of the game.
  const headers = { "User-Agent": "Mozilla/5.0" };
  const range = request.headers.get("range");
  if (range) headers.Range = range;
  let upstream;
  try {
    upstream = await fetch(target, { method: request.method, headers, redirect: "follow" });
  } catch (_) {
    return new Response("Bad Gateway", { status: 502 });
  }
  const out = new Headers(upstream.headers);
  DROP_FILE_HEADERS.forEach(name => out.delete(name));
  fixCdnContentType(target, out);
  // Under COOP/COEP isolation (browsers without Document-Isolation-Policy) a
  // game's web workers only start if their script carries COEP as well.
  out.set("Cross-Origin-Embedder-Policy", "credentialless");
  out.set("Cross-Origin-Resource-Policy", "cross-origin");
  out.set("Access-Control-Allow-Origin", "*");
  out.set("Referrer-Policy", "no-referrer");
  if (!out.has("cache-control")) out.set("Cache-Control", "public, max-age=3600");
  const dest = request.headers.get("sec-fetch-dest") || "";
  if (/html/i.test(out.get("content-type") || "") && (dest === "iframe" || dest === "document" || dest === "frame")) {
    // Another page of the same game (for example a level page): same storage area.
    out.set("Cache-Control", "no-store");
    let throughSite = game.mode === "site";
    if (!throughSite) { const cached = pageCache.get(id); throughSite = !!(cached && cached.strict); }
    let text = await upstream.text();
    if (throughSite && game.mode !== "site") text = text.split(folder).join(prefix);
    const pageHtml = insertAtHeadStart(text, gameFrameTag(id, throughSite ? folder : "", prefix));
    return withLibraryIsolation(new Response(pageHtml, { status: upstream.status, headers: out }), request);
  }
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
}

// ---- Admin broken-game check ----
// POST /__inabox_check with {games:[{key, playUrl}]} (at most 25). For each game it
// says whether its page still loads. Only games in the catalog are checked, results
// are cached for 30 minutes, and real addresses are never sent back.
const CHECK_PATH = "/__inabox_check";
const CHECK_CACHE_MS = 30 * 60 * 1000;
const checkCache = new Map(); // playUrl -> { at, ok, problem }
let catalogUrlSet = null, catalogUrlSetAt = 0;
function catalogPlayUrls() {
  if (!catalogCache) return new Set();
  if (catalogUrlSet && catalogUrlSetAt === catalogCache.savedAt) return catalogUrlSet;
  const set = new Set();
  try { const data = JSON.parse(catalogCache.body); (data.result || []).forEach(g => { if (g && g.playUrl) set.add(String(g.playUrl)); }); } catch (_) {}
  catalogUrlSet = set; catalogUrlSetAt = catalogCache.savedAt;
  return set;
}
async function checkOneGame(playUrl, env) {
  const cached = checkCache.get(playUrl);
  if (cached && Date.now() - cached.at < CHECK_CACHE_MS) return cached;
  let result;
  const m = /^\/g\/([A-Za-z0-9_-]+)$/.exec(playUrl);
  if (m) {
    const game = Object.prototype.hasOwnProperty.call(CODE_GAMES, m[1]) ? CODE_GAMES[m[1]] : null;
    if (!game) result = { ok:false, problem:"Unknown game address" };
    else if (game.local) {
      const copy = new URL(game.local, "https://assets.local");
      const response = await serveOfflineFile(new Request(copy, { method:"HEAD" }), env, copy).catch(() => null);
      result = response && response.ok ? { ok:true, problem:"" } : { ok:false, problem:"Game page won't load" };
    }
    else {
      const { folder, page, search } = gameFolder(game);
      let loaded = null;
      try { loaded = await fetchGamePage(m[1], game, folder + page + search); } catch (_) {}
      result = loaded ? { ok:true, problem:"" } : { ok:false, problem:"Game page won't load" };
    }
  } else if (/^https?:\/\//i.test(playUrl)) {
    if (!catalogPlayUrls().has(playUrl)) result = { ok:false, problem:"Not in the catalog" };
    else {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(playUrl, { redirect:"follow", signal:controller.signal, headers:{ "Accept":"text/html,*/*", "User-Agent":"Mozilla/5.0" } });
        if (response.body) response.body.cancel().catch(() => {});
        result = response.ok ? { ok:true, problem:"" } : { ok:false, problem:"Site answered with error " + response.status };
      } catch (error) {
        result = { ok:false, problem: error && error.name === "AbortError" ? "Site took too long to answer" : "Site can't be reached" };
      } finally { clearTimeout(timer); }
    }
  } else result = { ok:false, problem:"No game link" };
  result.at = Date.now();
  checkCache.set(playUrl, result);
  return result;
}
async function handleCheck(request, env) {
  if (request.method !== "POST") return new Response("Method Not Allowed", { status:405, headers:{ Allow:"POST" } });
  let games = [];
  try { const body = await request.json(); games = Array.isArray(body && body.games) ? body.games.slice(0, 25) : []; } catch (_) {}
  if (!catalogCache) { try { await refreshCatalog(env); } catch (_) {} }
  const results = await Promise.all(games.map(async g => {
    const key = String(g && g.key || "").slice(0, 500);
    const playUrl = String(g && g.playUrl || "").trim();
    const r = await checkOneGame(playUrl, env);
    return { key, ok:r.ok, problem:r.problem };
  }));
  return jsonResponse({ ok:true, results });
}

// Offline game files are downloaded by the app and saved on the device. Some names make
// the asset server answer with a redirect: a folder with "@" in its name (browsers then
// loop on it, so 60+ games could not be downloaded), and .../index.html -> .../ (the
// browser then saves a "redirected" copy that it refuses to open offline). Follow those
// redirects here and answer the address that was asked for, so there is no redirect at all.
function canonicalAssetPath(pathname) {
  return pathname.split("/").map(seg => {
    try { return encodeURIComponent(decodeURIComponent(seg)); } catch (_) { return seg; }
  }).join("/");
}
// ---- Offline games stored in R2 (Cloudflare storage on a separate account) ----
// Big games can live in an R2 bucket instead of this site's files. The site reaches it
// with a read-only R2 key saved as Worker secrets:
//   R2_ACCOUNT_ID, R2_BUCKET            (plain settings, in wrangler.toml)
//   R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY   (secrets, set in the Cloudflare dashboard)
// Objects are named like the site path without the first slash: offline/<pack>/<game>/...
function r2Ready(env) {
  return !!(env.R2_ACCOUNT_ID && env.R2_BUCKET && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY);
}
const textEncoder = new TextEncoder();
async function sha256Hex(data) {
  const buf = await crypto.subtle.digest("SHA-256", typeof data === "string" ? textEncoder.encode(data) : data);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", typeof key === "string" ? textEncoder.encode(key) : key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, textEncoder.encode(data)));
}
function r2KeyPath(key) {
  // S3 wants every byte except unreserved characters and "/" percent-encoded.
  return key.split("/").map(seg => encodeURIComponent(seg).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase())).join("/");
}
// Signs a GET or HEAD for one object (AWS Signature Version 4, which R2 uses).
async function r2SignedRequest(env, method, key, range) {
  const host = env.R2_ACCOUNT_ID + ".r2.cloudflarestorage.com";
  const path = "/" + env.R2_BUCKET + "/" + r2KeyPath(key);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const payloadHash = "UNSIGNED-PAYLOAD";
  const headers = { host, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate };
  if (range) headers.range = range;
  const names = Object.keys(headers).sort();
  const canonical = [method, path, "", names.map(n => n + ":" + headers[n] + "\n").join(""), names.join(";"), payloadHash].join("\n");
  const scope = day + "/auto/s3/aws4_request";
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, await sha256Hex(canonical)].join("\n");
  let k = await hmac("AWS4" + env.R2_SECRET_ACCESS_KEY, day);
  k = await hmac(k, "auto"); k = await hmac(k, "s3"); k = await hmac(k, "aws4_request");
  const signature = [...await hmac(k, toSign)].map(b => b.toString(16).padStart(2, "0")).join("");
  const out = new Headers();
  for (const n of names) if (n !== "host") out.set(n, headers[n]);
  out.set("Authorization", "AWS4-HMAC-SHA256 Credential=" + env.R2_ACCESS_KEY_ID + "/" + scope + ", SignedHeaders=" + names.join(";") + ", Signature=" + signature);
  return new Request("https://" + host + path, { method, headers: out });
}
// The same guard sw.js puts in downloaded game pages (keep the two in step).
const GAME_GUARD = "<script id=\"__inaboxGuard\">(function(){try{var P=Storage.prototype,C=P.clear,K=P.key,R=P.removeItem;" +
  "P.clear=function(){for(var i=this.length-1;i>=0;i--){var k=K.call(this,i);if(k!==null&&k.indexOf(\"inabox_\")!==0)R.call(this,k)}};" +
  "P.removeItem=function(k){if(String(k).indexOf(\"inabox_\")===0)return;return R.apply(this,arguments)};" +
  "if(self.CacheStorage){var D=CacheStorage.prototype[\"delete\"];CacheStorage.prototype[\"delete\"]=function(n){if(/^inabox-/.test(String(n)))return Promise.resolve(false);return D.apply(this,arguments)}}" +
  "if(self.IDBFactory){var F=IDBFactory.prototype,X=F.deleteDatabase;F.deleteDatabase=function(n){if(/^inabox-/.test(String(n)))n=\"__inabox_protected_no_op__\";return X.apply(this,[n].concat([].slice.call(arguments,1)))}}" +
  "}catch(e){}})();</script>" +
  // On-screen buttons, controllers and changed keys reach the game through this.
  "<script src=\"/game-keys.js\"></script>";

// ---------------- Games only play here ----------------
// Other websites can't show the games inside their own pages or load the game files.
// Opening a game directly, and files made with the Download button (opened from a
// computer or phone), still work. game-keys.js has the matching check for game pages:
// it covers sites that hide their address from the server.
const ELSEWHERE_PATH = "/__inabox_elsewhere";
function elsewherePage(status) {
  return new Response("<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Play this on InABox Games</title>" +
    "<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0f16;color:#e6ebf2;font:16px/1.5 system-ui,sans-serif;text-align:center}main{padding:24px}h1{margin:0 0 8px;font-size:22px}p{margin:0 0 18px;color:#a9b5c6}a{display:inline-block;padding:11px 18px;border-radius:8px;background:#1bbbb3;color:#06110f;font-weight:600;text-decoration:none}a:focus-visible{outline:3px solid #fff;outline-offset:3px}</style>" +
    "<main><h1>This game is on InABox Games</h1><p>It can't be played on other websites.</p><a href=\"/\" target=\"_blank\" rel=\"noopener\">Play it there</a></main></html>",
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
function usedElsewhere(request, url) {
  const from = name => {
    const value = request.headers.get(name) || "";
    if (!/^https?:\/\//i.test(value)) return "";
    try { return new URL(value).host === url.host ? "own" : "other"; } catch (_) { return ""; }
  };
  const dest = request.headers.get("Sec-Fetch-Dest") || "";
  if (dest === "document") return false; // a link to the game: it opens here
  const origin = from("Origin"), referer = from("Referer");
  if (origin === "other" || referer === "other") return true;
  // Files (not pages) asked for by another site that hides its address.
  return request.headers.get("Sec-Fetch-Site") === "cross-site" && referer !== "own" && origin !== "own" && !/^(iframe|frame|embed|object|)$/.test(dest);
}
const R2_TYPES = { html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json", wasm: "application/wasm", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", mp4: "video/mp4", webm: "video/webm", swf: "application/x-shockwave-flash", txt: "text/plain; charset=utf-8", xml: "application/xml" };
// Offline games marked "isolate": true in /offline-packs.json need SharedArrayBuffer.
// Their pages get Document-Isolation-Policy (as the library page does); every other
// offline game stays non-isolated, because isolation stops some games working.
// What the worker needs from /offline-packs.json: the games marked "isolate", and
// every offline game's folder by simpleTitle (each listed game plays from its copy
// in R2, so it keeps working if its original website goes down). Read every 10 minutes.
let offlineInfoCache = null;
async function offlineInfo(env) {
  const now = Date.now();
  if (offlineInfoCache && now - offlineInfoCache.at < 10 * 60 * 1000) return offlineInfoCache;
  const isolated = new Set(), entries = new Map(), parts = new Map();
  try {
    const res = await env.ASSETS.fetch(new Request("https://assets.local/offline-packs.json"));
    const data = await res.json();
    // Sizes of the pieces of each split file, keyed by the whole file's R2 key.
    for (const pack of (data && data.packs) || []) for (const f of pack.files || []) {
      const m = f && typeof f.path === "string" && /^\/(.+)\.part(\d{3})$/.exec(f.path);
      if (!m) continue;
      let key = m[1];
      try { key = key.split("/").map(decodeURIComponent).join("/"); } catch (_) {}
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key)[Number(m[2])] = Number(f.bytes) || 0;
    }
    for (const pack of (data && data.packs) || []) for (const g of pack.games || []) {
      if (!g || typeof g.entry !== "string" || !g.entry.startsWith("/offline/")) continue;
      if (g.isolate) isolated.add(g.entry);
      if (!entries.has(simpleTitle(g.title))) entries.set(simpleTitle(g.title), g.entry);
    }
  } catch (_) {}
  offlineInfoCache = { at: now, isolated, entries, parts };
  return offlineInfoCache;
}
async function isolatedEntries(env) {
  return (await offlineInfo(env)).isolated;
}
// Files over 25 MiB are stored as <name>.part000, .part001, ... (see tools/offline-manifest.js).
// Downloaded games are joined by the app's service worker; for games played online
// from here, join the pieces into one response.
async function joinedFromR2(request, env, key) {
  const pieceKey = i => key + ".part" + String(i).padStart(3, "0");
  // The piece sizes come from /offline-packs.json; files it doesn't list are found
  // by asking R2 for each piece, a few at a time, until one is missing.
  let sizes = ((await offlineInfo(env)).parts || new Map()).get(key);
  // Every piece from .part000 up must be known; a file whose pieces start at .part001
  // is split by its game's own loader, which asks for the pieces itself.
  const complete = list => !!list && list.length > 0 && Array.from(list, n => n > 0).every(Boolean);
  if (!complete(sizes)) {
    sizes = [];
    for (let base = 0; base < 1000; base += 8) {
      let heads;
      try {
        heads = await Promise.all(Array.from({ length: 8 }, async (_, j) => {
          const head = await fetch(await r2SignedRequest(env, "HEAD", pieceKey(base + j), ""));
          return head.status === 200 ? Number(head.headers.get("Content-Length")) || 0 : -1;
        }));
      } catch (_) { return null; }
      const end = heads.indexOf(-1);
      sizes.push(...(end < 0 ? heads : heads.slice(0, end)));
      if (end >= 0) break;
    }
  }
  if (!complete(sizes)) return null;
  const total = sizes.reduce((a, b) => a + b, 0);
  const ext = (key.split(".").pop() || "").toLowerCase();
  const headers = new Headers({ "Content-Type": R2_TYPES[ext] || "application/octet-stream", "Cache-Control": "public, max-age=86400", "Accept-Ranges": "bytes" });
  // One byte range ("bytes=a-b", "bytes=a-" or "bytes=-n") is answered with just
  // the pieces it covers.
  let from = 0, to = total - 1, partial = false;
  const range = /^bytes=(\d*)-(\d*)$/.exec((request.headers.get("Range") || "").trim());
  if (range && (range[1] || range[2])) {
    if (range[1]) { from = Number(range[1]); if (range[2]) to = Math.min(Number(range[2]), total - 1); }
    else { from = Math.max(0, total - Number(range[2])); }
    if (from > to || from >= total) {
      return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + total } });
    }
    partial = true;
    headers.set("Content-Range", "bytes " + from + "-" + to + "/" + total);
  }
  headers.set("Content-Length", String(to - from + 1));
  const status = partial ? 206 : 200;
  if (request.method === "HEAD") return new Response(null, { status, headers });
  // A native stream: the bytes pass through without running JavaScript per chunk
  // (a JavaScript TransformStream ran out of CPU time after about 100 MB).
  const { readable, writable } = typeof FixedLengthStream === "function"
    ? new FixedLengthStream(to - from + 1) : new TransformStream();
  (async () => {
    try {
      let at = 0;
      for (let i = 0; i < sizes.length; i++) {
        const start = at, end = at + sizes[i] - 1;
        at += sizes[i];
        if (end < from || start > to) continue;
        const a = Math.max(from, start) - start, b = Math.min(to, end) - start;
        const whole = a === 0 && b === sizes[i] - 1;
        const part = await fetch(await r2SignedRequest(env, "GET", pieceKey(i), whole ? "" : "bytes=" + a + "-" + b));
        if ((part.status !== 200 && part.status !== 206) || !part.body) throw new Error("missing part");
        await part.body.pipeTo(writable, { preventClose: true });
      }
      await writable.close();
    } catch (e) { try { await writable.abort(e); } catch (_) {} }
  })();
  return new Response(readable, { status, headers });
}
async function serveFromR2(request, env, url) {
  let key = url.pathname.slice(1);
  try { key = key.split("/").map(decodeURIComponent).join("/"); } catch (_) { return null; }
  if (key.endsWith("/")) key += "index.html";
  const range = request.headers.get("Range") || "";
  let res;
  try { res = await fetch(await r2SignedRequest(env, request.method === "HEAD" ? "HEAD" : "GET", key, range)); }
  catch (_) { return null; }
  if (res.status === 404 && !/\.part\d{3}$/.test(key)) {
    const joined = await joinedFromR2(request, env, key);
    if (joined) return joined;
  }
  if (res.status !== 200 && res.status !== 206) return null;
  const ext = (key.split(".").pop() || "").toLowerCase();
  const headers = new Headers();
  headers.set("Content-Type", R2_TYPES[ext] || res.headers.get("Content-Type") || "application/octet-stream");
  for (const name of ["Content-Length", "Content-Range", "ETag", "Last-Modified", "Accept-Ranges"]) {
    const v = res.headers.get(name); if (v) headers.set(name, v);
  }
  headers.set("Cache-Control", "public, max-age=86400");
  if (/html/.test(headers.get("Content-Type"))) {
    for (const entry of await isolatedEntries(env)) {
      if (url.pathname.startsWith(entry)) { headers.set("Document-Isolation-Policy", "isolate-and-credentialless"); break; }
    }
    // Games share the site's storage, so their pages get the same guard as the
    // downloaded copies (see GAME_GUARD in sw.js): a game clearing its own saves
    // can't wipe the site's settings, favorites or downloaded games.
    if (request.method === "GET" && res.status === 200) {
      let html = await res.text();
      if (!html.includes("__inaboxGuard")) {
        const m = /<head[^>]*>/i.exec(html) || /<html[^>]*>/i.exec(html);
        const at = m ? m.index + m[0].length : 0;
        html = html.slice(0, at) + GAME_GUARD + html.slice(at);
      }
      for (const name of ["Content-Length", "ETag", "Accept-Ranges"]) headers.delete(name);
      return new Response(html, { status: 200, headers });
    }
  }
  return new Response(request.method === "HEAD" ? null : res.body, { status: res.status, headers });
}

function strictAssetPath(pathname) {
  return canonicalAssetPath(pathname).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}
async function serveOfflineFile(request, env, url) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  // Game files live in R2, so ask there first: checking this site's own files under
  // four spellings before every R2 request added a delay to each file of a download.
  if (r2Ready(env)) {
    const fromR2 = await serveFromR2(request, env, url);
    if (fromR2) return fromR2;
  }
  const spellings = [...new Set([
    canonicalAssetPath(url.pathname),
    url.pathname,
    strictAssetPath(url.pathname),
    canonicalAssetPath(url.pathname).replace(/%40/g, "@")
  ])];
  let last = null;
  for (const start of spellings) {
    const seen = new Set();
    let target = new URL(url.toString());
    target.pathname = start;
    for (let hop = 0; hop < 4 && !seen.has(target.pathname); hop++) {
      seen.add(target.pathname);
      const res = await env.ASSETS.fetch(new Request(target.toString(), { method: request.method, headers: request.headers }));
      const location = res.status >= 300 && res.status < 400 ? res.headers.get("Location") : null;
      if (!location) {
        if (res.status === 404) { last = res; break; }
        const headers = new Headers(res.headers);
        headers.delete("Location");
        return new Response(request.method === "HEAD" ? null : res.body, { status: res.status, statusText: res.statusText, headers });
      }
      target = new URL(location, target);
    }
  }
  return last && last.status === 404 ? last : notFound();
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === API_PATH) {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", {status:405, headers:{Allow:"POST"}});
      }
      return handleApi(request, env, ctx);
    }
    if (url.pathname === ELSEWHERE_PATH) return elsewherePage(200);
    if ((url.pathname.startsWith(GAME_PATH) || url.pathname.startsWith("/offline/")) && usedElsewhere(request, url)) return elsewherePage(403);
    if (url.pathname.startsWith(GAME_PATH)) {
      return handleGame(request, env, url);
    }
    if (url.pathname === CHECK_PATH) {
      return handleCheck(request, env);
    }

    // Always prefer the currently deployed Apps Script Index.html.
    // The static asset remains a fallback if the Apps Script endpoint is unavailable.
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const livePage = await serveAppsScriptPage(env);
      if (livePage) return withLibraryIsolation(livePage, request);
    }

    if (url.pathname.startsWith("/offline/")) return serveOfflineFile(request, env, url);

    const asset = await env.ASSETS.fetch(request);
    const headers = new Headers(asset.headers);
    const isHtml = url.pathname === "/" || url.pathname.endsWith(".html");
    let body = asset.body;
    if (isHtml) {
      headers.set("Content-Type", "text/html; charset=utf-8");
      headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
      headers.set("Pragma", "no-cache");
      // The static fallback uses google.script.run too. Give it the same API
      // bridge as the live Apps Script page, otherwise its game list stays
      // on "Loading…" forever when the raw Apps Script page cannot be fetched.
      const html = await asset.text();
      body = injectAppsScriptBridge(html);
      if (url.pathname === "/" || url.pathname === "/index.html") body = injectSaveSupport(body);
      headers.delete("Content-Encoding");
      headers.delete("Content-Length");
      headers.set("X-InABox-Page-Source", "static-fallback-with-api-bridge");
    }
    const response = new Response(body, {
      status:asset.status,
      statusText:asset.statusText,
      headers
    });

    // Only the top-level game library needs cross-origin isolation for
    // SharedArrayBuffer. Applying COEP to standalone game HTML documents
    // breaks many third-party games and their own embedded resources.
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return withLibraryIsolation(response, request);
    }
    return response;
  }
};
