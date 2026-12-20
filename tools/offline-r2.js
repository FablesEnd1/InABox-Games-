#!/usr/bin/env node
// Moves offline games into the R2 bucket (all offline games are stored there).
//
//   R2_KEY_FILE=keys.json node tools/offline-r2.js <game id> [<game id> ...]
//   R2_KEY_FILE=keys.json node tools/offline-r2.js --all
//
// --all moves every folder under public/offline/ (every game and _shared/).
//
// Run it after tools/offline-manifest.js has added the games (so big files are
// already split into pieces). For each game it uploads every file under
// public/offline/<pack>/<id>/ to the bucket under the same path (offline/<pack>/<id>/...),
// checks each upload by its size, then deletes the local folder, so the game is
// never committed. The site's worker serves any /offline/ file it doesn't have
// itself from the bucket (see serveFromR2 in worker.js).
//
// R2_KEY_FILE is a JSON file {"accessKeyId": "...", "secretAccessKey": "..."} for an
// R2 key that can write to the bucket. The account and bucket come from wrangler.toml.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT_DIR = path.resolve(__dirname, "..");
const OFFLINE_DIR = path.join(ROOT_DIR, "public", "offline");
const toml = fs.readFileSync(path.join(ROOT_DIR, "wrangler.toml"), "utf8");
const setting = name => (new RegExp("^" + name + '\\s*=\\s*"([^"]+)"', "m").exec(toml) || [])[1];
const ACCOUNT = process.env.R2_ACCOUNT_ID || setting("R2_ACCOUNT_ID");
const BUCKET = process.env.R2_BUCKET || setting("R2_BUCKET");
if (!process.env.R2_KEY_FILE) { console.error("set R2_KEY_FILE to a JSON file with accessKeyId and secretAccessKey"); process.exit(1); }
const KEY = JSON.parse(fs.readFileSync(process.env.R2_KEY_FILE, "utf8"));
const HOST = ACCOUNT + ".r2.cloudflarestorage.com";

const sha = d => crypto.createHash("sha256").update(d).digest("hex");
const hmac = (k, d) => crypto.createHmac("sha256", k).update(d).digest();
const keyPath = key => key.split("/").map(seg => encodeURIComponent(seg).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase())).join("/");

// AWS Signature Version 4, the same as the worker's r2SignedRequest.
function signed(method, key, extra = {}) {
  const p = "/" + BUCKET + "/" + keyPath(key);
  const amzDate = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const headers = { host: HOST, "x-amz-content-sha256": "UNSIGNED-PAYLOAD", "x-amz-date": amzDate, ...extra };
  const names = Object.keys(headers).sort();
  const canonical = [method, p, "", names.map(n => n + ":" + headers[n] + "\n").join(""), names.join(";"), "UNSIGNED-PAYLOAD"].join("\n");
  const scope = day + "/auto/s3/aws4_request";
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha(canonical)].join("\n");
  let k = hmac("AWS4" + KEY.secretAccessKey, day);
  for (const part of ["auto", "s3", "aws4_request"]) k = hmac(k, part);
  const sig = crypto.createHmac("sha256", k).update(toSign).digest("hex");
  delete headers.host;
  headers.authorization = "AWS4-HMAC-SHA256 Credential=" + KEY.accessKeyId + "/" + scope + ", SignedHeaders=" + names.join(";") + ", Signature=" + sig;
  return { url: "https://" + HOST + p, headers };
}

async function remoteSize(key) {
  const { url, headers } = signed("HEAD", key);
  // Without this the answer can come compressed, with no Content-Length.
  headers["accept-encoding"] = "identity";
  const r = await fetch(url, { method: "HEAD", headers });
  return r.ok ? Number(r.headers.get("content-length")) : -1;
}
// Uploads a file (a path or the bytes themselves) and checks it by its size.
async function put(key, file) {
  const buf = Buffer.isBuffer(file) ? file : fs.readFileSync(file);
  for (let attempt = 1; ; attempt++) {
    try {
      if (await remoteSize(key) === buf.length) return "kept";
      const { url, headers } = signed("PUT", key);
      const r = await fetch(url, { method: "PUT", headers, body: buf });
      if (r.ok && await remoteSize(key) === buf.length) return "uploaded";
      throw new Error("HTTP " + r.status);
    } catch (e) {
      if (attempt >= 5) throw new Error(key + ": " + e.message);
      await new Promise(res => setTimeout(res, 2000 * attempt));
    }
  }
}
function walk(dir, base, out) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, base + name + "/", out);
    else out.push(base + name);
  }
  return out;
}

module.exports = { put, remoteSize };
if (require.main === module) (async () => {
  const args = process.argv.slice(2);
  if (!args.length) { console.error("usage: R2_KEY_FILE=keys.json node tools/offline-r2.js <game id> ... | --all"); process.exit(1); }
  // Folders to move, relative to public/offline/.
  const dirs = [];
  const sub = d => fs.existsSync(path.join(OFFLINE_DIR, d)) ? fs.readdirSync(path.join(OFFLINE_DIR, d)).filter(n => fs.statSync(path.join(OFFLINE_DIR, d, n)).isDirectory()).map(n => d + "/" + n) : [];
  if (args.includes("--all")) {
    for (const d of fs.readdirSync(OFFLINE_DIR)) if (fs.statSync(path.join(OFFLINE_DIR, d)).isDirectory()) dirs.push(...sub(d));
  } else {
    for (const id of args) {
      const pack = ["over-50-mb", "under-50-mb"].find(p => fs.existsSync(path.join(OFFLINE_DIR, p, id)));
      if (pack) dirs.push(pack + "/" + id); else console.log(id + ": no saved folder");
    }
  }
  let total = 0;
  for (const d of dirs) {
    const dir = path.join(OFFLINE_DIR, d);
    const files = walk(dir, "", []);
    let done = 0, bytes = 0;
    const queue = files.slice();
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (queue.length) {
        const rel = queue.shift();
        const full = path.join(dir, rel);
        await put("offline/" + d + "/" + rel, full);
        bytes += fs.statSync(full).size;
        if (++done % 500 === 0) console.log("  " + d + ": " + done + "/" + files.length);
      }
    }));
    fs.rmSync(dir, { recursive: true, force: true });
    total += bytes;
    console.log(d + ": " + files.length + " files, " + Math.round(bytes / 1048576) + " MB in R2 (" + Math.round(total / 1073741824 * 10) / 10 + " GB so far)");
  }
})().catch(e => { console.error(e.message); process.exit(1); });
