// InABox Games Theme Maker: a full-screen editor for making your own (animated)
// background theme. Uses theme-engine.js for drawing. Opened from Settings.
(function () {
  "use strict";
  if (window.InaboxThemeMaker) return;
  const E = window.InaboxThemeEngine;
  const SW = E.SW, SH = E.SH;

  // ---------- Small helpers ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "style") el.style.cssText = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    kids.flat().forEach(k => { if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k))); });
    return el;
  }
  const clone = o => JSON.parse(JSON.stringify(o));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const SWATCHES = ["#ffffff", "#000000", "#ff4d4d", "#ff9a3c", "#ffe14d", "#4ddc6a", "#3ee0c8", "#3ea8ff", "#7a5cff", "#c05cff", "#ff5c8a", "#ffb3c7", "#8a5a2b", "#6b7a90", "#38ff7a", "#ff3ec8"];
  const GRADIENTS = [
    ["#0d1330", "#2a1550", "#0a2a3a"], ["#2a1458", "#e0457b", "#ffb347"], ["#0b0320", "#2a0845", "#5b0f5a"], ["#1b3a6b", "#5a86c2", "#cfe3f5"],
    ["#0a5a7a", "#063a5e", "#021a33"], ["#ffb3d9", "#d7b3ff", "#a8e6ff"], ["#05070f", "#141a33", "#2a1a12"], ["#0f2027", "#203a43", "#2c5364"],
    ["#ff512f", "#dd2476", "#3a0ca3"], ["#11998e", "#38ef7d", "#0b3d2e"], ["#fc466b", "#3f5efb", "#0a0a2a"], ["#f7971e", "#ffd200", "#ff6a00"],
    ["#000000", "#1a1a1a", "#333333"], ["#232526", "#414345", "#16222a"], ["#4a00e0", "#8e2de2", "#ff6ab4"], ["#00c6ff", "#0072ff", "#001a4a"]
  ];
  const STICKERS = {
    "Games": "🎮 👾 🕹️ 🏆 🥇 🎯 🎲 🧩 ♟️ 🃏 🎰 💯 🔥 ⚡ 💥 💎 👑 🪙 ❤️ ⭐ 🌟 ✨ 💫 🚀",
    "Faces": "😀 😎 🤩 😂 🥳 😍 🤖 👻 💀 👽 🤡 😈 🥶 🤠 🙃 😴 🤯 🫠 😺 🐵",
    "Animals": "🐱 🐶 🦊 🐼 🐨 🐯 🦁 🐸 🐙 🦄 🐉 🦖 🐢 🐠 🐟 🐬 🐳 🦈 🦋 🐝 🦇 🦉 🐧 🐥",
    "Nature": "🌙 ☀️ 🌈 ☁️ ⛈️ ❄️ 🌊 🌋 🌸 🌺 🌻 🌴 🌲 🍀 🍁 🍄 🌵 🌍 🪐 ☄️ 🌌 🌠",
    "Food": "🍕 🍔 🍟 🌮 🍩 🍪 🍰 🧁 🍭 🍬 🍫 🍦 🍓 🍉 🍒 🥑 🍿 🥤 🧃 🍜",
    "Objects": "🎧 🎸 🎹 🎤 📷 💡 🔮 🪄 🗝️ 💣 🛸 🚗 🏎️ ✈️ 🚁 ⚽ 🏀 🏈 🎳 🛹 🏰 🎃 🎄 🎁",
    "Symbols": "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 ♥️ ✔️ ❌ ❓ ❗ ♾️ ☮️ ☯️ 🔆 🔅 🔱 ⚜️ 🌀 🎵 🎶"
  };
  const TEXT_STYLES = [
    ["Neon", { font: E.FONTS[0][0], color: "#3ee8ff", glow: 30, glowColor: "#3ee8ff", weight: 800 }],
    ["Poster", { font: E.FONTS[1][0], color: "#ffffff", strokeWidth: 6, stroke: "#000000", weight: 900 }],
    ["Sunset", { font: E.FONTS[1][0], color: "#ffe14d", color2: "#ff3ec8", weight: 900 }],
    ["Bubble", { font: E.FONTS[4][0], color: "#ffb3d9", strokeWidth: 8, stroke: "#ffffff", weight: 800 }],
    ["Retro", { font: E.FONTS[3][0], color: "#38ff7a", glow: 16, glowColor: "#38ff7a", weight: 800 }],
    ["Fancy", { font: E.FONTS[6][0], color: "#ffffff", glow: 10, glowColor: "#ffd56a", weight: 400 }],
    ["Ice", { font: E.FONTS[5][0], color: "#ffffff", color2: "#7ec8ff", strokeWidth: 3, stroke: "#1a3cff", weight: 900 }],
    ["Fire", { font: E.FONTS[1][0], color: "#ffe14d", color2: "#ff3c1a", glow: 26, glowColor: "#ff6a1a", weight: 900 }]
  ];
  const ICONS = {
    select: '<path d="M5 3l14 8-6 1.5L10 19z"/>', draw: '<path d="M4 20c4 0 5-3 7-6s5-6 9-10"/><circle cx="4" cy="20" r="1.6"/>',
    shapes: '<rect x="3" y="12" width="8" height="8" rx="1"/><circle cx="16.5" cy="7.5" r="4.5"/><path d="M14 20l3.5-6 3.5 6z"/>',
    scenery: '<path d="M2 20l6-10 4 6 3-4 7 8z"/><circle cx="17" cy="6" r="2"/>', stickers: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1"/><circle cx="15" cy="10" r="1"/><path d="M8.5 14.5c2 2 5 2 7 0"/>',
    effects: '<path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3"/>', text: '<path d="M5 5h14M12 5v15M9 20h6"/>',
    images: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-6-6-9 9"/>', background: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 15l18-8"/>',
    templates: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
    mine: '<path d="M12 21s-7-4.5-9-9c-1.3-3 .8-7 4.5-7 2 0 3.4 1 4.5 2.6C13.1 6 14.5 5 16.5 5 20.2 5 22.3 9 21 12c-2 4.5-9 9-9 9z"/>'
  };
  const icon = name => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = ICONS[name] || ""; return s; };
  const TYPE_NAMES = { shape: "Shape", text: "Text", sticker: "Sticker", effect: "Animated effect", image: "Picture", drawing: "Drawing" };

  // ---------- Styles ----------
  function injectCss() {
    if (document.getElementById("theme-maker-css")) return;
    const css = `
    html body #theme-maker { position:fixed !important; inset:0; z-index:100600 !important; display:grid; grid-template-rows:auto 1fr; background:#0a0e15; color:#e6ebf2; font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif; }
    #theme-maker *, #theme-maker *::before, #theme-maker *::after { box-sizing:border-box; }
    #theme-maker button { font:inherit; color:inherit; cursor:pointer; }
    #theme-maker button:disabled { opacity:.45; cursor:not-allowed; }
    #theme-maker :focus-visible { outline:2px solid #2dd4bf; outline-offset:2px; }
    .tm-top { display:flex; align-items:center; gap:8px; padding:10px 14px; border-bottom:1px solid rgba(255,255,255,.08); background:#0e131c; flex-wrap:wrap; }
    .tm-top .tm-title { font-weight:800; font-size:16px; white-space:nowrap; margin-right:6px; }
    .tm-name { flex:1 1 200px; max-width:320px; padding:8px 11px; border-radius:8px; border:1px solid rgba(255,255,255,.16); background:#151c28; color:#fff; font:600 14px/1.2 inherit; }
    .tm-name.tm-need { border-color:#ff5c7c; box-shadow:0 0 0 3px rgba(255,92,124,.25); }
    .tm-spacer { flex:1; }
    .tm-btn { padding:8px 12px; border-radius:8px; border:1px solid rgba(255,255,255,.16); background:#18202d; font-weight:650 !important; white-space:nowrap; }
    .tm-btn:hover:not(:disabled) { background:#202a3a; }
    .tm-btn.primary { background:#14b8a6; border-color:#14b8a6; color:#04110f !important; }
    .tm-btn.primary:hover:not(:disabled) { background:#2dd4bf; }
    .tm-btn.danger { border-color:rgba(255,92,124,.5); color:#ff9aae !important; }
    .tm-btn.small { padding:5px 9px; font-size:12.5px; }
    .tm-menu { position:relative; }
    .tm-menu-list { position:absolute; right:0; top:calc(100% + 6px); z-index:5; display:grid; gap:4px; min-width:220px; padding:6px; border-radius:10px; background:#151c28; border:1px solid rgba(255,255,255,.14); box-shadow:0 14px 40px rgba(0,0,0,.5); }
    .tm-menu-list[hidden] { display:none; }
    .tm-menu-list button { text-align:left; padding:8px 10px; border:0; border-radius:7px; background:transparent; }
    .tm-menu-list button:hover { background:#202a3a; }
    .tm-menu-list small { display:block; color:#9aa6b8; font-size:12px; }
    .tm-body { display:grid; grid-template-columns:76px 270px minmax(0,1fr) 290px; min-height:0; }
    .tm-rail { display:flex; flex-direction:column; gap:2px; padding:8px 6px; border-right:1px solid rgba(255,255,255,.08); background:#0e131c; overflow:auto; }
    .tm-rail button { display:grid; justify-items:center; gap:3px; padding:8px 2px; border:0; border-radius:9px; background:transparent; color:#aab5c6 !important; font-size:11px !important; font-weight:600 !important; }
    .tm-rail button svg { width:22px; height:22px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
    .tm-rail button:hover { background:#18202d; color:#fff !important; }
    .tm-rail button.on { background:rgba(20,184,166,.16); color:#2dd4bf !important; }
    .tm-panel { overflow:auto; padding:14px; border-right:1px solid rgba(255,255,255,.08); background:#0c1119; }
    .tm-panel h3 { margin:0 0 4px; font-size:15px; }
    .tm-panel h4 { margin:16px 0 8px; font-size:12px; letter-spacing:.06em; text-transform:uppercase; color:#8f9bb0; }
    .tm-panel p, .tm-muted { margin:0 0 10px; color:#9aa6b8; font-size:12.5px; }
    .tm-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
    .tm-grid.two { grid-template-columns:repeat(2,1fr); }
    .tm-grid.emoji { grid-template-columns:repeat(6,1fr); gap:4px; }
    .tm-tile { display:grid; gap:4px; justify-items:center; padding:6px; border-radius:9px; border:1px solid rgba(255,255,255,.1); background:#131a25; font-size:11.5px !important; font-weight:600 !important; color:#c6d0de !important; text-align:center; }
    .tm-tile:hover { border-color:#2dd4bf; background:#16202c; }
    .tm-tile.on { border-color:#2dd4bf; box-shadow:inset 0 0 0 1px #2dd4bf; }
    .tm-tile canvas, .tm-tile img { width:100%; height:auto; border-radius:6px; display:block; }
    .tm-emoji { padding:4px 0; border:0; border-radius:7px; background:transparent; font-size:26px !important; line-height:1.2; }
    .tm-emoji:hover { background:#1a2330; transform:scale(1.12); }
    .tm-field { display:grid; gap:5px; margin:0 0 12px; }
    .tm-field > span, .tm-field > label { font-size:12.5px; font-weight:650; color:#c6d0de; display:flex; justify-content:space-between; gap:8px; }
    .tm-field output { color:#8f9bb0; font-variant-numeric:tabular-nums; font-weight:500; }
    #theme-maker input[type=range] { width:100%; accent-color:#14b8a6; }
    #theme-maker select, #theme-maker textarea, #theme-maker input[type=text] { width:100%; padding:7px 9px; border-radius:8px; border:1px solid rgba(255,255,255,.16); background:#151c28; color:#fff; font:13px/1.3 inherit; }
    #theme-maker textarea { min-height:64px; resize:vertical; }
    #theme-maker input[type=color] { width:44px; height:32px; padding:2px; border-radius:7px; border:1px solid rgba(255,255,255,.2); background:#151c28; cursor:pointer; }
    .tm-colors { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
    .tm-sw { width:22px; height:22px; border-radius:6px; border:1px solid rgba(255,255,255,.25); padding:0; }
    .tm-sw:hover { transform:scale(1.15); }
    .tm-row { display:flex; gap:6px; flex-wrap:wrap; align-items:center; }
    .tm-check { display:flex !important; justify-content:flex-start !important; align-items:center; gap:8px; font-weight:600; }
    .tm-check input { accent-color:#14b8a6; width:16px; height:16px; }
    .tm-grad { height:34px; border-radius:8px; border:1px solid rgba(255,255,255,.14); padding:0; }
    .tm-grad:hover { outline:2px solid #2dd4bf; }
    .tm-stage-wrap { position:relative; display:grid; place-items:center; min-width:0; min-height:0; padding:18px; background:repeating-conic-gradient(#0d121a 0 25%, #0b1017 0 50%) 0 0/24px 24px; overflow:hidden; }
    .tm-stage { display:block; border-radius:6px; box-shadow:0 20px 60px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.08); touch-action:none; }
    .tm-stage.draw { cursor:crosshair; }
    .tm-hint { position:absolute; left:50%; bottom:10px; transform:translateX(-50%); padding:6px 12px; border-radius:99px; background:rgba(6,10,16,.85); color:#c6d0de; font-size:12.5px; white-space:nowrap; pointer-events:none; max-width:94%; overflow:hidden; text-overflow:ellipsis; }
    .tm-drop { position:absolute; inset:10px; display:none; place-items:center; border:3px dashed #2dd4bf; border-radius:12px; background:rgba(20,184,166,.12); font-size:18px; font-weight:800; pointer-events:none; }
    .tm-stage-wrap.dragging .tm-drop { display:grid; }
    .tm-inspector { display:grid; grid-template-rows:auto minmax(0,1fr); min-height:0; border-left:1px solid rgba(255,255,255,.08); background:#0c1119; }
    .tm-props { overflow:auto; padding:14px; max-height:62vh; border-bottom:1px solid rgba(255,255,255,.08); }
    .tm-props h3 { margin:0 0 10px; font-size:15px; display:flex; align-items:center; gap:8px; }
    .tm-props h3 small { font-weight:600; font-size:11px; padding:2px 7px; border-radius:99px; background:#1a2330; color:#9aa6b8; }
    .tm-layers { overflow:auto; padding:10px 10px 14px; }
    .tm-layers h4 { margin:2px 4px 8px; font-size:12px; letter-spacing:.06em; text-transform:uppercase; color:#8f9bb0; display:flex; justify-content:space-between; }
    .tm-layer { display:flex; align-items:center; gap:6px; padding:5px 6px; border-radius:8px; border:1px solid transparent; cursor:pointer; font-size:13px; }
    .tm-layer:hover { background:#141b26; }
    .tm-layer.on { background:rgba(20,184,166,.14); border-color:rgba(45,212,191,.5); }
    .tm-layer .nm { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .tm-layer .ty { width:22px; text-align:center; font-size:15px; }
    .tm-layer button { padding:2px 5px; border:0; border-radius:5px; background:transparent; color:#9aa6b8 !important; font-size:13px; }
    .tm-layer button:hover { background:#202a3a; color:#fff !important; }
    .tm-layer.off .nm { opacity:.45; text-decoration:line-through; }
    .tm-actions { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; margin-top:6px; }
    .tm-section { margin:14px 0 8px; padding-top:12px; border-top:1px solid rgba(255,255,255,.07); font-size:12px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:#8f9bb0; }
    .tm-saved { position:fixed !important; left:50%; top:70px; transform:translateX(-50%); z-index:100700 !important; display:flex; align-items:center; gap:10px; padding:12px 14px; border-radius:12px; background:#0f2a2a; border:1px solid #14b8a6; box-shadow:0 14px 40px rgba(0,0,0,.5); font-weight:650; animation:tmPop .2s ease-out; }
    .tm-saved img { width:96px; border-radius:6px; }
    @keyframes tmPop { from { opacity:0; transform:translate(-50%,-8px); } to { opacity:1; transform:translate(-50%,0); } }
    .tm-theme-card { display:grid; grid-template-columns:96px 1fr; gap:10px; align-items:center; padding:8px; border-radius:10px; border:1px solid rgba(255,255,255,.1); background:#131a25; margin-bottom:8px; }
    .tm-theme-card img { width:96px; aspect-ratio:16/9; object-fit:cover; border-radius:6px; }
    .tm-theme-card b { display:block; margin-bottom:6px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .tm-status { position:fixed !important; right:16px; bottom:16px; z-index:100700 !important; padding:9px 13px; border-radius:10px; background:#151c28; border:1px solid rgba(255,255,255,.16); font-weight:600; opacity:0; transition:opacity .2s; pointer-events:none; }
    .tm-status.show { opacity:1; }
    .tm-status.error { border-color:#ff5c7c; color:#ffc2ce; }
    html body #tm-site-preview { position:fixed !important; inset:0; z-index:0 !important; pointer-events:none; }
    html body #tm-site-back { position:fixed !important; z-index:100650 !important; left:50%; bottom:22px; transform:translateX(-50%); padding:12px 18px; border-radius:99px; border:0; background:#14b8a6; color:#04110f; font:800 15px/1 system-ui,sans-serif; box-shadow:0 10px 30px rgba(0,0,0,.5); cursor:pointer; }
    body.tm-previewing #site-settings-backdrop { visibility:hidden !important; }
    @media (max-width:1180px) { .tm-body { grid-template-columns:64px 230px minmax(0,1fr) 250px; } .tm-rail button { font-size:10px !important; } }
    @media (max-width:900px) {
      html body #theme-maker { overflow:auto; grid-template-rows:auto auto; }
      .tm-body { grid-template-columns:1fr; }
      .tm-rail { flex-direction:row; overflow-x:auto; border-right:0; border-bottom:1px solid rgba(255,255,255,.08); }
      .tm-rail button { min-width:64px; }
      .tm-stage-wrap { order:-1; min-height:56vw; padding:10px; }
      .tm-panel, .tm-inspector { border:0; max-height:none; }
      .tm-props { max-height:none; }
      .tm-grid, .tm-grid.two { grid-template-columns:repeat(auto-fill,minmax(120px,1fr)); }
      .tm-grid.emoji { grid-template-columns:repeat(auto-fill,minmax(44px,1fr)); }
    }`;
    // Scope every .tm- rule under #theme-maker so the site's own styles can't override them.
    const scoped = css.replace(/(^|[{}])(\s*)([^{}@]+)\{/g, (all, brace, ws, sel) => brace + ws + sel.split(",").map(x => /^\s*\.tm-/.test(x) ? x.replace(/^(\s*)/, "$1html body #theme-maker ") : x).join(",") + "{");
    document.head.appendChild(h("style", { id: "theme-maker-css" }, scoped));
  }

  // ---------- Editor ----------
  let S = null; // the open editor's state

  function open(opts) {
    if (S) return;
    injectCss();
    opts = opts || {};
    S = {
      opts, doc: E.blankDoc(), editingId: null, selected: null, tool: "select", panel: "templates",
      brush: { tool: "neon", color: "#3ee8ff", size: 14, opacity: 1, mirror: "none" },
      playing: true, t0: performance.now(), pausedAt: 0, images: new Map(), hist: [], idx: -1, dirty: false, raf: 0,
      view: { s: 1, ox: 0, oy: 0 }, drag: null, preview: null
    };
    buildUi();
    resetHistory();
    selectPanel("templates");
    refreshAssets();
    loop();
    if (opts.editId) loadSaved(opts.editId);
    setTimeout(() => S && S.nameInput.focus({ preventScroll: true }), 50);
  }

  function close(force) {
    if (!S) return;
    if (!force && S.dirty && !confirm("Leave the Theme Maker? Your changes since the last save will be lost.")) return;
    endSitePreview();
    cancelAnimationFrame(S.raf);
    window.removeEventListener("resize", S.onResize);
    document.removeEventListener("keydown", S.onDocKey, true);
    S.root.remove();
    const done = S.opts.onClose;
    S = null;
    if (done) done();
  }

  // ----- History (undo / redo) -----
  function snapshot() { return JSON.stringify({ bg: S.doc.bg, panel: S.doc.panel, layers: S.doc.layers }); }
  function resetHistory() { S.hist = [snapshot()]; S.idx = 0; S.dirty = false; updateUndo(); }
  function commit() {
    const snap = snapshot();
    if (snap === S.hist[S.idx]) return;
    S.hist = S.hist.slice(0, S.idx + 1); S.hist.push(snap);
    if (S.hist.length > 120) S.hist.shift(); S.idx = S.hist.length - 1;
    S.dirty = true; updateUndo();
  }
  function restore(snap) {
    const d = JSON.parse(snap);
    S.doc.bg = d.bg; S.doc.panel = d.panel; S.doc.layers = d.layers;
    if (S.selected && !S.doc.layers.some(l => l.id === S.selected)) S.selected = null;
    S.dirty = true; renderSide();
  }
  function undo() { if (S.idx > 0) { S.idx--; restore(S.hist[S.idx]); updateUndo(); } }
  function redo() { if (S.idx < S.hist.length - 1) { S.idx++; restore(S.hist[S.idx]); updateUndo(); } }
  function updateUndo() { if (!S.undoBtn) return; S.undoBtn.disabled = S.idx <= 0; S.redoBtn.disabled = S.idx >= S.hist.length - 1; }

  function status(msg, isError) {
    if (!S) return;
    S.statusEl.textContent = msg; S.statusEl.classList.toggle("error", !!isError); S.statusEl.classList.add("show");
    clearTimeout(S.statusTimer); S.statusTimer = setTimeout(() => S && S.statusEl.classList.remove("show"), isError ? 6000 : 2600);
  }
  function hint(msg) { if (S) S.hintEl.textContent = msg; }
  function now() { return S.playing ? (performance.now() - S.t0) / 1000 : S.pausedAt; }
  function selLayer() { return S.doc.layers.find(l => l.id === S.selected) || null; }
  function refreshAssets() { E.loadAssets(S.doc).then(m => { if (S) S.images = m; }); }

  // ----- Layout -----
  function buildUi() {
    const root = h("div", { id: "theme-maker", role: "dialog", "aria-modal": "true", "aria-label": "Theme Maker" });
    S.root = root;
    S.nameInput = h("input", { class: "tm-name", type: "text", maxlength: "40", placeholder: "Name your theme", "aria-label": "Theme name" });
    S.nameInput.addEventListener("input", () => { S.nameInput.classList.remove("tm-need"); S.dirty = true; });
    S.undoBtn = h("button", { class: "tm-btn", type: "button", title: "Undo (Ctrl+Z)", onclick: undo }, "↶ Undo");
    S.redoBtn = h("button", { class: "tm-btn", type: "button", title: "Redo (Ctrl+Y)", onclick: redo }, "↷ Redo");
    S.playBtn = h("button", { class: "tm-btn", type: "button", title: "Pause or play the animations", onclick: togglePlay }, "⏸ Pause");
    const fileInput = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ""; if (f) openThemeFile(f); } });
    const dlList = h("div", { class: "tm-menu-list", hidden: true },
      h("button", { type: "button", onclick: () => { dlList.hidden = true; downloadTheme(); } }, "Theme file", h("small", {}, "Open it again here, or share it with a friend")),
      h("button", { type: "button", onclick: () => { dlList.hidden = true; downloadPicture(); } }, "Picture (PNG)", h("small", {}, "A still image of your theme, 1920×1080")));
    const dlBtn = h("button", { class: "tm-btn", type: "button", "aria-haspopup": "true", onclick: () => { dlList.hidden = !dlList.hidden; } }, "⬇ Download ▾");
    root.addEventListener("pointerdown", e => { if (!dlList.hidden && !e.target.closest(".tm-menu")) dlList.hidden = true; });
    const top = h("div", { class: "tm-top" },
      h("button", { class: "tm-btn", type: "button", onclick: () => close(false) }, "← Back"),
      h("div", { class: "tm-title" }, "🎨 Theme Maker"),
      S.nameInput, h("div", { class: "tm-spacer" }),
      S.undoBtn, S.redoBtn, S.playBtn,
      h("button", { class: "tm-btn", type: "button", title: "Open a theme file you downloaded", onclick: () => fileInput.click() }, "📂 Open file"), fileInput,
      h("div", { class: "tm-menu" }, dlBtn, dlList),
      S.tryBtn = h("button", { class: "tm-btn", type: "button", title: "See your theme behind the real site", onclick: startSitePreview }, "👀 Try it on the site"),
      h("button", { class: "tm-btn primary", type: "button", onclick: save }, "💾 Save theme"));
    const rail = h("div", { class: "tm-rail", role: "toolbar", "aria-label": "Tools" });
    S.railButtons = {};
    [["select", "Select"], ["draw", "Draw"], ["shapes", "Shapes"], ["scenery", "Scenery"], ["stickers", "Stickers"], ["effects", "Effects"], ["text", "Text"], ["images", "Pictures"], ["background", "Colors"], ["templates", "Starters"], ["mine", "My themes"]].forEach(([id, label]) => {
      const b = h("button", { type: "button", title: label, onclick: () => selectPanel(id) }, icon(id), label);
      S.railButtons[id] = b; rail.appendChild(b);
    });
    S.panelEl = h("div", { class: "tm-panel" });
    S.canvas = h("canvas", { class: "tm-stage", width: "960", height: "540", "aria-label": "Your theme. Click to select things, or draw on it with the Draw tool." });
    S.hintEl = h("div", { class: "tm-hint" });
    const wrap = h("div", { class: "tm-stage-wrap" }, S.canvas, S.hintEl, h("div", { class: "tm-drop" }, "Drop a picture to add it"));
    S.wrap = wrap;
    S.propsEl = h("div", { class: "tm-props" });
    S.layersEl = h("div", { class: "tm-layers" });
    const insp = h("div", { class: "tm-inspector" }, S.propsEl, S.layersEl);
    S.statusEl = h("div", { class: "tm-status", role: "status", "aria-live": "polite" });
    root.append(top, h("div", { class: "tm-body" }, rail, S.panelEl, wrap, insp), S.statusEl);
    document.body.appendChild(root);
    S.ctx = S.canvas.getContext("2d");
    S.onResize = () => sizeStage();
    window.addEventListener("resize", S.onResize);
    if (window.ResizeObserver) new ResizeObserver(() => S && sizeStage()).observe(wrap);
    sizeStage();
    bindStage();
    S.onDocKey = e => { if (S && !S.preview) onKey(e); };
    document.addEventListener("keydown", S.onDocKey, true);
    // Drag and drop pictures or theme files.
    wrap.addEventListener("dragover", e => { e.preventDefault(); wrap.classList.add("dragging"); });
    wrap.addEventListener("dragleave", e => { if (!wrap.contains(e.relatedTarget)) wrap.classList.remove("dragging"); });
    wrap.addEventListener("drop", e => {
      e.preventDefault(); wrap.classList.remove("dragging");
      const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return;
      if (/\.json$/i.test(f.name)) openThemeFile(f); else addPicture(f, false);
    });
  }

  function sizeStage() {
    if (!S) return;
    const r = S.wrap.getBoundingClientRect();
    const pad = window.innerWidth <= 900 ? 20 : 36;
    let w = Math.max(200, r.width - pad), hh = w * 9 / 16;
    if (hh > r.height - pad && window.innerWidth > 900) { hh = Math.max(120, r.height - pad); w = hh * 16 / 9; }
    S.canvas.style.width = Math.round(w) + "px"; S.canvas.style.height = Math.round(hh) + "px";
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    S.canvas.width = Math.round(w * dpr); S.canvas.height = Math.round(hh * dpr);
  }

  // ----- Drawing the stage -----
  function loop() {
    if (!S) return;
    S.raf = requestAnimationFrame(loop);
    if (S.preview) return;
    const c = S.canvas, ctx = S.ctx;
    const v = E.renderFrame(ctx, S.doc, now(), { width: c.width, height: c.height, fit: "contain", images: S.images });
    S.view = v;
    drawSelection(ctx);
  }
  function toPx(m, x, y) { const p = m.transformPoint(new DOMPoint(x, y)); return [p.x * S.view.s + S.view.ox, p.y * S.view.s + S.view.oy]; }
  function selectionGeom(L) {
    const m = E.layerMatrix(L), b = E.layerBox(L, S.ctx);
    const corners = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]].map(([x, y]) => toPx(m, x, y));
    const topMid = toPx(m, b.x + b.w / 2, b.y);
    const center = toPx(m, b.x + b.w / 2, b.y + b.h / 2);
    const dx = topMid[0] - center[0], dy = topMid[1] - center[1], len = Math.hypot(dx, dy) || 1;
    const dpr = S.canvas.width / S.canvas.clientWidth;
    const rot = [topMid[0] + dx / len * 30 * dpr, topMid[1] + dy / len * 30 * dpr];
    return { corners, topMid, rot, center, dpr };
  }
  function drawSelection(ctx) {
    const L = selLayer();
    if (!L || L.type === "effect" || L.hidden) return;
    const g = selectionGeom(L), d = g.dpr;
    ctx.save();
    ctx.lineWidth = 1.5 * d; ctx.strokeStyle = "#2dd4bf"; ctx.setLineDash([6 * d, 4 * d]);
    ctx.beginPath(); g.corners.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.stroke();
    ctx.setLineDash([]);
    if (!L.locked) {
      ctx.beginPath(); ctx.moveTo(g.topMid[0], g.topMid[1]); ctx.lineTo(g.rot[0], g.rot[1]); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      g.corners.forEach(p => { ctx.beginPath(); ctx.rect(p[0] - 5 * d, p[1] - 5 * d, 10 * d, 10 * d); ctx.fill(); ctx.stroke(); });
      ctx.beginPath(); ctx.arc(g.rot[0], g.rot[1], 6 * d, 0, Math.PI * 2); ctx.fillStyle = "#2dd4bf"; ctx.fill(); ctx.strokeStyle = "#ffffff"; ctx.stroke();
    }
    ctx.restore();
  }

  // ----- Stage pointer input -----
  function eventPx(e) { const r = S.canvas.getBoundingClientRect(), d = S.canvas.width / r.width; return [(e.clientX - r.left) * d, (e.clientY - r.top) * d]; }
  function pxToStage(px) { return [(px[0] - S.view.ox) / S.view.s, (px[1] - S.view.oy) / S.view.s]; }
  function hitTest(sx, sy) {
    for (let i = S.doc.layers.length - 1; i >= 0; i--) {
      const L = S.doc.layers[i];
      if (L.hidden || L.locked || L.type === "effect") continue;
      const m = E.layerMatrix(L).inverse(), p = m.transformPoint(new DOMPoint(sx, sy)), b = E.layerBox(L, S.ctx), pad = 8 / Math.abs(L.scale);
      if (p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad) return L;
    }
    return null;
  }
  function bindStage() {
    const c = S.canvas;
    c.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      c.setPointerCapture(e.pointerId);
      const px = eventPx(e), [sx, sy] = pxToStage(px);
      if (S.tool === "draw") { startStroke(sx, sy); return; }
      const L = selLayer();
      if (L && !L.locked && L.type !== "effect" && !L.hidden) {
        const g = selectionGeom(L), near = (p, r) => Math.hypot(px[0] - p[0], px[1] - p[1]) < r * g.dpr;
        if (near(g.rot, 14)) { S.drag = { mode: "rotate", L, c0: g.center, r0: L.rotation, a0: Math.atan2(px[1] - g.center[1], px[0] - g.center[0]) }; return; }
        if (g.corners.some(p => near(p, 14))) { S.drag = { mode: "scale", L, c0: g.center, s0: L.scale, d0: Math.hypot(px[0] - g.center[0], px[1] - g.center[1]) || 1 }; return; }
      }
      const hit = hitTest(sx, sy);
      if (hit) { select(hit.id); S.drag = { mode: "move", L: hit, x0: sx, y0: sy, lx: hit.x, ly: hit.y }; }
      else select(null);
    });
    c.addEventListener("pointermove", e => {
      const px = eventPx(e), [sx, sy] = pxToStage(px);
      if (S.stroke) { addStrokePoint(sx, sy); return; }
      const d = S.drag;
      if (!d) { hoverCursor(px, sx, sy); return; }
      if (d.mode === "move") { d.L.x = Math.round(d.lx + sx - d.x0); d.L.y = Math.round(d.ly + sy - d.y0); }
      else if (d.mode === "scale") { const dist = Math.hypot(px[0] - d.c0[0], px[1] - d.c0[1]); d.L.scale = clamp(+(d.s0 * dist / d.d0).toFixed(3), 0.05, 30); }
      else if (d.mode === "rotate") { const a = Math.atan2(px[1] - d.c0[1], px[0] - d.c0[0]); let r = d.r0 + (a - d.a0) * 180 / Math.PI; if (e.shiftKey) r = Math.round(r / 15) * 15; d.L.rotation = Math.round(r); }
      d.moved = true;
    });
    const end = () => {
      if (S.stroke) { endStroke(); return; }
      if (S.drag) { const moved = S.drag.moved; S.drag = null; if (moved) { commit(); renderProps(); } }
    };
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.addEventListener("dblclick", e => {
      const [sx, sy] = pxToStage(eventPx(e)), hit = hitTest(sx, sy);
      if (hit && hit.type === "text") { select(hit.id); const ta = S.propsEl.querySelector("textarea"); if (ta) { ta.focus(); ta.select(); } }
    });
  }
  function hoverCursor(px, sx, sy) {
    if (S.tool === "draw") return;
    const L = selLayer();
    let cur = "default";
    if (L && !L.locked && L.type !== "effect" && !L.hidden) {
      const g = selectionGeom(L), near = (p, r) => Math.hypot(px[0] - p[0], px[1] - p[1]) < r * g.dpr;
      if (near(g.rot, 14)) cur = "grab"; else if (g.corners.some(p => near(p, 14))) cur = "nwse-resize";
    }
    if (cur === "default" && hitTest(sx, sy)) cur = "move";
    S.canvas.style.cursor = cur;
  }

  // ----- Freehand drawing -----
  function drawTarget() {
    let L = selLayer();
    if (L && L.type === "drawing" && !L.hidden && !L.locked) return L;
    if (S.brush.tool === "eraser") { hint("The eraser rubs out drawings. Pick a drawing in Layers first."); return null; }
    L = E.makeDrawing(); L.name = "Drawing " + (S.doc.layers.filter(l => l.type === "drawing").length + 1);
    S.doc.layers.push(L); S.selected = L.id; renderSide();
    return L;
  }
  function mirrorPoints(x, y) {
    const m = S.brush.mirror, list = [[x, y]];
    if (m === "x" || m === "4") list.push([SW - x, y]);
    if (m === "y" || m === "4") list.push([x, SH - y]);
    if (m === "4") list.push([SW - x, SH - y]);
    return list;
  }
  function startStroke(sx, sy) {
    const L = drawTarget(); if (!L) return;
    const inv = E.layerMatrix(L).inverse();
    const b = S.brush;
    const strokes = mirrorPoints(sx, sy).map(() => ({ tool: b.tool, color: b.color, size: b.size / Math.abs(L.scale), opacity: b.opacity, pts: [] }));
    strokes.forEach(s => L.strokes.push(s));
    L.strokes = L.strokes.slice(); // new array so the drawing's picture is redrawn
    S.stroke = { L, inv, strokes, last: null };
    addStrokePoint(sx, sy, true);
    if (b.tool === "spray" || b.tool === "glitter") S.stroke.timer = setInterval(() => S && S.stroke && S.stroke.last && addStrokePoint(S.stroke.last[0], S.stroke.last[1], true), 40);
  }
  function addStrokePoint(sx, sy, force) {
    const st = S.stroke; if (!st) return;
    const b = S.brush;
    if (!force && st.last && Math.hypot(sx - st.last[0], sy - st.last[1]) < 1.5) return;
    st.last = [sx, sy];
    mirrorPoints(sx, sy).forEach(([x, y], i) => {
      const s = st.strokes[i];
      if (b.tool === "spray" || b.tool === "glitter") {
        const n = Math.max(3, Math.round(b.size / (b.tool === "glitter" ? 4 : 2.2))), r = b.size * 1.3;
        for (let k = 0; k < n; k++) { const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r, p = st.inv.transformPoint(new DOMPoint(x + Math.cos(a) * d, y + Math.sin(a) * d)); s.pts.push(Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10); }
      } else { const p = st.inv.transformPoint(new DOMPoint(x, y)); s.pts.push(Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10); }
    });
    st.L.strokes = st.L.strokes.slice();
  }
  function endStroke() {
    const st = S.stroke; S.stroke = null;
    if (st.timer) clearInterval(st.timer);
    st.L.strokes = st.L.strokes.filter(s => s.pts.length);
    commit(); renderLayers();
  }

  // ----- Keyboard -----
  function onKey(e) {
    e.stopPropagation();
    if (e.target && e.target.closest && !e.target.closest("#theme-maker") && e.target !== document.body && e.target !== document.documentElement) return;
    const typing = e.target.matches("input[type=text], textarea, select, input:not([type])");
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === "Escape") { e.preventDefault(); if (S.preview) endSitePreview(); else if (S.selected) select(null); else close(false); return; }
    if (typing) return;
    const L = selLayer();
    if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
    else if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); if (L) duplicate(L); }
    else if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
    else if ((e.key === "Delete" || e.key === "Backspace") && L) { e.preventDefault(); removeLayer(L); }
    else if (L && e.key.startsWith("Arrow") && !L.locked) {
      e.preventDefault(); const step = e.shiftKey ? 20 : 2;
      if (e.key === "ArrowLeft") L.x -= step; if (e.key === "ArrowRight") L.x += step; if (e.key === "ArrowUp") L.y -= step; if (e.key === "ArrowDown") L.y += step;
      clearTimeout(S.nudgeTimer); S.nudgeTimer = setTimeout(() => { commit(); renderProps(); }, 300);
    }
    else if (!mod && e.key.toLowerCase() === "v") selectPanel("select");
    else if (!mod && e.key.toLowerCase() === "b") selectPanel("draw");
    else if (!mod && e.key.toLowerCase() === "e") { S.brush.tool = "eraser"; selectPanel("draw"); }
    else if (e.key === " ") { e.preventDefault(); togglePlay(); }
  }

  // ----- Layer actions -----
  function addLayer(L, atBottom) {
    if (atBottom) S.doc.layers.unshift(L); else S.doc.layers.push(L);
    S.selected = L.id;
    if (S.tool === "draw" && L.type !== "drawing") { S.tool = "select"; }
    commit(); renderSide(); updateRail();
    status("Added " + (L.name || TYPE_NAMES[L.type]).toLowerCase() + ". Drag it to move it.");
  }
  function select(id) { S.selected = id; renderProps(); renderLayers(); }
  function removeLayer(L) { S.doc.layers = S.doc.layers.filter(l => l !== L); S.selected = null; commit(); renderSide(); }
  function duplicate(L) { const c = clone(L); c.id = E.newId(); c.x += 30; c.y += 30; c.name = (L.name || TYPE_NAMES[L.type]) + " copy"; const i = S.doc.layers.indexOf(L); S.doc.layers.splice(i + 1, 0, c); S.selected = c.id; commit(); renderSide(); }
  function moveLayer(L, where) {
    const a = S.doc.layers, i = a.indexOf(L); a.splice(i, 1);
    const j = where === "top" ? a.length : where === "bottom" ? 0 : clamp(i + where, 0, a.length);
    a.splice(j, 0, L); commit(); renderLayers();
  }

  function togglePlay() {
    if (S.playing) { S.pausedAt = now(); S.playing = false; S.playBtn.textContent = "▶ Play"; }
    else { S.t0 = performance.now() - S.pausedAt * 1000; S.playing = true; S.playBtn.textContent = "⏸ Pause"; }
  }

  // ---------- Side panels ----------
  function updateRail() { Object.entries(S.railButtons).forEach(([id, b]) => b.classList.toggle("on", id === S.panel)); S.canvas.classList.toggle("draw", S.tool === "draw"); }
  function selectPanel(id) {
    S.panel = id; S.tool = id === "draw" ? "draw" : "select";
    updateRail();
    const p = S.panelEl; p.replaceChildren();
    ({ select: panelSelect, draw: panelDraw, shapes: () => panelShapes(E.SHAPES, "Shapes", "Click a shape to add it. Then drag it, resize it with the corners and spin it with the round handle."), scenery: () => panelShapes(E.SCENERY, "Scenery", "Ready-made backgrounds. Some of them move, like the waves and the city lights."), stickers: panelStickers, effects: panelEffects, text: panelText, images: panelImages, background: panelBackground, templates: panelTemplates, mine: panelMine }[id] || panelSelect)(p);
    hint(id === "draw" ? (S.brush.tool === "eraser" ? "Rub out parts of the selected drawing" : "Draw on the canvas. Each new drawing goes on its own layer.") : "Click something to select it · Drag to move · Corners resize · Round handle spins · Double-click text to edit");
    p.scrollTop = 0;
  }
  function field(label, input, out) { return h("label", { class: "tm-field" }, h("span", {}, label, out || ""), input); }
  function range(label, min, max, step, get, set, fmt) {
    const out = h("output", {}, fmt ? fmt(get()) : get());
    const r = h("input", { type: "range", min, max, step, value: get() });
    r.addEventListener("input", () => { set(+r.value); out.textContent = fmt ? fmt(+r.value) : r.value; S.dirty = true; });
    r.addEventListener("change", commit);
    return field(label, r, out);
  }
  function colorPick(label, get, set, extra) {
    const c = h("input", { type: "color", value: get() });
    c.addEventListener("input", () => { set(c.value); S.dirty = true; });
    c.addEventListener("change", commit);
    const row = h("div", { class: "tm-colors" }, c);
    if (extra !== false) SWATCHES.slice(0, extra || 8).forEach(s => row.appendChild(h("button", { type: "button", class: "tm-sw", style: "background:" + s, title: s, "aria-label": "Color " + s, onclick: () => { c.value = s; set(s); commit(); } })));
    return h("div", { class: "tm-field" }, h("span", {}, label), row);
  }
  function selectBox(label, options, get, set) {
    const s = h("select", {}, options.map(([v, l]) => h("option", { value: v }, l)));
    s.value = get();
    s.addEventListener("change", () => { set(s.value); commit(); });
    return field(label, s);
  }
  function check(label, get, set) {
    const c = h("input", { type: "checkbox" }); c.checked = get();
    c.addEventListener("change", () => { set(c.checked); commit(); });
    return h("label", { class: "tm-field tm-check" }, c, label);
  }

  function panelSelect(p) {
    p.append(h("h3", {}, "Select and move"),
      h("p", {}, "Click anything on the canvas to pick it. Drag to move it, pull a corner to resize and use the round handle to spin it. Its settings show on the right."),
      h("h4", {}, "Shortcuts"),
      h("p", {}, "Delete: remove · Ctrl+D: copy · Ctrl+Z: undo · Arrow keys: nudge · Space: pause · Esc: deselect"),
      h("h4", {}, "Tips"),
      h("p", {}, "Animated effects (snow, rain…) fill the whole screen, so pick them in the Layers list on the right."),
      h("p", {}, "Layers higher in the list sit in front. Use ▲ ▼ to change the order."));
  }
  function panelDraw(p) {
    const b = S.brush;
    p.append(h("h3", {}, "Draw"), h("p", {}, "Draw right on the canvas. Pick a brush, a color and a size."));
    const grid = h("div", { class: "tm-grid" });
    E.BRUSHES.forEach(([id, label]) => {
      const cv = h("canvas", { width: "120", height: "60" });
      const x = cv.getContext("2d"); x.fillStyle = "#0f151f"; x.fillRect(0, 0, 120, 60);
      const pts = []; for (let i = 0; i <= 30; i++) pts.push(12 + i * 3.2, 30 + Math.sin(i / 30 * Math.PI * 2) * 14);
      if (id === "spray" || id === "glitter") { const r = E.rng(9); pts.length = 0; for (let i = 0; i < 140; i++) { const k = r() * 30; pts.push(12 + k * 3.2 + (r() - 0.5) * 14, 30 + Math.sin(k / 30 * Math.PI * 2) * 14 + (r() - 0.5) * 14); } }
      if (id === "eraser") { x.fillStyle = "#3ea8ff"; x.fillRect(0, 0, 120, 60); }
      E.renderStroke(x, { tool: id, color: id === "eraser" ? "#000" : b.color, size: id === "spray" ? 10 : 8, opacity: 1, pts });
      const tile = h("button", { type: "button", class: "tm-tile" + (b.tool === id ? " on" : ""), onclick: () => { b.tool = id; selectPanel("draw"); } }, cv, label);
      grid.appendChild(tile);
    });
    p.append(grid, h("div", { style: "height:12px" }));
    p.append(colorPick("Color", () => b.color, v => { b.color = v; }, 16));
    p.append(range("Size", 1, 120, 1, () => b.size, v => { b.size = v; }));
    p.append(range("See-through", 0.05, 1, 0.05, () => b.opacity, v => { b.opacity = v; }, v => Math.round(v * 100) + "%"));
    p.append(selectBox("Mirror (draw on both sides)", [["none", "Off"], ["x", "Left and right"], ["y", "Top and bottom"], ["4", "All four corners"]], () => b.mirror, v => { b.mirror = v; }));
    p.append(h("div", { class: "tm-row" },
      h("button", { class: "tm-btn small", type: "button", onclick: () => { const L = E.makeDrawing(); L.name = "Drawing " + (S.doc.layers.filter(l => l.type === "drawing").length + 1); addLayer(L); S.tool = "draw"; updateRail(); } }, "+ New drawing layer"),
      h("button", { class: "tm-btn small danger", type: "button", onclick: () => { const L = selLayer(); if (L && L.type === "drawing" && L.strokes.length && confirm("Clear this whole drawing?")) { L.strokes = []; commit(); } else if (!L || L.type !== "drawing") status("Select a drawing to clear it.", true); } }, "Clear drawing")));
    p.append(h("p", { style: "margin-top:12px" }, "Tip: give a drawing an animation (like Float or Spin) on the right after you draw it."));
  }
  function previewTile(layer, label, onClick, animate) {
    const cv = h("canvas", { width: "150", height: "86" });
    const d = E.blankDoc(); d.bg = { type: "solid", colors: ["#151c28", "#151c28", "#151c28"], angle: 0, animate: "none", speed: 1 };
    const L = clone(layer);
    if (L.type === "effect") { L.size = Math.min(5, L.size * 3.2); L.density = Math.max(0.3, L.density * 0.55); }
    else { const b = E.layerBox(L, cv.getContext("2d")); L.x = SW / 2; L.y = SH / 2; L.scale = Math.min(1350 / b.w, 760 / b.h, 6); L.x -= (b.x + b.w / 2) * L.scale; L.y -= (b.y + b.h / 2) * L.scale; }
    d.layers = [L];
    const ctx = cv.getContext("2d"); let raf = 0, t0 = 0;
    const draw = t => E.renderFrame(ctx, d, t, { width: 150, height: 86, fit: "contain", images: S.images });
    draw(1.6);
    const tile = h("button", { type: "button", class: "tm-tile", onclick: onClick }, cv, label);
    if (animate) {
      tile.addEventListener("mouseenter", () => { t0 = performance.now(); const step = n => { draw(1.6 + (n - t0) / 1000); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); });
      tile.addEventListener("mouseleave", () => { cancelAnimationFrame(raf); draw(1.6); });
    }
    return tile;
  }
  function panelShapes(list, title, text) {
    S.panelEl.append(h("h3", {}, title), h("p", {}, text));
    const grid = h("div", { class: "tm-grid" });
    list.forEach(([id, label]) => {
      const L = E.makeShape(id);
      grid.appendChild(previewTile(L, label, () => addLayer(E.makeShape(id, { name: label })), ["waves", "city", "sun", "island"].includes(id)));
    });
    S.panelEl.append(grid);
  }
  function panelStickers(p) {
    p.append(h("h3", {}, "Stickers"), h("p", {}, "Click a sticker to add it. Make it bigger with the corners, and give it an animation on the right."));
    const custom = h("input", { type: "text", maxlength: "8", placeholder: "Or type/paste any emoji" });
    p.append(h("div", { class: "tm-row", style: "margin-bottom:6px" }, custom, h("button", { class: "tm-btn small", type: "button", onclick: () => { const v = custom.value.trim(); if (v) addLayer(E.makeSticker(v)); } }, "Add")));
    Object.entries(STICKERS).forEach(([cat, list]) => {
      p.append(h("h4", {}, cat));
      const g = h("div", { class: "tm-grid emoji" });
      list.split(" ").forEach(em => g.appendChild(h("button", { type: "button", class: "tm-emoji", title: "Add " + em, onclick: () => addLayer(E.makeSticker(em, { anim: { type: "float", speed: 1, amount: 0.6 } })) }, em)));
      p.append(g);
    });
  }
  function panelEffects(p) {
    p.append(h("h3", {}, "Animated effects"), h("p", {}, "Move the mouse over one to see it move. Click to add it. You can stack as many as you like and change their colors, speed and amount on the right."));
    const g = h("div", { class: "tm-grid two" });
    E.EFFECTS.forEach(([id, label]) => g.appendChild(previewTile(E.makeEffect(id, { seed: 42 }), label, () => addLayer(E.makeEffect(id)), true)));
    p.append(g);
  }
  function panelText(p) {
    const ta = h("textarea", { placeholder: "Type your words here", maxlength: "200" }); ta.value = "My Theme";
    p.append(h("h3", {}, "Text"), h("p", {}, "Type something, then pick a style to add it. You can change the font, colors and glow after."), field("Words", ta));
    const g = h("div", { class: "tm-grid two" });
    TEXT_STYLES.forEach(([label, style]) => {
      const L = E.makeText(label, style);
      g.appendChild(previewTile(L, label, () => addLayer(E.makeText(ta.value.trim() || "My Theme", clone(style)))));
    });
    p.append(g);
  }
  function panelImages(p) {
    const input = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,image/svg+xml", multiple: true, hidden: true });
    const asBg = h("input", { type: "checkbox" });
    input.addEventListener("change", async () => { const files = [...input.files]; input.value = ""; for (const f of files) await addPicture(f, asBg.checked); });
    p.append(h("h3", {}, "Pictures"), h("p", {}, "Add your own pictures: PNG, JPG, WebP, GIF, AVIF, BMP or SVG. You can also drag a picture onto the canvas."),
      h("button", { class: "tm-btn primary", type: "button", onclick: () => input.click(), style: "width:100%" }, "⬆ Upload a picture"), input,
      h("label", { class: "tm-field tm-check", style: "margin-top:10px" }, asBg, "Make it fill the whole background"),
      h("p", {}, "Animated GIFs show their first picture. Use the Effects and Animation settings to make things move."));
    const ids = Object.keys(S.doc.assets);
    if (ids.length) {
      p.append(h("h4", {}, "Pictures in this theme"));
      const g = h("div", { class: "tm-grid" });
      ids.forEach(id => g.appendChild(h("button", { type: "button", class: "tm-tile", title: "Add this picture again", onclick: () => { const img = S.images.get(id); const w = img && img.naturalWidth || 400, hh = img && img.naturalHeight || 300, k = Math.min(1, 600 / w, 420 / hh); addLayer(E.makeImage(id, Math.round(w * k), Math.round(hh * k))); } }, h("img", { src: S.doc.assets[id], alt: "" }), "Add again")));
      p.append(g);
    }
  }
  async function addPicture(file, fillBg) {
    if (!/^image\//.test(file.type) && !/\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i.test(file.name)) { status("That file isn't a picture.", true); return; }
    if (file.size > 25 * 1024 * 1024) { status("That picture is over 25 MB. Choose a smaller one.", true); return; }
    status("Adding picture…");
    try {
      const raw = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); });
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("This picture couldn't be opened.")); i.src = raw; });
      let url = raw, w = img.naturalWidth || 800, hh = img.naturalHeight || 600;
      const isSvg = /svg/i.test(file.type) || /\.svg$/i.test(file.name);
      if (isSvg) {
        // Turn SVG into a normal picture so it looks the same everywhere.
        if (!img.naturalWidth) { w = 1200; hh = 900; }
      }
      const k = Math.min(1, 1920 / Math.max(w, hh));
      const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      url = c.toDataURL("image/webp", 0.88);
      if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/png");
      w = c.width; hh = c.height;
      const id = E.newId().replace(/[^a-z0-9]/gi, "");
      S.doc.assets[id] = url;
      S.images = await E.loadAssets(S.doc);
      let L;
      if (fillBg) { const s = Math.max(SW / w, SH / hh); L = E.makeImage(id, Math.round(w * s), Math.round(hh * s), { name: "Background picture" }); addLayer(L, true); }
      else { const s = Math.min(1, 600 / w, 420 / hh); L = E.makeImage(id, Math.round(w * s), Math.round(hh * s), { name: file.name.replace(/\.[^.]+$/, "").slice(0, 30) || "Picture" }); addLayer(L); }
      if (S.panel === "images") selectPanel("images");
    } catch (err) { status((err && err.message) || "This picture couldn't be added.", true); }
  }
  function panelBackground(p) {
    const bg = S.doc.bg;
    p.append(h("h3", {}, "Background colors"), h("p", {}, "The colors behind everything else. Make them move with Animation."));
    const g = h("div", { class: "tm-grid" });
    GRADIENTS.forEach(cs => g.appendChild(h("button", { type: "button", class: "tm-grad", title: "Use these colors", style: "background:linear-gradient(135deg," + cs.join(",") + ")", onclick: () => { bg.colors = cs.slice(); if (bg.type === "solid") bg.type = "linear"; commit(); selectPanel("background"); } })));
    p.append(h("h4", {}, "Quick picks"), g, h("h4", {}, "Your own"));
    const typeRow = h("div", { class: "tm-grid two", style: "margin-bottom:12px" });
    E.BG_TYPES.forEach(([id, label]) => typeRow.appendChild(h("button", { type: "button", class: "tm-tile" + (bg.type === id ? " on" : ""), onclick: () => { bg.type = id; commit(); selectPanel("background"); } }, label)));
    p.append(typeRow);
    const names = bg.type === "solid" ? ["Color"] : ["Color 1", "Color 2", "Color 3"];
    names.forEach((n, i) => p.append(colorPick(n, () => bg.colors[i], v => { bg.colors[i] = v; })));
    if (bg.type === "linear" || bg.type === "conic") p.append(range("Direction", 0, 360, 1, () => mod360(bg.angle), v => { bg.angle = v; }, v => v + "°"));
    p.append(selectBox("Animation", E.BG_ANIMS, () => bg.animate, v => { bg.animate = v; }));
    p.append(range("Animation speed", 0.05, 3, 0.05, () => bg.speed, v => { bg.speed = v; }, v => v.toFixed(2) + "×"));
    p.append(h("h4", {}, "Site boxes"), colorPick("Color of panels and menus", () => S.doc.panel, v => { S.doc.panel = v; }));
  }
  const mod360 = a => ((Math.round(a) % 360) + 360) % 360;
  function panelTemplates(p) {
    p.append(h("h3", {}, "Starter themes"), h("p", {}, "Pick one to start from, then change anything you like. Or start with a blank canvas."));
    const g = h("div", { class: "tm-grid two" });
    E.TEMPLATES.forEach(([id, label, build]) => {
      const cv = h("canvas", { width: "160", height: "90" });
      const d = build();
      E.renderFrame(cv.getContext("2d"), d, 2.2, { width: 160, height: 90, fit: "cover", images: new Map() });
      const tile = h("button", { type: "button", class: "tm-tile", onclick: () => {
        if (S.dirty && S.doc.layers.length && !confirm("Start from “" + label + "”? This replaces what's on the canvas now.")) return;
        const fresh = build();
        S.doc.bg = fresh.bg; S.doc.panel = fresh.panel; S.doc.layers = fresh.layers;
        if (!S.nameInput.value.trim() && fresh.name) S.nameInput.value = fresh.name + " (mine)";
        S.selected = null; commit(); renderSide(); status("Started from " + label + ".");
      } }, cv, label);
      if (id !== "blank") {
        let raf = 0, t0 = 0;
        tile.addEventListener("mouseenter", () => { t0 = performance.now(); const step = n => { E.renderFrame(cv.getContext("2d"), d, 2.2 + (n - t0) / 1000, { width: 160, height: 90, fit: "cover", images: new Map() }); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); });
        tile.addEventListener("mouseleave", () => cancelAnimationFrame(raf));
      }
      g.appendChild(tile);
    });
    p.append(g);
  }
  async function panelMine(p) {
    p.append(h("h3", {}, "My themes"), h("p", {}, "Themes you saved on this device. They also show in Settings → Background theme."));
    const box = h("div", {}, h("p", {}, "Loading…")); p.append(box);
    let list = [];
    try { list = await E.db.list(); } catch (_) { box.replaceChildren(h("p", {}, "Your saved themes couldn't be opened in this browser.")); return; }
    if (!S || S.panel !== "mine") return;
    box.replaceChildren();
    if (!list.length) { box.append(h("p", {}, "No saved themes yet. Make one and press Save theme.")); return; }
    list.forEach(rec => box.append(h("div", { class: "tm-theme-card" },
      h("img", { src: rec.cover || "", alt: "" }),
      h("div", {}, h("b", { title: rec.name }, rec.name + (rec.id === S.editingId ? " (open)" : "")), h("div", { class: "tm-row" },
        h("button", { class: "tm-btn small", type: "button", onclick: () => loadSaved(rec.id) }, "Edit"),
        h("button", { class: "tm-btn small", type: "button", onclick: async () => { const r = await E.db.get(rec.id); if (r) downloadJson(r.doc, r.name); } }, "Download"),
        h("button", { class: "tm-btn small danger", type: "button", onclick: async () => {
          if (!confirm("Delete “" + rec.name + "” from this device?")) return;
          await E.db.remove(rec.id);
          if (S.editingId === rec.id) S.editingId = null;
          if (S.opts.onDeleted) S.opts.onDeleted(rec.id);
          selectPanel("mine"); status("Deleted " + rec.name + ".");
        } }, "Delete"))))));
  }

  // ---------- Inspector (right side) ----------
  function renderSide() { renderProps(); renderLayers(); refreshAssets(); }
  function renderProps() {
    const p = S.propsEl, L = selLayer();
    p.replaceChildren();
    if (!L) {
      p.append(h("h3", {}, "Nothing selected"), h("p", { class: "tm-muted" }, "Click something on the canvas or in the Layers list below to change it. Add things with the buttons on the left."),
        h("button", { class: "tm-btn small", type: "button", onclick: () => selectPanel("background") }, "Change background colors"));
      return;
    }
    const nameIn = h("input", { type: "text", maxlength: "40", value: L.name || "" });
    nameIn.addEventListener("input", () => { L.name = nameIn.value; renderLayers(); });
    nameIn.addEventListener("change", commit);
    p.append(h("h3", {}, TYPE_NAMES[L.type], L.locked ? h("small", {}, "locked") : ""), field("Name", nameIn));
    const set = k => v => { L[k] = v; };
    const get = k => () => L[k];
    if (L.type === "text") {
      const ta = h("textarea", { maxlength: "400" }); ta.value = L.text;
      ta.addEventListener("input", () => { const follow = L.name === String(L.text).split("\n")[0].slice(0, 30); L.text = ta.value; if (follow) { L.name = ta.value.split("\n")[0].slice(0, 30); nameIn.value = L.name; renderLayers(); } S.dirty = true; }); ta.addEventListener("change", commit);
      p.append(field("Words", ta), selectBox("Font", E.FONTS, get("font"), set("font")),
        selectBox("Thickness", [[400, "Normal"], [600, "Semi-bold"], [800, "Bold"], [900, "Extra bold"]], () => String(L.weight), v => { L.weight = +v; }),
        check("Italic", get("italic"), set("italic")),
        range("Text size", 10, 400, 1, get("size"), set("size")), range("Letter spacing", -10, 60, 1, get("letter"), set("letter")),
        colorPick("Color", get("color"), set("color")),
        check("Two-color fade", () => !!L.color2, v => { L.color2 = v ? "#ff3ec8" : ""; renderProps(); }));
      if (L.color2) p.append(colorPick("Fade to", get("color2"), set("color2")));
      p.append(range("Outline", 0, 30, 1, get("strokeWidth"), set("strokeWidth")));
      if (L.strokeWidth > 0) p.append(colorPick("Outline color", get("stroke"), set("stroke")));
    } else if (L.type === "shape") {
      p.append(range("Width", 10, 3000, 1, get("w"), set("w")), range("Height", 10, 2000, 1, get("h"), set("h")),
        selectBox("Fill", [["solid", "One color"], ["gradient", "Two-color fade"], ["none", "No fill"]], get("fillMode"), v => { L.fillMode = v; renderProps(); }));
      if (L.fillMode !== "none") p.append(colorPick(L.shape === "city" || L.shape === "castle" ? "Building color" : "Color", get("fill"), set("fill")));
      if (L.fillMode === "gradient" || ["sun", "planet", "city", "castle", "island", "waves"].includes(L.shape)) p.append(colorPick(L.shape === "city" || L.shape === "castle" ? "Window lights" : L.shape === "island" ? "Palm leaves" : "Second color", get("fill2"), set("fill2")));
      if (["star", "burst", "polygon"].includes(L.shape)) p.append(range("Points", 3, 16, 1, get("points"), set("points")));
      if (L.shape === "rect") p.append(range("Round corners", 0, 300, 1, get("radius"), set("radius")));
      if (L.scenery && !["sun", "planet", "rainbow"].includes(L.shape)) p.append(h("button", { class: "tm-btn small", type: "button", style: "margin-bottom:12px", onclick: () => { L.seed = Math.floor(Math.random() * 1e5); commit(); } }, "🎲 Shuffle the shape"));
      if (!L.scenery) { p.append(range("Outline", 0, 40, 1, get("strokeWidth"), set("strokeWidth"))); if (L.strokeWidth > 0) p.append(colorPick("Outline color", get("stroke"), set("stroke"))); }
    } else if (L.type === "sticker") {
      const inp = h("input", { type: "text", maxlength: "8", value: L.emoji });
      inp.addEventListener("change", () => { if (inp.value.trim()) { L.emoji = inp.value.trim(); commit(); } });
      p.append(field("Emoji", inp), range("Size", 20, 800, 1, get("size"), set("size")));
    } else if (L.type === "image") {
      p.append(selectBox("Shape", [["none", "As it is"], ["round", "Rounded corners"], ["circle", "Circle"]], get("crop"), v => { L.crop = v; renderProps(); }));
      if (L.crop === "round") p.append(range("Corner size", 0, 400, 1, get("radius"), set("radius")));
      p.append(h("button", { class: "tm-btn small", type: "button", style: "margin-bottom:12px", onclick: () => { const s = Math.max(SW / L.w, SH / L.h); L.x = SW / 2; L.y = SH / 2; L.scale = +s.toFixed(3); L.rotation = 0; commit(); renderProps(); } }, "Fill the whole background"));
    } else if (L.type === "effect") {
      p.append(selectBox("Effect", E.EFFECTS.map(e => [e[0], e[1]]), get("effect"), v => { const e = E.EFFECTS.find(x => x[0] === v); L.effect = v; L.color = e[2]; L.color2 = e[3]; renderProps(); }),
        colorPick("Color", get("color"), set("color")), colorPick("Second color", get("color2"), set("color2")),
        range("Amount", 0.1, 3, 0.05, get("density"), set("density"), v => Math.round(v * 100) + "%"),
        range("Speed", 0, 4, 0.05, get("speed"), set("speed"), v => v.toFixed(2) + "×"),
        range("Size", 0.2, 4, 0.05, get("size"), set("size"), v => v.toFixed(2) + "×"),
        h("button", { class: "tm-btn small", type: "button", style: "margin-bottom:12px", onclick: () => { L.seed = Math.floor(Math.random() * 1e6); commit(); } }, "🎲 Shuffle"));
    } else if (L.type === "drawing") {
      p.append(h("p", { class: "tm-muted" }, L.strokes.length + (L.strokes.length === 1 ? " line drawn." : " lines drawn.") + " Choose Draw on the left to add more to this drawing."),
        h("button", { class: "tm-btn small", type: "button", style: "margin-bottom:12px", onclick: () => selectPanel("draw") }, "✏️ Keep drawing"));
    }
    // Shared settings
    p.append(h("div", { class: "tm-section" }, "Look"));
    if (L.type !== "effect") p.append(range("Size", 0.05, 6, 0.01, get("scale"), set("scale"), v => Math.round(v * 100) + "%"), range("Turn", -180, 180, 1, () => ((L.rotation + 540) % 360) - 180, set("rotation"), v => v + "°"));
    p.append(range("See-through", 0, 1, 0.01, get("opacity"), set("opacity"), v => Math.round(v * 100) + "%"));
    if (L.type !== "effect") {
      p.append(range("Glow", 0, 100, 1, get("glow"), v => { L.glow = v; }));
      p.append(colorPick("Glow color", () => L.glowColor || L.color || L.fill || "#ffffff", set("glowColor")));
      p.append(check("Flip sideways", get("flipX"), set("flipX")));
    }
    p.append(selectBox("Blend", E.BLENDS, get("blend"), set("blend")));
    if (L.type !== "effect") {
      p.append(h("div", { class: "tm-section" }, "Animation"),
        selectBox("Movement", E.ANIMS, () => L.anim.type, v => { L.anim.type = v; renderProps(); }));
      if (L.anim.type !== "none") p.append(range("Speed", 0.05, 4, 0.05, () => L.anim.speed, v => { L.anim.speed = v; }, v => v.toFixed(2) + "×"), range("How much", 0.1, 4, 0.05, () => L.anim.amount, v => { L.anim.amount = v; }, v => v.toFixed(2) + "×"));
    }
    p.append(h("div", { class: "tm-section" }, "Arrange"), h("div", { class: "tm-actions" },
      h("button", { class: "tm-btn small", type: "button", onclick: () => moveLayer(L, "top") }, "To front"),
      h("button", { class: "tm-btn small", type: "button", onclick: () => moveLayer(L, "bottom") }, "To back"),
      h("button", { class: "tm-btn small", type: "button", onclick: () => duplicate(L) }, "Copy"),
      h("button", { class: "tm-btn small", type: "button", onclick: () => { L.x = SW / 2; L.y = SH / 2; commit(); } }, "Center"),
      h("button", { class: "tm-btn small", type: "button", onclick: () => { L.locked = !L.locked; commit(); renderSide(); } }, L.locked ? "Unlock" : "Lock"),
      h("button", { class: "tm-btn small danger", type: "button", onclick: () => removeLayer(L) }, "Delete")));
  }
  function layerIcon(L) { return { shape: L.scenery ? "🏔️" : "◆", text: "T", sticker: L.emoji, effect: "✨", image: "🖼️", drawing: "✏️" }[L.type] || "•"; }
  function renderLayers() {
    const box = S.layersEl; box.replaceChildren();
    box.append(h("h4", {}, h("span", {}, "Layers"), h("span", {}, S.doc.layers.length)));
    if (!S.doc.layers.length) { box.append(h("p", { class: "tm-muted", style: "margin:4px" }, "Nothing here yet. Add shapes, stickers, effects, text or drawings from the left.")); return; }
    [...S.doc.layers].reverse().forEach(L => {
      const row = h("div", { class: "tm-layer" + (L.id === S.selected ? " on" : "") + (L.hidden ? " off" : ""), role: "button", tabindex: "0", onclick: e => { if (!e.target.closest("button")) select(L.id); }, onkeydown: e => { if (e.key === "Enter") select(L.id); } },
        h("span", { class: "ty" }, layerIcon(L)), h("span", { class: "nm" }, L.name || TYPE_NAMES[L.type]),
        h("button", { type: "button", title: "Move up (in front)", "aria-label": "Move up", onclick: () => moveLayer(L, 1) }, "▲"),
        h("button", { type: "button", title: "Move down (behind)", "aria-label": "Move down", onclick: () => moveLayer(L, -1) }, "▼"),
        h("button", { type: "button", title: L.hidden ? "Show" : "Hide", "aria-label": L.hidden ? "Show" : "Hide", onclick: () => { L.hidden = !L.hidden; commit(); renderLayers(); } }, L.hidden ? "🙈" : "👁"));
      box.append(row);
    });
  }

  // ---------- Files and saving ----------
  function currentDoc() { const d = clone(S.doc); d.name = S.nameInput.value.trim().slice(0, 40); return d; }
  function slug(name) { return (String(name || "my-theme").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my-theme").slice(0, 40); }
  function downloadBlob(blob, filename) { const a = h("a", { href: URL.createObjectURL(blob), download: filename }); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  function downloadJson(doc, name) { downloadBlob(new Blob([JSON.stringify(doc)], { type: "application/json" }), slug(name || doc.name) + ".inabox-theme.json"); }
  function downloadTheme() { const d = currentDoc(); downloadJson(d, d.name); status("Downloaded your theme file."); }
  async function downloadPicture() {
    const c = document.createElement("canvas"); c.width = 1920; c.height = 1080;
    E.renderFrame(c.getContext("2d"), S.doc, now(), { width: 1920, height: 1080, fit: "cover", images: await E.loadAssets(S.doc) });
    c.toBlob(b => { if (b) { downloadBlob(b, slug(S.nameInput.value) + ".png"); status("Downloaded a picture of your theme."); } }, "image/png");
  }
  async function openThemeFile(file) {
    try {
      if (file.size > 40 * 1024 * 1024) throw new Error("That file is too big.");
      const d = E.sanitizeDoc(JSON.parse(await file.text()));
      if (S.dirty && S.doc.layers.length && !confirm("Open “" + (d.name || file.name) + "”? This replaces what's on the canvas now.")) return;
      loadDoc(d, null);
      status("Opened " + (d.name || "the theme") + ". Press Save theme to keep it.");
    } catch (err) { status((err && err.message && !/JSON/.test(err.message) ? err.message : "That file isn't a theme file."), true); }
  }
  function loadDoc(d, id) {
    S.doc = d; S.editingId = id; S.selected = null; S.nameInput.value = d.name || "";
    resetHistory(); refreshAssets(); renderSide(); selectPanel(S.panel === "mine" ? "mine" : "select");
  }
  async function loadSaved(id) {
    if (S.dirty && S.doc.layers.length && !confirm("Open this saved theme? Changes you haven't saved will be lost.")) return;
    try { const rec = await E.db.get(id); if (!rec) throw new Error(); loadDoc(E.sanitizeDoc(rec.doc), rec.id); status("Editing " + rec.name + "."); }
    catch (_) { status("That theme couldn't be opened.", true); }
  }
  async function save() {
    const name = S.nameInput.value.trim();
    if (!name) { S.nameInput.classList.add("tm-need"); S.nameInput.focus(); status("Give your theme a name first.", true); return; }
    status("Saving…");
    try {
      const doc = currentDoc();
      const cover = await E.makeCover(doc);
      const rec = { id: S.editingId || E.newId().replace(/[^a-z0-9]/gi, ""), name, doc, cover, updatedAt: Date.now() };
      await E.db.save(rec);
      S.editingId = rec.id; S.dirty = false;
      if (S.opts.onSaved) await S.opts.onSaved(rec);
      showSaved(rec);
    } catch (err) {
      status(/quota|space/i.test(String(err && (err.name + err.message))) ? "Not enough space on this device to save this theme. Try smaller pictures." : "Your theme couldn't be saved in this browser.", true);
    }
  }
  function showSaved(rec) {
    const old = S.root.querySelector(".tm-saved"); if (old) old.remove();
    const box = h("div", { class: "tm-saved", role: "status" },
      h("img", { src: rec.cover, alt: "" }),
      h("div", {}, "Saved “" + rec.name + "”!", h("div", { class: "tm-muted", style: "margin:2px 0 0;font-weight:500" }, "It's in your list of themes now.")),
      S.opts.onUse ? h("button", { class: "tm-btn primary small", type: "button", onclick: () => { box.remove(); S.opts.onUse(rec.id); close(true); } }, "Use it now") : "",
      h("button", { class: "tm-btn small", type: "button", onclick: () => box.remove() }, "Keep editing"));
    S.root.appendChild(box);
    setTimeout(() => box.remove(), 9000);
  }

  // ---------- Try it on the site ----------
  function startSitePreview() {
    if (S.preview) return;
    const holder = h("div", { id: "tm-site-preview", "aria-hidden": "true" });
    document.body.appendChild(holder);
    const handle = E.mount(holder, clone(S.doc));
    const back = h("button", { id: "tm-site-back", type: "button", onclick: endSitePreview }, "← Back to the Theme Maker");
    document.body.appendChild(back);
    S.root.style.display = "none";
    document.body.classList.add("tm-previewing");
    S.preview = { holder, handle, back };
    const esc = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endSitePreview(); } };
    S.preview.esc = esc; document.addEventListener("keydown", esc, true);
    back.focus();
  }
  function endSitePreview() {
    if (!S || !S.preview) return;
    S.preview.handle.stop(); S.preview.holder.remove(); S.preview.back.remove();
    document.removeEventListener("keydown", S.preview.esc, true);
    S.preview = null; S.root.style.display = "";
    if (S.tryBtn) S.tryBtn.focus({ preventScroll: true });
    document.body.classList.remove("tm-previewing");
  }

  window.InaboxThemeMaker = { open, close: () => close(false) };
})();
