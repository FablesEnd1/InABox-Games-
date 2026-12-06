/*
 * InABox Games: runs first inside a link game that runs from its code
 * (see inabox-code-games.json and inabox-saves.js), before any of the
 * game's own scripts.
 *  - data-id: gives the game its own storage area. Its localStorage keys,
 *    IndexedDB databases and caches are stored as "game:<id>:<name>", so
 *    games never overwrite each other's saves or the site's own data, and
 *    the game only sees its own.
 *  - data-hosts (JSON list) + data-origin: requests written with the game's
 *    real address (https://its-site/...) go through the site's Worker
 *    (/__inabox_file/...), so they count as coming from this site.
 */
(function () {
  "use strict";
  var me = document.currentScript;
  if (!me) return;
  var id = me.getAttribute("data-id");
  var hosts = [];
  try { hosts = JSON.parse(me.getAttribute("data-hosts") || "[]") || []; } catch (_) {}
  var origin = me.getAttribute("data-origin") || location.origin;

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

  // Inside a proxied game: requests written with the game's real address
  // (https://its-site/...) also go through the Worker.
  function proxyRequests(HOSTS, ORIGIN) {
    if (window.__inaboxProxyRequests) return;
    window.__inaboxProxyRequests = true;
    var NativeURL = window.URL;
    function rewrite(value) {
      try {
        var u = new NativeURL(String(value), document.baseURI);
        if (/^https?:$/.test(u.protocol) && HOSTS.indexOf(u.host) !== -1) {
          return ORIGIN + "/__inabox_file/" + u.protocol.slice(0, -1) + "/" + u.host + u.pathname + u.search + u.hash;
        }
      } catch (_) {}
      return value;
    }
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
      var srcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
      Object.defineProperty(HTMLImageElement.prototype, "src", { configurable: true, enumerable: srcDesc.enumerable,
        get: function () { return srcDesc.get.call(this); },
        set: function (v) { srcDesc.set.call(this, rewrite(v)); } });
    } catch (_) {}
  }


  if (id) storageNamespace(id);
  if (hosts.length) proxyRequests(hosts, origin);
})();
