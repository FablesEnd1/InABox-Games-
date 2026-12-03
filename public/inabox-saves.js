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
  function insertEarly(html, tag) {
    var m = /<head(\s[^>]*)?>/i.exec(html) || /<html(\s[^>]*)?>/i.exec(html) || /<!doctype[^>]*>/i.exec(html);
    if (m) return html.slice(0, m.index + m[0].length) + tag + html.slice(m.index + m[0].length);
    return tag + html;
  }
  function withShim(html, token) {
    return insertEarly(html, "<script>/*" + SHIM_MARK + "*/(" + saveShim.toString() + ")(" +
      JSON.stringify(token) + "," + JSON.stringify(location.origin) + ");<\/script>");
  }

  // Runs first inside a game that shares the site's own storage: lets the game
  // save normally but stops it from wiping the site's settings, favorites and
  // backgrounds (localStorage keys "inabox_*", databases "inabox-*").
  function storageGuard() {
    if (window.__inaboxStorageGuard) return;
    window.__inaboxStorageGuard = true;
    try {
      var P = Storage.prototype, origClear = P.clear, origKey = P.key, origRemove = P.removeItem;
      P.clear = function () {
        var local = null;
        try { local = window.localStorage; } catch (_) {}
        if (this !== local) return origClear.call(this);
        for (var i = this.length - 1; i >= 0; i--) {
          var k = origKey.call(this, i);
          if (k !== null && k.indexOf("inabox_") !== 0) origRemove.call(this, k);
        }
      };
      var F = IDBFactory.prototype, origDelete = F.deleteDatabase;
      F.deleteDatabase = function (name) {
        if (/^inabox-/.test(String(name))) name = "__inabox_protected_no_op__";
        return origDelete.apply(this, [name].concat(Array.prototype.slice.call(arguments, 1)));
      };
    } catch (_) {}
  }
  // Fixes for games written to be hosted at a real web address but loaded
  // here as inline HTML (about:srcdoc):
  //  - new URL(x, document.URL / location.href) throws because the base is
  //    "about:srcdoc"; fall back to the page's <base> address instead. Calls
  //    that already work are not changed.
  //  - new Worker("https://cdn.../worker.js") is refused because workers must
  //    be same-origin; start it through a same-origin blob wrapper instead.
  var COMPAT_MARK = "__INABOX_COMPAT__";
  function srcdocCompat() {
    if (window.__inaboxCompat) return;
    window.__inaboxCompat = true;
    try {
      var OrigURL = window.URL;
      var PatchedURL = function URL(url, base) {
        if (!(this instanceof PatchedURL)) return OrigURL(url, base); // keeps the native TypeError
        if (arguments.length < 2 || base === undefined) return new OrigURL(url);
        try { return new OrigURL(url, base); } catch (e) {
          if (/^about:/i.test(String(base))) return new OrigURL(url, document.baseURI);
          throw e;
        }
      };
      Object.getOwnPropertyNames(OrigURL).forEach(function (k) {
        if (k === "prototype" || k === "length" || k === "name") return;
        try { PatchedURL[k] = OrigURL[k]; } catch (_) {}
      });
      PatchedURL.prototype = OrigURL.prototype;
      if (OrigURL.canParse) PatchedURL.canParse = function (u, b) {
        try { if (arguments.length < 2) new OrigURL(u); else new PatchedURL(u, b); return true; } catch (_) { return false; }
      };
      if (OrigURL.parse) PatchedURL.parse = function (u, b) {
        try { return arguments.length < 2 ? new OrigURL(u) : new PatchedURL(u, b); } catch (_) { return null; }
      };
      window.URL = PatchedURL;

      var OrigWorker = window.Worker;
      if (OrigWorker) {
        var PatchedWorker = function Worker(url, options) {
          var abs = null;
          try { abs = new OrigURL(String(url), document.baseURI); } catch (_) {}
          if (abs && /^https?:$/.test(abs.protocol) && abs.origin !== location.origin) {
            var href = JSON.stringify(abs.href), code;
            if (options && options.type === "module") {
              code = "import " + href + ";";
            } else {
              // Keep relative importScripts()/fetch() inside the worker pointing at its real folder.
              code = "var __b=" + href + ",__i=self.importScripts,__f=self.fetch;" +
                "self.importScripts=function(){return __i.apply(self,Array.prototype.map.call(arguments,function(u){return new URL(u,__b).href;}));};" +
                "if(__f)self.fetch=function(r,o){if(typeof r==='string')r=new URL(r,__b).href;return __f.call(self,r,o);};" +
                "importScripts(__b);";
            }
            var blobUrl = OrigURL.createObjectURL(new Blob([code], { type: "text/javascript" }));
            return new OrigWorker(blobUrl, options);
          }
          return new OrigWorker(url, options);
        };
        PatchedWorker.prototype = OrigWorker.prototype;
        window.Worker = PatchedWorker;
      }
    } catch (_) {}
  }
  function withCompat(html) {
    if (html.indexOf(COMPAT_MARK) !== -1) return html;
    return insertEarly(html, "<script>/*" + COMPAT_MARK + "*/(" + srcdocCompat.toString() + ")();<\/script>");
  }

  function withGuard(html) {
    return insertEarly(html, "<script>(" + storageGuard.toString() + ")();<\/script>");
  }

  // Saves made by the earlier copy-based save layer are moved into the
  // game's normal storage once, without overwriting anything already there.
  var MIGRATED_KEY = "inabox_saves_moved_to_native_v1";
  function createDbFromDump(d) {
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
            (s.values || []).forEach(function (v, i) { if (inline) st.put(v); else st.put(v, s.keys[i]); });
          });
        } catch (e) { console.warn("InABox: could not move save database " + d.name, e); }
      };
      r.onsuccess = function () { r.result.close(); resolve(); };
      r.onerror = function () { resolve(); };
    });
  }
  function moveOldSave(key) {
    var moved = {};
    try { moved = JSON.parse(localStorage.getItem(MIGRATED_KEY) || "{}") || {}; } catch (_) {}
    if (moved[key]) return Promise.resolve();
    var work = readSave(key).then(function (rec) {
      if (!rec || (!rec.ls && !rec.idb)) return;
      if (rec.ls) Object.keys(rec.ls).forEach(function (k) {
        try { if (localStorage.getItem(k) === null) localStorage.setItem(k, rec.ls[k]); } catch (_) {}
      });
      var list = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]);
      return list.then(function (existing) {
        var names = existing.map(function (d) { return d.name; });
        var chain = Promise.resolve();
        (rec.idb || []).forEach(function (d) {
          if (d && names.indexOf(d.name) === -1) chain = chain.then(function () { return createDbFromDump(d); });
        });
        return chain;
      });
    }).then(function () {
      moved[key] = Date.now();
      try { localStorage.setItem(MIGRATED_KEY, JSON.stringify(moved)); } catch (_) {}
    }).catch(function (e) { console.warn("InABox: could not move old save", e); });
    return Promise.race([work, new Promise(function (r) { setTimeout(r, 5000); })]);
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

  /* ---------------- Isolation mode (keeps link games saving in the popup) ---------------- */
  // The library page is normally served with Document-Isolation-Policy
  // ("dip" mode): the library and uploaded games are cross-origin isolated
  // (SharedArrayBuffer works), while games linked from other websites load
  // as normal iframes, so the browser keeps their saves permanently.
  //
  // Two rare cases need the older COOP/COEP setup ("coep" mode):
  //   - a linked game whose own server sends Cross-Origin-Embedder-Policy
  //     (it relies on isolation, which it only gets under coep mode);
  //   - a browser without Document-Isolation-Policy (e.g. Firefox) opening an
  //     uploaded game, which may need SharedArrayBuffer.
  // Then the library reloads once in the right mode and reopens the same game
  // in the popup. The mode is remembered in a cookie read by worker.js.
  var srcDesc = typeof HTMLIFrameElement !== "undefined" &&
    Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "src");
  var MODE = /(?:^|;\s*)inabox_mode=coep(?:;|$)/.test(document.cookie) ? "coep" : "dip";
  var CHECK_KEY = "inabox_game_isolation_check_v1";
  var CHECK_TTL = 3 * 24 * 60 * 60 * 1000;
  var COEP_WORKS_KEY = "inabox_coep_mode_isolates";
  if (MODE === "coep") {
    try { localStorage.setItem(COEP_WORKS_KEY, String(window.crossOriginIsolated === true)); } catch (_) {}
  }
  function coepModeMayIsolate() {
    try { return localStorage.getItem(COEP_WORKS_KEY) !== "false"; } catch (_) { return true; }
  }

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
  function readChecks() { try { return JSON.parse(localStorage.getItem(CHECK_KEY) || "{}") || {}; } catch (_) { return {}; } }
  // Resolves "coep" if the game's own page asks for isolation, "dip" if not,
  // or null if it could not be checked.
  function modeForLink(url) {
    var cached = readChecks()[url];
    if (cached && Date.now() - cached.t < CHECK_TTL) return Promise.resolve(cached.mode);
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 8000);
    return fetch("/__inabox_probe?url=" + encodeURIComponent(url), { signal: ctrl && ctrl.signal, cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        clearTimeout(timer);
        if (!d || d.ok !== true) return null;
        var mode = d.needsIsolation ? "coep" : "dip";
        var checks = readChecks(); checks[url] = { mode: mode, t: Date.now() };
        try { localStorage.setItem(CHECK_KEY, JSON.stringify(checks)); } catch (_) {}
        return mode;
      })
      .catch(function () { clearTimeout(timer); return null; });
  }
  function playerOpen() {
    var modal = document.getElementById("game-player-modal");
    return !!modal && modal.classList.contains("open");
  }
  function activeGameRef() {
    try { return typeof activeGame !== "undefined" ? activeGame : null; } catch (_) { return null; }
  }
  function gameIdentity(game) {
    return game ? String(game.url || game.playUrl || game.title || "") : "";
  }

  var REOPEN_KEY = "inabox-reopen-game";
  var reopenedId = null; // the game this page reloaded for: never switch again for it
  function canSwitchTo(mode) {
    if (mode === MODE || !navigator.cookieEnabled) return false;
    if (mode === "coep" && !coepModeMayIsolate()) return false; // e.g. Safari: no gain
    return !(reopenedId && gameIdentity(activeGameRef()) === reopenedId);
  }
  function switchModeAndReopen(mode) {
    var game = activeGameRef();
    var id = gameIdentity(game);
    if (!id) return false;
    var scroll = 0;
    try { scroll = gameReturnScrollY; } catch (_) { scroll = window.scrollY || 0; }
    try {
      sessionStorage.setItem(REOPEN_KEY, JSON.stringify({ id: id, title: game.title || "", scroll: scroll || 0 }));
    } catch (_) { return false; }
    document.cookie = "inabox_mode=" + mode + "; path=/; max-age=31536000; SameSite=Lax";
    location.reload();
    return true;
  }
  // After a mode switch: reopen the game in the popup once the catalog is loaded.
  (function reopenAfterSwitch() {
    var data = null;
    try { data = JSON.parse(sessionStorage.getItem(REOPEN_KEY) || "null"); sessionStorage.removeItem(REOPEN_KEY); } catch (_) {}
    if (!data || !data.id) return;
    reopenedId = data.id;
    var started = Date.now();
    (function attempt() {
      var list = null;
      try { list = typeof allGames !== "undefined" ? allGames : null; } catch (_) {}
      var match = Array.isArray(list) && list.filter(function (g) { return gameIdentity(g) === data.id; })[0];
      if (match && typeof openGame === "function") {
        window.scrollTo(0, data.scroll || 0);
        openGame(match);
        return;
      }
      if (Date.now() - started < 120000) setTimeout(attempt, 250);
    })();
  })();

  // Some browsers isolate the page but not the frames inside it. Check that an
  // embedded same-origin document really inherits isolation before relying on it.
  var childIsolated = null;
  function frameIsolationWorks() {
    if (childIsolated !== null) return childIsolated;
    childIsolated = false;
    try {
      var probe = document.createElement("iframe");
      probe.style.display = "none";
      (document.body || document.documentElement).appendChild(probe);
      childIsolated = !!(probe.contentWindow && probe.contentWindow.crossOriginIsolated === true);
      probe.remove();
    } catch (_) {}
    return childIsolated;
  }

  function waitingNote(frame) {
    srcdocDesc.set.call(frame, '<!doctype html><body style="margin:0;background:#000;color:#888;font:14px system-ui,sans-serif;display:grid;place-items:center;height:100vh">Starting game...</body>');
  }
  // In dip mode, choose storage per game: linked pages get normal permanent
  // storage; script games get a private partition managed by the save layer
  // above. In coep mode the page's own choice is left untouched.
  function setCredentialless(frame, value) {
    if (MODE === "dip" && supported) frame.credentialless = value;
  }

  function loadLink(frame, url, proceed) {
    var token = {};
    frame.__inaboxRouteToken = token;
    waitingNote(frame);
    modeForLink(url).then(function (needed) {
      if (frame.__inaboxRouteToken !== token || !frame.isConnected || !playerOpen()) return;
      frame.__inaboxRouteToken = null;
      if (needed && canSwitchTo(needed) && switchModeAndReopen(needed)) return;
      setCredentialless(frame, false);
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
        var html = String(value);
        if (playerOpen()) {
          var url = wrapperFrameUrl(html);
          if (url) {
            loadLink(frame, url, function () { setSrcdoc(frame, value); });
            return;
          }
          if (/<script/i.test(html)) {
            html = withCompat(html);
            value = html;
            // Uploaded/embedded game: wants isolation for SharedArrayBuffer.
            var g = activeGameRef();
            var isolatedHere = window.crossOriginIsolated === true && frameIsolationWorks();
            if (MODE === "dip" && !isolatedHere && !(g && g.swfGame) && canSwitchTo("coep") &&
                switchModeAndReopen("coep")) return;
            if (MODE === "dip" && (isolatedHere || !canSwitchTo("coep"))) {
              // Document-Isolation-Policy keeps this game isolated without a
              // credentialless frame, so it uses the browser's normal,
              // permanent storage (localStorage, IndexedDB, OPFS, caches, and
              // any sites it embeds) exactly like a normal web page.
              setCredentialless(frame, false);
              frame.__inaboxSaveToken = null;
              var token = {};
              frame.__inaboxRouteToken = token;
              moveOldSave(currentGameKey()).then(function () {
                if (frame.__inaboxRouteToken !== token || !frame.isConnected) return;
                frame.__inaboxRouteToken = null;
                srcdocDesc.set.call(frame, withGuard(html));
              });
              return;
            }
          }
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
        var url = playerOpen() ? externalHttp(value) : null;
        if (url) {
          loadLink(frame, url, function () {
            frame.removeAttribute("srcdoc");
            srcDesc.set.call(frame, value);
          });
          return;
        }
        if (playerOpen() && /^https?:/i.test(String(value))) setCredentialless(frame, false);
        srcDesc.set.call(frame, value);
      }
    });
  }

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
