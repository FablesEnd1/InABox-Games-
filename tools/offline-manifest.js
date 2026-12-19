#!/usr/bin/env node
// Adds the games kept by tools/offline-capture.js to public/offline-packs.json.
//   node tools/offline-manifest.js
// - Files over 25 MiB (the hosting limit) are split into <name>.part000, .part001, ...
//   of 20 MiB; the app's offline helper joins them again.
// - Each game goes into "Under 50 MB" or "Over 50 MB", and into "All games".
// - Pack versions go up by one, so the app offers the update.
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT_DIR, "public");
const MANIFEST = path.join(PUBLIC, "offline-packs.json");
const RESULTS = path.join(__dirname, "offline-capture-results.json");
const LIMIT = 25 * 1024 * 1024, CHUNK = 20 * 1024 * 1024;

function diskFor(urlPath) {
  return path.join(PUBLIC, ...urlPath.split("/").filter(Boolean).map(seg => {
    let d = seg; try { d = decodeURIComponent(seg); } catch (_) {}
    return /[\/\\\0]/.test(d) ? seg : d;
  }));
}
function walk(dir, base, out) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, base + name + "/", out);
    else out.push(base + name);
  }
  return out;
}
// URL form of a saved file name (spaces as %20 and so on, "@" kept).
function urlPath(diskRel) {
  return diskRel.split("/").map(seg => encodeURIComponent(seg).replace(/%40/g, "@").replace(/%2C/g, ",").replace(/%3A/g, ":").replace(/%2B/g, "+").replace(/%3D/g, "=").replace(/%26/g, "&").replace(/%24/g, "$")).join("/");
}

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const results = JSON.parse(fs.readFileSync(RESULTS, "utf8"));
const packs = Object.fromEntries(manifest.packs.map(p => [p.id, p]));
const sharedRuffle = packs["under-50-mb"].files.filter(f => f.path.startsWith("/offline/_shared/ruffle/"));
let added = 0;
for (const r of Object.values(results)) {
  if (!r.ok || !r.pack || !r.id) continue;
  const pack = packs[r.pack];
  if (pack.games.some(g => g.id === r.id) || packs["all-games"].games.some(g => g.id === r.id)) continue;
  const gameDir = path.join(PUBLIC, "offline", r.pack, r.id);
  if (!fs.existsSync(gameDir)) continue;
  // Split big files.
  for (const rel of walk(gameDir, "", [])) {
    const full = path.join(gameDir, rel);
    const size = fs.statSync(full).size;
    if (size <= LIMIT || /\.part\d{3}$/.test(rel)) continue;
    const fd = fs.openSync(full, "r");
    for (let i = 0, off = 0; off < size; i++, off += CHUNK) {
      const len = Math.min(CHUNK, size - off), buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, off);
      fs.writeFileSync(full + ".part" + String(i).padStart(3, "0"), buf);
    }
    fs.closeSync(fd);
    fs.unlinkSync(full);
  }
  const files = walk(gameDir, "", []).map(rel => ({ path: "/offline/" + r.pack + "/" + r.id + "/" + urlPath(rel), bytes: fs.statSync(path.join(gameDir, rel)).size }));
  const game = { id: r.id, title: r.title, entry: r.entry };
  if (r.flash) game.flash = true;
  if (r.isolate) game.isolate = true;
  for (const p of [pack, packs["all-games"]]) {
    p.games.push(game);
    const have = new Set(p.files.map(f => f.path));
    for (const f of files) if (!have.has(f.path)) p.files.push(f);
    if (game.flash) for (const f of sharedRuffle) if (!have.has(f.path)) { p.files.push(f); have.add(f.path); }
  }
  added++;
}
for (const p of manifest.packs) {
  p.games.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" }));
  if (added) p.version = String((Number(p.version) || 1) + 1);
  p.name = p.name.replace(/\(\d+\)/, "(" + p.games.length + ")");
}
fs.writeFileSync(MANIFEST, JSON.stringify(manifest));
const unique = new Set(manifest.packs.flatMap(p => p.files.map(f => f.path)));
console.log("added " + added + " games; packs: " + manifest.packs.map(p => p.id + " " + p.games.length).join(", ") + "; " + unique.size + " offline files in all");
