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
  html = html.replace(
    '      const needsEmbedFetch = !code && !!(game && game.hasEmbed);',
    '      const needsEmbedFetch = !code && !!(game && game.hasEmbed);\n' +
    '      const externalGameUrl = !!source && new URL(source, location.href).origin !== location.origin;\n' +
    '      gamePlayerFrame.credentialless = externalGameUrl || !!code || needsEmbedFetch;\n' +
    '      gamePlayerFrame.allow = [gamePlayerFrame.allow, "cross-origin-isolated"].filter(Boolean).join("; ");'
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
  if (html.includes("/inabox-saves.js")) return html;
  const tag = '<script src="/inabox-saves.js"></script>';
  if (/<\/head\s*>/i.test(html)) return html.replace(/<\/head\s*>/i, tag + "</head>");
  return tag + html;
}

async function serveAppsScriptPage(env) {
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

function refreshCatalog(env) {
  if (catalogRefresh) return catalogRefresh;
  const generation = catalogGeneration;
  catalogRefresh = callAppsScript(JSON.stringify({ method: "getGames", args: [] }), env)
    .then(async response => {
      let text = await response.text();
      let ok = false;
      try {
        const data = JSON.parse(text);
        ok = response.status === 200 && data.ok === true;
        if (ok && Array.isArray(data.result)) {
          data.result.forEach(slimGameLinks);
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

async function handleApi(request, env, ctx) {
  const body = await request.text();
  let method = "";
  try { method = String(JSON.parse(body).method || ""); } catch (_) {}

  if (method === "getGames") {
    const age = catalogCache ? Date.now() - catalogCache.savedAt : Infinity;
    if (catalogCache && age < CATALOG_MAX_AGE_MS) {
      if (age > CATALOG_FRESH_MS) ctx.waitUntil(refreshCatalog(env).catch(() => {}));
      return catalogResponse(catalogCache.body, 200, age > CATALOG_FRESH_MS ? "stale" : "fresh");
    }
    const result = await refreshCatalog(env);
    return catalogResponse(result.body, result.status, "origin");
  }

  const response = await callAppsScript(body, env);
  if (CATALOG_CHANGING_METHODS.has(method) && response.status === 200) {
    catalogGeneration++;
    catalogCache = null;
  }
  return response;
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

    // Always prefer the currently deployed Apps Script Index.html.
    // The static asset remains a fallback if the Apps Script endpoint is unavailable.
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const livePage = await serveAppsScriptPage(env);
      if (livePage) return withLibraryIsolation(livePage, request);
    }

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
