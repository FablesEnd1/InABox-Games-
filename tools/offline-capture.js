#!/usr/bin/env node
// Makes offline copies of games for the app's "Offline games" packs.
//
//   node tools/offline-capture.js <games.json> [--only "Title,Title"] [--jobs 2]
//
// <games.json> is the site's game list (the result of getGames). For every game it:
//   1. opens the game in Chromium the way the site does (/g/<id>, its link, its embed
//      code, or its Flash file in Ruffle) and records every file the game loads,
//      then clicks and presses keys so the game starts and loads more;
//   2. saves the files under public/offline/<pack>/<id>/ (files from other websites
//      under _ext/<host>/...), points the game's addresses at the saved copies, and
//      adds a small script so addresses the game builds while running work too;
//   3. opens the saved copy with the internet blocked and keeps it only if the game
//      still shows up and none of its own files are missing.
// Results go to tools/offline-capture-results.json. Then run
//   node tools/offline-manifest.js
// to add the kept games to public/offline-packs.json (and split files over 25 MiB).
"use strict";
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const SITE = "https://inabox-games.fables-end.workers.dev";
const EMBED_ORIGIN = "https://embed.inabox-capture.invalid";
const ROOT_DIR = path.resolve(__dirname, "..");
const OFFLINE_DIR = path.join(ROOT_DIR, "public", "offline");
const RESULTS = path.join(__dirname, "offline-capture-results.json");
// CAPTURE_MAX_MB raises the cap for games that go to R2 (tools/offline-r2.js).
const MAX_BYTES = (Number(process.env.CAPTURE_MAX_MB) || 1200) * 1024 * 1024;
const SMALL_PACK_LIMIT = 50 * 1024 * 1024;
const isolateGames = new Set((process.env.CAPTURE_ISOLATE || "").split(",").filter(Boolean).map(t => titleKey(t)));
const spaGames = new Set((process.env.CAPTURE_SPA || "").split(",").filter(Boolean).map(t => titleKey(t)));

// Pure tracking and ads: blocked while recording, never saved.
const BLOCK = /(^|\.)(google-analytics\.com|googletagmanager\.com|doubleclick\.net|googlesyndication\.com|googleadservices\.com|adservice\.google\.[a-z.]+|adnxs\.com|amazon-adsystem\.com|scorecardresearch\.com|quantserve\.com|hotjar\.com|clarity\.ms|facebook\.net|connect\.facebook\.net|cloudflareinsights\.com|criteo\.(com|net)|pubmatic\.com|rubiconproject\.com|taboola\.com|outbrain\.com|moatads\.com|mc\.yandex\.ru|adsafeprotected\.com|rlcdn\.com|hadronid\.net|playwire\.com|trackjs\.com|sascdn\.com|richaudience\.com|eyeota\.net|turn\.com|getclicky\.com|intergient\.com|vntsm\.io|imasdk\.googleapis\.com|fundingchoicesmessages\.google\.com|pagead2\.googlesyndication\.com|securepubads\.g\.doubleclick\.net|static\.cloudflareinsights\.com|mochiads\.com|mochibot\.com|cpmstar\.com)$/i;

const RUFFLE_RE = /(?:https?:)?\/\/(?:unpkg\.com|cdn\.jsdelivr\.net\/npm)\/@ruffle-rs\/ruffle(?:@[^\/"'\s]*)?(?:\/ruffle(?:\.min)?\.js)?/gi;
const isRuffleFile = u => /^(unpkg\.com|cdn\.jsdelivr\.net)$/.test(u.host) && /\/@ruffle-rs\/ruffle/.test(u.pathname);
const TEXT_EXT = /\.(html?|js|mjs|cjs|css|json|txt|xml|svg|webmanifest|map)$/i;
const TEXT_TYPE = /(text\/|javascript|json|xml|svg)/i;

function slug(title) {
  return String(title).toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "game";
}
function titleKey(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); }
function kindOf(g) {
  const pu = String(g.playUrl || "");
  if (pu.startsWith("/g/")) return "g";
  if (String(g.swfGame) === "True" || g.swfGame === true) return "swf";
  if (g.embedCode || String(g.hasEmbed) === "True" || g.hasEmbed === true) return "embed";
  if (/^https?:/.test(pu)) return "ext";
  return "";
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
// Download with a few tries: busy servers answer 429 ("too many requests") or 5xx.
async function fetchRetry(url, init) {
  let r = null;
  for (const wait of [0, 4000, 12000, 30000]) {
    if (wait) await sleep(wait);
    try { r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, redirect: "follow", signal: AbortSignal.timeout(240000), ...init }); }
    catch (_) { r = null; continue; }
    if (r.status !== 429 && r.status < 500) return r;
  }
  return r;
}

async function api(method, args) {
  const r = await fetch(SITE + "/__inabox_api", { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 InABox offline capture" }, body: JSON.stringify({ method, args }) });
  if (!r.ok) throw new Error(method + " " + r.status);
  return r.json();
}

// Where a recorded address is saved, relative to the game's folder, in URL form.
function relFor(u, gid) {
  if (u.origin === SITE && gid && u.pathname.startsWith("/g/" + gid + "/")) return u.pathname.slice(("/g/" + gid + "/").length);
  if (u.origin === EMBED_ORIGIN) return u.pathname.slice(1);
  if (u.origin === SITE && u.pathname.startsWith("/offline/_shared/")) return null; // already on the site
  if (isRuffleFile(u)) return null; // the shared Flash player is used instead
  return "_ext/" + u.host + u.pathname;
}
function withIndex(rel) { return rel === "" || rel.endsWith("/") ? rel + "index.html" : rel; }
function diskRel(rel) {
  return rel.split("/").map(seg => {
    let d = seg; try { d = decodeURIComponent(seg); } catch (_) {}
    return /[\/\\\0]/.test(d) || d === "." || d === ".." ? seg : d;
  }).join("/");
}

// Some games keep a second copy of their files in browser storage. Offline that copy
// is not needed (the app already keeps the files), and for big games it runs out of
// space and stops the game: let a failed save be ignored.
const CACHE_PUT_GUARD = '(function(){try{var P=Cache.prototype.put;Cache.prototype.put=function(){return P.apply(this,arguments).catch(function(){})}}catch(e){}})();';
function shimScript(root, base) {
  // Keeps the game's own service worker away, and sends addresses on other websites
  // that the game builds while running to the saved copies.
  return '<script id="__noGameSW">(function(){try{var sw=navigator.serviceWorker;if(!sw)return;var fake={unregister:function(){return Promise.resolve(true)},update:function(){return Promise.resolve()},addEventListener:function(){},removeEventListener:function(){}};var noop=function(){return Promise.resolve(fake)};try{Object.defineProperty(sw,"register",{value:noop,configurable:true})}catch(e){try{sw.register=noop}catch(e2){}}}catch(e){}})();' + CACHE_PUT_GUARD + '</script>' +
    '<script id="__offlineAddresses">(function(R,B){var L=location.origin;function m(u){try{if(u==null)return u;var s=String(u);if(!/^(https?:)?\\/\\//i.test(s)&&!(B&&/^\\/(?!\\/)/.test(s)))return u;var x=new URL(s,location.href);if(!/^https?:$/.test(x.protocol))return u;if(x.origin===L){if(/^\\/offline\\//.test(x.pathname)||!B)return u;return B+x.pathname.slice(1)+x.search}return R+"_ext/"+x.host+x.pathname+(/\\/$/.test(x.pathname)?"index.html":"")+x.search}catch(e){return u}}' +
    'var F=window.fetch;if(F)window.fetch=function(i,o){try{if(typeof i==="string"||i instanceof URL)i=m(String(i));else if(i&&i.url){var n=m(i.url);if(n!==i.url)i=new Request(n,i)}}catch(e){}return F.call(this,i,o)};' +
    'var O=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(a,u){if(arguments.length>1)arguments[1]=m(u);return O.apply(this,arguments)};' +
    '[window.HTMLScriptElement,window.HTMLImageElement,window.HTMLMediaElement,window.HTMLSourceElement,window.HTMLIFrameElement,window.HTMLEmbedElement].forEach(function(C){if(!C)return;var d=Object.getOwnPropertyDescriptor(C.prototype,"src");if(d&&d.set)Object.defineProperty(C.prototype,"src",{configurable:true,enumerable:d.enumerable,get:d.get,set:function(v){d.set.call(this,m(v))}})});' +
    'var S=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){if(/^(src|href|data)$/i.test(n)&&!(this instanceof HTMLAnchorElement))v=m(v);return S.call(this,n,v)};' +
    '})(' + JSON.stringify(root) + ',' + JSON.stringify(base || "") + ');</script>';
}
function insertAtHeadStart(html, tags) {
  const m = /<head\b[^>]*>/i.exec(html);
  if (m) return html.slice(0, m.index + m[0].length) + tags + html.slice(m.index + m[0].length);
  const d = /<!doctype[^>]*>/i.exec(html);
  if (d) return html.slice(0, d.index + d[0].length) + tags + html.slice(d.index + d[0].length);
  return tags + html;
}
function stripSiteHelpers(html) {
  // The site's own /g/ page helper is not wanted in the offline copy.
  return html.replace(/<script>\(\(function \(__name\)[\s\S]*?<\/script>/, "").replace(/<script>\(function gameFrame\([\s\S]*?<\/script>/, "");
}
function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function rewriteRootRelative(text, base, isHtml) {
  if (!base) return text;
  if (isHtml) text = text.replace(/(\s(?:src|href|data|poster|action)\s*=\s*["']?)\/(?![\/])(?!offline\/)/gi, "$1" + base);
  return text.replace(/(url\(\s*["']?)\/(?![\/])(?!offline\/)/gi, "$1" + base);
}
function rewriteText(text, root, gid, hosts) {
  if (gid) {
    text = text.split(SITE + "/g/" + gid + "/").join(root).split("/g/" + gid + "/").join(root);
  }
  text = text.split(SITE + "/offline/_shared/").join("/offline/_shared/");
  // Every copy of the Ruffle Flash player uses the one the site already shares.
  text = text.replace(RUFFLE_RE, "/offline/_shared/ruffle/ruffle.js");
  const escRoot = root.replace(/\//g, "\\/");
  for (const host of hosts) {
    const to = root + "_ext/" + host + "/";
    const re = new RegExp("(?:https?:)?//" + escapeRe(host) + "/", "gi");
    text = text.replace(re, to);
    const reEsc = new RegExp("(?:https?:)?\\\\/\\\\/" + escapeRe(host) + "\\\\/", "gi");
    text = text.replace(reEsc, escRoot + "_ext\\/" + host + "\\/");
  }
  return text;
}

function ruffleEmbed(swfUrl) {
  return '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#000}#container{width:100vw;height:100vh}</style>' +
    '<script src="' + SITE + '/offline/_shared/ruffle/ruffle.js"></script></head><body><div id="container"></div><script>' +
    'window.RufflePlayer=window.RufflePlayer||{};window.RufflePlayer.config={autoplay:"on",unmuteOverlay:"hidden",letterbox:"on",splashScreen:false,polyfills:true};' +
    'window.addEventListener("load",function(){var p=window.RufflePlayer.newest().createPlayer();p.style.width="100%";p.style.height="100%";document.getElementById("container").appendChild(p);p.load(' + JSON.stringify(swfUrl) + ');});' +
    '</script></body></html>';
}

async function waitQuiet(state, quietMs, capMs) {
  const start = Date.now();
  while (Date.now() - start < capMs) {
    await sleep(1000);
    if (state.bytes > MAX_BYTES) return;
    if (Date.now() - state.lastActivity > quietMs && state.pending === 0) return;
  }
}
async function poke(page) {
  const vp = page.viewportSize() || { width: 1280, height: 720 };
  for (const [x, y] of [[0.5, 0.5], [0.5, 0.62], [0.5, 0.75], [0.5, 0.4]]) {
    await page.mouse.click(vp.width * x, vp.height * y).catch(() => {});
    await sleep(700);
  }
  for (const key of ["Enter", "Space", "ArrowRight", "KeyZ", "KeyX"]) { await page.keyboard.press(key).catch(() => {}); await sleep(300); }
}

async function capture(browser, game, existingIds) {
  const kind = kindOf(game);
  const gid = kind === "g" ? String(game.playUrl).slice(3) : "";
  let id = gid ? gid.replace(/^x-/, "") : slug(game.title);
  // Never reuse another game's folder name.
  if (existingIds.has(id)) { let n = 2; while (existingIds.has(id + "-copy" + (n > 2 ? n : ""))) n++; id = id + "-copy" + (n > 2 ? n : ""); }
  const result = { title: game.title, id, kind, ok: false, why: "" };
  if (!kind) { result.why = "no way to open it"; return result; }

  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block", ignoreHTTPSErrors: true });
  const files = new Map(); // url (no hash/query) -> { buf, type, isDoc }
  const state = { bytes: 0, lastActivity: Date.now(), pending: 0, partial: new Set(), redirects: new Map(), failed: new Set(), requested: new Set(), big: new Set() };
  let mainUrl = "";
  let embedHtml = "";
  let swfBuf = null;
  try {
    if (kind === "embed") {
      let code = String(game.embedCode || "");
      if (!game.embedFixed) try { const r = await api("getGameEmbed", [game.url]); const c = r && r.result && r.result.embedCode; if (c && c.length >= code.length) code = c; } catch (_) {}
      if (!code.trim()) { result.why = "no embed code"; return result; }
      embedHtml = /^\s*<iframe\b/i.test(code) && !/<html/i.test(code) ? "<!doctype html><html><head><meta charset=utf-8><style>html,body{margin:0;height:100%;overflow:hidden}iframe{width:100%!important;height:100%!important;border:0}</style></head><body>" + code + "</body></html>" : code;
    }
    if (kind === "swf") {
      const r = await fetchRetry(game.swfUrl);
      swfBuf = r && r.ok ? Buffer.from(await r.arrayBuffer()) : null;
      if (!swfBuf || swfBuf.length < 100 || !/^(FWS|CWS|ZWS)/.test(swfBuf.slice(0, 3).toString("latin1"))) { result.why = "couldn't download its Flash file"; return result; }
      embedHtml = ruffleEmbed("game.swf");
    }
    await context.route(EMBED_ORIGIN + "/**", route => {
      const u = new URL(route.request().url());
      if (u.pathname === "/" ) return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: embedHtml });
      if (u.pathname === "/game.swf" && swfBuf) return route.fulfill({ status: 200, contentType: "application/x-shockwave-flash", body: swfBuf });
      return route.continue();
    });
    await context.route("**/*", route => {
      let host = ""; try { host = new URL(route.request().url()).hostname; } catch (_) {}
      if (BLOCK.test(host)) return route.abort("blockedbyclient");
      // Offline game pages are not cross-origin isolated, and some games load different
      // files when they are, so record them the same way (no isolation).
      const req = route.request();
      if (req.resourceType() === "document" && !route.request().url().startsWith(EMBED_ORIGIN)) {
        return (async () => {
          try {
            const resp = await route.fetch({ maxRedirects: 0, timeout: 60000 });
            const headers = { ...resp.headers() };
            for (const name of ["cross-origin-opener-policy", "cross-origin-embedder-policy", "document-isolation-policy"]) delete headers[name];
            delete headers["content-security-policy"]; delete headers["x-frame-options"];
            return route.fulfill({ response: resp, headers });
          } catch (_) { return route.fallback().catch(() => {}); }
        })();
      }
      return route.fallback();
    });
    context.on("request", req => {
      state.pending++; state.lastActivity = Date.now();
      try { const u = new URL(req.url()); if (req.method() === "GET" && /^https?:$/.test(u.protocol) && !BLOCK.test(u.hostname)) state.requested.add(u.origin + u.pathname); } catch (_) {}
    });
    context.on("requestfailed", req => { try { const u = new URL(req.url()); state.failed.add(u.origin + u.pathname); } catch (_) {} state.pending = Math.max(0, state.pending - 1); state.lastActivity = Date.now(); });
    context.on("requestfinished", () => { state.pending = Math.max(0, state.pending - 1); state.lastActivity = Date.now(); });
    context.on("response", async response => {
      const req = response.request();
      if (req.method() !== "GET") return;
      const status = response.status();
      let u; try { u = new URL(response.url()); } catch (_) { return; }
      if (!/^https?:$/.test(u.protocol)) return;
      const key = u.origin + u.pathname;
      if (status >= 300 && status < 400) {
        const loc = response.headers()["location"];
        if (loc) { try { const to = new URL(loc, u); state.redirects.set(key, to.origin + to.pathname); } catch (_) {} }
        return;
      }
      if (status >= 400) { state.failed.add(key); return; }
      if (status === 206) { state.partial.add(key); return; }
      if (status !== 200) return;
      if (files.has(key)) return;
      // Big files are downloaded outside the browser afterwards (keeps the browser small).
      if (Number(response.headers()["content-length"]) > 16 * 1024 * 1024) { state.big.add(key); return; }
      files.set(key, null);
      try {
        const buf = await response.body();
        state.bytes += buf.length;
        files.set(key, { buf, type: response.headers()["content-type"] || "", isDoc: req.resourceType() === "document" });
      } catch (_) { files.delete(key); }
    });

    const page = await context.newPage();
    const start = kind === "g" ? SITE + game.playUrl : kind === "ext" ? game.playUrl : EMBED_ORIGIN + "/";
    const resp = await page.goto(start, { waitUntil: process.env.CAPTURE_WAIT_UNTIL || "load", timeout: (Number(process.env.CAPTURE_OPEN_TIMEOUT) || 90) * 1000 }).catch(e => { result.why = "did not open: " + e.message.split("\n")[0]; return null; });
    if (!resp) return result;
    mainUrl = page.url();
    await waitQuiet(state, 5000, 60000);
    await poke(page);
    await waitQuiet(state, 6000, 90000);
    await poke(page);
    await waitQuiet(state, 5000, 45000);
    for (const key of state.big) { try { const r = await fetch(key, { method: "HEAD", headers: { "User-Agent": "Mozilla/5.0" } }); state.bytes += Number(r.headers.get("content-length")) || 0; } catch (_) {} }
    if (state.bytes > MAX_BYTES) { result.why = "too big (over " + Math.round(MAX_BYTES / 1048576) + " MB)"; return result; }

    // Files that only arrived in pieces, big files, and files the game asked for that
    // weren't recorded (still loading, streamed): download them whole.
    const extra = new Set([...state.partial, ...state.big, ...[...state.requested].filter(k => !files.get(k) && !state.redirects.has(k))]);
    for (const key of extra) {
      if (files.get(key) || key.startsWith(EMBED_ORIGIN) || state.bytes > MAX_BYTES) continue;
      if (/^https:\/\/(unpkg\.com|cdn\.jsdelivr\.net)\/(npm\/)?@ruffle-rs\//.test(key)) continue;
      try { const r = await fetchRetry(key); if (r && r.ok && Number(r.headers.get("content-length") || 0) + state.bytes <= MAX_BYTES) { const buf = Buffer.from(await r.arrayBuffer()); state.bytes += buf.length; files.set(key, { buf, type: r.headers.get("content-type") || "", isDoc: false }); } } catch (_) {}
    }
  } finally {
    await context.close().catch(() => {});
  }

  if (swfBuf) files.set(EMBED_ORIGIN + "/game.swf", { buf: swfBuf, type: "application/x-shockwave-flash", isDoc: false });

  // Lay the files out.
  const entries = [];
  const hosts = new Set();
  for (const [key, f] of files) {
    if (!f) continue;
    const u = new URL(key);
    const rel = relFor(u, gid);
    if (rel == null) continue;
    if (u.origin !== SITE && u.origin !== EMBED_ORIGIN) hosts.add(u.host);
    entries.push({ key, u, rel: withIndex(rel), f });
  }
  // Addresses that redirected: save the file under the address the game asked for too.
  for (const [from, to] of state.redirects) {
    let target = to, hops = 0;
    while (state.redirects.has(target) && hops++ < 5) target = state.redirects.get(target);
    const f = files.get(target);
    if (!f || files.get(from)) continue;
    const u = new URL(from);
    const rel = relFor(u, gid);
    if (rel == null || entries.some(e => e.rel === withIndex(rel))) continue;
    if (u.origin !== SITE && u.origin !== EMBED_ORIGIN) hosts.add(u.host);
    entries.push({ key: from, u, rel: withIndex(rel), f });
  }
  const mainU = new URL(mainUrl);
  const mainRel = withIndex(relFor(mainU, gid) || "index.html");
  if (!entries.some(e => e.rel === mainRel)) { result.why = "the game page itself wasn't recorded"; return result; }
  result.bytes = entries.reduce((n, e) => n + e.f.buf.length, 0);
  const pack = result.bytes > SMALL_PACK_LIMIT ? "over-50-mb" : "under-50-mb";
  const root = "/offline/" + pack + "/" + id + "/";
  const gameDir = path.join(OFFLINE_DIR, pack, id);
  fs.rmSync(gameDir, { recursive: true, force: true });

  const written = new Map(); // disk path -> rel
  for (const e of entries) {
    const disk = path.join(gameDir, diskRel(e.rel));
    if (written.has(disk)) continue;
    // A name that is both a file and a folder can't be saved: keep the first.
    let clash = false;
    for (const w of written.keys()) { if (w.startsWith(disk + path.sep) || disk.startsWith(w + path.sep)) { clash = true; break; } }
    if (clash) continue;
    let buf = e.f.buf;
    const isText = TEXT_EXT.test(e.u.pathname) || TEXT_TYPE.test(e.f.type) || e.rel.endsWith("index.html");
    if (isText && buf.length < 40 * 1024 * 1024 && !buf.includes(0)) {
      let text = buf.toString("utf8");
      // A page with <base href="https://other.site/..."> means "/" addresses are on that site.
      const baseTag = /<base\s[^>]*href=["']?https?:\/\/([^\/"'\s>]+)/i.exec(text);
      text = rewriteText(text, root, gid, hosts);
      // Addresses starting with "/" meant the game's own website: point them at its saved copy.
      const extHost = /^_ext\/([^/]+)\//.exec(e.rel);
      const base = baseTag && new URL(SITE).host !== baseTag[1] ? root + "_ext/" + baseTag[1] + "/" : extHost ? root + "_ext/" + extHost[1] + "/" : e.u.origin === EMBED_ORIGIN ? root : "";
      const isHtml = e.f.isDoc || /\.html?$/i.test(e.rel) || /html/i.test(e.f.type);
      if (isHtml || /\.css$/i.test(e.rel) || /css/i.test(e.f.type)) text = rewriteRootRelative(text, base, isHtml);
      if (e.f.isDoc || e.rel === mainRel) {
        let tags = shimScript(root, base);
        // CAPTURE_SPA lists games whose page picks what to show from its own address
        // (single-page apps): show the game page the address it had on its website.
        if (e.rel === mainRel && spaGames.has(titleKey(game.title))) {
          const dir = root + mainRel.replace(/[^/]*$/, "");
          if (!/<base\s/i.test(text)) tags += '<base href="' + dir + '">';
          tags += '<script>try{history.replaceState(history.state,"",' + JSON.stringify(e.u.pathname) + '+location.search+location.hash)}catch(e){}</script>';
        }
        text = insertAtHeadStart(stripSiteHelpers(text), tags);
      }
      buf = Buffer.from(text, "utf8");
    }
    fs.mkdirSync(path.dirname(disk), { recursive: true });
    fs.writeFileSync(disk, buf);
    written.set(disk, e.rel);
  }
  // The game opens at <root>; make sure <root>index.html leads to the game page.
  if (mainRel !== "index.html") {
    const idx = path.join(gameDir, "index.html");
    if (!fs.existsSync(idx)) {
      fs.writeFileSync(idx, '<!doctype html><meta charset="utf-8"><script>location.replace(' + JSON.stringify(mainRel) + '+location.search+location.hash)</script>');
      written.set(idx, "index.html");
    }
  }
  result.pack = pack;
  result.entry = root;
  // CAPTURE_ISOLATE lists games that need SharedArrayBuffer (cross-origin isolation).
  if (isolateGames.has(titleKey(game.title))) { result.isolate = true; isolatedEntries.add(root); }
  result.flash = kind === "swf" || [...files.keys()].some(k => /\/ruffle\.js$/i.test(k));
  result.files = [...written.values()].map(rel => "/offline/" + pack + "/" + id + "/" + rel);
  result.fileCount = result.files.length;
  result._failedOnline = new Set([...state.failed].map(k => { try { const r = relFor(new URL(k), gid); return r == null ? null : withIndex(r); } catch (_) { return null; } }).filter(Boolean));
  result.bytes = [...written.keys()].reduce((n, p) => n + fs.statSync(p).size, 0);
  return result;
}

// Serves public/offline/ like the site does, streaming files (some are huge).
const TYPES = { ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".mp4": "video/mp4", ".webm": "video/webm" };
const serverMissing = [];
// Entries (/offline/<pack>/<id>/) of games marked isolate (CAPTURE_ISOLATE).
const isolatedEntries = new Set();
let verifyBase = "";
function startVerifyServer() {
  const http = require("http");
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    if (!u.pathname.startsWith("/offline/")) { res.writeHead(404); return res.end(); }
    let rel = u.pathname.slice("/offline/".length);
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.join(OFFLINE_DIR, diskRel(rel));
    let st = null; try { st = fs.statSync(file); } catch (_) {}
    if (!st || !st.isFile()) { serverMissing.push(u.pathname); res.writeHead(404); return res.end(); }
    const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
    const headers = { "Content-Type": type, "Content-Length": st.size, "Access-Control-Allow-Origin": "*", "Cross-Origin-Resource-Policy": "cross-origin" };
    // Games that need SharedArrayBuffer get the same header the site gives them.
    if (/html/.test(type) && [...isolatedEntries].some(e => u.pathname.startsWith(e))) headers["Document-Isolation-Policy"] = "isolate-and-credentialless";
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => { verifyBase = "http://127.0.0.1:" + server.address().port; resolve(server); }));
}

// Opens the saved copy with the internet blocked.
async function verify(_browser, result) {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block" });
  const errors = [];
  await context.route("**/*", route => route.request().url().startsWith(verifyBase + "/") ? route.continue() : route.abort("internetdisconnected"));
  const page = await context.newPage();
  page.on("pageerror", e => errors.push(e.message.slice(0, 120)));
  let shows = "";
  try {
    await page.goto(verifyBase + result.entry, { waitUntil: "load", timeout: 60000 });
    const wait = Number(process.env.VERIFY_WAIT || 14) * 1000;
    await sleep(wait * 0.55);
    await poke(page);
    await sleep(wait * 0.45);
    shows = await page.evaluate(() => {
      const visit = (doc, out) => {
        try {
          doc.querySelectorAll("canvas").forEach(c => { if (c.width > 60 && c.height > 60) out.canvas++; });
          doc.querySelectorAll("ruffle-player, ruffle-embed, ruffle-object").forEach(p => {
            const t = p.shadowRoot ? p.shadowRoot.textContent : "";
            if (/went wrong|failed to load|couldn.t load/i.test(t)) out.bad = true; else out.ruffle++;
          });
          const t = doc.body ? doc.body.innerText.replace(/\s+/g, " ").trim() : "";
          out.text += t.length;
          if (/could ?n[o']t (be )?load|failed to (load|fetch)|error loading|not found|no internet|needs the internet|offline/i.test(t)) out.bad = true;
          doc.querySelectorAll("iframe").forEach(f => { try { if (f.contentDocument) visit(f.contentDocument, out); } catch (_) {} });
        } catch (_) {}
        return out;
      };
      const o = visit(document, { canvas: 0, ruffle: 0, text: 0, bad: false });
      if (o.bad && !o.canvas) return "";
      return o.canvas ? "canvas" : o.ruffle ? "flash" : o.text > 30 ? "page" : "";
    });
    if (process.env.CAPTURE_SHOTS) await page.screenshot({ path: path.join(process.env.CAPTURE_SHOTS, result.id + ".png") }).catch(() => {});
  } catch (e) { errors.push("open: " + e.message.split("\n")[0]); }
  await context.close().catch(() => {});
  await browser.close().catch(() => {});
  const missing = serverMissing.filter(p => p.startsWith(result.entry)).map(p => p.slice(result.entry.length)).filter(p => !/\.(png|jpe?g|gif|webp|svg|ico|mp3|ogg|wav|m4a|mp4|webm|woff2?|ttf|otf|eot)$/i.test(p));
  result.verify = { shows, missing: [...new Set(missing)], errors: errors.slice(0, 3) };
  const failedOnline = result._failedOnline || new Set();
  delete result._failedOnline;
  const badMissing = result.verify.missing.filter(p => {
    if (failedOnline.has(withIndex(p))) return false; // it didn't load online either
    if (/(^|\/)(undefined|null)$/.test(p)) return false;
    const host = /^_ext\/([^/]+)/.exec(p);
    if (host && BLOCK.test(host[1])) return false;
    return !host || /\.(js|wasm|data|unityweb|json|pck|pak|br|gz|bin)$|\.part\d+$/i.test(p);
  });
  result.verify.missing = result.verify.missing.slice(0, 8);
  result.ok = !!shows && badMissing.length === 0;
  if (!result.ok) result.why = !shows ? "nothing showed up offline" : "files it needs weren't saved: " + badMissing.slice(0, 3).join(", ");
  return result;
}

(async () => {
  const args = process.argv.slice(2);
  const verifyServer = await startVerifyServer();
  const listFile = args[0];
  if (!listFile) { console.error("usage: node tools/offline-capture.js <games.json> [--only \"A,B\"] [--jobs 2]"); process.exit(1); }
  const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : ""; };
  let games = JSON.parse(fs.readFileSync(listFile, "utf8")); games = games.result || games;
  const only = opt("--only") ? new Set(opt("--only").split(",").map(titleKey)) : null;
  const skip = new Set((opt("--skip") || "").split(",").filter(Boolean).map(titleKey));
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "public", "offline-packs.json"), "utf8"));
  const have = new Set(manifest.packs.flatMap(p => p.games.map(g => titleKey(g.title))));
  const existingIds = new Set(fs.readdirSync(OFFLINE_DIR).flatMap(d => { try { return fs.readdirSync(path.join(OFFLINE_DIR, d)); } catch (_) { return []; } }));
  const results = fs.existsSync(RESULTS) ? JSON.parse(fs.readFileSync(RESULTS, "utf8")) : {};
  const retry = k => !results[k] || /^error:/.test(results[k].why || "") || (process.env.CAPTURE_RETRY && !results[k].ok);
  const todo = games.filter(g => (only ? only.has(titleKey(g.title)) : !have.has(titleKey(g.title)) && retry(titleKey(g.title))) && !skip.has(titleKey(g.title)));
  if (opt("--verify")) {
    const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
    for (const t of opt("--verify").split(",")) {
      const r = results[titleKey(t)];
      if (!r || !r.entry) { console.log("?    " + t); continue; }
      if (isolateGames.has(titleKey(t))) r.isolate = true;
      if (r.isolate) isolatedEntries.add(r.entry);
      await verify(browser, r);
      if (r.ok) delete r.why;
      fs.writeFileSync(RESULTS, JSON.stringify(results, null, 1));
      console.log((r.ok ? "OK   " : "BAD  ") + r.title + " " + JSON.stringify(r.verify).slice(0, 200));
    }
    await browser.close();
    verifyServer.close();
    return;
  }
  console.log(todo.length + " games to capture");
  const launch = () => chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
  let browser = await launch();
  let relaunching = null;
  const live = async () => {
    if (browser.isConnected()) return browser;
    if (!relaunching) relaunching = launch().then(b => { browser = b; relaunching = null; return b; });
    return relaunching;
  };
  const jobs = Math.max(1, Number(opt("--jobs")) || 2);
  const queue = todo.slice();
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (queue.length) {
      const game = queue.shift();
      const prev = results[titleKey(game.title)];
      if (prev && prev.id) existingIds.delete(prev.id);
      let r;
      try {
        r = await capture(await live(), game, existingIds);
        existingIds.add(r.id);
        if (r.entry && !r.why) await verify(await live(), r);
      } catch (e) { r = { title: game.title, ok: false, why: "error: " + e.message.split("\n")[0] }; }
      if (!r.ok && r.pack && r.id && !process.env.CAPTURE_KEEP) fs.rmSync(path.join(OFFLINE_DIR, r.pack, r.id), { recursive: true, force: true });
      if (r.ok) delete r.why;
      results[titleKey(game.title)] = r;
      fs.writeFileSync(RESULTS, JSON.stringify(results, null, 1));
      console.log((r.ok ? "OK   " : "SKIP ") + game.title + (r.ok ? "  (" + r.fileCount + " files, " + (r.bytes / 1048576).toFixed(1) + " MB)" : "  - " + r.why));
    }
  }));
  await browser.close().catch(() => {});
  verifyServer.close();
})();
