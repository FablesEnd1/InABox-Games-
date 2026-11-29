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

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Apps Script ContentService responds to POST with a redirect to a temporary
// script.googleusercontent.com URL. Handle that redirect explicitly so the
// POST is sent only once, then retrieve the temporary response as a GET.
// Fetch the raw Index.html source from Apps Script, not its HtmlService iframe wrapper.

function injectAppsScriptBridge(html) {
  if (html.includes("InABox Apps Script bridge")) return html;
  const bridge = `<script>
  (function () {
    window.google = window.google || {};
    window.google.script = window.google.script || {};
    function makeRunner(success, failure, userObject) {
      return new Proxy({}, {
        get: function (_, method) {
          if (method === "withSuccessHandler") return function (fn) { return makeRunner(fn, failure, userObject); };
          if (method === "withFailureHandler") return function (fn) { return makeRunner(success, fn, userObject); };
          if (method === "withUserObject") return function (obj) { return makeRunner(success, failure, obj); };
          if (method === "then") return undefined;
          return function () {
            var args = Array.prototype.slice.call(arguments);
            fetch("/__inabox_api", {
              method: "POST",
              headers: {"Content-Type":"application/json"},
              body: JSON.stringify({method:String(method), args:args})
            }).then(function (response) {
              return response.json().then(function (data) {
                if (!response.ok || !data || data.ok !== true) {
                  throw new Error(data && data.error ? data.error : "Apps Script request failed.");
                }
                return data.result;
              });
            }).then(function (result) {
              if (typeof success === "function") success(result, userObject);
            }).catch(function (error) {
              if (typeof failure === "function") failure(error, userObject);
              else console.error("InABox Apps Script bridge:", error);
            });
          };
        }
      });
    }
    window.google.script.run = makeRunner(null, null, null);
  })();
  </script>`;
  const headEnd = html.toLowerCase().lastIndexOf("</head>");
  return headEnd >= 0 ? html.slice(0, headEnd) + bridge + html.slice(headEnd) : bridge + html;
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

    // Provide the google.script.run interface used by Index.html via the
    // existing allow-listed Apps Script POST API.
    const bridge = `<script>
    (function () {
      window.google = window.google || {};
      window.google.script = window.google.script || {};
      function makeRunner(success, failure, userObject) {
        return new Proxy({}, {
          get: function (_, method) {
            if (method === "withSuccessHandler") return function (fn) { return makeRunner(fn, failure, userObject); };
            if (method === "withFailureHandler") return function (fn) { return makeRunner(success, fn, userObject); };
            if (method === "withUserObject") return function (obj) { return makeRunner(success, failure, obj); };
            if (method === "then") return undefined;
            return function () {
              var args = Array.prototype.slice.call(arguments);
              fetch("/__inabox_api", {
                method: "POST",
                headers: {"Content-Type":"application/json"},
                body: JSON.stringify({method:String(method), args:args})
              }).then(function (response) {
                return response.json().then(function (data) {
                  if (!response.ok || !data || data.ok !== true) {
                    throw new Error(data && data.error ? data.error : "Apps Script request failed.");
                  }
                  return data.result;
                });
              }).then(function (result) {
                if (typeof success === "function") success(result, userObject);
              }).catch(function (error) {
                if (typeof failure === "function") failure(error, userObject);
                else console.error("InABox Apps Script bridge:", error);
              });
            };
          }
        });
      }
      window.google.script.run = makeRunner(null, null, null);
    })();
    </script>`;
    const headEnd = html.toLowerCase().lastIndexOf("</head>");
    if (headEnd >= 0) html = html.slice(0, headEnd) + bridge + html.slice(headEnd);
    else html = bridge + html;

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

async function callAppsScript(request, env) {
  const endpoint = env.APPS_SCRIPT_EXEC_URL;
  if (!endpoint) return jsonResponse({ok:false,error:"The Apps Script URL is not configured in Cloudflare."}, 500);

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {"Content-Type":"application/json", "Accept":"application/json"},
      body: request.body,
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === API_PATH) {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", {status:405, headers:{Allow:"POST"}});
      }
      return callAppsScript(request, env);
    }

    // Always prefer the currently deployed Apps Script Index.html.
    // The static asset remains a fallback if the Apps Script endpoint is unavailable.
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const livePage = await serveAppsScriptPage(env);
      if (livePage) return livePage;
    }

    const asset = await env.ASSETS.fetch(request);
    const headers = new Headers(asset.headers);
    let assetBody = asset.body;
    if (url.pathname === "/" || url.pathname.endsWith(".html")) {
      headers.set("Content-Type", "text/html; charset=utf-8");
      headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
      headers.set("Pragma", "no-cache");
      const assetHtml = await asset.text();
      assetBody = injectAppsScriptBridge(assetHtml);
    }
    // Keep the browser default cross-origin policy so third-party game iframes can load.
    return new Response(assetBody, {
      status:asset.status,
      statusText:asset.statusText,
      headers
    });
  }
};
