# Iceland365 PWA

Installable web app layer: `manifest.webmanifest`, `sw.js` (service worker), `offline.html`, `js/pwa.js` (installer and registration), icons and iOS splash images in `img/pwa/` (forest "365" tile set, from the Iceland365 design folder).

## Rules the service worker follows
- Only same-origin GET requests inside the site folder are handled. Google Analytics, consent, YouTube, the Sylvia chat widget, ad scripts and every other cross-origin URL go straight to the network. The first-party `js/ga.js` (consent banner and GA loader), `js/chat.js` and any `consent|cmp|sylvia` script are bypassed too.
- HTML pages (homepage, articles, everything else): network only. The worker does not store them and does not answer with a saved page. `fetch` uses `cache: "reload"` so the browser HTTP cache cannot return an old homepage or article either. Redirects are followed, then a clean `Response` is rebuilt when the network hop was redirected, because iOS Safari rejects a navigation `respondWith()` whose `Response.redirected` is true. `offline.html` is the only fallback, and only when that fetch fails.
- CSS, JS and `data/*.json`: network first, revalidated, saved copy only when the network fails (no timeout that prefers an old file). An HTTP error deletes the cached copy and is never replaced with stale CSS or JS. Local stylesheets and scripts are requested with a `?v=` content hash. Images and fonts: stale while revalidate. `img/house/` ad creatives and video are never cached.
- When a new service worker replaces an existing controller, `js/pwa.js` shows an **Update available — Refresh** bar. The first install does not show it.
- Home screen analytics live in `js/ga.js` and are sent only after "Accept analytics": `appinstalled`, `beforeinstallprompt_accepted`, and `standalone_launch` (once per tab session, display-mode standalone or iOS `navigator.standalone`). `js/pwa.js` only writes a same-tab note. It never calls gtag.
- The install prompt normally waits 12 seconds and the first scroll, and stays away for 14 days after it was shown or dismissed. `?pwa=1` skips those waits so an Iceland Today QR scan can offer Add to Home Screen on arrival. The prompt still stays off when the PWA is already installed or `ENABLED` is false. Normal visits still wait while the analytics consent banner is open. `?pwa=1` surfaces the install prompt on arrival even if consent is still open, with consent docked as a compact bottom bar. `?sylvia=1` opens the Ask Sylvia drawer on arrival; if `?pwa=1` is also set, the drawer waits until the install prompt is dismissed.

## Pull it (kill switch)
1. Copy `sw.kill.js` over `sw.js` and deploy. Every visitor's browser re-checks `sw.js` on its next visit, deletes the `iceland365-pwa-*` caches, unregisters the worker and reloads once.
2. Optional, same deploy: set `ENABLED = false` in `js/pwa.js`. It then unregisters and clears on its own and shows no prompt.

## Releasing a change to `sw.js` or `offline.html`
Bump `VERSION` in `sw.js`. Old caches are deleted on activate. After changing CSS or JS, run `node scripts/build.js` so every HTML page gets the new `?v=` hashes.
