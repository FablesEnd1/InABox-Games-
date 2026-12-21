/* InABox game bar extras: little moving scenes behind the bar above a game, and
   effects that play around a button when you point at it (flowers, hearts and more).
   Used by the site (index.html), by Settings previews and by the Theme Maker. */
(function () {
  "use strict";
  if (window.InaboxBarFx) return;

  // ---------- Small helpers ----------
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const f1 = n => Math.round(n * 10) / 10;
  const svg = (w, h, body, keep) => "url(\"data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='" + w + "' height='" + h + "' viewBox='0 0 " + w + " " + h + "'" + (keep ? "" : " preserveAspectRatio='none'") + ">" + body + "</svg>") + "\")";

  // A seamless ridge across a tile: the first and last points match so tiles join.
  function ridge(w, h, o) {
    const r = rng(o.seed), n = o.n, ys = [];
    for (let i = 0; i < n; i++) ys.push(h * (o.lo + r() * (o.hi - o.lo)));
    ys.push(ys[0]);
    let d = "M0 " + h + " L0 " + f1(h - ys[0]);
    for (let i = 1; i <= n; i++) {
      const x = w * i / n, px = w * (i - 1) / n;
      if (o.smooth) d += " C" + f1(px + w / n / 2) + " " + f1(h - ys[i - 1]) + " " + f1(x - w / n / 2) + " " + f1(h - ys[i]) + " " + f1(x) + " " + f1(h - ys[i]);
      else { if (o.jag) { const mx = (px + x) / 2, my = h - (ys[i - 1] + ys[i]) / 2 + (r() - 0.5) * h * o.jag; d += " L" + f1(mx) + " " + f1(my); } d += " L" + f1(x) + " " + f1(h - ys[i]); }
    }
    return { d: d + " L" + w + " " + h + " Z", ys };
  }
  // Mountains drawn as separate peaks (with optional snow tops).
  function peaks(w, h, o) {
    const r = rng(o.seed); let body = "", caps = "";
    const n = o.n, step = w / n;
    for (let k = -1; k <= n; k++) {
      const cx = (k + 0.5) * step + (r() - 0.5) * step * 0.4, ph = h * (o.lo + r() * (o.hi - o.lo)), half = step * (0.7 + r() * 0.5);
      for (const off of [0, w]) {
        const x = cx + off - (cx + off > w + half ? w : 0);
        if (x - half > w || x + half < 0) continue;
        body += "<path d='M" + f1(x - half) + " " + h + " L" + f1(x - half * 0.35) + " " + f1(h - ph * 0.62) + " L" + f1(x) + " " + f1(h - ph) + " L" + f1(x + half * 0.4) + " " + f1(h - ph * 0.55) + " L" + f1(x + half) + " " + h + " Z'/>";
        if (o.caps && ph > h * 0.55) { const cy = h - ph, s = 0.26; caps += "<path d='M" + f1(x - half * s * 0.9) + " " + f1(cy + ph * s * 0.9) + " L" + f1(x) + " " + f1(cy) + " L" + f1(x + half * s) + " " + f1(cy + ph * s * 0.8) + " L" + f1(x + half * s * 0.3) + " " + f1(cy + ph * s * 0.6) + " L" + f1(x - half * s * 0.2) + " " + f1(cy + ph * s) + " Z'/>"; }
      }
    }
    return "<g fill='" + o.fill + "'>" + body + "</g>" + (caps ? "<g fill='" + o.caps + "'>" + caps + "</g>" : "");
  }
  function pinesTile(w, h, o) {
    const r = rng(o.seed); let x = -10, s = "";
    while (x < w + 10) {
      const th = h * (o.lo + r() * (o.hi - o.lo)), tw = th * 0.5;
      for (const off of [0, -w, w]) {
        const X = x + off; if (X < -tw || X > w + tw) continue;
        s += "<path d='M" + f1(X) + " " + f1(h - th) + " L" + f1(X + tw * 0.32) + " " + f1(h - th * 0.62) + " L" + f1(X + tw * 0.18) + " " + f1(h - th * 0.62) + " L" + f1(X + tw / 2) + " " + f1(h - th * 0.22) + " L" + f1(X + tw * 0.08) + " " + f1(h - th * 0.22) + " L" + f1(X + tw * 0.08) + " " + h + " L" + f1(X - tw * 0.08) + " " + h + " L" + f1(X - tw * 0.08) + " " + f1(h - th * 0.22) + " L" + f1(X - tw / 2) + " " + f1(h - th * 0.22) + " L" + f1(X - tw * 0.18) + " " + f1(h - th * 0.62) + " L" + f1(X - tw * 0.32) + " " + f1(h - th * 0.62) + " Z'/>";
      }
      x += tw * (0.55 + r() * 0.6);
    }
    return "<g fill='" + o.fill + "'>" + s + "</g>";
  }
  function cityTiles(w, h, o) {
    const r = rng(o.seed); let x = 0, b = "", lit = "", blink = "";
    while (x < w) {
      const bw = Math.min(w - x, 10 + Math.round(r() * 18)), bh = Math.round(h * (0.3 + r() * 0.7));
      b += "<rect x='" + x + "' y='" + (h - bh) + "' width='" + (bw + 0.5) + "' height='" + bh + "'/>";
      if (r() < 0.25) b += "<rect x='" + (x + bw / 2 - 0.5) + "' y='" + (h - bh - 4) + "' width='1' height='4'/>";
      for (let wy = h - bh + 3; wy < h - 3; wy += 4) for (let wx = x + 2; wx < x + bw - 2; wx += 3) {
        const v = r();
        if (v < 0.22) lit += "<rect x='" + wx + "' y='" + wy + "' width='1.4' height='1.8'/>";
        else if (v < 0.27) blink += "<rect x='" + wx + "' y='" + wy + "' width='1.4' height='1.8'/>";
      }
      x += bw + (r() < 0.2 ? 2 : 0);
    }
    return { body: "<g fill='" + o.fill + "'>" + b + "</g><g fill='" + o.win + "'>" + lit + "</g>", blink: "<g fill='" + o.win + "'>" + blink + "</g>" };
  }
  function dots(w, h, o) {
    const r = rng(o.seed); let s = "";
    for (let i = 0; i < o.n; i++) {
      const x = r() * w, y = r() * h, rad = o.r0 + r() * (o.r1 - o.r0), a = (o.a0 + r() * (1 - o.a0)).toFixed(2), col = o.cols ? o.cols[Math.floor(r() * o.cols.length)] : o.fill;
      s += "<circle cx='" + f1(x) + "' cy='" + f1(y) + "' r='" + rad.toFixed(2) + "' fill='" + col + "' opacity='" + a + "'/>";
      if (o.glint && rad > o.r1 * 0.8) s += "<path d='M" + f1(x - 3) + " " + f1(y) + "h6M" + f1(x) + " " + f1(y - 3) + "v6' stroke='" + col + "' stroke-width='.5' opacity='.7'/>";
    }
    return s;
  }
  function wave(w, h, amp, fill, top) {
    const y = top, q = w / 4;
    return "<path d='M0 " + y + " Q" + q + " " + (y - amp) + " " + (q * 2) + " " + y + " T" + w + " " + y + " V" + h + " H0 Z' fill='" + fill + "'/>";
  }

  // ---------- Smooth pieces (no hard corners) ----------
  // A ridge made of gentle waves that repeat exactly every w pixels, so tiles join without a seam.
  function waveFn(w, o) {
    const r = rng(o.seed), parts = [];
    for (const k of o.ks || [1, 2, 3, 5]) parts.push([k, r() * Math.PI * 2, (0.5 + r() * 0.5) / Math.sqrt(k)]);
    const tot = parts.reduce((a, p) => a + p[2], 0);
    return x => parts.reduce((a, p) => a + p[2] * Math.sin(p[0] * Math.PI * 2 * x / w + p[1]), 0) / tot; // -1 … 1
  }
  // Catmull-Rom points to a smooth cubic path
  function curve(pts) {
    let d = "M" + f1(pts[0][0]) + " " + f1(pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      d += " C" + f1(p1[0] + (p2[0] - p0[0]) / 6) + " " + f1(p1[1] + (p2[1] - p0[1]) / 6) + " " + f1(p2[0] - (p3[0] - p1[0]) / 6) + " " + f1(p2[1] - (p3[1] - p1[1]) / 6) + " " + f1(p2[0]) + " " + f1(p2[1]);
    }
    return d;
  }
  // Smooth hills or mountains. o.peak > 1 makes tops pointier while keeping them rounded.
  function softRidge(w, h, o) {
    const fn = waveFn(w, o), n = o.steps || 40, pts = [];
    for (let i = -2; i <= n + 2; i++) {
      const x = w * i / n; let v = (fn(x) + 1) / 2; v = Math.pow(v, o.peak || 1);
      pts.push([x, h - h * (o.lo + v * (o.hi - o.lo))]);
    }
    return curve(pts) + " L" + f1(w * (n + 2) / n) + " " + h + " L" + f1(-2 * w / n) + " " + h + " Z";
  }
  // A soft pine: drooping tiers with curved edges.
  function softPine(x, base, th, tiers) {
    const tw = th * 0.42; let d = "";
    for (let t = 0; t < tiers; t++) {
      const top = base - th + th * t * 0.26, bot = base - th * (0.62 - t * 0.21) + (t === tiers - 1 ? th * 0.1 : 0), half = tw * (0.45 + t * 0.28);
      d += "M" + f1(x) + " " + f1(top) + " Q" + f1(x + half * 0.35) + " " + f1(top + (bot - top) * 0.55) + " " + f1(x + half) + " " + f1(bot) + " Q" + f1(x) + " " + f1(bot - th * 0.05) + " " + f1(x - half) + " " + f1(bot) + " Q" + f1(x - half * 0.35) + " " + f1(top + (bot - top) * 0.55) + " " + f1(x) + " " + f1(top) + "Z";
    }
    return d + "M" + f1(x - th * 0.035) + " " + f1(base - th * 0.12) + "h" + f1(th * 0.07) + "V" + f1(base) + "h" + f1(-th * 0.07) + "Z";
  }
  function softPines(w, h, o) {
    const r = rng(o.seed); let d = "", x = r() * 8;
    while (x < w) {
      const th = h * (o.lo + r() * (o.hi - o.lo));
      for (const off of [0, -w, w]) { const X = x + off; if (X > -th && X < w + th) d += softPine(X, h + 0.5, th, 3); }
      x += th * (o.gap || 0.42) * (0.7 + r() * 0.7);
    }
    return d;
  }
  // Ribbon-like light that fades up and to the sides (northern lights), seamless across w.
  function auroraTile(w, h, o) {
    const id = "a" + o.seed; let body = "";
    // soft curtain rays: a sideways gradient whose brightness rises and falls smoothly and repeats every w
    const ray = waveFn(w, { seed: o.seed + 99, ks: [6, 9, 12, 15, 19] }); let stops = "";
    for (let i = 0; i <= 300; i++) { const v = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * ray(w * i / 300), 1.4); stops += "<stop offset='" + (i / 300).toFixed(4) + "' stop-color='#fff' stop-opacity='" + v.toFixed(2) + "'/>"; }
    body += "<linearGradient id='" + id + "r' x1='0' y1='0' x2='" + w + "' y2='0' gradientUnits='userSpaceOnUse' spreadMethod='repeat'>" + stops + "</linearGradient><mask id='" + id + "m' maskUnits='userSpaceOnUse' x='" + -w + "' y='0' width='" + 3 * w + "' height='" + h + "'><rect x='" + -w + "' y='0' width='" + 3 * w + "' height='" + h + "' fill='url(#" + id + "r)'/></mask><g filter='url(#" + id + "b)'><g mask='url(#" + id + "m)'>";
    o.bands.forEach((b, i) => {
      const fn = waveFn(w, { seed: o.seed + i * 7, ks: [1, 2, 3] }), tf = waveFn(w, { seed: o.seed + i * 7 + 3, ks: [2, 3, 5] }), pts = [], top = [];
      for (let k = -48; k <= 96; k++) { const x = w * k / 48; const y = h * b.y + fn(x) * h * b.amp; pts.push([x, y]); top.push([x, y - h * b.tall * (0.7 + 0.3 * tf(x))]); }
      const d = curve(pts) + " L" + f1(top[top.length - 1][0]) + " " + f1(top[top.length - 1][1]) + " " + curve(top.slice().reverse()).slice(1) + "Z";
      body += "<linearGradient id='" + id + "g" + i + "' x1='0' y1='" + f1(h * (b.y - b.tall - b.amp)) + "' x2='0' y2='" + f1(h * (b.y + b.amp)) + "' gradientUnits='userSpaceOnUse'><stop offset='0' stop-color='" + b.top + "' stop-opacity='0'/><stop offset='.45' stop-color='" + b.top + "' stop-opacity='.55'/><stop offset='.85' stop-color='" + b.low + "' stop-opacity='.95'/><stop offset='1' stop-color='" + b.low + "' stop-opacity='0'/></linearGradient>";
      body += "<path d='" + d + "' fill='url(#" + id + "g" + i + ")' opacity='" + (b.a || 1) + "'/>";
    });
    return "<defs><filter id='" + id + "b' x='-20%' y='-60%' width='140%' height='220%'><feGaussianBlur stdDeviation='" + (o.blur || 4) + " " + (o.blurY || 2.5) + "'/></filter></defs>" + body + "</g></g>";
  }

  // ---------- Tiles ----------
  const T = {};
  T.farStars = svg(300, 50, dots(300, 50, { seed: 3, n: 30, r0: 0.35, r1: 0.8, a0: 0.35, fill: "#fff" }));
  T.nearStars = svg(220, 50, dots(220, 50, { seed: 8, n: 9, r0: 0.8, r1: 1.4, a0: 0.6, cols: ["#ffffff", "#cfe0ff", "#ffe9b0"], glint: true }));
  T.planet = svg(64, 64, "<defs><linearGradient id='p' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ffb36b'/><stop offset='1' stop-color='#7a3cff'/></linearGradient><clipPath id='f'><rect x='0' y='32' width='64' height='32'/></clipPath></defs><g transform='rotate(-14 32 32)'><ellipse cx='32' cy='32' rx='29' ry='7' fill='none' stroke='#ffd9a8' stroke-opacity='.4' stroke-width='2.2'/></g><circle cx='32' cy='32' r='15' fill='url(#p)'/><path d='M19 27c8 3 17 3 26-1M18 35c9 3 19 3 28-1' stroke='#fff' stroke-opacity='.18' stroke-width='2' fill='none'/><g transform='rotate(-14 32 32)'><ellipse cx='32' cy='32' rx='29' ry='7' fill='none' stroke='#ffd9a8' stroke-opacity='.85' stroke-width='2.2' clip-path='url(#f)'/></g>", true);
  T.noise = svg(160, 160, "<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.4 -.4'/></filter><rect width='160' height='160' filter='url(#n)'/>", true);
  T.waveBack = svg(160, 28, wave(160, 28, 7, "rgba(120,220,255,.22)", 12));
  T.waveFront = svg(120, 18, wave(120, 18, 5, "rgba(3,24,44,.92)", 8));
  T.seaRays = svg(300, 60, (function () { const r = rng(13); let p = ""; for (let i = 0; i < 6; i++) { const x = i * 50 + r() * 20, wd = 8 + r() * 14; for (const off of [0, -300, 300]) p += "<path d='M" + f1(x + off) + " -4 h" + f1(wd) + " L" + f1(x + off + wd - 18) + " 64 h" + f1(-wd * 1.6) + " Z'/>"; } return "<defs><linearGradient id='sr' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#bff3ff' stop-opacity='.32'/><stop offset='1' stop-color='#bff3ff' stop-opacity='0'/></linearGradient><filter id='sb' x='-20%' y='-20%' width='140%' height='140%'><feGaussianBlur stdDeviation='4 1'/></filter></defs><g fill='url(#sr)' filter='url(#sb)'>" + p + "</g>"; })());
  T.bubbles = svg(140, 100, "<g fill='rgba(220,250,255,.08)' stroke='rgba(220,250,255,.55)' stroke-width='.8'><circle cx='20' cy='80' r='2.4'/><circle cx='64' cy='30' r='1.6'/><circle cx='100' cy='70' r='3'/><circle cx='118' cy='14' r='1.8'/><circle cx='44' cy='52' r='1.2'/></g>", true);
  T.fish = svg(18, 10, "<path d='M0 5c3-4 9-5 13-1l5-4v10l-5-4c-4 4-10 3-13-1z' fill='#03182b' fill-opacity='.75'/>", true);
  T.duskFar = svg(360, 30, "<defs><linearGradient id='df' x1='0' y1='0' x2='0' y2='30' gradientUnits='userSpaceOnUse'><stop offset='0' stop-color='#8a3c7c'/><stop offset='1' stop-color='#3f1749'/></linearGradient></defs><path d='" + softRidge(360, 30, { seed: 5, ks: [2, 3, 5, 7], lo: 0.25, hi: 1, peak: 2.2, steps: 60 }) + "' fill='url(#df)'/>");
  T.duskNear = svg(260, 20, "<path d='" + ridge(260, 20, { seed: 2, n: 4, lo: 0.35, hi: 0.9, smooth: true }).d + "' fill='#2a0f33'/>");
  T.birds = svg(60, 12, "<path d='M4 6q3-3 6 0q3-3 6 0M26 3q2-2 4 0q2-2 4 0M44 8q2.5-2.5 5 0q2.5-2.5 5 0' fill='none' stroke='#2a0f33' stroke-width='1.2' stroke-linecap='round'/>", true);
  T.arcticMtn = svg(300, 26, "<defs><linearGradient id='am' x1='0' y1='0' x2='0' y2='26' gradientUnits='userSpaceOnUse'><stop offset='0' stop-color='#f2f7ff'/><stop offset='.4' stop-color='#c7d6ef'/><stop offset='.55' stop-color='#3a5680'/><stop offset='1' stop-color='#14223a'/></linearGradient></defs><path d='" + softRidge(300, 26, { seed: 11, ks: [3, 4, 6, 9], lo: 0.15, hi: 1, peak: 1.5, steps: 60 }) + "' fill='url(#am)'/>");
  T.arcticFar = svg(420, 30, "<path d='" + softRidge(420, 30, { seed: 19, ks: [2, 3, 5, 8], lo: 0.3, hi: 0.95, peak: 2, steps: 60 }) + "' fill='#22395c' fill-opacity='.9'/>");
  T.auroraA = svg(600, 60, auroraTile(600, 60, { seed: 5, blur: 2.5, blurY: 1.6, bands: [
    { y: 0.72, amp: 0.14, tall: 0.6, low: "#4dffb8", top: "#9b6cff", a: 1 },
    { y: 0.5, amp: 0.13, tall: 0.4, low: "#2dd4bf", top: "#c084fc", a: 0.6 }] }));
  T.auroraB = svg(520, 60, auroraTile(520, 60, { seed: 23, blur: 4, blurY: 2, bands: [
    { y: 0.64, amp: 0.16, tall: 0.5, low: "#86efac", top: "#22d3ee", a: 0.7 }] }));
  T.arcticStars = svg(260, 50, dots(260, 50, { seed: 21, n: 22, r0: 0.3, r1: 0.9, a0: 0.4, fill: "#fff" }));
  T.pxClouds = svg(240, 50, "<g fill='#ffffff' fill-opacity='.16' shape-rendering='crispEdges'><path d='M20 10h16v4h6v4h-30v-4h8z'/><path d='M120 24h12v3h5v4h-24v-4h7z'/><path d='M190 6h10v3h4v3h-20v-3h6z'/></g>", true);
  T.pxHills = svg(200, 16, "<path d='M0 16V12h20V8h16V4h18v4h14v4h24V6h22V2h20v4h16v6h22V9h28v3h0V16z' fill='#3b2a7a' shape-rendering='crispEdges'/>", false);
  T.pxGround = svg(16, 6, "<rect width='16' height='6' fill='#5a3aa8'/><path d='M0 0h16M0 3h16M8 0v3M0 3v3M15.5 3v3' stroke='#1b1035' stroke-width='.8' shape-rendering='crispEdges'/>", false);
  T.pxCoins = svg(180, 50, "<g shape-rendering='crispEdges'><path d='M30 12h4v1h1v6h-1v1h-4v-1h-1v-6h1z' fill='#ffd23f'/><path d='M31 13h1v6h-1z' fill='#fff6b0'/><path d='M110 26h4v1h1v6h-1v1h-4v-1h-1v-6h1z' fill='#ffd23f'/><path d='M111 27h1v6h-1z' fill='#fff6b0'/><path d='M150 8h4v1h1v6h-1v1h-4v-1h-1v-6h1z' fill='#ffd23f'/></g>", true);
  T.gridFan = svg(1000, 20, (function () { let l = ""; for (let i = -14; i <= 14; i++) l += "<path d='M" + (500 + i * 16) + " 0 L" + (500 + i * 48) + " 20'/>"; return "<g stroke='rgba(62,232,255,.75)' stroke-width='1.2' vector-effect='non-scaling-stroke' fill='none'>" + l + "</g>"; })());
  T.synthSun = svg(60, 60, "<defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ffe14d'/><stop offset='1' stop-color='#ff3d81'/></linearGradient></defs><circle cx='30' cy='30' r='28' fill='url(#s)'/><g fill='#000'><rect y='33' width='60' height='2'/><rect y='39' width='60' height='3'/><rect y='46' width='60' height='4'/><rect y='53' width='60' height='5'/></g>", true);
  T.forestFar = svg(240, 30, "<path d='" + softPines(240, 30, { seed: 4, lo: 0.55, hi: 0.95, gap: 0.5 }) + "' fill='#1f4c47'/>");
  T.forestNear = svg(200, 26, "<path d='" + softPines(200, 26, { seed: 9, lo: 0.62, hi: 1, gap: 0.55 }) + "' fill='#06140f'/><rect y='24' width='200' height='2' fill='#06140f'/>");
  T.fireflies = svg(220, 50, dots(220, 50, { seed: 14, n: 7, r0: 0.9, r1: 1.4, a0: 0.7, fill: "#d8ff6a" }));
  const cityFar = cityTiles(300, 34, { seed: 3, fill: "#2a2d5c", win: "rgba(255,213,106,.35)" });
  const cityNear = cityTiles(260, 28, { seed: 7, fill: "#0c0e22", win: "#ffd56a" });
  T.cityFar = svg(300, 34, cityFar.body);
  T.cityNear = svg(260, 28, cityNear.body);
  T.cityBlink = svg(260, 28, cityNear.blink);
  T.snowHills = svg(300, 22, "<defs><linearGradient id='sh' x1='0' y1='0' x2='0' y2='22' gradientUnits='userSpaceOnUse'><stop offset='0' stop-color='#ffffff'/><stop offset='1' stop-color='#c9dbf5'/></linearGradient></defs><path d='" + softRidge(300, 22, { seed: 6, ks: [1, 2, 3], lo: 0.3, hi: 0.85 }) + "' fill='url(#sh)'/><path d='" + softPines(300, 22, { seed: 2, lo: 0.32, hi: 0.6, gap: 1.6 }) + "' fill='#2b4a75' fill-opacity='.85'/>");
  T.snowFar = svg(120, 60, dots(120, 60, { seed: 31, n: 16, r0: 0.5, r1: 0.9, a0: 0.5, fill: "#fff" }), true);
  T.snowNear = svg(90, 50, dots(90, 50, { seed: 33, n: 6, r0: 1.1, r1: 1.7, a0: 0.75, fill: "#fff" }), true);
  T.cloudsSoft = svg(280, 30, "<g fill='#fff'><ellipse cx='40' cy='16' rx='22' ry='7' opacity='.9'/><ellipse cx='56' cy='12' rx='12' ry='7' opacity='.9'/><ellipse cx='170' cy='9' rx='18' ry='5' opacity='.75'/><ellipse cx='182' cy='6' rx='9' ry='5' opacity='.75'/><ellipse cx='240' cy='20' rx='14' ry='4' opacity='.6'/></g>", true);
  T.meadowHills = svg(300, 18, "<path d='" + ridge(300, 18, { seed: 12, n: 3, lo: 0.4, hi: 0.95, smooth: true }).d + "' fill='#79c96f'/>");
  (function () {
    const r = rng(40); let g = "", fl = "";
    for (let x = 0; x < 120; x += 2.2) { const hh = 3 + r() * 5; g += "<path d='M" + f1(x) + " 12 q" + f1((r() - 0.5) * 2) + " " + f1(-hh / 2) + " " + f1((r() - 0.5) * 3) + " " + f1(-hh) + "' />"; }
    const cols = ["#ff7eb6", "#ffe066", "#ffffff", "#b18cff"];
    for (let i = 0; i < 9; i++) { const x = r() * 116 + 2, y = 4 + r() * 4; fl += "<circle cx='" + f1(x) + "' cy='" + f1(y) + "' r='1.3' fill='" + cols[i % 4] + "'/><circle cx='" + f1(x) + "' cy='" + f1(y) + "' r='.5' fill='#f5a623'/>"; }
    T.grass = svg(120, 12, "<g stroke='#3f9a46' stroke-width='1' fill='none' stroke-linecap='round'>" + g + "</g>" + fl + "<rect y='10.5' width='120' height='1.5' fill='#3f9a46'/>");
  })();
  T.rainClouds = svg(260, 24, "<defs><filter id='rc' x='-10%' y='-40%' width='120%' height='180%'><feGaussianBlur stdDeviation='1.6'/></filter></defs><path d='" + softRidge(260, 24, { seed: 17, ks: [2, 3, 5, 7], lo: 0.25, hi: 0.8 }) + "' fill='#3a4656' filter='url(#rc)' transform='translate(0 24) scale(1 -1)'/>");
  T.rainFar = svg(60, 50, (function () { const r = rng(5); let s = ""; for (let i = 0; i < 9; i++) { const x = r() * 60, y = r() * 50; s += "<path d='M" + f1(x) + " " + f1(y) + "l-1.5 7'/>"; } return "<g stroke='rgba(170,200,230,.35)' stroke-width='.7'>" + s + "</g>"; })(), true);
  T.rainNear = svg(80, 50, (function () { const r = rng(9); let s = ""; for (let i = 0; i < 6; i++) { const x = r() * 80, y = r() * 50; s += "<path d='M" + f1(x) + " " + f1(y) + "l-2 10'/>"; } return "<g stroke='rgba(190,215,240,.55)' stroke-width='1'>" + s + "</g>"; })(), true);

  // ---------- Scenes ----------
  // Each scene is a .pbx box behind the bar's buttons, holding up to six layers (.l1 … .l6).
  const SCENES = [
    ["none", "None"], ["space", "Outer space"], ["tv", "Old TV"], ["sea", "Under the sea"], ["dusk", "Sunset hills"],
    ["arctic", "Northern lights"], ["pixels", "Pixel world"], ["synth", "Retro grid"], ["forest", "Night forest"],
    ["city", "City at night"], ["snow", "Snowfall"], ["meadow", "Sunny meadow"], ["rain", "Rainy day"]
  ];
  const SCENE_LAYERS = { space: 5, tv: 5, sea: 5, dusk: 5, arctic: 5, pixels: 4, synth: 3, forest: 4, city: 4, snow: 3, meadow: 4, rain: 4 };
  // Built-in Game bar styles that carry a scene.
  const STYLE_SCENES = { stars: "space", crt: "tv", ocean: "sea", sunset: "dusk", aurora: "arctic", arcade: "pixels", synth: "synth", forest: "forest", city: "city", snowy: "snow", meadow: "meadow", rainy: "rain" };

  const slide = (tile, tw, h, dur, extra) => "background:" + tile + " repeat-x left bottom / " + tw + "px 100%; --tw:" + tw + "px; width:calc(100% + " + tw + "px); height:" + h + "; bottom:0; top:auto; animation:pbxSlide " + dur + "s linear infinite" + (extra ? ", " + extra : "") + ";";
  const S = ".pbx[data-scene=";
  const CSS = `
  .pbx { position:absolute; inset:0; z-index:-1; overflow:hidden; pointer-events:none; border-radius:inherit; contain:strict; }
  .pbx > b { position:absolute; left:0; top:0; width:100%; height:100%; display:block; will-change:transform; }
  @keyframes pbxSlide { to { transform:translateX(calc(-1 * var(--tw))); } }
  @keyframes pbxFall { to { transform:translateY(var(--th)); } }
  @keyframes pbxRise { to { transform:translateY(calc(-1 * var(--th))); } }
  @keyframes pbxCross { from { transform:translateX(-40px); } to { transform:translateX(100%); } }
  @keyframes pbxTwinkle { from { opacity:.45; } to { opacity:1; } }
  @keyframes pbxFloat { 0%,100% { translate:0 0; } 50% { translate:0 -3px; } }
  @keyframes pbxDrift { 0% { transform:translateX(-8%) scaleY(1); } 50% { transform:translateX(6%) scaleY(1.25); } 100% { transform:translateX(-3%) scaleY(.9); } }

  ${S}space] .l1 { ${slide(T.farStars, 300, "100%", 140)} }
  ${S}space] .l2 { ${slide(T.nearStars, 220, "100%", 60, "pbxTwinkle 2.6s ease-in-out infinite alternate")} }
  ${S}space] .l3 { inset:-30% -10%; width:auto; height:auto; background:radial-gradient(30% 90% at 28% 60%, rgba(139,92,246,.32), transparent 70%), radial-gradient(26% 80% at 58% 30%, rgba(45,212,191,.18), transparent 70%); filter:blur(6px); animation:pbxDrift 26s ease-in-out infinite alternate; }
  ${S}space] .l4 { left:44%; right:auto; top:auto; bottom:-22px; width:64px; height:64px; background:${T.planet} center / contain no-repeat; animation:pbxFloat 7s ease-in-out infinite; }
  ${S}space] .l5 { left:18%; top:6px; width:64px; height:1.5px; border-radius:2px; background:linear-gradient(270deg, #fff, rgba(255,255,255,0)); opacity:0; rotate:20deg; animation:pbxShoot 9s ease-in infinite 2s; }
  @keyframes pbxShoot { 0%, 86% { opacity:0; transform:translateX(0); } 88% { opacity:1; } 96% { opacity:0; transform:translateX(240px); } 100% { opacity:0; transform:translateX(240px); } }
  .pb-thumb ${S}space] .l4 { width:30px; height:30px; bottom:-10px; }

  ${S}tv] { animation:pbxFlicker 6s steps(1) infinite; }
  @keyframes pbxFlicker { 0%,100% { opacity:1; } 91% { opacity:.6; } 93% { opacity:1; } 95% { opacity:.75; } }
  ${S}tv] .l1 { background:radial-gradient(70% 140% at 50% 50%, rgba(140,255,190,.16), transparent 70%); animation:pbxBreathe 2.8s ease-in-out infinite alternate; }
  ${S}tv] .l2 { top:-8px; height:calc(100% + 16px); background:repeating-linear-gradient(0deg, rgba(0,0,0,.2) 0, rgba(0,0,0,.2) .8px, transparent 1.6px, transparent 3px); animation:pbxScan 1.2s linear infinite; }
  @keyframes pbxScan { to { transform:translateY(3px); } }
  ${S}tv] .l3 { inset:-80px; width:auto; height:auto; background:${T.noise}; opacity:.13; mix-blend-mode:screen; animation:pbxNoise .6s steps(1) infinite; }
  @keyframes pbxNoise { 0% { transform:translate(0,0); } 20% { transform:translate(-31px,17px); } 40% { transform:translate(23px,-41px); } 60% { transform:translate(-47px,-9px); } 80% { transform:translate(11px,37px); } }
  ${S}tv] .l4 { height:45%; background:linear-gradient(180deg, transparent, rgba(190,255,215,.12), transparent); animation:pbxBand 5.5s linear infinite; }
  @keyframes pbxBand { from { transform:translateY(-110%); } to { transform:translateY(240%); } }
  ${S}tv] .l5 { box-shadow:inset 0 0 22px 6px rgba(0,0,0,.75); border-radius:inherit; }
  ${S}tv] .l5::after { content:""; position:absolute; left:0; right:0; bottom:0; height:4px; opacity:.4; filter:blur(1.5px); background:linear-gradient(90deg, #c0c0c0, #c0c000, #00c0c0, #00c000, #c000c0, #c00000, #0000c0); }

  ${S}sea] .l1 { left:-30px; width:calc(100% + 60px); background:${T.seaRays} 0 0 / 300px 100% repeat-x, radial-gradient(60% 90% at 50% -20%, rgba(150,230,255,.22), transparent 70%); animation:pbxSway 9s ease-in-out infinite alternate, pbxBreathe 5s ease-in-out infinite alternate; }
  @keyframes pbxBreathe { from { opacity:.7; } to { opacity:1; } }
  @keyframes pbxSway { from { transform:translateX(-18px); } to { transform:translateX(18px); } }
  ${S}sea] .l2 { ${slide(T.waveBack, 160, "58%", 26)} }
  ${S}sea] .l3 { ${slide(T.waveFront, 120, "32%", 15)} animation-direction:reverse; }
  ${S}sea] .l4 { --th:100px; height:calc(100% + 100px); background:${T.bubbles} 0 0 / 140px 100px repeat; animation:pbxRise 10s linear infinite; }
  ${S}sea] .l5 { top:48%; height:10px; background:${T.fish} 0 center / 18px 10px no-repeat; animation:pbxCross 24s linear infinite; }

  ${S}dusk] .l5 { background:radial-gradient(34% 120% at 48% 110%, rgba(255,170,90,.5), transparent 70%); }
  ${S}dusk] .l1 { left:46%; right:auto; top:auto; bottom:-24px; width:58px; height:58px; border-radius:50%; background:linear-gradient(#ffe36e, #ff7a59); -webkit-mask-image:linear-gradient(180deg,#000 0 50%, transparent 50% 55%, #000 55% 63%, transparent 63% 68%, #000 68% 76%, transparent 76% 81%, #000 81%); mask-image:linear-gradient(180deg,#000 0 50%, transparent 50% 55%, #000 55% 63%, transparent 63% 68%, #000 68% 76%, transparent 76% 81%, #000 81%); }
  ${S}dusk] .l2 { ${slide(T.duskFar, 360, "62%", 160)} opacity:.9; }
  ${S}dusk] .l3 { ${slide(T.duskNear, 260, "36%", 80)} }
  ${S}dusk] .l4 { top:16%; height:12px; background:${T.birds} 0 center / 60px 12px no-repeat; animation:pbxCross 34s linear infinite; }
  .pb-thumb ${S}dusk] .l1 { width:30px; height:30px; bottom:-12px; }

  ${S}arctic] .l1 { background:${T.arcticStars} 0 0 / 260px 50px repeat-x; animation:pbxTwinkle 3s ease-in-out infinite alternate; }
  ${S}arctic] .l2 { ${slide(T.auroraA, 600, "100%", 70, "pbxBreathe 6s ease-in-out infinite alternate")} top:-6%; bottom:auto; height:100%; }
  ${S}arctic] .l3 { ${slide(T.auroraB, 520, "100%", 46, "pbxBreathe 4.4s ease-in-out infinite alternate-reverse")} top:-18%; bottom:auto; height:100%; animation-direction:reverse, alternate-reverse; mix-blend-mode:screen; }
  ${S}arctic] .l4 { ${slide(T.arcticFar, 420, "56%", 260)} bottom:8%; }
  ${S}arctic] .l5 { ${slide(T.arcticMtn, 300, "50%", 180)} }

  ${S}pixels] .l1 { ${slide(T.pxClouds, 240, "100%", 70)} image-rendering:pixelated; }
  ${S}pixels] .l2 { ${slide(T.pxHills, 200, "34%", 45)} bottom:6px; }
  ${S}pixels] .l3 { ${slide(T.pxGround, 16, "6px", 1.4)} }
  ${S}pixels] .l4 { ${slide(T.pxCoins, 180, "100%", 30, "pbxFloat 1.6s steps(2) infinite")} }
  .pb-thumb ${S}pixels] .l3 { height:3px; } .pb-thumb ${S}pixels] .l2 { bottom:3px; }

  ${S}synth] .l1 { left:45%; right:auto; top:auto; bottom:28%; width:46px; height:46px; background:${T.synthSun} center / contain no-repeat; filter:drop-shadow(0 0 10px rgba(255,61,129,.6)); }
  ${S}synth] .l2 { top:auto; bottom:0; height:30%; perspective:30px; overflow:hidden; background:linear-gradient(180deg, #2a0640, #14002b); border-top:1px solid #ff3ec8; box-shadow:0 -2px 12px rgba(255,62,200,.6); }
  ${S}synth] .l2::before { content:""; position:absolute; left:-50%; right:-50%; top:-100%; bottom:0; transform-origin:50% 100%; transform:rotateX(55deg); -webkit-mask-image:linear-gradient(180deg, transparent 10%, #000 55%); mask-image:linear-gradient(180deg, transparent 10%, #000 55%); background:linear-gradient(0deg, rgba(62,232,255,.85) 0, rgba(62,232,255,.85) 1.4px, rgba(62,232,255,0) 2.6px) 0 0 / 100% 10px; animation:pbxGrid 1s linear infinite; }
  ${S}synth] .l2::after { content:""; position:absolute; inset:0; background:${T.gridFan} center / 100% 100% no-repeat; }
  @keyframes pbxGrid { from { background-position:0 0; } to { background-position:0 10px; } }
  ${S}synth] .l3 { background:${T.farStars} 0 0 / 300px 50px repeat-x; opacity:.6; height:70%; }
  .pb-thumb ${S}synth] .l1 { width:24px; height:24px; }

  ${S}forest] .l1 { left:40%; right:auto; top:6px; width:13px; height:13px; border-radius:50%; background:#f4f1d0; box-shadow:0 0 14px 3px rgba(244,241,208,.35); }
  ${S}forest] .l2 { ${slide(T.forestFar, 240, "72%", 170)} opacity:.85; }
  ${S}forest] .l2::after { content:""; position:absolute; inset:auto 0 0 0; height:60%; background:linear-gradient(180deg, transparent, rgba(150,200,180,.18)); }
  ${S}forest] .l3 { ${slide(T.forestNear, 200, "56%", 90)} }
  ${S}forest] .l4 { ${slide(T.fireflies, 220, "100%", 60, "pbxTwinkle 1.8s ease-in-out infinite alternate")} filter:drop-shadow(0 0 3px #d8ff6a); }

  ${S}city] .l1 { left:38%; right:auto; top:5px; width:12px; height:12px; border-radius:50%; background:#fffbea; box-shadow:0 0 12px 3px rgba(255,251,234,.3); }
  ${S}city] .l2 { ${slide(T.cityFar, 300, "78%", 220)} }
  ${S}city] .l3 { ${slide(T.cityNear, 260, "62%", 120)} }
  ${S}city] .l4 { ${slide(T.cityBlink, 260, "62%", 120, "pbxTwinkle 1.3s steps(2) infinite alternate")} }

  ${S}snow] .l1 { ${slide(T.snowHills, 300, "42%", 200)} }
  ${S}snow] .l2 { --th:60px; top:-60px; height:calc(100% + 60px); background:${T.snowFar} 0 0 / 120px 60px repeat; animation:pbxFall 6s linear infinite; }
  ${S}snow] .l3 { --th:50px; top:-50px; height:calc(100% + 50px); background:${T.snowNear} 0 0 / 90px 50px repeat; animation:pbxFall 3.4s linear infinite; }

  ${S}meadow] .l1 { left:46%; right:auto; top:-16px; width:38px; height:38px; border-radius:50%; background:#ffe066; box-shadow:0 0 18px 6px rgba(255,224,102,.55); }
  ${S}meadow] .l2 { ${slide(T.cloudsSoft, 280, "70%", 90)} top:0; bottom:auto; }
  ${S}meadow] .l3 { ${slide(T.meadowHills, 300, "34%", 260)} }
  ${S}meadow] .l4 { ${slide(T.grass, 120, "12px", 200)} }
  .pb-thumb ${S}meadow] .l4 { height:7px; } .pb-thumb ${S}meadow] .l1 { width:20px; height:20px; top:-8px; }

  ${S}rain] .l1 { ${slide(T.rainClouds, 260, "48%", 90)} top:0; bottom:auto; }
  ${S}rain] .l2 { --th:50px; top:-50px; height:calc(100% + 50px); background:${T.rainFar} 0 0 / 60px 50px repeat; animation:pbxFall .5s linear infinite; }
  ${S}rain] .l3 { --th:50px; top:-50px; height:calc(100% + 50px); background:${T.rainNear} 0 0 / 80px 50px repeat; animation:pbxFall .34s linear infinite; }
  ${S}rain] .l4 { background:rgba(220,235,255,.9); opacity:0; animation:pbxFlash 11s linear infinite 3s; }
  @keyframes pbxFlash { 0%, 93% { opacity:0; } 94% { opacity:.32; } 95% { opacity:0; } 96.5% { opacity:.2; } 98% { opacity:0; } }

  .pbx[data-still] *, .pbx[data-still] { animation-play-state:paused !important; }

  /* Effects around a button */
  #pbfx-layer { position:fixed; inset:0; z-index:2147483000; pointer-events:none; overflow:hidden; contain:strict; }
  .pbfx-p { position:absolute; left:0; top:0; width:16px; height:16px; margin:-8px 0 0 -8px; display:block; will-change:transform, opacity; }
  .pbfx-p svg { display:block; width:100%; height:100%; overflow:visible; }
  .pbfx-p.glowy { filter:drop-shadow(0 0 4px currentColor); }
  .pbfx-p.soft { filter:blur(2px); }
  [data-pbm] .game-player-action, [data-pbm] > .pb-hov { transition:translate .2s cubic-bezier(.2,.8,.2,1), scale .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s ease, background-color .15s ease; }
  [data-pbm="lift"] .game-player-action:is(:hover, :focus-visible), [data-pbm="lift"] > .pb-hov:is(:hover, :focus-visible) { translate:0 -2px; }
  [data-pbm="grow"] .game-player-action:is(:hover, :focus-visible), [data-pbm="grow"] > .pb-hov:is(:hover, :focus-visible) { scale:1.07; }
  [data-pbm="glow"] .game-player-action:is(:hover, :focus-visible), [data-pbm="glow"] > .pb-hov:is(:hover, :focus-visible) { box-shadow:0 0 0 1px var(--pbh-c, #7cf3ff), 0 0 16px var(--pbh-c, #7cf3ff) !important; }
  [data-pbm="wiggle"] .game-player-action:is(:hover, :focus-visible), [data-pbm="wiggle"] > .pb-hov:is(:hover, :focus-visible) { animation:pbmWiggle .5s ease-in-out; }
  [data-pbm="jelly"] .game-player-action:is(:hover, :focus-visible), [data-pbm="jelly"] > .pb-hov:is(:hover, :focus-visible) { animation:pbmJelly .55s ease-out; }
  [data-pbm="bounce"] .game-player-action:is(:hover, :focus-visible), [data-pbm="bounce"] > .pb-hov:is(:hover, :focus-visible) { animation:pbmBounce .6s ease-out; }
  [data-pbm="spin"] .game-player-action::before, [data-pbm="spin"] > .pb-hov::before { transition:rotate .5s cubic-bezier(.2,.8,.2,1); }
  [data-pbm="spin"] .game-player-action:is(:hover, :focus-visible)::before, [data-pbm="spin"] > .pb-hov:is(:hover, :focus-visible)::before { rotate:360deg; }
  [data-pbm="spin"] > .pb-hov:is(:hover, :focus-visible) { animation:pbmSpinIn .5s ease-out; }
  [data-pbm="glitch"] .game-player-action:is(:hover, :focus-visible), [data-pbm="glitch"] > .pb-hov:is(:hover, :focus-visible) { animation:pbmGlitch .42s steps(1, end); }
  [data-pbm="press"] .game-player-action:is(:hover, :focus-visible), [data-pbm="press"] > .pb-hov:is(:hover, :focus-visible) { animation:pbmPress .32s cubic-bezier(.2,.8,.2,1); }
  @keyframes pbmGlitch { 0% { translate:2px 0; filter:drop-shadow(-2px 0 #ff2e63) drop-shadow(2px 0 #19f0e0); } 25% { translate:-2px 1px; } 50% { translate:1px -1px; filter:drop-shadow(2px 0 #ff2e63) drop-shadow(-2px 0 #19f0e0); } 75% { translate:-1px 0; } 100% { translate:0 0; filter:none; } }
  @keyframes pbmPress { 40% { scale:.93; } 100% { scale:1; } }
  @keyframes pbmWiggle { 20% { rotate:-6deg; } 40% { rotate:5deg; } 60% { rotate:-3deg; } 80% { rotate:2deg; } 100% { rotate:0deg; } }
  @keyframes pbmJelly { 30% { scale:1.14 .86; } 50% { scale:.92 1.08; } 70% { scale:1.04 .97; } 100% { scale:1 1; } }
  @keyframes pbmBounce { 30% { translate:0 -5px; } 55% { translate:0 0; } 75% { translate:0 -2px; } 100% { translate:0 0; } }
  @keyframes pbmSpinIn { from { rotate:-12deg; } to { rotate:0deg; } }

  @media (prefers-reduced-motion:reduce) {
    .pbx, .pbx * { animation:none !important; }
    .pbx > b { will-change:auto; }
    [data-pbm] .game-player-action:is(:hover, :focus-visible), [data-pbm] > .pb-hov:is(:hover, :focus-visible) { animation:none !important; translate:none !important; scale:none !important; rotate:none !important; }
    [data-pbm] .game-player-action::before, [data-pbm] > .pb-hov::before { rotate:none !important; }
  }`;

  // ---------- Hover effects ----------
  const SHAPES = {
    flower: ["Flower", "<g fill='currentColor'>" + [0, 72, 144, 216, 288].map(a => "<ellipse cx='12' cy='6.3' rx='3.7' ry='5.2' transform='rotate(" + a + " 12 12)'/>").join("") + "</g><circle cx='12' cy='12' r='3.3' style='fill:var(--c2,#ffd23f)'/>"],
    butterfly: ["Butterfly", "<path fill='currentColor' d='M12 12C9 5 3 2.5 3 8s4 5.2 9 4zM12 12c3-7 9-9.5 9-4s-4 5.2-9 4zM12 12c-3 2.5-7.5 4.5-6.5 7.5S10.5 18.5 12 12zM12 12c3 2.5 7.5 4.5 6.5 7.5S13.5 18.5 12 12z'/><rect x='11.3' y='7' width='1.4' height='11' rx='.7' style='fill:var(--c2,#3a2a1a)'/>"],
    heart: ["Heart", "<path fill='currentColor' d='M12 21s-7.6-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.3 1.8-2.1 3.3-3.3 5.4-3.3 3.6 0 5.7 3.9 4.2 7.3C19.6 16.4 12 21 12 21z'/>"],
    star: ["Star", "<path fill='currentColor' d='M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.2 1.3-6.6-4.9-4.5 6.6-.8z'/>"],
    sparkle: ["Sparkle", "<path fill='currentColor' d='M12 2C12.8 8 16 11.2 22 12 16 12.8 12.8 16 12 22 11.2 16 8 12.8 2 12 8 11.2 11.2 8 12 2z'/>"],
    bubble: ["Bubble", "<circle cx='12' cy='12' r='9' fill='currentColor' fill-opacity='.12' stroke='currentColor' stroke-width='1.6'/><circle cx='8.6' cy='8.6' r='2.1' fill='currentColor' fill-opacity='.85'/>"],
    leaf: ["Leaf", "<path fill='currentColor' d='M20 4C9 4 4 9 4 20c11 0 16-5 16-16z'/><path d='M5 19L15.5 8.5' stroke='rgba(0,0,0,.28)' stroke-width='1.3' fill='none'/>"],
    petal: ["Petal", "<path fill='currentColor' d='M12 3c4.5 4 5.5 9.5 0 18-5.5-8.5-4.5-14 0-18z'/>"],
    snow: ["Snowflake", "<g stroke='currentColor' stroke-width='1.9' stroke-linecap='round' fill='none'><path d='M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10'/><path d='M9.5 3.8L12 6.3l2.5-2.5M9.5 20.2L12 17.7l2.5 2.5'/></g>"],
    note: ["Music note", "<path fill='currentColor' d='M9 18.5a3 3 0 1 1-2-2.8V4.8l12-2.3v12.2a3 3 0 1 1-2-2.8V7l-8 1.5z'/>"],
    coin: ["Coin", "<circle cx='12' cy='12' r='9.5' fill='currentColor'/><circle cx='12' cy='12' r='6.3' fill='none' stroke='rgba(0,0,0,.25)' stroke-width='1.6'/><path d='M12 8.5v7' stroke='rgba(255,255,255,.7)' stroke-width='1.8' stroke-linecap='round'/>"],
    confetti: ["Confetti", "<rect x='8' y='3' width='8' height='18' rx='1.5' fill='currentColor'/>"],
    ember: ["Spark", "<circle cx='12' cy='12' r='5' fill='currentColor'/>"],
    bolt: ["Lightning", "<path fill='currentColor' d='M13.5 2L4 14h7l-1.5 8L19 10h-7z'/>"],
    pixel: ["Pixel", "<rect x='5' y='5' width='14' height='14' fill='currentColor'/>"],
    streak: ["Light streak", "<path fill='currentColor' d='M12 1.5 L13.3 12 L12 22.5 L10.7 12 Z'/>"],
    shard: ["Shard", "<path fill='currentColor' d='M12 2 L16.5 20.5 L8.5 14.5 Z'/>"],
    ring: ["Ring", "<circle cx='12' cy='12' r='9' fill='none' stroke='currentColor' stroke-width='1.6'/>"],
    plus: ["Plus", "<path d='M12 4v16M4 12h16' stroke='currentColor' stroke-width='2.6' stroke-linecap='round'/>"],
    hex: ["Hexagon", "<path d='M12 3 L19.8 7.5 V16.5 L12 21 L4.2 16.5 V7.5 Z' fill='none' stroke='currentColor' stroke-width='2' stroke-linejoin='round'/>"],
    chevron: ["Chevron", "<path d='M5.5 15.5 L12 9 L18.5 15.5' fill='none' stroke='currentColor' stroke-width='2.8' stroke-linecap='round' stroke-linejoin='round'/>"],
    glitch: ["Glitch bar", "<rect x='2' y='9.5' width='20' height='5' fill='currentColor'/>"],
    smoke: ["Smoke", "<circle cx='12' cy='12' r='9' fill='currentColor' opacity='.35'/><circle cx='10' cy='10' r='5' fill='currentColor' opacity='.3'/>"],
    smile: ["Smiley", "<circle cx='12' cy='12' r='10' fill='currentColor'/><circle cx='8.6' cy='10' r='1.4' fill='#1b1b1b'/><circle cx='15.4' cy='10' r='1.4' fill='#1b1b1b'/><path d='M7.8 14c2.3 2.8 6.1 2.8 8.4 0' stroke='#1b1b1b' stroke-width='1.6' fill='none' stroke-linecap='round'/>"]
  };
  const MOTIONS = [["pop", "Pop out"], ["ring", "Ring around"], ["rise", "Float up"], ["fall", "Fall down"], ["orbit", "Circle around"], ["burst", "Big burst"], ["wave", "Wave out"]];
  const MOVES = [["none", "Stay still"], ["lift", "Lift up"], ["grow", "Grow"], ["wiggle", "Wiggle"], ["jelly", "Jelly"], ["bounce", "Bounce"], ["glow", "Glow"], ["spin", "Spin the icon"], ["press", "Press in"], ["glitch", "Glitch"]];
  const P = (shapes, colors, count, motion, move, extra) => Object.assign({ shapes, colors, count, size: 1, motion, move, c2: "#ffd23f" }, extra || {});
  // Effects drawn around the button's own shape (they follow its rounded corners).
  const AURAS = [["none", "None"], ["shine", "Light sweep"], ["trace", "Line around the edge"], ["electric", "Electric edge"], ["ring", "Shockwave"], ["scan", "Scan line"], ["glitch", "Glitch split"]];
  const HOVERS = [
    ["none", "None", P([], ["#ffffff"], 0, "pop", "none")],
    ["shine", "Shine", P([], ["#ffffff"], 0, "pop", "lift", { aura: "shine" })],
    ["neon", "Neon edge", P([], ["#19f0e0", "#7cf3ff"], 0, "pop", "glow", { aura: "trace" })],
    ["electric", "Electric", P(["bolt"], ["#7ee7ff", "#ffffff"], 3, "pop", "glow", { aura: "electric", size: 0.7 })],
    ["shockwave", "Shockwave", P([], ["#7cf3ff", "#ffffff"], 0, "pop", "press", { aura: "ring" })],
    ["laser", "Laser", P([], ["#ff3b3b", "#ff9a9a"], 0, "pop", "none", { aura: "trace" })],
    ["scanner", "Scanner", P([], ["#4dff9a", "#b8ffd6"], 0, "pop", "none", { aura: "scan" })],
    ["glitch", "Glitch", P([], ["#ff2e63", "#19f0e0"], 0, "pop", "glitch", { aura: "glitch" })],
    ["gold", "Gold shine", P(["sparkle"], ["#ffd76a", "#fff3c4"], 3, "ring", "lift", { aura: "shine", size: 0.6 })],
    ["embers", "Embers", P(["ember"], ["#ff9a3c", "#ffd23f", "#ff5a1f"], 9, "rise", "glow", { size: 0.55 })],
    ["zap", "Zap", P(["bolt"], ["#ffe14d", "#7ee7ff"], 4, "pop", "bounce")],
    ["orbit", "Orbiting stars", P(["star", "sparkle"], ["#ffe066", "#ffffff", "#7ee7ff"], 6, "orbit", "spin", { size: 0.8 })],
    ["sparkles", "Sparkles", P(["sparkle"], ["#fff6b0", "#ffffff", "#7ee7ff"], 8, "ring", "glow")],
    ["stars", "Stars", P(["star"], ["#ffd23f", "#ffffff", "#ffb703"], 6, "pop", "lift")],
    ["snow", "Snowflakes", P(["snow"], ["#ffffff", "#cfe8ff"], 6, "fall", "none")],
    ["coins", "Coins", P(["coin"], ["#ffd23f", "#ffc300"], 5, "rise", "bounce")],
    ["notes", "Music notes", P(["note"], ["#c9a6ff", "#7ee7ff", "#ff9ad0"], 4, "rise", "wiggle")],
    ["leaves", "Falling leaves", P(["leaf"], ["#f08a24", "#c2371b", "#ffc93c"], 5, "fall", "wiggle")],
    ["confetti", "Confetti", P(["confetti", "pixel"], ["#ff5c8a", "#3ee0c8", "#ffe14d", "#7a5cff", "#4ddc6a"], 14, "burst", "jelly")],
    ["lift", "Just lift", P([], ["#ffffff"], 0, "pop", "lift")],
    ["glow", "Just glow", P([], ["#7cf3ff"], 0, "pop", "glow")],
    ["wiggle", "Just wiggle", P([], ["#ffffff"], 0, "pop", "wiggle")],
    ["jelly", "Just jelly", P([], ["#ffffff"], 0, "pop", "jelly")]
  ];
  const HOVER_IDS = HOVERS.map(h => h[0]);
  const isColor = v => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  function cleanHover(raw) {
    const d = raw && typeof raw === "object" ? raw : {};
    const num = (v, def, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; };
    return {
      on: d.on === true,
      shapes: (Array.isArray(d.shapes) ? d.shapes : []).filter(s => Object.hasOwn(SHAPES, s)).slice(0, 6),
      colors: (Array.isArray(d.colors) ? d.colors : []).filter(isColor).slice(0, 5),
      count: Math.round(num(d.count, 6, 0, 16)), size: num(d.size, 1, 0.4, 2.2),
      motion: MOTIONS.some(m => m[0] === d.motion) ? d.motion : "pop",
      move: MOVES.some(m => m[0] === d.move) ? d.move : "none",
      aura: AURAS.some(m => m[0] === d.aura) ? d.aura : "none",
      c2: isColor(d.c2) ? d.c2 : "#ffd23f"
    };
  }
  function hoverDef(key) { const h = HOVERS.find(x => x[0] === key); return h ? cleanHover(h[2]) : cleanHover(HOVERS[0][2]); }
  const reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ensureCss() {
    if (document.getElementById("pbfx-css")) return;
    const st = document.createElement("style"); st.id = "pbfx-css"; st.textContent = CSS; document.head.appendChild(st);
  }
  function fxLayer(el) {
    let l = document.getElementById("pbfx-layer");
    if (!l) {
      l = document.createElement("div"); l.id = "pbfx-layer"; l.setAttribute("aria-hidden", "true");
      // Inline and important: some page-wide rules would otherwise pin it under the game.
      ["position:fixed", "inset:0", "z-index:2147483647", "pointer-events:none", "overflow:hidden", "contain:strict", "transform:none", "margin:0"].forEach(d => { const [k, v] = d.split(":"); l.style.setProperty(k, v, "important"); });
    }
    // Stay on top of whatever is in the browser's top layer (fullscreen shells, open dialogs).
    // While a game is open the page hides everything outside the player, so live inside it then.
    const host = document.fullscreenElement || (el && el.closest("#game-player-modal")) || document.body;
    if (l.parentNode !== host) host.appendChild(l);
    return l;
  }
  // Plays the effect around element el. def comes from hoverDef() or a made theme.
  // Kept so older saved themes still draw, but not offered in the pickers any more.
  const HIDDEN_SHAPES = { flower: 1, butterfly: 1, heart: 1, petal: 1, smile: 1, bubble: 1 };
  const GLOWY = { ember: 1, sparkle: 1, streak: 1, ring: 1, bolt: 1, plus: 1 }, AIMED = { streak: 1, shard: 1, chevron: 1 };
  const rgba = (hex, a) => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return hex; const n = parseInt(m[1], 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; };
  // Draws an aura effect over a button: a box the size and shape of the button, animated.
  function aura(el, def, layer, r) {
    const rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 8, R = Math.min(rad, r.height / 2);
    const c1 = def.colors[0] || "#7cf3ff", c2 = def.colors[1] || "#ffffff";
    const box = document.createElement("div");
    box.className = "pbfx-aura";
    box.style.cssText = "position:absolute;left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px;border-radius:" + R + "px;pointer-events:none;";
    layer.appendChild(box);
    const done = (anim, extra) => { anim.onfinish = anim.oncancel = () => box.remove(); };
    const svgRect = (stroke, width, dash, blur) => {
      const ns = "http://www.w3.org/2000/svg", sv = document.createElementNS(ns, "svg"), rc = document.createElementNS(ns, "rect");
      sv.setAttribute("width", r.width + 8); sv.setAttribute("height", r.height + 8);
      sv.style.cssText = "position:absolute;left:-4px;top:-4px;overflow:visible;" + (blur ? "filter:drop-shadow(0 0 " + blur + "px " + stroke + ");" : "");
      rc.setAttribute("x", 4.5); rc.setAttribute("y", 4.5); rc.setAttribute("width", Math.max(1, r.width - 1)); rc.setAttribute("height", Math.max(1, r.height - 1));
      rc.setAttribute("rx", Math.max(0, R - 0.5)); rc.setAttribute("fill", "none"); rc.setAttribute("stroke", stroke); rc.setAttribute("stroke-width", width);
      rc.setAttribute("stroke-linecap", "round"); rc.setAttribute("pathLength", "100"); rc.setAttribute("stroke-dasharray", dash);
      sv.appendChild(rc); box.appendChild(sv); return rc;
    };
    const kind = def.aura;
    if (kind === "shine") {
      box.style.overflow = "hidden";
      const bar = document.createElement("div");
      bar.style.cssText = "position:absolute;top:-30%;bottom:-30%;left:0;width:" + Math.max(28, r.height * 1.1) + "px;background:linear-gradient(100deg,transparent 0%," + rgba(c1, 0) + " 15%," + rgba(c1, 0.5) + " 40%,rgba(255,255,255,.75) 50%," + rgba(c1, 0.5) + " 60%," + rgba(c1, 0) + " 85%,transparent 100%);mix-blend-mode:screen;";
      box.appendChild(bar);
      done(bar.animate([{ transform: "translateX(-60px) skewX(-18deg)" }, { transform: "translateX(" + (r.width + 30) + "px) skewX(-18deg)" }], { duration: 620, easing: "cubic-bezier(.4,0,.2,1)" }));
    } else if (kind === "trace" || kind === "electric") {
      const zap = kind === "electric";
      const a = svgRect(c1, zap ? 1.6 : 2, zap ? "2 1.5 5 2 1 3 6 1.5 2 78" : "26 74", zap ? 3 : 4);
      const b = svgRect(c2, zap ? 0.9 : 1, zap ? "3 2 1 4 5 1 2 82" : "10 90", 0);
      const frames = o => zap
        ? [{ strokeDashoffset: o, opacity: 1 }, { strokeDashoffset: o - 18, opacity: 0.35, offset: 0.2 }, { strokeDashoffset: o - 36, opacity: 1, offset: 0.4 }, { strokeDashoffset: o - 54, opacity: 0.5, offset: 0.6 }, { strokeDashoffset: o - 72, opacity: 1, offset: 0.8 }, { strokeDashoffset: o - 100, opacity: 0 }]
        : [{ strokeDashoffset: o, opacity: 0 }, { strokeDashoffset: o - 15, opacity: 1, offset: 0.15 }, { strokeDashoffset: o - 85, opacity: 1, offset: 0.8 }, { strokeDashoffset: o - 100, opacity: 0 }];
      const opts = { duration: zap ? 560 : 820, easing: zap ? "linear" : "cubic-bezier(.45,0,.25,1)", fill: "both" };
      a.animate(frames(0), opts); done(b.animate(frames(13), opts));
      if (!zap) { const a2 = svgRect(c1, 2, "26 74", 4); a2.animate(frames(-50), opts); }
    } else if (kind === "ring") {
      [0, 140].forEach((delay, i) => {
        const ring = document.createElement("div");
        ring.style.cssText = "position:absolute;inset:0;border-radius:inherit;border:" + (i ? 1 : 2) + "px solid " + (i ? c2 : c1) + ";box-shadow:0 0 10px " + rgba(c1, 0.6) + ", inset 0 0 6px " + rgba(c1, 0.35) + ";";
        box.appendChild(ring);
        const sx = (r.width + 26) / r.width, sy = (r.height + 26) / r.height;
        const an = ring.animate([{ transform: "scale(1)", opacity: 0.95 }, { transform: "scale(" + sx.toFixed(3) + "," + sy.toFixed(3) + ")", opacity: 0 }], { duration: 640, delay, easing: "cubic-bezier(.15,.7,.3,1)", fill: "both" });
        if (i) done(an);
      });
    } else if (kind === "scan") {
      box.style.overflow = "hidden";
      box.style.boxShadow = "inset 0 0 0 1px " + rgba(c1, 0.55);
      const line = document.createElement("div");
      line.style.cssText = "position:absolute;left:0;right:0;top:0;height:2px;background:" + c2 + ";box-shadow:0 0 6px 1px " + c1 + ",0 0 14px 3px " + rgba(c1, 0.5) + ";";
      const tint = document.createElement("div");
      tint.style.cssText = "position:absolute;inset:0;background:linear-gradient(to bottom," + rgba(c1, 0) + "," + rgba(c1, 0.16) + ");";
      box.append(tint, line);
      tint.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 700, fill: "both" });
      box.animate([{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 700, fill: "both" });
      done(line.animate([{ transform: "translateY(-2px)" }, { transform: "translateY(" + r.height + "px)", offset: 0.5 }, { transform: "translateY(-2px)" }], { duration: 700, easing: "cubic-bezier(.45,0,.55,1)", fill: "both" }));
    } else if (kind === "glitch") {
      [[c1, -1], [c2, 1]].forEach(([c, dir], i) => {
        const sl = document.createElement("div");
        sl.style.cssText = "position:absolute;inset:0;border-radius:inherit;border:1.5px solid " + c + ";background:" + rgba(c, 0.12) + ";mix-blend-mode:screen;";
        box.appendChild(sl);
        const k = [], steps = 7;
        for (let j = 0; j <= steps; j++) {
          const y1 = Math.random() * 70, y2 = Math.min(100, y1 + 12 + Math.random() * 30);
          k.push({ transform: "translate(" + (j === steps ? 0 : dir * (2 + Math.random() * 4)).toFixed(1) + "px," + (j === steps ? 0 : (Math.random() - 0.5) * 2).toFixed(1) + "px)", clipPath: j === steps ? "inset(0 0 0 0)" : "inset(" + y1.toFixed(0) + "% 0 " + (100 - y2).toFixed(0) + "% 0)", opacity: j === steps ? 0 : 1, easing: "steps(1, end)" });
        }
        const an = sl.animate(k, { duration: 420, fill: "both" });
        if (i) done(an);
      });
    }
  }
  function play(el, def) {
    if (!el || !def || reduced()) return;
    const hasAura = def.aura && def.aura !== "none";
    if (!hasAura && (!def.count || !def.shapes.length)) return;
    const t = performance.now(); if (el._pbfxT && t - el._pbfxT < 420) return; el._pbfxT = t;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const layer = fxLayer(el);
    if (hasAura) aura(el, def, layer, r);
    if (!def.count || !def.shapes.length) return;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2, rx = r.width / 2, ry = r.height / 2;
    const cols = def.colors.length ? def.colors : ["#ffffff"], n = def.count;
    // A bar at the top of the screen would cut off anything thrown upward: send it down instead.
    const nearTop = r.top < 40;
    for (let i = 0; i < n; i++) {
      const shape = def.shapes[i % def.shapes.length], s = document.createElement("span");
      s.className = "pbfx-p" + (GLOWY[shape] ? " glowy" : "") + (shape === "smoke" ? " soft" : "");
      s.style.color = cols[i % cols.length]; s.style.setProperty("--c2", def.c2 || "#ffd23f");
      const size = (14 + Math.random() * 8) * def.size; s.style.width = s.style.height = size.toFixed(1) + "px"; s.style.margin = (-size / 2).toFixed(1) + "px 0 0 " + (-size / 2).toFixed(1) + "px";
      s.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'>" + SHAPES[shape][1] + "</svg>";
      layer.appendChild(s);
      let a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
      if (nearTop && Math.sin(a) < -0.1) a = -a;
      const spin = (Math.random() - 0.5) * 220;
      const edge = ang => [cx + Math.cos(ang) * (rx + 2), cy + Math.sin(ang) * (ry + 2)];
      let frames, dur = 760 + Math.random() * 260, delay = 0, easing = "cubic-bezier(.2,.8,.2,1)";
      // Streaks, shards and chevrons point away from the button instead of tumbling.
      const aim = AIMED[shape], base = aim ? a * 180 / Math.PI + 90 : 0, sp = aim ? 0 : 1;
      const tf = (x, y, sc, rot) => "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + sc + ") rotate(" + (base + rot * sp).toFixed(0) + "deg)";
      if (def.motion === "pop" || def.motion === "burst") {
        const [x0, y0] = edge(a), far = (def.motion === "burst" ? 38 : 20) + Math.random() * 16;
        const x1 = x0 + Math.cos(a) * far, y1 = y0 + Math.sin(a) * far + (def.motion === "burst" ? 14 : 0);
        frames = [{ transform: tf(x0, y0, 0, 0), opacity: 1 }, { transform: tf((x0 + x1) / 2, (y0 + y1) / 2, 1, spin * 0.5), opacity: 1, offset: 0.4 }, { transform: tf(x1, y1, 0.6, spin), opacity: 0 }];
      } else if (def.motion === "wave") {
        // rings that grow out from the middle of the button, one after another
        const big = Math.min(3.2, Math.max(r.width, r.height) * 1.3 / size);
        delay = i * 140; dur = 700; easing = "cubic-bezier(.15,.7,.3,1)";
        frames = [{ transform: tf(cx, cy, 0.3, 0), opacity: 0.9 }, { transform: tf(cx, cy, big, 0), opacity: 0 }];
      } else if (def.motion === "ring") {
        const [x0, y0] = edge(a), x1 = x0 + Math.cos(a) * 8, y1 = y0 + Math.sin(a) * 8;
        delay = i * 35; dur = 620;
        frames = [{ transform: tf(x0, y0, 0, 0), opacity: 1 }, { transform: tf(x1, y1, 1, 45), opacity: 1, offset: 0.45 }, { transform: tf(x1, y1, 0, 90), opacity: 0 }];
      } else if (def.motion === "rise") {
        const x0 = r.left + Math.random() * r.width, y0 = r.bottom + 6, sway = (Math.random() - 0.5) * 26, up = Math.min(r.height + 14 + Math.random() * 18, y0 - 6);
        delay = i * 60; dur = 1000 + Math.random() * 400; easing = "ease-out";
        frames = [{ transform: tf(x0, y0, 0.3, 0), opacity: 0 }, { transform: tf(x0 + sway * 0.3, y0 - up * 0.3, 1, spin * 0.2), opacity: 1, offset: 0.25 }, { transform: tf(x0 + sway, y0 - up, 0.8, spin * 0.4), opacity: 0 }];
      } else if (def.motion === "fall") {
        const x0 = r.left + Math.random() * r.width, y0 = r.top - 6, sway = (Math.random() - 0.5) * 30, down = r.height + 22 + Math.random() * 18;
        delay = i * 70; dur = 1100 + Math.random() * 400; easing = "ease-in";
        frames = [{ transform: tf(x0, y0, 0.8, 0), opacity: 0 }, { transform: tf(x0 + sway * 0.4, y0 + down * 0.3, 1, spin * 0.5), opacity: 1, offset: 0.25 }, { transform: tf(x0 + sway, y0 + down, 0.9, spin * 1.5), opacity: 0 }];
      } else {
        const steps = 10; frames = []; dur = 1200; easing = "linear";
        for (let k = 0; k <= steps; k++) { const ang = a + (k / steps) * Math.PI * 1.6, o = k === 0 ? 0 : k === steps ? 0 : 1, sc = k === 0 || k === steps ? 0.2 : 1; frames.push({ transform: tf(cx + Math.cos(ang) * (rx + 8), cy + Math.sin(ang) * (ry + 8), sc, k * 30), opacity: o }); }
      }
      // Ease each step, not the whole run, so the fade-out keeps its place at the end.
      if (easing !== "linear") frames.slice(0, -1).forEach(f => { f.easing = easing; });
      const anim = s.animate(frames, { duration: dur, delay, easing: "linear", fill: "both" });
      anim.onfinish = anim.oncancel = () => s.remove();
    }
  }
  // Plays the right effect when a button in root is pointed at or reached with Tab.
  function bind(root, getDef, selector) {
    const sel = selector || ".game-player-action, .pb-hov";
    root.addEventListener("pointerover", e => {
      const b = e.target.closest && e.target.closest(sel);
      if (!b || !root.contains(b) || (e.relatedTarget && b.contains(e.relatedTarget)) || b.disabled) return;
      if (e.pointerType === "touch") return;
      play(b, getDef(b));
    });
    root.addEventListener("focusin", e => {
      const b = e.target.closest && e.target.closest(sel);
      if (b && b.matches(":focus-visible")) play(b, getDef(b));
    });
  }

  // ---------- Scenes in an element ----------
  function sceneEl(scene) {
    const n = SCENE_LAYERS[scene]; if (!n) return null;
    const d = document.createElement("div"); d.className = "pbx"; d.dataset.scene = scene; d.setAttribute("aria-hidden", "true");
    for (let i = 1; i <= n; i++) { const b = document.createElement("b"); b.className = "l" + i; d.appendChild(b); }
    return d;
  }
  function setScene(container, scene, still) {
    if (!container) return;
    const old = container.querySelector(":scope > .pbx");
    if (old && old.dataset.scene === scene) { old.toggleAttribute("data-still", !!still); return; }
    if (old) old.remove();
    const el = sceneEl(scene); if (!el) return;
    if (still) el.setAttribute("data-still", "");
    container.prepend(el);
  }

  // ---------- Made bars (from the Theme Maker) ----------
  const PATTERNS = [["none", "None"], ["dots", "Dots"], ["stripes", "Stripes"], ["grid", "Grid"], ["checks", "Checks"], ["zigzag", "Zigzag"], ["waves", "Waves"]];
  const BTN_STYLES = [["filled", "Filled"], ["outline", "Outline"], ["glass", "Glass"], ["text", "Words only"]];
  const SHADOWS = [["none", "None"], ["soft", "Soft"], ["hard", "Cartoon"], ["glow", "Glow"]];
  function cleanBar(raw) {
    const d = raw && typeof raw === "object" ? raw : {};
    const num = (v, def, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; };
    const pick = (v, list, def) => list.some(x => x[0] === v) ? v : def;
    return {
      on: d.on === true, bg: d.bg === "fade" ? "fade" : "solid", c1: isColor(d.c1) ? d.c1 : "#101724", c2: isColor(d.c2) ? d.c2 : "#2a1550", angle: num(d.angle, 90, 0, 360),
      pattern: pick(d.pattern, PATTERNS, "none"), patternColor: isColor(d.patternColor) ? d.patternColor : "#ffffff", patternAlpha: num(d.patternAlpha, 0.16, 0.03, 0.6),
      scene: pick(d.scene, SCENES, "none"), sceneStill: d.sceneStill === true,
      btn: pick(d.btn, BTN_STYLES, "filled"), btnColor: isColor(d.btnColor) ? d.btnColor : "#1b2434", ink: isColor(d.ink) ? d.ink : "#eef2f8",
      title: isColor(d.title) ? d.title : "#ffffff", line: isColor(d.line) ? d.line : "#2a3548", radius: num(d.radius, 8, 0, 18),
      shadow: pick(d.shadow, SHADOWS, "none"), shadowColor: isColor(d.shadowColor) ? d.shadowColor : "#000000",
      font: typeof d.font === "string" && d.font.length < 80 && !/[;{}<>]/.test(d.font) ? d.font : ""
    };
  }
  function barVars(raw) {
    const b = cleanBar(raw), mixc = (c, p, w) => "color-mix(in srgb, " + c + " " + p + "%, " + (w || "transparent") + ")";
    const pc = mixc(b.patternColor, Math.round(b.patternAlpha * 100));
    const pat = {
      dots: "radial-gradient(" + pc + " 1.3px, transparent 1.7px) 0 0 / 10px 10px",
      stripes: "repeating-linear-gradient(45deg, " + pc + " 0 5px, transparent 5px 14px)",
      grid: "linear-gradient(" + pc + " 1px, transparent 1px) 0 0 / 14px 14px, linear-gradient(90deg, " + pc + " 1px, transparent 1px) 0 0 / 14px 14px",
      checks: "conic-gradient(" + pc + " 25%, transparent 0 50%, " + pc + " 0 75%, transparent 0) 0 0 / 18px 18px",
      zigzag: "linear-gradient(135deg, " + pc + " 25%, transparent 25%) -8px 0 / 16px 16px, linear-gradient(225deg, " + pc + " 25%, transparent 25%) -8px 0 / 16px 16px",
      waves: "radial-gradient(circle at 50% 100%, transparent 6px, " + pc + " 6.5px 8px, transparent 8.5px) 0 0 / 16px 9px"
    }[b.pattern];
    const base = b.bg === "fade" ? "linear-gradient(" + b.angle + "deg, " + b.c1 + ", " + b.c2 + ")" : b.c1;
    const btn = { filled: [b.btnColor, mixc(b.btnColor, 65, b.ink), mixc(b.btnColor, 80, b.ink)], outline: ["transparent", mixc(b.ink, 55), mixc(b.ink, 14)], glass: ["rgba(255,255,255,.1)", "rgba(255,255,255,.24)", "rgba(255,255,255,.2)"], text: ["transparent", "transparent", mixc(b.ink, 13)] }[b.btn];
    return {
      "--pb-bg": (pat ? pat + ", " : "") + base, "--pb-line": b.line, "--pb-btn": btn[0], "--pb-btn-line": btn[1], "--pb-hover": btn[2],
      "--pb-ink": b.ink, "--pb-title": b.title, "--pb-radius": b.radius >= 18 ? "999px" : b.radius + "px",
      "--pb-shadow": { none: "none", soft: "0 2px 8px rgba(0,0,0,.35)", hard: "3px 3px 0 " + b.shadowColor, glow: "0 0 12px " + mixc(b.ink, 55) }[b.shadow],
      "--pb-font": b.font || "inherit"
    };
  }
  const VAR_NAMES = ["--pb-bg", "--pb-line", "--pb-btn", "--pb-btn-line", "--pb-hover", "--pb-ink", "--pb-title", "--pb-radius", "--pb-shadow", "--pb-font", "--pbh-c"];
  function applyBarVars(el, bar) { const v = barVars(bar); Object.keys(v).forEach(k => el.style.setProperty(k, v[k])); }
  function clearBarVars(el) { VAR_NAMES.forEach(k => el.style.removeProperty(k)); }
  // Contrast between two #rrggbb colors (WCAG).
  function contrast(a, b) {
    const L = h => { const n = parseInt(h.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  ensureCss();
  window.InaboxBarFx = { SCENES, STYLE_SCENES, SHAPES, HIDDEN_SHAPES, MOTIONS, MOVES, AURAS, HOVERS, HOVER_IDS, PATTERNS, BTN_STYLES, SHADOWS, cleanHover, cleanBar, hoverDef, play, bind, sceneEl, setScene, barVars, applyBarVars, clearBarVars, contrast, ensureCss };
})();
