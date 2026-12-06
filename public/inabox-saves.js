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
  // The library page is served with Document-Isolation-Policy ("dip" mode):
  // the library and uploaded games are cross-origin isolated (SharedArrayBuffer
  // works) while games linked from other websites load as normal iframes, so
  // the browser keeps their saves permanently.
  //
  // Browsers that cannot isolate this way but support credentialless iframes
  // (older Chrome) get the original COOP/COEP setup ("coep" mode) from their
  // next visit, via the cookie inabox_iso=coep read by worker.js. The page is
  // never reloaded to switch.
  var srcDesc = typeof HTMLIFrameElement !== "undefined" &&
    Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "src");
  var MODE = /(?:^|;\s*)inabox_iso=coep(?:;|$)/.test(document.cookie) ? "coep" : "dip";
  // Remove the cookie used by the earlier reload-based switching.
  if (/(?:^|;\s*)inabox_mode=/.test(document.cookie)) {
    document.cookie = "inabox_mode=; path=/; max-age=0; SameSite=Lax";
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
  function playerOpen() {
    var modal = document.getElementById("game-player-modal");
    return !!modal && modal.classList.contains("open");
  }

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
  function dipWorksHere() { return window.crossOriginIsolated === true && frameIsolationWorks(); }

  // Remember for next time if this browser needs the older isolation mode.
  function chooseModeForNextVisit() {
    if (MODE !== "dip" || !supported || !navigator.cookieEnabled) return;
    if (!dipWorksHere()) {
      document.cookie = "inabox_iso=coep; path=/; max-age=31536000; SameSite=Lax";
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", chooseModeForNextVisit);
  else chooseModeForNextVisit();

  // In dip mode, linked pages get normal permanent storage. In coep mode the
  // page's own (credentialless) choice is left untouched.
  function setCredentialless(frame, value) {
    if (MODE === "dip" && supported) frame.credentialless = value;
  }

  function setSrcdoc(frame, value) {
    var html = String(value);
    if (shouldWrap(frame, html)) { startSavedGame(frame, html); return; }
    if (frame.id === FRAME_ID) frame.__inaboxSaveToken = null;
    srcdocDesc.set.call(frame, value);
  }


  /* ---------------- Link games that run from their code ---------------- */
  // Games listed in /inabox-code-games.json are fetched through the Worker and
  // run inside the popup as part of this site, instead of being framed from
  // their own website, so their saves belong to this site. Each game gets its
  // own storage area ("game:<id>:" keys and databases), so games never
  // overwrite each other's saves. If the code cannot be fetched the game is
  // opened from its link as before.
  var codeGames = {};
  if (window.fetch) fetch("/inabox-code-games.json", { cache: "no-cache" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) { codeGames = (d && d.games) || {}; })
    .catch(function () {});

  // Players can switch a converted game back to its original site with the
  // "Play from original site" button; remembered in this browser.
  var LINK_PREF_KEY = "inabox_play_from_original_v1";
  function prefersLink(url) {
    try { return (JSON.parse(localStorage.getItem(LINK_PREF_KEY) || "[]") || []).indexOf(url) !== -1; } catch (_) { return false; }
  }
  function setPrefersLink(url, on) {
    var list = [];
    try { list = JSON.parse(localStorage.getItem(LINK_PREF_KEY) || "[]") || []; } catch (_) {}
    list = list.filter(function (u) { return u !== url; });
    if (on) list.push(url);
    try { localStorage.setItem(LINK_PREF_KEY, JSON.stringify(list)); } catch (_) {}
  }

  function codeGameFor(url) {
    var forced = window.__inaboxCodeGameTest; // used by the test suite only
    if (forced && forced.url === url) return forced;
    if (!Object.prototype.hasOwnProperty.call(codeGames, url)) return null;
    return prefersLink(url) ? null : codeGames[url];
  }

  // The game bar button: "Play from original site" while a converted game
  // runs here, "Play on this site" when the player switched it back.
  function updateOriginalButton(url, mode) {
    var btn = document.getElementById("game-player-original");
    if (!btn) return;
    btn.__inaboxUrl = url || null;
    btn.__inaboxMode = mode || null;
    btn.hidden = !mode;
    btn.textContent = mode === "code" ? "Play from original site" : "Play on this site";
    btn.title = mode === "code"
      ? "If this game does not work here, open it from its original website instead (saves stay on that website)"
      : "Run this game on this site again, so its saves can be downloaded";
  }

  function escapeAttr(v) { return String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }

  // "files": "proxy" games load their own site's files through the Worker
  // (/__inabox_file/...), so they count as coming from this site.
  function proxiedUrl(href) {
    try {
      var u = new URL(href);
      if (!/^https?:$/.test(u.protocol)) return href;
      return location.origin + "/__inabox_file/" + u.protocol.slice(0, -1) + "/" + u.host + u.pathname + u.search + u.hash;
    } catch (_) { return href; }
  }

  // The script that gives a game its own storage area (inabox-game-frame.js).
  function gameFrameScript(id, hosts) {
    return "<script src=\"" + escapeAttr(location.origin + "/inabox-game-frame.js") + "\" data-id=\"" + escapeAttr(id) +
      "\" data-hosts=\"" + escapeAttr(JSON.stringify(hosts || [])) + "\" data-origin=\"" + escapeAttr(location.origin) + "\"><\/script>";
  }

  // Converted games run as part of this site, so they are sandboxed: they can
  // do everything a game needs (scripts, saves, fullscreen, pop-ups, controls)
  // but cannot navigate the site itself away (some games try to "break out"
  // of frames they are shown in).
  var GAME_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-modals allow-popups " +
    "allow-popups-to-escape-sandbox allow-pointer-lock allow-downloads allow-orientation-lock " +
    "allow-presentation allow-storage-access-by-user-activation";
  function sandboxGame(frame, on) {
    // (The frame can be rebuilt from a copy, so check the attribute itself.)
    if (on) frame.setAttribute("sandbox", GAME_SANDBOX);
    else if (frame.getAttribute("sandbox") === GAME_SANDBOX) frame.removeAttribute("sandbox");
  }

  // Point the game's relative links at its real web address and give it its
  // own storage area. Runs before any of the game's own scripts.
  function prepareCodeHtml(html, base, info) {
    var id = info.id || base, proxy = info.files === "proxy";
    var hosts = [];
    var addHost = function (href) { try { var h = new URL(href).host; if (hosts.indexOf(h) === -1) hosts.push(h); } catch (_) {} };
    addHost(base);
    (info.hosts || []).forEach(function (h) { if (hosts.indexOf(h) === -1) hosts.push(h); });
    var hasBase = false;
    html = html.replace(/<base\b([^>]*?)\bhref\s*=\s*(["']?)([^"'\s>]*)\2([^>]*)>/i, function (all, a, q, href, b) {
      hasBase = true;
      var abs = base;
      try { abs = new URL(href, base).href; } catch (_) {}
      if (proxy) { addHost(abs); abs = proxiedUrl(abs); }
      return "<base" + a + "href=\"" + escapeAttr(abs) + "\"" + b + ">";
    });
    var tags = gameFrameScript(id, proxy ? hosts : []);
    if (!hasBase) tags = "<base href=\"" + escapeAttr(proxy ? proxiedUrl(base) : base) + "\">" + tags;
    return insertEarly(html, tags);
  }

  function loadingHtml(title) {
    return "<!doctype html><body style=\"margin:0;background:#000;color:#888;font:14px system-ui,sans-serif;display:grid;place-items:center;height:100vh\">Loading " +
      String(title || "game").replace(/[&<>]/g, "") + "...</body>";
  }

  function startCodeGame(frame, url, info) {
    sandboxGame(frame, true);
    setCredentialless(frame, false);
    if (info.files === "page") {
      // Served as a real page on this site at /__inabox_file/<scheme>/<host>/<path>,
      // for games that work out their own address from location.
      frame.removeAttribute("srcdoc");
      srcDesc.set.call(frame, proxiedUrl(url) + (/\?/.test(proxiedUrl(url)) ? "&" : "?") + "__inabox_game=" + encodeURIComponent(info.id || url));
      return;
    }
    var token = {};
    frame.__inaboxCodeToken = token;
    var still = function () { return frame.__inaboxCodeToken === token && frame.isConnected && playerOpen(); };
    var title = "";
    try { title = activeGame && activeGame.title; } catch (_) {}
    srcdocDesc.set.call(frame, loadingHtml(title));
    var asLink = function () {
      if (!still()) return;
      frame.__inaboxCodeToken = null;
      frame.removeAttribute("srcdoc");
      sandboxGame(frame, false);
      setCredentialless(frame, false);
      srcDesc.set.call(frame, url);
    };
    fetch("/__inabox_page?url=" + encodeURIComponent(url), { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!still()) return;
        if (!d || !d.ok || typeof d.html !== "string") throw new Error((d && d.error) || "no page");
        frame.__inaboxCodeToken = null;
        frame.__inaboxKeepSandbox = true;
        frame.srcdoc = prepareCodeHtml(d.html, d.base || url, info);
      })
      .catch(function (e) {
        console.warn("InABox: opening " + url + " from its link instead (" + (e && e.message) + ")");
        asLink();
      });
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
        frame.__inaboxCodeToken = null;
        if (frame.__inaboxKeepSandbox) frame.__inaboxKeepSandbox = false;
        else { sandboxGame(frame, false); updateOriginalButton(null, null); }
        var html = String(value);
        if (playerOpen()) {
          if (wrapperFrameUrl(html)) {
            // Embed code that only frames another site: treat it like a link game.
            setCredentialless(frame, false);
          } else if (/<script/i.test(html)) {
            html = withCompat(html);
            value = html;
            if (MODE === "dip") {
              // The game uses the browser's normal, permanent storage
              // (localStorage, IndexedDB, OPFS, caches, and any sites it
              // embeds) exactly like a normal web page.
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
        if (frame.id === FRAME_ID) {
          frame.__inaboxRouteToken = null;
          frame.__inaboxCodeToken = null;
          if (playerOpen() && /^https?:/i.test(String(value))) {
            var info = codeGameFor(String(value));
            if (info && window.fetch) { updateOriginalButton(String(value), "code"); startCodeGame(frame, String(value), info); return; }
            var listed = Object.prototype.hasOwnProperty.call(codeGames, String(value));
            updateOriginalButton(String(value), listed ? "link" : null);
            sandboxGame(frame, false);
            setCredentialless(frame, false);
          }
        }
        srcDesc.set.call(frame, value);
      }
    });
  }


  /* ---------------- Download / load saves (Personal Settings) ---------------- */
  // Copies this browser's saves for games that run on this site (uploaded and
  // embedded games, and link games that run from their code), plus favorites
  // and personal settings, to one file that can be loaded in another browser.
  // Games opened from other websites keep their saves on those websites.
  // Never included: the admin sign-in, download caches (big game files the
  // browser can fetch again) and uploaded background videos.
  var BACKUP_FORMAT = "inabox-saves";
  var SKIP_KEYS = ["inabox_admin_device_token_v1", "inabox_admin_mode_enabled_v1"];
  function skipDatabase(name) {
    return !name || /cache/i.test(name) || /^inabox-(catalog-cache|personal-backgrounds|shared-backgrounds)/.test(name);
  }

  function toBase64(bytes) {
    var out = "", CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) out += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(out);
  }
  function fromBase64(text) {
    var bin = atob(text), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  var TYPED = ["Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array",
    "Uint32Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array", "DataView"];

  // Stored values can hold binary data, dates and blobs, which JSON cannot;
  // they are written as tagged objects ({"$ab": ...}) and turned back on load.
  function encodeValue(v) {
    if (v === undefined) return Promise.resolve({ $u: 1 });
    if (typeof v === "bigint") return Promise.resolve({ $bi: String(v) });
    if (typeof v === "number" && !isFinite(v)) return Promise.resolve({ $num: String(v) });
    if (v === null || typeof v !== "object") return Promise.resolve(v);
    if (v instanceof Date) return Promise.resolve({ $date: v.getTime() });
    if (v instanceof RegExp) return Promise.resolve({ $re: [v.source, v.flags] });
    if (v instanceof ArrayBuffer) return Promise.resolve({ $ab: toBase64(new Uint8Array(v)) });
    if (ArrayBuffer.isView(v)) {
      var name = v.constructor && v.constructor.name;
      return Promise.resolve({ $ta: TYPED.indexOf(name) !== -1 ? name : "Uint8Array",
        b: toBase64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) });
    }
    if (typeof Blob !== "undefined" && v instanceof Blob) {
      return v.arrayBuffer().then(function (buf) {
        var out = { $blob: toBase64(new Uint8Array(buf)), type: v.type };
        if (typeof File !== "undefined" && v instanceof File) { out.name = v.name; out.lastModified = v.lastModified; }
        return out;
      });
    }
    if (v instanceof Map) {
      return Promise.all(Array.from(v).map(function (kv) { return Promise.all([encodeValue(kv[0]), encodeValue(kv[1])]); }))
        .then(function (pairs) { return { $map: pairs }; });
    }
    if (v instanceof Set) return Promise.all(Array.from(v).map(encodeValue)).then(function (a) { return { $set: a }; });
    if (Array.isArray(v)) return Promise.all(Array.prototype.map.call(v, encodeValue));
    var keys = Object.keys(v), tagged = false;
    return Promise.all(keys.map(function (k) { if (k.charAt(0) === "$") tagged = true; return encodeValue(v[k]); }))
      .then(function (vals) {
        var o = {};
        keys.forEach(function (k, i) { o[k] = vals[i]; });
        return tagged ? { $obj: o } : o;
      });
  }
  function decodeValue(v) {
    if (v === null || typeof v !== "object") return v;
    if (Array.isArray(v)) return v.map(decodeValue);
    if ("$u" in v) return undefined;
    if ("$bi" in v) return BigInt(v.$bi);
    if ("$num" in v) return Number(v.$num);
    if ("$date" in v) return new Date(v.$date);
    if ("$re" in v) return new RegExp(v.$re[0], v.$re[1]);
    if ("$ab" in v) return fromBase64(v.$ab).buffer;
    if ("$ta" in v) {
      var buf = fromBase64(v.b).buffer, Ctor = window[v.$ta];
      if (v.$ta === "DataView") return new DataView(buf);
      return Ctor ? new Ctor(buf) : new Uint8Array(buf);
    }
    if ("$blob" in v) {
      var bytes = fromBase64(v.$blob);
      if (v.name !== undefined && typeof File !== "undefined") return new File([bytes], v.name, { type: v.type, lastModified: v.lastModified });
      return new Blob([bytes], { type: v.type });
    }
    if ("$map" in v) return new Map(v.$map.map(function (kv) { return [decodeValue(kv[0]), decodeValue(kv[1])]; }));
    if ("$set" in v) return new Set(v.$set.map(decodeValue));
    var src = "$obj" in v ? v.$obj : v, o = {};
    Object.keys(src).forEach(function (k) { o[k] = decodeValue(src[k]); });
    return o;
  }

  function readDatabase(name) {
    return new Promise(function (resolve) {
      var req;
      try { req = indexedDB.open(name); } catch (_) { resolve(null); return; }
      req.onupgradeneeded = function () { req.transaction.abort(); };
      req.onerror = req.onblocked = function () { resolve(null); };
      req.onsuccess = function () {
        var db = req.result;
        db.onversionchange = function () { db.close(); };
        var names = Array.prototype.slice.call(db.objectStoreNames);
        var out = { name: name, version: db.version, stores: [] };
        if (!names.length) { db.close(); resolve(out); return; }
        var tx;
        try { tx = db.transaction(names, "readonly"); } catch (_) { db.close(); resolve(null); return; }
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

  function exportSaves() {
    var data = { format: BACKUP_FORMAT, version: 1, savedAt: new Date().toISOString(), localStorage: {}, databases: [] };
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k !== null && SKIP_KEYS.indexOf(k) === -1) data.localStorage[k] = localStorage.getItem(k);
      }
    } catch (_) {}
    var list = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]);
    return list.then(function (dbs) {
      var chain = Promise.resolve();
      dbs.forEach(function (d) {
        if (skipDatabase(d.name)) return;
        chain = chain.then(function () { return readDatabase(d.name); }).then(function (dump) {
          if (!dump) return;
          return Promise.all(dump.stores.map(function (s) {
            return Promise.all([encodeValue(s.keys), encodeValue(s.values)]).then(function (kv) { s.keys = kv[0]; s.values = kv[1]; });
          })).then(function () { data.databases.push(dump); });
        });
      });
      return chain;
    }).then(function () { return data; });
  }

  function deleteDatabase(name) {
    return new Promise(function (resolve) {
      var req = indexedDB.deleteDatabase(name), done = false;
      var finish = function () { if (!done) { done = true; resolve(); } };
      req.onsuccess = req.onerror = finish;
      req.onblocked = function () { setTimeout(finish, 3000); };
    });
  }

  function writeDatabase(d) {
    return deleteDatabase(d.name).then(function () {
      return new Promise(function (resolve, reject) {
        var req = indexedDB.open(d.name, d.version || 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          (d.stores || []).forEach(function (s) {
            var opts = {};
            if (s.keyPath !== null && s.keyPath !== undefined) opts.keyPath = s.keyPath;
            if (s.autoIncrement) opts.autoIncrement = true;
            var st = db.createObjectStore(s.name, opts);
            (s.indexes || []).forEach(function (ix) {
              st.createIndex(ix.name, ix.keyPath, { unique: !!ix.unique, multiEntry: !!ix.multiEntry });
            });
            var keys = decodeValue(s.keys) || [], values = decodeValue(s.values) || [];
            var inline = opts.keyPath !== undefined;
            values.forEach(function (v, i) { if (inline) st.put(v); else st.put(v, keys[i]); });
          });
        };
        req.onsuccess = function () { req.result.close(); resolve(); };
        req.onerror = function () { reject(req.error || new Error("could not write " + d.name)); };
        req.onblocked = function () { reject(new Error(d.name + " is in use; close the game and try again")); };
      });
    });
  }

  function importSaves(data) {
    if (!data || data.format !== BACKUP_FORMAT || typeof data.localStorage !== "object" || !Array.isArray(data.databases)) {
      return Promise.reject(new Error("This is not an InABox Games saves file."));
    }
    // Let go of this page's own connection to the copy-based save store so it can be replaced.
    if (dbPromise) { dbPromise.then(function (db) { db.close(); }, function () {}); dbPromise = null; }
    Object.keys(records).forEach(function (k) { delete records[k]; });
    var count = 0;
    Object.keys(data.localStorage || {}).forEach(function (k) {
      if (SKIP_KEYS.indexOf(k) !== -1) return;
      try { localStorage.setItem(k, String(data.localStorage[k])); count++; } catch (_) {}
    });
    var failed = [];
    var chain = Promise.resolve();
    data.databases.forEach(function (d) {
      if (!d || skipDatabase(d.name)) return;
      chain = chain.then(function () { return writeDatabase(d); })
        .then(function () { count++; }, function (e) { failed.push(d.name); console.warn("InABox: could not load " + d.name, e); });
    });
    return chain.then(function () { return { count: count, failed: failed }; });
  }

  function setupSavesSection() {
    var actions = document.querySelector("#site-settings-backdrop .site-settings-actions");
    if (!actions || document.getElementById("settings-saves")) return;
    var box = document.createElement("div");
    box.className = "site-settings-field";
    box.id = "settings-saves";
    box.innerHTML = '<label>Game saves</label>' +
      '<p style="margin:0">Download your game progress, favorites and settings as a file, then load it in another browser or on another computer. ' +
      'This covers games that run on this site. Games that open from another website keep their saves on that website.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button id="settings-saves-export" type="button">Download my saves</button>' +
      '<button id="settings-saves-import" type="button">Load saves from a file</button></div>' +
      '<input id="settings-saves-file" type="file" accept=".json,application/json" hidden>' +
      '<p id="settings-saves-status" style="margin:0" aria-live="polite"></p>';
    actions.parentNode.insertBefore(box, actions);
    var status = box.querySelector("#settings-saves-status");
    var exportBtn = box.querySelector("#settings-saves-export");
    var importBtn = box.querySelector("#settings-saves-import");
    var fileInput = box.querySelector("#settings-saves-file");
    var busy = function (on) { exportBtn.disabled = importBtn.disabled = on; };

    exportBtn.addEventListener("click", function () {
      busy(true);
      status.textContent = "Collecting your saves...";
      flushSaves().then(exportSaves).then(function (data) {
        var blob = new Blob([JSON.stringify(data)], { type: "application/json" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "inabox-saves-" + data.savedAt.slice(0, 10) + ".json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
        status.textContent = "Saves downloaded (" + Math.max(1, Math.round(blob.size / 1024)) + " KB).";
      }).catch(function (e) {
        status.textContent = "Could not download saves: " + (e && e.message || e);
      }).then(function () { busy(false); });
    });

    importBtn.addEventListener("click", function () {
      if (playerOpen()) { status.textContent = "Close the game first, then load your saves."; return; }
      fileInput.value = "";
      fileInput.click();
    });
    fileInput.addEventListener("change", function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (!confirm("Load saves from " + file.name + "?\n\nSaves in this browser for the same games will be replaced by the ones in the file.")) return;
      busy(true);
      status.textContent = "Loading saves...";
      file.text().then(function (text) {
        var data;
        try { data = JSON.parse(text); } catch (_) { throw new Error("This is not an InABox Games saves file."); }
        return importSaves(data);
      }).then(function (r) {
        status.textContent = r.failed.length
          ? "Saves loaded, except: " + r.failed.join(", ") + ". Close any open game and try again."
          : "Saves loaded. Reload the page to see restored favorites and settings.";
      }).catch(function (e) {
        status.textContent = "Could not load saves: " + (e && e.message || e);
      }).then(function () { busy(false); });
    });
  }
  window.inaboxExportSaves = exportSaves;
  window.inaboxImportSaves = importSaves;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setupSavesSection);
  else setupSavesSection();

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

    if (fullscreen && !document.getElementById("game-player-original")) {
      var orig = document.createElement("button");
      orig.id = "game-player-original";
      orig.type = "button";
      orig.className = "game-player-action";
      orig.hidden = true;
      orig.addEventListener("click", function () {
        if (!orig.__inaboxUrl) return;
        setPrefersLink(orig.__inaboxUrl, orig.__inaboxMode === "code");
        refreshGame(document.getElementById("game-player-refresh"));
      });
      fullscreen.parentNode.insertBefore(orig, document.getElementById("game-player-refresh") || fullscreen);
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
