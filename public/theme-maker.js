// InABox Games Theme Maker: a full-screen editor for making your own (animated)
// background theme. Uses theme-engine.js for all drawing. Opened from Settings.
(function () {
  "use strict";
  if (window.InaboxThemeMaker) return;
  const E = window.InaboxThemeEngine;
  const SW = E.SW, SH = E.SH;
  const TOUR_KEY = "inabox_theme_maker_tour_v1";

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
  const SWATCHES = ["#ffffff", "#0b0f17", "#ff4d4d", "#ff9a3c", "#ffe14d", "#4ddc6a", "#2dd4bf", "#3ea8ff", "#7a5cff", "#c05cff", "#ff5c8a", "#ffb3c7"];
  const GRADIENTS = [
    ["#0a0420", "#2b0b4f", "#7a1a6a"], ["#1b1a4a", "#a8327a", "#ffb067"], ["#081530", "#24447e", "#9dbfe6"], ["#0d7a93", "#0a3f66", "#041631"],
    ["#ffc3e1", "#cdb4ff", "#a0e7ff"], ["#020818", "#06203a", "#0b3a4a"], ["#0b1d2c", "#11393b", "#0a2a1f"], ["#ffbd6e", "#ef7a4c", "#8a2f4a"],
    ["#0f2027", "#203a43", "#2c5364"], ["#ff512f", "#dd2476", "#3a0ca3"], ["#11998e", "#38ef7d", "#0b3d2e"], ["#0b0f17", "#161d2b", "#0b0f17"]
  ];
  const STICKERS = {
    "Games": "🎮 👾 🕹️ 🏆 🥇 🎯 🎲 🧩 ♟️ 🃏 💯 🔥 ⚡ 💥 💎 👑 🪙 ⭐ 🌟 ✨ 💫 🚀",
    "Faces": "😀 😎 🤩 😂 🥳 😍 🤖 👻 💀 👽 🤡 😈 🥶 🤠 🙃 😴 🤯 😺 🐵",
    "Animals": "🐱 🐶 🦊 🐼 🐨 🐯 🦁 🐸 🐙 🦄 🐉 🦖 🐢 🐠 🐟 🐬 🐳 🦈 🦋 🐝 🦇 🦉 🐧 🐥",
    "Nature": "🌙 ☀️ 🌈 ☁️ ⛈️ ❄️ 🌊 🌋 🌸 🌺 🌻 🌴 🌲 🍀 🍁 🍄 🌵 🌍 🪐 ☄️ 🌠",
    "Food": "🍕 🍔 🍟 🌮 🍩 🍪 🍰 🧁 🍭 🍬 🍫 🍦 🍓 🍉 🍒 🥑 🍿 🥤",
    "Things": "🎧 🎸 🎹 🎤 📷 💡 🔮 🪄 🗝️ 💣 🛸 🚗 🏎️ ✈️ ⚽ 🏀 🏈 🛹 🏰 🎃 🎄 🎁",
    "Symbols": "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 ✔️ ❌ ❓ ❗ ♾️ ☮️ ☯️ 🌀 🎵 🎶"
  };
  const TEXT_STYLES = [
    ["Neon", { font: E.FONTS[0][0], color: "#7cf3ff", glow: 30, glowColor: "#22d3ee", weight: 800 }],
    ["Poster", { font: E.FONTS[1][0], color: "#ffffff", strokeWidth: 6, stroke: "#0b0f17", weight: 900 }],
    ["Sunset", { font: E.FONTS[1][0], color: "#ffe14d", color2: "#ff3d81", weight: 900 }],
    ["Bubble", { font: E.FONTS[4][0], color: "#ffb3d9", strokeWidth: 8, stroke: "#ffffff", weight: 800 }],
    ["Terminal", { font: E.FONTS[3][0], color: "#38ff7a", glow: 16, glowColor: "#38ff7a", weight: 800 }],
    ["Script", { font: E.FONTS[6][0], color: "#ffffff", glow: 10, glowColor: "#ffd56a", weight: 400 }],
    ["Ice", { font: E.FONTS[5][0], color: "#ffffff", color2: "#7ec8ff", strokeWidth: 3, stroke: "#1a3cff", weight: 900 }],
    ["Fire", { font: E.FONTS[1][0], color: "#ffe14d", color2: "#ff3c1a", glow: 26, glowColor: "#ff6a1a", weight: 900 }]
  ];
  const ICON = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    play: '<path d="M7 5v14l12-7z" fill="currentColor"/>', pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.9 8.3 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
    check: '<path d="m5 12 5 5 9-10"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    up: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>', down: '<path d="M12 5v14"/><path d="m18 13-6 6-6-6"/>',
    trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
    center: '<circle cx="12" cy="12" r="2"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
    grip: '<circle cx="9" cy="7" r="1" fill="currentColor"/><circle cx="15" cy="7" r="1" fill="currentColor"/><circle cx="9" cy="12" r="1" fill="currentColor"/><circle cx="15" cy="12" r="1" fill="currentColor"/><circle cx="9" cy="17" r="1" fill="currentColor"/><circle cx="15" cy="17" r="1" fill="currentColor"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    download: '<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>',
    starters: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
    select: '<path d="M5 3l14 8-6 1.6L10 19z"/>', draw: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/><path d="M14 6l4 4"/>',
    shapes: '<rect x="3" y="12" width="8" height="8" rx="1.5"/><circle cx="16.5" cy="7.5" r="4.5"/><path d="M13.5 20l3.5-6 3.5 6z"/>',
    scenery: '<path d="M2 20l6.5-10 4 6 3-4L22 20z"/><circle cx="17" cy="6" r="2"/>', stickers: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c2 2 5 2 7 0"/><circle cx="9" cy="10" r=".8" fill="currentColor"/><circle cx="15" cy="10" r=".8" fill="currentColor"/>',
    effects: '<path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    text: '<path d="M5 5h14M12 5v15M9 20h6"/>', images: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-6-6-9 9"/>',
    background: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 15c5-1 9-6 18-7"/>', mine: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/>',
    sparkle: '<path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z"/>',
    cursor: '<path d="M6 3l12 9-5.2 1.1 3 5.7-2.6 1.4-3-5.8L6 18z"/>',
    bar: '<rect x="3" y="4" width="18" height="7" rx="2"/><path d="M6.5 7.5h3M14 7.5h.5M17 7.5h.5"/><path d="M3 15h18M3 19h11" opacity=".45"/>'
  };
  function icon(name, size) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "tm-ic");
    if (size) { s.setAttribute("width", size); s.setAttribute("height", size); s.style.width = size + "px"; s.style.height = size + "px"; }
    s.innerHTML = ICON[name] || ""; return s;
  }
  const TYPE_NAMES = { shape: "Shape", text: "Text", sticker: "Sticker", effect: "Effect", image: "Picture", drawing: "Drawing" };
  const TYPE_ICON = { shape: "shapes", text: "text", sticker: "stickers", effect: "effects", image: "images", drawing: "draw" };

  // ---------- Styles ----------
  function injectCss() {
    if (document.getElementById("theme-maker-css")) return;
    const css = `
    html body #theme-maker { --bg:#0a0d14; --surface:#10151f; --raised:#161d2a; --hover:#1c2433; --line:rgba(255,255,255,.07); --line2:rgba(255,255,255,.12); --text:#e8edf4; --muted:#8a96a8; --accent:#2dd4bf; --accent2:#14b8a6;
      position:fixed !important; inset:0; z-index:100600 !important; display:grid; grid-template-rows:52px minmax(0,1fr); background:var(--bg); color:var(--text); font:13px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif; -webkit-font-smoothing:antialiased; }
    #theme-maker *, #theme-maker *::before, #theme-maker *::after { box-sizing:border-box; border-color:var(--line2); }
    #theme-maker button { font:inherit; color:inherit; cursor:pointer; }
    #theme-maker button:disabled { opacity:.4; cursor:not-allowed; }
    #theme-maker :focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
    #theme-maker .tm-ic { width:18px; height:18px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; flex:none; }
    .tm-top { display:flex; align-items:center; gap:6px; padding:0 10px; border-bottom:1px solid var(--line); background:var(--surface); min-width:0; }
    .tm-brand { display:flex; align-items:center; gap:9px; padding:0 8px 0 4px; font-weight:700; font-size:14px; white-space:nowrap; }
    .tm-logo { width:26px; height:26px; border-radius:7px; background:conic-gradient(from 200deg,#2dd4bf,#7a5cff,#ff5c8a,#ffb347,#2dd4bf); box-shadow:inset 0 0 0 1px rgba(255,255,255,.2); flex:none; }
    .tm-sep { width:1px; height:24px; background:var(--line2); margin:0 4px; flex:none; }
    .tm-name { width:min(280px,26vw); height:32px; padding:0 10px; border-radius:7px; border:1px solid transparent !important; background:transparent; color:var(--text); font:600 13.5px/1 Inter,system-ui,sans-serif; }
    .tm-name:hover { background:var(--raised); }
    .tm-name:focus { background:var(--raised); border-color:var(--accent) !important; outline:none; }
    .tm-name.tm-need { border-color:#ff5c7c !important; background:rgba(255,92,124,.08); }
    .tm-grow { flex:1; min-width:8px; }
    .tm-ibtn { display:inline-grid; place-items:center; width:32px; height:32px; padding:0; border-radius:7px; border:0; background:transparent; color:var(--muted) !important; }
    .tm-ibtn:hover:not(:disabled) { background:var(--hover); color:var(--text) !important; }
    .tm-btn { display:inline-flex; align-items:center; gap:7px; height:32px; padding:0 12px; border-radius:7px; border:1px solid var(--line2) !important; background:var(--raised); font-weight:600 !important; white-space:nowrap; }
    .tm-btn:hover:not(:disabled) { background:var(--hover); }
    .tm-btn.primary { background:var(--accent2); border-color:var(--accent2) !important; color:#032420 !important; }
    .tm-btn.primary:hover:not(:disabled) { background:var(--accent); }
    .tm-btn.ghost { background:transparent; border-color:transparent !important; }
    .tm-btn.ghost:hover { background:var(--hover); }
    .tm-btn.danger { color:#ff8fa3 !important; }
    .tm-btn.sm { height:28px; padding:0 9px; font-size:12px; }
    .tm-btn.sm .tm-ic { width:15px; height:15px; }
    .tm-btn.block { width:100%; justify-content:center; }
    .tm-top [data-tip], .tm-float [data-tip] { position:relative; }
    .tm-top [data-tip]:hover::after, .tm-float [data-tip]:hover::after { content:attr(data-tip); position:absolute; top:calc(100% + 8px); left:50%; transform:translateX(-50%); padding:5px 8px; border-radius:6px; background:#000; color:#fff; font:500 11.5px/1.2 Inter,system-ui,sans-serif; white-space:nowrap; pointer-events:none; z-index:20; box-shadow:0 4px 14px rgba(0,0,0,.4); }
    .tm-top .tm-menu:has(.tm-pop:not([hidden])) [data-tip]::after { display:none; }
    .tm-menu { position:relative; }
    .tm-pop { position:absolute; right:0; top:calc(100% + 6px); z-index:30; min-width:250px; padding:6px; border-radius:10px; background:var(--raised); border:1px solid var(--line2) !important; box-shadow:0 18px 50px rgba(0,0,0,.55); }
    .tm-pop[hidden] { display:none; }
    .tm-pop > button { display:flex; align-items:flex-start; gap:10px; width:100%; padding:8px 10px; border:0; border-radius:7px; background:transparent; text-align:left; }
    .tm-pop > button:hover { background:var(--hover); }
    .tm-pop > button .tm-ic { margin-top:1px; color:var(--muted); }
    .tm-pop button small { display:block; color:var(--muted); font-size:11.5px; margin-top:1px; font-weight:400; }
    .tm-pop hr { border:0; border-top:1px solid var(--line); margin:5px 2px; }
    .tm-pop .tm-keys { display:grid; grid-template-columns:auto 1fr; gap:6px 12px; padding:8px 10px; font-size:12px; color:var(--muted); align-items:center; }
    .tm-pop kbd { justify-self:start; padding:1px 6px; border-radius:4px; border:1px solid var(--line2); background:var(--surface); color:var(--text); font:600 11px/1.6 Inter,system-ui,sans-serif; white-space:nowrap; }
    .tm-body { display:grid; grid-template-columns:72px 288px minmax(0,1fr) 300px; min-height:0; }
    .tm-rail { display:flex; flex-direction:column; gap:2px; padding:8px; border-right:1px solid var(--line); background:var(--surface); overflow-y:auto; }
    .tm-rail button { display:grid; justify-items:center; gap:4px; padding:8px 0 7px; border:0; border-radius:9px; background:transparent; color:var(--muted) !important; font-size:10.5px !important; font-weight:600 !important; }
    .tm-rail button .tm-ic { width:20px; height:20px; }
    .tm-rail button:hover { background:var(--hover); color:var(--text) !important; }
    .tm-rail button.on { background:rgba(45,212,191,.13); color:var(--accent) !important; }
    .tm-rail-sep { height:1px; background:var(--line); margin:6px; flex:none; }
    .tm-panel { display:flex; flex-direction:column; min-height:0; border-right:1px solid var(--line); background:var(--surface); }
    .tm-panel-head { padding:16px 16px 10px; }
    .tm-panel-head h2 { margin:0; font-size:15px; font-weight:700; color:var(--text); }
    .tm-panel-head p { margin:4px 0 0; color:var(--muted); font-size:12.5px; }
    .tm-panel-body { flex:1; overflow-y:auto; padding:4px 16px 20px; }
    .tm-label { margin:16px 0 8px; font-size:11px; font-weight:700; color:var(--muted); }
    .tm-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
    .tm-grid.two { grid-template-columns:repeat(2,1fr); }
    .tm-grid.emoji { grid-template-columns:repeat(6,1fr); gap:2px; }
    .tm-tile { display:grid; justify-items:center; gap:6px; padding:6px 6px 7px; border-radius:9px; border:1px solid var(--line) !important; background:var(--raised); font-size:11.5px !important; font-weight:600 !important; color:#c9d2df !important; text-align:center; transition:border-color .12s, transform .12s; }
    .tm-tile:hover { border-color:rgba(45,212,191,.6) !important; transform:translateY(-1px); }
    .tm-tile.on { border-color:var(--accent) !important; box-shadow:inset 0 0 0 1px var(--accent); }
    .tm-tile canvas, .tm-tile img { width:100%; height:auto; border-radius:6px; display:block; background:#0d121b; }
    .tm-tile.quick { grid-auto-flow:column; justify-content:start; padding:10px 12px; font-size:12.5px !important; }
    .tm-emoji { aspect-ratio:1; padding:0; border:0; border-radius:8px; background:transparent; font-size:24px !important; line-height:1; }
    .tm-emoji:hover { background:var(--hover); }
    .tm-chips { display:flex; flex-wrap:wrap; gap:6px; }
    .tm-chip { height:26px; padding:0 10px; border-radius:99px; border:1px solid var(--line2) !important; background:transparent; font-size:12px !important; font-weight:600 !important; color:var(--muted) !important; }
    .tm-chip.on, .tm-chip:hover { color:var(--text) !important; background:var(--hover); }
    .tm-seg { display:grid; grid-auto-flow:column; grid-auto-columns:1fr; padding:3px; border-radius:8px; background:var(--bg); border:1px solid var(--line) !important; }
    .tm-seg button { height:26px; padding:0 4px; border:0; border-radius:6px; background:transparent; color:var(--muted) !important; font-size:12px !important; font-weight:600 !important; }
    .tm-seg button.on { background:var(--raised); color:var(--text) !important; box-shadow:0 1px 3px rgba(0,0,0,.4); }
    .tm-field { display:grid; gap:6px; margin:0 0 14px; }
    .tm-field-head { display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:12px; font-weight:600; color:#c9d2df; }
    .tm-field-head output { color:var(--muted); font-weight:500; font-variant-numeric:tabular-nums; font-size:11.5px; }
    #theme-maker input[type=range] { -webkit-appearance:none; appearance:none; width:100%; height:18px; margin:0; background:transparent; border:0 !important; }
    #theme-maker input[type=range]::-webkit-slider-runnable-track { height:4px; border-radius:99px; background:linear-gradient(90deg,var(--accent) var(--p,50%),#2a3344 var(--p,50%)); }
    #theme-maker input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; width:14px; height:14px; margin-top:-5px; border-radius:50%; background:#fff; border:0; box-shadow:0 1px 4px rgba(0,0,0,.5); }
    #theme-maker input[type=range]::-moz-range-track { height:4px; border-radius:99px; background:#2a3344; }
    #theme-maker input[type=range]::-moz-range-progress { height:4px; border-radius:99px; background:var(--accent); }
    #theme-maker input[type=range]::-moz-range-thumb { width:14px; height:14px; border-radius:50%; background:#fff; border:0; }
    #theme-maker select, #theme-maker textarea, #theme-maker input[type=text], #theme-maker input[type=number] { width:100%; height:32px; padding:0 10px; border-radius:7px; border:1px solid var(--line2) !important; background:var(--bg); color:var(--text); font:13px/1.3 Inter,system-ui,sans-serif; }
    #theme-maker textarea { height:auto; min-height:64px; padding:8px 10px; resize:vertical; }
    #theme-maker select:focus, #theme-maker textarea:focus, #theme-maker input[type=text]:focus, #theme-maker input[type=number]:focus { border-color:var(--accent) !important; outline:none; }
    .tm-color { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
    .tm-color input[type=color] { width:30px; height:30px; padding:0; border:0; border-radius:7px; background:none; cursor:pointer; }
    .tm-color input[type=color]::-webkit-color-swatch-wrapper { padding:0; }
    .tm-color input[type=color]::-webkit-color-swatch { border:1px solid rgba(255,255,255,.25); border-radius:7px; }
    .tm-sw { width:20px; height:20px; padding:0; border-radius:5px; border:1px solid rgba(255,255,255,.18) !important; }
    .tm-sw:hover { transform:scale(1.15); }
    .tm-check { display:flex; align-items:center; gap:9px; margin:0 0 14px; font-size:12.5px; font-weight:600; color:#c9d2df; cursor:pointer; }
    .tm-check input { width:16px; height:16px; accent-color:var(--accent2); margin:0; }
    .tm-grad { height:38px; padding:0; border-radius:8px; border:1px solid var(--line2) !important; }
    .tm-grad:hover { outline:2px solid var(--accent); outline-offset:1px; }
    .tm-row { display:flex; gap:6px; flex-wrap:wrap; align-items:center; }
    .tm-two { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
    .tm-note { padding:10px 12px; border-radius:9px; background:var(--raised); color:var(--muted); font-size:12px; margin:12px 0; }
    .tm-note b { color:var(--text); }
    .tm-stage-wrap { position:relative; display:grid; place-items:center; min-width:0; min-height:0; padding:28px 24px 48px; background:radial-gradient(circle at 1px 1px, rgba(255,255,255,.05) 1px, transparent 0) 0 0/20px 20px, var(--bg); overflow:hidden; }
    .tm-stage { display:block; border-radius:8px; box-shadow:0 24px 70px rgba(0,0,0,.6), 0 0 0 1px rgba(255,255,255,.08); touch-action:none; }
    .tm-stage.draw { cursor:crosshair; }
    .tm-stage-label { position:absolute; top:8px; left:50%; transform:translateX(-50%); color:var(--muted); font-size:11.5px; white-space:nowrap; }
    .tm-hint { position:absolute; left:50%; bottom:12px; transform:translateX(-50%); padding:6px 12px; border-radius:99px; background:rgba(16,21,31,.92); border:1px solid var(--line) !important; color:var(--muted); font-size:12px; white-space:nowrap; pointer-events:none; max-width:94%; overflow:hidden; text-overflow:ellipsis; }
    .tm-hint b { color:var(--text); font-weight:600; }
    .tm-float { position:absolute; z-index:4; display:flex; gap:2px; padding:4px; border-radius:10px; background:var(--raised); border:1px solid var(--line2) !important; box-shadow:0 10px 30px rgba(0,0,0,.5); transform:translate(-50%,-100%); }
    .tm-float[hidden] { display:none; }
    .tm-float .tm-ibtn { width:30px; height:30px; }
    .tm-float .tm-ibtn .tm-ic { width:17px; height:17px; }
    .tm-float .tm-ibtn.danger:hover { color:#ff8fa3 !important; }
    .tm-empty { position:absolute; inset:0; display:grid; place-items:center; pointer-events:none; }
    .tm-empty[hidden] { display:none; }
    .tm-empty-card { pointer-events:auto; max-width:380px; padding:24px; border-radius:14px; text-align:center; background:rgba(16,21,31,.94); border:1px solid var(--line2) !important; box-shadow:0 20px 60px rgba(0,0,0,.5); }
    .tm-empty-card h3 { margin:14px 0 6px; font-size:17px; color:var(--text); }
    .tm-empty-card p { margin:0 0 16px; color:var(--muted); }
    .tm-empty-card .tm-row { justify-content:center; }
    .tm-drop { position:absolute; inset:12px; display:none; place-items:center; border:2px dashed var(--accent) !important; border-radius:14px; background:rgba(45,212,191,.1); font-size:16px; font-weight:700; pointer-events:none; }
    .tm-stage-wrap.dragging .tm-drop { display:grid; }
    .tm-inspector { display:flex; flex-direction:column; min-height:0; border-left:1px solid var(--line); background:var(--surface); }
    .tm-props { flex:1; overflow-y:auto; min-height:0; }
    .tm-props-head { display:flex; align-items:center; gap:10px; padding:14px 16px 12px; border-bottom:1px solid var(--line); }
    .tm-props-head .tm-badge { display:grid; place-items:center; width:32px; height:32px; border-radius:8px; background:var(--raised); color:var(--accent); flex:none; }
    .tm-props-head .tm-badge.emoji { font-size:18px; }
    .tm-props-head b { font-size:14px; }
    #theme-maker .tm-props-head input.tm-name-in { height:28px; padding:0 8px; background:transparent; border-color:transparent !important; font-weight:700; font-size:14px; }
    #theme-maker .tm-props-head input.tm-name-in:hover { background:var(--raised); }
    #theme-maker .tm-props-head input.tm-name-in:focus { background:var(--bg); border-color:var(--accent) !important; }
    .tm-props-head small { display:block; color:var(--muted); font-size:11px; padding-left:8px; }
    .tm-sec { border-bottom:1px solid var(--line); }
    .tm-sec > summary { display:flex; align-items:center; justify-content:space-between; padding:12px 16px; cursor:pointer; list-style:none; font-size:11px; font-weight:700; color:var(--muted); user-select:none; }
    .tm-sec > summary::-webkit-details-marker { display:none; }
    .tm-sec > summary .tm-ic { width:14px; height:14px; transition:transform .15s; }
    .tm-sec:not([open]) > summary .tm-ic { transform:rotate(-90deg); }
    .tm-sec > summary:hover { color:var(--text); }
    .tm-sec-body { padding:0 16px 6px; }
    .tm-layers { flex:none; border-top:1px solid var(--line); max-height:min(30vh,260px); display:flex; flex-direction:column; min-height:0; }
    .tm-layers-head { display:flex; align-items:center; justify-content:space-between; padding:10px 12px 6px 16px; font-size:11px; font-weight:700; color:var(--muted); }
    .tm-layers-head span + span { text-transform:none; letter-spacing:0; font-weight:500; }
    .tm-layers-list { overflow-y:auto; padding:0 8px 10px; min-height:0; }
    .tm-layer { display:flex; align-items:center; gap:7px; height:34px; padding:0 4px; border-radius:7px; border:1px solid transparent !important; cursor:pointer; font-size:12.5px; }
    .tm-layer:hover { background:var(--hover); }
    .tm-layer.on { background:rgba(45,212,191,.12); border-color:rgba(45,212,191,.4) !important; }
    .tm-layer.drop-before { box-shadow:inset 0 2px 0 var(--accent); }
    .tm-layer.drop-after { box-shadow:inset 0 -2px 0 var(--accent); }
    .tm-layer .grip { color:#4a5568; cursor:grab; display:grid; }
    .tm-layer .grip .tm-ic { width:14px; height:14px; }
    .tm-layer .ty { display:grid; place-items:center; width:22px; color:var(--muted); font-size:14px; }
    .tm-layer .ty .tm-ic { width:15px; height:15px; }
    .tm-layer .nm { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .tm-layer .tm-ibtn { width:24px; height:24px; opacity:0; }
    .tm-layer .tm-ibtn .tm-ic { width:15px; height:15px; }
    .tm-layer:hover .tm-ibtn, .tm-layer .tm-ibtn.keep, .tm-layer:focus-within .tm-ibtn { opacity:1; }
    .tm-layer.off .nm, .tm-layer.off .ty { opacity:.4; }
    .tm-empty-list { padding:6px 8px 12px; color:var(--muted); font-size:12px; }
    .tm-theme-card { display:grid; grid-template-columns:104px 1fr; gap:12px; align-items:center; padding:8px; border-radius:10px; border:1px solid var(--line) !important; background:var(--raised); margin-bottom:8px; }
    .tm-theme-card img { width:104px; aspect-ratio:16/9; object-fit:cover; border-radius:6px; }
    .tm-theme-card b { display:block; margin-bottom:6px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .tm-toast { position:fixed !important; right:16px; bottom:16px; z-index:100700 !important; display:flex; align-items:center; gap:12px; max-width:440px; padding:10px 12px; border-radius:11px; background:var(--raised); border:1px solid var(--line2) !important; box-shadow:0 16px 44px rgba(0,0,0,.5); font-weight:600; opacity:0; transform:translateY(8px); transition:opacity .18s, transform .18s; pointer-events:none; }
    .tm-toast.show { opacity:1; transform:none; pointer-events:auto; }
    .tm-toast.error { border-color:rgba(255,92,124,.6) !important; }
    .tm-toast img { width:88px; border-radius:6px; }
    .tm-toast small { display:block; color:var(--muted); font-weight:500; }
    html body .tm-tour { position:fixed !important; z-index:100800 !important; width:300px; padding:16px; border-radius:12px; background:#fff; color:#0b0f17; box-shadow:0 20px 60px rgba(0,0,0,.6); font:13px/1.5 Inter,system-ui,sans-serif; }
    html body .tm-tour * { border-color:transparent; }
    html body .tm-tour h4 { margin:0 0 4px; font-size:14.5px; color:#0b0f17; }
    html body .tm-tour p { margin:0 0 14px; color:#3b4656; }
    html body .tm-tour .tm-tour-foot { display:flex; align-items:center; justify-content:space-between; gap:8px; }
    html body .tm-tour .tm-dots { display:flex; gap:5px; }
    html body .tm-tour .tm-dots i { width:6px; height:6px; border-radius:50%; background:#cfd6e0; }
    html body .tm-tour .tm-dots i.on { background:#14b8a6; }
    html body .tm-tour button { height:30px; padding:0 12px; border-radius:7px; border:0; font:600 12.5px/1 Inter,system-ui,sans-serif; cursor:pointer; box-shadow:none; }
    html body .tm-tour .skip { background:transparent; color:#5b6576; }
    html body .tm-tour .next { background:#0b0f17; color:#fff; }
    html body .tm-tour-ring { position:fixed !important; z-index:100790 !important; border-radius:10px; box-shadow:0 0 0 3px #2dd4bf, 0 0 0 9999px rgba(3,6,12,.55); pointer-events:none; transition:opacity .2s; }
    html body #tm-site-preview { position:fixed !important; inset:0; z-index:0 !important; pointer-events:none; }
    html body #tm-site-back { position:fixed !important; z-index:100650 !important; left:50%; bottom:22px; transform:translateX(-50%); display:flex; align-items:center; gap:8px; height:44px; padding:0 18px; border-radius:99px; border:0; background:#14b8a6; color:#032420; font:700 14px/1 Inter,system-ui,sans-serif; box-shadow:0 10px 30px rgba(0,0,0,.5); cursor:pointer; }
    body.tm-previewing #site-settings-backdrop { visibility:hidden !important; }
    @media (max-width:1240px) { html body #theme-maker .tm-body { grid-template-columns:66px 250px minmax(0,1fr) 268px; } html body #theme-maker .tm-brand { display:none; } }
    @media (max-width:980px) {
      html body #theme-maker { display:block; overflow-y:auto; }
      .tm-top { position:sticky; top:0; z-index:5; flex-wrap:wrap; padding:6px 10px; min-height:52px; }
      .tm-body { display:flex; flex-direction:column; }
      .tm-panel-body, .tm-props, .tm-layers-list { overflow:visible; flex:none; }
      .tm-panel-body { max-height:60vh; overflow-y:auto; }
      .tm-layers { max-height:none; }
      .tm-rail { flex-direction:row; overflow-x:auto; border-right:0; border-bottom:1px solid var(--line); }
      .tm-rail button { min-width:62px; }
      .tm-rail-sep { width:1px; height:auto; margin:4px; }
      .tm-stage-wrap { order:-1; min-height:58vw; padding:16px 10px 44px; }
      .tm-panel, .tm-inspector { border:0; }
      .tm-grid, .tm-grid.two { grid-template-columns:repeat(auto-fill,minmax(120px,1fr)); }
      .tm-grid.emoji { grid-template-columns:repeat(auto-fill,minmax(42px,1fr)); }
      .tm-top [data-tip]:hover::after, .tm-float [data-tip]:hover::after { display:none; }
    }
    /* Redesign pass (unslop, impeccable, taste, Emil Kowalski): site fonts and accent, the real box mark,
       sentence-case section labels, press feedback, interruptible transitions and a tidier phone layout. */
    html body #theme-maker { --accent:var(--user-outline,#2dd4bf); --accent2:color-mix(in srgb,var(--accent) 86%,#000); font-family:var(--font-ui,Inter,system-ui,sans-serif); --ease-out:cubic-bezier(.23,1,.32,1); }
    .tm-logo { background:url("/app/favicon-32.png") center/contain no-repeat !important; box-shadow:none !important; border-radius:0 !important; }
    .tm-brand { font-family:var(--font-display,Inter,system-ui,sans-serif); font-size:15px !important; font-weight:650 !important; letter-spacing:-.01em; }
    .tm-panel-head h2, .tm-empty-card h3, html body .tm-tour h4 { font-family:var(--font-display,Inter,system-ui,sans-serif); font-weight:650 !important; letter-spacing:-.01em; }
    .tm-panel-head h2 { font-size:16px !important; }
    .tm-label, .tm-sec > summary, .tm-layers-head { font-size:12.5px !important; font-weight:600 !important; letter-spacing:0 !important; text-transform:none !important; }
    .tm-sec > summary { color:var(--text) !important; }
    .tm-label { color:var(--muted) !important; }
    .tm-rail button.on { background:color-mix(in srgb,var(--accent) 14%,transparent) !important; }
    .tm-layer.on { background:color-mix(in srgb,var(--accent) 12%,transparent) !important; border-color:color-mix(in srgb,var(--accent) 45%,transparent) !important; }
    .tm-drop { background:color-mix(in srgb,var(--accent) 10%,transparent) !important; font-weight:600 !important; }
    .tm-btn, .tm-ibtn, .tm-rail button, .tm-tile, .tm-grid > button { transition:background-color .15s ease, border-color .15s ease, color .15s ease, transform .16s var(--ease-out); }
    .tm-btn:active:not(:disabled), .tm-ibtn:active:not(:disabled), .tm-rail button:active, .tm-grid > button:active { transform:scale(.97); }
    html body .tm-tour-ring { transition:opacity .2s var(--ease-out) !important; box-shadow:0 0 0 3px var(--user-outline,#2dd4bf), 0 0 0 9999px rgba(3,6,12,.55) !important; }
    html body .tm-tour .tm-dots i.on { background:var(--user-outline,#14b8a6) !important; }
    html body .tm-tour, html body .tm-tour button, html body #tm-site-back { font-family:var(--font-ui,Inter,system-ui,sans-serif) !important; }
    html body #tm-site-back { background:var(--user-outline,#14b8a6) !important; font-weight:600 !important; }
    @media (prefers-reduced-motion:reduce) { .tm-btn:active, .tm-ibtn:active, .tm-rail button:active, .tm-grid > button:active { transform:none; } }
    @media (max-width:980px) {
      .tm-top { row-gap:4px; }
      .tm-name { flex:1 1 60px !important; width:auto !important; min-width:0 !important; }
      .tm-top > .tm-grow { display:none; }
      .tm-top .tm-btn.primary { margin-left:auto; }
      .tm-stage-label { position:static !important; transform:none !important; display:block; margin:0 0 8px; text-align:center; }
      .tm-stage-wrap { display:flex !important; flex-direction:column; align-items:center; padding-bottom:68px !important; }
      .tm-hint { white-space:normal !important; text-align:center; font-size:11.5px !important; border-radius:10px !important; bottom:8px !important; }
      .tm-rail { -webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 32px),transparent); mask-image:linear-gradient(90deg,#000 calc(100% - 32px),transparent); padding-right:32px !important; scrollbar-width:none; }
      .tm-hint { position:static !important; transform:none !important; width:max-content; max-width:100%; margin:8px auto 0; }
      .tm-stage-wrap { padding-bottom:12px !important; }
    }
    .tm-barprev { position:absolute; z-index:6; left:0; top:0; width:0; }
    .tm-barprev .pb-mock { position:relative; isolation:isolate; display:flex; align-items:center; gap:6px; height:50px; padding:7px 10px; box-sizing:border-box; background:var(--pb-bg,#090c12); border-bottom:1px solid var(--pb-line,#253043); border-radius:6px 6px 0 0; overflow:hidden; box-shadow:0 10px 26px rgba(0,0,0,.45); }
    .tm-barprev .pb-mock .pb-hov { display:inline-flex; align-items:center; gap:7px; flex:none; height:34px; padding:0 12px; margin:0; border:1px solid var(--pb-btn-line,#36445b) !important; background:var(--pb-btn,#161d2a); color:var(--pb-ink,#e6ebf2) !important; border-radius:var(--pb-radius,8px); box-shadow:var(--pb-shadow,none); font:600 13px/1 var(--pb-font,Inter,system-ui,sans-serif) !important; cursor:pointer; white-space:nowrap; }
    .tm-barprev .pb-mock .pb-hov:hover { background:var(--pb-hover,#1e2737); }
    .tm-barprev .pb-mock .pb-hov:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
    .tm-barprev .pb-mock .pb-hov svg { width:16px; height:16px; flex:none; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; transition:rotate .5s cubic-bezier(.2,.8,.2,1); }
    .tm-barprev .pb-mock[data-pbm="spin"] .pb-hov:is(:hover,:focus-visible) svg { rotate:360deg; }
    .tm-barprev .pb-mock .pb-mt { flex:1; min-width:0; color:var(--pb-title,#fff); font:650 15px/1.2 var(--pb-font,var(--font-display,system-ui)); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-shadow:0 1px 3px rgba(0,0,0,.55); }
    .tm-barprev .pb-mock.narrow .pb-hov:not(.pb-exit) { width:34px; padding:0; justify-content:center; font-size:0 !important; gap:0; }
    .tm-barprev .pb-mock.narrow .pb-hide { display:none; }
    .tm-chip { height:auto !important; min-height:58px; padding:8px 4px 6px !important; align-content:start; }
    .tm-chip svg { width:26px; height:26px; display:block; margin:0 auto; }
    .tm-tile.tm-chip { border-radius:9px; }
    .tm-curgrid .tm-chip { min-height:62px; }
    .tm-curart { display:block; width:30px; height:30px; margin:0 auto 2px; background:center/contain no-repeat; }
    .tm-curprev { position:absolute; z-index:3; transform:translate(-50%,-50%); height:40px; padding:0 18px; border-radius:99px; border:1px solid var(--line2) !important; background:var(--raised) !important; color:var(--text) !important; font-weight:600 !important; box-shadow:0 8px 24px rgba(0,0,0,.35); }
    .tm-curprev[hidden] { display:none !important; }
    .tm-warn { margin:-4px 0 14px; padding:8px 10px; border-radius:8px; background:rgba(251,191,36,.1); border:1px solid rgba(251,191,36,.35); color:#fde68a; font-size:12px; }
    .tm-note { margin:0 0 14px; color:var(--muted); font-size:12px; }
    .tm-pbthumb { position:relative; isolation:isolate; display:flex; align-items:center; gap:3px; width:100%; height:28px; padding:0 6px; border-radius:6px; overflow:hidden; background:var(--pb-bg,#090c12); border:1px solid var(--pb-line,#253043); box-sizing:border-box; }
    .tm-pbthumb i { display:block; height:13px; width:14px; border-radius:min(var(--pb-radius,8px),4px); background:var(--pb-btn,#161d2a); border:1px solid var(--pb-btn-line,#36445b); box-sizing:border-box; }
    .tm-pbthumb i:nth-child(2) { width:24px; height:4px; border:0; background:var(--pb-title,#fff); margin-right:auto; }
    `;
    // Scope every .tm- rule under #theme-maker so the site's own styles can't override them.
    const scoped = css.replace(/(^|[{}])(\s*)([^{}@]+)\{/g, (all, brace, ws, sel) => brace + ws + sel.split(",").map(x => /^\s*\.tm-/.test(x) ? x.replace(/^(\s*)/, "$1html body #theme-maker ") : x).join(",") + "{");
    document.head.appendChild(h("style", { id: "theme-maker-css" }, scoped));
  }

  // ---------- Editor state ----------
  let S = null;

  function open(opts) {
    if (S) return;
    injectCss();
    opts = opts || {};
    S = {
      opts, doc: E.blankDoc(), editingId: null, selected: null, tool: "select", panel: "templates",
      brush: { tool: "neon", color: "#7cf3ff", size: 12, opacity: 1, mirror: "none" },
      playing: true, t0: performance.now(), pausedAt: 0, images: new Map(), hist: [], idx: -1, dirty: false, raf: 0,
      view: { s: 1, ox: 0, oy: 0 }, mouse: { x: 0, y: 0 }, aim: { x: 0, y: 0 }, guides: [], clipboard: null, drag: null, preview: null, hover: null, stickerCat: "Games", secState: {}
    };
    buildUi();
    resetHistory();
    selectPanel("templates");
    renderSide();
    loop();
    if (opts.editId) loadSaved(opts.editId);
    let toured = false; try { toured = localStorage.getItem(TOUR_KEY) === "1"; } catch (_) {}
    if (!toured) setTimeout(() => S && !S.preview && startTour(), 400);
  }

  function close(force) {
    if (!S) return;
    if (!force && S.dirty && !confirm("Close the Theme Maker? Changes since your last save will be lost.")) return;
    endTour(); endSitePreview();
    if (window.InaboxCursorFx) window.InaboxCursorFx.preview(null);
    cancelAnimationFrame(S.raf);
    window.removeEventListener("resize", S.onResize);
    document.removeEventListener("keydown", S.onDocKey, true);
    if (S.ro) S.ro.disconnect();
    S.root.remove();
    const done = S.opts.onClose;
    S = null;
    if (done) done();
  }

  // ----- History -----
  function snapshot() { return JSON.stringify({ bg: S.doc.bg, panel: S.doc.panel, layers: S.doc.layers, bar: S.doc.bar || null, hover: S.doc.hover || null, cursor: S.doc.cursor || null, trail: S.doc.trail || null }); }
  function resetHistory() { S.hist = [snapshot()]; S.idx = 0; S.dirty = false; updateUndo(); }
  function commit() {
    const snap = snapshot();
    if (snap === S.hist[S.idx]) return;
    S.hist = S.hist.slice(0, S.idx + 1); S.hist.push(snap);
    if (S.hist.length > 120) S.hist.shift();
    S.idx = S.hist.length - 1; S.dirty = true; updateUndo();
  }
  function restore(snap) {
    const d = JSON.parse(snap);
    S.doc.bg = d.bg; S.doc.panel = d.panel; S.doc.layers = d.layers;
    if (d.bar) S.doc.bar = d.bar; else delete S.doc.bar;
    if (d.hover) S.doc.hover = d.hover; else delete S.doc.hover;
      if (d.cursor) S.doc.cursor = d.cursor; else delete S.doc.cursor; if (d.trail) S.doc.trail = d.trail; else delete S.doc.trail;
    if (S.panel === "bar") selectPanel("bar");
    if (S.selected && !S.doc.layers.some(l => l.id === S.selected)) S.selected = null;
    S.dirty = true; renderSide(); if (S.panel === "background") selectPanel("background");
  }
  function undo() { if (S.idx > 0) { S.idx--; restore(S.hist[S.idx]); updateUndo(); } }
  function redo() { if (S.idx < S.hist.length - 1) { S.idx++; restore(S.hist[S.idx]); updateUndo(); } }
  function updateUndo() { if (!S.undoBtn) return; S.undoBtn.disabled = S.idx <= 0; S.redoBtn.disabled = S.idx >= S.hist.length - 1; updateEmpty(); }

  function toast(msg, kind, extra) {
    if (!S) return;
    const t = S.toastEl; t.replaceChildren();
    if (extra && extra.image) t.append(h("img", { src: extra.image, alt: "" }));
    t.append(h("div", {}, say(msg), extra && extra.sub ? h("small", {}, extra.sub) : ""));
    (extra && extra.actions || []).forEach(a => t.append(h("button", { class: "tm-btn sm" + (a.primary ? " primary" : ""), type: "button", onclick: () => { t.classList.remove("show"); a.run(); } }, a.label)));
    t.classList.toggle("error", kind === "error"); t.classList.add("show");
    clearTimeout(S.toastTimer); S.toastTimer = setTimeout(() => S && t.classList.remove("show"), extra && extra.actions && extra.actions.length ? 9000 : kind === "error" ? 6000 : 2400);
  }
  // On touch screens "click" reads as "tap".
  const TOUCH = typeof matchMedia === "function" && matchMedia("(hover: none) and (pointer: coarse)").matches;
  const say = text => TOUCH ? String(text).replace(/\bClick\b/g, "Tap").replace(/\bclick\b/g, "tap") : text;
  function hint(html) { if (S) S.hintEl.innerHTML = say(html); }
  function now() { return S.playing ? (performance.now() - S.t0) / 1000 : S.pausedAt; }
  function selLayer() { return S.doc.layers.find(l => l.id === S.selected) || null; }
  function refreshAssets() { E.loadAssets(S.doc).then(m => { if (S) S.images = m; }); }

  // ---------- Layout ----------
  function buildUi() {
    const root = h("div", { id: "theme-maker", role: "dialog", "aria-modal": "true", "aria-label": "Theme Maker" });
    S.root = root;
    S.nameInput = h("input", { class: "tm-name", type: "text", maxlength: "40", placeholder: "Untitled theme", "aria-label": "Theme name" });
    S.nameInput.addEventListener("input", () => { S.nameInput.classList.remove("tm-need"); S.dirty = true; if (S.barTitle) S.barTitle.textContent = S.nameInput.value.trim() || "Your game"; });
    S.undoBtn = h("button", { class: "tm-ibtn", type: "button", "data-tip": "Undo (Ctrl+Z)", "aria-label": "Undo", onclick: undo }, icon("undo"));
    S.redoBtn = h("button", { class: "tm-ibtn", type: "button", "data-tip": "Redo (Ctrl+Y)", "aria-label": "Redo", onclick: redo }, icon("redo"));
    S.playBtn = h("button", { class: "tm-ibtn", type: "button", "data-tip": "Pause animation (Space)", "aria-label": "Pause animation", onclick: togglePlay }, icon("pause"));
    const fileInput = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ""; if (f) openThemeFile(f); } });
    const menu = (text, iconName, items, tip) => {
      const pop = h("div", { class: "tm-pop", hidden: true, role: "menu" });
      pop.append(...items(() => { pop.hidden = true; }));
      const btn = h("button", { class: text ? "tm-btn ghost" : "tm-ibtn", type: "button", "aria-haspopup": "true", "aria-label": tip, "data-tip": tip, onclick: () => { S.root.querySelectorAll(".tm-pop").forEach(p => { if (p !== pop) p.hidden = true; }); pop.hidden = !pop.hidden; } }, icon(iconName), text || "", text ? icon("chevron", 14) : "");
      return h("div", { class: "tm-menu" }, btn, pop);
    };
    const fileMenu = menu("File", "file", done => [
      h("button", { type: "button", onclick: () => { done(); fileInput.click(); } }, icon("upload"), h("div", {}, "Open a theme file", h("small", {}, "Load a .inabox-theme.json file"))),
      h("hr"),
      h("button", { type: "button", onclick: () => { done(); downloadTheme(); } }, icon("download"), h("div", {}, "Download theme file", h("small", {}, "Keep a copy or share it with a friend"))),
      h("button", { type: "button", onclick: () => { done(); downloadPicture(); } }, icon("images"), h("div", {}, "Download as picture", h("small", {}, "A 1920×1080 PNG of how it looks now"))),
      h("hr"),
      h("button", { type: "button", onclick: () => { done(); save(true); } }, icon("copy"), h("div", {}, "Save as a copy", h("small", {}, "Keep the original and save this as a new theme")))
    ], "Open, download or copy");
    const helpMenu = menu("", "help", done => [
      h("button", { type: "button", onclick: () => { done(); startTour(); } }, icon("sparkle"), h("div", {}, "Take the quick tour", h("small", {}, "A one-minute walk through the Theme Maker"))),
      h("hr"),
      h("div", { class: "tm-keys" },
        h("kbd", {}, "V"), "Select tool", h("kbd", {}, "B"), "Draw tool", h("kbd", {}, "E"), "Eraser",
        h("kbd", {}, "Del"), "Delete selected", h("kbd", {}, "Ctrl+D"), "Duplicate", h("kbd", {}, "Ctrl+C / V"), "Copy / paste", h("kbd", {}, "Alt + drag"), "Move without snapping", h("kbd", {}, "Ctrl+Z / Y"), "Undo / redo",
        h("kbd", {}, "Arrows"), "Nudge (Shift = more)", h("kbd", {}, "Shift"), "Snap spin to 15°", h("kbd", {}, "Space"), "Pause / play", h("kbd", {}, "Ctrl+S"), "Save", h("kbd", {}, "Esc"), "Deselect / close")
    ], "Help and shortcuts");
    root.addEventListener("pointerdown", e => { if (!e.target.closest(".tm-menu")) root.querySelectorAll(".tm-pop").forEach(p => { p.hidden = true; }); });
    S.saveBtn = h("button", { class: "tm-btn primary", type: "button", "data-tip": "Save to your themes (Ctrl+S)", onclick: () => save(false) }, icon("check"), "Save");
    S.tryBtn = h("button", { class: "tm-btn ghost", type: "button", "data-tip": "See it behind the real site", onclick: startSitePreview }, icon("eye"), "Preview");
    const top = h("div", { class: "tm-top" },
      h("button", { class: "tm-ibtn", type: "button", "data-tip": "Close (Esc)", "aria-label": "Close the Theme Maker", onclick: () => close(false) }, icon("back")),
      h("div", { class: "tm-brand" }, h("span", { class: "tm-logo", "aria-hidden": "true" }), "Theme Maker"),
      h("span", { class: "tm-sep" }), S.nameInput, h("div", { class: "tm-grow" }),
      S.undoBtn, S.redoBtn, S.playBtn, h("span", { class: "tm-sep" }),
      helpMenu, fileMenu, fileInput, S.tryBtn, S.saveBtn);
    const rail = h("div", { class: "tm-rail", role: "toolbar", "aria-label": "Tools", "aria-orientation": "vertical" });
    S.railButtons = {};
    const groups = [
      [["templates", "Starters", "starters"]],
      [["select", "Select", "select"], ["draw", "Draw", "draw"]],
      [["shapes", "Shapes", "shapes"], ["scenery", "Scenery", "scenery"], ["effects", "Effects", "effects"], ["text", "Text", "text"], ["stickers", "Stickers", "stickers"], ["images", "Pictures", "images"]],
      [["background", "Colors", "background"], ["bar", "Game bar", "bar"], ["cursor", "Cursor", "cursor"], ["mine", "Saved", "mine"]]
    ];
    const tips = { templates: "Start from a ready-made theme", select: "Select and move (V)", draw: "Draw freehand (B)", shapes: "Add shapes", scenery: "Add mountains, cities, suns and more", effects: "Add moving effects", text: "Add words", stickers: "Add emoji stickers", images: "Upload your own pictures", background: "Background colors", bar: "Design the bar above a game and its button effects", cursor: "Make a cursor and a mouse trail", mine: "Your saved themes" };
    groups.forEach((g, gi) => {
      if (gi) rail.appendChild(h("div", { class: "tm-rail-sep" }));
      g.forEach(([id, text, ic]) => { const b = h("button", { type: "button", title: tips[id], onclick: () => selectPanel(id) }, icon(ic), text); S.railButtons[id] = b; rail.appendChild(b); });
    });
    S.panelEl = h("div", { class: "tm-panel" });
    S.canvas = h("canvas", { class: "tm-stage", width: "960", height: "540", "aria-label": "Your theme. Click to select things, or draw on it with the Draw tool." });
    S.hintEl = h("div", { class: "tm-hint" });
    S.floatEl = h("div", { class: "tm-float", hidden: true, role: "toolbar", "aria-label": "Selected item" });
    S.emptyEl = h("div", { class: "tm-empty", hidden: true }, h("div", { class: "tm-empty-card" },
      h("div", { class: "tm-logo", style: "width:44px;height:44px;border-radius:12px;margin:0 auto" }),
      h("h3", {}, "Start your theme"),
      h("p", {}, "Pick a starter to change, or build your own with scenery, effects, drawings and pictures."),
      h("div", { class: "tm-row" },
        h("button", { class: "tm-btn primary", type: "button", onclick: () => selectPanel("templates") }, icon("starters"), "Browse starters"),
        h("button", { class: "tm-btn", type: "button", onclick: () => surprise() }, icon("dice"), "Surprise me"))));
    const wrap = h("div", { class: "tm-stage-wrap" }, h("div", { class: "tm-stage-label" }, "Preview of your whole screen"), S.canvas, S.floatEl, S.emptyEl, S.hintEl, h("div", { class: "tm-drop" }, "Drop a picture or theme file"));
    S.wrap = wrap;
    if (window.InaboxBarFx) {
      const ico = d => { const sv = document.createElementNS("http://www.w3.org/2000/svg", "svg"); sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("aria-hidden", "true"); sv.innerHTML = d; return sv; };
      const mb = (text, d, cls) => h("button", { type: "button", class: "pb-hov" + (cls ? " " + cls : ""), title: text }, ico(d), text);
      S.barTitle = h("span", { class: "pb-mt" }, "Your game");
      S.barMock = h("div", { class: "pb-mock" }, mb("Exit", '<path d="M15 6l-6 6 6 6"/>', "pb-exit"), S.barTitle,
        mb("Refresh", '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'), mb("Fullscreen", '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
        mb("Copy link", '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', "pb-hide"));
      S.barPrev = h("div", { class: "tm-barprev", hidden: true, role: "group", "aria-label": "Game bar preview" }, S.barMock);
      wrap.appendChild(S.barPrev);
      window.InaboxBarFx.bind(S.barMock, () => (S && S.doc.hover && S.doc.hover.on ? S.doc.hover : null), ".pb-hov");
    }
    S.curPrev = h("button", { type: "button", class: "tm-curprev", hidden: true, tabindex: "-1" }, "Point at me");
    wrap.appendChild(S.curPrev);
    S.propsEl = h("div", { class: "tm-props" });
    S.layersEl = h("div", { class: "tm-layers" });
    const insp = h("div", { class: "tm-inspector" }, S.propsEl, S.layersEl);
    S.toastEl = h("div", { class: "tm-toast", role: "status", "aria-live": "polite" });
    root.append(top, h("div", { class: "tm-body" }, rail, S.panelEl, wrap, insp), S.toastEl);
    document.body.appendChild(root);
    S.ctx = S.canvas.getContext("2d");
    S.onResize = () => sizeStage();
    window.addEventListener("resize", S.onResize);
    if (window.ResizeObserver) { S.ro = new ResizeObserver(() => S && sizeStage()); S.ro.observe(wrap); }
    sizeStage();
    bindStage();
    buildFloat();
    S.onDocKey = e => { if (S && !S.preview && !S.tour) onKey(e); };
    document.addEventListener("keydown", S.onDocKey, true);
    wrap.addEventListener("dragover", e => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) { e.preventDefault(); wrap.classList.add("dragging"); } });
    wrap.addEventListener("dragleave", e => { if (!wrap.contains(e.relatedTarget)) wrap.classList.remove("dragging"); });
    wrap.addEventListener("drop", e => {
      wrap.classList.remove("dragging");
      const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return;
      e.preventDefault();
      if (/\.json$/i.test(f.name)) openThemeFile(f); else addPicture(f, false);
    });
  }

  function sizeStage() {
    if (!S) return;
    const r = S.wrap.getBoundingClientRect(), narrow = window.innerWidth <= 980;
    const padX = narrow ? 20 : 48, padY = narrow ? 60 : 84;
    let w = Math.max(200, r.width - padX), hh = w * 9 / 16;
    if (!narrow && hh > r.height - padY) { hh = Math.max(120, r.height - padY); w = hh * 16 / 9; }
    const cssW = Math.round(w) + "px", cssH = Math.round(hh) + "px";
    // A lower canvas resolution keeps the editor smooth; it still looks sharp.
    const dpr = Math.min(1.5, window.devicePixelRatio || 1), pw = Math.round(w * dpr), ph = Math.round(hh * dpr);
    if (S.canvas.style.width !== cssW || S.canvas.style.height !== cssH) { S.canvas.style.width = cssW; S.canvas.style.height = cssH; }
    if (S.canvas.width !== pw || S.canvas.height !== ph) { S.canvas.width = pw; S.canvas.height = ph; }
    placeBarPrev(); updateCurPrev();
  }

  // ---------- Stage drawing ----------
  function loop() {
    if (!S) return;
    S.raf = requestAnimationFrame(loop);
    if (S.preview) return;
    const c = S.canvas;
    // Mouse depth preview: only while nothing is selected, so handles stay lined up with items.
    const aim = S.selected || S.drag || S.stroke ? { x: 0, y: 0 } : S.aim;
    S.mouse.x += (aim.x - S.mouse.x) * 0.12; S.mouse.y += (aim.y - S.mouse.y) * 0.12;
    S.view = E.renderFrame(S.ctx, S.doc, now(), { width: c.width, height: c.height, fit: "contain", images: S.images, mouse: S.mouse });
    drawGuides(S.ctx);
    drawSelection(S.ctx);
    if (S.hover) { const hv = S.hover; S.hover = null; hoverCursor(hv[0], hv[1], hv[2]); }
    placeFloat();
  }
  function toPx(m, x, y) { const p = m.transformPoint(new DOMPoint(x, y)); return [p.x * S.view.s + S.view.ox, p.y * S.view.s + S.view.oy]; }
  function selectionGeom(L) {
    const m = E.layerMatrix(L), b = E.layerBox(L, S.ctx);
    const corners = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]].map(([x, y]) => toPx(m, x, y));
    const topMid = toPx(m, b.x + b.w / 2, b.y), center = toPx(m, b.x + b.w / 2, b.y + b.h / 2);
    const dx = topMid[0] - center[0], dy = topMid[1] - center[1], len = Math.hypot(dx, dy) || 1;
    const dpr = S.canvas.width / (S.canvas.clientWidth || 1);
    const rot = [topMid[0] + dx / len * 26 * dpr, topMid[1] + dy / len * 26 * dpr];
    return { corners, topMid, rot, center, dpr };
  }
  // The item's outline on the stage, ignoring motion: used for snapping and aligning.
  function stageBounds(L) {
    const m = E.layerMatrix(L), b = E.layerBox(L, S.ctx);
    const pts = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]].map(([x, y]) => m.transformPoint(new DOMPoint(x, y)));
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    return { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
  }
  function drawGuides(ctx) {
    if (!S.drag || !S.guides.length) return;
    const v = S.view, d = S.canvas.width / (S.canvas.clientWidth || 1);
    ctx.save(); ctx.strokeStyle = "#ff4fd8"; ctx.lineWidth = 1 * d; ctx.setLineDash([6 * d, 5 * d]);
    S.guides.forEach(g => { ctx.beginPath(); if (g.x != null) { const x = g.x * v.s + v.ox; ctx.moveTo(x, v.oy); ctx.lineTo(x, v.oy + SH * v.s); } else { const y = g.y * v.s + v.oy; ctx.moveTo(v.ox, y); ctx.lineTo(v.ox + SW * v.s, y); } ctx.stroke(); });
    ctx.restore();
  }
  // Snaps a moved item to the middle and the edges of the screen (hold Alt to move freely).
  function snapMove(L, free) {
    S.guides = [];
    if (free) return;
    const th = 10 / Math.max(0.2, S.view.s) * (S.canvas.width / (S.canvas.clientWidth || 1)) * 0.6;
    const bx = stageBounds(L), cx = (bx.l + bx.r) / 2, cy = (bx.t + bx.b) / 2;
    const tryX = [[cx, SW / 2], [bx.l, 0], [bx.r, SW]].find(([v, to]) => Math.abs(v - to) < th);
    if (tryX) { L.x = Math.round(L.x + tryX[1] - tryX[0]); S.guides.push({ x: tryX[1] }); }
    const tryY = [[cy, SH / 2], [bx.t, 0], [bx.b, SH]].find(([v, to]) => Math.abs(v - to) < th);
    if (tryY) { L.y = Math.round(L.y + tryY[1] - tryY[0]); S.guides.push({ y: tryY[1] }); }
  }
  function alignLayer(L, how) {
    const bx = stageBounds(L);
    if (how === "left") L.x += -bx.l; else if (how === "right") L.x += SW - bx.r; else if (how === "hcenter") L.x += SW / 2 - (bx.l + bx.r) / 2;
    else if (how === "top") L.y += -bx.t; else if (how === "bottom") L.y += SH - bx.b; else if (how === "vcenter") L.y += SH / 2 - (bx.t + bx.b) / 2;
    L.x = Math.round(L.x); L.y = Math.round(L.y); commit();
  }
  function drawSelection(ctx) {
    const L = selLayer();
    if (!L || L.type === "effect" || L.hidden) return;
    const g = selectionGeom(L), d = g.dpr;
    ctx.save();
    ctx.lineWidth = 1.5 * d; ctx.strokeStyle = "#2dd4bf";
    ctx.beginPath(); g.corners.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.stroke();
    if (!L.locked) {
      ctx.beginPath(); ctx.moveTo(g.topMid[0], g.topMid[1]); ctx.lineTo(g.rot[0], g.rot[1]); ctx.stroke();
      g.corners.forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], 5 * d, 0, Math.PI * 2); ctx.fillStyle = "#ffffff"; ctx.fill(); ctx.stroke(); });
      ctx.beginPath(); ctx.arc(g.rot[0], g.rot[1], 5.5 * d, 0, Math.PI * 2); ctx.fillStyle = "#2dd4bf"; ctx.fill(); ctx.strokeStyle = "#ffffff"; ctx.stroke();
    }
    ctx.restore();
  }

  // ----- Floating toolbar over the selection -----
  function buildFloat() {
    const f = S.floatEl;
    const b = (ic, tip, run, cls) => h("button", { class: "tm-ibtn" + (cls ? " " + cls : ""), type: "button", "data-tip": tip, "aria-label": tip, onclick: () => { const L = selLayer(); if (L) run(L); } }, icon(ic));
    S.floatLock = b("lock", "Lock in place", L => { L.locked = !L.locked; commit(); renderSide(); });
    f.append(b("copy", "Duplicate (Ctrl+D)", duplicate), b("up", "Bring forward", L => moveLayer(L, 1)), b("down", "Send backward", L => moveLayer(L, -1)), b("center", "Center on screen", L => { L.x = SW / 2; L.y = SH / 2; commit(); }), S.floatLock, b("trash", "Delete (Del)", removeLayer, "danger"));
  }
  function placeFloat() {
    const L = selLayer(), f = S.floatEl;
    const show = L && L.type !== "effect" && !L.hidden && !S.drag && !S.stroke && S.tool !== "draw";
    if (!show) { if (!f.hidden) f.hidden = true; return; }
    const g = selectionGeom(L), d = g.dpr;
    const top = Math.min(...g.corners.map(p => p[1]), g.rot[1]), cx = g.corners.reduce((s, p) => s + p[0], 0) / 4;
    const x = clamp(S.canvas.offsetLeft + cx / d, 120, S.wrap.clientWidth - 120), y = Math.max(52, S.canvas.offsetTop + top / d - 12);
    const pos = Math.round(x) + "," + Math.round(y);
    if (f.dataset.pos !== pos) { f.dataset.pos = pos; f.style.left = Math.round(x) + "px"; f.style.top = Math.round(y) + "px"; }
    const lockTip = L.locked ? "Unlock" : "Lock in place";
    if (S.floatLock.dataset.tip !== lockTip) { S.floatLock.dataset.tip = lockTip; S.floatLock.setAttribute("aria-label", lockTip); S.floatLock.replaceChildren(icon(L.locked ? "unlock" : "lock")); }
    if (f.hidden) f.hidden = false;
  }
  function updateEmpty() { if (S && S.emptyEl) S.emptyEl.hidden = S.doc.layers.length > 0 || S.panel === "templates" || S.panel === "background" || S.tool === "draw"; }

  // ----- Pointer input -----
  function eventPx(e) { const r = S.canvas.getBoundingClientRect(), d = S.canvas.width / r.width; return [(e.clientX - r.left) * d, (e.clientY - r.top) * d]; }
  function pxToStage(px) { return [(px[0] - S.view.ox) / S.view.s, (px[1] - S.view.oy) / S.view.s]; }
  function hitTest(sx, sy) {
    for (let i = S.doc.layers.length - 1; i >= 0; i--) {
      const L = S.doc.layers[i];
      if (L.hidden || L.type === "effect") continue;
      const p = E.layerMatrix(L).inverse().transformPoint(new DOMPoint(sx, sy)), b = E.layerBox(L, S.ctx), pad = 8 / Math.abs(L.scale);
      if (p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad) return L;
    }
    return null;
  }
  function onHandle(L, px) {
    if (!L || L.locked || L.type === "effect" || L.hidden) return null;
    const g = selectionGeom(L), near = (p, r) => Math.hypot(px[0] - p[0], px[1] - p[1]) < r * g.dpr;
    if (near(g.rot, 12)) return { kind: "rotate", g };
    if (g.corners.some(p => near(p, 12))) return { kind: "scale", g };
    return null;
  }
  function bindStage() {
    const c = S.canvas;
    c.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      c.setPointerCapture(e.pointerId);
      const px = eventPx(e), [sx, sy] = pxToStage(px);
      if (S.tool === "draw") { startStroke(sx, sy); return; }
      const L = selLayer(), hnd = onHandle(L, px);
      if (hnd && hnd.kind === "rotate") { S.drag = { mode: "rotate", L, c0: hnd.g.center, r0: L.rotation, a0: Math.atan2(px[1] - hnd.g.center[1], px[0] - hnd.g.center[0]) }; return; }
      if (hnd && hnd.kind === "scale") { S.drag = { mode: "scale", L, c0: hnd.g.center, s0: L.scale, d0: Math.hypot(px[0] - hnd.g.center[0], px[1] - hnd.g.center[1]) || 1 }; return; }
      const hit = hitTest(sx, sy);
      if (hit) { if (hit.id !== S.selected) select(hit.id); if (!hit.locked) S.drag = { mode: "move", L: hit, x0: sx, y0: sy, lx: hit.x, ly: hit.y }; }
      else if (S.selected) select(null);
    });
    c.addEventListener("pointermove", e => {
      const px = eventPx(e), [sx, sy] = pxToStage(px);
      const r = S.canvas.getBoundingClientRect();
      S.aim = { x: clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1), y: clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1) };
      if (S.stroke) { addStrokePoint(sx, sy); return; }
      const d = S.drag;
      if (!d) { S.hover = [px, sx, sy]; return; } // checked once per frame, not on every mouse event
      if (d.mode === "move") { d.L.x = Math.round(d.lx + sx - d.x0); d.L.y = Math.round(d.ly + sy - d.y0); snapMove(d.L, e.altKey); }
      else if (d.mode === "scale") { const dist = Math.hypot(px[0] - d.c0[0], px[1] - d.c0[1]); d.L.scale = clamp(+(d.s0 * dist / d.d0).toFixed(3), 0.05, 30); }
      else if (d.mode === "rotate") { const a = Math.atan2(px[1] - d.c0[1], px[0] - d.c0[0]); let r = d.r0 + (a - d.a0) * 180 / Math.PI; if (e.shiftKey) r = Math.round(r / 15) * 15; d.L.rotation = Math.round(r); }
      d.moved = true;
    });
    const end = () => {
      if (S.stroke) { endStroke(); return; }
      if (S.drag) { const moved = S.drag.moved; S.drag = null; S.guides = []; if (moved) { commit(); renderProps(); } }
    };
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.addEventListener("pointerleave", () => { S.hover = null; S.aim = { x: 0, y: 0 }; });
    c.addEventListener("dblclick", e => {
      const [sx, sy] = pxToStage(eventPx(e)), hit = hitTest(sx, sy);
      if (hit && hit.type === "text") { select(hit.id); const ta = S.propsEl.querySelector("textarea"); if (ta) { ta.focus(); ta.select(); } }
    });
  }
  function hoverCursor(px, sx, sy) {
    if (S.tool === "draw") return;
    const hnd = onHandle(selLayer(), px);
    let cur = hnd ? (hnd.kind === "rotate" ? "grab" : "nwse-resize") : "default";
    if (!hnd) { const hit = hitTest(sx, sy); if (hit) cur = hit.locked ? "pointer" : "move"; }
    if (S.canvas.style.cursor !== cur) S.canvas.style.cursor = cur;
  }

  // ----- Freehand drawing -----
  function drawTarget() {
    let L = selLayer();
    if (L && L.type === "drawing" && !L.hidden && !L.locked) return L;
    if (S.brush.tool === "eraser") { toast("The eraser rubs out drawings. Select a drawing in Layers first.", "error"); return null; }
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
    const inv = E.layerMatrix(L).inverse(), b = S.brush;
    const strokes = mirrorPoints(sx, sy).map(() => ({ tool: b.tool, color: b.color, size: b.size / Math.abs(L.scale), opacity: b.opacity, pts: [] }));
    strokes.forEach(s => L.strokes.push(s));
    L.strokes = L.strokes.slice();
    S.stroke = { L, inv, strokes, last: null };
    addStrokePoint(sx, sy, true);
    if (b.tool === "spray" || b.tool === "glitter") S.stroke.timer = setInterval(() => S && S.stroke && S.stroke.last && addStrokePoint(S.stroke.last[0], S.stroke.last[1], true), 40);
  }
  function addStrokePoint(sx, sy, force) {
    const st = S.stroke; if (!st) return;
    const b = S.brush;
    if (!force && st.last && Math.hypot(sx - st.last[0], sy - st.last[1]) < 2) return;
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
    const inside = e.target && e.target.closest && e.target.closest("#theme-maker");
    if (!inside && e.target !== document.body && e.target !== document.documentElement) return;
    e.stopPropagation();
    const typing = e.target.matches && e.target.matches("input[type=text], input[type=number], textarea, select, input:not([type])");
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === "Escape") {
      e.preventDefault();
      const pop = [...S.root.querySelectorAll(".tm-pop")].find(p => !p.hidden);
      if (pop) pop.hidden = true; else if (typing) e.target.blur(); else if (S.selected) select(null); else close(false);
      return;
    }
    if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); save(false); return; }
    if (typing) return;
    const L = selLayer();
    if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
    else if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); if (L) duplicate(L); }
    else if (mod && (e.key.toLowerCase() === "c" || e.key.toLowerCase() === "x") && L) {
      e.preventDefault();
      S.clipboard = { layer: clone(L), asset: L.type === "image" ? { id: L.asset, url: S.doc.assets[L.asset] } : null };
      if (e.key.toLowerCase() === "x") removeLayer(L); else toast("Copied " + (L.name || TYPE_NAMES[L.type]) + ". Press Ctrl+V to paste.");
    }
    else if (mod && e.key.toLowerCase() === "v" && S.clipboard) { e.preventDefault(); pasteLayer(); }
    else if ((e.key === "Delete" || e.key === "Backspace") && L) { e.preventDefault(); removeLayer(L); }
    else if (L && e.key.startsWith("Arrow") && !L.locked) {
      e.preventDefault(); const step = e.shiftKey ? 20 : 2;
      if (e.key === "ArrowLeft") L.x -= step; if (e.key === "ArrowRight") L.x += step; if (e.key === "ArrowUp") L.y -= step; if (e.key === "ArrowDown") L.y += step;
      clearTimeout(S.nudgeTimer); S.nudgeTimer = setTimeout(() => { if (S) { commit(); renderProps(); } }, 300);
    }
    else if (!mod && e.key.toLowerCase() === "v") selectPanel("select");
    else if (!mod && e.key.toLowerCase() === "b") { if (S.brush.tool === "eraser") S.brush.tool = "neon"; selectPanel("draw"); }
    else if (!mod && e.key.toLowerCase() === "e") { S.brush.tool = "eraser"; selectPanel("draw"); }
    else if (e.key === " " && !(e.target.matches && e.target.matches("button"))) { e.preventDefault(); togglePlay(); }
  }

  // ----- Layer actions -----
  function addLayer(L, atBottom) {
    if (atBottom) S.doc.layers.unshift(L); else S.doc.layers.push(L);
    S.selected = L.id;
    commit(); renderSide();
    toast("Added " + (L.name || TYPE_NAMES[L.type]) + (L.type === "effect" ? ". Change it on the right." : ". Drag it to move it."));
  }
  function pasteLayer() {
    const c = clone(S.clipboard.layer); c.id = E.newId();
    if (S.clipboard.asset && S.clipboard.asset.url && !S.doc.assets[c.asset]) S.doc.assets[c.asset] = S.clipboard.asset.url;
    if (S.doc.layers.some(l => l.x === c.x && l.y === c.y)) { c.x += 30; c.y += 30; }
    S.clipboard.layer = clone(c);
    S.doc.layers.push(c); S.selected = c.id; commit(); renderSide();
  }
  function select(id) { S.selected = id; renderProps(); renderLayers(); }
  function removeLayer(L) { S.doc.layers = S.doc.layers.filter(l => l !== L); S.selected = null; commit(); renderSide(); }
  function duplicate(L) { const c = clone(L); c.id = E.newId(); c.x += 30; c.y += 30; c.name = ((L.name || TYPE_NAMES[L.type]) + " copy").slice(0, 40); S.doc.layers.splice(S.doc.layers.indexOf(L) + 1, 0, c); S.selected = c.id; commit(); renderSide(); }
  function moveLayer(L, where) {
    const a = S.doc.layers, i = a.indexOf(L); a.splice(i, 1);
    const j = clamp(i + where, 0, a.length);
    a.splice(j, 0, L); commit(); renderLayers();
  }
  function togglePlay() {
    if (S.playing) { S.pausedAt = now(); S.playing = false; S.playBtn.replaceChildren(icon("play")); S.playBtn.dataset.tip = "Play animation (Space)"; S.playBtn.setAttribute("aria-label", "Play animation"); }
    else { S.t0 = performance.now() - S.pausedAt * 1000; S.playing = true; S.playBtn.replaceChildren(icon("pause")); S.playBtn.dataset.tip = "Pause animation (Space)"; S.playBtn.setAttribute("aria-label", "Pause animation"); }
  }

  // ---------- Left panels ----------
  function updateRail() { Object.entries(S.railButtons).forEach(([id, b]) => { b.classList.toggle("on", id === S.panel); b.setAttribute("aria-pressed", String(id === S.panel)); }); S.canvas.classList.toggle("draw", S.tool === "draw"); updateEmpty(); }
  const PANELS = {
    templates: ["Starter themes", "Pick one to start from. You can change everything after."],
    select: ["Select and move", "Click anything on the canvas to change it."],
    draw: ["Draw", "Draw right on your theme. Each drawing is its own layer."],
    shapes: ["Shapes", "Click a shape to add it to the middle of your theme."],
    scenery: ["Scenery", "Mountains, cities, suns and more. Put a light one behind a dark one for depth."],
    effects: ["Effects", "Things that move across the whole screen. Point at one to see it move."],
    text: ["Text", "Type your words, then pick a style."],
    stickers: ["Stickers", "Click an emoji to add it."],
    images: ["Pictures", "Use your own pictures in your theme."],
    background: ["Background colors", "The colors behind everything else."],
    cursor: ["Cursor", "Your own mouse pointer, and a trail that follows it. Move the mouse over the preview to try them."],
    bar: ["Game bar", "The bar above a game, and what its buttons do when you point at them. Try it on the bar over the preview."],
    mine: ["Saved themes", "Themes you saved on this device."]
  };
  function selectPanel(id) {
    S.panel = id; S.tool = id === "draw" ? "draw" : "select";
    if (S.tool === "draw") S.canvas.style.cursor = "";
    updateRail();
    const [title, sub] = PANELS[id] || PANELS.select;
    const body = h("div", { class: "tm-panel-body" });
    S.panelEl.replaceChildren(h("div", { class: "tm-panel-head" }, h("h2", {}, title), h("p", {}, say(sub))), body);
    ({ select: panelSelect, draw: panelDraw, shapes: b => panelShapes(b, E.SHAPES), scenery: b => panelShapes(b, E.SCENERY, SCENERY_GROUPS), stickers: panelStickers, effects: panelEffects, text: panelText, images: panelImages, background: panelBackground, bar: panelBar, cursor: panelCursor, templates: panelTemplates, mine: panelMine }[id] || panelSelect)(body);
    updateBarPrev(); updateCurPrev();
    hint(id === "draw" ? (S.brush.tool === "eraser" ? "<b>Eraser</b> rubs out the selected drawing" : "<b>Draw</b>: click and drag on the canvas") : "<b>Click</b> to select, <b>drag</b> to move, <b>corners</b> resize, the <b>top dot</b> spins");
  }
  function field(text, control, out) { return h("label", { class: "tm-field" }, h("span", { class: "tm-field-head" }, text, out || ""), control); }
  function range(text, min, max, step, get, set, fmt) {
    const out = h("output", {}, fmt ? fmt(get()) : get());
    const r = h("input", { type: "range", min, max, step, value: get() });
    const fill = () => r.style.setProperty("--p", ((r.value - min) / (max - min) * 100) + "%");
    fill();
    r.addEventListener("input", () => { set(+r.value); out.textContent = fmt ? fmt(+r.value) : r.value; fill(); S.dirty = true; });
    r.addEventListener("change", commit);
    return field(text, r, out);
  }
  function colorPick(text, get, set, swatches) {
    const c = h("input", { type: "color", value: get(), "aria-label": text });
    c.addEventListener("input", () => { set(c.value); S.dirty = true; });
    c.addEventListener("change", commit);
    const row = h("div", { class: "tm-color" }, c);
    if (swatches !== 0) SWATCHES.slice(0, swatches || 9).forEach(s => row.appendChild(h("button", { type: "button", class: "tm-sw", style: "background:" + s, "aria-label": "Use " + s, onclick: () => { c.value = s; set(s); commit(); } })));
    return h("div", { class: "tm-field" }, h("span", { class: "tm-field-head" }, text), row);
  }
  function selectBox(text, options, get, set) {
    const s = h("select", {}, options.map(([v, l]) => h("option", { value: v }, l)));
    s.value = get();
    s.addEventListener("change", () => { set(s.value); commit(); });
    return field(text, s);
  }
  function seg(text, options, get, set) {
    const wrap = h("div", { class: "tm-seg", role: "radiogroup", "aria-label": text });
    options.forEach(([v, l]) => {
      const b = h("button", { type: "button", role: "radio", "aria-checked": String(get() === v), class: get() === v ? "on" : "" }, l);
      b.addEventListener("click", () => { [...wrap.children].forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", String(x === b)); }); set(v); });
      wrap.appendChild(b);
    });
    return h("div", { class: "tm-field" }, h("span", { class: "tm-field-head" }, text), wrap);
  }
  function check(text, get, set) {
    const c = h("input", { type: "checkbox" }); c.checked = !!get();
    c.addEventListener("change", () => { set(c.checked); commit(); });
    return h("label", { class: "tm-check" }, c, text);
  }
  const label = t => h("div", { class: "tm-label" }, t);

  function panelSelect(p) {
    p.append(
      h("div", { class: "tm-note" }, h("b", {}, "Move"), " – drag an item.", h("br"), h("b", {}, "Resize"), " – drag a corner dot.", h("br"), h("b", {}, "Spin"), " – drag the dot above it.", h("br"), h("b", {}, "Edit"), " – its settings show on the right."),
      h("div", { class: "tm-note" }, "Effects like snow cover the whole screen, so pick them in ", h("b", {}, "Layers"), " (bottom right). Drag layers there to put things in front or behind."),
      label("Add something"),
      h("div", { class: "tm-grid two" }, ...[["shapes", "Shapes"], ["scenery", "Scenery"], ["effects", "Effects"], ["text", "Text"], ["stickers", "Stickers"], ["images", "Pictures"]].map(([id, l]) => h("button", { class: "tm-tile quick", type: "button", onclick: () => selectPanel(id) }, icon(id), l))));
  }
  function panelDraw(p) {
    const b = S.brush;
    p.append(label("Brush"));
    const grid = h("div", { class: "tm-grid" });
    E.BRUSHES.forEach(([id, name]) => {
      const cv = h("canvas", { width: "120", height: "56" });
      const x = cv.getContext("2d"); x.fillStyle = "#0d121b"; x.fillRect(0, 0, 120, 56);
      let pts = []; for (let i = 0; i <= 30; i++) pts.push(14 + i * 3.1, 28 + Math.sin(i / 30 * Math.PI * 2) * 12);
      if (id === "spray" || id === "glitter") { const r = E.rng(9); pts = []; for (let i = 0; i < 140; i++) { const k = r() * 30; pts.push(14 + k * 3.1 + (r() - 0.5) * 12, 28 + Math.sin(k / 30 * Math.PI * 2) * 12 + (r() - 0.5) * 12); } }
      if (id === "eraser") { x.fillStyle = "#2a3344"; x.fillRect(0, 0, 120, 56); }
      E.renderStroke(x, { tool: id, color: id === "eraser" ? "#000" : (b.tool === "eraser" ? "#7cf3ff" : b.color), size: id === "spray" ? 10 : 7, opacity: 1, pts });
      grid.appendChild(h("button", { type: "button", class: "tm-tile" + (b.tool === id ? " on" : ""), "aria-pressed": String(b.tool === id), onclick: () => { b.tool = id; selectPanel("draw"); } }, cv, name));
    });
    p.append(grid, label("Settings"));
    if (b.tool !== "eraser") p.append(colorPick("Color", () => b.color, v => { b.color = v; }, 12));
    p.append(range("Size", 1, 120, 1, () => b.size, v => { b.size = v; }, v => v + " px"));
    if (b.tool !== "eraser") p.append(range("Opacity", 0.05, 1, 0.05, () => b.opacity, v => { b.opacity = v; }, v => Math.round(v * 100) + "%"));
    p.append(seg("Mirror", [["none", "Off"], ["x", "Left-right"], ["y", "Up-down"], ["4", "Both"]], () => b.mirror, v => { b.mirror = v; }));
    p.append(h("div", { class: "tm-two" },
      h("button", { class: "tm-btn sm", type: "button", onclick: () => { const L = E.makeDrawing(); L.name = "Drawing " + (S.doc.layers.filter(l => l.type === "drawing").length + 1); addLayer(L); } }, icon("plus"), "New drawing"),
      h("button", { class: "tm-btn sm danger", type: "button", onclick: () => { const L = selLayer(); if (L && L.type === "drawing" && L.strokes.length) { if (confirm("Clear this whole drawing?")) { L.strokes = []; commit(); } } else toast("Select a drawing to clear it.", "error"); } }, icon("trash"), "Clear drawing")));
    p.append(h("div", { class: "tm-note" }, "Tip: after drawing, give it ", h("b", {}, "Motion"), " like Float or Spin on the right."));
  }
  function previewTile(layer, name, onClick, animate) {
    const W = 150, H = 86;
    const cv = h("canvas", { width: String(W), height: String(H) });
    const d = E.blankDoc(); d.bg = { type: "solid", colors: ["#0d121b", "#0d121b", "#0d121b"], angle: 0, animate: "none", speed: 1 };
    const L = clone(layer);
    if (L.type === "effect") { L.size = Math.min(5, L.size * 3.2); L.density = Math.max(0.3, L.density * 0.55); L.opacity = 1; }
    else { const b = E.layerBox(L, cv.getContext("2d")); L.anim = { type: "none", speed: 1, amount: 1 }; L.scale = Math.min(1300 / b.w, 720 / b.h, 6); L.x = SW / 2 - (b.x + b.w / 2) * L.scale; L.y = SH / 2 - (b.y + b.h / 2) * L.scale; L.rotation = 0; L.opacity = Math.max(0.85, L.opacity); }
    d.layers = [L];
    const ctx = cv.getContext("2d"); let raf = 0, t0 = 0;
    const draw = t => E.renderFrame(ctx, d, t, { width: W, height: H, fit: "contain", images: S.images });
    draw(1.6);
    const tile = h("button", { type: "button", class: "tm-tile", onclick: onClick }, cv, name);
    if (animate) {
      tile.addEventListener("mouseenter", () => { cancelAnimationFrame(raf); t0 = performance.now(); const step = n => { draw(1.6 + (n - t0) / 1000); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); });
      tile.addEventListener("mouseleave", () => { cancelAnimationFrame(raf); draw(1.6); });
    }
    return tile;
  }
  const SCENERY_GROUPS = [["Single pieces you can place anywhere", ["mountain", "hill", "tree", "castle", "island"]], ["Rows across the screen", ["mountains", "hills", "pines", "city", "waves"]], ["In the sky", ["sun", "fullmoon", "planet", "orb", "retrosun", "glow", "rainbow"]]];
  function panelShapes(p, list, groups) {
    const tile = ([id, name]) => previewTile(E.makeShape(id), name, () => addLayer(E.makeShape(id, { name: name.replace(/^One (\w)/, (m, c) => c.toUpperCase()) })), ["waves", "city", "sun", "island", "retrosun"].includes(id));
    if (!groups) { const grid = h("div", { class: "tm-grid" }); list.forEach(it => grid.appendChild(tile(it))); p.append(grid); return; }
    const used = new Set();
    groups.forEach(([title, ids]) => {
      const grid = h("div", { class: "tm-grid", style: "margin-bottom:14px" });
      ids.forEach(id => { const it = list.find(x => x[0] === id); if (it) { used.add(id); grid.appendChild(tile(it)); } });
      p.append(label(title), grid);
    });
    const rest = list.filter(x => !used.has(x[0]));
    if (rest.length) { const grid = h("div", { class: "tm-grid" }); rest.forEach(it => grid.appendChild(tile(it))); p.append(label("More"), grid); }
  }
  function panelStickers(p) {
    const custom = h("input", { type: "text", maxlength: "8", placeholder: "Type or paste any emoji" });
    const add = () => { const v = custom.value.trim(); if (v) { addLayer(E.makeSticker(v)); custom.value = ""; } };
    custom.addEventListener("keydown", e => { if (e.key === "Enter") add(); });
    p.append(h("div", { class: "tm-row", style: "flex-wrap:nowrap;margin:4px 0 12px" }, custom, h("button", { class: "tm-btn", type: "button", onclick: add }, "Add")));
    const chips = h("div", { class: "tm-chips" });
    const grid = h("div", { class: "tm-grid emoji", style: "margin-top:12px" });
    const show = cat => {
      S.stickerCat = cat;
      [...chips.children].forEach(c => c.classList.toggle("on", c.textContent === cat));
      grid.replaceChildren(...STICKERS[cat].split(" ").map(em => h("button", { type: "button", class: "tm-emoji", "aria-label": "Add " + em, onclick: () => addLayer(E.makeSticker(em, { anim: { type: "float", speed: 1, amount: 0.6 } })) }, em)));
    };
    Object.keys(STICKERS).forEach(cat => chips.appendChild(h("button", { type: "button", class: "tm-chip", onclick: () => show(cat) }, cat)));
    p.append(chips, grid);
    show(S.stickerCat);
  }
  function panelEffects(p) {
    const g = h("div", { class: "tm-grid two" });
    E.EFFECTS.forEach(([id, name]) => g.appendChild(previewTile(E.makeEffect(id, { seed: 42 }), name, () => addLayer(E.makeEffect(id)), true)));
    p.append(g);
  }
  function panelText(p) {
    const ta = h("textarea", { placeholder: "Type your words here", maxlength: "200" }); ta.value = "My Theme";
    p.append(field("Words", ta), label("Pick a style to add it"));
    const g = h("div", { class: "tm-grid two" });
    TEXT_STYLES.forEach(([name, style]) => g.appendChild(previewTile(E.makeText(name, style), name, () => addLayer(E.makeText(ta.value.trim() || "My Theme", clone(style))))));
    p.append(g);
  }
  function panelImages(p) {
    const input = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,image/svg+xml", multiple: true, hidden: true });
    const asBg = h("input", { type: "checkbox" });
    input.addEventListener("change", async () => { const files = [...input.files]; input.value = ""; for (const f of files) await addPicture(f, asBg.checked); });
    p.append(h("button", { class: "tm-btn primary block", type: "button", style: "height:40px;margin-top:4px", onclick: () => input.click() }, icon("upload"), "Upload pictures"), input,
      h("p", { style: "margin:8px 0 14px;color:var(--muted);font-size:12px" }, "PNG, JPG, WebP, GIF, AVIF, BMP or SVG. You can also drag a picture onto the canvas."),
      h("label", { class: "tm-check" }, asBg, "Make it fill the whole background"),
      h("div", { class: "tm-note" }, "Animated GIFs show their first frame. Add ", h("b", {}, "Motion"), " or ", h("b", {}, "Effects"), " to make things move."));
    const ids = Object.keys(S.doc.assets);
    if (ids.length) {
      p.append(label("Pictures in this theme"));
      const g = h("div", { class: "tm-grid" });
      ids.forEach(id => g.appendChild(h("button", { type: "button", class: "tm-tile", "aria-label": "Add this picture again", onclick: () => { const img = S.images.get(id); const w = (img && img.naturalWidth) || 400, hh = (img && img.naturalHeight) || 300, k = Math.min(1, 600 / w, 420 / hh); addLayer(E.makeImage(id, Math.round(w * k), Math.round(hh * k))); } }, h("img", { src: S.doc.assets[id], alt: "" }), "Add again")));
      p.append(g);
    }
  }
  async function addPicture(file, fillBg) {
    if (!/^image\//.test(file.type) && !/\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i.test(file.name)) { toast("That file isn’t a picture.", "error"); return; }
    if (file.size > 25 * 1024 * 1024) { toast("That picture is over 25 MB. Choose a smaller one.", "error"); return; }
    toast("Adding picture…");
    try {
      const raw = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); });
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("This picture couldn’t be opened.")); i.src = raw; });
      let w = img.naturalWidth || 1200, hh = img.naturalHeight || 900;
      const k = Math.min(1, 1920 / Math.max(w, hh));
      const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      let url = c.toDataURL("image/webp", 0.88);
      if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/png");
      w = c.width; hh = c.height;
      const id = E.newId().replace(/[^a-z0-9]/gi, "");
      S.doc.assets[id] = url;
      S.images = await E.loadAssets(S.doc);
      if (!S) return;
      if (fillBg) { const s = Math.max(SW / w, SH / hh); addLayer(E.makeImage(id, Math.round(w * s), Math.round(hh * s), { name: "Background picture" }), true); }
      else { const s = Math.min(1, 600 / w, 420 / hh); addLayer(E.makeImage(id, Math.round(w * s), Math.round(hh * s), { name: file.name.replace(/\.[^.]+$/, "").slice(0, 30) || "Picture" })); }
      if (S.panel === "images") selectPanel("images");
    } catch (err) { toast((err && err.message) || "This picture couldn’t be added.", "error"); }
  }
  function backgroundControls(p, compact) {
    const bg = S.doc.bg;
    const rerender = () => { if (S.panel === "background") selectPanel("background"); if (!S.selected) renderProps(); };
    if (!compact) {
      p.append(label("Quick picks"));
      const g = h("div", { class: "tm-grid" });
      GRADIENTS.forEach(cs => g.appendChild(h("button", { type: "button", class: "tm-grad", "aria-label": "Use these colors", style: "background:linear-gradient(180deg," + cs.join(",") + ")", onclick: () => { bg.colors = cs.slice(); if (bg.type === "solid") bg.type = "linear"; commit(); rerender(); } })));
      p.append(g, label("Customize"));
    }
    p.append(seg("Style", E.BG_TYPES.map(([v, l]) => [v, { solid: "Solid", linear: "Fade", radial: "Glow", conic: "Swirl" }[v] || l]), () => bg.type, v => { bg.type = v; commit(); rerender(); }));
    const names = bg.type === "solid" ? ["Color"] : ["First color", "Middle color", "Last color"];
    names.forEach((n, i) => p.append(colorPick(n, () => bg.colors[i], v => { bg.colors[i] = v; }, compact ? 0 : 6)));
    if (bg.type === "linear" || bg.type === "conic") p.append(range("Direction", 0, 360, 1, () => ((Math.round(bg.angle) % 360) + 360) % 360, v => { bg.angle = v; }, v => v + "°"));
    p.append(selectBox("Movement", E.BG_ANIMS, () => bg.animate, v => { bg.animate = v; rerender(); }));
    if (bg.animate !== "none") p.append(range("Speed", 0.05, 3, 0.05, () => bg.speed, v => { bg.speed = v; }, v => v.toFixed(2) + "×"));
    p.append(colorPick("Site menus and boxes", () => S.doc.panel, v => { S.doc.panel = v; }, 0));
  }
  function panelBackground(p) { backgroundControls(p, false); }

  // ---------- Game bar (the bar above a game) and its button effect ----------
  const BAR_STARTERS = [
    ["Night sky", { bg: "fade", c1: "#0b1022", c2: "#1d1640", angle: 90, scene: "space", btn: "glass", ink: "#eef2ff", title: "#ffffff", line: "#2a3060", radius: 10 }],
    ["Candy", { bg: "fade", c1: "#ff9ad0", c2: "#b18cff", angle: 90, pattern: "dots", patternColor: "#ffffff", patternAlpha: 0.3, btn: "filled", btnColor: "#ffffff", ink: "#5a1a4a", title: "#ffffff", line: "#e07ab8", radius: 18, shadow: "soft" }],
    ["Deep sea", { bg: "fade", c1: "#0b4a6b", c2: "#04223a", angle: 180, scene: "sea", btn: "glass", ink: "#e0f6ff", title: "#ffffff", line: "#0b4a6b", radius: 12 }],
    ["Paper", { bg: "solid", c1: "#f4efe4", pattern: "grid", patternColor: "#7a6a4a", patternAlpha: 0.14, btn: "outline", ink: "#3a2f22", title: "#2a2118", line: "#d8ccb4", radius: 4, shadow: "hard", shadowColor: "#3a2f22" }],
    ["Neon", { bg: "solid", c1: "#07040f", scene: "synth", btn: "outline", ink: "#ff9be3", title: "#ffffff", line: "#ff3ec8", radius: 6, shadow: "glow" }],
    ["Forest", { bg: "fade", c1: "#0a1a24", c2: "#123a2e", angle: 180, scene: "forest", btn: "filled", btnColor: "#0d2a22", ink: "#eaffd6", title: "#ffffff", line: "#1d4a3a", radius: 10 }],
    ["Comic", { bg: "solid", c1: "#ffd23f", pattern: "dots", patternColor: "#000000", patternAlpha: 0.18, btn: "filled", btnColor: "#ffffff", ink: "#111111", title: "#111111", line: "#111111", radius: 10, shadow: "hard" }],
    ["Snow day", { bg: "fade", c1: "#24406b", c2: "#4f73a6", angle: 180, scene: "snow", btn: "glass", ink: "#ffffff", title: "#ffffff", line: "#8fb0dd", radius: 14 }],
    ["Retro TV", { bg: "solid", c1: "#0b1a12", scene: "tv", btn: "outline", ink: "#8dffb8", title: "#b6ffd0", line: "#1b4d32", radius: 3, font: "'Courier New', monospace" }],
    ["Sunny", { bg: "fade", c1: "#8fd3ff", c2: "#c8ecff", angle: 180, scene: "meadow", btn: "filled", btnColor: "#ffffff", ink: "#12324a", title: "#0e2a3d", line: "#5fae5a", radius: 18 }]
  ];
  function barData() {
    const FX = window.InaboxBarFx;
    if (!S.doc.bar) S.doc.bar = FX.cleanBar({});
    if (!S.doc.hover) S.doc.hover = Object.assign(FX.hoverDef("electric"), { on: false });
    while (S.doc.hover.colors.length < 3) S.doc.hover.colors.push(["#ff7eb6", "#ffffff", "#b18cff"][S.doc.hover.colors.length]);
    return [S.doc.bar, S.doc.hover];
  }
  function placeBarPrev() {
    if (!S || !S.barPrev || S.barPrev.hidden) return;
    const c = S.canvas;
    S.barPrev.style.left = c.offsetLeft + "px"; S.barPrev.style.top = c.offsetTop + "px"; S.barPrev.style.width = c.offsetWidth + "px";
    S.barMock.classList.toggle("narrow", c.offsetWidth < 620);
  }
  function updateBarPrev() {
    if (!S || !S.barPrev) return;
    S.barPrev.hidden = S.panel !== "bar";
    if (S.barPrev.hidden) return;
    const FX = window.InaboxBarFx, [bar, hover] = barData(), m = S.barMock;
    FX.clearBarVars(m);
    if (bar.on) { FX.applyBarVars(m, bar); FX.setScene(m, bar.scene, bar.sceneStill); } else FX.setScene(m, "none");
    m.dataset.pbm = hover.on ? hover.move : "none";
    m.style.setProperty("--pbh-c", hover.colors[0] || "#7cf3ff");
    S.barTitle.textContent = S.nameInput.value.trim() || "Your game";
    placeBarPrev();
  }
  function panelBar(p) {
    const FX = window.InaboxBarFx;
    if (!FX) { p.append(h("p", { class: "tm-note" }, "The game bar maker couldn't load. Reload the page and try again.")); return; }
    const [bar, hover] = barData();
    const keepScroll = () => { const b = S.panelEl.querySelector(".tm-panel-body"); const y = b ? b.scrollTop : 0; selectPanel("bar"); const nb = S.panelEl.querySelector(".tm-panel-body"); if (nb) nb.scrollTop = y; };
    const re = () => { commit(); keepScroll(); };
    const B = k => v => { bar[k] = v; updateBarPrev(); };
    const Hs = k => v => { hover[k] = v; updateBarPrev(); };
    const G = (o, k) => () => o[k];

    p.append(check("Give this theme its own game bar", G(bar, "on"), v => { bar.on = v; re(); }));
    if (bar.on) {
      p.append(label("Start from"));
      const g = h("div", { class: "tm-grid two", style: "margin-bottom:10px" });
      BAR_STARTERS.forEach(([name, st]) => {
        const thumb = h("span", { class: "tm-pbthumb", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i"));
        const full = FX.cleanBar(Object.assign({}, st, { on: true }));
        FX.applyBarVars(thumb, full); FX.setScene(thumb, full.scene, true);
        const t = h("button", { type: "button", class: "tm-tile", onclick: () => { Object.assign(bar, full); re(); } }, thumb, name);
        t.addEventListener("mouseenter", () => { const x = thumb.querySelector(".pbx"); if (x) x.removeAttribute("data-still"); });
        t.addEventListener("mouseleave", () => { const x = thumb.querySelector(".pbx"); if (x) x.setAttribute("data-still", ""); });
        g.appendChild(t);
      });
      p.append(g, h("button", { class: "tm-btn sm", type: "button", style: "margin-bottom:16px", onclick: () => {
        const cs = S.doc.bg.colors, light = FX.contrast(cs[0], "#000000") > FX.contrast(cs[0], "#ffffff");
        Object.assign(bar, { bg: "fade", c1: cs[0], c2: cs[2], angle: 90, btn: "filled", btnColor: S.doc.panel, ink: FX.contrast(S.doc.panel, "#ffffff") >= 4.5 ? "#ffffff" : "#111111", title: light ? "#111111" : "#ffffff", line: cs[1] });
        re();
      } }, icon("background"), "Use my theme's colors"));

      p.append(label("Background"));
      p.append(seg("Fill", [["solid", "One color"], ["fade", "Fade"]], G(bar, "bg"), v => { bar.bg = v; re(); }));
      p.append(colorPick(bar.bg === "fade" ? "First color" : "Color", G(bar, "c1"), B("c1"), 6));
      if (bar.bg === "fade") p.append(colorPick("Second color", G(bar, "c2"), B("c2"), 6), range("Direction", 0, 360, 1, G(bar, "angle"), B("angle"), v => v + "°"));
      p.append(selectBox("Pattern", FX.PATTERNS, G(bar, "pattern"), v => { bar.pattern = v; re(); }));
      if (bar.pattern !== "none") p.append(colorPick("Pattern color", G(bar, "patternColor"), B("patternColor"), 0), range("Pattern strength", 0.03, 0.6, 0.01, G(bar, "patternAlpha"), B("patternAlpha"), v => Math.round(v * 100) + "%"));
      p.append(selectBox("Scene behind the buttons", FX.SCENES, G(bar, "scene"), v => { bar.scene = v; re(); }));
      if (bar.scene !== "none") p.append(check("Keep the scene still", G(bar, "sceneStill"), v => { bar.sceneStill = v; updateBarPrev(); }));
      p.append(colorPick("Bottom edge", G(bar, "line"), B("line"), 0));

      p.append(label("Buttons"));
      p.append(seg("Style", FX.BTN_STYLES, G(bar, "btn"), v => { bar.btn = v; re(); }));
      if (bar.btn === "filled") p.append(colorPick("Button color", G(bar, "btnColor"), B("btnColor"), 6));
      p.append(colorPick("Words and icons", G(bar, "ink"), B("ink"), 6));
      p.append(colorPick("Game name", G(bar, "title"), B("title"), 0));
      p.append(range("Roundness", 0, 18, 1, G(bar, "radius"), B("radius"), v => v >= 18 ? "Pill" : v + "px"));
      p.append(seg("Shadow", FX.SHADOWS, G(bar, "shadow"), v => { bar.shadow = v; re(); }));
      if (bar.shadow === "hard") p.append(colorPick("Shadow color", G(bar, "shadowColor"), B("shadowColor"), 0));
      p.append(selectBox("Font", [["", "Same as the site"]].concat(E.FONTS), G(bar, "font"), v => { bar.font = v; updateBarPrev(); }));
      const behind = bar.btn === "filled" ? bar.btnColor : bar.c1, ratio = FX.contrast(bar.ink, behind);
      if (ratio < 4.5) p.append(h("p", { class: "tm-warn", role: "note" }, "The button words may be hard to read. Pick colors that are further apart."));
    }

    p.append(label("Button effect"));
    p.append(check("Do something when you point at a button", G(hover, "on"), v => { hover.on = v; re(); }));
    if (hover.on) {
      p.append(selectBox("Start from", [["", "Pick a ready-made effect…"]].concat(FX.HOVERS.filter(x => x[0] !== "none").map(x => [x[0], x[1]])), () => "", v => { if (!v) return; const d = FX.hoverDef(v); Object.assign(hover, d, { on: true }); while (hover.colors.length < 3) hover.colors.push(hover.colors[0]); re(); }));
      p.append(selectBox("Effect around the button", FX.AURAS, () => hover.aura || "none", v => { hover.aura = v; re(); }));
      p.append(h("p", { class: "tm-note" }, "Pick what pops out, if anything. Choose up to six."));
      const chips = h("div", { class: "tm-grid", style: "margin-bottom:14px" });
      Object.entries(FX.SHAPES).filter(([id]) => !(FX.HIDDEN_SHAPES || {})[id]).forEach(([id, [name, body]]) => {
        const on = hover.shapes.includes(id);
        const b = h("button", { type: "button", class: "tm-tile tm-chip" + (on ? " on" : ""), "aria-pressed": String(on), onclick: () => {
          if (on) hover.shapes = hover.shapes.filter(x => x !== id);
          else if (hover.shapes.length < 6) hover.shapes = hover.shapes.concat(id);
          else { toast("You can mix up to six. Turn one off first.", "error"); return; }
          if (hover.shapes.length && !hover.count) hover.count = 6;
          re();
        } });
        const sv = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("aria-hidden", "true"); sv.style.color = hover.colors[0]; sv.style.setProperty("--c2", hover.c2); sv.innerHTML = body;
        b.append(sv, name); chips.appendChild(b);
      });
      p.append(chips);
      if (!hover.shapes.length && hover.aura && hover.aura !== "none") [0, 1].forEach(i => p.append(colorPick(["Main color", "Second color"][i], () => hover.colors[i], v => { hover.colors[i] = v; updateBarPrev(); }, i ? 0 : 6)));
      if (hover.shapes.length) {
        [0, 1, 2].forEach(i => p.append(colorPick(["Main color", "Second color", "Third color"][i], () => hover.colors[i], v => { hover.colors[i] = v; updateBarPrev(); }, i ? 0 : 6)));
        if (hover.shapes.some(x => x === "flower" || x === "butterfly")) p.append(colorPick("Flower middle", G(hover, "c2"), Hs("c2"), 0));
        p.append(range("How many", 1, 16, 1, G(hover, "count"), Hs("count")), range("Size", 0.4, 2.2, 0.05, G(hover, "size"), Hs("size"), v => Math.round(v * 100) + "%"));
        p.append(selectBox("How they move", FX.MOTIONS, G(hover, "motion"), v => { hover.motion = v; updateBarPrev(); }));
      }
      p.append(selectBox("The button itself", FX.MOVES, G(hover, "move"), v => { hover.move = v; updateBarPrev(); }));
      p.append(h("button", { class: "tm-btn sm", type: "button", style: "margin-bottom:14px", onclick: () => { const b = S.barMock.querySelectorAll(".pb-hov")[2]; if (b) { b._pbfxT = 0; FX.play(b, hover); } } }, icon("play"), "Play it on the preview"));
    }
    p.append(h("p", { class: "tm-note" }, "Save the theme, then pick it in Settings, Appearance, under Game bar style and Game bar button effect. Use it now does that for you."));
  }
  // ---------- Cursor and trail ----------
  function curData() {
    const C = window.InaboxCursorFx;
    if (!S.doc.cursor) S.doc.cursor = C.cleanCursor({});
    if (!S.doc.trail) S.doc.trail = Object.assign(C.trailDef("sparkles"), { on: false });
    while (S.doc.trail.colors.length < 3) S.doc.trail.colors.push(S.doc.trail.colors[0]);
    return [S.doc.cursor, S.doc.trail];
  }
  function updateCurPrev() {
    const C = window.InaboxCursorFx;
    if (!S || !C) return;
    const show = S.panel === "cursor";
    if (S.curPrev) S.curPrev.hidden = !show;
    if (!show) { S.wrap.style.cursor = ""; if (S.curPrev) S.curPrev.style.cursor = ""; C.preview(null); return; }
    const [cur, trail] = curData(), c = cur.on ? C.css(cur) : { normal: "", point: "" };
    S.wrap.style.cursor = c.normal; S.curPrev.style.cursor = c.point;
    C.preview(trail.on ? trail : { on: false });
    const cv = S.canvas;
    S.curPrev.style.left = (cv.offsetLeft + cv.offsetWidth / 2) + "px"; S.curPrev.style.top = (cv.offsetTop + cv.offsetHeight / 2) + "px";
  }
  function panelCursor(p) {
    const C = window.InaboxCursorFx, FX = window.InaboxBarFx;
    if (!C) { p.append(h("p", { class: "tm-note" }, "The cursor maker couldn't load. Reload the page and try again.")); return; }
    const [cur, trail] = curData();
    const keepScroll = () => { const b = S.panelEl.querySelector(".tm-panel-body"); const y = b ? b.scrollTop : 0; selectPanel("cursor"); const nb = S.panelEl.querySelector(".tm-panel-body"); if (nb) nb.scrollTop = y; };
    const re = () => { commit(); keepScroll(); };
    const Cs = k => v => { cur[k] = v; updateCurPrev(); refreshArt(); };
    const Ts = k => v => { trail[k] = v; updateCurPrev(); };
    const G = (o, k) => () => o[k];
    const arts = [];
    const refreshArt = () => arts.forEach(([img, id]) => { const a = C.css(Object.assign({}, cur, { shape: id })); img.style.backgroundImage = a.image || ""; });

    p.append(check("Give this theme its own cursor", G(cur, "on"), v => { cur.on = v; re(); }));
    if (cur.on) {
      p.append(label("Shape"));
      const g = h("div", { class: "tm-grid tm-curgrid", style: "margin-bottom:12px" });
      const add = (id, name, fresh) => {
        const on = cur.shape === id, img = h("span", { class: "tm-curart", "aria-hidden": "true" });
        arts.push([img, id]);
        g.appendChild(h("button", { type: "button", class: "tm-tile tm-chip" + (on ? " on" : ""), "aria-pressed": String(on), title: name, onclick: () => {
          if (fresh) Object.assign(cur, C.cleanCursor({ shape: id, on: true, size: cur.size, glow: cur.glow })); else cur.shape = id;
          re();
        } }, img, name));
      };
      C.CURSOR_IDS.forEach(id => add(id, C.CURSORS[id][0], true));
      if (FX) Object.entries(FX.SHAPES).filter(([id]) => !(FX.HIDDEN_SHAPES || {})[id]).forEach(([id, [name]]) => { if (!C.CURSORS[id]) add(id, name, false); });
      p.append(g);
      refreshArt();
      p.append(colorPick("Fill", G(cur, "fill"), Cs("fill"), 6));
      p.append(colorPick("Outline", G(cur, "line"), Cs("line"), 6));
      p.append(colorPick("Sparkle and glow", G(cur, "accent"), Cs("accent"), 6));
      p.append(seg("Size", C.SIZES.map(([v, l]) => [v, l]), G(cur, "size"), v => { cur.size = v; updateCurPrev(); }));
      p.append(check("Soft glow around it", G(cur, "glow"), v => { cur.glow = v; updateCurPrev(); refreshArt(); }));
      p.append(h("p", { class: "tm-note" }, "Over buttons and games it gets a small sparkle, so you can tell what can be clicked. Point at the button on the preview to see it."));
    }

    p.append(label("Trail"));
    p.append(check("Leave a trail when the mouse moves", G(trail, "on"), v => { trail.on = v; if (v && !trail.shapes.length) trail.shapes = ["sparkle"]; re(); }));
    if (trail.on) {
      p.append(selectBox("Start from", [["", "Pick a ready-made trail…"]].concat(C.TRAIL_IDS.filter(x => x !== "none").map(x => [x, C.TRAILS[x][0]])), () => "", v => { if (!v) return; Object.assign(trail, C.trailDef(v)); while (trail.colors.length < 3) trail.colors.push(trail.colors[0]); re(); }));
      p.append(h("p", { class: "tm-note" }, "Pick what it leaves behind. Choose up to six."));
      const chips = h("div", { class: "tm-grid", style: "margin-bottom:14px" });
      if (FX) Object.entries(FX.SHAPES).filter(([id]) => !(FX.HIDDEN_SHAPES || {})[id]).forEach(([id, [name, body]]) => {
        const on = trail.shapes.includes(id);
        const b = h("button", { type: "button", class: "tm-tile tm-chip" + (on ? " on" : ""), "aria-pressed": String(on), onclick: () => {
          if (on) { if (trail.shapes.length === 1) { toast("A trail needs at least one thing. Turn the trail off instead.", "error"); return; } trail.shapes = trail.shapes.filter(x => x !== id); }
          else if (trail.shapes.length < 6) trail.shapes = trail.shapes.concat(id);
          else { toast("You can mix up to six. Turn one off first.", "error"); return; }
          re();
        } });
        const sv = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("aria-hidden", "true"); sv.style.color = trail.colors[0]; sv.style.setProperty("--c2", trail.c2); sv.innerHTML = body;
        b.append(sv, name); chips.appendChild(b);
      });
      p.append(chips);
      [0, 1, 2].forEach(i => p.append(colorPick(["Main color", "Second color", "Third color"][i], () => trail.colors[i], v => { trail.colors[i] = v; updateCurPrev(); }, i ? 0 : 6)));
      if (trail.shapes.some(x => x === "flower" || x === "butterfly")) p.append(colorPick("Flower middle", G(trail, "c2"), Ts("c2"), 0));
      p.append(range("How many", 1, 10, 1, G(trail, "amount"), Ts("amount")), range("Size", 0.3, 2, 0.05, G(trail, "size"), Ts("size"), v => Math.round(v * 100) + "%"));
      p.append(selectBox("How they move", C.TRAIL_MOTIONS, G(trail, "motion"), v => { trail.motion = v; updateCurPrev(); }));
      p.append(check("Burst when you click", G(trail, "click"), v => { trail.click = v; updateCurPrev(); }));
      p.append(h("p", { class: "tm-note" }, "Move the mouse over the preview to try it. Trails stay off for touch screens and for people who turn on reduce motion."));
    }
    p.append(h("p", { class: "tm-note" }, "Save the theme, then pick it in Settings, Appearance, under Cursor style and Cursor trail. Use it now does that for you."));
  }
  function panelTemplates(p) {
    p.append(h("button", { class: "tm-btn primary block", type: "button", style: "height:40px;margin:2px 0 14px", onclick: surprise }, icon("dice"), "Surprise me"));
    const g = h("div", { class: "tm-grid two" });
    E.TEMPLATES.forEach(([id, name, build]) => {
      const cv = h("canvas", { width: "240", height: "135" });
      const d = build(), ctx = cv.getContext("2d");
      const draw = t => E.renderFrame(ctx, d, t, { width: 240, height: 135, fit: "cover", images: new Map() });
      draw(3);
      const tile = h("button", { type: "button", class: "tm-tile", onclick: () => {
        if (S.dirty && S.doc.layers.length && !confirm("Start from “" + name + "”? This replaces what’s on the canvas now.")) return;
        const fresh = build();
        S.doc.bg = fresh.bg; S.doc.panel = fresh.panel; S.doc.layers = fresh.layers;
        if (!S.nameInput.value.trim() && fresh.name) S.nameInput.value = fresh.name;
        S.selected = null; commit(); renderSide();
        toast(id === "blank" ? "Blank canvas ready. Add things from the left." : "Started from " + name + ". Click anything to change it.");
      } }, cv, name);
      if (id !== "blank") {
        let raf = 0, t0 = 0;
        tile.addEventListener("mouseenter", () => { cancelAnimationFrame(raf); t0 = performance.now(); const step = n => { draw(3 + (n - t0) / 1000); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); });
        tile.addEventListener("mouseleave", () => cancelAnimationFrame(raf));
      }
      g.appendChild(tile);
    });
    p.append(g);
  }
  async function panelMine(p) {
    const box = h("div", {}, h("p", { style: "color:var(--muted)" }, "Loading…")); p.append(box);
    let list = [];
    try { list = await E.db.list(); } catch (_) { box.replaceChildren(h("p", {}, "Your saved themes couldn’t be opened in this browser.")); return; }
    if (!S || S.panel !== "mine") return;
    box.replaceChildren();
    if (!list.length) { box.append(h("div", { class: "tm-note" }, "No saved themes yet. Make one and press ", h("b", {}, "Save"), ".")); return; }
    list.forEach(rec => box.append(h("div", { class: "tm-theme-card" },
      h("img", { src: rec.cover || "", alt: "" }),
      h("div", { style: "min-width:0" }, h("b", { title: rec.name }, rec.name), h("div", { class: "tm-row" },
        h("button", { class: "tm-btn sm", type: "button", onclick: () => loadSaved(rec.id) }, rec.id === S.editingId ? "Open now" : "Edit"),
        h("button", { class: "tm-ibtn", type: "button", title: "Download", "aria-label": "Download " + rec.name, onclick: async () => { const r = await E.db.get(rec.id); if (r) downloadJson(r.doc, r.name); } }, icon("download")),
        h("button", { class: "tm-ibtn", type: "button", title: "Delete", "aria-label": "Delete " + rec.name, onclick: async () => {
          if (!confirm("Delete “" + rec.name + "” from this device?")) return;
          await E.db.remove(rec.id);
          if (S.editingId === rec.id) S.editingId = null;
          if (S.opts.onDeleted) S.opts.onDeleted(rec.id);
          selectPanel("mine"); toast("Deleted " + rec.name + ".");
        } }, icon("trash")))))));
  }

  // Builds a random but tidy theme: sky, light, a far and near layer of scenery, then weather.
  function surprise() {
    if (S.dirty && S.doc.layers.length && !confirm("Make a surprise theme? This replaces what’s on the canvas now.")) return;
    const pick = a => a[Math.floor(Math.random() * a.length)], R = (a, b) => a + Math.random() * (b - a);
    const sky = pick(GRADIENTS.filter(g => g[0] !== "#0b0f17")), d = E.blankDoc();
    d.bg = { type: pick(["linear", "linear", "radial"]), colors: sky.slice(), angle: 180, animate: pick(["none", "none", "breathe", "hue"]), speed: 0.4 };
    d.panel = E.mix ? E.mix(sky[0], "#000000", 0.35) : "#10172a";
    const dark = (c, k) => E.mix ? E.mix(c, "#000000", k) : c;
    const L = [];
    L.push(E.makeEffect(pick(["stars", "stars", "bokeh", "sparkles"]), { density: R(0.4, 0.8), opacity: 0.8 }));
    L.push(E.makeShape("glow", { y: R(380, 560), w: 1800, h: 460, fill: sky[2], fill2: sky[2], opacity: 0.5 }));
    const light = pick(["fullmoon", "retrosun", "orb", "planet", "sun", "none"]);
    if (light !== "none") L.push(E.makeShape(light, { x: R(380, 1220), y: R(200, 340), anim: { type: "float", speed: 0.4, amount: 0.4 } }));
    const land = pick(["mountains", "hills", "city", "waves", "pines"]);
    const farCol = dark(sky[1], 0.35), nearCol = dark(sky[0], 0.45);
    if (land === "mountains") { L.push(E.makeShape("mountains", { y: 640, h: 300, fill: farCol, fill2: dark(farCol, 0.4), caps: Math.random() < 0.5, seed: Math.floor(R(1, 999)) })); L.push(E.makeShape("pines", { y: 800, fill: nearCol, fill2: dark(nearCol, 0.5), seed: Math.floor(R(1, 999)) })); }
    else if (land === "hills") { L.push(E.makeShape("hills", { y: 720, fill: farCol, fill2: dark(farCol, 0.4), seed: Math.floor(R(1, 999)) })); L.push(E.makeShape("hills", { y: 820, fill: nearCol, fill2: dark(nearCol, 0.5), seed: Math.floor(R(1, 999)) })); }
    else if (land === "city") { L.push(E.makeShape("city", { y: 700, fill: farCol, fill2: "#ffd56a", seed: Math.floor(R(1, 999)), opacity: 0.7 })); L.push(E.makeShape("city", { y: 760, fill: nearCol, fill2: "#ffe9a8", seed: Math.floor(R(1, 999)) })); }
    else if (land === "waves") { L.push(E.makeShape("waves", { y: 760, fill: farCol, fill2: dark(farCol, 0.4) })); L.push(E.makeShape("waves", { y: 820, fill: nearCol, fill2: dark(nearCol, 0.5), seed: 9 })); }
    else L.push(E.makeShape("pines", { y: 800, fill: nearCol, fill2: dark(nearCol, 0.5), seed: Math.floor(R(1, 999)) }));
    const weather = pick(["snow", "fireflies", "rain", "petals", "leaves", "embers", "shooting", "fog", "aurora", "none"]);
    if (weather !== "none" && E.EFFECTS.some(e => e[0] === weather)) L.push(E.makeEffect(weather, { density: R(0.6, 1.1) }));
    L.forEach((x, i) => { x.depth = +(0.05 + i / Math.max(1, L.length - 1) * 0.35).toFixed(2); });
    S.doc.bg = d.bg; S.doc.panel = d.panel; S.doc.layers = L; S.selected = null;
    commit(); renderSide(); toast("Here’s a surprise theme. Press Surprise me again for another.");
  }

  // ---------- Right side: properties and layers ----------
  function renderSide() { renderProps(); renderLayers(); refreshAssets(); updateEmpty(); }
  function section(title, open, ...kids) {
    const d = h("details", { class: "tm-sec" }, h("summary", {}, title, icon("chevron")), h("div", { class: "tm-sec-body" }, ...kids));
    const key = "sec:" + title;
    d.open = key in S.secState ? S.secState[key] : open;
    d.addEventListener("toggle", () => { S.secState[key] = d.open; });
    return d;
  }
  function renderProps() {
    const p = S.propsEl, L = selLayer(), scroll = p.scrollTop, sameItem = p.dataset.item === (L ? L.id : "");
    p.dataset.item = L ? L.id : "";
    p.replaceChildren();
    if (!L) {
      p.append(h("div", { class: "tm-props-head" }, h("span", { class: "tm-badge" }, icon("background")), h("div", {}, h("b", {}, "Theme"), h("small", { style: "padding:0" }, "Nothing selected. Click an item to edit it."))));
      const body = h("div", {});
      backgroundControls(body, true);
      p.append(section("Background", true, body));
      if (sameItem) p.scrollTop = scroll;
      return;
    }
    const nameIn = h("input", { class: "tm-name-in", type: "text", maxlength: "40", value: L.name || "", "aria-label": "Item name" });
    nameIn.addEventListener("input", () => { L.name = nameIn.value; renderLayers(); });
    nameIn.addEventListener("change", commit);
    const badge = L.type === "sticker" ? h("span", { class: "tm-badge emoji" }, L.emoji) : h("span", { class: "tm-badge" }, icon(TYPE_ICON[L.type]));
    p.append(h("div", { class: "tm-props-head" }, badge, h("div", { style: "flex:1;min-width:0" }, nameIn, h("small", {}, TYPE_NAMES[L.type] + (L.locked ? " · locked" : "")))));
    const set = k => v => { L[k] = v; };
    const get = k => () => L[k];
    const content = h("div", {});
    if (L.type === "text") {
      const ta = h("textarea", { maxlength: "400" }); ta.value = L.text;
      ta.addEventListener("input", () => { const follow = L.name === String(L.text).split("\n")[0].slice(0, 30); L.text = ta.value; if (follow) { L.name = ta.value.split("\n")[0].slice(0, 30); nameIn.value = L.name; renderLayers(); } S.dirty = true; });
      ta.addEventListener("change", commit);
      content.append(field("Words", ta), selectBox("Font", E.FONTS, get("font"), set("font")),
        h("div", { class: "tm-two" }, selectBox("Weight", [["400", "Regular"], ["600", "Semibold"], ["800", "Bold"], ["900", "Black"]], () => String(L.weight), v => { L.weight = +v; }), h("div", { style: "padding-top:26px" }, check("Italic", get("italic"), set("italic")))),
        range("Text size", 10, 400, 1, get("size"), set("size")), range("Letter spacing", -10, 60, 1, get("letter"), set("letter")),
        colorPick("Color", get("color"), set("color")),
        check("Fade to a second color", () => !!L.color2, v => { L.color2 = v ? "#ff3d81" : ""; renderProps(); }));
      if (L.color2) content.append(colorPick("Second color", get("color2"), set("color2")));
      content.append(range("Outline", 0, 30, 1, get("strokeWidth"), v => { L.strokeWidth = v; }));
      if (L.strokeWidth > 0) content.append(colorPick("Outline color", get("stroke"), set("stroke")));
    } else if (L.type === "shape") {
      const twoColors = { tree: ["Leaves", "Trunk"], city: ["Buildings", "Window lights"], castle: ["Walls", "Window lights"], island: ["Sand", "Palm leaves"], planet: ["Planet", "Ring and shade"], retrosun: ["Top color", "Bottom color"], fullmoon: ["Light side", "Shadow"], orb: ["Middle", "Edge"] }[L.shape];
      if (L.shape === "glow") content.append(colorPick("Glow color", get("fill"), v => { L.fill = v; L.fill2 = v; }));
      else if (L.shape === "rainbow") content.append(h("p", { style: "margin:0 0 12px;color:var(--muted)" }, "Rainbows keep their own colors. Try Opacity and Glow below."));
      else if (twoColors) content.append(colorPick(twoColors[0], get("fill"), set("fill")), colorPick(twoColors[1], get("fill2"), set("fill2")));
      else {
        content.append(seg("Fill", [["solid", "One color"], ["gradient", "Fade"], ["none", "None"]], get("fillMode"), v => { L.fillMode = v; commit(); renderProps(); }));
        if (L.fillMode !== "none") content.append(colorPick(L.fillMode === "gradient" ? "Top color" : "Color", get("fill"), set("fill")));
        if (L.fillMode === "gradient") content.append(colorPick("Bottom color", get("fill2"), set("fill2")));
      }
      if (L.fillMode === "gradient" && !twoColors && L.shape !== "glow" && L.shape !== "rainbow") content.append(selectBox("Fade direction", E.FADES, () => L.fadeDir || "down", v => { L.fadeDir = v; }));
      if (E.VARIANTS[L.shape]) {
        const vg = h("div", { class: "tm-grid", style: "margin-bottom:14px" });
        E.VARIANTS[L.shape].forEach(([v, name]) => {
          // A bush is short and wide, so switching to or from one reshapes the box.
          const box = l => l.shape === "tree" ? (v === "bush" ? { h: Math.round(l.w * 0.6) } : (l.variant === "bush" ? { h: Math.round(l.w * 1.7) } : {})) : {};
          const tile = previewTile(Object.assign(clone(L), { variant: v, rotation: 0, flipX: false, glow: 0 }, box(L)), name, () => { Object.assign(L, box(L)); L.variant = v; commit(); renderProps(); });
          tile.classList.toggle("on", (L.variant || E.VARIANTS[L.shape][0][0]) === v); tile.setAttribute("aria-pressed", String((L.variant || E.VARIANTS[L.shape][0][0]) === v));
          vg.appendChild(tile);
        });
        content.append(h("div", { class: "tm-label" }, L.shape === "tree" ? "Kind of tree" : L.shape === "mountains" ? "Ridge" : "Shape"), vg);
      }
      if (L.shape === "mountains") content.append(range("Peaks", 2, 20, 1, () => L.detail || 7, v => { L.detail = v; }));
      if (L.shape === "hills") content.append(range("Bumps", 1, 12, 1, () => L.detail || 5, v => { L.detail = v; }));
      if (L.shape === "pines") content.append(range("Trees close together", 3, 30, 1, () => L.detail || 10, v => { L.detail = v; }, v => Math.round(v * 10) + "%"));
      if (L.shape === "mountains" || L.shape === "mountain") {
        const lava = L.shape === "mountain" && L.variant === "volcano";
        content.append(check(lava ? "Glowing lava" : "Snow on the peaks", () => !!L.caps, v => { L.caps = v; renderProps(); }));
        if (L.caps && !lava) content.append(range("Snow amount", 0.1, 1, 0.01, () => L.snow == null ? 0.5 : L.snow, v => { L.snow = v; }, v => Math.round(v * 100) + "%"));
        if (L.shape === "mountain") content.append(check("Shadow on one side", () => !!L.shade, v => { L.shade = v; }));
      }
      if (L.shape === "mountains") content.append(h("button", { class: "tm-btn sm", type: "button", style: "margin-bottom:14px", title: "Turn this row into separate mountains you can move one by one", onclick: () => splitMountains(L) }, icon("shapes"), "Split into single mountains"));
      if (["star", "burst", "polygon"].includes(L.shape)) content.append(range("Points", 3, 16, 1, get("points"), set("points")));
      if (L.shape === "rect") content.append(range("Round corners", 0, 300, 1, get("radius"), set("radius")));
      content.append(h("div", { class: "tm-two" }, range("Width", 10, 3000, 1, get("w"), set("w")), range("Height", 10, 2000, 1, get("h"), set("h"))));
      if (["mountains", "hills", "pines", "city", "waves", "mountain", "hill", "tree"].includes(L.shape)) content.append(h("button", { class: "tm-btn sm", type: "button", style: "margin-bottom:14px", onclick: () => { L.seed = Math.floor(Math.random() * 1e5); commit(); renderProps(); } }, icon("dice"), "New random shape"));
      if (!L.scenery || ["mountains", "mountain", "hills", "hill", "pines", "tree", "city", "castle"].includes(L.shape)) { content.append(range("Outline", 0, 40, 1, get("strokeWidth"), v => { L.strokeWidth = v; })); if (L.strokeWidth > 0) content.append(colorPick("Outline color", get("stroke"), set("stroke"))); }
    } else if (L.type === "sticker") {
      const inp = h("input", { type: "text", maxlength: "8", value: L.emoji });
      inp.addEventListener("change", () => { if (inp.value.trim()) { L.emoji = inp.value.trim(); commit(); renderSide(); } });
      content.append(field("Emoji", inp), range("Size", 20, 800, 1, get("size"), set("size")));
    } else if (L.type === "image") {
      content.append(seg("Shape", [["none", "Original"], ["round", "Rounded"], ["circle", "Circle"]], get("crop"), v => { L.crop = v; commit(); renderProps(); }));
      if (L.crop === "round") content.append(range("Corner size", 0, 400, 1, get("radius"), set("radius")));
      content.append(h("button", { class: "tm-btn sm", type: "button", style: "margin-bottom:14px", onclick: () => { const s = Math.max(SW / L.w, SH / L.h); L.x = SW / 2; L.y = SH / 2; L.scale = +s.toFixed(3); L.rotation = 0; commit(); renderProps(); } }, "Fill the whole screen"));
      const adj = h("div", {});
      adj.append(range("Brightness", 0, 200, 1, () => L.bright == null ? 100 : L.bright, set("bright"), v => v + "%"),
        range("Color strength", 0, 200, 1, () => L.sat == null ? 100 : L.sat, set("sat"), v => v + "%"),
        range("Color shift", -180, 180, 1, () => L.hueShift || 0, set("hueShift"), v => v + "°"),
        range("Blur", 0, 40, 0.5, () => L.blurAmt || 0, set("blurAmt")),
        h("button", { class: "tm-btn sm", type: "button", style: "margin-bottom:14px", onclick: () => { L.bright = 100; L.sat = 100; L.hueShift = 0; L.blurAmt = 0; commit(); renderProps(); } }, "Reset adjustments"));
      content.append(h("div", { class: "tm-label", style: "margin-top:4px" }, "Adjust picture"), adj);
    } else if (L.type === "effect") {
      content.append(selectBox("Effect", E.EFFECTS.map(e => [e[0], e[1]]), get("effect"), v => { const e = E.EFFECTS.find(x => x[0] === v); L.effect = v; L.color = e[2]; L.color2 = e[3]; renderProps(); }),
        colorPick("Color", get("color"), set("color")), colorPick("Second color", get("color2"), set("color2")),
        range("Amount", 0.1, 3, 0.05, get("density"), set("density"), v => Math.round(v * 100) + "%"),
        range("Speed", 0, 4, 0.05, get("speed"), set("speed"), v => v.toFixed(2) + "×"),
        range("Size", 0.2, 4, 0.05, get("size"), set("size"), v => v.toFixed(2) + "×"),
        h("button", { class: "tm-btn sm", type: "button", style: "margin-bottom:14px", onclick: () => { L.seed = Math.floor(Math.random() * 1e6); commit(); } }, icon("dice"), "Shuffle"));
      content.append(depthControl(L));
    } else if (L.type === "drawing") {
      content.append(h("p", { style: "margin:0 0 12px;color:var(--muted)" }, L.strokes.length + (L.strokes.length === 1 ? " line drawn." : " lines drawn.")),
        h("button", { class: "tm-btn sm", type: "button", style: "margin-bottom:14px", onclick: () => selectPanel("draw") }, icon("draw"), "Keep drawing on this"));
    }
    p.append(section(L.type === "effect" ? "Effect" : "Content", true, content));
    const look = h("div", {});
    look.append(range("Opacity", 0, 1, 0.01, get("opacity"), set("opacity"), v => Math.round(v * 100) + "%"));
    if (L.type !== "effect") {
      look.append(range("Glow", 0, 100, 1, get("glow"), v => { const was = L.glow > 0; L.glow = v; if (was !== v > 0) clearTimeout(S.glowTimer), S.glowTimer = setTimeout(() => S && renderProps(), 250); }));
      if (L.glow > 0) look.append(colorPick("Glow color", () => L.glowColor || L.color || L.fill || "#ffffff", set("glowColor"), 6));
    }
    look.append(selectBox("Blend mode", E.BLENDS, get("blend"), set("blend")));
    p.append(section("Appearance", true, look));
    if (L.type !== "effect") {
      const pos = h("div", {});
      pos.append(range("Size", 0.05, 6, 0.01, get("scale"), set("scale"), v => Math.round(v * 100) + "%"), range("Rotation", -180, 180, 1, () => ((L.rotation + 540) % 360) - 180, set("rotation"), v => v + "°"), check("Flip sideways", get("flipX"), set("flipX")));
      const alignBtn = (how, tip, svg) => { const b = h("button", { class: "tm-ibtn", type: "button", title: tip, "aria-label": tip, onclick: () => alignLayer(L, how) }); b.innerHTML = '<svg class="tm-ic" viewBox="0 0 24 24" aria-hidden="true">' + svg + "</svg>"; return b; };
      pos.append(h("div", { class: "tm-field" }, h("span", { class: "tm-field-head" }, "Line up on screen"), h("div", { class: "tm-row", style: "gap:2px" },
        alignBtn("left", "Left edge", '<path d="M4 3v18"/><rect x="7" y="6" width="12" height="4" rx="1"/><rect x="7" y="14" width="7" height="4" rx="1"/>'),
        alignBtn("hcenter", "Center sideways", '<path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/>'),
        alignBtn("right", "Right edge", '<path d="M20 3v18"/><rect x="5" y="6" width="12" height="4" rx="1"/><rect x="10" y="14" width="7" height="4" rx="1"/>'),
        alignBtn("top", "Top edge", '<path d="M3 4h18"/><rect x="6" y="7" width="4" height="12" rx="1"/><rect x="14" y="7" width="4" height="7" rx="1"/>'),
        alignBtn("vcenter", "Center up and down", '<path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>'),
        alignBtn("bottom", "Bottom edge", '<path d="M3 20h18"/><rect x="6" y="5" width="4" height="12" rx="1"/><rect x="14" y="10" width="4" height="7" rx="1"/>'))));
      p.append(section("Size and position", false, pos));
      p.append(section("Mouse depth", false, depthControl(L)));
      const motion = h("div", {});
      motion.append(selectBox("Motion", E.ANIMS, () => L.anim.type, v => { L.anim.type = v; renderProps(); }));
      if (L.anim.type !== "none") motion.append(range("Speed", 0.05, 4, 0.05, () => L.anim.speed, v => { L.anim.speed = v; }, v => v.toFixed(2) + "×"), range("Strength", 0.1, 4, 0.05, () => L.anim.amount, v => { L.anim.amount = v; }, v => v.toFixed(2) + "×"));
      p.append(section("Motion", true, motion));
    }
    if (sameItem) p.scrollTop = scroll;
  }
  // A row of mountains becomes separate mountains, each one its own item to move, resize or recolor.
  function splitMountains(L) {
    const n = Math.max(2, Math.min(12, Math.round((L.detail || 7) * 0.7)));
    const vmap = { natural: "peak", sharp: "peak", rounded: "round", jagged: "jagged", mesas: "mesa" };
    const a = (L.rotation || 0) * Math.PI / 180, sc = L.scale, fx = L.flipX ? -1 : 1, out = [];
    for (let k = 0; k < n; k++) {
      const hk = L.h * (0.6 + Math.random() * 0.4), wk = L.w / n * (1.5 + Math.random() * 0.6);
      const lx = (-L.w / 2 + (k + 0.5) / n * L.w + (Math.random() - 0.5) * L.w / n * 0.3) * fx, ly = L.h / 2 - hk / 2;
      out.push(E.makeShape("mountain", { name: "Mountain " + (k + 1), x: L.x + (lx * Math.cos(a) - ly * Math.sin(a)) * sc, y: L.y + (lx * Math.sin(a) + ly * Math.cos(a)) * sc, w: Math.round(wk), h: Math.round(hk), scale: sc, rotation: L.rotation,
        fill: L.fill, fill2: L.fill2, fillMode: L.fillMode, fadeDir: L.fadeDir, caps: L.caps, snow: L.snow, shade: false, variant: vmap[L.variant] || "peak", seed: Math.floor(Math.random() * 1e5),
        opacity: L.opacity, blend: L.blend, depth: L.depth, glow: L.glow, glowColor: L.glowColor, strokeWidth: L.strokeWidth, stroke: L.stroke, anim: clone(L.anim) }));
    }
    out.sort((x, y) => y.h - x.h);
    S.doc.layers.splice(S.doc.layers.indexOf(L), 1, ...out);
    S.selected = out[out.length - 1].id; commit(); renderSide();
    toast("Split into " + n + " mountains. Drag each one where you want it.");
  }
  function depthControl(L) {
    return h("div", {}, range("Moves with the mouse", 0, 1, 0.01, () => L.depth || 0, v => { L.depth = v; }, v => v ? Math.round(v * 100) + "%" : "Off"),
      h("p", { style: "margin:-6px 0 14px;color:var(--muted);font-size:11.5px" }, "Gives a 3D feel: things up front should move more than things far away. Click an empty spot to deselect, then move your mouse over the canvas to try it."));
  }
  function renderLayers() {
    const box = S.layersEl; box.replaceChildren();
    box.append(h("div", { class: "tm-layers-head" }, h("span", {}, "Layers · " + S.doc.layers.length), h("span", {}, "Top is in front")));
    const list = h("div", { class: "tm-layers-list" });
    box.append(list);
    if (!S.doc.layers.length) { list.append(h("div", { class: "tm-empty-list" }, "Nothing here yet. Add something from the left.")); return; }
    [...S.doc.layers].reverse().forEach(L => {
      const row = h("div", { class: "tm-layer" + (L.id === S.selected ? " on" : "") + (L.hidden ? " off" : ""), role: "button", tabindex: "0", draggable: "true", "aria-label": (L.name || TYPE_NAMES[L.type]) + ", " + TYPE_NAMES[L.type],
        onclick: e => { if (!e.target.closest(".tm-ibtn")) select(L.id); }, onkeydown: e => { if (e.key === "Enter" && e.target === row) select(L.id); } },
        h("span", { class: "grip", title: "Drag to reorder" }, icon("grip")),
        h("span", { class: "ty" }, L.type === "sticker" ? L.emoji : icon(TYPE_ICON[L.type])),
        h("span", { class: "nm" }, L.name || TYPE_NAMES[L.type]),
        h("button", { class: "tm-ibtn" + (L.locked ? " keep" : ""), type: "button", title: L.locked ? "Unlock" : "Lock", "aria-label": L.locked ? "Unlock" : "Lock", onclick: () => { L.locked = !L.locked; commit(); renderSide(); } }, icon(L.locked ? "lock" : "unlock")),
        h("button", { class: "tm-ibtn" + (L.hidden ? " keep" : ""), type: "button", title: L.hidden ? "Show" : "Hide", "aria-label": L.hidden ? "Show" : "Hide", onclick: () => { L.hidden = !L.hidden; commit(); renderLayers(); } }, icon(L.hidden ? "eyeOff" : "eye")));
      // Drag a row up or down to change what's in front.
      row.addEventListener("dragstart", e => { S.dragLayer = L.id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", L.id); });
      row.addEventListener("dragover", e => { if (!S.dragLayer) return; e.preventDefault(); const r = row.getBoundingClientRect(), before = e.clientY < r.top + r.height / 2; row.classList.toggle("drop-before", before); row.classList.toggle("drop-after", !before); });
      row.addEventListener("dragleave", () => row.classList.remove("drop-before", "drop-after"));
      row.addEventListener("drop", e => {
        e.preventDefault(); e.stopPropagation(); row.classList.remove("drop-before", "drop-after");
        const moving = S.doc.layers.find(l => l.id === S.dragLayer); S.dragLayer = null;
        if (!moving || moving === L) return;
        const r = row.getBoundingClientRect(), before = e.clientY < r.top + r.height / 2; // higher in the list = further in front
        const a = S.doc.layers; a.splice(a.indexOf(moving), 1);
        a.splice(a.indexOf(L) + (before ? 1 : 0), 0, moving);
        commit(); renderLayers();
      });
      row.addEventListener("dragend", () => { S.dragLayer = null; });
      list.append(row);
    });
    const on = list.querySelector(".tm-layer.on"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest" });
  }

  // ---------- Files and saving ----------
  function currentDoc() { const d = clone(S.doc); d.name = S.nameInput.value.trim().slice(0, 40); return d; }
  function slug(name) { return (String(name || "my-theme").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my-theme").slice(0, 40); }
  function downloadBlob(blob, filename) { const a = h("a", { href: URL.createObjectURL(blob), download: filename }); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  function downloadJson(doc, name) { downloadBlob(new Blob([JSON.stringify(doc)], { type: "application/json" }), slug(name || doc.name) + ".inabox-theme.json"); }
  function downloadTheme() { const d = currentDoc(); downloadJson(d, d.name); toast("Downloaded your theme file."); }
  async function downloadPicture() {
    const c = document.createElement("canvas"); c.width = 1920; c.height = 1080;
    E.renderFrame(c.getContext("2d"), S.doc, now(), { width: 1920, height: 1080, fit: "cover", images: await E.loadAssets(S.doc) });
    c.toBlob(b => { if (b && S) { downloadBlob(b, slug(S.nameInput.value) + ".png"); toast("Downloaded a picture of your theme."); } }, "image/png");
  }
  async function openThemeFile(file) {
    try {
      if (file.size > 40 * 1024 * 1024) throw new Error("That file is too big.");
      const d = E.sanitizeDoc(JSON.parse(await file.text()));
      if (S.dirty && S.doc.layers.length && !confirm("Open “" + (d.name || file.name) + "”? This replaces what’s on the canvas now.")) return;
      loadDoc(d, null);
      toast("Opened " + (d.name || "the theme") + ". Press Save to keep it.");
    } catch (err) { toast(err && err.message && !/JSON/.test(err.message) ? err.message : "That file isn’t a theme file.", "error"); }
  }
  function loadDoc(d, id) {
    S.doc = d; S.editingId = id; S.selected = null; S.nameInput.value = d.name || "";
    resetHistory(); renderSide(); selectPanel("select");
  }
  async function loadSaved(id) {
    if (S.dirty && S.doc.layers.length && !confirm("Open this saved theme? Changes you haven't saved will be lost.")) return;
    try { const rec = await E.db.get(id); if (!rec) throw new Error(); loadDoc(E.sanitizeDoc(rec.doc), rec.id); toast("Editing " + rec.name + "."); }
    catch (_) { toast("That theme couldn’t be opened.", "error"); }
  }
  async function save(asCopy) {
    const name = S.nameInput.value.trim();
    if (!name) { S.nameInput.classList.add("tm-need"); S.nameInput.focus(); toast("Give your theme a name first, then save.", "error"); return; }
    S.saveBtn.disabled = true;
    try {
      const copying = asCopy && S.editingId;
      const doc = currentDoc();
      if (copying) doc.name = (name + " copy").slice(0, 40);
      const cover = await E.makeCover(doc);
      const id = (!asCopy && S.editingId) || E.newId().replace(/[^a-z0-9]/gi, "");
      const rec = { id, name: doc.name, doc, cover, updatedAt: Date.now() };
      await E.db.save(rec);
      if (!S) return;
      S.editingId = rec.id; S.dirty = false;
      if (rec.name !== name) S.nameInput.value = rec.name;
      if (S.opts.onSaved) await S.opts.onSaved(rec);
      toast("Saved “" + rec.name + "”", "", { image: rec.cover, sub: "It’s in your list of themes now.", actions: S.opts.onUse ? [{ label: "Use it now", primary: true, run: () => { S.opts.onUse(rec.id); close(true); } }] : [] });
    } catch (err) {
      toast(/quota|space/i.test(String(err && (err.name + err.message))) ? "Not enough space on this device. Try smaller pictures." : "Your theme couldn’t be saved in this browser.", "error");
    } finally { if (S) S.saveBtn.disabled = false; }
  }

  // ---------- Preview on the real site ----------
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
    S.preview.esc = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endSitePreview(); } };
    document.addEventListener("keydown", S.preview.esc, true);
    back.focus();
  }
  function endSitePreview() {
    if (!S || !S.preview) return;
    S.preview.handle.stop(); S.preview.holder.remove(); S.preview.back.remove();
    document.removeEventListener("keydown", S.preview.esc, true);
    S.preview = null; S.root.style.display = "";
    document.body.classList.remove("tm-previewing");
    if (S.tryBtn) S.tryBtn.focus({ preventScroll: true });
  }

  // ---------- Quick tour ----------
  const TOUR = [
    [".tm-rail button", "Start fast", "Pick a starter theme to change, or start with a blank canvas."],
    [".tm-rail", "Add things", "Add shapes, scenery, moving effects, text, stickers and your own pictures. Use Draw to paint right on it."],
    [".tm-stage", "Edit on the canvas", "Click an item to select it. Drag to move it, pull a corner to resize it and drag the top dot to spin it."],
    [".tm-inspector", "Fine-tune", "Change the selected item's colors, glow and motion here. Layers lets you hide, lock and reorder everything."],
    [".tm-top .tm-btn.primary", "Save it", "Name your theme and save. It shows up in your list of themes, ready to use."]
  ];
  function startTour() {
    endTour(true);
    S.tour = { i: 0, ring: h("div", { class: "tm-tour-ring" }), card: h("div", { class: "tm-tour", role: "dialog", "aria-label": "Quick tour" }) };
    document.body.append(S.tour.ring, S.tour.card);
    S.tour.key = e => { if (!S || !S.tour) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endTour(); } };
    document.addEventListener("keydown", S.tour.key, true);
    S.tour.resize = () => tourStep(0);
    window.addEventListener("resize", S.tour.resize);
    tourStep(0);
  }
  function tourStep(d) {
    const T = S && S.tour; if (!T) return;
    T.i += d;
    if (T.i >= TOUR.length) { endTour(); return; }
    const [sel, title, text] = TOUR[T.i];
    const target = S.root.querySelector(sel); if (!target) { endTour(); return; }
    const r = target.getBoundingClientRect(), pad = 6;
    Object.assign(T.ring.style, { left: (r.left - pad) + "px", top: (r.top - pad) + "px", width: (r.width + pad * 2) + "px", height: (r.height + pad * 2) + "px" });
    const last = T.i === TOUR.length - 1;
    T.card.replaceChildren(h("h4", {}, title), h("p", {}, text), h("div", { class: "tm-tour-foot" },
      h("div", { class: "tm-dots" }, TOUR.map((_, k) => h("i", { class: k === T.i ? "on" : "" }))),
      h("div", {}, last ? "" : h("button", { class: "skip", type: "button", onclick: () => endTour() }, "Skip"), h("button", { class: "next", type: "button", onclick: () => tourStep(1) }, last ? "Got it" : "Next"))));
    const cw = 300, ch = T.card.offsetHeight || 150, vw = window.innerWidth, vh = window.innerHeight;
    let x, y;
    if (r.right + 16 + cw < vw && r.width < vw * 0.5) { x = r.right + 16; y = r.top + Math.min(40, r.height / 2 - ch / 2); }
    else if (r.left - 16 - cw > 0 && r.width < vw * 0.5) { x = r.left - 16 - cw; y = r.top; }
    else { x = r.left + r.width / 2 - cw / 2; y = r.bottom + 16 + ch < vh ? r.bottom + 16 : r.top + 16; }
    T.card.style.left = clamp(x, 12, vw - cw - 12) + "px"; T.card.style.top = clamp(y, 12, vh - ch - 12) + "px";
    T.card.querySelector(".next").focus({ preventScroll: true });
  }
  function endTour(restarting) {
    if (!S || !S.tour) return;
    S.tour.ring.remove(); S.tour.card.remove();
    document.removeEventListener("keydown", S.tour.key, true);
    window.removeEventListener("resize", S.tour.resize);
    S.tour = null;
    if (!restarting) try { localStorage.setItem(TOUR_KEY, "1"); } catch (_) {}
  }

  window.InaboxThemeMaker = { open, close: () => close(false) };
})();
