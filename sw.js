/* Iceland365 service worker. Safety first: see docs/PWA.md.
 * - Same-origin GET requests inside this scope only (minus js/ga.js, js/chat.js and any consent/cmp/sylvia script: bypassed too).
 *   Everything else (GA/gtag, consent, YouTube, the Sylvia chat widget, ad scripts, any cross-origin URL, any non-GET, any Range request)
 *   returns before respondWith, so the browser handles it exactly as it does without a service worker.
 * - HTML (the homepage, every article, every other page): network only. This worker never stores an HTML page and never
 *   answers a navigation with a page it saved earlier. A new story is whatever the server sends now.
 *   fetch uses cache:"reload" so the browser HTTP cache cannot satisfy the navigation either.
 *   Redirects are followed, then a clean Response is rebuilt when the network hop was redirected, because iOS Safari
 *   rejects a navigation respondWith() whose Response.redirected is true.
 *   The only fallback is offline.html, and only when that fetch fails (offline, DNS, connection reset).
 * - CSS, JS and data/*.json: network first, revalidated, and a saved copy is used only when the network fails.
 *   There is no timer that prefers an old file while the network is still working, so a new page is not painted with old CSS.
 *   An HTTP error (4xx/5xx) is returned as-is: the stale cached copy is deleted and never served for that URL.
 * - Images and fonts: stale while revalidate. Ad creatives (img/house/) and video are never cached.
 * - KILL SWITCH: replace this file with sw.kill.js (see docs/PWA.md). It clears every cache and unregisters itself.
 * Bump VERSION whenever this file or offline.html changes in a way you want clients to drop old caches for. */
"use strict";
var VERSION = "2027-01-02.1";
var PREFIX = "iceland365-pwa-";
var C_SHELL = PREFIX + "shell-" + VERSION;
var C_ASSETS = PREFIX + "assets-" + VERSION;
var MAX_ASSETS = 150;
var MAX_ASSET_BYTES = 1500000;
var ROOT = new URL("./", self.location.href); /* scope root: works on /sylvialovesiceland/ and on a custom domain root */
var OFFLINE_URL = new URL("offline.html", ROOT).href;
var PRECACHE = [
  OFFLINE_URL,
  new URL("img/pwa/icon-192.png", ROOT).href,
  new URL("favicon.svg", ROOT).href,
  new URL("img/sylvia-bar-96.webp", ROOT).href,
  new URL("img/sylvia-bar-192.webp", ROOT).href,
  new URL("img/sylvia-bar-96.jpg", ROOT).href,
  new URL("img/sylvia-bar-192.jpg", ROOT).href
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(C_SHELL).then(function (c) {
      return Promise.all(PRECACHE.map(function (u) {
        return fetch(new Request(u, { cache: "reload" })).then(function (r) { if (r.ok) return c.put(u, r); });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf(PREFIX) === 0 && k !== C_SHELL && k !== C_ASSETS;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function trim(cacheName, max) {
  return caches.open(cacheName).then(function (c) {
    return c.keys().then(function (ks) { return Promise.all(ks.slice(0, Math.max(0, ks.length - max)).map(function (k) { return c.delete(k); })); });
  });
}

function store(cacheName, key, response, max) {
  var copy = response.clone();
  return caches.open(cacheName).then(function (c) { return c.put(key, copy); }).then(function () { return trim(cacheName, max); }).catch(function () {});
}

function cacheable(r) { return r && r.ok && r.type === "basic" && r.status === 200; }

/* Precached offline page, returned as its own response so it is not stored under the article or homepage URL. */
function offline() {
  return caches.open(C_SHELL).then(function (c) { return c.match(OFFLINE_URL); }).then(function (cached) {
    if (!cached) return Response.error();
    return cached.text().then(function (html) {
      return new Response(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }
      });
    });
  });
}

/* Navigation requests use redirect:"manual". WebKit then rejects event.respondWith() if the
 * Response has redirected === true ("Response served by service worker has redirections").
 * Fetch with redirect:"follow" so slash and http→https hops resolve inside the worker, then
 * rebuild a clean Response when that hop was redirected. Returning opaqueredirect from
 * redirect:"manual" is spec-legal, but iOS Safari standalone PWAs have mishandled it. */
function cleanNavigationResponse(r) {
  if (!r || !r.redirected) return r;
  var read = typeof r.blob === "function" ? r.blob() : r.arrayBuffer();
  return Promise.resolve(read).then(function (body) {
    var headers = new Headers(r.headers);
    /* Body is already decoded; copying encoding/length would make Safari decode it twice. */
    headers.delete("content-encoding");
    headers.delete("content-length");
    headers.delete("transfer-encoding");
    var status = r.status;
    var nullBody = status === 204 || status === 205 || status === 304;
    return new Response(nullBody ? null : body, {
      status: status,
      statusText: r.statusText,
      headers: headers
    });
  });
}

/* Network only. Never reads or writes an HTML page cache.
 * A fresh Request (not the navigation Request itself) so cache:"reload" is actually applied.
 * Passing the navigate Request through and overriding cache can throw, and a throw here would
 * show the offline page to someone who is online. */
function networkOnlyPage(event) {
  return fetch(event.request.url, {
    cache: "reload",
    credentials: "same-origin",
    redirect: "follow"
  }).then(cleanNavigationResponse).catch(function () { return offline(); });
}

/* Network first with no short timeout. The saved copy is only for a failed network, never for a slow one.
 * HTTP errors are not treated as offline: drop the cached copy so a 404/500 cannot revive stale CSS or JS. */
function networkFirstAsset(event) {
  var req = event.request;
  return caches.open(C_ASSETS).then(function (c) {
    var net = fetch(req, { cache: "no-cache" }).then(function (r) {
      if (cacheable(r)) {
        event.waitUntil(store(C_ASSETS, req.url, r, MAX_ASSETS));
        return r;
      }
      event.waitUntil(c.delete(req.url).catch(function () {}));
      return r;
    });
    return net.catch(function () {
      return c.match(req.url).then(function (saved) { return saved || Response.error(); });
    });
  });
}

function staleWhileRevalidate(event) {
  var req = event.request;
  return caches.open(C_ASSETS).then(function (c) {
    return c.match(req.url).then(function (hit) { return hit || caches.open(C_SHELL).then(function (s) { return s.match(req.url); }); }).then(function (saved) {
      var net = fetch(req).then(function (r) {
        var len = parseInt(r.headers.get("content-length") || "0", 10);
        if (cacheable(r) && len <= MAX_ASSET_BYTES) event.waitUntil(store(C_ASSETS, req.url, r, MAX_ASSETS));
        return r;
      });
      if (saved) { net.catch(function () {}); return saved; }
      return net;
    });
  });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* third party: GA, consent, YouTube, Sylvia widget, ads, font CDNs: untouched */
  if (url.pathname.indexOf(ROOT.pathname) !== 0) return;
  if (req.headers.has("range")) return;
  var rel = url.pathname.slice(ROOT.pathname.length);
  if (rel === "sw.js" || rel === "sw.kill.js") return;
  if (/(^|\/)(ga|chat|consent|cmp|sylvia)[^\/]*\.js$/i.test(rel)) return; /* first-party consent, analytics loader and Sylvia chat scripts: zero interference */
  if (req.mode === "navigate" || (req.headers.get("accept") || "").indexOf("text/html") !== -1) {
    event.respondWith(networkOnlyPage(event));
    return;
  }
  if (/^img\/house\//.test(rel)) return; /* ad creatives: never cached */
  if (/^data\/.*\.json$/.test(rel) || /\.(css|js)$/.test(rel)) { event.respondWith(networkFirstAsset(event)); return; }
  if (/\.(png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf)$/i.test(rel) || rel === "manifest.webmanifest") { event.respondWith(staleWhileRevalidate(event)); return; }
  /* anything else (video, unknown types): straight to the network */
});
