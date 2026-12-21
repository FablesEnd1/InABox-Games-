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
    ["glow", "Soft glow"], ["orb", "Glowing orb"], ["retrosun", "Retro sun"], ["fullmoon", "Full moon"],
    ["mountains", "Mountains"], ["hills", "Hills"], ["city", "City skyline"], ["pines", "Pine forest"], ["waves", "Ocean waves"],
    ["sun", "Sun"], ["planet", "Planet"], ["rainbow", "Rainbow"], ["castle", "Castle"], ["island", "Island"],
    ["mountain", "One mountain"], ["hill", "One hill"], ["tree", "One tree"]
  ];
  // Shape choices for scenery. The first one is the default.
  const VARIANTS = {
    mountain: [["peak", "Pointy"], ["round", "Rounded"], ["jagged", "Jagged"], ["twin", "Two peaks"], ["mesa", "Flat top"], ["volcano", "Volcano"]],
    mountains: [["natural", "Natural"], ["sharp", "Sharp peaks"], ["rounded", "Rounded"], ["jagged", "Jagged"], ["mesas", "Flat tops"]],
    hill: [["round", "Round"], ["steep", "Steep"], ["bumpy", "Bumpy"]],
    tree: [["pine", "Pine"], ["snowy", "Snowy pine"], ["round", "Leafy"], ["palm", "Palm"], ["bush", "Bush"], ["bare", "Bare"]],
    pines: [["pine", "Pines"], ["round", "Leafy trees"], ["mixed", "Mixed"]]
  };
  const FADES = [["down", "Top to bottom"], ["up", "Bottom to top"], ["right", "Left to right"], ["left", "Right to left"], ["center", "From the middle"]];
  const EFFECTS = [
    ["snow", "Snow", "#ffffff", "#cfe8ff"], ["rain", "Rain", "#9ec9ff", "#5f8fd8"], ["stars", "Twinkling stars", "#ffffff", "#ffe9a8"],
    ["sparkles", "Sparkles", "#fff6b0", "#ffffff"], ["fireflies", "Fireflies", "#d8ff6a", "#ffd23f"], ["bubbles", "Bubbles", "#bdf3ff", "#ffffff"],
    ["confetti", "Confetti", "#ff5c8a", "#3ee0c8"], ["matrix", "Code rain", "#38ff7a", "#d6ffe2"], ["shooting", "Shooting stars", "#ffffff", "#9fd5ff"],
    ["hearts", "Floating hearts", "#ff5c8a", "#ffb3c7"], ["notes", "Music notes", "#c9a6ff", "#7ee7ff"], ["embers", "Embers", "#ff9a3c", "#ffd23f"],
    ["flames", "Flames", "#ff6a1a", "#ffd23f"], ["petals", "Cherry petals", "#ffb7d0", "#ff8fb5"], ["leaves", "Autumn leaves", "#f08a24", "#c2371b"],
    ["aurora", "Aurora", "#3ef0a8", "#8a5cff"], ["grid", "Neon grid floor", "#ff3ec8", "#3ee8ff"], ["lava", "Lava lamp blobs", "#ff5a3c", "#ff3ec8"],
    ["lightning", "Lightning storm", "#dbe8ff", "#9fb8ff"], ["warp", "Warp speed", "#ffffff", "#9fd5ff"], ["clouds", "Drifting clouds", "#ffffff", "#dfe8f5"],
    ["bokeh", "Bokeh lights", "#ffcf6a", "#ff6ab4"], ["ripples", "Ripples", "#6ae0ff", "#ffffff"], ["fog", "Fog", "#c8d2e0", "#8090a8"], ["rays", "Light rays", "#fff3c4", "#bff4ff"]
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
    return Object.assign({ id: newId(), type, name: "", x: SW / 2, y: SH / 2, scale: 1, rotation: 0, opacity: 1, blend: "source-over", glow: 0, glowColor: "", flipX: false, hidden: false, locked: false, depth: 0, anim: { type: "none", speed: 1, amount: 1 } }, extra || {});
  }
  function makeShape(shape, extra) {
    const scenery = SCENERY.some(s => s[0] === shape);
    const defaults = {
      glow: { w: 900, h: 600, fill: "#ff3ec8", fill2: "#ff3ec8", fillMode: "solid", opacity: 0.6 },
      orb: { w: 280, h: 280, y: 360, fill: "#ffd56a", fill2: "#ff6a3c", fillMode: "gradient", glow: 40, glowColor: "#ffb347" },
      retrosun: { w: 440, h: 440, y: 380, fill: "#ffe14d", fill2: "#ff3d81", fillMode: "gradient", glow: 30, glowColor: "#ff3d81" },
      fullmoon: { w: 220, h: 220, x: 1220, y: 220, fill: "#fffbea", fill2: "#d9cfae", fillMode: "gradient", glow: 40, glowColor: "#fff2c8" },
      mountains: { w: 1700, h: 380, y: 720, fill: "#5b6f96", fill2: "#1c2440", fillMode: "gradient", seed: 7, caps: true },
      hills: { w: 1700, h: 300, y: 780, fill: "#2f6b4a", fill2: "#173826", fillMode: "gradient", seed: 3 },
      city: { w: 1700, h: 360, y: 730, fill: "#141a2e", fill2: "#ffd56a", fillMode: "solid", seed: 11 },
      pines: { w: 1700, h: 260, y: 790, fill: "#12311f", fill2: "#0a1f13", fillMode: "gradient", seed: 5 },
      waves: { w: 1700, h: 260, y: 790, fill: "#2a7fd4", fill2: "#0e3a78", fillMode: "gradient", seed: 2 },
      sun: { w: 300, h: 300, y: 330, fill: "#ffd23f", fill2: "#ff6a3c", fillMode: "gradient" },
      planet: { w: 260, h: 260, x: 1180, y: 260, fill: "#ff9a5a", fill2: "#7a3cff", fillMode: "gradient" },
      rainbow: { w: 900, h: 450, y: 560 },
      castle: { w: 520, h: 420, y: 650, fill: "#2b2f45", fill2: "#ffd56a", fillMode: "solid" },
      island: { w: 600, h: 260, y: 700, fill: "#e8c77a", fill2: "#2f8a4a", fillMode: "solid" },
      mountain: { w: 560, h: 440, y: 640, fill: "#7088b4", fill2: "#2a3456", fillMode: "gradient", seed: 4, caps: true, shade: true },
      hill: { w: 640, h: 220, y: 830, fill: "#4c9a5e", fill2: "#1f4a2e", fillMode: "gradient", seed: 2 },
      tree: { w: 200, h: 340, y: 760, fill: "#2f7a45", fill2: "#5a3a22", fillMode: "solid", seed: 3 }
    }[shape] || {};
    if (VARIANTS[shape]) defaults.variant = VARIANTS[shape][0][0];
    return baseLayer("shape", Object.assign({ name: (SHAPES.concat(SCENERY).find(s => s[0] === shape) || [0, shape])[1], shape, w: 260, h: 260, fill: "#3ee0c8", fill2: "#7a5cff", fillMode: "solid", stroke: "#ffffff", strokeWidth: 0, radius: 16, points: 5, seed: 1, caps: false, variant: "", detail: 0, snow: 0.5, shade: false, fadeDir: "down" }, defaults, extra || {}, { scenery }));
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
  function makeImage(assetId, w, h, extra) { return baseLayer("image", Object.assign({ name: "Picture", asset: assetId, w, h, crop: "none", radius: 30, bright: 100, sat: 100, blurAmt: 0, hueShift: 0 }, extra || {})); }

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
        flipX: L.flipX === true, hidden: L.hidden === true, locked: L.locked === true, depth: num(L.depth, 0, 0, 1),
        anim: { type: animKinds.has(L.anim && L.anim.type) ? L.anim.type : "none", speed: num(L.anim && L.anim.speed, 1, 0, 6), amount: num(L.anim && L.anim.amount, 1, 0, 6) }
      };
      let layer = null;
      if (L.type === "shape" && shapeKinds.has(L.shape)) layer = makeShape(L.shape, { w: num(L.w, 200, 1, 8000), h: num(L.h, 200, 1, 8000), fill: col(L.fill, "#3ee0c8"), fill2: col(L.fill2, "#7a5cff"), fillMode: ["solid", "gradient", "none"].includes(L.fillMode) ? L.fillMode : "solid", stroke: col(L.stroke, "#ffffff"), strokeWidth: num(L.strokeWidth, 0, 0, 200), radius: num(L.radius, 16, 0, 2000), points: Math.round(num(L.points, 5, 3, 24)), seed: Math.round(num(L.seed, 1, 0, 1e6)), caps: L.caps === true, detail: Math.round(num(L.detail, 0, 0, 40)), snow: num(L.snow, 0.5, 0, 1), shade: L.shade === true, fadeDir: FADES.some(f => f[0] === L.fadeDir) ? L.fadeDir : "down" });
      if (layer && VARIANTS[L.shape]) layer.variant = VARIANTS[L.shape].some(v => v[0] === L.variant) ? L.variant : VARIANTS[L.shape][0][0];
      else if (L.type === "text") layer = makeText(String(L.text || "").slice(0, 400), { font: FONTS.some(f => f[0] === L.font) ? L.font : FONTS[0][0], size: num(L.size, 100, 4, 2000), weight: [400, 600, 800, 900].includes(L.weight) ? L.weight : 800, color: col(L.color, "#ffffff"), color2: isColor(L.color2) ? L.color2 : "", stroke: col(L.stroke, "#000000"), strokeWidth: num(L.strokeWidth, 0, 0, 100), italic: L.italic === true, letter: num(L.letter, 0, -20, 100) });
      else if (L.type === "sticker") layer = makeSticker(String(L.emoji || "⭐").slice(0, 16), { size: num(L.size, 150, 4, 3000) });
      else if (L.type === "effect" && effectKinds.has(L.effect)) layer = makeEffect(L.effect, { color: col(L.color, "#ffffff"), color2: col(L.color2, "#ffffff"), density: num(L.density, 1, 0.05, 4), speed: num(L.speed, 1, 0, 5), size: num(L.size, 1, 0.1, 5), seed: Math.round(num(L.seed, 1, 0, 1e7)) });
      else if (L.type === "image" && d.assets[L.asset]) layer = makeImage(L.asset, num(L.w, 400, 1, 10000), num(L.h, 300, 1, 10000), { crop: ["none", "round", "circle"].includes(L.crop) ? L.crop : "none", radius: num(L.radius, 30, 0, 2000), bright: num(L.bright, 100, 0, 300), sat: num(L.sat, 100, 0, 300), blurAmt: num(L.blurAmt, 0, 0, 40), hueShift: num(L.hueShift, 0, -180, 180) });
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
    // The game bar and button effect made in the Theme Maker (checked by bar-fx.js).
    const FX = typeof window !== "undefined" && window.InaboxBarFx;
    if (FX && raw.bar && typeof raw.bar === "object") d.bar = FX.cleanBar(raw.bar);
    if (FX && raw.hover && typeof raw.hover === "object") d.hover = FX.cleanHover(raw.hover);
    const CFX = typeof window !== "undefined" ? window.InaboxCursorFx : null;
    if (CFX && raw.cursor && typeof raw.cursor === "object") d.cursor = CFX.cleanCursor(raw.cursor);
    if (CFX && raw.trail && typeof raw.trail === "object") d.trail = CFX.cleanTrail(raw.trail);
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
    if (L.fillMode === "gradient") {
      const d = L.fadeDir || "down";
      const g = d === "center" ? ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(hw, hh)) : d === "up" ? ctx.createLinearGradient(0, hh, 0, -hh) : d === "right" ? ctx.createLinearGradient(-hw, 0, hw, 0) : d === "left" ? ctx.createLinearGradient(hw, 0, -hw, 0) : ctx.createLinearGradient(0, -hh, 0, hh);
      g.addColorStop(0, L.fill); g.addColorStop(1, L.fill2); return g;
    }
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
      case "glow": {
        ctx.save(); ctx.scale(hw, hh); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, rgba(L.fill, 0.9)); g.addColorStop(0.3, rgba(L.fill, 0.5)); g.addColorStop(0.65, rgba(L.fill, 0.15)); g.addColorStop(1, rgba(L.fill, 0));
        ctx.shadowBlur = 0; ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore(); break;
      }
      case "orb": {
        const r = Math.min(hw, hh); ctx.arc(0, 0, r, 0, TAU);
        const g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.05, 0, 0, r);
        g.addColorStop(0, "#fffdf0"); g.addColorStop(0.35, L.fill); g.addColorStop(1, L.fillMode === "gradient" ? L.fill2 : L.fill);
        ctx.fillStyle = g; ctx.fill(); break;
      }
      case "fullmoon": {
        const r = Math.min(hw, hh); ctx.arc(0, 0, r, 0, TAU);
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r); g.addColorStop(0, L.fill); g.addColorStop(1, L.fillMode === "gradient" ? L.fill2 : L.fill);
        ctx.fillStyle = g; ctx.fill();
        ctx.save(); ctx.clip(); ctx.shadowBlur = 0; ctx.fillStyle = "rgba(120,110,90,.16)";
        [[-0.35, -0.2, 0.22], [0.3, 0.15, 0.16], [0.05, 0.45, 0.12], [0.4, -0.4, 0.1], [-0.2, 0.35, 0.08]].forEach(([x, y, c]) => { ctx.beginPath(); ctx.arc(x * r, y * r, c * r, 0, TAU); ctx.fill(); });
        ctx.restore(); break;
      }
      case "retrosun": {
        const r = Math.min(hw, hh), step = r * 0.17, off = (t * 0.25 % 1) * step;
        ctx.save(); ctx.arc(0, 0, r, 0, TAU); ctx.closePath(); ctx.fillStyle = "rgba(0,0,0,0)"; ctx.fill(); ctx.clip();
        ctx.beginPath(); ctx.rect(-r - 2, -r - 2, r * 2 + 4, r * 2 + 4);
        for (let i = -1; i < 8; i++) { const y = r * 0.05 + i * step + off; if (y < 0 || y > r) continue; const th = Math.max(1, (y / r) * step * 0.55); ctx.rect(-r - 2, y, r * 2 + 4, th); }
        const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, L.fill); g.addColorStop(1, L.fillMode === "gradient" ? L.fill2 : L.fill);
        ctx.fillStyle = g; ctx.fill("evenodd"); ctx.restore(); break;
      }
      case "mountains": case "hills": case "pines": case "city": case "waves": case "castle": case "island": case "mountain": case "hill": case "tree":
        drawScenery(ctx, L, t, hw, hh); break;
    }
  }
  // Snow on the high parts of the current path. Snow amount sets how far down it reaches.
  function snowCap(ctx, L, hw, hh, topY) {
    const r = rng((L.seed || 1) * 7 + 3), top = topY == null ? -hh : topY, amt = L.snow == null ? 0.5 : L.snow;
    const line = top + (hh - top) * amt * 0.85;
    ctx.save(); ctx.clip(); ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.moveTo(-hw - 2, top - 4); ctx.lineTo(hw + 2, top - 4);
    const N = 36; for (let i = N; i >= 0; i--) ctx.lineTo(-hw + i / N * hw * 2, line + (r() - 0.35) * (hh - top) * 0.09 * (i % 2 ? 1 : -0.6));
    ctx.closePath();
    const g = ctx.createLinearGradient(0, top, 0, line); g.addColorStop(0, "rgba(250,252,255,.96)"); g.addColorStop(1, "rgba(220,232,250,.8)");
    ctx.fillStyle = g; ctx.fill(); ctx.restore();
  }
  // One mountain in its box, in one of several shapes.
  function drawMountain(ctx, L, hw, hh, r) {
    const v = L.variant || "peak", pts = [[-hw, hh]];
    const side = (x0, y0, x1, y1, n, j) => { for (let k = 1; k < n; k++) { const t = k / n; pts.push([x0 + (x1 - x0) * t + (r() - 0.5) * hw * 0.05, y0 + (y1 - y0) * t + (r() - 0.5) * hh * j]); } pts.push([x1, y1]); };
    let px = 0, py = -hh;
    if (v === "round") {
      ctx.moveTo(-hw, hh); ctx.bezierCurveTo(-hw * 0.55, hh * 0.1, -hw * 0.38, -hh, 0, -hh); ctx.bezierCurveTo(hw * 0.38, -hh, hw * 0.55, hh * 0.1, hw, hh); ctx.closePath();
    } else {
      if (v === "peak") { px = (r() - 0.5) * hw * 0.3; side(-hw, hh, px, -hh, 4, 0.12); side(px, -hh, hw, hh, 4, 0.12); }
      else if (v === "jagged") { px = (r() - 0.5) * hw * 0.2; side(-hw, hh, px, -hh, 8, 0.24); side(px, -hh, hw, hh, 8, 0.24); }
      else if (v === "twin") { px = -hw * 0.3; side(-hw, hh, px, -hh, 3, 0.1); side(px, -hh, hw * 0.04, -hh * 0.38, 2, 0.06); side(hw * 0.04, -hh * 0.38, hw * 0.36, -hh * 0.72, 2, 0.06); side(hw * 0.36, -hh * 0.72, hw, hh, 3, 0.1); }
      else if (v === "mesa") { px = 0; pts.push([-hw * 0.7, hh * 0.35], [-hw * 0.55, -hh * 0.55], [-hw * 0.46, -hh]); side(-hw * 0.46, -hh, hw * 0.44, -hh * 0.96, 5, 0.03); pts.push([hw * 0.56, -hh * 0.45], [hw * 0.68, hh * 0.4]); }
      else { px = 0; side(-hw, hh, -hw * 0.17, -hh * 0.8, 3, 0.06); pts.push([-hw * 0.1, -hh * 0.72], [hw * 0.1, -hh * 0.72], [hw * 0.17, -hh * 0.8]); side(hw * 0.17, -hh * 0.8, hw, hh, 3, 0.06); py = -hh * 0.8; }
      pts.push([hw, hh]);
      pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
    }
    if (L.fillMode !== "none") { ctx.fillStyle = shapeFill(ctx, L, hw, hh); ctx.fill(); }
    if (L.shade || v === "mesa" || (v === "volcano" && L.caps)) {
      ctx.save(); ctx.clip(); ctx.shadowBlur = 0;
      if (L.shade) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(hw + 4, hh + 4); ctx.lineTo(px + hw * 0.12, hh + 4); ctx.closePath(); ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.fill(); }
      if (v === "mesa") { ctx.fillStyle = "rgba(0,0,0,.12)"; for (let k = 0; k < 4; k++) ctx.fillRect(-hw, -hh * 0.6 + k * hh * 0.42, hw * 2, hh * 0.08); }
      if (v === "volcano" && L.caps) {
        const g = ctx.createRadialGradient(0, -hh * 0.75, 0, 0, -hh * 0.75, hw * 0.45); g.addColorStop(0, "rgba(255,210,80,.95)"); g.addColorStop(0.35, "rgba(255,90,30,.75)"); g.addColorStop(1, "rgba(255,60,20,0)");
        ctx.fillStyle = g; ctx.fillRect(-hw, -hh, hw * 2, hh * 1.2);
        ctx.strokeStyle = "rgba(255,120,40,.85)"; ctx.lineWidth = Math.max(2, hw * 0.025); ctx.lineCap = "round";
        for (let k = 0; k < 3; k++) { const sx = (k - 1) * hw * 0.08; ctx.beginPath(); ctx.moveTo(sx, -hh * 0.74); ctx.quadraticCurveTo(sx + (k - 1) * hw * 0.25, -hh * 0.2, sx + (k - 1) * hw * 0.38 + (r() - 0.5) * hw * 0.1, hh * 0.1 * r()); ctx.stroke(); }
      }
      ctx.restore();
    }
    if (L.caps && v !== "volcano") {
      ctx.beginPath();
      if (v === "round") { ctx.moveTo(-hw, hh); ctx.bezierCurveTo(-hw * 0.55, hh * 0.1, -hw * 0.38, -hh, 0, -hh); ctx.bezierCurveTo(hw * 0.38, -hh, hw * 0.55, hh * 0.1, hw, hh); }
      else pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); snowCap(ctx, L, hw, hh, v === "mesa" ? -hh * 0.98 : -hh);
      ctx.beginPath();
      if (v === "round") { ctx.moveTo(-hw, hh); ctx.bezierCurveTo(-hw * 0.55, hh * 0.1, -hw * 0.38, -hh, 0, -hh); ctx.bezierCurveTo(hw * 0.38, -hh, hw * 0.55, hh * 0.1, hw, hh); }
      else pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
    }
    if (L.strokeWidth > 0) { ctx.shadowBlur = 0; ctx.lineWidth = L.strokeWidth; ctx.strokeStyle = L.stroke; ctx.lineJoin = "round"; ctx.stroke(); }
  }
  // One tree. Leaves use the first color, the trunk the second.
  function drawTree(ctx, L, hw, hh, r, v) {
    const H = hh * 2, leaf = shapeFill(ctx, L, hw, hh), trunk = L.fill2, outline = () => { if (L.strokeWidth > 0) { ctx.save(); ctx.shadowBlur = 0; ctx.lineWidth = L.strokeWidth; ctx.strokeStyle = L.stroke; ctx.lineJoin = "round"; ctx.stroke(); ctx.restore(); } };
    const fillPath = (style, build) => { ctx.beginPath(); build(); ctx.fillStyle = style; ctx.fill(); outline(); };
    if (v === "pine" || v === "snowy") {
      fillPath(trunk, () => ctx.rect(-hw * 0.09, hh - H * 0.2, hw * 0.18, H * 0.2));
      const tiers = [];
      for (let k = 0; k < 3; k++) { const yt = -hh + k * 0.22 * H, yb = yt + 0.4 * H, w2 = hw * (0.5 + 0.25 * k); tiers.push([yt, yb, w2]); }
      fillPath(leaf, () => tiers.forEach(([yt, yb, w2]) => { ctx.moveTo(0, yt); ctx.lineTo(w2, yb); ctx.lineTo(-w2, yb); ctx.closePath(); }));
      if (v === "snowy") {
        ctx.save(); ctx.shadowBlur = 0; ctx.fillStyle = "rgba(248,251,255,.95)";
        tiers.forEach(([yt, yb, w2]) => { const k = 0.38; ctx.beginPath(); ctx.moveTo(0, yt); ctx.lineTo(w2 * k, yt + (yb - yt) * k); ctx.lineTo(w2 * k * 0.4, yt + (yb - yt) * k * 0.82); ctx.lineTo(0, yt + (yb - yt) * k); ctx.lineTo(-w2 * k * 0.5, yt + (yb - yt) * k * 0.85); ctx.lineTo(-w2 * k, yt + (yb - yt) * k); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, yb, w2 * 0.9, H * 0.018, 0, 0, TAU); ctx.fill(); });
        ctx.restore();
      }
    } else if (v === "round") {
      fillPath(trunk, () => { ctx.moveTo(-hw * 0.11, hh); ctx.lineTo(-hw * 0.07, hh - H * 0.45); ctx.lineTo(hw * 0.07, hh - H * 0.45); ctx.lineTo(hw * 0.11, hh); ctx.closePath(); });
      const cr = Math.min(hw * 0.6, H * 0.24), cy = -hh + cr * 1.75;
      fillPath(leaf, () => [[0, -cr * 0.35, 1], [-cr * 0.7, cr * 0.15, 0.78], [cr * 0.7, cr * 0.15, 0.78], [0, cr * 0.45, 0.8], [-cr * 0.3, -cr * 0.75, 0.6], [cr * 0.4, -cr * 0.65, 0.6]].forEach(([dx, dy, k]) => { ctx.moveTo(dx + cr * k, cy + dy); ctx.arc(dx, cy + dy, cr * k, 0, TAU); }));
    } else if (v === "palm") {
      const tx = hw * 0.22, ty = -hh + H * 0.2, Lf = Math.min(hw * 0.95, H * 0.36);
      ctx.save(); ctx.beginPath(); ctx.moveTo(-hw * 0.12, hh); ctx.quadraticCurveTo(hw * 0.12, hh - H * 0.45, tx, ty); ctx.lineWidth = Math.max(4, hw * 0.13); ctx.strokeStyle = trunk; ctx.lineCap = "round"; ctx.stroke();
      ctx.globalAlpha *= 0.25; ctx.setLineDash([2, Math.max(4, H * 0.03)]); ctx.strokeStyle = "#000"; ctx.lineWidth = Math.max(4, hw * 0.13); ctx.stroke(); ctx.restore();
      fillPath(leaf, () => { for (let i = 0; i < 8; i++) {
        const a = -Math.PI * 0.98 + i * (Math.PI * 0.96 / 7), ca = Math.cos(a), sa = Math.sin(a);
        const ex = tx + ca * Lf, ey = ty + sa * Lf * 0.42 + Math.abs(ca) * Lf * 0.42, mx = tx + ca * Lf * 0.55, my = ty + sa * Lf * 0.55 - Lf * 0.16, wv = Lf * 0.13;
        ctx.moveTo(tx, ty); ctx.quadraticCurveTo(mx, my - wv, ex, ey); ctx.quadraticCurveTo(mx, my + wv, tx, ty);
      } });
      fillPath(L.fill2 === "#5a3a22" ? "#4a2e18" : trunk, () => [[-0.05, 0.03], [0.05, 0.04], [0, 0.07]].forEach(([dx, dy]) => { const cr = Math.max(2, hw * 0.06); ctx.moveTo(tx + dx * H + cr, ty + dy * H); ctx.arc(tx + dx * H, ty + dy * H, cr, 0, TAU); }));
    } else if (v === "bush") {
      // Bushes fill their box: wide blobs along the ground.
      const rx = hw * 0.42, ry = hh * 0.62;
      fillPath(leaf, () => [[-hw * 0.52, 0.72], [0, 1], [hw * 0.52, 0.78], [-hw * 0.24, 0.88], [hw * 0.26, 0.86]].forEach(([dx, k]) => { const y = hh - ry * k; ctx.moveTo(dx + rx * k, y); ctx.ellipse(dx, y, rx * k, ry * k, 0, 0, TAU); }));
      ctx.save(); ctx.shadowBlur = 0; ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.beginPath(); ctx.ellipse(-hw * 0.12, hh - ry * 1.35, rx * 0.35, ry * 0.18, -0.3, 0, TAU); ctx.fill(); ctx.restore();
    } else {
      ctx.save(); ctx.shadowBlur = 0; ctx.strokeStyle = trunk; ctx.lineCap = "round";
      const branch = (x, y, a, len, w, d) => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.lineWidth = w; ctx.stroke(); if (d > 0) { branch(x2, y2, a - 0.35 - r() * 0.3, len * (0.68 + r() * 0.1), w * 0.66, d - 1); branch(x2, y2, a + 0.3 + r() * 0.3, len * (0.64 + r() * 0.12), w * 0.66, d - 1); } };
      branch(0, hh, -Math.PI / 2, H * 0.34, hw * 0.16, 5);
      ctx.restore();
    }
  }
  function drawScenery(ctx, L, t, hw, hh) {
    const r = rng(L.seed || 1);
    if (L.shape === "mountains") {
      // A ridge across the width. The ridge style and the number of peaks are up to you.
      const v = L.variant || "natural", n0 = Math.max(2, Math.round(L.detail || 7));
      let fn;
      if (v === "sharp" || v === "rounded") {
        const pk = []; for (let k = 0; k < n0; k++) pk.push([(k + 0.5) / n0 + (r() - 0.5) * 0.6 / n0, 0.35 + r() * 0.65, (0.7 + r() * 0.8) / n0]);
        fn = u => pk.reduce((m, [p, h, w]) => { const d = Math.abs(u - p) / w; return Math.max(m, d >= 1 ? 0 : h * (v === "sharp" ? 1 - d : (Math.cos(Math.PI * d) + 1) / 2)); }, 0.1);
      } else {
        const wts = v === "jagged" ? [[n0, 0.5], [n0 * 3 + 1, 0.27], [n0 * 9 - 1, 0.23]] : [[n0, 0.62], [n0 * 2 + 1, 0.26], [n0 * 6 - 1, 0.12]];
        const layers = wts.map(([n, w]) => { const a = []; for (let i = 0; i <= n; i++) a.push(r()); return [a, w]; });
        const smooth = v === "jagged" ? (k => k) : (k => (1 - Math.cos(k * Math.PI)) / 2);
        fn = u => layers.reduce((sum, [a, w]) => { const f = u * (a.length - 1), i = Math.floor(f), c = smooth(f - i); return sum + (a[i] * (1 - c) + a[Math.min(a.length - 1, i + 1)] * c) * w; }, 0);
      }
      const N = v === "jagged" ? 220 : 140, ys = []; let lo = Infinity, hi = -Infinity;
      for (let i = 0; i <= N; i++) { const val = fn(i / N); ys.push(val); lo = Math.min(lo, val); hi = Math.max(hi, val); }
      let norm = ys.map(val => (val - lo) / ((hi - lo) || 1));
      if (v === "mesas") norm = norm.map(k => Math.min(k, 0.62) / 0.62);
      const Y = norm.map(k => hh - (0.18 + 0.82 * (v === "natural" || v === "jagged" ? Math.pow(k, 1.35) : k)) * hh * 2);
      const X = i => -hw + i / N * hw * 2;
      ctx.moveTo(-hw, hh); for (let i = 0; i <= N; i++) ctx.lineTo(X(i), Y[i]); ctx.lineTo(hw, hh); ctx.closePath();
      paint(ctx, L, hw, hh);
      if (L.caps) snowCap(ctx, L, hw, hh);
    } else if (L.shape === "mountain") {
      drawMountain(ctx, L, hw, hh, r);
    } else if (L.shape === "hill") {
      const v = L.variant || "round";
      if (v === "round") ctx.ellipse(0, hh, hw, hh * 2, 0, Math.PI, TAU);
      else if (v === "steep") { ctx.moveTo(-hw, hh); ctx.bezierCurveTo(-hw * 0.3, hh * 0.6, -hw * 0.22, -hh, 0, -hh); ctx.bezierCurveTo(hw * 0.22, -hh, hw * 0.3, hh * 0.6, hw, hh); }
      else {
        const ph = r() * 6, N = 80; let mx = 0; const f = [];
        for (let i = 0; i <= N; i++) { const u = i / N, val = Math.pow(Math.sin(Math.PI * u), 0.8) * (0.78 + 0.22 * Math.cos(6 * Math.PI * u + ph)); f.push(val); mx = Math.max(mx, val); }
        ctx.moveTo(-hw, hh); f.forEach((val, i) => ctx.lineTo(-hw + i / N * hw * 2, hh - val / mx * hh * 2));
      }
      ctx.closePath(); paint(ctx, L, hw, hh);
    } else if (L.shape === "tree") {
      drawTree(ctx, L, hw, hh, r, L.variant || "pine", 0, 0, 1);
    } else if (L.shape === "hills") {
      ctx.moveTo(-hw, hh); const n = Math.max(1, L.detail || 5), ph = r() * 6;
      for (let i = 0; i <= 80; i++) { const x = -hw + i / 80 * hw * 2; const y = -hh * 0.2 + Math.sin(i / 80 * Math.PI * n * 0.5 + ph) * hh * 0.45 + Math.sin(i / 80 * Math.PI * 3.3 + ph * 2) * hh * 0.25; ctx.lineTo(x, y); }
      ctx.lineTo(hw, hh); ctx.closePath(); paint(ctx, L, hw, hh);
    } else if (L.shape === "pines") {
      let x = -hw - 30; const v = L.variant || "pine", gap = 1 / Math.max(0.3, (L.detail || 10) / 10);
      if (v === "pine") {
        while (x < hw + 30) { const th = hh * (0.9 + r() * 1.1), tw = th * 0.42; const base = hh; ctx.moveTo(x, base - th); ctx.lineTo(x + tw / 2, base - th * 0.55); ctx.lineTo(x + tw * 0.28, base - th * 0.55); ctx.lineTo(x + tw * 0.62, base - th * 0.15); ctx.lineTo(x - tw * 0.62, base - th * 0.15); ctx.lineTo(x - tw * 0.28, base - th * 0.55); ctx.lineTo(x - tw / 2, base - th * 0.55); ctx.closePath(); x += tw * (0.45 + r() * 0.5) * gap; }
      } else {
        while (x < hw + 30) {
          const th = hh * (0.8 + r() * 1.1), round = v === "round" || (v === "mixed" && r() < 0.5);
          if (round) { const cr = th * 0.3; [[0, -th + cr], [-cr * 0.6, -th + cr * 1.5], [cr * 0.6, -th + cr * 1.5]].forEach(([dx, dy]) => { ctx.moveTo(x + dx + cr, hh + dy); ctx.arc(x + dx, hh + dy, cr, 0, TAU); }); ctx.rect(x - th * 0.04, hh - th * 0.4, th * 0.08, th * 0.4); x += cr * (1.4 + r() * 0.9) * gap; }
          else { const tw = th * 0.42; ctx.moveTo(x, hh - th); ctx.lineTo(x + tw * 0.6, hh - th * 0.12); ctx.lineTo(x - tw * 0.6, hh - th * 0.12); ctx.closePath(); x += tw * (0.45 + r() * 0.5) * gap; }
        }
      }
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
    // Extra room around the puffs so the soft edge is never cut off square.
    c = document.createElement("canvas"); c.width = 380; c.height = 200; const x = c.getContext("2d");
    if (canFilter) x.filter = "blur(12px)";
    x.fillStyle = rgba(color, 0.85);
    [[120, 115, 50], [180, 95, 62], [245, 110, 48], [150, 130, 40], [220, 130, 44], [280, 125, 32]].forEach(([cx, cy, r]) => { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); });
    spriteCache.set(k, c); return c;
  }
  function glyphStrip(glyphs, c1, c2) {
    const k = "glyph" + c1 + c2; let e = spriteCache.get(k); if (e) return e;
    const cell = 36, c = document.createElement("canvas"); c.width = cell * glyphs.length; c.height = cell * 2;
    const x = c.getContext("2d"); x.font = "700 30px 'Courier New', monospace"; x.textAlign = "center"; x.textBaseline = "middle";
    [...glyphs].forEach((g, i) => { x.fillStyle = c1; x.fillText(g, i * cell + cell / 2, cell / 2); x.fillStyle = c2; x.fillText(g, i * cell + cell / 2, cell * 1.5); });
    e = { canvas: c, cell }; spriteCache.set(k, e); return e;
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
        const fs = 18 * sz, cols = Math.max(4, Math.round(vw / fs * 0.55 * d)), P = parts(L, cols, 4), glyphs = "01";
        // Letters are drawn once into a strip and copied, which is much faster than drawing text.
        const strip = glyphStrip(glyphs, L.color, L.color2), gw = strip.cell, scale = fs / gw;
        P.forEach((p, ci) => { const x = vx + p[0] * vw, trail = 10 + Math.floor(p[3] * 16), head = mod(p[1] * vh + t * (90 + p[2] * 160) * sp, vh + trail * fs); for (let k = 0; k < trail; k++) { const y = vy + head - k * fs; if (y < vy - fs || y > vy + vh + fs) continue; const n = Math.floor(t * 8 * sp) + k * 7 + ci * 13, gi = Math.floor(Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1 * glyphs.length); ctx.globalAlpha = (k === 0 ? 1 : (1 - k / trail) * 0.8) * L.opacity; ctx.drawImage(strip.canvas, gi * gw, k === 0 ? gw : 0, gw, gw, x - fs / 2, y - fs * 0.8, gw * scale, gw * scale); } });
        break;
      }
      case "shooting": { const P = parts(L, Math.max(2, Math.round(8 * d)), 5); ctx.lineCap = "round"; P.forEach(p => { const per = 2 + p[2] * 4, ph = mod(t * sp + p[3] * per, per), dur = 1.1; if (ph > dur) return; const k = ph / dur, sx = vx + p[0] * vw * 0.8, sy = vy + p[1] * vh * 0.45, len = 300 * sz, x = sx + k * 600, y = sy + k * 300; const g = ctx.createLinearGradient(x, y, x - len, y - len * 0.5); g.addColorStop(0, L.color); g.addColorStop(1, rgba(L.color2, 0)); const a = Math.sin(k * Math.PI) * L.opacity; ctx.globalAlpha = a * 0.35; ctx.strokeStyle = g; ctx.lineWidth = 9 * sz; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.6, y - len * 0.3); ctx.stroke(); ctx.globalAlpha = a; ctx.lineWidth = 3 * sz; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len, y - len * 0.5); ctx.stroke(); ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x, y, 3.2 * sz, 0, TAU); ctx.fill(); }); break; }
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
          const g = ctx.createLinearGradient(0, base - amp, 0, base + 220 * sz + amp); g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.35, rgba(c, Math.min(0.45, 0.2 * d))); g.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = g; ctx.fill();
        }
        ctx.globalCompositeOperation = prev; break;
      }
      case "grid": {
        const hy = vy + vh * 0.58, cx = vx + vw / 2, bottom = vy + vh;
        ctx.strokeStyle = L.color; ctx.lineWidth = 1.6 * sz;
        const g = ctx.createLinearGradient(0, hy, 0, bottom); g.addColorStop(0, rgba(L.color2, 0)); g.addColorStop(1, rgba(L.color2, 0.18)); ctx.fillStyle = g; ctx.fillRect(vx, hy, vw, bottom - hy);
        ctx.beginPath();
        const lines = Math.round(14 * d) + 6;
        for (let i = -lines; i <= lines; i++) { const bx = cx + i * (vw / lines) * 1.6; ctx.moveTo(cx + i * 6, hy); ctx.lineTo(bx, bottom); }
        const off = mod(t * sp * 0.6, 1);
        for (let k = 0; k < 14; k++) { const z = (k + off) / 14, y = hy + (bottom - hy) * z * z; ctx.moveTo(vx, y); ctx.lineTo(vx + vw, y); }
        // A wide faint pass under the thin lines gives a glow without slow canvas shadows.
        ctx.save(); ctx.globalAlpha *= 0.25; ctx.lineWidth = 6 * sz; ctx.stroke(); ctx.restore();
        ctx.stroke();
        ctx.fillStyle = rgba(L.color2, 0.5); ctx.fillRect(vx, hy - 1, vw, 2);
        break;
      }
      case "lava": {
        const P = parts(L, Math.max(2, Math.round(7 * d)), 5), prev = ctx.globalCompositeOperation; ctx.globalCompositeOperation = "lighter";
        P.forEach(p => { const x = vx + vw * (0.15 + 0.7 * (0.5 + 0.5 * Math.sin(t * sp * (0.08 + p[2] * 0.1) + p[0] * 9))), y = vy + vh * (0.1 + 0.8 * (0.5 + 0.5 * Math.sin(t * sp * (0.06 + p[3] * 0.08) + p[1] * 9))), r = (140 + p[4] * 180) * sz; const g = ctx.createRadialGradient(x, y, 0, x, y, r); const c = p[4] > 0.5 ? L.color : L.color2; g.addColorStop(0, rgba(c, 0.85)); g.addColorStop(0.5, rgba(c, 0.35)); g.addColorStop(1, rgba(c, 0)); ctx.fillStyle = g; ctx.globalAlpha = L.opacity; ctx.fillRect(x - r, y - r, r * 2, r * 2); });
        ctx.globalCompositeOperation = prev; break;
      }
      case "lightning": {
        // Dark storm clouds stay on screen; bright strikes flash every couple of seconds.
        const per = Math.max(0.9, 3 / Math.max(0.1, sp * d)), cyc = Math.floor(t / per), ph = t - cyc * per;
        const cl = ctx.createLinearGradient(0, vy, 0, vy + vh * 0.45);
        cl.addColorStop(0, rgba("#05070d", 0.55 * L.opacity)); cl.addColorStop(1, rgba("#05070d", 0));
        ctx.globalAlpha = 1; ctx.fillStyle = cl; ctx.fillRect(vx, vy, vw, vh * 0.45);
        const puff = cloudSprite("#3a4256");
        for (let i = 0; i < 7; i++) { const w = 520 * sz, x = vx + mod(i * vw / 6 + t * 12 * sp, vw + w) - w * 0.6, y = vy - 40 + (i % 3) * 34; ctx.globalAlpha = 0.75 * L.opacity; ctx.drawImage(puff, x, y, w, w * 0.53); }
        if (ph < 0.7) {
          const flash = ph < 0.08 ? 1 : ph < 0.16 ? 0.3 : ph < 0.26 ? 0.85 : Math.max(0, 1 - (ph - 0.26) / 0.44);
          ctx.globalAlpha = flash * 0.32 * L.opacity; ctx.fillStyle = L.color2; ctx.fillRect(vx, vy, vw, vh);
          const r = rng(cyc * 7919 + L.seed); let x = vx + vw * (0.12 + r() * 0.76), y = vy + 40;
          const pts = [[x, y]];
          while (y < vy + vh * (0.6 + r() * 0.3)) { x += (r() - 0.5) * 110; y += 30 + r() * 50; pts.push([x, y]); }
          const bolt = (list, w, a) => { ctx.globalAlpha = flash * a * L.opacity; ctx.lineWidth = w; ctx.beginPath(); list.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
          ctx.strokeStyle = L.color; ctx.lineCap = "round"; ctx.lineJoin = "round";
          bolt(pts, 16 * sz, 0.18); bolt(pts, 7 * sz, 0.35); bolt(pts, 3 * sz, 1);
          // A couple of side branches.
          for (let k = 0; k < 2; k++) { const i0 = 1 + Math.floor(r() * (pts.length - 2)); let [bx, by] = pts[i0]; const br = [[bx, by]], dir = r() < 0.5 ? -1 : 1; for (let j = 0; j < 3; j++) { bx += dir * (20 + r() * 50); by += 25 + r() * 35; br.push([bx, by]); } bolt(br, 2 * sz, 0.7); }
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
        P.forEach(p => { const w = (fog ? 800 : 400 + p[2] * 300) * sz, h = w * (fog ? 0.34 : 0.53), x = vx + mod(p[0] * (vw + w) + t * sp * (8 + p[3] * 18), vw + w) - w, y = fog ? vy + vh * (0.55 + p[1] * 0.4) : vy + p[1] * vh * 0.55; ctx.globalAlpha = (fog ? 0.35 : 0.85) * L.opacity; ctx.drawImage(cloudSprite(p[3] > 0.5 ? L.color : L.color2), x, y, w, h); });
        break;
      }
      case "rays": {
        const P = parts(L, Math.max(2, Math.round(7 * d)), 5), prev = ctx.globalCompositeOperation; ctx.globalCompositeOperation = "lighter";
        P.forEach(p => {
          const x0 = vx + p[0] * vw, y0 = vy - 60, ang = (p[1] - 0.5) * 0.6 + Math.sin(t * sp * 0.25 + p[2] * 6) * 0.07, len = vh * 1.25;
          const w0 = (20 + p[3] * 60) * sz, w1 = w0 * 4, dx = Math.sin(ang), dy = Math.cos(ang);
          const a = (0.45 + 0.55 * Math.sin(t * sp * 0.6 + p[4] * 6)) * 0.28 * L.opacity;
          const g = ctx.createLinearGradient(x0, y0, x0 + dx * len, y0 + dy * len); g.addColorStop(0, rgba(p[4] > 0.5 ? L.color : L.color2, a)); g.addColorStop(1, rgba(L.color, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 - w0 / 2 * dy, y0 + w0 / 2 * dx); ctx.lineTo(x0 + w0 / 2 * dy, y0 - w0 / 2 * dx); ctx.lineTo(x0 + dx * len + w1 / 2 * dy, y0 + dy * len - w1 / 2 * dx); ctx.lineTo(x0 + dx * len - w1 / 2 * dy, y0 + dy * len + w1 / 2 * dx); ctx.closePath(); ctx.fill();
        });
        ctx.globalCompositeOperation = prev; break;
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
    if (L.type === "drawing") { const b = drawingCanvas(L).b; return b || { x: -20, y: -20, w: 40, h: 40 }; }
    return { x: -SW / 2, y: -SH / 2, w: SW, h: SH };
  }
  // Layers that look the same every frame (text, stickers, pictures, most shapes) are drawn
  // once into a small picture, glow included, and that picture is reused. Glow (canvas
  // shadow) is slow, so this keeps animated themes smooth.
  const TIME_SHAPES = new Set(["sun", "city", "waves", "island", "retrosun"]);
  const sprites = new Map();
  function spriteKey(L) { return [L.type, L.shape, L.w, L.h, L.fill, L.fill2, L.fillMode, L.stroke, L.strokeWidth, L.radius, L.points, L.seed, L.caps, L.variant, L.detail, L.snow, L.shade, L.fadeDir, L.text, L.font, L.size, L.weight, L.color, L.color2, L.italic, L.letter, L.emoji, L.asset, L.crop, L.glow, L.glowColor].join("|"); }
  function drawContent(ctx, L, t, o) {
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
        if (L.crop !== "none") { ctx.beginPath(); if (L.crop === "circle") ctx.ellipse(0, 0, L.w / 2, L.h / 2, 0, 0, TAU); else if (ctx.roundRect) ctx.roundRect(-L.w / 2, -L.h / 2, L.w, L.h, L.radius); else ctx.rect(-L.w / 2, -L.h / 2, L.w, L.h); ctx.clip(); }
        ctx.drawImage(img, -L.w / 2, -L.h / 2, L.w, L.h);
      }
    } else if (L.type === "drawing") {
      const c = drawingCanvas(L);
      if (c.canvas) ctx.drawImage(c.canvas, c.b.x, c.b.y, c.b.w, c.b.h);
    }
  }
  function spriteFor(L, k, o) {
    if (L.type === "drawing" || (L.type === "shape" && TIME_SHAPES.has(L.shape))) return null;
    if (L.type === "image") { const img = o.images && o.images.get(L.asset); if (!img || !img.complete || !img.naturalWidth) return null; }
    // Resolution in steps, so small size changes reuse the same picture.
    let q = Math.pow(2, Math.ceil(Math.log2(Math.max(0.05, k)) * 3) / 3);
    const scratch = spriteCanvasCtx();
    const box = layerBox(L, scratch), pad = (L.glow || 0) * 1.6 + (L.strokeWidth || 0) + 6;
    const W = box.w + pad * 2, H = box.h + pad * 2;
    q = Math.min(q, 2400 / W, 2400 / H);
    const key = spriteKey(L) + "|" + q.toFixed(4);
    const hit = sprites.get(L.id);
    if (hit && hit.key === key) { hit.used = performance.now(); return hit; }
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(W * q)); c.height = Math.max(1, Math.ceil(H * q));
    const x = c.getContext("2d"); x.scale(q, q); x.translate(pad - box.x, pad - box.y);
    if (L.glow > 0) { x.shadowColor = mainColor(L); x.shadowBlur = L.glow * q; }
    drawContent(x, L, 0, o);
    const e = { key, canvas: c, x: box.x - pad, y: box.y - pad, w: W, h: H, used: performance.now() };
    sprites.set(L.id, e);
    if (sprites.size > 400) { const old = [...sprites.entries()].sort((a, b) => a[1].used - b[1].used).slice(0, 150); old.forEach(([id]) => sprites.delete(id)); }
    return e;
  }
  let scratchCtx = null;
  function spriteCanvasCtx() { if (!scratchCtx) scratchCtx = document.createElement("canvas").getContext("2d"); return scratchCtx; }
  function drawLayer(ctx, L, t, view, o) {
    if (L.hidden) return;
    // Mouse depth: items with more depth slide further when the mouse moves.
    const m = o.mouse, ddx = m && L.depth ? -m.x * L.depth * 70 : 0, ddy = m && L.depth ? -m.y * L.depth * 45 : 0;
    if (L.type === "effect") {
      ctx.save(); ctx.globalAlpha = L.opacity; ctx.globalCompositeOperation = L.blend || "source-over";
      if (ddx || ddy) ctx.translate(ddx, ddy);
      // Shift the area too, so a moved effect still fills the screen edge to edge.
      try { drawEffect(ctx, L, t, ddx || ddy ? { x: view.x - ddx, y: view.y - ddy, w: view.w, h: view.h } : view); } catch (_) {}
      ctx.restore(); return;
    }
    const a = animState(L, t);
    ctx.save();
    ctx.globalAlpha = clamp(L.opacity * a.alpha, 0, 1);
    ctx.globalCompositeOperation = L.blend || "source-over";
    if (canFilter) {
      let f = "";
      if (L.type === "image") { if (L.bright != null && L.bright !== 100) f += "brightness(" + L.bright + "%) "; if (L.sat != null && L.sat !== 100) f += "saturate(" + L.sat + "%) "; if (L.blurAmt) f += "blur(" + (L.blurAmt * o.px * Math.abs(L.scale)).toFixed(1) + "px) "; }
      const hue = (a.hue || 0) + (L.type === "image" ? (L.hueShift || 0) : 0);
      if (hue) f += "hue-rotate(" + hue.toFixed(1) + "deg)";
      if (f) ctx.filter = f.trim();
    }
    ctx.translate((a.x != null ? a.x : L.x) + a.dx + ddx, L.y + a.dy + ddy);
    ctx.rotate(rad(L.rotation + a.rot));
    const sx = L.scale * a.sx * (L.flipX ? -1 : 1), sy = L.scale * a.sy;
    ctx.scale(sx, sy);
    const sprite = spriteFor(L, o.px * Math.abs(L.scale), o);
    if (sprite) ctx.drawImage(sprite.canvas, sprite.x, sprite.y, sprite.w, sprite.h);
    else {
      if (L.glow > 0) { ctx.shadowColor = mainColor(L); ctx.shadowBlur = L.glow * o.px * Math.abs(L.scale); }
      drawContent(ctx, L, t, o);
    }
    ctx.restore();
  }

  // Draws the whole theme at time t (seconds) into ctx (o.width x o.height pixels).
  // o.fit "cover" fills the screen (page background); "contain" shows the whole stage (editor).
  const warned = new Set();
  function warnOnce(key, e) { if (!warned.has(key)) { warned.add(key); console.warn("Theme item couldn't be drawn:", key, e); } }
  function renderFrame(ctx, doc, t, o) {
    const W = o.width, H = o.height;
    const s = o.fit === "contain" ? Math.min(W / SW, H / SH) : Math.max(W / SW, H / SH);
    const ox = (W - SW * s) / 2, oy = (H - SH * s) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(s, 0, 0, s, ox, oy);
    const view = { x: -ox / s, y: -oy / s, w: W / s, h: H / s };
    // One broken item must never blank the whole theme, so each part is drawn on its own.
    ctx.save();
    try { bgFill(ctx, doc.bg, t, view); } catch (e) { warnOnce("bg", e); ctx.fillStyle = (doc.bg && doc.bg.colors && doc.bg.colors[0]) || "#101828"; ctx.fillRect(view.x, view.y, view.w, view.h); }
    ctx.restore();
    const opts = { images: o.images, px: s, mouse: o.mouse || null };
    for (const L of doc.layers) {
      ctx.save();
      try { drawLayer(ctx, L, t, view, opts); } catch (e) { warnOnce(L.type + ":" + (L.shape || L.effect || ""), e); }
      ctx.restore();
      ctx.shadowBlur = 0; ctx.filter = "none"; ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }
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
    // The mouse position (-1..1) eases toward where the pointer is, for layers with depth.
    const mouse = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
    const onMove = e => { aim.x = e.clientX / window.innerWidth * 2 - 1; aim.y = e.clientY / window.innerHeight * 2 - 1; };
    window.addEventListener("pointermove", onMove, { passive: true });
    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }
    function frame(now) {
      if (stopped) return;
      if (!canvas.isConnected) { stopped = true; window.removeEventListener("pointermove", onMove); return; }
      raf = requestAnimationFrame(frame);
      // Skip work while a game is open or the tab is hidden; cap at 30 frames a second.
      if (document.hidden || document.body.classList.contains("game-active")) return;
      if (now - last < 33) return;
      last = now;
      size();
      if (!still) { mouse.x += (aim.x - mouse.x) * 0.12; mouse.y += (aim.y - mouse.y) * 0.12; }
      renderFrame(ctx, current, still ? 2.2 : (now - start) / 1000, { width: canvas.width, height: canvas.height, fit: "cover", images, mouse });
    }
    raf = requestAnimationFrame(frame);
    return {
      canvas,
      stop() { stopped = true; cancelAnimationFrame(raf); window.removeEventListener("pointermove", onMove); canvas.remove(); },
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
    list: async () => ((await dbRun("readonly", s => s.getAll())) || []).map(r => ({ id: r.id, name: r.name, cover: r.cover, updatedAt: r.updatedAt, bar: r.doc && r.doc.bar, hover: r.doc && r.doc.hover, cursor: r.doc && r.doc.cursor, trail: r.doc && r.doc.trail })).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    get: id => dbRun("readonly", s => s.get(id)),
    save: rec => dbRun("readwrite", s => s.put(rec)),
    remove: id => dbRun("readwrite", s => s.delete(id))
  };

  // ---------- Starter templates ----------
  function tpl(name, bg, panel, layers) {
    const d = blankDoc(); d.name = name; d.bg = Object.assign(d.bg, bg); d.panel = panel; d.layers = layers;
    // Things further back move less with the mouse, which gives the starters a sense of depth.
    layers.forEach((L, i) => { if (!L.depth) L.depth = +(0.06 + (i / Math.max(1, layers.length - 1)) * 0.3).toFixed(2); });
    return d;
  }
  const anim = (type, speed, amount) => ({ type, speed: speed || 1, amount: amount || 1 });
  // Each starter is built back to front: sky, far light, far scenery, near scenery, weather.
  const TEMPLATES = [
    ["blank", "Blank canvas", () => tpl("", { type: "linear", colors: ["#121a2e", "#1a2238", "#0e1422"], angle: 180 }, "#10172a", [])],
    ["synthwave", "Retro drive", () => tpl("Retro drive", { type: "linear", colors: ["#0a0420", "#2b0b4f", "#7a1a6a"], angle: 180 }, "#150a2a", [
      makeEffect("stars", { density: 0.55, opacity: 0.8 }),
      makeShape("glow", { name: "Horizon glow", y: 520, w: 2000, h: 420, fill: "#ff3d81", opacity: 0.55 }),
      makeShape("retrosun", { name: "Sun", y: 330, w: 420, h: 420 }),
      makeShape("mountains", { name: "Far hills", y: 440, h: 170, fill: "#3a1060", fill2: "#1c0838", caps: false, seed: 31, strokeWidth: 2, stroke: "#ff5fae" }),
      makeEffect("grid", { color: "#ff4fd8", color2: "#3ee8ff", density: 1 })])],
    ["frozen", "Frozen peaks", () => tpl("Frozen peaks", { type: "linear", colors: ["#081530", "#24447e", "#9dbfe6"], angle: 180 }, "#0e1d3a", [
      makeEffect("stars", { density: 0.6, opacity: 0.7 }),
      makeEffect("aurora", { color: "#5ef2c2", color2: "#7a8cff", opacity: 0.5, density: 0.8 }),
      makeShape("glow", { name: "Moon glow", x: 1230, y: 190, w: 520, h: 520, fill: "#cfe3ff", opacity: 0.45 }),
      makeShape("fullmoon", { x: 1230, y: 190, w: 150, h: 150, glow: 0 }),
      makeShape("mountains", { name: "Far mountains", y: 590, h: 440, fill: "#7d97c6", fill2: "#43598a", seed: 4, caps: true, opacity: 0.8 }),
      makeShape("mountains", { name: "Near mountains", y: 700, h: 360, fill: "#a9bfe0", fill2: "#4d6795", seed: 12, caps: true }),
      makeShape("pines", { name: "Forest", y: 835, h: 190, fill: "#14323d", fill2: "#08171d", seed: 6 }),
      makeEffect("snow", { density: 0.8, size: 0.9, opacity: 0.9 })])],
    ["space", "Deep space", () => tpl("Deep space", { type: "radial", colors: ["#16123c", "#090920", "#020208"], animate: "breathe", speed: 0.3 }, "#0c0c22", [
      makeEffect("stars", { density: 1.4 }),
      makeEffect("lava", { name: "Nebula", color: "#6a2cff", color2: "#ff3e9d", density: 0.7, size: 1.5, speed: 0.35, opacity: 0.32, blend: "lighter" }),
      makeShape("glow", { name: "Planet glow", x: 1150, y: 300, w: 760, h: 760, fill: "#ff9a5a", opacity: 0.25 }),
      makeShape("planet", { x: 1150, y: 300, w: 330, h: 330, fill: "#f9c784", fill2: "#a34a28", anim: anim("float", 0.25, 0.6) }),
      makeShape("planet", { name: "Small planet", x: 330, y: 650, w: 120, h: 120, fill: "#8de8ff", fill2: "#2a3cff", anim: anim("float", 0.3, 0.5) }),
      makeEffect("shooting", { density: 1 })])],
    ["ocean", "Ocean depths", () => tpl("Ocean depths", { type: "linear", colors: ["#0d7a93", "#0a3f66", "#041631"], angle: 180 }, "#06243c", [
      makeEffect("rays", { color: "#d8fbff", color2: "#9ff0ff", density: 0.9, opacity: 0.9 }),
      makeEffect("fireflies", { name: "Plankton", color: "#9ff6ff", color2: "#ffffff", density: 0.6, size: 0.6, opacity: 0.8 }),
      makeShape("hills", { name: "Far sand", y: 820, h: 240, fill: "#1f5a6e", fill2: "#0d3346", seed: 9, opacity: 0.85 }),
      makeShape("hills", { name: "Sand", y: 870, h: 170, fill: "#c7a76a", fill2: "#6e5330", seed: 4 }),
      makeSticker("🐠", { x: 380, y: 420, size: 64, anim: anim("drift", 0.9), opacity: 0.95 }),
      makeSticker("🐟", { x: 1100, y: 560, size: 52, flipX: true, anim: anim("drift", 0.6), opacity: 0.9 }),
      makeEffect("bubbles", { density: 0.7 })])],
    ["sunset", "Golden hour", () => tpl("Golden hour", { type: "linear", colors: ["#1b1a4a", "#a8327a", "#ffb067"], angle: 180 }, "#2a1440", [
      makeEffect("clouds", { color: "#ffc2d6", color2: "#ffd9b0", density: 0.5, opacity: 0.45, speed: 0.6 }),
      makeShape("glow", { name: "Sun glow", y: 560, w: 1900, h: 520, fill: "#ffcf6b", opacity: 0.65 }),
      makeShape("orb", { name: "Sun", y: 560, w: 270, h: 270, fill: "#ffe7a0", fill2: "#ff7a3c", glow: 50, glowColor: "#ffb347" }),
      makeShape("waves", { name: "Sea", y: 790, h: 340, fill: "#4a2d7a", fill2: "#140a32" }),
      makeShape("island", { name: "Island", x: 1260, y: 640, w: 420, h: 220, fill: "#1a0f2e", fill2: "#1a0f2e" })])],
    ["hacker", "Hacker", () => tpl("Hacker", { type: "radial", colors: ["#05301a", "#011208", "#000000"] }, "#01140a", [
      makeShape("glow", { name: "Screen glow", w: 1600, h: 900, fill: "#18ff6a", opacity: 0.12 }),
      makeEffect("matrix", { density: 1.1 })])],
    ["pastel", "Pastel dream", () => tpl("Pastel dream", { type: "linear", colors: ["#ffc3e1", "#cdb4ff", "#a0e7ff"], angle: 135, animate: "slide", speed: 0.35 }, "#4a2a5a", [
      makeEffect("bokeh", { color: "#ffffff", color2: "#ffd6ec", density: 0.6, opacity: 0.55 }),
      makeShape("hills", { name: "Far hills", y: 760, h: 300, fill: "#f6a9d2", fill2: "#e58fc0", seed: 2, opacity: 0.9 }),
      makeShape("hills", { name: "Near hills", y: 840, h: 210, fill: "#b9a0ff", fill2: "#8f74ea", seed: 6 }),
      makeEffect("sparkles", { color: "#ffffff", color2: "#fff3b0", density: 0.8 }),
      makeEffect("hearts", { color: "#ff7eb6", color2: "#ffffff", density: 0.35, opacity: 0.85 })])],
    ["haunted", "Haunted night", () => tpl("Haunted night", { type: "linear", colors: ["#0c0a1d", "#251540", "#3d1d36"], angle: 180 }, "#160c22", [
      makeEffect("stars", { density: 0.5, opacity: 0.7 }),
      makeShape("glow", { name: "Moon glow", x: 1200, y: 230, w: 700, h: 700, fill: "#ffe6a8", opacity: 0.35 }),
      makeShape("fullmoon", { x: 1200, y: 230, w: 230, h: 230 }),
      makeShape("hills", { name: "Far hills", y: 790, h: 300, fill: "#1e1433", fill2: "#120a20", seed: 13 }),
      makeShape("castle", { x: 420, y: 630, w: 520, h: 420, fill: "#0b0714", fill2: "#ffb347" }),
      makeEffect("fog", { opacity: 0.7, speed: 0.6 }),
      makeShape("hills", { name: "Near hills", y: 865, h: 150, fill: "#07040d", fill2: "#000000", seed: 5 }),
      makeSticker("🦇", { x: 820, y: 220, size: 54, anim: anim("drift", 1.2) }),
      makeSticker("🦇", { x: 1450, y: 380, size: 40, anim: anim("drift", 0.9) }),
      makeEffect("lightning", { density: 0.35 })])],
    ["sakura", "Sakura dusk", () => tpl("Sakura dusk", { type: "linear", colors: ["#2a1840", "#7a3e72", "#f5b39a"], angle: 180 }, "#2a1430", [
      makeShape("glow", { name: "Moon glow", x: 1180, y: 210, w: 600, h: 600, fill: "#ffd9e6", opacity: 0.35 }),
      makeShape("moon", { x: 1180, y: 210, w: 170, h: 170, fill: "#ffeef4", glow: 30, glowColor: "#ffd9e6" }),
      makeShape("mountains", { name: "Far mountains", y: 640, h: 420, fill: "#8a4f86", fill2: "#5a3060", seed: 21, opacity: 0.8 }),
      makeShape("mountains", { name: "Near mountains", y: 760, h: 300, fill: "#4a2650", fill2: "#24112a", seed: 5 }),
      makeEffect("petals", { density: 1.1 }),
      makeEffect("fireflies", { color: "#ffd1e6", color2: "#ffe9a8", density: 0.4, size: 0.8 })])],
    ["forest", "Firefly forest", () => tpl("Firefly forest", { type: "linear", colors: ["#0b1d2c", "#11393b", "#0a2a1f"], angle: 180 }, "#0b1f1f", [
      makeEffect("stars", { density: 0.45, opacity: 0.6 }),
      makeShape("glow", { name: "Moon glow", x: 1250, y: 170, w: 520, h: 520, fill: "#e8ffd8", opacity: 0.3 }),
      makeShape("fullmoon", { x: 1250, y: 170, w: 130, h: 130, fill: "#f8ffe8", fill2: "#cfe0b8" }),
      makeShape("pines", { name: "Far trees", y: 700, h: 320, fill: "#2a5a52", fill2: "#1a3a35", seed: 3, opacity: 0.75 }),
      makeEffect("fog", { color: "#b8d8d0", color2: "#8ab0a8", opacity: 0.35, speed: 0.5 }),
      makeShape("pines", { name: "Near trees", y: 815, h: 300, fill: "#071711", fill2: "#020806", seed: 11 }),
      makeEffect("fireflies", { color: "#d8ff6a", color2: "#fff3a0", density: 1.2 })])],
    ["neoncity", "Neon city", () => tpl("Neon city", { type: "linear", colors: ["#090e24", "#28164e", "#6a1a5a"], angle: 180 }, "#120e2a", [
      makeShape("glow", { name: "City glow", y: 720, w: 2000, h: 560, fill: "#ff3ea5", opacity: 0.45 }),
      makeShape("city", { name: "Far city", y: 680, h: 480, seed: 4, fill: "#23205a", fill2: "#ff8ae0", opacity: 0.8 }),
      makeShape("city", { name: "Near city", y: 770, h: 400, seed: 9, fill: "#07081a", fill2: "#ffd56a" }),
      makeEffect("fog", { color: "#c7a0ff", color2: "#8a7ad8", opacity: 0.25 }),
      makeEffect("rain", { color: "#b5ccff", density: 1, opacity: 0.55 })])],
    ["aurora", "Northern lights", () => tpl("Northern lights", { type: "linear", colors: ["#020818", "#06203a", "#0b3a4a"], angle: 180 }, "#06142a", [
      makeEffect("stars", { density: 1.1 }),
      makeEffect("aurora", { color: "#3ef0a8", color2: "#8a5cff", density: 1.1, size: 1.1 }),
      makeShape("mountains", { y: 740, h: 360, fill: "#123049", fill2: "#06121c", seed: 13, caps: true }),
      makeShape("pines", { name: "Forest", y: 845, h: 160, fill: "#03101a", fill2: "#01060b", seed: 2 })])],
    ["autumn", "Autumn evening", () => tpl("Autumn evening", { type: "linear", colors: ["#ffbd6e", "#ef7a4c", "#8a2f4a"], angle: 180 }, "#3a1a1a", [
      makeShape("glow", { name: "Sun glow", y: 470, w: 1100, h: 900, fill: "#fff0c0", opacity: 0.5 }),
      makeShape("orb", { name: "Sun", y: 470, w: 210, h: 210, fill: "#fff3c8", fill2: "#ffc46b", glow: 40, glowColor: "#ffe0a0" }),
      makeShape("hills", { name: "Far hills", y: 750, h: 320, fill: "#c65e2e", fill2: "#8a3a1c", seed: 8, opacity: 0.92 }),
      makeShape("hills", { name: "Near hills", y: 845, h: 200, fill: "#6a2a14", fill2: "#3a160a", seed: 3 }),
      makeEffect("leaves", { density: 1 })])],
    ["lava", "Lava lamp", () => tpl("Lava lamp", { type: "linear", colors: ["#1a0526", "#3a0a3a", "#14030f"], angle: 180 }, "#1e0626", [
      makeEffect("lava", { color: "#ff6a3c", color2: "#ff3ec8", density: 1.1, size: 1.1, speed: 0.7 }),
      makeEffect("bokeh", { color: "#ffb347", color2: "#ff6ab4", density: 0.4, opacity: 0.3 })])]
  ];

  window.InaboxThemeEngine = {
    SW, SH, newId, rng, blankDoc, sanitizeDoc, renderFrame, layerMatrix, layerBox, animState, loadAssets, makeCover, mount, db, pageColors, bgCss, mix,
    makeShape, makeText, makeSticker, makeEffect, makeDrawing, makeImage, renderStroke,
    SHAPES, SCENERY, VARIANTS, FADES, EFFECTS, ANIMS, BRUSHES, FONTS, BLENDS, BG_TYPES, BG_ANIMS, TEMPLATES
  };
})();
