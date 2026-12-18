// InABox Games theme engine.
// Draws a "made" theme (from the Theme Maker) on a canvas, frame by frame, so it
// can be animated. Used by the Theme Maker editor, by the page background and to
// make cover pictures. Themes are plain JSON (format "inabox-theme"), saved in
// this browser's IndexedDB and downloadable as .inabox-theme.json files.
(function () {
  "use strict";
  if (window.InaboxThemeEngine) return;

  const SW = 1600, SH = 900; // the stage, in theme units (16:9)
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const num = (v, d, a, b) => { const n = Number(v); return Number.isFinite(n) ? clamp(n, a, b) : d; };
  const isColor = c => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
  const col = (c, d) => isColor(c) ? c : d;
  const rad = d => d * Math.PI / 180;
  const mod = (a, n) => ((a % n) + n) % n;
  const canFilter = (() => { try { return "filter" in document.createElement("canvas").getContext("2d"); } catch (_) { return false; } })();

  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hexToRgb(h) { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(h, a) { const [r, g, b] = hexToRgb(h); return "rgba(" + r + "," + g + "," + b + "," + a + ")"; }
  function mix(h1, h2, k) { const a = hexToRgb(h1), b = hexToRgb(h2); return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join(""); }

  // ---------- Catalogs (used by the editor's menus) ----------
  const SHAPES = [
    ["rect", "Rectangle"], ["ellipse", "Circle"], ["triangle", "Triangle"], ["diamond", "Diamond"], ["star", "Star"],
    ["polygon", "Hexagon"], ["heart", "Heart"], ["ring", "Ring"], ["line", "Line"], ["arrow", "Arrow"],
    ["cloud", "Cloud"], ["moon", "Moon"], ["lightning", "Lightning"], ["burst", "Burst"], ["cross", "Plus"]
  ];
  const SCENERY = [
    ["mountains", "Mountains"], ["hills", "Hills"], ["city", "City skyline"], ["pines", "Pine forest"], ["waves", "Ocean waves"],
    ["sun", "Sun"], ["planet", "Planet"], ["rainbow", "Rainbow"], ["castle", "Castle"], ["island", "Island"]
  ];
  const EFFECTS = [
    ["snow", "Snow", "#ffffff", "#cfe8ff"], ["rain", "Rain", "#9ec9ff", "#5f8fd8"], ["stars", "Twinkling stars", "#ffffff", "#ffe9a8"],
    ["sparkles", "Sparkles", "#fff6b0", "#ffffff"], ["fireflies", "Fireflies", "#d8ff6a", "#ffd23f"], ["bubbles", "Bubbles", "#bdf3ff", "#ffffff"],
    ["confetti", "Confetti", "#ff5c8a", "#3ee0c8"], ["matrix", "Code rain", "#38ff7a", "#d6ffe2"], ["shooting", "Shooting stars", "#ffffff", "#9fd5ff"],
    ["hearts", "Floating hearts", "#ff5c8a", "#ffb3c7"], ["notes", "Music notes", "#c9a6ff", "#7ee7ff"], ["embers", "Embers", "#ff9a3c", "#ffd23f"],
    ["flames", "Flames", "#ff6a1a", "#ffd23f"], ["petals", "Cherry petals", "#ffb7d0", "#ff8fb5"], ["leaves", "Autumn leaves", "#f08a24", "#c2371b"],
    ["aurora", "Aurora", "#3ef0a8", "#8a5cff"], ["grid", "Neon grid floor", "#ff3ec8", "#3ee8ff"], ["lava", "Lava lamp blobs", "#ff5a3c", "#ff3ec8"],
    ["lightning", "Lightning storm", "#dbe8ff", "#9fb8ff"], ["warp", "Warp speed", "#ffffff", "#9fd5ff"], ["clouds", "Drifting clouds", "#ffffff", "#dfe8f5"],
    ["bokeh", "Bokeh lights", "#ffcf6a", "#ff6ab4"], ["ripples", "Ripples", "#6ae0ff", "#ffffff"], ["fog", "Fog", "#c8d2e0", "#8090a8"]
  ];
  const ANIMS = [
    ["none", "None"], ["float", "Float up and down"], ["sway", "Sway"], ["spin", "Spin"], ["pulse", "Pulse"], ["bounce", "Bounce"],
    ["drift", "Drift across"], ["orbit", "Circle around"], ["wobble", "Wobble"], ["blink", "Blink"], ["rainbow", "Rainbow colors"], ["shake", "Shake"], ["zoom", "Zoom in and out"]
  ];
  const BRUSHES = [
    ["pen", "Pen"], ["marker", "Marker"], ["neon", "Neon"], ["spray", "Spray paint"], ["rainbow", "Rainbow"],
    ["calligraphy", "Calligraphy"], ["dots", "Dots"], ["chalk", "Chalk"], ["glitter", "Glitter"], ["eraser", "Eraser"]
  ];
  const FONTS = [
    ["system-ui, sans-serif", "Clean"], ["Impact, 'Arial Black', sans-serif", "Bold poster"], ["Georgia, serif", "Classic"],
    ["'Courier New', monospace", "Typewriter"], ["'Comic Sans MS', 'Comic Neue', cursive", "Comic"], ["'Trebuchet MS', sans-serif", "Rounded"],
    ["'Brush Script MT', 'Segoe Script', cursive", "Handwriting"], ["'Times New Roman', serif", "Book"], ["Verdana, sans-serif", "Wide"],
    ["'Lucida Console', monospace", "Pixel-ish"], ["fantasy", "Fantasy"]
  ];
  const BLENDS = [["source-over", "Normal"], ["lighter", "Glow (add)"], ["screen", "Screen"], ["multiply", "Multiply"], ["overlay", "Overlay"], ["soft-light", "Soft light"], ["difference", "Difference"]];
  const BG_TYPES = [["solid", "Solid color"], ["linear", "Gradient"], ["radial", "Radial glow"], ["conic", "Swirl"]];
  const BG_ANIMS = [["none", "Still"], ["rotate", "Turning"], ["hue", "Color cycle"], ["breathe", "Breathing"], ["slide", "Sliding colors"]];

  const shapeKinds = new Set([...SHAPES, ...SCENERY].map(s => s[0]));
  const effectKinds = new Set(EFFECTS.map(e => e[0]));
  const brushKinds = new Set(BRUSHES.map(b => b[0]));
  const animKinds = new Set(ANIMS.map(a => a[0]));
  const blendKinds = new Set(BLENDS.map(b => b[0]));

  // ---------- Documents ----------
  function blankDoc() {
    return { format: "inabox-theme", v: 1, name: "", bg: { type: "linear", colors: ["#0d1330", "#2a1550", "#0a2a3a"], angle: 160, animate: "none", speed: 1 }, panel: "#10172a", layers: [], assets: {} };
  }
  function baseLayer(type, extra) {
    return Object.assign({ id: newId(), type, name: "", x: SW / 2, y: SH / 2, scale: 1, rotation: 0, opacity: 1, blend: "source-over", glow: 0, glowColor: "", flipX: false, hidden: false, locked: false, anim: { type: "none", speed: 1, amount: 1 } }, extra || {});
  }
  function makeShape(shape, extra) {
    const scenery = SCENERY.some(s => s[0] === shape);
    const defaults = {
      mountains: { w: 1700, h: 380, y: 720, fill: "#3b4a6b", fill2: "#1c2440", fillMode: "gradient", seed: 7 },
      hills: { w: 1700, h: 300, y: 780, fill: "#2f6b4a", fill2: "#173826", fillMode: "gradient", seed: 3 },
      city: { w: 1700, h: 360, y: 730, fill: "#141a2e", fill2: "#ffd56a", fillMode: "solid", seed: 11 },
      pines: { w: 1700, h: 260, y: 790, fill: "#12311f", fill2: "#0a1f13", fillMode: "gradient", seed: 5 },
      waves: { w: 1700, h: 260, y: 790, fill: "#2a7fd4", fill2: "#0e3a78", fillMode: "gradient", seed: 2 },
      sun: { w: 300, h: 300, y: 330, fill: "#ffd23f", fill2: "#ff6a3c", fillMode: "gradient" },
      planet: { w: 260, h: 260, x: 1180, y: 260, fill: "#ff9a5a", fill2: "#7a3cff", fillMode: "gradient" },
      rainbow: { w: 900, h: 450, y: 560 },
      castle: { w: 520, h: 420, y: 650, fill: "#2b2f45", fill2: "#ffd56a", fillMode: "solid" },
      island: { w: 600, h: 260, y: 700, fill: "#e8c77a", fill2: "#2f8a4a", fillMode: "solid" }
    }[shape] || {};
    return baseLayer("shape", Object.assign({ name: (SHAPES.concat(SCENERY).find(s => s[0] === shape) || [0, shape])[1], shape, w: 260, h: 260, fill: "#3ee0c8", fill2: "#7a5cff", fillMode: "solid", stroke: "#ffffff", strokeWidth: 0, radius: 16, points: 5, seed: 1 }, defaults, extra || {}, { scenery }));
  }
  function makeText(text, extra) {
    return baseLayer("text", Object.assign({ name: String(text || "Hello!").split("\n")[0].slice(0, 30), text: text || "Hello!", font: FONTS[0][0], size: 110, weight: 800, color: "#ffffff", color2: "", stroke: "#000000", strokeWidth: 0, italic: false, letter: 0 }, extra || {}));
  }
  function makeSticker(emoji, extra) { return baseLayer("sticker", Object.assign({ name: "Sticker " + emoji, emoji, size: 150 }, extra || {})); }
  function makeEffect(effect, extra) {
    const e = EFFECTS.find(x => x[0] === effect) || EFFECTS[0];
    return baseLayer("effect", Object.assign({ name: e[1], effect: e[0], color: e[2], color2: e[3], density: 1, speed: 1, size: 1, seed: Math.floor(Math.random() * 1e6) }, extra || {}));
  }
  function makeDrawing() { return baseLayer("drawing", { name: "Drawing", strokes: [] }); }
  function makeImage(assetId, w, h, extra) { return baseLayer("image", Object.assign({ name: "Picture", asset: assetId, w, h, crop: "none", radius: 30 }, extra || {})); }

  // Cleans a theme read from a file or storage, so only known, safe values are kept.
  function sanitizeDoc(raw) {
    if (!raw || typeof raw !== "object" || raw.format !== "inabox-theme") throw new Error("This is not an InABox theme file.");
    const d = blankDoc();
    d.name = String(raw.name || "").slice(0, 40);
    const b = raw.bg || {};
    d.bg = { type: ["solid", "linear", "radial", "conic"].includes(b.type) ? b.type : "linear", colors: [0, 1, 2].map(i => col(b.colors && b.colors[i], d.bg.colors[i])), angle: num(b.angle, 160, -720, 720), animate: BG_ANIMS.some(a => a[0] === b.animate) ? b.animate : "none", speed: num(b.speed, 1, 0, 5) };
    d.panel = col(raw.panel, d.panel);
    const assets = raw.assets && typeof raw.assets === "object" ? raw.assets : {};
    Object.keys(assets).slice(0, 60).forEach(k => {
      const v = assets[k];
      if (/^[a-z0-9]{1,40}$/i.test(k) && typeof v === "string" && /^data:image\/(png|jpeg|webp|gif|avif|bmp|svg\+xml);base64,[a-z0-9+/=]+$/i.test(v) && v.length < 12e6) d.assets[k] = v;
    });
    let points = 0;
    (Array.isArray(raw.layers) ? raw.layers : []).slice(0, 300).forEach(L => {
      if (!L || typeof L !== "object") return;
      const common = {
        id: /^[a-z0-9]{1,40}$/i.test(L.id || "") ? L.id : newId(), name: String(L.name || "").slice(0, 40),
        x: num(L.x, SW / 2, -5000, 7000), y: num(L.y, SH / 2, -5000, 7000), scale: num(L.scale, 1, 0.02, 40), rotation: num(L.rotation, 0, -3600, 3600),
        opacity: num(L.opacity, 1, 0, 1), blend: blendKinds.has(L.blend) ? L.blend : "source-over", glow: num(L.glow, 0, 0, 120), glowColor: isColor(L.glowColor) ? L.glowColor : "",
        flipX: L.flipX === true, hidden: L.hidden === true, locked: L.locked === true,
        anim: { type: animKinds.has(L.anim && L.anim.type) ? L.anim.type : "none", speed: num(L.anim && L.anim.speed, 1, 0, 6), amount: num(L.anim && L.anim.amount, 1, 0, 6) }
      };
      let layer = null;
      if (L.type === "shape" && shapeKinds.has(L.shape)) layer = makeShape(L.shape, { w: num(L.w, 200, 1, 8000), h: num(L.h, 200, 1, 8000), fill: col(L.fill, "#3ee0c8"), fill2: col(L.fill2, "#7a5cff"), fillMode: ["solid", "gradient", "none"].includes(L.fillMode) ? L.fillMode : "solid", stroke: col(L.stroke, "#ffffff"), strokeWidth: num(L.strokeWidth, 0, 0, 200), radius: num(L.radius, 16, 0, 2000), points: Math.round(num(L.points, 5, 3, 24)), seed: Math.round(num(L.seed, 1, 0, 1e6)) });
      else if (L.type === "text") layer = makeText(String(L.text || "").slice(0, 400), { font: FONTS.some(f => f[0] === L.font) ? L.font : FONTS[0][0], size: num(L.size, 100, 4, 2000), weight: [400, 600, 800, 900].includes(L.weight) ? L.weight : 800, color: col(L.color, "#ffffff"), color2: isColor(L.color2) ? L.color2 : "", stroke: col(L.stroke, "#000000"), strokeWidth: num(L.strokeWidth, 0, 0, 100), italic: L.italic === true, letter: num(L.letter, 0, -20, 100) });
      else if (L.type === "sticker") layer = makeSticker(String(L.emoji || "⭐").slice(0, 16), { size: num(L.size, 150, 4, 3000) });
      else if (L.type === "effect" && effectKinds.has(L.effect)) layer = makeEffect(L.effect, { color: col(L.color, "#ffffff"), color2: col(L.color2, "#ffffff"), density: num(L.density, 1, 0.05, 4), speed: num(L.speed, 1, 0, 5), size: num(L.size, 1, 0.1, 5), seed: Math.round(num(L.seed, 1, 0, 1e7)) });
      else if (L.type === "image" && d.assets[L.asset]) layer = makeImage(L.asset, num(L.w, 400, 1, 10000), num(L.h, 300, 1, 10000), { crop: ["none", "round", "circle"].includes(L.crop) ? L.crop : "none", radius: num(L.radius, 30, 0, 2000) });
      else if (L.type === "drawing") {
        layer = makeDrawing();
        layer.strokes = (Array.isArray(L.strokes) ? L.strokes : []).slice(0, 5000).map(s => {
          if (!s || !brushKinds.has(s.tool) || !Array.isArray(s.pts)) return null;
          const pts = s.pts.slice(0, 40000).map(v => num(v, 0, -20000, 20000));
          points += pts.length; if (points > 2e6) return null;
          return { tool: s.tool, color: col(s.color, "#ffffff"), size: num(s.size, 8, 0.5, 400), opacity: num(s.opacity, 1, 0.02, 1), pts };
        }).filter(Boolean);
      }
      if (layer) { Object.assign(layer, common, { type: layer.type }); d.layers.push(layer); }
    });
    return d;
  }

  // ---------- Animation ----------
  function animState(L, t) {
    const a = L.anim || {}, s = a.speed == null ? 1 : a.speed, k = a.amount == null ? 1 : a.amount;
    const o = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, hue: 0, x: null };
    const ph = (L.id ? (parseInt(L.id.slice(-4), 36) || 0) % 100 : 0) / 16; // spreads layers so they don't move in sync
    switch (a.type) {
      case "float": o.dy = Math.sin(t * s * 1.6 + ph) * 22 * k; break;
      case "sway": o.rot = Math.sin(t * s * 1.4 + ph) * 12 * k; break;
      case "spin": o.rot = t * s * 50 * k; break;
      case "pulse": { const p = 1 + Math.sin(t * s * 3 + ph) * 0.09 * k; o.sx = o.sy = p; break; }
      case "bounce": o.dy = -Math.abs(Math.sin(t * s * 2.4 + ph)) * 45 * k; break;
      case "drift": { const span = SW + 800; o.x = mod(L.x + 400 + t * s * 70 * k, span) - 400; break; }
      case "orbit": o.dx = Math.cos(t * s * 1.2 + ph) * 70 * k; o.dy = Math.sin(t * s * 1.2 + ph) * 70 * k; break;
      case "wobble": o.sx = 1 + Math.sin(t * s * 5 + ph) * 0.07 * k; o.sy = 1 - Math.sin(t * s * 5 + ph) * 0.07 * k; break;
      case "blink": o.alpha = 0.55 + 0.45 * Math.sin(t * s * 3.2 + ph); break;
      case "rainbow": o.hue = mod(t * s * 80 * k, 360); break;
      case "shake": o.dx = Math.sin(t * s * 41 + ph) * 4 * k; o.dy = Math.cos(t * s * 37 + ph) * 4 * k; o.rot = Math.sin(t * s * 29) * 2 * k; break;
      case "zoom": { const p = 1 + Math.sin(t * s * 1.3 + ph) * 0.22 * k; o.sx = o.sy = p; break; }
    }
    return o;
  }
  // The layer's placement (without animation, unless t is given) as a matrix in stage units.
  function layerMatrix(L, t) {
    const a = t == null ? { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, x: null } : animState(L, t);
    const m = new DOMMatrix();
    m.translateSelf((a.x != null ? a.x : L.x) + a.dx, L.y + a.dy);
    m.rotateSelf(L.rotation + a.rot);
    m.scaleSelf(L.scale * a.sx * (L.flipX ? -1 : 1), L.scale * a.sy);
    return m;
  }

  // ---------- Background ----------
  function bgFill(ctx, bg, t, view) {
    const c = bg.colors, s = bg.speed == null ? 1 : bg.speed, anim = bg.animate;
    ctx.save();
    if (anim === "hue" && canFilter) ctx.filter = "hue-rotate(" + mod(t * s * 25, 360) + "deg)";
    let fill = c[0];
    const cx = SW / 2, cy = SH / 2, R = Math.hypot(view.w, view.h) / 2 + 40;
    if (bg.type === "linear") {
      const ang = rad(bg.angle + (anim === "rotate" ? t * s * 18 : 0));
      const dx = Math.sin(ang) * R, dy = -Math.cos(ang) * R;
      const g = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
      if (anim === "slide") {
        const sh = mod(t * s * 0.08, 1);
        const stops = [c[0], c[1], c[2], c[1], c[0]];
        for (let i = 0; i <= 8; i++) { const p = i / 8; const v = mod(p + sh, 1) * 4; const k = Math.floor(v); g.addColorStop(p, mix(stops[k], stops[Math.min(4, k + 1)], v - k)); }
      } else { g.addColorStop(0, c[0]); g.addColorStop(0.5, c[1]); g.addColorStop(1, c[2]); }
      fill = g;
    } else if (bg.type === "radial") {
      const br = anim === "breathe" ? 1 + Math.sin(t * s * 1.2) * 0.18 : 1;
      const ox = anim === "rotate" ? Math.cos(t * s * 0.5) * 220 : 0, oy = anim === "rotate" ? Math.sin(t * s * 0.5) * 120 : 0;
      const g = ctx.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, R * br);
      g.addColorStop(0, c[0]); g.addColorStop(0.55, c[1]); g.addColorStop(1, c[2]);
      fill = g;
    } else if (bg.type === "conic" && ctx.createConicGradient) {
      const g = ctx.createConicGradient(rad(bg.angle + (anim === "rotate" || anim === "slide" ? t * s * 25 : 0)), cx, cy);
      g.addColorStop(0, c[0]); g.addColorStop(0.33, c[1]); g.addColorStop(0.66, c[2]); g.addColorStop(1, c[0]);
      fill = g;
    }
    ctx.fillStyle = fill;
    ctx.fillRect(view.x - 2, view.y - 2, view.w + 4, view.h + 4);
    if (anim === "breathe" && bg.type !== "radial") { ctx.fillStyle = "rgba(255,255,255," + (0.04 + 0.04 * Math.sin(t * s * 1.2)) + ")"; ctx.fillRect(view.x, view.y, view.w, view.h); }
    ctx.restore();
  }
  function bgCss(doc) {
    const b = doc.bg, c = b.colors;
    if (b.type === "solid") return c[0];
    if (b.type === "radial") return "radial-gradient(circle at 50% 50%," + c[0] + "," + c[1] + " 55%," + c[2] + ")";
    if (b.type === "conic") return "conic-gradient(from " + b.angle + "deg," + c[0] + "," + c[1] + "," + c[2] + "," + c[0] + ")";
    return "linear-gradient(" + b.angle + "deg," + c[0] + "," + c[1] + "," + c[2] + ")";
  }
  function pageColors(doc) {
    const c = doc.bg.colors;
    return { page: bgCss(doc), panel: rgba(doc.panel || "#10172a", 0.92), hero: "linear-gradient(115deg," + mix(c[0], "#000000", 0.2) + "," + c[1] + "," + c[2] + ")" };
  }

  // ---------- Shapes ----------
  function starPath(ctx, n, ro, ri) {
    for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro, a = i * Math.PI / n - Math.PI / 2; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath();
  }
  function shapeFill(ctx, L, hw, hh) {
    if (L.fillMode === "gradient") { const g = ctx.createLinearGradient(0, -hh, 0, hh); g.addColorStop(0, L.fill); g.addColorStop(1, L.fill2); return g; }
    return L.fill;
  }
  function paint(ctx, L, hw, hh, rule) {
    if (L.fillMode !== "none") { ctx.fillStyle = shapeFill(ctx, L, hw, hh); ctx.fill(rule || "nonzero"); }
    if (L.strokeWidth > 0) { ctx.shadowBlur = 0; ctx.lineWidth = L.strokeWidth; ctx.strokeStyle = L.stroke; ctx.lineJoin = "round"; ctx.stroke(); }
  }
  function drawShape(ctx, L, t) {
    const w = L.w, h = L.h, hw = w / 2, hh = h / 2;
    ctx.beginPath();
    switch (L.shape) {
      case "rect": if (ctx.roundRect) ctx.roundRect(-hw, -hh, w, h, Math.min(L.radius, hw, hh)); else ctx.rect(-hw, -hh, w, h); paint(ctx, L, hw, hh); break;
      case "ellipse": ctx.ellipse(0, 0, hw, hh, 0, 0, TAU); paint(ctx, L, hw, hh); break;
      case "triangle": ctx.moveTo(0, -hh); ctx.lineTo(hw, hh); ctx.lineTo(-hw, hh); ctx.closePath(); paint(ctx, L, hw, hh); break;
      case "diamond": ctx.moveTo(0, -hh); ctx.lineTo(hw, 0); ctx.lineTo(0, hh); ctx.lineTo(-hw, 0); ctx.closePath(); paint(ctx, L, hw, hh); break;
      case "star": ctx.save(); ctx.scale(hw / 100, hh / 100); starPath(ctx, L.points || 5, 100, 44); ctx.restore(); paint(ctx, L, hw, hh); break;
      case "burst": ctx.save(); ctx.scale(hw / 100, hh / 100); starPath(ctx, Math.max(8, L.points * 2), 100, 72); ctx.restore(); paint(ctx, L, hw, hh); break;
      case "polygon": { const n = L.points < 3 ? 6 : L.points === 5 ? 6 : L.points; for (let i = 0; i < n; i++) { const a = i * TAU / n - Math.PI / 2; i ? ctx.lineTo(Math.cos(a) * hw, Math.sin(a) * hh) : ctx.moveTo(Math.cos(a) * hw, Math.sin(a) * hh); } ctx.closePath(); paint(ctx, L, hw, hh); break; }
      case "heart": ctx.moveTo(0, hh * 0.85); ctx.bezierCurveTo(-hw * 1.25, -hh * 0.05, -hw * 0.55, -hh * 1.05, 0, -hh * 0.42); ctx.bezierCurveTo(hw * 0.55, -hh * 1.05, hw * 1.25, -hh * 0.05, 0, hh * 0.85); ctx.closePath(); paint(ctx, L, hw, hh); break;
      case "ring": ctx.ellipse(0, 0, hw, hh, 0, 0, TAU); ctx.moveTo(hw * 0.62, 0); ctx.ellipse(0, 0, hw * 0.62, hh * 0.62, 0, 0, TAU, true); paint(ctx, L, hw, hh, "evenodd"); break;
      case "cross": { const a = hw / 3, b = hh / 3; ctx.moveTo(-a, -hh); ctx.lineTo(a, -hh); ctx.lineTo(a, -b); ctx.lineTo(hw, -b); ctx.lineTo(hw, b); ctx.lineTo(a, b); ctx.lineTo(a, hh); ctx.lineTo(-a, hh); ctx.lineTo(-a, b); ctx.lineTo(-hw, b); ctx.lineTo(-hw, -b); ctx.lineTo(-a, -b); ctx.closePath(); paint(ctx, L, hw, hh); break; }
      case "line": ctx.moveTo(-hw, 0); ctx.lineTo(hw, 0); ctx.lineCap = "round"; ctx.lineWidth = Math.max(2, L.strokeWidth || Math.min(h, 24)); ctx.strokeStyle = L.fillMode === "none" ? L.stroke : L.fill; ctx.stroke(); break;
      case "arrow": ctx.moveTo(-hw, -hh * 0.3); ctx.lineTo(hw * 0.2, -hh * 0.3); ctx.lineTo(hw * 0.2, -hh); ctx.lineTo(hw, 0); ctx.lineTo(hw * 0.2, hh); ctx.lineTo(hw * 0.2, hh * 0.3); ctx.lineTo(-hw, hh * 0.3); ctx.closePath(); paint(ctx, L, hw, hh); break;
      case "lightning": ctx.moveTo(hw * 0.2, -hh); ctx.lineTo(-hw * 0.7, hh * 0.15); ctx.lineTo(-hw * 0.05, hh * 0.15); ctx.lineTo(-hw * 0.3, hh); ctx.lineTo(hw * 0.75, -hh * 0.2); ctx.lineTo(hw * 0.05, -hh * 0.2); ctx.closePath(); paint(ctx, L, hw, hh); break;
      case "cloud": [[-0.5, 0.15, 0.42], [-0.12, -0.2, 0.55], [0.35, -0.05, 0.45], [0.6, 0.25, 0.3], [0, 0.3, 0.45]].forEach(([x, y, r]) => { ctx.moveTo(x * hw + r * hh, y * hh); ctx.ellipse(x * hw, y * hh, r * hh, r * hh, 0, 0, TAU); }); paint(ctx, L, hw, hh); break;
      case "moon": { const r = Math.min(hw, hh); ctx.save(); ctx.arc(0, 0, r, 0, TAU); ctx.clip(); ctx.beginPath(); ctx.rect(-r - 2, -r - 2, r * 2 + 4, r * 2 + 4); ctx.arc(r * 0.45, -r * 0.22, r * 0.86, 0, TAU); ctx.fillStyle = shapeFill(ctx, L, hw, hh); ctx.fill("evenodd"); ctx.restore(); break; }
      case "sun": {
        const r = Math.min(hw, hh) * 0.62, rays = 14, spin = t * 0.15;
        ctx.save(); ctx.globalAlpha *= 0.85;
        for (let i = 0; i < rays; i++) { const a = i * TAU / rays + spin; ctx.moveTo(Math.cos(a - 0.09) * r * 1.12, Math.sin(a - 0.09) * r * 1.12); ctx.lineTo(Math.cos(a) * Math.min(hw, hh), Math.sin(a) * Math.min(hw, hh)); ctx.lineTo(Math.cos(a + 0.09) * r * 1.12, Math.sin(a + 0.09) * r * 1.12); }
        ctx.fillStyle = L.fill2; ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); const g = ctx.createRadialGradient(0, -r * 0.3, r * 0.1, 0, 0, r); g.addColorStop(0, "#fffbe0"); g.addColorStop(0.35, L.fill); g.addColorStop(1, L.fill2); ctx.fillStyle = g; ctx.fill();
        break;
      }
      case "planet": {
        const r = Math.min(hw, hh) * 0.6;
        const ring = (front) => { ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.42, rad(-14), front ? 0 : Math.PI, front ? Math.PI : TAU); ctx.lineWidth = r * 0.16; ctx.strokeStyle = rgba(L.fill2, 0.85); ctx.shadowBlur = 0; ctx.stroke(); ctx.restore(); };
        ring(false);
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); const g = ctx.createLinearGradient(-r, -r, r, r); g.addColorStop(0, L.fill); g.addColorStop(1, L.fill2); ctx.fillStyle = g; ctx.fill();
        ctx.save(); ctx.clip(); ctx.globalAlpha *= 0.18; ctx.fillStyle = "#ffffff"; for (let i = -2; i <= 2; i++) ctx.fillRect(-r, i * r * 0.32 - r * 0.05, r * 2, r * 0.1); ctx.restore();
        ring(true);
        break;
      }
      case "rainbow": {
        const cols = ["#ff4d4d", "#ff9a3c", "#ffe14d", "#4ddc6a", "#3ea8ff", "#7a5cff", "#c05cff"], bw = hh / 10;
        ctx.lineWidth = bw + 1;
        cols.forEach((c, i) => { ctx.beginPath(); ctx.ellipse(0, hh, hw - i * bw - bw / 2, hh * 2 - i * bw * 2 - bw, 0, Math.PI, TAU); ctx.strokeStyle = c; ctx.stroke(); });
        break;
      }
      case "mountains": case "hills": case "pines": case "city": case "waves": case "castle": case "island":
        drawScenery(ctx, L, t, hw, hh); break;
    }
  }
  function drawScenery(ctx, L, t, hw, hh) {
    const r = rng(L.seed || 1);
    if (L.shape === "mountains") {
      ctx.moveTo(-hw, hh); let x = -hw; const peaks = [];
      ctx.lineTo(-hw, hh * 0.2);
      while (x < hw) { const w = 80 + r() * 200, top = -hh + r() * hh * 0.9; peaks.push([x + w / 2, top, w]); ctx.lineTo(x + w / 2, top); ctx.lineTo(x + w, hh * (0.05 + r() * 0.4)); x += w; }
      ctx.lineTo(hw, hh); ctx.closePath(); paint(ctx, L, hw, hh);
      ctx.save(); ctx.shadowBlur = 0; ctx.fillStyle = "rgba(255,255,255,.82)";
      peaks.forEach(([px, py, w]) => { if (py < -hh * 0.45) { const s = w * 0.16; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + s, py + s * 1.1); ctx.lineTo(px + s * 0.3, py + s * 0.8); ctx.lineTo(px - s * 0.2, py + s * 1.2); ctx.lineTo(px - s, py + s * 1.1); ctx.closePath(); ctx.fill(); } });
      ctx.restore();
    } else if (L.shape === "hills") {
      ctx.moveTo(-hw, hh); const n = 5, ph = r() * 6;
      for (let i = 0; i <= 80; i++) { const x = -hw + i / 80 * hw * 2; const y = -hh * 0.2 + Math.sin(i / 80 * Math.PI * n * 0.5 + ph) * hh * 0.45 + Math.sin(i / 80 * Math.PI * 3.3 + ph * 2) * hh * 0.25; ctx.lineTo(x, y); }
      ctx.lineTo(hw, hh); ctx.closePath(); paint(ctx, L, hw, hh);
    } else if (L.shape === "pines") {
      let x = -hw - 30;
      while (x < hw + 30) { const th = hh * (0.9 + r() * 1.1), tw = th * 0.42; const base = hh; ctx.moveTo(x, base - th); ctx.lineTo(x + tw / 2, base - th * 0.55); ctx.lineTo(x + tw * 0.28, base - th * 0.55); ctx.lineTo(x + tw * 0.62, base - th * 0.15); ctx.lineTo(x - tw * 0.62, base - th * 0.15); ctx.lineTo(x - tw * 0.28, base - th * 0.55); ctx.lineTo(x - tw / 2, base - th * 0.55); ctx.closePath(); x += tw * (0.45 + r() * 0.5); }
      ctx.rect(-hw - 40, hh * 0.86, hw * 2 + 80, hh * 0.14 + 2);
      paint(ctx, L, hw, hh);
    } else if (L.shape === "city") {
      let x = -hw; const blocks = [];
      while (x < hw) { const w = 40 + r() * 90, h = hh * 0.4 + r() * hh * 1.55; blocks.push([x, w, h]); ctx.rect(x, hh - h, w + 1, h); x += w; }
      paint(ctx, L, hw, hh);
      ctx.save(); ctx.shadowBlur = 0; ctx.fillStyle = L.fill2;
      blocks.forEach(([bx, bw, bh], bi) => {
        for (let wy = hh - bh + 14; wy < hh - 16; wy += 22) for (let wx = bx + 8; wx < bx + bw - 10; wx += 16) {
          const seed = (bi * 131 + Math.round(wx) * 7 + Math.round(wy) * 3) % 97, on = seed % 3 === 0;
          const flick = seed % 11 === 0 ? (Math.sin(t * (0.6 + seed % 5 * 0.3) + seed) > 0) : true;
          if (on && flick) ctx.fillRect(wx, wy, 7, 10);
        }
      });
      ctx.restore();
    } else if (L.shape === "waves") {
      for (let k = 0; k < 3; k++) {
        ctx.beginPath(); const yb = -hh + k * hh * 0.55, amp = hh * 0.13, sp = 1 + k * 0.4;
        ctx.moveTo(-hw, hh);
        for (let i = 0; i <= 90; i++) { const x = -hw + i / 90 * hw * 2; ctx.lineTo(x, yb + Math.sin(x * 0.012 + t * sp + k * 1.7) * amp + Math.sin(x * 0.025 - t * sp * 0.7 + k) * amp * 0.4); }
        ctx.lineTo(hw, hh); ctx.closePath();
        ctx.save(); ctx.globalAlpha *= 0.55 + k * 0.22; ctx.fillStyle = k === 2 ? L.fill2 : mix(L.fill, L.fill2, k * 0.4); ctx.fill(); ctx.restore();
      }
    } else if (L.shape === "castle") {
      const body = (x, w, h, teeth) => { ctx.moveTo(x, hh); ctx.lineTo(x, hh - h); const tw = w / (teeth * 2 - 1); for (let i = 0; i < teeth * 2 - 1; i++) { const up = i % 2 === 0; ctx.lineTo(x + i * tw, hh - h - (up ? tw * 0.8 : 0)); ctx.lineTo(x + (i + 1) * tw, hh - h - (up ? tw * 0.8 : 0)); } ctx.lineTo(x + w, hh); ctx.closePath(); };
      body(-hw, hw * 0.42, hh * 1.5, 3); body(hw * 0.58, hw * 0.42, hh * 1.5, 3); body(-hw * 0.6, hw * 1.2, hh * 1.0, 5);
      ctx.moveTo(-hw * 0.18, -hh * 0.5); body(-hw * 0.18, hw * 0.36, hh * 1.9, 3);
      paint(ctx, L, hw, hh);
      ctx.save(); ctx.shadowBlur = 0; ctx.fillStyle = L.fill2;
      [[-hw * 0.8, -hh * 0.2], [hw * 0.78, -hh * 0.2], [0, -hh * 0.7], [-hw * 0.35, hh * 0.25], [hw * 0.35, hh * 0.25]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(x, y, hw * 0.035, hh * 0.09, 0, Math.PI, TAU); ctx.lineTo(x + hw * 0.035, y + hh * 0.1); ctx.lineTo(x - hw * 0.035, y + hh * 0.1); ctx.fill(); });
      ctx.fillStyle = "#1a1208"; ctx.beginPath(); ctx.ellipse(0, hh * 0.78, hw * 0.1, hh * 0.2, 0, Math.PI, TAU); ctx.lineTo(hw * 0.1, hh); ctx.lineTo(-hw * 0.1, hh); ctx.fill();
      ctx.restore();
    } else if (L.shape === "island") {
      ctx.ellipse(0, hh * 0.55, hw, hh * 0.35, 0, Math.PI, TAU); ctx.closePath(); ctx.fillStyle = L.fill; ctx.fill();
      ctx.save(); ctx.shadowBlur = 0; ctx.translate(-hw * 0.1, hh * 0.25);
      const sway = Math.sin(t * 1.2) * 0.05;
      ctx.rotate(sway); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(10, -hh * 0.6, 30, -hh * 1.15); ctx.lineTo(42, -hh * 1.12); ctx.quadraticCurveTo(22, -hh * 0.6, 10, 0); ctx.closePath(); ctx.fillStyle = "#7a4a22"; ctx.fill();
      ctx.translate(36, -hh * 1.14); ctx.fillStyle = L.fill2;
      for (let i = 0; i < 6; i++) { ctx.save(); ctx.rotate(i * TAU / 6 + 0.3 + Math.sin(t * 1.5 + i) * 0.04); ctx.beginPath(); ctx.ellipse(hw * 0.22, 0, hw * 0.24, hh * 0.08, 0.25, 0, TAU); ctx.fill(); ctx.restore(); }
      ctx.restore();
    }
  }

  // ---------- Drawings (freehand strokes) ----------
  const drawCache = new WeakMap();
  function strokeBounds(strokes) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    strokes.forEach(s => { const p = s.pts, pad = s.size * (s.tool === "neon" ? 2.2 : s.tool === "spray" || s.tool === "glitter" ? 1.4 : 1) + 4; for (let i = 0; i < p.length; i += 2) { if (p[i] - pad < x0) x0 = p[i] - pad; if (p[i] + pad > x1) x1 = p[i] + pad; if (p[i + 1] - pad < y0) y0 = p[i + 1] - pad; if (p[i + 1] + pad > y1) y1 = p[i + 1] + pad; } });
    return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function renderStroke(ctx, s) {
    const p = s.pts; if (!p.length) return;
    ctx.save(); ctx.globalAlpha = s.opacity; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const path = () => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); if (p.length === 2) ctx.lineTo(p[0] + 0.01, p[1]); for (let i = 2; i < p.length; i += 2) { const mx = (p[i - 2] + p[i]) / 2, my = (p[i - 1] + p[i + 1]) / 2; ctx.quadraticCurveTo(p[i - 2], p[i - 1], mx, my); } if (p.length > 2) ctx.lineTo(p[p.length - 2], p[p.length - 1]); };
    switch (s.tool) {
      case "eraser": ctx.globalCompositeOperation = "destination-out"; ctx.globalAlpha = 1; path(); ctx.lineWidth = s.size; ctx.strokeStyle = "#000"; ctx.stroke(); break;
      case "marker": ctx.globalAlpha = s.opacity * 0.55; ctx.lineCap = "square"; path(); ctx.lineWidth = s.size * 1.6; ctx.strokeStyle = s.color; ctx.stroke(); break;
      case "neon": path(); ctx.shadowColor = s.color; ctx.shadowBlur = s.size * 2; ctx.lineWidth = s.size; ctx.strokeStyle = s.color; ctx.stroke(); ctx.shadowBlur = 0; ctx.lineWidth = Math.max(1, s.size * 0.35); ctx.strokeStyle = "#ffffff"; ctx.stroke(); break;
      case "spray": case "glitter": {
        ctx.fillStyle = s.color;
        for (let i = 0; i < p.length; i += 2) {
          const r = s.tool === "glitter" ? (1 + (i * 7 % 5) * 0.5) * Math.max(1, s.size / 12) : Math.max(0.8, s.size / 14);
          if (s.tool === "glitter") ctx.fillStyle = (i / 2) % 4 === 0 ? "#ffffff" : s.color;
          ctx.beginPath(); ctx.arc(p[i], p[i + 1], r, 0, TAU); ctx.fill();
        }
        break;
      }
      case "rainbow": for (let i = 2; i < p.length; i += 2) { ctx.beginPath(); ctx.moveTo(p[i - 2], p[i - 1]); ctx.lineTo(p[i], p[i + 1]); ctx.lineWidth = s.size; ctx.strokeStyle = "hsl(" + ((i * 4) % 360) + ",95%,60%)"; ctx.stroke(); } if (p.length === 2) { ctx.fillStyle = "hsl(0,95%,60%)"; ctx.beginPath(); ctx.arc(p[0], p[1], s.size / 2, 0, TAU); ctx.fill(); } break;
      case "calligraphy": ctx.fillStyle = s.color; for (let i = 2; i < p.length; i += 2) { const nib = s.size * 0.5; ctx.beginPath(); ctx.moveTo(p[i - 2] - nib, p[i - 1] + nib); ctx.lineTo(p[i - 2] + nib, p[i - 1] - nib); ctx.lineTo(p[i] + nib, p[i + 1] - nib); ctx.lineTo(p[i] - nib, p[i + 1] + nib); ctx.closePath(); ctx.fill(); } break;
      case "dots": { ctx.fillStyle = s.color; let acc = 0; for (let i = 0; i < p.length; i += 2) { if (i) acc += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); if (i === 0 || acc >= s.size * 1.6) { acc = 0; ctx.beginPath(); ctx.arc(p[i], p[i + 1], s.size / 2, 0, TAU); ctx.fill(); } } break; }
      case "chalk": { const r = rng(p.length * 13 + Math.round(p[0])); ctx.strokeStyle = s.color; for (let k = 0; k < 3; k++) { ctx.globalAlpha = s.opacity * 0.45; ctx.beginPath(); for (let i = 0; i < p.length; i += 2) { const jx = (r() - 0.5) * s.size * 0.5, jy = (r() - 0.5) * s.size * 0.5; i ? ctx.lineTo(p[i] + jx, p[i + 1] + jy) : ctx.moveTo(p[i] + jx, p[i + 1] + jy); } ctx.lineWidth = s.size * 0.5; ctx.stroke(); } break; }
      default: path(); ctx.lineWidth = s.size; ctx.strokeStyle = s.color; ctx.stroke();
    }
    ctx.restore();
  }
  function drawingCanvas(L) {
    const pts = L.strokes.reduce((n, s) => n + s.pts.length, 0);
    const key = L.strokes.length + ":" + pts;
    const hit = drawCache.get(L);
    if (hit && hit.key === key && hit.strokes === L.strokes) return hit;
    const b = strokeBounds(L.strokes);
    if (!b) { const e = { key, strokes: L.strokes, canvas: null, b: null }; drawCache.set(L, e); return e; }
    const q = Math.min(1.5, 4096 / Math.max(b.w, b.h));
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(b.w * q)); c.height = Math.max(1, Math.ceil(b.h * q));
    const x = c.getContext("2d"); x.scale(q, q); x.translate(-b.x, -b.y);
    L.strokes.forEach(s => renderStroke(x, s));
    const e = { key, strokes: L.strokes, canvas: c, b };
    drawCache.set(L, e); return e;
  }

  // ---------- Effects (stateless: positions are worked out from the time) ----------
  const partCache = new WeakMap();
  function parts(L, n, fields) {
    const key = L.effect + ":" + n + ":" + L.seed;
    const hit = partCache.get(L); if (hit && hit.key === key) return hit.list;
    const r = rng(L.seed || 1), list = [];
    for (let i = 0; i < n; i++) { const p = []; for (let k = 0; k < fields; k++) p.push(r()); list.push(p); }
    partCache.set(L, { key, list }); return list;
  }
  const spriteCache = new Map();
  function glowSprite(color, soft) {
    const k = color + (soft ? "s" : "");
    let c = spriteCache.get(k); if (c) return c;
    c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (soft) { g.addColorStop(0, rgba(color, 0.55)); g.addColorStop(0.5, rgba(color, 0.22)); g.addColorStop(1, rgba(color, 0)); }
    else { g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.18, rgba(color, 0.95)); g.addColorStop(0.45, rgba(color, 0.3)); g.addColorStop(1, rgba(color, 0)); }
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    if (spriteCache.size > 80) spriteCache.clear();
    spriteCache.set(k, c); return c;
  }
  function cloudSprite(color) {
    const k = "cloud" + color; let c = spriteCache.get(k); if (c) return c;
    c = document.createElement("canvas"); c.width = 320; c.height = 140; const x = c.getContext("2d");
    if (canFilter) x.filter = "blur(10px)";
    x.fillStyle = rgba(color, 0.85);
    [[90, 85, 50], [150, 65, 62], [215, 80, 48], [120, 100, 40], [190, 100, 44], [250, 95, 32]].forEach(([cx, cy, r]) => { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); });
    spriteCache.set(k, c); return c;
  }
  function drawEffect(ctx, L, t, view) {
    const vx = view.x, vy = view.y, vw = view.w, vh = view.h, sp = L.speed, sz = L.size, d = L.density;
    const N = base => Math.max(1, Math.round(base * d * Math.max(0.6, vw * vh / (SW * SH))));
    switch (L.effect) {
      case "snow": { const P = parts(L, N(160), 5); ctx.fillStyle = L.color; ctx.beginPath(); P.forEach(p => { const r = (0.8 + p[4] * 3) * sz, x = vx + mod(p[0] * vw + Math.sin(t * 0.8 * sp + p[2] * 6) * 30, vw), y = vy + mod(p[1] * vh + t * (25 + p[3] * 55) * sp * (0.5 + p[4]), vh + 20) - 10; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }); ctx.fill(); break; }
      case "rain": { const P = parts(L, N(220), 4); ctx.strokeStyle = L.color; ctx.lineWidth = 1.4 * sz; ctx.globalAlpha *= 0.7; ctx.beginPath(); P.forEach(p => { const len = (14 + p[2] * 22) * sz, y = vy + mod(p[1] * vh + t * (700 + p[3] * 400) * sp, vh + 60) - 30, x = vx + mod(p[0] * vw - (y - vy) * 0.18, vw); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.18, y - len); }); ctx.stroke(); break; }
      case "stars": { const P = parts(L, N(220), 5); P.forEach(p => { const a = 0.25 + 0.75 * Math.abs(Math.sin(t * sp * (0.4 + p[2] * 2) + p[3] * 6)), r = (0.5 + p[4] * p[4] * 2.2) * sz, x = vx + p[0] * vw, y = vy + p[1] * vh; ctx.globalAlpha = a * L.opacity; ctx.fillStyle = p[3] > 0.85 ? L.color2 : L.color; ctx.fillRect(x - r, y - r, r * 2, r * 2); if (p[4] > 0.92) { ctx.fillRect(x - r * 4, y - 0.5, r * 8, 1); ctx.fillRect(x - 0.5, y - r * 4, 1, r * 8); } }); break; }
      case "sparkles": { const P = parts(L, N(40), 5); ctx.fillStyle = L.color; P.forEach(p => { const ph = mod(t * sp * (0.3 + p[2] * 0.5) + p[3], 1), s = Math.sin(ph * Math.PI) * (6 + p[4] * 16) * sz; if (s < 0.3) return; const x = vx + p[0] * vw, y = vy + p[1] * vh; ctx.save(); ctx.translate(x, y); ctx.rotate(ph * 2); ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(0, 0, s, 0); ctx.quadraticCurveTo(0, 0, 0, s); ctx.quadraticCurveTo(0, 0, -s, 0); ctx.quadraticCurveTo(0, 0, 0, -s); ctx.fillStyle = p[4] > 0.6 ? L.color2 : L.color; ctx.fill(); ctx.restore(); }); break; }
      case "fireflies": case "embers": case "bokeh": {
        const fire = L.effect === "embers", bok = L.effect === "bokeh";
        const P = parts(L, N(fire ? 90 : bok ? 26 : 45), 6);
        P.forEach(p => {
          let x, y, s, a;
          if (fire) { const life = mod(t * sp * (0.15 + p[2] * 0.25) + p[3], 1); x = vx + p[0] * vw + Math.sin(t * 2 + p[4] * 9) * 18; y = vy + vh + 20 - life * (vh * (0.5 + p[5] * 0.6)); s = (6 + p[4] * 10) * sz * (1 - life * 0.6); a = (1 - life) * (0.6 + 0.4 * Math.sin(t * 9 + p[1] * 20)); }
          else if (bok) { x = vx + mod(p[0] * vw + t * sp * (8 + p[2] * 16), vw + 200) - 100; y = vy + p[1] * vh + Math.sin(t * sp * 0.4 + p[3] * 6) * 30; s = (50 + p[4] * 110) * sz; a = 0.5 + 0.35 * Math.sin(t * sp * 0.6 + p[5] * 6); }
          else { x = vx + mod(p[0] * vw + Math.sin(t * sp * (0.25 + p[2] * 0.3) + p[3] * 6) * 90, vw); y = vy + mod(p[1] * vh + Math.cos(t * sp * (0.2 + p[4] * 0.3) + p[5] * 6) * 70, vh); s = (8 + p[4] * 10) * sz; a = 0.35 + 0.65 * Math.max(0, Math.sin(t * sp * (0.8 + p[2]) + p[3] * 9)); }
          ctx.globalAlpha = clamp(a, 0, 1) * L.opacity; const spr = glowSprite(p[5] > 0.5 ? L.color2 : L.color, bok);
          ctx.drawImage(spr, x - s, y - s, s * 2, s * 2);
        });
        break;
      }
      case "flames": {
        const P = parts(L, N(140), 5); const prev = ctx.globalCompositeOperation; ctx.globalCompositeOperation = "lighter";
        P.forEach(p => { const life = mod(t * sp * (0.5 + p[2] * 0.7) + p[3], 1), x = vx + p[0] * vw + Math.sin(t * 3 + p[4] * 9) * 10 * life, y = vy + vh + 10 - life * vh * (0.18 + p[4] * 0.22), s = (34 + p[4] * 40) * sz * (1 - life * 0.75); ctx.globalAlpha = (1 - life) * 0.55 * L.opacity; ctx.drawImage(glowSprite(life < 0.35 ? L.color2 : L.color, false), x - s, y - s, s * 2, s * 2); });
        ctx.globalCompositeOperation = prev; break;
      }
      case "bubbles": { const P = parts(L, N(50), 5); ctx.lineWidth = 1.6; P.forEach(p => { const r = (6 + p[4] * 22) * sz, y = vy + vh + 40 - mod(p[1] * (vh + 80) + t * (30 + p[2] * 50) * sp, vh + 80), x = vx + p[0] * vw + Math.sin(t * sp * (0.8 + p[3]) + p[2] * 9) * 20; ctx.globalAlpha = 0.75 * L.opacity; ctx.strokeStyle = L.color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.fillStyle = rgba(L.color, 0.12); ctx.fill(); ctx.fillStyle = L.color2; ctx.globalAlpha = 0.8 * L.opacity; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.18, 0, TAU); ctx.fill(); }); break; }
      case "confetti": { const P = parts(L, N(120), 6), cols = [L.color, L.color2, "#ffe14d", "#7a5cff", "#4ddc6a", "#ffffff"]; P.forEach(p => { const y = vy + mod(p[1] * vh + t * (60 + p[2] * 90) * sp, vh + 40) - 20, x = vx + mod(p[0] * vw + Math.sin(t * sp + p[3] * 9) * 40, vw), a = t * sp * (2 + p[4] * 4) + p[5] * 9, w = 10 * sz, h = 5 * sz; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1, Math.cos(a * 1.3)); ctx.fillStyle = cols[Math.floor(p[5] * cols.length)]; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore(); }); break; }
      case "matrix": {
        const fs = 18 * sz, cols = Math.max(4, Math.round(vw / fs * 0.55 * d)), P = parts(L, cols, 4), glyphs = "アイウエオカキクケコサシスセソタチツテト0123456789ABCDEF@#$%&";
        ctx.font = "700 " + fs + "px 'Courier New', monospace"; ctx.textAlign = "center";
        P.forEach((p, ci) => { const x = vx + p[0] * vw, trail = 10 + Math.floor(p[3] * 16), head = mod(p[1] * vh + t * (90 + p[2] * 160) * sp, vh + trail * fs); for (let k = 0; k < trail; k++) { const y = vy + head - k * fs; if (y < vy - fs || y > vy + vh + fs) continue; const g = glyphs[Math.abs(Math.floor(t * 8 * sp + k * 7 + ci * 13)) % glyphs.length]; ctx.globalAlpha = (k === 0 ? 1 : (1 - k / trail) * 0.8) * L.opacity; ctx.fillStyle = k === 0 ? L.color2 : L.color; ctx.fillText(g, x, y); } });
        break;
      }
      case "shooting": { const P = parts(L, Math.max(1, Math.round(5 * d)), 5); P.forEach(p => { const per = 3 + p[2] * 6, ph = mod(t * sp + p[3] * per, per), dur = 0.9; if (ph > dur) return; const k = ph / dur, sx = vx + p[0] * vw, sy = vy + p[1] * vh * 0.5, len = 260 * sz, x = sx + k * 520, y = sy + k * 260; const g = ctx.createLinearGradient(x, y, x - len, y - len * 0.5); g.addColorStop(0, L.color); g.addColorStop(1, rgba(L.color2, 0)); ctx.globalAlpha = Math.sin(k * Math.PI) * L.opacity; ctx.strokeStyle = g; ctx.lineWidth = 2.5 * sz; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len, y - len * 0.5); ctx.stroke(); }); break; }
      case "hearts": case "notes": {
        const P = parts(L, N(30), 5), chars = L.effect === "hearts" ? ["♥", "❤", "♥"] : ["♪", "♫", "♬", "♩"];
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        P.forEach(p => { const life = mod(t * sp * (0.06 + p[2] * 0.08) + p[3], 1), x = vx + p[0] * vw + Math.sin(t * sp * 1.2 + p[4] * 9) * 26, y = vy + vh + 30 - life * (vh + 60), s = (22 + p[4] * 30) * sz; ctx.globalAlpha = Math.min(1, Math.sin(life * Math.PI) * 1.6) * L.opacity; ctx.fillStyle = p[1] > 0.5 ? L.color : L.color2; ctx.font = "700 " + s + "px system-ui, sans-serif"; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2 + p[0] * 9) * 0.25); ctx.fillText(chars[Math.floor(p[1] * chars.length)], 0, 0); ctx.restore(); });
        break;
      }
      case "petals": case "leaves": {
        const P = parts(L, N(L.effect === "petals" ? 70 : 45), 6), leaf = L.effect === "leaves";
        P.forEach(p => { const y = vy + mod(p[1] * vh + t * (35 + p[2] * 45) * sp, vh + 60) - 30, x = vx + mod(p[0] * vw + t * 25 * sp + Math.sin(t * sp + p[3] * 9) * 60, vw + 60) - 30, a = t * sp * (1 + p[4] * 2) + p[5] * 9, s = (leaf ? 14 : 9) * sz * (0.7 + p[4] * 0.6); ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1, 0.5 + 0.5 * Math.abs(Math.cos(a * 0.7))); ctx.fillStyle = p[5] > 0.5 ? L.color : L.color2; ctx.beginPath(); if (leaf) { ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.8, s, 0); ctx.quadraticCurveTo(0, s * 0.8, -s, 0); } else { ctx.ellipse(0, 0, s, s * 0.6, 0, 0, TAU); } ctx.fill(); ctx.restore(); });
        break;
      }
      case "aurora": {
        const prev = ctx.globalCompositeOperation; ctx.globalCompositeOperation = "lighter";
        for (let k = 0; k < 3; k++) {
          const c = k === 1 ? L.color2 : L.color, base = vy + vh * (0.22 + k * 0.1), amp = 60 * sz;
          ctx.beginPath();
          for (let i = 0; i <= 60; i++) { const x = vx + i / 60 * vw, y = base + Math.sin(i * 0.18 + t * sp * 0.5 + k * 2) * amp + Math.sin(i * 0.07 - t * sp * 0.3 + k) * amp * 0.8; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          for (let i = 60; i >= 0; i--) { const x = vx + i / 60 * vw, y = base + 220 * sz + Math.sin(i * 0.15 + t * sp * 0.45 + k) * amp; ctx.lineTo(x, y); }
          ctx.closePath();
          const g = ctx.createLinearGradient(0, base - amp, 0, base + 220 * sz + amp); g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.35, rgba(c, 0.32 * d)); g.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = g; ctx.fill();
        }
        ctx.globalCompositeOperation = prev; break;
      }
      case "grid": {
        const hy = vy + vh * 0.58, cx = vx + vw / 2, bottom = vy + vh;
        ctx.strokeStyle = L.color; ctx.lineWidth = 1.6 * sz; ctx.shadowColor = L.color; ctx.shadowBlur = 10;
        const g = ctx.createLinearGradient(0, hy, 0, bottom); g.addColorStop(0, rgba(L.color2, 0)); g.addColorStop(1, rgba(L.color2, 0.18)); ctx.fillStyle = g; ctx.fillRect(vx, hy, vw, bottom - hy);
        ctx.beginPath();
        const lines = Math.round(14 * d) + 6;
        for (let i = -lines; i <= lines; i++) { const bx = cx + i * (vw / lines) * 1.6; ctx.moveTo(cx + i * 6, hy); ctx.lineTo(bx, bottom); }
        const off = mod(t * sp * 0.6, 1);
        for (let k = 0; k < 14; k++) { const z = (k + off) / 14, y = hy + (bottom - hy) * z * z; ctx.moveTo(vx, y); ctx.lineTo(vx + vw, y); }
        ctx.stroke(); ctx.shadowBlur = 0;
        ctx.fillStyle = rgba(L.color2, 0.5); ctx.fillRect(vx, hy - 1, vw, 2);
        break;
      }
      case "lava": {
        const P = parts(L, Math.max(2, Math.round(7 * d)), 5), prev = ctx.globalCompositeOperation; ctx.globalCompositeOperation = "lighter";
        P.forEach(p => { const x = vx + vw * (0.15 + 0.7 * (0.5 + 0.5 * Math.sin(t * sp * (0.08 + p[2] * 0.1) + p[0] * 9))), y = vy + vh * (0.1 + 0.8 * (0.5 + 0.5 * Math.sin(t * sp * (0.06 + p[3] * 0.08) + p[1] * 9))), r = (140 + p[4] * 180) * sz; const g = ctx.createRadialGradient(x, y, 0, x, y, r); const c = p[4] > 0.5 ? L.color : L.color2; g.addColorStop(0, rgba(c, 0.85)); g.addColorStop(0.5, rgba(c, 0.35)); g.addColorStop(1, rgba(c, 0)); ctx.fillStyle = g; ctx.globalAlpha = L.opacity; ctx.fillRect(x - r, y - r, r * 2, r * 2); });
        ctx.globalCompositeOperation = prev; break;
      }
      case "lightning": {
        const per = Math.max(1.2, 5 / Math.max(0.1, sp * d)), cyc = Math.floor(t / per), ph = t - cyc * per;
        if (ph < 0.6) {
          const flash = ph < 0.08 ? 1 : ph < 0.16 ? 0.3 : ph < 0.24 ? 0.8 : Math.max(0, 1 - (ph - 0.24) / 0.36);
          ctx.globalAlpha = flash * 0.35 * L.opacity; ctx.fillStyle = L.color2; ctx.fillRect(vx, vy, vw, vh);
          const r = rng(cyc * 7919 + L.seed); let x = vx + vw * (0.15 + r() * 0.7), y = vy;
          ctx.globalAlpha = flash * L.opacity; ctx.strokeStyle = L.color; ctx.lineWidth = 3 * sz; ctx.shadowColor = L.color; ctx.shadowBlur = 20; ctx.beginPath(); ctx.moveTo(x, y);
          while (y < vy + vh * (0.55 + r() * 0.3)) { x += (r() - 0.5) * 90; y += 30 + r() * 50; ctx.lineTo(x, y); }
          ctx.stroke(); ctx.shadowBlur = 0;
        }
        break;
      }
      case "warp": {
        const P = parts(L, N(160), 4), cx = vx + vw / 2, cy = vy + vh / 2, R = Math.hypot(vw, vh) / 2;
        ctx.lineCap = "round";
        P.forEach(p => { const a = p[0] * TAU, z = mod(p[1] + t * sp * (0.25 + p[2] * 0.25), 1), r1 = Math.pow(z, 2.2) * R, r0 = Math.pow(Math.max(0, z - 0.05), 2.2) * R; ctx.globalAlpha = Math.min(1, z * 1.6) * L.opacity; ctx.strokeStyle = p[3] > 0.7 ? L.color2 : L.color; ctx.lineWidth = (0.6 + z * 2.4) * sz; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke(); });
        break;
      }
      case "clouds": case "fog": {
        const fog = L.effect === "fog", P = parts(L, Math.max(1, Math.round((fog ? 9 : 7) * d)), 4);
        P.forEach(p => { const w = (fog ? 700 : 340 + p[2] * 260) * sz, h = w * (fog ? 0.3 : 0.44), x = vx + mod(p[0] * (vw + w) + t * sp * (8 + p[3] * 18), vw + w) - w, y = fog ? vy + vh * (0.55 + p[1] * 0.4) : vy + p[1] * vh * 0.55; ctx.globalAlpha = (fog ? 0.35 : 0.85) * L.opacity; ctx.drawImage(cloudSprite(p[3] > 0.5 ? L.color : L.color2), x, y, w, h); });
        break;
      }
      case "ripples": {
        const P = parts(L, Math.max(1, Math.round(8 * d)), 4); ctx.lineWidth = 2 * sz;
        P.forEach(p => { const per = 2.5 + p[2] * 3, ph = mod(t * sp + p[3] * per, per) / per, x = vx + p[0] * vw, y = vy + p[1] * vh; for (let k = 0; k < 3; k++) { const q = ph - k * 0.12; if (q <= 0) continue; ctx.globalAlpha = (1 - q) * 0.8 * L.opacity; ctx.strokeStyle = k ? L.color2 : L.color; ctx.beginPath(); ctx.ellipse(x, y, q * 160 * sz, q * 70 * sz, 0, 0, TAU); ctx.stroke(); } });
        break;
      }
    }
  }

  // ---------- Layers ----------
  function mainColor(L) { return L.glowColor || L.color || L.fill || "#ffffff"; }
  function textLines(L) { return String(L.text || "").split("\n"); }
  function textFont(L) { return (L.italic ? "italic " : "") + L.weight + " " + L.size + "px " + L.font; }
  // The layer's own box, before position/scale/rotation (centered on 0,0).
  function layerBox(L, ctx) {
    if (L.type === "shape") return { x: -L.w / 2, y: -L.h / 2, w: L.w, h: L.h };
    if (L.type === "image") return { x: -L.w / 2, y: -L.h / 2, w: L.w, h: L.h };
    if (L.type === "sticker") return { x: -L.size * 0.6, y: -L.size * 0.6, w: L.size * 1.2, h: L.size * 1.2 };
    if (L.type === "text") {
      const lines = textLines(L); let w = 10;
      if (ctx) { ctx.save(); ctx.font = textFont(L); if ("letterSpacing" in ctx) ctx.letterSpacing = (L.letter || 0) + "px"; lines.forEach(l => { w = Math.max(w, ctx.measureText(l).width); }); ctx.restore(); }
      else w = Math.max(...lines.map(l => l.length)) * L.size * 0.6;
      const h = lines.length * L.size * 1.15;
      return { x: -w / 2 - 6, y: -h / 2, w: w + 12, h };
    }
    if (L.type === "drawing") { const b = strokeBounds(L.strokes); return b || { x: -20, y: -20, w: 40, h: 40 }; }
    return { x: -SW / 2, y: -SH / 2, w: SW, h: SH };
  }
  function drawLayer(ctx, L, t, view, o) {
    if (L.hidden) return;
    if (L.type === "effect") {
      ctx.save(); ctx.globalAlpha = L.opacity; ctx.globalCompositeOperation = L.blend || "source-over";
      try { drawEffect(ctx, L, t, view); } catch (_) {}
      ctx.restore(); return;
    }
    const a = animState(L, t);
    ctx.save();
    ctx.globalAlpha = clamp(L.opacity * a.alpha, 0, 1);
    ctx.globalCompositeOperation = L.blend || "source-over";
    if (a.hue && canFilter) ctx.filter = "hue-rotate(" + a.hue.toFixed(1) + "deg)";
    ctx.translate((a.x != null ? a.x : L.x) + a.dx, L.y + a.dy);
    ctx.rotate(rad(L.rotation + a.rot));
    const sx = L.scale * a.sx * (L.flipX ? -1 : 1), sy = L.scale * a.sy;
    ctx.scale(sx, sy);
    if (L.glow > 0) { ctx.shadowColor = mainColor(L); ctx.shadowBlur = L.glow * o.px * Math.abs(L.scale); }
    if (L.type === "shape") drawShape(ctx, L, t);
    else if (L.type === "text") {
      const lines = textLines(L), lh = L.size * 1.15;
      ctx.font = textFont(L); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if ("letterSpacing" in ctx) ctx.letterSpacing = (L.letter || 0) + "px";
      let fill = L.color;
      if (L.color2) { const g = ctx.createLinearGradient(0, -lines.length * lh / 2, 0, lines.length * lh / 2); g.addColorStop(0, L.color); g.addColorStop(1, L.color2); fill = g; }
      lines.forEach((line, i) => {
        const y = (i - (lines.length - 1) / 2) * lh;
        if (L.strokeWidth > 0) { ctx.save(); ctx.lineJoin = "round"; ctx.lineWidth = L.strokeWidth * 2; ctx.strokeStyle = L.stroke; ctx.strokeText(line, 0, y); ctx.restore(); }
        ctx.fillStyle = fill; ctx.fillText(line, 0, y);
      });
    } else if (L.type === "sticker") {
      ctx.font = L.size + "px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#ffffff";
      ctx.fillText(L.emoji, 0, L.size * 0.06);
    } else if (L.type === "image") {
      const img = o.images && o.images.get(L.asset);
      if (img && img.complete && img.naturalWidth) {
        if (L.crop !== "none") { ctx.beginPath(); if (L.crop === "circle") ctx.ellipse(0, 0, L.w / 2, L.h / 2, 0, 0, TAU); else if (ctx.roundRect) ctx.roundRect(-L.w / 2, -L.h / 2, L.w, L.h, L.radius); else ctx.rect(-L.w / 2, -L.h / 2, L.w, L.h); ctx.save(); ctx.shadowBlur = 0; ctx.restore(); ctx.clip(); }
        ctx.drawImage(img, -L.w / 2, -L.h / 2, L.w, L.h);
      }
    } else if (L.type === "drawing") {
      const c = drawingCanvas(L);
      if (c.canvas) ctx.drawImage(c.canvas, c.b.x, c.b.y, c.b.w, c.b.h);
    }
    ctx.restore();
  }

  // Draws the whole theme at time t (seconds) into ctx (o.width x o.height pixels).
  // o.fit "cover" fills the screen (page background); "contain" shows the whole stage (editor).
  function renderFrame(ctx, doc, t, o) {
    const W = o.width, H = o.height;
    const s = o.fit === "contain" ? Math.min(W / SW, H / SH) : Math.max(W / SW, H / SH);
    const ox = (W - SW * s) / 2, oy = (H - SH * s) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(s, 0, 0, s, ox, oy);
    const view = { x: -ox / s, y: -oy / s, w: W / s, h: H / s };
    bgFill(ctx, doc.bg, t, view);
    const opts = { images: o.images, px: s };
    for (const L of doc.layers) drawLayer(ctx, L, t, view, opts);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return { s, ox, oy };
  }

  // ---------- Pictures ----------
  const imageCache = new Map(); // data URL -> Image
  function loadAssets(doc) {
    const map = new Map(), waits = [];
    Object.entries(doc.assets || {}).forEach(([id, url]) => {
      let img = imageCache.get(url);
      if (!img) { img = new Image(); img.decoding = "async"; img.src = url; imageCache.set(url, img); }
      map.set(id, img);
      if (!img.complete) waits.push(new Promise(r => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); }));
    });
    return Promise.all(waits).then(() => map);
  }
  async function makeCover(doc, w, h, t) {
    w = w || 480; h = h || 270;
    const images = await loadAssets(doc);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    renderFrame(c.getContext("2d"), doc, t == null ? 2.2 : t, { width: w, height: h, fit: "cover", images });
    let url = ""; try { url = c.toDataURL("image/webp", 0.82); } catch (_) {}
    if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/jpeg", 0.85);
    return url;
  }

  // ---------- Page background ----------
  // Puts a running canvas into container. Returns { stop(), update(doc) }.
  function mount(container, doc) {
    const canvas = document.createElement("canvas");
    canvas.className = "inabox-made-theme";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
    container.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    let images = new Map(), current = doc, stopped = false, last = 0, raf = 0;
    const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    loadAssets(doc).then(m => { images = m; });
    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }
    function frame(now) {
      if (stopped) return;
      if (!canvas.isConnected) { stopped = true; return; }
      raf = requestAnimationFrame(frame);
      // Skip work while a game is open or the tab is hidden; cap at 30 frames a second.
      if (document.hidden || document.body.classList.contains("game-active")) return;
      if (now - last < 33) return;
      last = now;
      size();
      renderFrame(ctx, current, still ? 2.2 : (now - start) / 1000, { width: canvas.width, height: canvas.height, fit: "cover", images });
    }
    raf = requestAnimationFrame(frame);
    return {
      canvas,
      stop() { stopped = true; cancelAnimationFrame(raf); canvas.remove(); },
      update(d) { current = d; loadAssets(d).then(m => { images = m; }); }
    };
  }

  // ---------- Saved themes (IndexedDB) ----------
  const DB_NAME = "inabox-made-themes-v1";
  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("themes")) req.result.createObjectStore("themes", { keyPath: "id" }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Could not open theme storage."));
    });
  }
  async function dbRun(mode, fn) {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("themes", mode), store = tx.objectStore("themes");
        let result; const req = fn(store);
        if (req) req.onsuccess = () => { result = req.result; };
        tx.oncomplete = () => resolve(result); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error("Saving was stopped. The device may be out of space."));
      });
    } finally { db.close(); }
  }
  const db = {
    list: async () => ((await dbRun("readonly", s => s.getAll())) || []).map(r => ({ id: r.id, name: r.name, cover: r.cover, updatedAt: r.updatedAt })).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    get: id => dbRun("readonly", s => s.get(id)),
    save: rec => dbRun("readwrite", s => s.put(rec)),
    remove: id => dbRun("readwrite", s => s.delete(id))
  };

  // ---------- Starter templates ----------
  function tpl(name, bg, panel, layers) { const d = blankDoc(); d.name = name; d.bg = Object.assign(d.bg, bg); d.panel = panel; d.layers = layers; return d; }
  const anim = (type, speed, amount) => ({ type, speed: speed || 1, amount: amount || 1 });
  const TEMPLATES = [
    ["blank", "Blank canvas", () => tpl("", { type: "linear", colors: ["#0d1330", "#1b1f3a", "#0a1622"], angle: 160 }, "#10172a", [])],
    ["neon", "Neon night", () => tpl("Neon night", { type: "linear", colors: ["#0b0320", "#2a0845", "#5b0f5a"], angle: 180 }, "#160a2a", [makeEffect("stars", { density: 0.7 }), makeShape("sun", { y: 470, w: 420, h: 420, fill: "#ffd23f", fill2: "#ff3ec8" }), makeEffect("grid", { color: "#ff3ec8", color2: "#3ee8ff" }), makeText("PLAY", { y: 200, size: 150, font: FONTS[1][0], color: "#3ee8ff", glow: 30, glowColor: "#3ee8ff", anim: anim("blink", 0.6), opacity: 0.9 })])],
    ["snow", "Snow day", () => tpl("Snow day", { type: "linear", colors: ["#1b3a6b", "#5a86c2", "#cfe3f5"], angle: 180 }, "#142a4a", [makeShape("moon", { x: 1300, y: 170, w: 150, h: 150, fill: "#fff6d8" }), makeShape("mountains", { fill: "#e8f0fa", fill2: "#7c96b8" }), makeShape("pines", { fill: "#1d4a35", fill2: "#0d2a1d" }), makeEffect("snow", { density: 1.2 })])],
    ["space", "Deep space", () => tpl("Deep space", { type: "radial", colors: ["#1a1446", "#0a0a24", "#02020a"], animate: "breathe", speed: 0.5 }, "#0c0c22", [makeEffect("stars", { density: 1.3 }), makeEffect("bokeh", { color: "#5a3cff", color2: "#ff3ec8", density: 0.4, opacity: 0.5 }), makeShape("planet", { anim: anim("float", 0.4) }), makeShape("planet", { x: 300, y: 650, w: 140, h: 140, fill: "#3ee8ff", fill2: "#1a3cff", anim: anim("float", 0.3) }), makeEffect("shooting", { density: 1.4 }), makeSticker("🚀", { x: 520, y: 260, size: 110, rotation: 45, anim: anim("orbit", 0.4) })])],
    ["sea", "Under the sea", () => tpl("Under the sea", { type: "linear", colors: ["#0a5a7a", "#063a5e", "#021a33"], angle: 180, animate: "hue", speed: 0.15 }, "#05223a", [makeEffect("aurora", { color: "#6ae0ff", color2: "#3ef0a8", opacity: 0.45 }), makeEffect("bubbles", { density: 1.2 }), makeSticker("🐠", { x: 300, y: 380, size: 120, anim: anim("drift", 1.2) }), makeSticker("🐟", { x: 1000, y: 560, size: 90, flipX: true, anim: anim("drift", 0.8) }), makeSticker("🐙", { x: 1300, y: 780, size: 150, anim: anim("float", 0.8) }), makeShape("hills", { y: 840, h: 200, fill: "#e0c58a", fill2: "#a3824a" })])],
    ["beach", "Sunset beach", () => tpl("Sunset beach", { type: "linear", colors: ["#2a1458", "#e0457b", "#ffb347"], angle: 180 }, "#2a1440", [makeShape("sun", { y: 560, w: 380, h: 380, fill: "#ffe17a", fill2: "#ff6a3c" }), makeShape("waves", { y: 800, h: 220, fill: "#5a3c9a", fill2: "#1e1650" }), makeShape("island", { x: 1250, y: 700, w: 420, h: 200 }), makeEffect("clouds", { color: "#ffc2d6", color2: "#ffd9b0", density: 0.6, opacity: 0.6 })])],
    ["matrix", "Hacker", () => tpl("Hacker", { type: "solid", colors: ["#000a03", "#001a08", "#000000"] }, "#01140a", [makeEffect("matrix", { density: 1.2 }), makeText("ACCESS GRANTED", { y: 450, size: 80, font: FONTS[3][0], color: "#38ff7a", glow: 24, glowColor: "#38ff7a", anim: anim("blink", 0.8), opacity: 0.85 })])],
    ["candy", "Candy land", () => tpl("Candy land", { type: "linear", colors: ["#ffb3d9", "#d7b3ff", "#a8e6ff"], angle: 135, animate: "slide", speed: 0.6 }, "#4a2a5a", [makeEffect("confetti", { density: 0.7 }), makeEffect("hearts", { density: 0.6 }), makeSticker("🍭", { x: 260, y: 300, size: 170, anim: anim("sway", 1) }), makeSticker("🍬", { x: 1350, y: 250, size: 140, anim: anim("spin", 0.5) }), makeSticker("🧁", { x: 1250, y: 700, size: 160, anim: anim("bounce", 0.8) }), makeShape("rainbow", { y: 640, opacity: 0.7 })])],
    ["spooky", "Spooky night", () => tpl("Spooky night", { type: "linear", colors: ["#120a24", "#2a1440", "#3a1a2a"], angle: 180 }, "#160c22", [makeShape("moon", { x: 1250, y: 230, w: 260, h: 260, fill: "#fff2c8", glow: 50, glowColor: "#fff2c8" }), makeEffect("fog", { opacity: 0.8 }), makeShape("hills", { y: 820, fill: "#0a0612", fill2: "#000000" }), makeShape("castle", { x: 420, y: 640, fill: "#0a0612", fill2: "#ffb347" }), makeSticker("🦇", { x: 800, y: 200, size: 90, anim: anim("drift", 1.5) }), makeSticker("🎃", { x: 1100, y: 760, size: 110, glow: 30, glowColor: "#ff8a1a", anim: anim("pulse", 1) }), makeEffect("lightning", { density: 0.5 })])],
    ["sakura", "Cherry blossom", () => tpl("Cherry blossom", { type: "linear", colors: ["#2a1840", "#6b3a6e", "#f3b49a"], angle: 180 }, "#2a1430", [makeShape("moon", { x: 1200, y: 220, w: 200, h: 200, fill: "#ffe8f0" }), makeShape("mountains", { fill: "#4a2a4f", fill2: "#2c1730", seed: 21 }), makeEffect("petals", { density: 1.3 }), makeEffect("fireflies", { color: "#ffd1e6", color2: "#ffe9a8", density: 0.5 })])],
    ["campfire", "Campfire", () => tpl("Campfire", { type: "linear", colors: ["#05070f", "#141a33", "#2a1a12"], angle: 180 }, "#120e14", [makeEffect("stars", { density: 1 }), makeShape("pines", { y: 760, fill: "#071009", fill2: "#000000", seed: 9 }), makeEffect("flames", { density: 0.8 }), makeEffect("embers", { density: 1 })])],
    ["gamer", "Gamer zone", () => tpl("Gamer zone", { type: "conic", colors: ["#120a2a", "#0a1a3a", "#1a0a2a"], angle: 0, animate: "rotate", speed: 0.3 }, "#0e0e22", [makeEffect("bokeh", { color: "#3ee8ff", color2: "#ff3ec8", density: 0.7, opacity: 0.6 }), makeSticker("🎮", { x: 330, y: 300, size: 180, anim: anim("float", 0.8) }), makeSticker("👾", { x: 1300, y: 330, size: 160, anim: anim("wobble", 1) }), makeSticker("🏆", { x: 1220, y: 720, size: 130, anim: anim("bounce", 0.7) }), makeText("GG", { y: 470, size: 260, font: FONTS[1][0], color: "#ffffff", color2: "#3ee8ff", glow: 40, glowColor: "#3ee8ff", anim: anim("pulse", 0.8) }), makeEffect("ripples", { density: 0.6, opacity: 0.6 })])],
    ["rainy", "Rainy city", () => tpl("Rainy city", { type: "linear", colors: ["#0c1424", "#1c2a44", "#2a3a52"], angle: 180 }, "#0e1626", [makeShape("city", { y: 700, h: 440, seed: 4, fill: "#0a0f1c", fill2: "#ffd56a" }), makeEffect("rain", { density: 1.3 }), makeEffect("fog", { opacity: 0.4 }), makeEffect("lightning", { density: 0.3 })])],
    ["autumn", "Autumn park", () => tpl("Autumn park", { type: "linear", colors: ["#f0a35a", "#e06a3c", "#7a2a3a"], angle: 180 }, "#3a1a1a", [makeShape("sun", { y: 300, w: 260, h: 260, fill: "#fff0c0", fill2: "#ffb347" }), makeShape("hills", { fill: "#a3541c", fill2: "#5a2a10", seed: 8 }), makeEffect("leaves", { density: 1.2 })])]
  ];

  window.InaboxThemeEngine = {
    SW, SH, newId, rng, blankDoc, sanitizeDoc, renderFrame, layerMatrix, layerBox, animState, loadAssets, makeCover, mount, db, pageColors, bgCss, mix,
    makeShape, makeText, makeSticker, makeEffect, makeDrawing, makeImage, renderStroke,
    SHAPES, SCENERY, EFFECTS, ANIMS, BRUSHES, FONTS, BLENDS, BG_TYPES, BG_ANIMS, TEMPLATES
  };
})();
