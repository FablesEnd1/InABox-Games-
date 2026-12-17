// InABox Games app service worker. It exists so Chrome and ChromeOS can install
// the site as an app. It deliberately does not intercept requests, so games,
// saves and the site's isolation headers behave exactly as in a normal tab.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
