# Offline game packs

The installed app (Chrome / Chromebook) shows **Settings → Offline games**. It lists
the packs in `/offline-packs.json`. Each pack downloads into the app's offline storage
(Cache Storage) and its games then play with no internet. This folder holds the pack
files; it is empty until packs are added.

## `/offline-packs.json`

```json
{
  "version": 1,
  "packs": [
    {
      "id": "example-pack",
      "name": "Example pack",
      "description": "Short line shown under the name.",
      "version": "1",
      "files": [
        { "path": "/offline/example-pack/some-game/index.html", "bytes": 12345 },
        { "path": "/offline/example-pack/some-game/game.js",    "bytes": 456789 }
      ],
      "games": [
        { "id": "some-game", "title": "Some Game",
          "entry": "/offline/example-pack/some-game/index.html",
          "cover": "/offline/example-pack/some-game/cover.webp" }
      ]
    }
  ]
}
```

- `id`: letters, digits and dashes. It names the pack's storage (`inabox-offline-pack-<id>`).
- `version`: change it when the files change; the app then offers **Update**.
- `files`: every file the pack's games need, as paths under `/offline/`, with their
  sizes in bytes. The size shown in Settings is the total of `bytes`. List the
  `cover` and `entry` files here too.
- `games`: what appears under the pack once it's downloaded. `entry` is the page
  that starts the game; it opens in the normal game player.
- Only paths under `/offline/` are served offline by the service worker (`/sw.js`).
- Games must load every file from these paths (no other websites), or they won't
  work offline.
- Only add games you have the right to redistribute (open-source licenses, your own
  games, or written permission).
