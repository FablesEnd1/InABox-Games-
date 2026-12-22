// Runs inside every game page (added by worker.js and sw.js, before the game's own
// scripts). The library page (controls.js) can't reach into a game, so it sends
// messages and this presses the keys: on-screen buttons, controllers, changed keys
// and the controller's mouse pointer. Does nothing when a game is opened on its own.

// Games only play on this site or from a downloaded file: when another website shows a
// game inside its own page, a short message with a link opens instead (see worker.js).
(function () {
  "use strict";
  if (window.parent === window) return;
  var here = "";
  try { here = new URL(document.currentScript.src).origin; } catch (e) { return; }
  // Only for pages that came from this site; a downloaded page that has its own copy is left alone.
  if (location.origin !== here) return;
  var above = location.ancestorOrigins ? [].slice.call(location.ancestorOrigins) : [];
  if (!location.ancestorOrigins && document.referrer) { try { above = [new URL(document.referrer).origin]; } catch (e) {} }
  if (!above.some(function (o) { return /^https?:/i.test(o) && o !== here; })) return;
  try { window.stop(); } catch (e) {}
  location.replace(here + "/__inabox_elsewhere");
  throw new Error("This game plays on InABox Games.");
})();

(function () {
  "use strict";
  if (window.__inaboxKeys || window.parent === window) return;
  window.__inaboxKeys = true;

  var NAMED = {
    Space: [" ", 32], Enter: ["Enter", 13], Escape: ["Escape", 27], Tab: ["Tab", 9], Backspace: ["Backspace", 8],
    ArrowLeft: ["ArrowLeft", 37], ArrowUp: ["ArrowUp", 38], ArrowRight: ["ArrowRight", 39], ArrowDown: ["ArrowDown", 40],
    ShiftLeft: ["Shift", 16], ShiftRight: ["Shift", 16], ControlLeft: ["Control", 17], ControlRight: ["Control", 17], AltLeft: ["Alt", 18],
    Comma: [",", 188], Period: [".", 190], Slash: ["/", 191], Semicolon: [";", 186], Quote: ["'", 222],
    BracketLeft: ["[", 219], BracketRight: ["]", 221], Minus: ["-", 189], Equal: ["=", 187]
  };
  function info(code) {
    if (NAMED[code]) return NAMED[code];
    var m = /^Key([A-Z])$/.exec(code);
    if (m) return [m[1].toLowerCase(), m[1].charCodeAt(0)];
    m = /^Digit(\d)$/.exec(code);
    if (m) return [m[1], 48 + Number(m[1])];
    m = /^F(\d\d?)$/.exec(code);
    return m ? ["F" + m[1], 111 + Number(m[1])] : null;
  }

  var remap = {}, hidePads = false, virtualPads = [], lastConfig = null;
  var down = {};      // code -> how many things hold it
  var physical = {};  // real key code -> the code sent to the game instead
  var repeatTimer = 0;

  // Windows this helper presses keys in: this page, and frames inside it that have no
  // helper of their own (about:blank or inline frames a game made for itself).
  function eachChild(fn) {
    for (var i = 0; i < window.frames.length; i++) {
      var child = window.frames[i], open = false;
      try { open = !!child.document && !child.__inaboxKeys; } catch (_) {}
      try { fn(child, open); } catch (_) {}
    }
  }
  function relay(message) { eachChild(function (child, open) { if (!open) child.postMessage(message, "*"); }); }

  function biggestCanvas(doc) {
    var best = null, area = 0;
    [].forEach.call(doc.querySelectorAll("canvas"), function (c) {
      var r = c.getBoundingClientRect(), a = r.width * r.height;
      if (a > area) { area = a; best = c; }
    });
    return best;
  }
  function keyTarget(win) {
    var doc = win.document, el = doc.activeElement;
    while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    if (el && el !== doc.body && el !== doc.documentElement && !/^I?FRAME$/.test(el.tagName)) return el;
    return biggestCanvas(doc) || doc.body || doc.documentElement;
  }
  function fire(win, type, code, repeat) {
    var k = info(code);
    if (!k) return true;
    var shift = !!(down.ShiftLeft || down.ShiftRight), key = shift && k[0].length === 1 ? k[0].toUpperCase() : k[0];
    var charCode = type === "keypress" ? (code === "Enter" ? 13 : key.charCodeAt(0)) : 0, keyCode = charCode || k[1];
    var ev = new win.KeyboardEvent(type, {
      key: key, code: code, location: /Left$/.test(code) && !/^Arrow|^Bracket/.test(code) ? 1 : /^(Shift|Control)Right$/.test(code) ? 2 : 0,
      repeat: !!repeat, bubbles: true, cancelable: true, composed: true, view: win,
      shiftKey: shift, ctrlKey: !!(down.ControlLeft || down.ControlRight), altKey: !!down.AltLeft
    });
    // Older games read these, and browsers don't let an event set them.
    Object.defineProperty(ev, "keyCode", { get: function () { return keyCode; } });
    Object.defineProperty(ev, "which", { get: function () { return keyCode; } });
    Object.defineProperty(ev, "charCode", { get: function () { return charCode; } });
    return keyTarget(win).dispatchEvent(ev);
  }
  function everywhere(type, code, repeat) {
    var go = function (win) {
      var ok = fire(win, type, code, repeat), k = info(code);
      if (type === "keydown" && ok && k && (k[0].length === 1 || code === "Enter")) fire(win, "keypress", code, repeat);
    };
    try { go(window); } catch (_) {}
    eachChild(function (child, open) { if (open) go(child); });
  }
  function press(code) {
    if (!info(code)) return;
    down[code] = (down[code] || 0) + 1;
    if (down[code] > 1) return;
    everywhere("keydown", code, false);
    // Like a real keyboard: the newest held key repeats.
    clearTimeout(repeatTimer);
    var again = function () { if (!down[code]) return; everywhere("keydown", code, true); repeatTimer = setTimeout(again, 34); };
    repeatTimer = setTimeout(again, 480);
  }
  function release(code) {
    if (!down[code]) return;
    down[code]--;
    if (down[code]) return;
    delete down[code];
    everywhere("keyup", code, false);
  }
  // Leaving the game (another window, the bar above it) lets go of the real keys.
  function releaseReal() {
    Object.keys(physical).forEach(function (code) { var was = physical[code]; delete physical[code]; release(was); });
  }
  function releaseAll() {
    physical = {};
    Object.keys(down).forEach(function (code) { down[code] = 1; release(code); });
  }

  /* ---- Changed keys ---- */
  function typing(event) {
    var el = event.composedPath ? event.composedPath()[0] : event.target;
    return !!(el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || "")) && !/^(button|checkbox|radio|range|submit)$/i.test(el.type || ""));
  }
  function onRealKey(event) {
    if (!event.isTrusted) return;
    var code = event.code;
    if (event.type === "keyup") {
      if (!physical[code]) return;
      event.preventDefault(); event.stopImmediatePropagation();
      var was = physical[code]; delete physical[code]; release(was);
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(remap, code) || event.metaKey || (event.ctrlKey && !/^Control/.test(code)) || typing(event)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!physical[code]) { physical[code] = remap[code]; press(remap[code]); }
  }

  /* ---- Controllers a game reads by itself ---- */
  function padList() {
    var list = [null, null, null, null];
    virtualPads.forEach(function (p, i) { if (i < 4) list[i] = p; });
    return list;
  }
  function coverPads(win) {
    var proto = win.Navigator && win.Navigator.prototype, original = proto && proto.getGamepads;
    if (!original || original.__inabox) return;
    var mine = function getGamepads() { return hidePads ? padList() : original.call(this); };
    mine.__inabox = true;
    try { Object.defineProperty(proto, "getGamepads", { value: mine, configurable: true, writable: true }); } catch (_) {}
  }
  function onPadEvent(event) { if (event.isTrusted && hidePads) event.stopImmediatePropagation(); }
  function setPads(list) {
    var before = virtualPads;
    virtualPads = (list || []).map(function (p, i) {
      return { id: p.id, index: i, connected: true, mapping: "standard", timestamp: performance.now(), axes: p.axes, vibrationActuator: null,
        buttons: p.buttons.map(function (v) { return { pressed: v > 0.4, touched: v > 0, value: v }; }) };
    });
    var tell = function (type, pad) { var e = new Event(type); e.gamepad = pad; window.dispatchEvent(e); };
    for (var i = before.length; i < virtualPads.length; i++) tell("gamepadconnected", virtualPads[i]);
    for (var j = virtualPads.length; j < before.length; j++) tell("gamepaddisconnected", before[j]);
  }

  /* ---- The controller's mouse pointer ---- */
  var pressedOn = null;
  function pointer(win, m) {
    var doc = win.document, el = doc.elementFromPoint(m.x, m.y);
    if (!el) return;
    if (/^I?FRAME$/.test(el.tagName) && el.contentWindow) {
      var r = el.getBoundingClientRect(), inner = { inaboxKeys: 1, t: "pointer", kind: m.kind, x: m.x - r.left - el.clientLeft, y: m.y - r.top - el.clientTop, dx: m.dx, dy: m.dy, held: m.held };
      var open = false;
      try { open = !!el.contentWindow.document && !el.contentWindow.__inaboxKeys; } catch (_) {}
      if (open) pointer(el.contentWindow, inner); else el.contentWindow.postMessage(inner, "*");
      return;
    }
    while (el.shadowRoot) { var deeper = el.shadowRoot.elementFromPoint(m.x, m.y); if (!deeper || deeper === el) break; el = deeper; }
    var send = function (Type, type, buttons) {
      el.dispatchEvent(new win[Type](type, { bubbles: true, cancelable: true, composed: true, view: win, detail: type === "click" ? 1 : 0,
        clientX: m.x, clientY: m.y, screenX: m.x, screenY: m.y, movementX: m.dx || 0, movementY: m.dy || 0, button: type === "pointermove" ? -1 : 0, buttons: buttons,
        pointerId: 1, pointerType: "mouse", isPrimary: true }));
    };
    // Games capture the pointer on press; there is no real pointer to capture here.
    var proto = win.Element.prototype, capture = proto.setPointerCapture;
    proto.setPointerCapture = function (id) { try { return capture.call(this, id); } catch (_) {} };
    try {
      if (m.kind === "down") {
        pressedOn = el; send("PointerEvent", "pointerdown", 1); send("MouseEvent", "mousedown", 1);
        if (el.focus) { try { el.focus({ preventScroll: true }); } catch (_) {} }
      } else if (m.kind === "up") {
        send("PointerEvent", "pointerup", 0); send("MouseEvent", "mouseup", 0);
        if (pressedOn === el) send("PointerEvent", "click", 0);
        pressedOn = null;
      } else { send("PointerEvent", "pointermove", m.held ? 1 : 0); send("MouseEvent", "mousemove", m.held ? 1 : 0); }
    } finally { proto.setPointerCapture = capture; }
  }

  /* ---- Messages from the library page ---- */
  function onMessage(event) {
    var m = event.data;
    if (!m || m.inaboxKeys !== 1) return;
    if (event.source !== window.parent) {
      // A frame inside this game has started: give it the current settings.
      if (m.t === "hello" && lastConfig) { try { event.source.postMessage(lastConfig, "*"); } catch (_) {} }
      return;
    }
    event.stopImmediatePropagation();
    if (m.t === "key") { if (m.down) press(m.code); else release(m.code); }
    else if (m.t === "release") releaseAll();
    else if (m.t === "pads") setPads(m.pads);
    else if (m.t === "pointer") { try { pointer(window, m); } catch (_) {} return; }
    else if (m.t === "config") { lastConfig = m; releaseAll(); remap = m.remap || {}; hidePads = !!m.hidePads; if (!hidePads) virtualPads = []; }
    else return;
    relay(m);
  }

  // A game that rewrites its whole page loses these listeners, so they are put back
  // every second (adding a listener that is already there does nothing).
  function attach() {
    var on = function (win) {
      ["keydown", "keyup"].forEach(function (t) { win.addEventListener(t, onRealKey, true); });
      ["gamepadconnected", "gamepaddisconnected"].forEach(function (t) { win.addEventListener(t, onPadEvent, true); });
      coverPads(win);
    };
    window.addEventListener("message", onMessage, true);
    window.addEventListener("blur", releaseReal);
    on(window);
    eachChild(function (child, open) { if (open) on(child); });
  }
  attach();
  setInterval(attach, 1000);

  // On touch screens, notice games that listen for keys but never for touches: the
  // library page then shows the on-screen buttons by itself.
  try {
    if (matchMedia("(pointer:coarse)").matches) {
      var heard = {}, add = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type) { heard[type] = 1; return add.apply(this, arguments); };
      setTimeout(function () {
        var keys = heard.keydown || window.onkeydown || document.onkeydown;
        if (keys && !heard.touchstart && !heard.touchend && !heard.pointerdown && !heard.mousedown && !heard.click) window.parent.postMessage({ inaboxKeys: 1, t: "keyboard-only" }, "*");
      }, 6000);
    }
  } catch (_) {}
  window.parent.postMessage({ inaboxKeys: 1, t: "hello" }, "*");
})();
