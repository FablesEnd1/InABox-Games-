#!/usr/bin/env node
/* Draws the smooth background-theme textures in public/theme-tex.
   Every piece repeats exactly across its width, so the tiles join with no seam.
   Run from the repo root:  node tools/theme-tex.js [name ...]   (add --join to fix fog and cloud seams)
   Needs Playwright (Chromium) and Python with Pillow for the WebP step. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");

const OUT = path.join(__dirname, "..", "public", "theme-tex");

// ---------- helpers ----------
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f1 = n => Math.round(n * 10) / 10;
// A smooth wave that repeats every w pixels: -1 … 1
function waveFn(w, seed, ks) {
  const r = rng(seed), parts = ks.map(k => [k, r() * Math.PI * 2, (0.5 + r() * 0.5) / Math.sqrt(k)]);
  const tot = parts.reduce((a, p) => a + p[2], 0);
  return x => parts.reduce((a, p) => a + p[2] * Math.sin(p[0] * Math.PI * 2 * x / w + p[1]), 0) / tot;
}
function curve(pts) {
  let d = "M" + f1(pts[0][0]) + " " + f1(pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += " C" + f1(p1[0] + (p2[0] - p0[0]) / 6) + " " + f1(p1[1] + (p2[1] - p0[1]) / 6) + " " + f1(p2[0] - (p3[0] - p1[0]) / 6) + " " + f1(p2[1] - (p3[1] - p1[1]) / 6) + " " + f1(p2[0]) + " " + f1(p2[1]);
  }
  return d;
}
// Smooth ridge from x=-w to 2w (so blur and shading at the edges match the other side)
function ridgePath(w, h, o) {
  const fn = waveFn(w, o.seed, o.ks), n = o.steps || 160, pts = [];
  for (let i = -n; i <= 2 * n; i++) {
    const x = w * i / n; let v = (fn(x) + 1) / 2; v = Math.pow(v, o.peak || 1);
    pts.push([x, (o.yOff || 0) + h - h * (o.lo + v * (o.hi - o.lo))]);
  }
  return curve(pts) + " L" + 2 * w + " " + ((o.yOff || 0) + h + 20) + " L" + -w + " " + ((o.yOff || 0) + h + 20) + " Z";
}
function stopList(list) { return list.map(([o, c, a]) => "<stop offset='" + o + "' stop-color='" + c + "'" + (a == null ? "" : " stop-opacity='" + a + "'") + "/>").join(""); }
function vgrad(id, y1, y2, stops) { return "<linearGradient id='" + id + "' x1='0' y1='" + y1 + "' x2='0' y2='" + y2 + "' gradientUnits='userSpaceOnUse'>" + stopList(stops) + "</linearGradient>"; }

// A pine of soft, drooping tiers. Returns path data.
function pine(x, base, th, tiers, r) {
  const tw = th * 0.4; let d = "";
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1 || 1);
    const top = base - th + th * 0.78 * Math.pow(k, 1.1) * 0.82, bot = base - th * (0.7 - k * 0.62) - (t === tiers - 1 ? -th * 0.02 : 0);
    const half = tw * (0.28 + k * 0.72) * (0.9 + r() * 0.2);
    const sag = (bot - top) * 0.12, dx = half * 0.08 * (r() - 0.5);
    d += "M" + f1(x) + " " + f1(top) + " C" + f1(x + half * 0.25) + " " + f1(top + (bot - top) * 0.45) + " " + f1(x + half * 0.7) + " " + f1(bot - sag) + " " + f1(x + half + dx) + " " + f1(bot) +
      " Q" + f1(x + half * 0.45) + " " + f1(bot - sag * 1.6) + " " + f1(x) + " " + f1(bot - sag * 0.6) +
      " Q" + f1(x - half * 0.45) + " " + f1(bot - sag * 1.6) + " " + f1(x - half - dx) + " " + f1(bot) +
      " C" + f1(x - half * 0.7) + " " + f1(bot - sag) + " " + f1(x - half * 0.25) + " " + f1(top + (bot - top) * 0.45) + " " + f1(x) + " " + f1(top) + "Z";
  }
  return d + "M" + f1(x - th * 0.03) + " " + f1(base - th * 0.1) + "h" + f1(th * 0.06) + "V" + f1(base + 2) + "h" + f1(-th * 0.06) + "Z";
}
// Snow resting on the top of each tier
function pineSnow(x, base, th, tiers, r) {
  const tw = th * 0.4; let d = "";
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1 || 1);
    const top = base - th + th * 0.78 * Math.pow(k, 1.1) * 0.82, bot = base - th * (0.7 - k * 0.62);
    const half = tw * (0.28 + k * 0.72), sy = top + (bot - top) * 0.3, sx = half * 0.3;
    d += "M" + f1(x) + " " + f1(top - 0.5) + " C" + f1(x + sx * 0.5) + " " + f1(top + (sy - top) * 0.5) + " " + f1(x + sx * 0.9) + " " + f1(sy - 2) + " " + f1(x + sx) + " " + f1(sy) +
      " Q" + f1(x + sx * 0.5) + " " + f1(sy - (sy - top) * 0.25 + r() * 3) + " " + f1(x) + " " + f1(sy + 1) +
      " Q" + f1(x - sx * 0.5) + " " + f1(sy - (sy - top) * 0.25 + r() * 3) + " " + f1(x - sx) + " " + f1(sy) +
      " C" + f1(x - sx * 0.9) + " " + f1(sy - 2) + " " + f1(x - sx * 0.5) + " " + f1(top + (sy - top) * 0.5) + " " + f1(x) + " " + f1(top - 0.5) + "Z";
  }
  return d;
}
function pineRow(w, h, o) {
  const r = rng(o.seed); let trees = "", snow = "", x = r() * 20;
  const list = [];
  while (x < w) { const th = h * (o.lo + r() * (o.hi - o.lo)); list.push([x, th]); x += th * o.gap * (0.65 + r() * 0.7); }
  // bigger trees drawn last so they sit in front
  list.sort((a, b) => a[1] - b[1]);
  for (const [x0, th] of list) for (const off of [0, -w, w]) {
    const X = x0 + off; if (X < -th || X > w + th) continue;
    const rr = rng(Math.round(x0 * 13 + th));
    trees += "<path d='" + pine(X, h - (o.ground || 0), th, o.tiers || 5, rr) + "'/>";
    if (o.snow) snow += "<path d='" + pineSnow(X, h - (o.ground || 0), th, o.tiers || 5, rng(Math.round(x0 * 13 + th))) + "'/>";
  }
  let s = "<defs><linearGradient id='tg' x1='0' y1='0' x2='1' y2='0'>" + stopList(o.side) + "</linearGradient>" +
    (o.snow ? "<linearGradient id='sg' x1='0' y1='0' x2='1' y2='0'>" + stopList(o.snow) + "</linearGradient>" : "") + "</defs>";
  if (o.ground) s += "<path d='" + ridgePath(w, o.ground * 2.2, { seed: o.seed + 5, ks: [2, 3, 5], lo: 0.25, hi: 0.75, yOff: h - o.ground * 2.2 }) + "' fill='" + o.groundFill + "'/>";
  s += "<g fill='url(#tg)'>" + trees + "</g>";
  if (o.snow) s += "<g fill='url(#sg)'>" + snow + "</g>";
  return s;
}

// ---------- the textures ----------
const TEX = {
  // Northern lights: soft curtains of light that fade up into violet, with gentle rays
  auroraTex: () => {
    const w = 1200, h = 500;
    const ray = waveFn(w, 77, [3, 5, 8, 12, 17, 23]); let stops = "";
    for (let i = 0; i <= 600; i++) stops += "<stop offset='" + (i / 600).toFixed(4) + "' stop-color='#fff' stop-opacity='" + (0.35 + 0.65 * Math.pow(0.5 + 0.5 * ray(w * i / 600), 1.2)).toFixed(3) + "'/>";
    const bands = [
      { seed: 3, y: 0.62, amp: 0.1, tall: 0.5, low: "#5dffc0", mid: "#2ee6b0", top: "#8f5cff", a: 1 },
      { seed: 9, y: 0.44, amp: 0.12, tall: 0.34, low: "#36e0ff", mid: "#3dd6c0", top: "#c07cff", a: 0.55 }
    ];
    let body = "";
    bands.forEach((b, i) => {
      const fn = waveFn(w, b.seed, [1, 2, 3]), tf = waveFn(w, b.seed + 1, [2, 3, 5, 7]), lo = [], hi = [];
      for (let k = -120; k <= 240; k++) { const x = w * k / 120, y = h * b.y + fn(x) * h * b.amp; lo.push([x, y + 34]); hi.push([x, y - h * b.tall * (0.65 + 0.35 * tf(x))]); }
      const d = curve(lo) + " L" + f1(hi[hi.length - 1][0]) + " " + f1(hi[hi.length - 1][1]) + " " + curve(hi.slice().reverse()).slice(1) + "Z";
      const y1 = h * (b.y - b.tall - b.amp), y2 = h * (b.y + b.amp) + 34;
      body += vgrad("b" + i, f1(y1), f1(y2), [[0, b.top, 0], [0.35, b.top, 0.45], [0.66, b.mid, 0.8], [0.82, b.low, 1], [1, b.low, 0]]);
      body += "<path d='" + d + "' fill='url(#b" + i + ")' opacity='" + b.a + "'/>";
    });
    return [w, h, "<defs><linearGradient id='r' x1='0' y1='0' x2='" + w + "' y2='0' gradientUnits='userSpaceOnUse' spreadMethod='repeat'>" + stops + "</linearGradient>" +
      "<mask id='m' maskUnits='userSpaceOnUse' x='-1200' y='0' width='3600' height='500'><rect x='-1200' width='3600' height='500' fill='url(#r)'/></mask>" +
      "<filter id='f' x='-10%' y='-20%' width='120%' height='140%'><feGaussianBlur stdDeviation='10 5'/></filter>" +
      "<filter id='g' x='-10%' y='-30%' width='120%' height='160%'><feGaussianBlur stdDeviation='26 16'/></filter></defs>" +
      // a wide glow underneath, then the curtains
      "<g filter='url(#g)' opacity='.55'>" + body.replace(/id='b(\d)'/g, "id='gb$1'").replace(/url\(#b(\d)\)/g, "url(#gb$1)") + "</g>" +
      "<g filter='url(#f)'><g mask='url(#m)'>" + body + "</g></g>"];
  },

  // Winter peaks: smooth snowy mountains with a soft shadow side
  winMtnBack: () => mountains(1600, 320, { seed: 41, ks: [2, 3, 4, 6, 9, 13], lo: 0.3, hi: 0.96, peak: 1.7,
    stops: [[0, "#f4f8ff"], [0.3, "#c9d7ee"], [0.62, "#6e85ab"], [1, "#2a3c62"]], shade: "#1c2b4c", shadeA: 0.55 }),
  winMtnFront: () => mountains(1600, 220, { seed: 57, ks: [2, 3, 5, 7], lo: 0.28, hi: 0.72, peak: 1.2,
    stops: [[0, "#f6f9ff"], [0.45, "#d3deef"], [0.8, "#97a8c4"], [1, "#5d7091"]], shade: "#3b4d70", shadeA: 0.45 }),

  // Pine rows
  aurPines: () => [1100, 200, pineRow(1100, 200, { seed: 4, lo: 0.3, hi: 0.62, gap: 0.42, tiers: 5, ground: 8, groundFill: "#030a12",
    side: [[0, "#0d2131"], [0.5, "#06131f"], [1, "#030a12"]] })],
  winPines: () => [1100, 200, pineRow(1100, 200, { seed: 8, lo: 0.34, hi: 0.78, gap: 0.46, tiers: 5, ground: 8, groundFill: "#0a1526",
    side: [[0, "#1f3354"], [0.5, "#132340"], [1, "#0a1526"]], snow: [[0, "#dfe8f6", 0.85], [1, "#9fb2d2", 0.6]] })],
  forPineBack: () => [900, 300, pineRow(900, 300, { seed: 12, lo: 0.42, hi: 0.85, gap: 0.36, tiers: 6, ground: 10, groundFill: "#0b1a12",
    side: [[0, "#1a3a2a"], [0.55, "#11281c"], [1, "#0b1a12"]] })],
  forPineFront: () => [1200, 320, pineRow(1200, 320, { seed: 21, lo: 0.55, hi: 0.97, gap: 0.42, tiers: 6, ground: 12, groundFill: "#020705",
    side: [[0, "#0c2016"], [0.5, "#06130c"], [1, "#020705"]] })]
};

function mountains(w, h, o) {
  const d = ridgePath(w, h, o), foot = o.stops[o.stops.length - 1][1];
  // Shading: the whole range is filled with the shadow colour, then the same ridge moved a little left is
  // painted on top in the lit colours. What stays dark is the slopes facing away from the moon.
  return [w, h, "<defs>" + vgrad("m", 0, h, o.stops) + vgrad("hz", h * 0.55, h, [[0, foot, 0], [1, foot, 0.65]]) +
    "<clipPath id='c'><path d='" + d + "'/></clipPath>" +
    "<filter id='s' x='-5%' y='-20%' width='110%' height='140%'><feGaussianBlur stdDeviation='9 5'/></filter></defs>" +
    "<path d='" + d + "' fill='url(#m)'/>" +
    "<g clip-path='url(#c)'><rect x='" + -w + "' y='0' width='" + 3 * w + "' height='" + h + "' fill='" + o.shade + "' opacity='" + o.shadeA + "'/>" +
    "<path d='" + d + "' transform='translate(-" + (o.shift || 22) + " 6)' fill='url(#m)' filter='url(#s)'/>" +
    "<rect x='" + -w + "' y='" + h * 0.55 + "' width='" + 3 * w + "' height='" + h * 0.45 + "' fill='url(#hz)'/></g>"];
}

// Soft fog and clouds made of noise: make the left and right edges match by blending each with a half-shifted copy
const SEAMLESS = ["fogForest", "fogFrost", "cloudsFrost", "cloudsDusk", "stormClouds", "smoke"];

(async () => {
  const join = process.argv.includes("--join"), want = process.argv.slice(2).filter(a => a !== "--join");
  const names = Object.keys(TEX).filter(n => !want.length || want.includes(n));
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const name of names) {
    const [w, h, body] = TEX[name]();
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='" + w + "' height='" + h + "' viewBox='0 0 " + w + " " + h + "'>" + body + "</svg>";
    await p.setViewportSize({ width: w, height: h });
    await p.setContent("<html><body style='margin:0;background:transparent'><img id='i' style='display:block' src='data:image/svg+xml," + encodeURIComponent(svg).replace(/'/g, "%27") + "'></body></html>");
    await p.waitForFunction(() => document.getElementById("i").complete);
    if (!(await p.evaluate(() => document.getElementById("i").naturalWidth))) throw new Error("could not draw " + name);
    const png = path.join(OUT, name + ".tmp.png");
    await p.screenshot({ path: png, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
    execFileSync("python3", ["-I", "-c", "import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],'WEBP',quality=90,method=6);", png, path.join(OUT, name + ".webp")]);
    fs.unlinkSync(png);
    console.log("drew", name, w + "x" + h);
  }
  await b.close();
  // --join: run once on the noise textures (fog, clouds, smoke) to remove the seam where the tile repeats
  if (join) {
    const list = SEAMLESS.filter(n => !want.length || want.includes(n));
    execFileSync("python3", ["-I", "-c", [
      "import sys",
      "from PIL import Image, ImageChops",
      "for f in sys.argv[1:]:",
      "  im=Image.open(f).convert('RGBA'); w,h=im.size",
      "  sh=ImageChops.offset(im, w//2, 0)",
      "  m=Image.new('L',(w,1))",
      "  m.putdata([int(255*abs(2*x/(w-1)-1)) for x in range(w)])",
      "  m=m.resize((w,h))",
      "  Image.composite(sh, im, m).save(f,'WEBP',quality=90,method=6)",
      "  print('joined', f)"
    ].join("\n"), ...list.map(n => path.join(OUT, n + ".webp"))], { stdio: "inherit" });
  }
})();
