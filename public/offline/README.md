# Offline game packs

The installed app (Chrome / ChromeOS) shows **Settings → Offline games** (or open
`/?offline-preview=1`). It reads `/offline-packs.json`. Each pack downloads into the
app's Cache Storage (`inabox-offline-pack-<id>`) and its games then play with no
internet.

## Packs

- `under-50-mb` — games under 50 MB each (221 games).
- `over-50-mb` — larger games (40 games).
- `all-games` — every game from both packs. It uses the same file paths as the two
  packs, so a browser that already saved one pack does not store those files again.

## Picking single games

Under the packs, **Pick games one by one** lists every game with a checkbox. Ticking
games shows a Download button with the total size. Each picked game is saved as its
own one-game pack (`inabox-offline-pack-game-<id>`). Shared files such as the Ruffle
Flash player are saved once in `inabox-offline-pack-shared`. Games marked
`"flash": true` in `/offline-packs.json` need those shared files.

Pack files live under `/offline/<pack-id>/<game-id>/`. Shared files (the Ruffle
Flash player) live under `/offline/_shared/ruffle/`.

## Manifests

- `/offline-packs.json`: the list shown in Settings. Each pack has `id`, `name`,
  `description`, `version`, `files` (`path` and `bytes` for every file) and `games`
  (`id`, `title`, `entry`). `entry` ends with `/` and loads that folder's
  `index.html`.
- `/offline-shell.json`: files of the site shell (page, script, styles, images,
  fonts) that the service worker saves so the site itself opens offline.

## Large files

Cloudflare Pages rejects files over 25 MiB. Large files are split into
`<name>.part000`, `<name>.part001`, ... (20 MiB chunks). The original file is not
stored. The service worker joins the parts when a request asks for `<name>`.

## Service worker

`/sw.js` serves files under `/offline/` from the downloaded caches. It also serves
`index.html` for folder paths, and the cache-first shell handles navigation when
offline.

## Games

Each game folder has an `index.html` and its assets. Game-owned service worker
registration is disabled in game pages so it cannot replace the site worker.
Only paths under `/offline/` are served offline.

## Rights

Only add games you have the right to redistribute (open-source licenses, your own
games, or written permission).

## Adding more games

`tools/offline-capture.js` makes offline copies of games that don't have one yet:

    node tools/offline-capture.js <games.json>     # the site's getGames result
    node tools/offline-manifest.js                 # adds the kept games to the packs

It opens each game in Chromium, records every file the game loads, saves them under
`/offline/<pack>/<id>/` (files from other websites under `_ext/<host>/`), and then
opens the saved copy with the internet blocked. A copy is kept only if the game
still shows up and none of its own files are missing; check the kept games by eye
too (`CAPTURE_SHOTS=<folder>` saves a screenshot of each). Results, with the reason
for each game that wasn't kept, are in `tools/offline-capture-results.json`.
Updating a pack reuses the files already saved on the device.
