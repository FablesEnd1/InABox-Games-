// Controls for games: controllers (with Joy-Cons), on-screen buttons and changed keys.
// Works out which keyboard keys should be held and tells game-keys.js, inside the
// game's page, to press them. Settings are kept per game in "inabox_controls_v1".
(function () {
  "use strict";
  const STORE = "inabox_controls_v1";
  const defaults = () => ({ joy: "pair", dead: 0.3, padSize: 1, padOpacity: 0.65, learned: {}, joyDirect: false, games: {} });
  let S = defaults();
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(STORE) || "{}")); } catch (_) {}
  if (!S.games || typeof S.games !== "object") S.games = {};
  if (!S.learned || typeof S.learned !== "object") S.learned = {};
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (_) {} };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  /* ---------------- Keys ---------------- */
  const KEY_GROUPS = [
    ["Common", ["Space", "Enter", "Escape", "ShiftLeft", "ControlLeft", "AltLeft", "Tab", "Backspace"]],
    ["Arrows", ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]],
    ["Letters", [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(c => "Key" + c)],
    ["Numbers", [..."1234567890"].map(c => "Digit" + c)],
    ["Other", ["Comma", "Period", "Slash", "Semicolon", "Quote", "BracketLeft", "BracketRight", "Minus", "Equal", "F1", "F2", "F3", "F4", "F5"]]
  ];
  const KEY_NAMES = { Space: "Space", Escape: "Esc", ShiftLeft: "Shift", ControlLeft: "Ctrl", AltLeft: "Alt", ArrowUp: "Up arrow", ArrowDown: "Down arrow", ArrowLeft: "Left arrow", ArrowRight: "Right arrow",
    Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=", Click: "Mouse click", "": "Nothing" };
  const keyName = code => KEY_NAMES[code] != null ? KEY_NAMES[code] : String(code).replace(/^(Key|Digit)/, "");
  const shortName = code => ({ ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Click: "Click", "": "" }[code] ?? keyName(code));
  const ALL_KEYS = new Set(KEY_GROUPS.flatMap(g => g[1]));
  function keySelect(value, extras, label, onPick) {
    const sel = el("select"); sel.setAttribute("aria-label", label);
    const add = (parent, code) => { const o = el("option", "", keyName(code)); o.value = code; parent.append(o); };
    (extras || []).forEach(code => add(sel, code));
    KEY_GROUPS.forEach(([name, codes]) => { const g = el("optgroup"); g.label = name; codes.forEach(c => add(g, c)); sel.append(g); });
    sel.value = value; sel.addEventListener("change", () => onPick(sel.value));
    return sel;
  }

  const MOVES = { arrows: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"], wasd: ["KeyW", "KeyS", "KeyA", "KeyD"] };
  // Standard controller positions: 0 bottom, 1 right, 2 left, 3 top, then shoulders...
  const BUTTONS = [[0, "Bottom button"], [1, "Right button"], [2, "Left button"], [3, "Top button"], [4, "Left shoulder"], [5, "Right shoulder"], [6, "Left trigger"], [7, "Right trigger"], [8, "Select / –"], [9, "Start / +"], [10, "Left stick press"], [11, "Right stick press"]];
  const KEYS1 = { 0: "Space", 1: "KeyX", 2: "KeyZ", 3: "KeyC", 4: "ShiftLeft", 5: "KeyE", 6: "KeyQ", 7: "Click", 8: "Escape", 9: "Enter", 10: "ShiftLeft", 11: "Click" };
  const KEYS2 = { 0: "ArrowUp", 1: "KeyL", 2: "KeyK", 3: "KeyM", 4: "KeyO", 5: "KeyP", 6: "", 7: "", 8: "Escape", 9: "Enter", 10: "", 11: "" };
  // Games known to have their own controller support, so nothing is pressed for them
  // unless the player asks. Emulators are included.
  const OWN_PAD = new Set(("hollow-knight hollow-knight-silksong cup-head celeste castle-crashers rain-world dewdrop-dynasty forager gang-beasts hotline-miami just-shape-and-beats pizza-tower rounds slime-rancher " +
    "stick-fight-the-game terraria stardew-valley towerfall-darkworld spelunky ultrakill vampire-survivors deltarune oneshot brotato balatro super-mario-64 ocarina-of-time the-legend-of-zelda-majoras-mask " +
    "10-minutes-till-dawn 20-minutes-till-dawn minecraft-story-mode starbound superhot pokemon-emerald pokemon-fire-red pokemon-leaf-green pokemon-mystery-dungeon pokemon-red pokemon-ruby pokemon-saphire pokemon-ultimate-fusion-emerald pokemon-yellow super-mario-bros-3").split(" "));

  let game = null; // { id, title } while a game is open
  const blankGame = () => ({ mode: "auto", move: "auto", move2: "arrows", keys: {}, keys2: {}, remap: {}, touch: null, touchButtons: 4 });
  const cfg = () => Object.assign(blankGame(), game && S.games[game.id]);
  function setCfg(patch) { if (!game) return; S.games[game.id] = Object.assign(cfg(), patch); save(); sendConfig(); drawTouch(); }
  const usesOwnPad = c => c.mode === "native" || (c.mode === "auto" && !!game && OWN_PAD.has(game.folder || game.id));

  /* ---------------- Joy-Cons and Pro Controller, connected directly (WebHID) ---------------- */
  const NINTENDO = 0x057e, LEFT = 0x2006, RIGHT = 0x2007, PRO = 0x2009;
  const hid = navigator.hid || null;
  const joys = []; // { device, side, state, center, reach, reports }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let packet = 0;
  async function command(joy, id, ...args) {
    const data = new Uint8Array(48);
    data.set([packet++ & 15, 0, 1, 0x40, 0x40, 0, 1, 0x40, 0x40, id, ...args]);
    await joy.device.sendReport(0x01, data);
    await wait(60);
  }
  const stickOf = (d, at) => [d.getUint8(at) | ((d.getUint8(at + 1) & 15) << 8), (d.getUint8(at + 1) >> 4) | (d.getUint8(at + 2) << 4)];
  function settle(joy, which, raw) {
    // Sticks rest at slightly different values on every Joy-Con: the first readings set
    // the middle, and the furthest push seen so far sets the reach.
    const s = joy.sticks[which] || (joy.sticks[which] = { first: [], center: [2048, 2048], reach: 1000 });
    if (s.first.length < 12) {
      if (raw.every(v => Math.abs(v - 2048) < 600)) {
        s.first.push(raw);
        if (s.first.length === 12) s.center = [0, 1].map(i => s.first.reduce((a, r) => a + r[i], 0) / 12);
      }
      return [0, 0];
    }
    const x = raw[0] - s.center[0], y = raw[1] - s.center[1];
    s.reach = Math.min(1900, Math.max(s.reach, Math.abs(x), Math.abs(y)));
    return [x / s.reach, y / s.reach].map(v => Math.max(-1, Math.min(1, v)));
  }
  function readJoy(joy, event) {
    if (event.reportId !== 0x30 || event.data.byteLength < 11) return;
    const d = event.data;
    joy.reports++; joy.problem = "";
    joy.battery = d.getUint8(1) >> 5; // 0 empty to 4 full
    const r = d.getUint8(2), m = d.getUint8(3), l = d.getUint8(4);
    joy.state = {
      Y: r & 1, X: r & 2, B: r & 4, A: r & 8, R: r & 0x40, ZR: r & 0x80,
      minus: m & 1, plus: m & 2, rs: m & 4, ls: m & 8, home: m & 0x10, capture: m & 0x20,
      down: l & 1, up: l & 2, right: l & 4, left: l & 8, L: l & 0x40, ZL: l & 0x80,
      SL: (joy.side === "right" ? r : l) & 0x20, SR: (joy.side === "right" ? r : l) & 0x10,
      left2: joy.side === "right" ? [0, 0] : settle(joy, "l", stickOf(d, 5)),
      right2: joy.side === "left" ? [0, 0] : settle(joy, "r", stickOf(d, 8))
    };
  }
  async function openJoy(device) {
    if (device.vendorId !== NINTENDO || ![LEFT, RIGHT, PRO].includes(device.productId) || joys.some(j => j.device === device)) return;
    const joy = { device, side: device.productId === LEFT ? "left" : device.productId === RIGHT ? "right" : "pro", sticks: {}, state: null, reports: 0, problem: "" };
    joys.push(joy); changed();
    try {
      if (!device.opened) await device.open();
      device.addEventListener("inputreport", event => readJoy(joy, event));
      // Ask for full reports 60 times a second; the first request can get lost while it wakes up.
      for (let tries = 0; tries < 4 && !joy.reports; tries++) { await command(joy, 0x03, 0x30); await wait(250); }
      await lights();
      if (!joy.reports) joy.problem = "Connected, but it isn't sending anything. Press a button on it, or turn it off and on again.";
    } catch (_) { joy.problem = "Couldn't be opened. Close Steam or other programs using it, then connect again."; }
    changed();
  }
  async function lights() {
    const list = joyPads();
    for (const [i, pad] of list.entries()) for (const joy of pad.joys) { if (joy.light) { joy.light(i); continue; } try { await command(joy, 0x30, (1 << (i + 1)) - 1); } catch (_) {} }
  }
  function dropJoy(device) { const i = joys.findIndex(j => j.device === device); if (i >= 0) { joys.splice(i, 1); changed(); lights(); } }
  function removeJoy(joy) { const i = joys.indexOf(joy); if (i >= 0) { joys.splice(i, 1); changed(); lights(); } }
  const blank = () => ({ buttons: Array(17).fill(0), axes: [0, 0, 0, 0] });
  function upright(left, right) {
    const p = blank(), b = p.buttons, L = left && left.state, R = right && right.state;
    if (R) { b[0] = R.B; b[1] = R.A; b[2] = R.Y; b[3] = R.X; b[5] = R.R; b[7] = R.ZR; b[9] = R.plus; b[11] = R.rs; b[16] = R.home; p.axes[2] = R.right2[0]; p.axes[3] = -R.right2[1]; }
    if (L) { b[4] = L.L; b[6] = L.ZL; b[8] = L.minus; b[10] = L.ls; b[12] = L.up; b[13] = L.down; b[14] = L.left; b[15] = L.right; b[16] = b[16] || L.capture; p.axes[0] = L.left2[0]; p.axes[1] = -L.left2[1]; }
    p.buttons = b.map(v => v ? 1 : 0);
    return p;
  }
  // One Joy-Con held sideways, with its SL and SR buttons on top.
  function sideways(joy) {
    const p = blank(), s = joy.state;
    if (!s) return p;
    if (joy.side === "left") {
      p.axes[0] = -s.left2[1]; p.axes[1] = -s.left2[0];
      Object.assign(p.buttons, { 0: s.left, 1: s.down, 2: s.up, 3: s.right, 9: s.minus, 10: s.ls, 16: s.capture });
    } else {
      p.axes[0] = s.right2[1]; p.axes[1] = s.right2[0];
      Object.assign(p.buttons, { 0: s.A, 1: s.X, 2: s.B, 3: s.Y, 8: s.C, 9: s.plus, 10: s.rs, 16: s.home });
    }
    p.buttons[4] = s.SL; p.buttons[5] = s.SR;
    p.buttons[6] = joy.side === "left" ? s.L : s.R; p.buttons[7] = joy.side === "left" ? s.ZL : s.ZR;
    p.buttons = p.buttons.map(v => v ? 1 : 0);
    return p;
  }
  function joyPads() {
    const out = [], lefts = joys.filter(j => j.side === "left"), rights = joys.filter(j => j.side === "right");
    if (S.joy === "pair") while (lefts.length && rights.length) {
      const l = lefts.shift(), r = rights.shift();
      out.push({ id: "Joy-Con (L+R)", name: "Joy-Cons, left and right together", joys: [l, r], virtual: true, ...upright(l, r) });
    }
    lefts.concat(rights).forEach(j => out.push({ id: "Joy-Con (" + (j.side === "left" ? "L" : "R") + ")", name: (j.side === "left" ? "Left" : "Right") + " Joy-Con, held sideways", joys: [j], virtual: true, ...sideways(j) }));
    joys.filter(j => j.side === "pro").forEach(j => out.push({ id: "Pro Controller", name: "Switch Pro Controller", joys: [j], virtual: true, ...upright(j, j) }));
    return out;
  }

  /* ---------------- Every controller, in the standard layout ---------------- */
  function padName(id) {
    if (/2006/.test(id) && /057e/i.test(id) || /joy-?con.*\(L\)/i.test(id)) return "Left Joy-Con";
    if (/2007/.test(id) && /057e/i.test(id) || /joy-?con.*\(R\)/i.test(id)) return "Right Joy-Con";
    if (/200e/i.test(id) && /057e/i.test(id) || /joy-?con/i.test(id)) return "Joy-Cons, left and right together";
    if (/2009/.test(id) && /057e/i.test(id) || /pro controller/i.test(id)) return "Switch Pro Controller";
    if (/054c/i.test(id) || /dualsense|dualshock|wireless controller/i.test(id)) return "PlayStation controller";
    if (/045e/i.test(id) || /xbox|xinput/i.test(id)) return "Xbox controller";
    return id.replace(/\s*\(.*$/, "").trim() || "Controller";
  }
  // Controllers opened directly are also listed by the browser; don't count them twice.
  const openedDirectly = id => { const name = padName(id); return joys.some(j => j.gen !== 2 && j.side === "pro" ? name === "Switch Pro Controller" : /Joy-Con/.test(name) && j.gen !== 2); };
  function realPads() { try { return [...navigator.getGamepads()].filter(p => p && p.connected !== false); } catch (_) { return []; } }
  function fromLearned(pad, map) {
    const p = blank();
    const read = r => !r ? 0 : r.b != null ? (pad.buttons[r.b] ? pad.buttons[r.b].value || +pad.buttons[r.b].pressed : 0) : Math.max(0, Math.min(1, ((pad.axes[r.a] || 0) - (r.z || 0)) * r.s));
    for (let i = 0; i < 17; i++) p.buttons[i] = read(map[i]);
    p.axes[0] = read(map.right) - read(map.left); p.axes[1] = read(map.down) - read(map.up);
    return p;
  }
  function list() {
    const direct = joyPads();
    const others = realPads().filter(p => !openedDirectly(p.id)).map(p => {
      const map = S.learned[p.id];
      const base = map ? fromLearned(p, map) : { buttons: Array.from({ length: 17 }, (_, i) => p.buttons[i] ? p.buttons[i].value || +p.buttons[i].pressed : 0), axes: [0, 1, 2, 3].map(i => p.axes[i] || 0) };
      return { id: p.id, name: padName(p.id), virtual: !!map, odd: !map && p.mapping !== "standard", real: p, joys: [], ...base };
    });
    return direct.concat(others).slice(0, 4);
  }
  // The same thing in the shape the Gamepad API uses, for the site's own controller navigation.
  // Nintendo prints A on the right and X on top, so those trade places: A always picks.
  const asGamepads = () => list().map(p => {
    const b = p.buttons.slice();
    if (p.name === "Switch Pro Controller" || /^Joy-Cons/.test(p.name)) [b[0], b[1], b[2], b[3]] = [b[1], b[0], b[3], b[2]];
    return { id: p.id, axes: p.axes, buttons: b.map(v => ({ pressed: v > 0.4, value: v })) };
  });

  /* ---------------- Talking to the game ---------------- */
  const frame = () => document.getElementById("game-player-frame");
  let helperReady = false, openedAt = 0;
  const send = message => { const f = frame(); if (game && f && f.contentWindow) { try { f.contentWindow.postMessage(Object.assign({ inaboxKeys: 1 }, message), "*"); } catch (_) {} } };
  let hiding = null;
  function sendConfig() {
    if (!game) return;
    const c = cfg(), own = usesOwnPad(c), pads = list();
    // Keys are pressed for the controller, so the game must not also read it; and a
    // Joy-Con connected directly is handed to the game as an ordinary controller.
    hiding = pads.length > 0 && (!own || pads.some(p => p.virtual));
    held.clear(); sentPads = "";
    send({ t: "config", remap: c.remap, hidePads: hiding });
  }
  const held = new Map(); // code -> earliest time it may be let go
  let sentPads = "", clicking = false;
  const cursor = { x: 0.5, y: 0.5, seen: 0 };
  function want(now) {
    const c = cfg(), codes = new Set(), pads = list();
    let click = false, aim = [0, 0];
    const move = (x, y, which) => {
      const sets = which === "both" ? [MOVES.arrows, MOVES.wasd] : [MOVES[which] || MOVES.arrows];
      sets.forEach(k => { if (y < 0) codes.add(k[0]); if (y > 0) codes.add(k[1]); if (x < 0) codes.add(k[2]); if (x > 0) codes.add(k[3]); });
    };
    const use = code => { if (code === "Click") click = true; else if (code) codes.add(code); };
    if (!usesOwnPad(c)) pads.slice(0, 2).forEach((p, i) => {
      const keys = i ? Object.assign({}, KEYS2, c.keys2) : Object.assign({}, KEYS1, c.keys);
      const which = i ? c.move2 : c.move === "auto" ? (pads.length > 1 ? "wasd" : "both") : c.move;
      const on = v => Math.abs(v) > S.dead ? Math.sign(v) : 0;
      let [x, y] = [p.axes[0], p.axes[1]];
      // Ignore the small sideways part of a mostly up or down push, and the other way round.
      if (Math.abs(x) < Math.abs(y) * 0.4) x = 0; if (Math.abs(y) < Math.abs(p.axes[0]) * 0.4) y = 0;
      move(p.buttons[14] > 0.4 ? -1 : p.buttons[15] > 0.4 ? 1 : on(x), p.buttons[12] > 0.4 ? -1 : p.buttons[13] > 0.4 ? 1 : on(y), which);
      for (const [b] of BUTTONS) if (p.buttons[b] > 0.4) use(keys[b]);
      if (!i) aim = [p.axes[2], p.axes[3]].map(v => Math.abs(v) > S.dead ? (v - Math.sign(v) * S.dead) / (1 - S.dead) : 0);
    });
    if (touch.on) {
      const keys = Object.assign({}, KEYS1, c.keys);
      move(touch.x, touch.y, c.move === "auto" ? "both" : c.move);
      touch.held.forEach((since, b) => use(keys[b]));
      touch.recent.forEach((until, b) => { if (now < until) use(keys[b]); else touch.recent.delete(b); });
    }
    return { codes, click, aim, pads, own: usesOwnPad(c) };
  }
  let last = 0;
  function tick(now) {
    if (!game) { ticking = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (!document.hidden) {
      const w = capture ? { codes: new Set(), click: false, aim: [0, 0], pads: [], own: false } : want(now);
      // The game has to have the focus to hear keys.
      if ((w.codes.size || w.click) && !pop.classList.contains("open")) { const f = frame(); if (f && document.activeElement !== f) f.focus({ preventScroll: true }); }
      w.codes.forEach(code => { if (!held.has(code)) { held.set(code, now + 45); send({ t: "key", code, down: true }); } });
      [...held].forEach(([code, until]) => { if (!w.codes.has(code) && now >= until) { held.delete(code); send({ t: "key", code, down: false }); } });
      if (w.own && w.pads.some(p => p.virtual)) {
        const pads = w.pads.map(p => ({ id: p.id + " (STANDARD GAMEPAD)", buttons: p.buttons, axes: p.axes.map(v => Math.abs(v) < 0.08 ? 0 : +v.toFixed(3)) })), text = JSON.stringify(pads);
        if (text !== sentPads) { sentPads = text; send({ t: "pads", pads }); }
      }
      steer(w, dt, now);
    }
    requestAnimationFrame(tick);
  }
  let ticking = false;
  const run = () => { if (!ticking && game) { ticking = true; last = performance.now(); requestAnimationFrame(tick); } };

  // Right stick: a mouse pointer over the game, for menus that only take clicks.
  const dot = el("div", "ctl-cursor"); dot.hidden = true;
  function steer(w, dt, now) {
    const f = frame(), [ax, ay] = w.aim, moving = ax || ay;
    if (!f || (!moving && w.click === clicking)) { if (!dot.hidden && now - cursor.seen > 3000) dot.hidden = true; return; }
    const W = f.clientWidth, H = f.clientHeight, speed = Math.max(W, H) * 0.75;
    const dx = ax * Math.abs(ax) * speed * dt, dy = ay * Math.abs(ay) * speed * dt;
    cursor.x = Math.max(0, Math.min(0.999, cursor.x + dx / W)); cursor.y = Math.max(0, Math.min(0.999, cursor.y + dy / H)); cursor.seen = now;
    const at = { t: "pointer", x: Math.round(cursor.x * W), y: Math.round(cursor.y * H) };
    dot.hidden = false; dot.style.transform = "translate(" + (f.offsetLeft + at.x) + "px," + (f.offsetTop + at.y) + "px)"; dot.classList.toggle("down", w.click);
    if (moving) send({ ...at, kind: "move", dx: Math.round(dx), dy: Math.round(dy), held: w.click });
    if (w.click !== clicking) { clicking = w.click; send({ ...at, kind: clicking ? "down" : "up" }); }
  }

  addEventListener("message", event => {
    const f = frame(), m = event.data;
    if (!m || m.inaboxKeys !== 1 || !f || event.source !== f.contentWindow || !game) return;
    if (m.t === "hello") { helperReady = true; sendConfig(); }
    // The game listens for keys and never for touches: show the buttons, unless this
    // player has already chosen for this game.
    if (m.t === "keyboard-only" && cfg().touch === null && !list().length) { touch.auto = true; drawTouch(); toast("This game needs a keyboard, so here are some buttons. Change them in Controls."); }
  });
  const note = el("div", "ctl-toast"); note.setAttribute("role", "status");
  let noteTimer = 0;
  function toast(text) { note.textContent = text; note.classList.add("on"); clearTimeout(noteTimer); noteTimer = setTimeout(() => note.classList.remove("on"), 4500); }

  /* ---------------- On-screen buttons ---------------- */
  const touch = { on: false, auto: false, x: 0, y: 0, held: new Map(), recent: new Map() };
  const pad = el("div", "ctl-pad"); pad.hidden = true;
  const touchFirst = matchMedia("(pointer:coarse)").matches;
  function holdable(node, down, move, up) {
    let id = null;
    node.addEventListener("pointerdown", e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { node.setPointerCapture(id); } catch (_) {} down(e); });
    node.addEventListener("pointermove", e => { if (e.pointerId === id && move) move(e); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(t => node.addEventListener(t, e => { if (e.pointerId !== id) return; id = null; up(e); }));
    // Keep the page from selecting, zooming or taking focus away from the game.
    ["touchstart", "mousedown", "contextmenu"].forEach(t => node.addEventListener(t, e => e.preventDefault(), { passive: false }));
  }
  function drawTouch() {
    const c = cfg();
    touch.on = !!game && (c.touch === null ? touch.auto : c.touch);
    touch.x = touch.y = 0; touch.held.clear(); touch.recent.clear();
    pad.hidden = !touch.on; pad.replaceChildren();
    if (!touch.on) return;
    pad.style.setProperty("--ctl-size", S.padSize); pad.style.setProperty("--ctl-opacity", S.padOpacity);
    const stick = el("div", "ctl-stick"), knob = el("div", "ctl-knob"); stick.append(knob); stick.setAttribute("aria-label", "Move");
    const push = e => {
      const r = stick.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
      const far = Math.hypot(x, y); if (far > 1) { x /= far; y /= far; }
      knob.style.transform = "translate(" + x * R * 0.55 + "px," + y * R * 0.55 + "px)";
      const angle = Math.abs(Math.atan2(y, x)), live = far > 0.28;
      touch.x = live && (angle < 1.18 || angle > 1.96) ? Math.sign(x) : 0;
      touch.y = live && Math.abs(Math.atan2(x, y)) !== Math.PI / 2 && (Math.abs(y) > Math.abs(x) * 0.414) ? Math.sign(y) : 0;
    };
    holdable(stick, push, push, () => { touch.x = touch.y = 0; knob.style.transform = ""; });
    const keys = Object.assign({}, KEYS1, c.keys), right = el("div", "ctl-buttons n" + c.touchButtons);
    const button = (b, cls) => {
      const n = el("div", "ctl-btn " + cls, shortName(keys[b])); n.setAttribute("role", "button"); n.setAttribute("aria-label", keyName(keys[b]));
      holdable(n, () => { n.classList.add("on"); touch.held.set(b, performance.now()); }, null, () => { n.classList.remove("on"); touch.recent.set(b, (touch.held.get(b) || 0) + 80); touch.held.delete(b); });
      return n;
    };
    const faces = c.touchButtons >= 4 ? [3, 2, 1, 0] : [1, 0];
    faces.forEach(b => right.append(button(b, "b" + b)));
    const small = el("div", "ctl-small");
    (c.touchButtons >= 8 ? [4, 6, 8, 9, 5] : [8, 9]).filter(b => keys[b] && keys[b] !== "Click").forEach(b => small.append(button(b, "small")));
    pad.append(stick, small, right);
  }

  /* ---------------- Controls panel above a game ---------------- */
  const pop = el("div"); pop.id = "game-controls-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Controls for this game");
  let popPlayer = 1;
  const field = (label, control, hint) => { const w = el("label", "ctl-row"); w.append(el("span", "", label), control); if (hint) w.append(el("small", "", hint)); return w; };
  function choose(options, value, label, onPick) { const s = el("select"); s.setAttribute("aria-label", label); options.forEach(([v, t]) => { const o = el("option", "", t); o.value = v; s.append(o); }); s.value = value; s.addEventListener("change", () => onPick(s.value)); return s; }
  function toggle(on, label, onPick) { const i = el("input"); i.type = "checkbox"; i.checked = on; i.setAttribute("aria-label", label); i.className = "ctl-switch"; i.addEventListener("change", () => onPick(i.checked)); return i; }
  const SWAPS = { arrows: { KeyW: "ArrowUp", KeyS: "ArrowDown", KeyA: "ArrowLeft", KeyD: "ArrowRight" }, wasd: { ArrowUp: "KeyW", ArrowDown: "KeyS", ArrowLeft: "KeyA", ArrowRight: "KeyD" } };
  function drawPop() {
    if (!game) return;
    const c = cfg(), top = pop.scrollTop; pop.replaceChildren();
    const update = patch => { setCfg(patch); drawPop(); };
    const head = el("div", "ctl-head"), close = el("button", "", "Done"); close.type = "button"; close.addEventListener("click", closePop);
    head.append(el("h3", "", "Controls"), close); pop.append(head, el("p", "", "Saved for " + game.title + " on this device."));
    if (!helperReady && performance.now() - openedAt > 6000) pop.append(el("p", "ctl-warn", "This game runs on another website or is still loading, so these may not reach it."));

    pop.append(el("h4", "", "On-screen buttons"));
    pop.append(field("Show buttons over the game", toggle(touch.on, "Show buttons over the game", on => update({ touch: on }))));
    if (touch.on) pop.append(field("How many", choose([[2, "2 buttons"], [4, "4 buttons"], [8, "All buttons"]], c.touchButtons, "How many buttons", v => update({ touchButtons: Number(v) }))));

    pop.append(el("h4", "", "Keyboard"));
    const swapped = kind => Object.keys(SWAPS[kind]).every(k => c.remap[k] === SWAPS[kind][k]);
    const plain = map => Object.fromEntries(Object.entries(map).filter(([k, v]) => SWAPS.arrows[k] !== v && SWAPS.wasd[k] !== v));
    const now = swapped("arrows") && swapped("wasd") ? "swap" : swapped("arrows") ? "arrows" : swapped("wasd") ? "wasd" : "none";
    pop.append(field("Moving", choose([["none", "Leave as it is"], ["arrows", "WASD acts as the arrow keys"], ["wasd", "Arrow keys act as WASD"], ["swap", "Swap WASD and arrows"]], now, "Moving",
      v => update({ remap: Object.assign(plain(c.remap), v === "arrows" || v === "swap" ? SWAPS.arrows : {}, v === "wasd" || v === "swap" ? SWAPS.wasd : {}) }))));
    const own = Object.keys(plain(c.remap));
    own.forEach(from => {
      const row = el("div", "ctl-swap"), rest = Object.assign({}, c.remap); delete rest[from];
      const drop = el("button", "", "Remove"); drop.type = "button"; drop.addEventListener("click", () => update({ remap: rest }));
      row.append(keySelect(from, null, "Key you press", v => update({ remap: Object.assign(rest, { [v]: c.remap[from] }) })), el("span", "", "acts as"), keySelect(c.remap[from], null, "Key the game gets", v => update({ remap: Object.assign({}, c.remap, { [from]: v }) })), drop);
      pop.append(row);
    });
    const add = el("button", "ctl-add", "Change another key"); add.type = "button";
    add.addEventListener("click", () => { const free = ["KeyF", "KeyG", "KeyR", ...ALL_KEYS].find(k => !(k in c.remap)); update({ remap: Object.assign({}, c.remap, { [free]: "Space" }) }); const s = pop.querySelectorAll(".ctl-swap select"); if (s.length) s[s.length - 2].focus(); });
    pop.append(add);

    pop.append(el("h4", "", "Controller"));
    const pads = list();
    pop.append(el("p", "", pads.length ? "Connected: " + pads.map(p => p.name).join(" · ") : "None connected. Press a button on it, or see Settings, Controllers."));
    const autoOwn = OWN_PAD.has(game.folder || game.id);
    pop.append(field("How it works here", choose([["auto", "Automatic (" + (autoOwn ? "game" : "keys") + ")"], ["keys", "Presses keys"], ["native", "Game reads it"]], c.mode, "How the controller works here", v => update({ mode: v }))));
    if (!usesOwnPad(c)) {
      if (pads.length > 1) pop.append(field("Change keys for", choose([[1, "Player 1"], [2, "Player 2"]], popPlayer, "Player", v => { popPlayer = Number(v); drawPop(); }))); else popPlayer = 1;
      const two = popPlayer === 2, mapName = two ? "keys2" : "keys", map = Object.assign({}, two ? KEYS2 : KEYS1, c[mapName]);
      const moves = [["arrows", "Arrow keys"], ["wasd", "WASD"], ["both", "Both at once"]];
      pop.append(field("Left stick and D-pad", choose(two ? moves : [["auto", pads.length > 1 ? "Automatic (WASD)" : "Automatic (both)"], ...moves], two ? c.move2 : c.move, "Left stick and D-pad", v => update(two ? { move2: v } : { move: v }))));
      const grid = el("div", "ctl-grid");
      BUTTONS.forEach(([b, name]) => grid.append(field(name, keySelect(map[b], two ? [""] : ["", "Click"], name, v => update({ [mapName]: Object.assign({}, c[mapName], { [b]: v }) })))));
      pop.append(grid, el("p", "", "The on-screen buttons use player 1's keys too. The right stick moves a mouse pointer."));
    }
    const reset = el("button", "ctl-add", "Reset this game's controls"); reset.type = "button";
    reset.addEventListener("click", () => { delete S.games[game.id]; save(); touch.auto = false; sendConfig(); drawTouch(); drawPop(); });
    pop.append(reset); pop.scrollTop = top;
  }
  const barButton = document.getElementById("game-player-controls");
  function closePop() { if (!pop.classList.contains("open")) return; pop.classList.remove("open"); barButton.setAttribute("aria-expanded", "false"); const f = frame(); if (game && f) f.focus(); }
  if (barButton) {
    barButton.setAttribute("aria-expanded", "false");
    barButton.addEventListener("click", () => {
      if (pop.classList.contains("open")) return closePop();
      const report = document.getElementById("game-report-pop"); if (report) report.classList.remove("open");
      drawPop(); pop.classList.add("open"); pop.scrollTop = 0; barButton.setAttribute("aria-expanded", "true"); const first = pop.querySelector("button"); if (first) first.focus();
    });
    const report = document.getElementById("game-player-report"); if (report) report.addEventListener("click", () => { pop.classList.remove("open"); barButton.setAttribute("aria-expanded", "false"); });
    pop.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePop(); } });
  }
  const shell = document.querySelector(".game-player-shell");
  if (shell) shell.append(pad, dot, note, pop);

  /* ---------------- Settings, Controllers ---------------- */
  const box = document.getElementById("settings-controllers");
  let capture = null; // the running "set up buttons" walk-through
  const parts = {};
  function buildSettings() {
    if (!box) return;
    // These choices save by themselves, so the Settings window's own Save button shouldn't react.
    ["input", "change"].forEach(t => box.addEventListener(t, e => e.stopPropagation()));
    parts.list = el("div", "ctl-list"); parts.list.setAttribute("aria-live", "polite");
    parts.status = el("p", "ctl-status"); parts.status.setAttribute("role", "status");
    parts.wizard = el("div", "ctl-wizard"); parts.wizard.hidden = true;
    const connect = el("button", "", "Connect Switch 1 Joy-Cons"); connect.type = "button"; connect.addEventListener("click", askForJoys);
    const two = window.InaboxJoycon2 && InaboxJoycon2.supported ? el("button", "", "Connect Switch 2 Joy-Cons") : null;
    if (two) { two.type = "button"; two.addEventListener("click", () => askForJoys2(two)); }
    const steps = el("details", "ctl-help"); steps.append(el("summary", "", "How to connect"));
    const how = (title, lines) => { steps.append(el("strong", "", title)); const ol = el("ol"); lines.forEach(t => ol.append(el("li", "", t))); steps.append(ol); };
    how("Switch 2 Joy-Cons and Pro Controller 2", ["Don't pair them in Bluetooth settings. If they are already listed there, remove them, and turn off any Switch they belong to.", "Hold the small sync button on one until its lights run, then choose Connect Switch 2 Joy-Cons within a few seconds and pick it.", "Do the same for the other one. After closing this page you connect them again."]);
    how("Switch 1 Joy-Cons", ["Take them off the Switch. On each one, hold the small round button on the rail until the lights run back and forth.", "Open Bluetooth settings on this computer, add a device, and pick Joy-Con (L). Do the same for Joy-Con (R).", "Come back here and press a button on them. If they don't show up, or act strangely, choose Connect Switch 1 Joy-Cons and pick one at a time."]);
    how("Xbox, PlayStation, Switch Pro and others", ["Plug it in with a cable, or pair it in this device's Bluetooth settings.", "Come back here and press any button on it."]);
    box.append(el("strong", "", "Your controllers"), parts.list, parts.wizard);
    const row = el("div", "ctl-actions"); row.append(connect); if (two) row.append(two); box.append(row, parts.status, steps);
    box.append(field("Two Joy-Cons are", choose([["pair", "One controller"], ["single", "Two players"]], S.joy, "Two Joy-Cons are", v => { S.joy = v; save(); lights(); changed(); }), "For two players, hold each one sideways. This works for Joy-Cons connected with the buttons above."));
    const range = (label, key, min, max, step, show) => {
      const i = el("input"); i.type = "range"; i.min = min; i.max = max; i.step = step; i.value = S[key]; i.setAttribute("aria-label", label);
      const out = el("span", "ctl-out", show(S[key])), wrap = el("span", "ctl-range"); wrap.append(i, out);
      i.addEventListener("input", () => { S[key] = Number(i.value); out.textContent = show(S[key]); save(); drawTouch(); });
      return field(label, wrap);
    };
    const pct = v => Math.round(v * 100) + "%";
    box.append(range("Ignore small stick movements", "dead", 0.1, 0.7, 0.05, pct), range("On-screen button size", "padSize", 0.7, 1.5, 0.05, pct), range("On-screen button strength", "padOpacity", 0.25, 1, 0.05, pct));
    box.append(el("p", "", "Which key each button presses is set per game: open a game and choose Controls. Changes here save by themselves. With a controller, hold B to go back."));
    if (!hid) { connect.hidden = true; parts.status.textContent = two ? "Switch 1 Joy-Cons: pair them in Bluetooth settings and press a button." : "Joy-Cons connect best in Chrome or Edge on a computer. Here, Switch 1 Joy-Cons may work after pairing them in Bluetooth settings; Switch 2 ones can't connect."; }
    drawList();
  }
  async function askForJoys() {
    parts.status.textContent = "";
    let picked = [];
    try { picked = await hid.requestDevice({ filters: [LEFT, RIGHT, PRO].map(productId => ({ vendorId: NINTENDO, productId })) }); }
    catch (_) { parts.status.textContent = "This browser wouldn't open the list of devices."; return; }
    if (!picked.length) { parts.status.textContent = "Nothing was picked. If the list was empty, pair the Joy-Con in Bluetooth settings first."; return; }
    S.joyDirect = true; save();
    for (const device of picked) await openJoy(device);
  }
  async function askForJoys2(button) {
    parts.status.textContent = ""; button.disabled = true;
    try { await InaboxJoycon2.connect({ settle, changed, add: j => { joys.push(j); changed(); }, remove: removeJoy }); await lights(); }
    catch (error) {
      parts.status.textContent = error.name === "NotFoundError" ? "Nothing was picked. If the list was empty, turn on Bluetooth, hold the sync button until the lights run, and try again."
        : error.stage === "connect" ? "Couldn't connect. Remove it from Bluetooth settings if it's listed there, turn off any Switch it belongs to, wait a minute, then hold sync and try again."
        : error.stage ? "That connected, but it doesn't act like a Switch 2 controller. For original Joy-Cons use the Switch 1 button." : "Bluetooth is off or blocked in this browser.";
    }
    button.disabled = false;
  }
  function forget(pad) { pad.joys.slice().forEach(j => { if (j.close) { j.close(); removeJoy(j); return; } const d = j.device; dropJoy(d); (async () => { try { await command(j, 0x03, 0x3f); } catch (_) {} try { await d.close(); } catch (_) {} try { if (d.forget) await d.forget(); } catch (_) {} })(); }); if (!joys.some(j => j.gen !== 2)) { S.joyDirect = false; save(); } }

  let shown = "";
  function drawList() {
    if (!box) return;
    const pads = list(); shown = signature(pads);
    parts.list.replaceChildren(); parts.live = [];
    if (!pads.length) { parts.list.append(el("p", "ctl-empty", "None yet. Connect one, then press any button on it.")); return; }
    pads.forEach((p, i) => {
      const card = el("div", "ctl-card"), top = el("div", "ctl-card-top");
      top.append(el("strong", "", "Player " + (i + 1) + ": " + p.name));
      const battery = p.joys.map(j => j.battery).filter(v => v != null); if (battery.length) top.append(el("span", "ctl-out", Math.min(...battery) <= 1 ? "Battery low" : "Battery OK"));
      card.append(top);
      const problem = p.joys.map(j => j.problem).find(Boolean);
      if (problem) card.append(el("p", "ctl-warn", problem));
      if (p.odd) card.append(el("p", "ctl-warn", "This browser doesn't know this controller's layout. Choose Set up buttons if they come out mixed up."));
      const view = el("div", "ctl-live"), sticks = [0, 1].map(() => { const s = el("i", "ctl-mini"); s.append(el("b")); view.append(s); return s.firstChild; });
      const lamps = {};
      const names = p.joys.length ? { 0: "B", 1: "A", 2: "Y", 3: "X" } : { 0: "A", 1: "B", 2: "X", 3: "Y" };
      const side = p.joys.length === 1 && p.joys[0].side !== "pro";
      if (side) Object.assign(names, { 0: "Bottom", 1: "Right", 2: "Left", 3: "Top" });
      [[12, "Up"], [13, "Down"], [14, "Left"], [15, "Right"], [0], [1], [2], [3], [4, side ? "SL" : "L"], [5, side ? "SR" : "R"], [6, "ZL"], [7, "ZR"], [8, "–"], [9, "+"]].forEach(([b, t]) => { if (side && b > 9 || side && (b === 8)) return; const n = el("span", "", t || names[b]); lamps[b] = n; view.append(n); });
      card.append(view); parts.live.push({ sticks, lamps });
      const row = el("div", "ctl-actions");
      if (p.joys.length) { const b = el("button", "", "Disconnect"); b.type = "button"; b.addEventListener("click", () => forget(p)); row.append(b); }
      else {
        const b = el("button", "", "Set up buttons"); b.type = "button"; b.addEventListener("click", () => startWizard(p.real.index)); row.append(b);
        if (S.learned[p.id]) { const r = el("button", "", "Undo set up"); r.type = "button"; r.addEventListener("click", () => { delete S.learned[p.id]; save(); changed(); }); row.append(r); }
        const motor = p.real.vibrationActuator; if (motor && motor.playEffect) { const v = el("button", "", "Test rumble"); v.type = "button"; v.addEventListener("click", () => { motor.playEffect("dual-rumble", { duration: 350, strongMagnitude: 0.8, weakMagnitude: 0.6 }).catch(() => {}); }); row.append(v); }
      }
      card.append(row); parts.list.append(card);
    });
  }
  const signature = pads => pads.map(p => p.name + (p.virtual ? "v" : "") + p.joys.map(j => (j.reports ? "r" : "") + j.problem + (j.battery <= 1 ? "low" : "")).join()).join("|");
  function drawLive() {
    const pads = list();
    if (signature(pads) !== shown) { drawList(); return; }
    (parts.live || []).forEach((v, i) => {
      const p = pads[i]; if (!p) return;
      v.sticks.forEach((s, k) => { s.style.transform = "translate(" + p.axes[k * 2] * 11 + "px," + p.axes[k * 2 + 1] * 11 + "px)"; });
      Object.entries(v.lamps).forEach(([b, n]) => n.classList.toggle("on", p.buttons[b] > 0.4));
    });
  }

  // Set up buttons: press what is asked for, one at a time.
  const STEPS = [["up", "Push the left stick up"], ["down", "Push the left stick down"], ["left", "Push the left stick left"], ["right", "Push the left stick right"], [0, "Press the bottom round button"], [1, "Press the right round button"], [2, "Press the left round button"], [3, "Press the top round button"],
    [12, "Press up on the D-pad"], [13, "Press down on the D-pad"], [14, "Press left on the D-pad"], [15, "Press right on the D-pad"], [4, "Press the left shoulder button"], [5, "Press the right shoulder button"], [6, "Press the left trigger"], [7, "Press the right trigger"], [8, "Press Select (or –)"], [9, "Press Start (or +)"]];
  function startWizard(index) {
    const real = realPads().find(p => p.index === index); if (!real) return;
    capture = { index, id: real.id, step: 0, map: {}, rest: [...real.axes], ready: false };
    parts.wizard.hidden = false; drawWizard();
  }
  function endWizard(keep) { if (keep && capture) { S.learned[capture.id] = capture.map; save(); } capture = null; parts.wizard.hidden = true; changed(); }
  function drawWizard() {
    if (capture.step >= STEPS.length) { endWizard(true); parts.status.textContent = "Buttons are set up."; return; }
    parts.wizard.replaceChildren(el("p", "ctl-step", STEPS[capture.step][1]), el("p", "", (capture.step + 1) + " of " + STEPS.length));
    const row = el("div", "ctl-actions");
    [["Skip this one", () => { capture.step++; capture.ready = false; drawWizard(); }], ["Cancel", () => endWizard(false)]].forEach(([t, f]) => { const b = el("button", "", t); b.type = "button"; b.addEventListener("click", f); row.append(b); });
    parts.wizard.append(row);
  }
  function watchWizard() {
    const real = realPads().find(p => p.index === capture.index); if (!real) { endWizard(false); return; }
    const button = real.buttons.findIndex(b => b.pressed || b.value > 0.6);
    const axis = real.axes.findIndex((v, i) => Math.abs(v - (capture.rest[i] || 0)) > 0.6);
    // Wait until everything is let go before listening for the next one.
    if (!capture.ready) { if (button < 0 && axis < 0) capture.ready = true; return; }
    if (button < 0 && axis < 0) return;
    capture.map[STEPS[capture.step][0]] = button >= 0 ? { b: button } : { a: axis, z: capture.rest[axis] || 0, s: Math.sign(real.axes[axis] - (capture.rest[axis] || 0)) };
    capture.step++; capture.ready = false; drawWizard();
  }

  let watching = false;
  function watch() {
    if (!box || !box.offsetParent) { watching = false; if (capture) endWizard(false); return; }
    if (capture) watchWizard(); else drawLive();
    requestAnimationFrame(watch);
  }
  if (box) new IntersectionObserver(() => { if (box.offsetParent && !watching) { watching = true; drawList(); requestAnimationFrame(watch); } }).observe(box);

  function changed() {
    drawList(); if (game) { sendConfig(); if (pop.classList.contains("open")) drawPop(); }
    dispatchEvent(new CustomEvent("inabox-pads"));
  }
  addEventListener("gamepadconnected", () => changed());
  addEventListener("gamepaddisconnected", () => changed());

  buildSettings();
  if (hid) {
    hid.addEventListener("connect", e => { if (S.joyDirect) openJoy(e.device); });
    hid.addEventListener("disconnect", e => dropJoy(e.device));
    // Joy-Cons allowed on an earlier visit connect again by themselves.
    if (S.joyDirect) hid.getDevices().then(devices => devices.forEach(openJoy)).catch(() => {});
  }

  window.InaboxControls = {
    pads: asGamepads,
    busy: () => !!capture,
    testing: () => watching,
    opened(id, title, folder) { game = { id, title, folder }; helperReady = false; openedAt = performance.now(); touch.auto = false; cursor.x = cursor.y = 0.5; clicking = false; held.clear(); if (barButton) barButton.hidden = false; drawTouch(); run(); },
    closed() { closePop(); send({ t: "release" }); game = null; dot.hidden = true; note.classList.remove("on"); drawTouch(); }
  };
})();
