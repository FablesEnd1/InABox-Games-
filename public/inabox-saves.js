/*
  InABox Games — persistent game saves + Refresh button.

  Why this exists: the game library is cross-origin isolated (COEP) so games
  can use SharedArrayBuffer. To let embedded/uploaded games load under that
  policy, the player iframe is marked `credentialless`. Browsers give a
  credentialless iframe a temporary storage partition that is wiped when the
  page closes, so localStorage / IndexedDB saves (scores, progress, save
  files) were lost every time.

  Fix: for games loaded as HTML (uploaded files, embed code), this script
  keeps a copy of each game's localStorage and IndexedDB in the site's own
  permanent IndexedDB, restores it into the iframe before the game starts,
  and copies it back whenever the game saves.
*/
(function () {
  "use strict";
  if (window.__INABOX_SAVES__) return;
  window.__INABOX_SAVES__ = true;

  var FRAME_ID = "game-player-frame";
  var SHIM_MARK = "__INABOX_SAVE_SHIM__";
  var supported = typeof HTMLIFrameElement !== "undefined" &&
    "credentialless" in HTMLIFrameElement.prototype && !!window.indexedDB;
  var srcdocDesc = typeof HTMLIFrameElement !== "undefined" &&
    Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "srcdoc");

  /* ---------------- Parent-side permanent store ---------------- */
  var dbPromise = null;
  function openStore() {
    if (!dbPromise) {
      dbPromise = new Promise(function (resolve, reject) {
        var req = indexedDB.open("inabox-game-saves", 1);
        req.onupgradeneeded = function () { req.result.createObjectStore("saves"); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
      dbPromise.catch(function () { dbPromise = null; });
    }
    return dbPromise;
  }
  var records = {}; // key -> latest record held in memory
  function readSave(key) {
    if (records[key]) return Promise.resolve(records[key]);
    return openStore().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction("saves", "readonly").objectStore("saves").get(key);
        req.onsuccess = function () {
          if (!records[key]) records[key] = req.result || { ls: null, idb: null };
          resolve(records[key]);
        };
        req.onerror = function () { reject(req.error); };
      });
    });
  }
  function writeSave(key, record) {
    record.updated = Date.now();
    openStore().then(function (db) {
      db.transaction("saves", "readwrite").objectStore("saves").put(record, key);
    }).catch(function (error) { console.warn("InABox: could not store game save", error); });
  }

  function currentGameKey() {
    var game = null;
    try { game = typeof activeGame !== "undefined" ? activeGame : null; } catch (_) {}
    if (game) {
      var id = game.url || game.playUrl || game.swfFileId || game.title;
      if (id) return "game:" + String(id);
    }
    var title = document.getElementById("game-player-title");
    return "title:" + (title ? title.textContent.trim() : "unknown");
  }

  /* ---------------- Code that runs inside the game iframe ---------------- */

  // Restores a saved snapshot into the iframe's temporary storage.
  function restoreLoader(TOKEN, ORIGIN) {
    function tell(msg) { msg.token = TOKEN; parent.postMessage(msg, ORIGIN); }
    function withTimeout(promise, ms) {
      return Promise.race([promise, new Promise(function (r) { setTimeout(r, ms); })]);
    }
    function del(name) {
      return withTimeout(new Promise(function (resolve) {
        var r = indexedDB.deleteDatabase(name);
        r.onsuccess = r.onerror = function () { resolve(); };
      }), 3000);
    }
    function create(d) {
      return new Promise(function (resolve) {
        var r = indexedDB.open(d.name, d.version || 1);
        r.onupgradeneeded = function () {
          try {
            var db = r.result;
            (d.stores || []).forEach(function (s) {
              var opts = {};
              if (s.keyPath !== null && s.keyPath !== undefined) opts.keyPath = s.keyPath;
              if (s.autoIncrement) opts.autoIncrement = true;
              var st = db.createObjectStore(s.name, opts);
              (s.indexes || []).forEach(function (ix) {
                st.createIndex(ix.name, ix.keyPath, { unique: !!ix.unique, multiEntry: !!ix.multiEntry });
              });
              var inline = opts.keyPath !== undefined;
              (s.values || []).forEach(function (v, i) {
                if (inline) st.put(v); else st.put(v, s.keys[i]);
              });
            });
          } catch (e) { console.warn("InABox: could not restore database " + d.name, e); }
        };
        r.onsuccess = function () { r.result.close(); resolve(); };
        r.onerror = function () { console.warn("InABox: restore failed for " + d.name, r.error); resolve(); };
      });
    }
    function restore(snap) {
      // The temporary partition is shared by every game opened in this tab,
      // so clear the previous game's data first.
      try { localStorage.clear(); } catch (_) {}
      try { sessionStorage.clear(); } catch (_) {}
      if (snap && snap.ls) {
        Object.keys(snap.ls).forEach(function (k) {
          try { localStorage.setItem(k, snap.ls[k]); } catch (_) {}
        });
      }
      var list = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]);
      return list.then(function (dbs) {
        return Promise.all(dbs.map(function (d) { return del(d.name); }));
      }).then(function () {
        var chain = Promise.resolve();
        ((snap && snap.idb) || []).forEach(function (d) {
          if (d) chain = chain.then(function () { return create(d); });
        });
        return chain;
      });
    }
    window.addEventListener("message", function (e) {
      var d = e.data;
      if (e.source !== parent || !d || d.type !== "inabox-save-restore" || d.token !== TOKEN) return;
      restore(d.snapshot).then(function () {
        tell({ type: "inabox-save-restored", ok: true });
      }, function (err) {
        tell({ type: "inabox-save-restored", ok: false, error: String(err && err.message || err) });
      });
    });
    tell({ type: "inabox-save-ready" });
  }

  // Watches the game's storage and sends copies to the site.
  function saveShim(TOKEN, ORIGIN) {
    if (window.__inaboxSaveShim) return;
    window.__inaboxSaveShim = true;
    function post(msg) {
      msg.type = "inabox-save-data"; msg.token = TOKEN;
      try { parent.postMessage(msg, ORIGIN); } catch (e) { console.warn("InABox: save message failed", e); }
    }

    /* localStorage */
    var ls = null;
    try { ls = window.localStorage; } catch (_) {}
    var lastLs = null, lsTimer = null;
    function lsSnapshot() {
      var o = {};
      for (var i = 0; i < ls.length; i++) { var k = ls.key(i); o[k] = ls.getItem(k); }
      return o;
    }
    function sendLs(force) {
      clearTimeout(lsTimer); lsTimer = null;
      if (!ls) return;
      var snap = lsSnapshot(), json = JSON.stringify(snap);
      if (!force && json === lastLs) return;
      lastLs = json;
      post({ kind: "ls", data: snap });
    }
    function scheduleLs() { clearTimeout(lsTimer); lsTimer = setTimeout(sendLs, 150); }
    if (ls) {
      try { lastLs = JSON.stringify(lsSnapshot()); } catch (_) {}
      ["setItem", "removeItem", "clear"].forEach(function (m) {
        var orig = Storage.prototype[m];
        Storage.prototype[m] = function () {
          var result = orig.apply(this, arguments);
          if (this === ls) scheduleLs();
          return result;
        };
      });
      // Catches direct assignments like localStorage.best = 10.
      setInterval(function () { try { sendLs(false); } catch (_) {} }, 2000);
    }

    /* IndexedDB */
    var idbTimer = null, dumping = false, again = false, waiters = [];
    var origOpen = IDBFactory.prototype.open;
    var origDelete = IDBFactory.prototype.deleteDatabase;
    var origTx = IDBDatabase.prototype.transaction;
    function scheduleIdb() { clearTimeout(idbTimer); idbTimer = setTimeout(dumpIdb, 300); }
    IDBDatabase.prototype.transaction = function (stores, mode) {
      var tx = origTx.apply(this, arguments);
      if (mode && mode !== "readonly") tx.addEventListener("complete", scheduleIdb);
      return tx;
    };
    IDBFactory.prototype.open = function () {
      var req = origOpen.apply(this, arguments);
      req.addEventListener("upgradeneeded", function () {
        req.addEventListener("success", scheduleIdb);
      });
      return req;
    };
    IDBFactory.prototype.deleteDatabase = function () {
      var req = origDelete.apply(this, arguments);
      req.addEventListener("success", scheduleIdb);
      return req;
    };
    function dumpDb(name) {
      return new Promise(function (resolve) {
        var req = origOpen.call(indexedDB, name);
        req.onupgradeneeded = function () { req.transaction.abort(); }; // it no longer exists
        req.onerror = function () { resolve(null); };
        req.onsuccess = function () {
          var db = req.result;
          db.onversionchange = function () { db.close(); };
          var names = Array.prototype.slice.call(db.objectStoreNames);
          var out = { name: db.name, version: db.version, stores: [] };
          if (!names.length) { db.close(); resolve(out); return; }
          var tx = origTx.call(db, names, "readonly");
          names.forEach(function (n) {
            var st = tx.objectStore(n);
            var s = { name: n, keyPath: st.keyPath, autoIncrement: st.autoIncrement, indexes: [], keys: [], values: [] };
            Array.prototype.slice.call(st.indexNames).forEach(function (iname) {
              var ix = st.index(iname);
              s.indexes.push({ name: iname, keyPath: ix.keyPath, unique: ix.unique, multiEntry: ix.multiEntry });
            });
            st.getAllKeys().onsuccess = function (e) { s.keys = e.target.result; };
            st.getAll().onsuccess = function (e) { s.values = e.target.result; };
            out.stores.push(s);
          });
          tx.oncomplete = function () { db.close(); resolve(out); };
          tx.onerror = tx.onabort = function () { db.close(); resolve(null); };
        };
      });
    }
    function dumpIdb() {
      clearTimeout(idbTimer); idbTimer = null;
      if (dumping) { again = true; return; }
      dumping = true;
      var list = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]);
      list.then(function (dbs) {
        // Skip download caches (e.g. UnityCache): large and not save data.
        dbs = dbs.filter(function (d) { return d.name && !/cache/i.test(d.name); });
        return Promise.all(dbs.map(function (d) { return dumpDb(d.name); }));
      }).then(function (all) {
        post({ kind: "idb", data: all.filter(Boolean) });
      }).catch(function (e) {
        console.warn("InABox: could not copy game database", e);
      }).then(function () {
        dumping = false;
        if (again) { again = false; dumpIdb(); return; }
        var w = waiters; waiters = [];
        w.forEach(function (fn) { fn(); });
      });
    }

    /* Flush on request (used before Refresh / Exit) and when leaving. */
    window.addEventListener("message", function (e) {
      var d = e.data;
      if (e.source !== parent || !d || d.type !== "inabox-save-flush" || d.token !== TOKEN) return;
      try { sendLs(false); } catch (_) {}
      waiters.push(function () { post({ kind: "flushed" }); });
      if (!dumping) dumpIdb();
    });
    window.addEventListener("pagehide", function () { try { sendLs(false); } catch (_) {} });
  }

  function loaderHtml(token) {
    return "<!doctype html><html><head><meta charset=\"utf-8\"></head>" +
      "<body style=\"margin:0;background:#000;color:#888;font:14px system-ui,sans-serif;display:grid;place-items:center;height:100vh\">" +
      "Loading saved data...<script>(" + restoreLoader.toString() + ")(" +
      JSON.stringify(token) + "," + JSON.stringify(location.origin) + ");<\/script></body></html>";
  }
  function withShim(html, token) {
    var tag = "<script>/*" + SHIM_MARK + "*/(" + saveShim.toString() + ")(" +
      JSON.stringify(token) + "," + JSON.stringify(location.origin) + ");<\/script>";
    var m = /<head(\s[^>]*)?>/i.exec(html) || /<html(\s[^>]*)?>/i.exec(html) || /<!doctype[^>]*>/i.exec(html);
    if (m) return html.slice(0, m.index + m[0].length) + tag + html.slice(m.index + m[0].length);
    return tag + html;
  }

  /* ---------------- Intercept game srcdoc loads ---------------- */
  var sessions = {}; // token -> { frame, key, html, snapshot, saving }
  var seq = 0;

  function shouldWrap(frame, html) {
    return supported && frame.id === FRAME_ID && frame.credentialless === true &&
      /<script/i.test(html) && html.indexOf(SHIM_MARK) === -1;
  }

  function startSavedGame(frame, html) {
    var token = "s" + (++seq) + "-" + Math.random().toString(36).slice(2);
    var key = currentGameKey();
    var entry = { frame: frame, key: key, html: html, saving: false, flushWaiters: [] };
    sessions[token] = entry;
    frame.__inaboxSaveToken = token;
    frame.__inaboxGameHtml = html;
    entry.snapshot = readSave(key).then(function (rec) { return { ok: true, rec: rec }; },
      function (error) { console.warn("InABox: saves unavailable", error); return { ok: false }; });
    entry.snapshot.then(function (r) {
      if (!r.ok && frame.__inaboxSaveToken === token) loadGame(token, false);
    });
    // Never leave the player stuck if the restore step hangs.
    entry.timer = setTimeout(function () { loadGame(token, false); }, 10000);
    srcdocDesc.set.call(frame, loaderHtml(token));
  }

  function loadGame(token, withSaves) {
    var entry = sessions[token];
    if (!entry || entry.html === null) return;
    clearTimeout(entry.timer);
    var html = entry.html;
    entry.html = null;
    if (entry.frame.__inaboxSaveToken !== token) return;
    entry.saving = withSaves;
    srcdocDesc.set.call(entry.frame, withSaves ? withShim(html, token) : html);
  }

  if (supported && srcdocDesc && srcdocDesc.set) {
    window.addEventListener("message", function (e) {
      var d = e.data;
      if (!d || typeof d !== "object" || typeof d.type !== "string" || d.type.indexOf("inabox-save-") !== 0) return;
      var entry = sessions[d.token];
      if (!entry || e.source !== entry.frame.contentWindow) return;

      if (d.type === "inabox-save-ready") {
        entry.snapshot.then(function (r) {
          if (!r.ok || entry.frame.__inaboxSaveToken !== d.token) return;
          var rec = records[entry.key] || r.rec;
          e.source.postMessage({ type: "inabox-save-restore", token: d.token,
            snapshot: { ls: rec.ls, idb: rec.idb } }, "*");
        });
      } else if (d.type === "inabox-save-restored") {
        if (!d.ok) console.warn("InABox: could not restore save data:", d.error);
        loadGame(d.token, !!d.ok);
      } else if (d.type === "inabox-save-data" && entry.saving) {
        if (d.kind === "ls" || d.kind === "idb") {
          var rec = records[entry.key] || (records[entry.key] = { ls: null, idb: null });
          rec[d.kind] = d.data;
          writeSave(entry.key, rec);
        } else if (d.kind === "flushed") {
          var w = entry.flushWaiters; entry.flushWaiters = [];
          w.forEach(function (fn) { fn(); });
        }
      }
    });
  }

  // Ask the running game to send its latest data; resolves when done (max 2s).
  function flushSaves() {
    var frame = document.getElementById(FRAME_ID);
    var token = frame && frame.__inaboxSaveToken;
    var entry = token && sessions[token];
    if (!entry || !entry.saving || !frame.contentWindow) return Promise.resolve();
    return new Promise(function (resolve) {
      var done = false;
      function finish() { if (!done) { done = true; resolve(); } }
      entry.flushWaiters.push(finish);
      setTimeout(finish, 2000);
      try { frame.contentWindow.postMessage({ type: "inabox-save-flush", token: token }, "*"); }
      catch (_) { finish(); }
    });
  }
  window.inaboxFlushGameSaves = flushSaves;

  /* ---------------- Link games: open on /play when that is safe ---------------- */
  // A game page whose own server sends no Cross-Origin-Embedder-Policy never
  // has cross-origin isolation, even on its own site. Opening it on the
  // (non-isolated) /play page is therefore exactly its normal environment,
  // and there the browser keeps its saves permanently. Games that do send
  // COEP, or whose check fails, stay in the library player as before.
  var srcDesc = typeof HTMLIFrameElement !== "undefined" &&
    Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "src");
  var MODE_KEY = "inabox_game_open_mode_v1";
  var MODE_TTL = 3 * 24 * 60 * 60 * 1000;

  function routingOn() { return window.crossOriginIsolated === true && !!srcDesc && !!srcdocDesc; }
  function externalHttp(value) {
    try {
      var u = new URL(String(value), location.href);
      return /^https?:$/.test(u.protocol) && u.origin !== location.origin ? u.href : null;
    } catch (_) { return null; }
  }
  // Embed code that is nothing but an <iframe> pointing at another site.
  function wrapperFrameUrl(html) {
    if (/<script|<object|<embed|<applet|<meta[^>]+refresh|javascript:|\son[a-z]+\s*=/i.test(html)) return null;
    var doc;
    try { doc = new DOMParser().parseFromString(html, "text/html"); } catch (_) { return null; }
    var frames = doc.querySelectorAll("iframe, frame");
    if (frames.length !== 1 || frames[0].hasAttribute("srcdoc")) return null;
    return externalHttp(frames[0].getAttribute("src") || "");
  }
  function readModes() { try { return JSON.parse(localStorage.getItem(MODE_KEY) || "{}") || {}; } catch (_) { return {}; } }
  function canOpenOnPlayPage(url) {
    var cached = readModes()[url];
    if (cached && Date.now() - cached.t < MODE_TTL) return Promise.resolve(cached.play);
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 8000);
    return fetch("/__inabox_probe?url=" + encodeURIComponent(url), { signal: ctrl && ctrl.signal, cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        clearTimeout(timer);
        if (!d || d.ok !== true) return false; // could not check: keep the old behaviour
        var play = d.needsIsolation === false;
        var modes = readModes(); modes[url] = { play: play, t: Date.now() };
        try { localStorage.setItem(MODE_KEY, JSON.stringify(modes)); } catch (_) {}
        return play;
      })
      .catch(function () { clearTimeout(timer); return false; });
  }
  function playerOpen() {
    var modal = document.getElementById("game-player-modal");
    return !!modal && modal.classList.contains("open");
  }
  function css(el, prop) { try { return el ? getComputedStyle(el).getPropertyValue(prop) : ""; } catch (_) { return ""; } }
  function goToPlayPage(frame, plan) {
    var bar = document.querySelector(".game-player-bar");
    var btn = document.getElementById("game-player-fullscreen");
    var shell = document.querySelector(".game-player-shell");
    var titleEl = document.getElementById("game-player-title");
    var returnScroll = 0;
    try { returnScroll = gameReturnScrollY; } catch (_) { returnScroll = window.scrollY || 0; }
    var allow = String(frame.getAttribute("allow") || "").split(";").map(function (x) { return x.trim(); })
      .filter(function (x) { return x && x !== "cross-origin-isolated"; }).join("; ");
    var data = {
      kind: plan.kind, url: plan.url, html: plan.html,
      title: titleEl ? titleEl.textContent.trim() : "",
      allow: allow, referrerPolicy: frame.getAttribute("referrerpolicy") || "",
      hideBar: !!(shell && shell.classList.contains("hide-game-bar")),
      returnScroll: returnScroll,
      style: {
        barBg: css(bar, "background-color"), barBorder: css(bar, "border-bottom-color"),
        text: css(titleEl, "color"), font: css(document.body, "font-family"),
        btnBg: css(btn, "background-color"), btnBorder: css(btn, "border-top-color"),
        btnColor: css(btn, "color"), btnRadius: css(btn, "border-top-left-radius")
      }
    };
    try { sessionStorage.setItem("inabox-play", JSON.stringify(data)); }
    catch (_) { return false; }
    // Leave the library tidy so Back shows it exactly as it was.
    try { if (typeof closeGame === "function") closeGame(); } catch (_) {}
    try { sessionStorage.setItem("inabox-return-scroll", String(returnScroll || 0)); } catch (_) {}
    location.assign("/play");
    return true;
  }
  function waitingNote(frame) {
    srcdocDesc.set.call(frame, '<!doctype html><body style="margin:0;background:#000;color:#888;font:14px system-ui,sans-serif;display:grid;place-items:center;height:100vh">Starting game...</body>');
  }
  function routeOrProceed(frame, plan, proceed) {
    var token = {};
    frame.__inaboxRouteToken = token;
    waitingNote(frame);
    canOpenOnPlayPage(plan.probeUrl).then(function (play) {
      if (frame.__inaboxRouteToken !== token || !frame.isConnected || !playerOpen()) return;
      frame.__inaboxRouteToken = null;
      if (play && goToPlayPage(frame, plan)) return;
      proceed();
    });
  }

  function setSrcdoc(frame, value) {
    var html = String(value);
    if (shouldWrap(frame, html)) { startSavedGame(frame, html); return; }
    if (frame.id === FRAME_ID) frame.__inaboxSaveToken = null;
    srcdocDesc.set.call(frame, value);
  }

  if (srcdocDesc && srcdocDesc.set && srcDesc && srcDesc.set) {
    Object.defineProperty(HTMLIFrameElement.prototype, "srcdoc", {
      configurable: true,
      enumerable: srcdocDesc.enumerable,
      get: function () { return srcdocDesc.get.call(this); },
      set: function (value) {
        var frame = this;
        if (frame.id !== FRAME_ID) { srcdocDesc.set.call(frame, value); return; }
        frame.__inaboxRouteToken = null;
        var url = routingOn() && playerOpen() ? wrapperFrameUrl(String(value)) : null;
        if (url) {
          routeOrProceed(frame, { kind: "html", html: String(value), probeUrl: url }, function () { setSrcdoc(frame, value); });
          return;
        }
        setSrcdoc(frame, value);
      }
    });
    Object.defineProperty(HTMLIFrameElement.prototype, "src", {
      configurable: true,
      enumerable: srcDesc.enumerable,
      get: function () { return srcDesc.get.call(this); },
      set: function (value) {
        var frame = this;
        if (frame.id !== FRAME_ID) { srcDesc.set.call(frame, value); return; }
        frame.__inaboxRouteToken = null;
        var url = routingOn() && playerOpen() ? externalHttp(value) : null;
        if (url) {
          routeOrProceed(frame, { kind: "url", url: url, probeUrl: url }, function () {
            frame.removeAttribute("srcdoc");
            srcDesc.set.call(frame, value);
          });
          return;
        }
        srcDesc.set.call(frame, value);
      }
    });
  }

  // Coming back from /play: return to where the person was in the library.
  (function restoreScroll() {
    var y = 0;
    try { y = +sessionStorage.getItem("inabox-return-scroll") || 0; sessionStorage.removeItem("inabox-return-scroll"); } catch (_) {}
    if (!y) return;
    var started = Date.now();
    (function attempt() {
      var el = document.scrollingElement || document.documentElement;
      if (el && el.scrollHeight >= y + window.innerHeight - 4) { window.scrollTo(0, y); return; }
      if (Date.now() - started < 10000) setTimeout(attempt, 150);
      else window.scrollTo(0, y);
    })();
  })();

  /* ---------------- Refresh button ---------------- */
  function refreshGame(button) {
    var game = null;
    try { game = typeof activeGame !== "undefined" ? activeGame : null; } catch (_) {}
    if (button) button.disabled = true;
    flushSaves().then(function () {
      var frame = document.getElementById(FRAME_ID);
      try {
        if (game && activeGame === game && typeof openGame === "function" && typeof destroyGameFrame === "function") {
          var y = gameReturnScrollY, overflow = gamePreviousOverflow;
          destroyGameFrame();
          openGame(game);
          // openGame() records the scroll/overflow to restore on exit; keep the originals.
          gameReturnScrollY = y;
          gamePreviousOverflow = overflow;
          return;
        }
      } catch (error) { console.warn("InABox: falling back to a simple frame reload", error); }
      if (!frame) return;
      if (frame.hasAttribute("srcdoc")) {
        frame.srcdoc = frame.__inaboxGameHtml || frame.getAttribute("srcdoc");
      } else {
        try { frame.contentWindow.location.reload(); }
        catch (_) { var src = frame.src; frame.src = "about:blank"; frame.src = src; }
      }
    }).then(function () {
      if (button) setTimeout(function () { button.disabled = false; }, 400);
    });
  }

  function setupButtons() {
    var fullscreen = document.getElementById("game-player-fullscreen");
    if (fullscreen && !document.getElementById("game-player-refresh")) {
      var btn = document.createElement("button");
      btn.id = "game-player-refresh";
      btn.type = "button";
      btn.className = "game-player-action";
      btn.title = "Restart this game (your saves are kept)";
      btn.textContent = "↻ Refresh";
      btn.addEventListener("click", function () { refreshGame(btn); });
      fullscreen.parentNode.insertBefore(btn, fullscreen);
    }

    // Save the game's latest data before "Exit Game" closes it.
    var exit = document.getElementById("game-player-close");
    if (exit && supported) {
      var bypass = false;
      exit.addEventListener("click", function (event) {
        if (bypass) return;
        var frame = document.getElementById(FRAME_ID);
        var entry = frame && frame.__inaboxSaveToken && sessions[frame.__inaboxSaveToken];
        if (!entry || !entry.saving) return;
        event.stopImmediatePropagation();
        event.preventDefault();
        flushSaves().then(function () {
          bypass = true;
          try { exit.click(); } finally { bypass = false; }
        });
      }, true);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setupButtons);
  else setupButtons();
})();
