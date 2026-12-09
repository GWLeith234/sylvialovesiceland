# Iceland365 PWA

Installable web app layer: `manifest.webmanifest`, `sw.js` (service worker), `offline.html`, `js/pwa.js` (installer and registration), icons and iOS splash images in `img/pwa/` (forest "365" tile set, from the Iceland365 design folder).

## Rules the service worker follows
- Only same-origin GET requests inside the site folder are handled. Google Analytics, consent, YouTube, the Sylvia chat widget, ad scripts and every other cross-origin URL go straight to the network. The first-party `js/ga.js` (consent banner and GA loader), `js/chat.js` and any `consent|cmp|sylvia` script are bypassed too.
- HTML pages (homepage, articles, everything else): network only. The worker does not store them and does not answer with a saved page. `fetch` uses `cache: "reload"` so the browser HTTP cache cannot return an old homepage or article either. `offline.html` is the only fallback, and only when that fetch fails.
- CSS, JS and `data/*.json`: network first, revalidated, saved copy only when the network fails (no timeout that prefers an old file). Images and fonts: stale while revalidate. `img/house/` ad creatives and video are never cached.
- Home screen analytics live in `js/ga.js` and are sent only after "Accept analytics": `appinstalled`, `beforeinstallprompt_accepted`, and `standalone_launch` (once per tab session, display-mode standalone or iOS `navigator.standalone`). `js/pwa.js` only writes a same-tab note. It never calls gtag.

## Pull it (kill switch)
1. Copy `sw.kill.js` over `sw.js` and deploy. Every visitor's browser re-checks `sw.js` on its next visit, deletes the `iceland365-pwa-*` caches, unregisters the worker and reloads once.
2. Optional, same deploy: set `ENABLED = false` in `js/pwa.js`. It then unregisters and clears on its own and shows no prompt.

## Releasing a change to `sw.js` or `offline.html`
Bump `VERSION` in `sw.js`. Old caches are deleted on activate.
