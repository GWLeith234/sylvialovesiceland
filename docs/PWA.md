# Iceland365 PWA

Installable web app layer: `manifest.webmanifest`, `sw.js` (service worker), `offline.html`, `js/pwa.js` (installer and registration), icons and iOS splash images in `img/pwa/` (forest "365" tile set, from the Iceland365 design folder).

## Rules the service worker follows
- Only same-origin GET requests inside the site folder are handled. Google Analytics, consent, YouTube, the Sylvia chat widget, ad scripts and every other cross-origin URL go straight to the network. The first-party `js/ga.js` (consent banner and GA loader), `js/chat.js` and any `consent|cmp|sylvia` script are bypassed too.
- HTML pages: network first (revalidated every time). A saved copy is used only when the network fails or takes longer than 3 seconds; otherwise `offline.html`.
- CSS, JS and `data/*.json`: network first, same timeout. Images and fonts: stale while revalidate. `img/house/` ad creatives and video are never cached.

## Pull it (kill switch)
1. Copy `sw.kill.js` over `sw.js` and deploy. Every visitor's browser re-checks `sw.js` on its next visit, deletes the `iceland365-pwa-*` caches, unregisters the worker and reloads once.
2. Optional, same deploy: set `ENABLED = false` in `js/pwa.js`. It then unregisters and clears on its own and shows no prompt.

## Releasing a change to `sw.js` or `offline.html`
Bump `VERSION` in `sw.js`. Old caches are deleted on activate.
