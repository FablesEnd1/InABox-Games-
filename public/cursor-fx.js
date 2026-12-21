/* InABox cursors: the cursor pictures, a "can click" version of each, and trails of little
   shapes that follow the mouse (sparkles, hearts, snow and more) with a burst on click.
   Used by the site (index.html), by Settings previews and by the Theme Maker. Needs bar-fx.js
   first for the particle shapes. */
(function () {
  "use strict";
  if (window.InaboxCursorFx) return;
  const FX = window.InaboxBarFx || null;
  const SHAPES = FX ? FX.SHAPES : {};

  // ---------- Cursor pictures ----------
  // Each: [label, default colours {f: fill, l: outline, a: accent}, hotspot [x, y] on a 32px grid, art(f, l, a)]
  // The art is drawn on a 32 x 32 grid. Every cursor gets the same dark outline (so it shows on
  // light pages), a soft top highlight and a small shadow, which keeps the set looking like one family.
  const ARROW = "M7 4 L7 25.5 L12.6 20.4 L16.2 28.4 L19.9 26.8 L16.4 19 L24.2 19 Z";
  const CURSORS = {
    arrow: ["Arrow", { f: "#ffffff", l: "#0b1220", a: "#19b8b0" }, [7, 4], (f, l) => P(ARROW, f, l)],
    circle: ["Circle", { f: "#19b8b0", l: "#0b1220", a: "#7cf3ff" }, [16, 16], (f, l) => "<circle cx='16' cy='16' r='8.5' fill='none' stroke='" + l + "' stroke-width='5'/><circle cx='16' cy='16' r='8.5' fill='none' stroke='" + f + "' stroke-width='2.6'/>"],
    dot: ["Small dot", { f: "#19b8b0", l: "#0b1220", a: "#7cf3ff" }, [16, 16], (f, l) => "<circle cx='16' cy='16' r='5' fill='" + f + "' stroke='" + l + "' stroke-width='1.8'/><circle cx='14.6' cy='14.4' r='1.6' fill='#fff' fill-opacity='.7'/>"],
    square: ["Square", { f: "#19b8b0", l: "#0b1220", a: "#7cf3ff" }, [16, 16], (f, l) => P("M9.5 9.5h13v13h-13z", f, l, "round")],
    diamond: ["Diamond", { f: "#19b8b0", l: "#0b1220", a: "#7cf3ff" }, [16, 16], (f, l) => P("M16 5.5 L26.5 16 L16 26.5 L5.5 16 Z", f, l)],
    crosshair: ["Crosshair", { f: "#ffffff", l: "#0b1220", a: "#ff4d6d" }, [16, 16], (f, l, a) => "<g fill='none' stroke-linecap='round'><circle cx='16' cy='16' r='8.5' stroke='" + l + "' stroke-width='4.4'/><path d='M16 2.5v7M16 22.5v7M2.5 16h7M22.5 16h7' stroke='" + l + "' stroke-width='4.4'/><circle cx='16' cy='16' r='8.5' stroke='" + f + "' stroke-width='2'/><path d='M16 2.5v7M16 22.5v7M2.5 16h7M22.5 16h7' stroke='" + f + "' stroke-width='2'/></g><circle cx='16' cy='16' r='2' fill='" + a + "' stroke='" + l + "' stroke-width='1'/>"],
    star: ["Star", { f: "#ffd23f", l: "#3a2a00", a: "#fff6b0" }, [16, 16], (f, l) => P("M16 3.2 L19.7 11.8 L28.8 12.5 L21.9 18.5 L24 27.6 L16 22.7 L8 27.6 L10.1 18.5 L3.2 12.5 L12.3 11.8 Z", f, l)],
    bolt: ["Lightning bolt", { f: "#ffe14d", l: "#3a2a00", a: "#fffbe0" }, [12, 3], (f, l) => P("M18.5 2.5 L6.5 18 L14 18 L12 29.5 L26 12.5 L17.6 12.5 Z", f, l)],
    neon: ["Neon arrow", { f: "#06201f", l: "#7ffcf2", a: "#19f0e0" }, [7, 4], (f, l, a) => "<path d='" + ARROW + "' fill='none' stroke='" + a + "' stroke-width='4' stroke-linejoin='round' opacity='.7' filter='url(#blur)'/>" + "<path d='" + ARROW + "' fill='" + f + "' stroke='" + l + "' stroke-width='1.7' stroke-linejoin='round'/>", true],
    pixel: ["Pixel arrow", { f: "#ffffff", l: "#111111", a: "#ffd23f" }, [5, 3], (f, l) => {
      let o = "", w = "";
      for (let i = 0; i <= 10; i++) o += "<rect x='5' y='" + (3 + 2 * i) + "' width='" + (2 * (i + 2)) + "' height='2'/>";
      for (let i = 1; i <= 9; i++) w += "<rect x='7' y='" + (3 + 2 * i) + "' width='" + (2 * i) + "' height='2'/>";
      o += "<rect x='11' y='25' width='8' height='6'/>"; w += "<rect x='13' y='25' width='4' height='4'/>";
      return "<g fill='" + l + "' shape-rendering='crispEdges'>" + o + "</g><g fill='" + f + "' shape-rendering='crispEdges'>" + w + "</g>";
    }, true],
    ghost: ["Ghost", { f: "#ffffff", l: "#3b4656", a: "#b18cff" }, [16, 9], (f, l) => P("M7.5 27.5 V15 a8.5 8.5 0 0 1 17 0 V27.5 l-2.8 -2.6 -2.9 2.6 -2.8 -2.6 -2.8 2.6 -2.9 -2.6 Z", f, l) + "<ellipse cx='12.8' cy='15.6' rx='1.7' ry='2.2' fill='#111'/><ellipse cx='19.2' cy='15.6' rx='1.7' ry='2.2' fill='#111'/>"],
    heart: ["Heart", { f: "#ff5c8a", l: "#3d0a1c", a: "#ffd1e0" }, [16, 16], (f, l) => P("M16 27.5 C10 23 4.5 18.6 4.5 12.6 C4.5 8.9 7.3 6 10.8 6 C13 6 14.8 7.2 16 9 C17.2 7.2 19 6 21.2 6 C24.7 6 27.5 8.9 27.5 12.6 C27.5 18.6 22 23 16 27.5 Z", f, l)],
    paw: ["Paw", { f: "#ffb26b", l: "#3a1f08", a: "#ffe2c4" }, [16, 16], (f, l) => ["M16 15 C11 15 8 19.5 8.6 23.2 C9.2 26.6 13 27 16 25.6 C19 27 22.8 26.6 23.4 23.2 C24 19.5 21 15 16 15 Z", "M8.5 9.5 a2.9 3.6 -15 1 0 0.01 0Z", "M13.6 5.6 a2.9 3.6 -5 1 0 0.01 0Z", "M19.4 5.6 a2.9 3.6 5 1 0 0.01 0Z", "M24.3 9.6 a2.9 3.6 15 1 0 0.01 0Z"].map(d => P(d, f, l)).join("")],
    wand: ["Magic wand", { f: "#ffd23f", l: "#1c1530", a: "#b18cff" }, [7, 7], (f, l, a) => "<path d='M12 12 L27.5 27.5' stroke='" + l + "' stroke-width='5.2' stroke-linecap='round'/><path d='M12 12 L27.5 27.5' stroke='" + a + "' stroke-width='2.8' stroke-linecap='round'/><path d='M23.5 23.5 L27.5 27.5' stroke='#fff' stroke-width='2.8' stroke-linecap='round'/>" + P("M7 1.8 L8.6 5.4 L12.3 5.7 L9.5 8.1 L10.4 11.8 L7 9.8 L3.6 11.8 L4.5 8.1 L1.7 5.7 L5.4 5.4 Z", f, l)],
    sword: ["Sword", { f: "#dfe7f3", l: "#151a24", a: "#c99a3c" }, [4, 4], (f, l, a) => P("M4 4 L9.8 5.2 L22 17.4 L17.4 22 L5.2 9.8 Z", f, l) + "<path d='M6.2 6.2 L19.6 19.6' stroke='#fff' stroke-opacity='.7' stroke-width='1.1'/>" + P("M16 25.2 L25.2 16 L27.3 18.1 L18.1 27.3 Z", a, l) + P("M21.3 23.8 L23.8 21.3 L28.6 26.1 L26.1 28.6 Z", "#6b4a1e", l)],
    rocket: ["Rocket", { f: "#eef3fb", l: "#141a26", a: "#ff5c5c" }, [5, 5], (f, l, a) => P("M5 5 C11 4.4 17.8 6.3 21.8 10.3 C24.6 13.1 25 16.6 23.6 19.6 L19.6 23.6 C16.6 25 13.1 24.6 10.3 21.8 C6.3 17.8 4.4 11 5 5 Z", f, l) + "<circle cx='12.6' cy='12.6' r='2.6' fill='#4fb6ff' stroke='" + l + "' stroke-width='1.4'/>" + P("M19.6 23.6 L23.6 19.6 L27.6 24.4 L24.4 27.6 Z", a, l) + "<path d='M24.6 26.8 L28.4 30.4 M26.8 24.6 L30.4 28.4' stroke='#ffb347' stroke-width='2.2' stroke-linecap='round'/>"],
    leaf: ["Leaf", { f: "#5fcf6a", l: "#0f2a12", a: "#d6ffb0" }, [5, 5], (f, l) => P("M5 5 C15 4 25.5 9 26.5 18.5 C27 23.5 23.5 27 18.5 26.5 C9 25.5 4 15 5 5 Z", f, l) + "<path d='M6.5 6.5 C12 12 17 17.5 23.5 23.5' stroke='" + l + "' stroke-opacity='.55' stroke-width='1.3' fill='none' stroke-linecap='round'/>"],
    flame: ["Flame", { f: "#ff8a3d", l: "#3a1200", a: "#ffe14d" }, [16, 4], (f, l, a) => P("M16 3.5 C17.5 9 24.5 12 24.5 19.5 C24.5 24.6 20.7 28.5 16 28.5 C11.3 28.5 7.5 24.6 7.5 19.5 C7.5 15.5 10 13.5 11 10.5 C12.5 13 13.5 14 14.5 14.5 C14 10 15 6.5 16 3.5 Z", f, l) + "<path d='M16 15.5 C17.2 18.5 20.3 20 20.3 23 C20.3 25.4 18.4 27 16 27 C13.6 27 11.7 25.4 11.7 23 C11.7 20.4 14.4 19.2 16 15.5 Z' fill='" + a + "'/>"],
    snowflake: ["Snowflake", { f: "#e6f3ff", l: "#15304d", a: "#9fd4ff" }, [16, 16], (f, l) => { const arm = "M16 3 V29 M12.6 5.8 L16 9 L19.4 5.8 M12.6 26.2 L16 23 L19.4 26.2"; const g = "<path d='" + arm + "'/>"; const all = g + "<g transform='rotate(60 16 16)'>" + g + "</g><g transform='rotate(120 16 16)'>" + g + "</g>"; return "<g fill='none' stroke-linecap='round' stroke-linejoin='round'><g stroke='" + l + "' stroke-width='4.6'>" + all + "</g><g stroke='" + f + "' stroke-width='2.2'>" + all + "</g></g>"; }],
    pencil: ["Pencil", { f: "#ffcf3f", l: "#1d1a10", a: "#ff8fa8" }, [4, 4], (f, l, a) => P("M4 4 L11 6.2 L9.2 11 L6.2 9.2 Z", "#f4d9a8", l) + P("M11 6.2 L26 21.2 L21.2 26 L6.2 11 Z", f, l) + P("M21.2 26 L26 21.2 L28.6 23.8 C29.6 24.8 29.6 26.4 28.6 27.4 L27.4 28.6 C26.4 29.6 24.8 29.6 23.8 28.6 Z", a, l) + "<path d='M4 4 L6.4 4.8 L4.8 6.4 Z' fill='" + l + "'/>"],
    glove: ["Pointing hand", { f: "#ffffff", l: "#141a24", a: "#ffd23f" }, [11, 3], (f, l) => P("M11 3.2 C12.6 3.2 13.6 4.2 13.6 5.8 V13 C14.2 12 16.6 11.9 17.4 13.6 C18.4 12.6 20.8 12.8 21.4 14.6 C22.4 13.8 25 14.2 25 16.6 V21.8 C25 26 22 29 17.8 29 H15.6 C13 29 11.4 28 9.8 26 L6 21 C5 19.6 5.4 17.8 7 17.2 C8 16.8 9.2 17.2 9.9 18.1 L8.4 16.6 V5.8 C8.4 4.2 9.4 3.2 11 3.2 Z", f, l) + "<path d='M13.6 13 V19 M17.4 13.6 V19 M21.4 14.6 V19.4' stroke='" + l + "' stroke-opacity='.45' stroke-width='1.2' stroke-linecap='round'/>"],
    candy: ["Lollipop", { f: "#ff5c8a", l: "#2a0c18", a: "#ffffff" }, [12, 12], (f, l, a) => "<path d='M16.5 16.5 L28 28' stroke='" + l + "' stroke-width='4.4' stroke-linecap='round'/><path d='M16.5 16.5 L28 28' stroke='#f4efe4' stroke-width='2.2' stroke-linecap='round'/><circle cx='12' cy='12' r='9' fill='" + f + "' stroke='" + l + "' stroke-width='1.8'/><path d='M12 12 m-5.4 0 a5.4 5.4 0 1 1 5.4 5.4 a3.4 3.4 0 1 1 -3.4 -3.4 a1.6 1.6 0 1 1 1.6 1.6' fill='none' stroke='" + a + "' stroke-width='1.6' stroke-linecap='round'/>"],
    gem: ["Gem", { f: "#5ad1ff", l: "#0b2133", a: "#d6f5ff" }, [16, 5], (f, l, a) => P("M9.5 5 H22.5 L28 12 L16 28 L4 12 Z", f, l) + "<path d='M4 12 H28 M9.5 5 L12.4 12 L16 28 L19.6 12 L22.5 5 M12.4 12 L16 5 L19.6 12' fill='none' stroke='" + l + "' stroke-opacity='.45' stroke-width='1.1' stroke-linejoin='round'/><path d='M9.5 5 L12.4 12 H4 Z' fill='" + a + "' fill-opacity='.7'/>"],
    dart: ["Sharp arrow", { f: "#10151e", l: "#eef3fa", a: "#19f0e0" }, [6, 3], (f, l) => P("M6 3 L6 25.5 L11.6 20.6 L24 19.8 Z", f, l, "miter")],
    outline: ["Outline arrow", { f: "#ffffff", l: "#0b1220", a: "#19b8b0" }, [7, 4], (f, l) => "<path d='" + ARROW + "' fill='" + f + "' fill-opacity='.14' stroke='" + l + "' stroke-width='4.6' stroke-linejoin='round'/><path d='" + ARROW + "' fill='none' stroke='" + f + "' stroke-width='2' stroke-linejoin='round'/>"],
    glitch: ["Glitch arrow", { f: "#ffffff", l: "#0b1220", a: "#ff2e63" }, [7, 4], (f, l, a) => "<path d='" + ARROW + "' transform='translate(-1.6 0)' fill='" + a + "' opacity='.85'/><path d='" + ARROW + "' transform='translate(1.6 .6)' fill='#19f0e0' opacity='.85'/>" + P(ARROW, f, l)],
    ringdot: ["Ring and dot", { f: "#ffffff", l: "#0b1220", a: "#19b8b0" }, [16, 16], (f, l) => "<circle cx='16' cy='16' r='10' fill='none' stroke='" + l + "' stroke-width='3.6'/><circle cx='16' cy='16' r='10' fill='none' stroke='" + f + "' stroke-width='1.5'/><circle cx='16' cy='16' r='2.6' fill='" + f + "' stroke='" + l + "' stroke-width='1.4'/>"],
    tactical: ["Tactical", { f: "#4dff9a", l: "#06140c", a: "#4dff9a" }, [16, 16], (f, l) => { const d = "M16 3.5v8M16 20.5v8M3.5 16h8M20.5 16h8"; return "<g fill='none' stroke-linecap='square'><path d='" + d + "' stroke='" + l + "' stroke-width='4.2'/><path d='" + d + "' stroke='" + f + "' stroke-width='1.8'/></g><rect x='14.4' y='14.4' width='3.2' height='3.2' fill='" + f + "' stroke='" + l + "' stroke-width='1.2'/>"; }],
    scope: ["Scope", { f: "#ffffff", l: "#0b1220", a: "#ff3b3b" }, [16, 16], (f, l, a) => { const d = "M16 2.5v6M16 23.5v6M2.5 16h6M23.5 16h6"; return "<g fill='none'><circle cx='16' cy='16' r='11.5' stroke='" + l + "' stroke-width='3.8'/><path d='" + d + "' stroke='" + l + "' stroke-width='3.8'/><circle cx='16' cy='16' r='11.5' stroke='" + f + "' stroke-width='1.4'/><path d='" + d + "' stroke='" + f + "' stroke-width='1.4'/></g><circle cx='16' cy='16' r='2.2' fill='" + a + "' stroke='" + l + "' stroke-width='1.2'/>"; }],
    skull: ["Skull", { f: "#eceff3", l: "#11141a", a: "#ff3b3b" }, [16, 16], (f, l) => P("M16 4 C9.6 4 5.5 8.5 5.5 14 C5.5 17.6 7.4 20 9.6 21.2 V25.2 C9.6 26.4 10.5 27.3 11.7 27.3 H20.3 C21.5 27.3 22.4 26.4 22.4 25.2 V21.2 C24.6 20 26.5 17.6 26.5 14 C26.5 8.5 22.4 4 16 4 Z", f, l) + "<path d='M9.4 14.6 C9.4 12.6 11 11.6 12.8 11.9 C14 12.1 14.4 13.4 14 15 C13.6 16.6 12.4 17.4 11.2 17.2 C10 17 9.4 16 9.4 14.6 Z M22.6 14.6 C22.6 12.6 21 11.6 19.2 11.9 C18 12.1 17.6 13.4 18 15 C18.4 16.6 19.6 17.4 20.8 17.2 C22 17 22.6 16 22.6 14.6 Z M16 17.6 L17.6 20.6 H14.4 Z' fill='" + l + "'/><path d='M13.6 23.4v3.6M16 23.4v3.8M18.4 23.4v3.6' stroke='" + l + "' stroke-width='1.2'/>"],
    katana: ["Katana", { f: "#e4ebf5", l: "#10141c", a: "#c0392b" }, [3, 3], (f, l, a) => P("M3 3 C9 5.5 15.6 11 20.6 17.4 L17.4 20.6 C11 15.6 5.5 9 3 3 Z", f, l) + "<path d='M4.6 4.6 C10 8 15 12.6 18.9 18.1' stroke='#fff' stroke-opacity='.75' stroke-width='.9' fill='none'/>" + P("M16.2 22.6 L22.6 16.2 L24 17.6 L17.6 24 Z", "#c9a24a", l) + P("M19.4 21.8 L21.8 19.4 L28.8 26.4 L26.4 28.8 Z", "#1b1f27", l) + "<path d='M22.6 23.2 L23.2 22.6 M24.4 25 L25 24.4 M26.2 26.8 L26.8 26.2' stroke='" + a + "' stroke-width='1.6' stroke-linecap='round'/>"],
    rainbow: ["Rainbow arrow", { f: "url(#rb)", l: "#0b1220", a: "#ffffff" }, [7, 4], (f, l) => P(ARROW, "url(#rb)", l), true]
  };
  // Clean, game-y pointers first; the playful ones after.
  const CURSOR_IDS = ["arrow", "dart", "outline", "neon", "glitch", "ringdot", "dot", "circle", "crosshair", "tactical", "scope", "square", "diamond", "bolt", "flame", "skull", "sword", "katana", "rocket", "pixel", "gem", "snowflake", "star", "pencil", "glove", "leaf", "ghost", "heart", "paw", "wand", "candy", "rainbow"].filter(id => CURSORS[id]);
  function P(d, f, l, join) { return "<path d='" + d + "' fill='" + f + "' stroke='" + l + "' stroke-width='1.8' stroke-linejoin='" + (join || "round") + "'/>"; }
  const DEFS = "<defs><filter id='sh' x='-30%' y='-30%' width='160%' height='160%'><feDropShadow dx='0' dy='1' stdDeviation='.9' flood-color='#000' flood-opacity='.45'/></filter>" +
    "<filter id='blur' x='-40%' y='-40%' width='180%' height='180%'><feGaussianBlur stdDeviation='1.4'/></filter>" +
    "<linearGradient id='rb' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ff5c5c'/><stop offset='.25' stop-color='#ffd23f'/><stop offset='.5' stop-color='#5fcf6a'/><stop offset='.75' stop-color='#4fb6ff'/><stop offset='1' stop-color='#b18cff'/></linearGradient>" +
    "<linearGradient id='hl' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff' stop-opacity='.5'/><stop offset='.5' stop-color='#fff' stop-opacity='0'/></linearGradient></defs>";
  // For made cursors built from the effect shapes: a dark outline drawn around any shape.
  const OUTLINE = (l, w) => "<filter id='ol' x='-30%' y='-30%' width='160%' height='160%'><feMorphology in='SourceAlpha' operator='dilate' radius='" + w + "' result='d'/><feFlood flood-color='" + l + "'/><feComposite in2='d' operator='in' result='o'/><feMerge><feMergeNode in='o'/><feMergeNode in='SourceGraphic'/></feMerge></filter>";

  const isHex = c => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
  const clamp = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
  const enc = svg => 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';

  // The art for a cursor or made cursor at a size (px), as an SVG string. point adds the "can click" look.
  function art(def, point) {
    const size = def.size || 32, k = size / 32;
    let body, hot;
    if (CURSORS[def.shape]) {
      const c = CURSORS[def.shape], f = def.fill || c[1].f, l = def.line || c[1].l, a = def.accent || c[1].a;
      body = c[3](f, l, a); hot = c[2];
    } else if (SHAPES[def.shape]) {
      const f = def.fill || "#ff7eb6", l = def.line || "#1a1020";
      body = "<defs>" + OUTLINE(l, 1.1) + "</defs><g filter='url(#ol)' color='" + f + "' style='--c2:" + (def.accent || "#ffd23f") + "'><g transform='translate(3 3) scale(1.083)'>" + SHAPES[def.shape][1].replace(/var\(--c2[^)]*\)/g, def.accent || "#ffd23f") + "</g></g>";
      hot = [16, 16];
    } else return null;
    let glow = "";
    if (point || def.glow) {
      const a = def.accent || (CURSORS[def.shape] ? CURSORS[def.shape][1].a : "#ffd23f");
      glow = "<filter id='gl' x='-40%' y='-40%' width='180%' height='180%'><feMorphology in='SourceAlpha' operator='dilate' radius='1.2'/><feGaussianBlur stdDeviation='1.6'/><feFlood flood-color='" + a + "'/><feComposite in2='SourceAlpha' operator='in'/></filter>";
      glow = "<defs>" + glow + "</defs>";
    }
    // a small four-point sparkle in the corner away from the hotspot says "this can be clicked"
    let spark = "";
    if (point) {
      const a = def.accent || (CURSORS[def.shape] ? CURSORS[def.shape][1].a : "#ffd23f");
      const sx = hot[0] > 16 ? 6 : 26, sy = hot[1] > 16 ? 26 : (hot[1] < 10 ? 25 : 6);
      spark = "<path d='M" + sx + " " + (sy - 5) + " Q" + (sx + 0.9) + " " + (sy - 0.9) + " " + (sx + 5) + " " + sy + " Q" + (sx + 0.9) + " " + (sy + 0.9) + " " + sx + " " + (sy + 5) + " Q" + (sx - 0.9) + " " + (sy + 0.9) + " " + (sx - 5) + " " + sy + " Q" + (sx - 0.9) + " " + (sy - 0.9) + " " + sx + " " + (sy - 5) + "Z' fill='" + a + "' stroke='#0b1220' stroke-width='1.1' stroke-linejoin='round'/>";
    }
    const scale = point ? 1.06 : 1, tr = point ? " transform='translate(" + (hot[0] * (1 - scale)).toFixed(2) + " " + (hot[1] * (1 - scale)).toFixed(2) + ") scale(" + scale + ")'" : "";
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='" + size + "' height='" + size + "' viewBox='0 0 32 32'>" + DEFS + glow +
      (point || def.glow ? "<g filter='url(#gl)' opacity='.95'" + tr + ">" + body + "</g>" : "") +
      "<g filter='url(#sh)'" + tr + ">" + body + "</g>" + spark + "</svg>";
    return { svg, x: Math.round(hot[0] * k), y: Math.round(hot[1] * k) };
  }
  // CSS cursor values: { normal, point } (with a plain fallback after each)
  function css(def) {
    if (typeof def === "string") def = { shape: def };
    if (!def || def.shape === "default") return { normal: "auto", point: "pointer" };
    const n = art(def, false), p = art(def, true);
    if (!n) return { normal: "auto", point: "pointer" };
    return { normal: enc(n.svg) + " " + n.x + " " + n.y + ", auto", point: enc(p.svg) + " " + p.x + " " + p.y + ", pointer", image: enc(n.svg), imagePoint: enc(p.svg) };
  }

  // ---------- Made cursors (Theme Maker) ----------
  const SIZES = [[24, "Small"], [32, "Normal"], [40, "Big"], [48, "Huge"]];
  function cleanCursor(raw) {
    const x = raw && typeof raw === "object" ? raw : {};
    const shape = CURSORS[x.shape] || SHAPES[x.shape] ? x.shape : "arrow";
    const base = CURSORS[shape] ? CURSORS[shape][1] : { f: "#ff7eb6", l: "#1a1020", a: "#ffd23f" };
    return {
      on: x.on === true, shape,
      fill: isHex(x.fill) ? x.fill : (isHex(base.f) ? base.f : "#ffffff"),
      line: isHex(x.line) ? x.line : base.l,
      accent: isHex(x.accent) ? x.accent : base.a,
      size: SIZES.some(s => s[0] === x.size) ? x.size : 32,
      glow: x.glow === true
    };
  }

  // ---------- Trails ----------
  const TRAIL_MOTIONS = [["fade", "Fade where they are"], ["spread", "Spread out"], ["fall", "Fall down"], ["rise", "Float up"], ["float", "Drift gently"]];
  // [label, shapes, colours, amount 1-10, size, motion, burst on click, second colour]
  const TRAILS = {
    none: ["None"],
    comet: ["Comet", ["ember"], ["#7cf3ff", "#ffffff", "#3aa8ff"], 9, 0.5, "fade", true],
    smoke: ["Smoke", ["smoke"], ["#9aa4b2", "#c7ced8", "#6b7482"], 5, 1.1, "rise", true],
    glitch: ["Glitch", ["glitch", "pixel"], ["#ff2e63", "#19f0e0", "#ffffff"], 6, 0.5, "fade", true],
    electric: ["Electric", ["bolt", "plus"], ["#7ee7ff", "#ffffff", "#3aa8ff"], 5, 0.6, "spread", true],
    shards: ["Shards", ["shard"], ["#e8edf4", "#9fb3c8", "#ffffff"], 5, 0.6, "fall", true],
    rings: ["Rings", ["ring"], ["#19b8b0", "#7cf3ff", "#ffffff"], 4, 0.8, "fade", true],
    scanner: ["Scanner", ["plus", "hex"], ["#4dff9a", "#b8ffd6", "#19b8b0"], 4, 0.6, "fade", true],
    sparkles: ["Sparkles", ["sparkle"], ["#fff6b0", "#ffd23f", "#ffffff"], 6, 0.75, "fade", true],
    stars: ["Stars", ["star"], ["#ffd23f", "#fff1a8", "#ffb347"], 5, 0.8, "spread", true],
    hearts: ["Hearts", ["heart"], ["#ff5c8a", "#ff9ec0", "#ffd1e0"], 4, 0.8, "rise", true],
    bubbles: ["Bubbles", ["bubble"], ["#9fe7ff", "#d6f5ff", "#7cc8ff"], 4, 0.9, "rise", true],
    snow: ["Snow", ["snow"], ["#ffffff", "#dff0ff", "#bfe2ff"], 4, 0.8, "fall", true],
    flowers: ["Flowers", ["flower", "petal"], ["#ff7eb6", "#ffffff", "#b18cff"], 4, 0.85, "fall", true, "#ffd23f"],
    confetti: ["Confetti", ["confetti"], ["#ff5c5c", "#ffd23f", "#5fcf6a", "#4fb6ff", "#b18cff"], 7, 0.7, "fall", true],
    rainbow: ["Rainbow", ["bubble"], ["#ff5c5c", "#ffb347", "#ffd23f", "#5fcf6a", "#4fb6ff", "#b18cff"], 9, 0.45, "fade", false],
    embers: ["Embers", ["ember"], ["#ffb347", "#ff7a2e", "#ffd27a"], 6, 0.6, "rise", true],
    leaves: ["Leaves", ["leaf"], ["#5fcf6a", "#e6a23c", "#c2553a"], 3, 0.9, "fall", true],
    notes: ["Music notes", ["note"], ["#b18cff", "#4fb6ff", "#ff7eb6"], 3, 0.85, "rise", true],
    coins: ["Coins", ["coin"], ["#ffd23f", "#ffb347"], 3, 0.85, "spread", true],
    pixels: ["Pixels", ["pixel"], ["#19f0e0", "#ff3ec8", "#ffe14d"], 6, 0.6, "fade", true],
    butterflies: ["Butterflies", ["butterfly"], ["#b18cff", "#4fb6ff", "#ff7eb6"], 2, 0.9, "float", true, "#ffd23f"]
  };
  const TRAIL_IDS = ["none", "comet", "smoke", "embers", "glitch", "electric", "pixels", "shards", "rings", "scanner", "sparkles", "stars", "snow", "coins", "notes", "leaves", "confetti", "bubbles", "rainbow", "flowers", "hearts", "butterflies"].filter(id => TRAILS[id]);
  function trailDef(id) {
    const t = TRAILS[id]; if (!t || id === "none") return { on: false, shapes: [], colors: ["#ffffff"], amount: 5, size: 0.8, motion: "fade", click: true, c2: "#ffd23f" };
    return { on: true, shapes: t[1].filter(s => SHAPES[s]), colors: t[2].slice(), amount: t[3], size: t[4], motion: t[5], click: t[6] !== false, c2: t[7] || "#ffd23f" };
  }
  function cleanTrail(raw) {
    const x = raw && typeof raw === "object" ? raw : {};
    const shapes = (Array.isArray(x.shapes) ? x.shapes : []).filter(s => SHAPES[s]).slice(0, 6);
    const colors = (Array.isArray(x.colors) ? x.colors : []).filter(isHex).slice(0, 6);
    return {
      on: x.on === true && shapes.length > 0, shapes: shapes.length ? shapes : ["sparkle"], colors: colors.length ? colors : ["#fff6b0", "#ffd23f", "#ffffff"],
      amount: Math.round(clamp(x.amount, 1, 10, 5)), size: clamp(x.size, 0.3, 2, 0.8),
      motion: TRAIL_MOTIONS.some(m => m[0] === x.motion) ? x.motion : "fade", click: x.click !== false, c2: isHex(x.c2) ? x.c2 : "#ffd23f"
    };
  }

  const reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let layerEl = null, live = 0;
  function layer() {
    const host = document.fullscreenElement || (document.body.classList.contains("game-active") && document.getElementById("game-player-modal")) || document.body;
    if (!layerEl) {
      layerEl = document.createElement("div"); layerEl.id = "cursorfx-layer"; layerEl.setAttribute("aria-hidden", "true");
      layerEl.style.cssText = "position:fixed !important; inset:0 !important; z-index:2147483646 !important; pointer-events:none !important; overflow:hidden !important; contain:strict; transform:none !important; margin:0 !important; display:block !important;";
    }
    if (layerEl.parentNode !== host) host.appendChild(layerEl);
    return layerEl;
  }
  function spawn(def, x, y, i, burst) {
    if (live > 90) return;
    const shape = def.shapes[i % def.shapes.length], s = document.createElement("span");
    if (!SHAPES[shape]) return;
    s.style.cssText = "position:absolute;left:0;top:0;display:block;will-change:transform,opacity;pointer-events:none;";
    s.style.color = def.colors[i % def.colors.length]; s.style.setProperty("--c2", def.c2 || "#ffd23f");
    if (shape === "ember" || shape === "sparkle" || shape === "streak" || shape === "bolt" || shape === "ring") s.style.filter = "drop-shadow(0 0 3px currentColor)";
    else if (shape === "smoke") s.style.filter = "blur(2px)";
    const size = (12 + Math.random() * 7) * def.size * (burst ? 1.05 : 1);
    s.style.width = s.style.height = size.toFixed(1) + "px"; s.style.margin = (-size / 2).toFixed(1) + "px 0 0 " + (-size / 2).toFixed(1) + "px";
    s.innerHTML = "<svg viewBox='0 0 24 24' width='100%' height='100%' style='display:block;overflow:visible' aria-hidden='true'>" + SHAPES[shape][1] + "</svg>";
    layer().appendChild(s); live++;
    const tf = (px, py, sc, rot) => "translate(" + px.toFixed(1) + "px," + py.toFixed(1) + "px) scale(" + sc.toFixed(2) + ") rotate(" + rot.toFixed(0) + "deg)";
    const spin = (Math.random() - 0.5) * 200, j = () => (Math.random() - 0.5);
    let frames, dur = 700 + Math.random() * 300, ease = "cubic-bezier(.2,.8,.2,1)";
    if (burst) {
      const a = (i / burst) * Math.PI * 2 + j() * 0.5, far = 22 + Math.random() * 20;
      frames = [{ transform: tf(x, y, 0.2, 0), opacity: 1 }, { transform: tf(x + Math.cos(a) * far * 0.6, y + Math.sin(a) * far * 0.6, 1, spin * 0.5), opacity: 1, offset: 0.4 }, { transform: tf(x + Math.cos(a) * far, y + Math.sin(a) * far + 6, 0.5, spin), opacity: 0 }];
    } else if (def.motion === "spread") {
      const a = Math.random() * Math.PI * 2, far = 10 + Math.random() * 14;
      frames = [{ transform: tf(x, y, 0.4, 0), opacity: 1 }, { transform: tf(x + Math.cos(a) * far, y + Math.sin(a) * far, 0.3, spin), opacity: 0 }];
    } else if (def.motion === "fall") {
      const sway = j() * 26, down = 30 + Math.random() * 26; dur = 1000 + Math.random() * 400; ease = "ease-in";
      frames = [{ transform: tf(x, y, 0.5, 0), opacity: 0.2 }, { transform: tf(x + sway * 0.3, y + down * 0.25, 1, spin * 0.3), opacity: 1, offset: 0.2 }, { transform: tf(x + sway, y + down, 0.85, spin), opacity: 0 }];
    } else if (def.motion === "rise") {
      const sway = j() * 22, up = 28 + Math.random() * 24; dur = 1000 + Math.random() * 400; ease = "ease-out";
      frames = [{ transform: tf(x, y, 0.4, 0), opacity: 0.2 }, { transform: tf(x + sway * 0.3, y - up * 0.25, 1, spin * 0.2), opacity: 1, offset: 0.2 }, { transform: tf(x + sway, y - up, 0.75, spin * 0.5), opacity: 0 }];
    } else if (def.motion === "float") {
      const dx = j() * 34, dy = j() * 30; dur = 1300 + Math.random() * 400; ease = "ease-in-out";
      frames = [{ transform: tf(x, y, 0.3, 0), opacity: 0 }, { transform: tf(x + dx * 0.4, y + dy * 0.4, 1, spin * 0.2), opacity: 1, offset: 0.3 }, { transform: tf(x + dx, y + dy, 0.8, spin * 0.4), opacity: 0 }];
    } else {
      const dx = j() * 8, dy = j() * 8; dur = 550 + Math.random() * 250;
      frames = [{ transform: tf(x, y, 1, 0), opacity: 1 }, { transform: tf(x + dx, y + dy, 0.1, spin * 0.4), opacity: 0 }];
    }
    frames.slice(0, -1).forEach(f => { f.easing = ease; });
    const anim = s.animate(frames, { duration: dur, easing: "linear", fill: "both" });
    anim.onfinish = anim.oncancel = () => { s.remove(); live--; };
  }
  function burstAt(def, x, y) { if (!def || !def.on || reduced()) return; for (let i = 0; i < 9; i++) spawn(def, x, y, i, 9); }

  // Follows the mouse with the trail from getDef(). Mouse and pen only; off when motion is reduced.
  let started = false, getter = () => null, override = null, lastX = 0, lastY = 0, dist = 0, count = 0;
  function start(getDef) {
    getter = getDef || getter;
    if (started) return; started = true;
    document.addEventListener("pointermove", e => {
      if (e.pointerType === "touch") return;
      const def = override || getter(); if (!def || !def.on || reduced()) { lastX = e.clientX; lastY = e.clientY; return; }
      const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
      dist += Math.min(80, Math.hypot(dx, dy));
      const gap = Math.max(7, 64 - def.amount * 6);
      while (dist >= gap) { dist -= gap; spawn(def, e.clientX + (Math.random() - 0.5) * 6, e.clientY + (Math.random() - 0.5) * 6, count++, 0); }
    }, { passive: true });
    document.addEventListener("pointerdown", e => {
      if (e.pointerType === "touch" || e.button !== 0) return;
      const def = override || getter(); if (def && def.on && def.click) burstAt(def, e.clientX, e.clientY);
    }, { passive: true });
  }

  // A trail that wins over the saved one while something (the Theme Maker) is previewing; null to stop.
  function preview(def) { override = def || null; start(); }

  window.InaboxCursorFx = { CURSORS, CURSOR_IDS, SIZES, TRAILS, TRAIL_IDS, TRAIL_MOTIONS, art, css, cleanCursor, cleanTrail, trailDef, start, preview, burstAt, spawn };
})();
