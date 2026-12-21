#!/usr/bin/env node
// Packs each offline game's small files into a few bundle files in R2, so the app
// downloads a game with hundreds of files in a few requests instead of hundreds.
//
//   R2_KEY_FILE=keys.json node tools/offline-bundle.js
//
// Run it after tools/offline-r2.js has moved new or changed games to the bucket (the
// files are read back through the site, so the bundles hold exactly what players get).
// It only rebuilds games whose file list changed, and records the bundles in
// public/offline-packs.json under "bundles":
//
//   "bundles": { "<game entry>": { "sig": "...", "list": [{ "path": "...", "bytes": 123 }] } }
//
// A bundle file is "IBX1", a 4-byte little-endian header length, a JSON header
// {"files": [[path relative to the entry, bytes, content type], ...]}, then the files
// one after another. Pages (.html) are never bundled: the site adds headers to some
// of them. Each game's other files still exist on their own, so the app falls back to
// them if a bundle is missing or out of date.
//
// It also writes public/offline-bundles.json, just each game's bundle files
// ({ "<game entry>": ["<bundle path>", ...] }), which the app's service worker reads
// so games played online also load their small files from a few bundles.
//
// SITE (default: the live site) is where the files are read from.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { put, remoteSize } = require("./offline-r2.js");

const ROOT_DIR = path.resolve(__dirname, "..");
const MANIFEST = path.join(ROOT_DIR, "public", "offline-packs.json");
const BUNDLE_INDEX = path.join(ROOT_DIR, "public", "offline-bundles.json");
const SITE = (process.env.SITE || "https://inabox-games.fables-end.workers.dev").replace(/\/+$/, "");
const MAX_FILE = 1024 * 1024;        // files up to 1 MiB are bundled
const MAX_BUNDLE = 16 * 1024 * 1024; // each bundle stays under the 25 MiB piece size
const MIN_FILES = 3;                 // games with fewer small files aren't worth it

const sha = d => crypto.createHash("sha256").update(d).digest("hex");
const bundleable = f => f.bytes <= MAX_FILE && !/\.(html?|part\d{3})$/i.test(f.path) && !/__inabox-bundle-/.test(f.path);

async function fetchFile(p) {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(new URL(p, SITE), { headers: { "user-agent": "inabox-offline-bundle" } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("HTTP " + r.status);
      return { buf: Buffer.from(await r.arrayBuffer()), type: (r.headers.get("content-type") || "application/octet-stream") };
    } catch (e) {
      if (attempt >= 4) throw new Error(p + ": " + e.message);
      await new Promise(res => setTimeout(res, 1500 * attempt));
    }
  }
}

async function pool(items, limit, task) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; await task(items[i], i); }
  }));
}

(async () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  const bundles = manifest.bundles && typeof manifest.bundles === "object" ? manifest.bundles : {};
  // Every game once, with its files (all packs list the same files for a game).
  const games = new Map();
  for (const pack of manifest.packs) {
    for (const g of pack.games) {
      if (games.has(g.entry)) continue;
      games.set(g.entry, pack.files.filter(f => f.path.startsWith(g.entry)).map(f => ({ path: f.path, bytes: Number(f.bytes) || 0 })));
    }
  }
  for (const entry of Object.keys(bundles)) if (!games.has(entry)) delete bundles[entry];

  let built = 0, kept = 0, skipped = 0;
  const todo = [];
  for (const [entry, files] of games) {
    const small = files.filter(bundleable).sort((a, b) => a.path < b.path ? -1 : 1);
    if (small.length < MIN_FILES) { delete bundles[entry]; skipped++; continue; }
    const sig = sha(small.map(f => f.path + ":" + f.bytes).join("\n")).slice(0, 16);
    const old = bundles[entry];
    if (old && old.sig === sig && Array.isArray(old.list)) {
      let ok = true;
      for (const b of old.list) if (await remoteSize(b.path.slice(1)) !== b.bytes) { ok = false; break; }
      if (ok) { kept++; continue; }
    }
    todo.push({ entry, small, sig });
  }
  console.log(games.size + " games: " + kept + " bundles up to date, " + skipped + " with too few small files, " + todo.length + " to build");

  await pool(todo, 3, async ({ entry, small, sig }) => {
    const got = new Array(small.length);
    await pool(small, 16, async (f, i) => { got[i] = await fetchFile(f.path); });
    // Only files that came back at the size the manifest expects are bundled.
    const members = [];
    small.forEach((f, i) => { if (got[i] && got[i].buf.length === f.bytes) members.push({ rel: f.path.slice(entry.length), ...got[i] }); });
    const groups = [];
    let cur = [], size = 0;
    for (const m of members) {
      if (cur.length && size + m.buf.length > MAX_BUNDLE) { groups.push(cur); cur = []; size = 0; }
      cur.push(m); size += m.buf.length;
    }
    if (cur.length) groups.push(cur);
    const list = [];
    for (let k = 0; k < groups.length; k++) {
      const header = Buffer.from(JSON.stringify({ files: groups[k].map(m => [m.rel, m.buf.length, m.type]) }));
      const len = Buffer.alloc(4); len.writeUInt32LE(header.length, 0);
      const body = Buffer.concat([Buffer.from("IBX1"), len, header, ...groups[k].map(m => m.buf)]);
      const name = entry + "__inabox-bundle-" + k + "-" + sha(body).slice(0, 10) + ".bin";
      await put(name.slice(1), body);
      list.push({ path: name, bytes: body.length });
    }
    bundles[entry] = { sig, list };
    built++;
    console.log(entry + ": " + members.length + "/" + small.length + " files in " + list.length + " bundle(s)" + (built % 10 === 0 ? "  [" + built + "/" + todo.length + "]" : ""));
  });

  manifest.bundles = bundles;
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest));
  const index = {};
  for (const entry of Object.keys(bundles).sort()) index[entry] = bundles[entry].list.map(b => b.path);
  fs.writeFileSync(BUNDLE_INDEX, JSON.stringify(index));
  console.log("built " + built + ", kept " + kept + "; manifest updated");
})().catch(e => { console.error(e.message); process.exit(1); });
