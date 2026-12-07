/* Iceland365 service worker. Safety first: see docs/PWA.md.
 * - Same-origin GET requests inside this scope only (minus js/ga.js, js/chat.js and any consent/cmp/sylvia script: bypassed too).
 *   Everything else (GA/gtag, consent, YouTube, the Sylvia chat widget, ad scripts, any cross-origin URL, any non-GET, any Range request)
 *   returns before respondWith, so the browser handles it exactly as it does without a service worker.
 * - HTML: network first (3 s timeout when a saved copy exists), saved copy only when the network fails, then offline.html.
 * - CSS, JS, data/*.json: network first with the same timeout, so a deploy never mixes new HTML with old CSS or JS.
 * - Images and fonts: stale while revalidate. Ad creatives (img/house/) and video are never cached.
 * - KILL SWITCH: replace this file with sw.kill.js (see docs/PWA.md). It clears every cache and unregisters itself.
 * Bump VERSION whenever this file or offline.html changes in a way you want clients to drop old caches for. */
"use strict";
var VERSION = "2026-12-06.1";
var PREFIX = "iceland365-pwa-";
var C_SHELL = PREFIX + "shell-" + VERSION;
var C_PAGES = PREFIX + "pages-" + VERSION;
var C_ASSETS = PREFIX + "assets-" + VERSION;
var NET_TIMEOUT_MS = 3000;
var MAX_PAGES = 40;
var MAX_ASSETS = 150;
var MAX_ASSET_BYTES = 1500000;
var ROOT = new URL("./", self.location.href); /* scope root: works on /sylvialovesiceland/ and on a custom domain root */
var OFFLINE_URL = new URL("offline.html", ROOT).href;
var PRECACHE = [OFFLINE_URL, new URL("img/pwa/icon-192.png", ROOT).href, new URL("favicon.svg", ROOT).href];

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
        return k.indexOf(PREFIX) === 0 && k !== C_SHELL && k !== C_PAGES && k !== C_ASSETS;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function cleanKey(u) { /* one saved copy per page: drop tracking and our own start_url marker, treat /dir/ as /dir/index.html */
  var url = new URL(u);
  var drop = [];
  url.searchParams.forEach(function (v, k) { if (/^(utm_|fbclid$|gclid$)/i.test(k) || (k === "source" && v === "pwa")) drop.push(k); });
  drop.forEach(function (k) { url.searchParams.delete(k); });
  url.hash = "";
  if (/\/$/.test(url.pathname)) url.pathname += "index.html";
  return url.href;
}

function withTimeout(promise, ms) {
  return new Promise(function (resolve, reject) {
    var t = setTimeout(function () { reject(new Error("timeout")); }, ms);
    promise.then(function (r) { clearTimeout(t); resolve(r); }, function (e) { clearTimeout(t); reject(e); });
  });
}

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

function offline() { return caches.open(C_SHELL).then(function (c) { return c.match(OFFLINE_URL); }).then(function (r) { return r || Response.error(); }); }

/* Network first. cache:"no-cache" makes the browser revalidate with the server (a 304 when nothing changed), so even the
 * GitHub Pages 10 minute HTTP cache cannot hand back an old headline through this path. */
function networkFirst(event, cacheName, max, isPage) {
  var req = event.request;
  var key = cleanKey(req.url);
  return caches.open(cacheName).then(function (c) {
    return c.match(key).then(function (saved) {
      var net = fetch(req, { cache: "no-cache" });
      var done = net.then(function (r) {
        if (cacheable(r) && (!isPage || /text\/html/i.test(r.headers.get("content-type") || ""))) event.waitUntil(store(cacheName, key, r, max));
        return r;
      });
      if (!saved) return done.catch(function () { return isPage ? offline() : Response.error(); });
      return withTimeout(done, NET_TIMEOUT_MS).catch(function () { done.catch(function () {}); return saved; });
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
    event.respondWith(networkFirst(event, C_PAGES, MAX_PAGES, true));
    return;
  }
  if (/^img\/house\//.test(rel)) return; /* ad creatives: never cached */
  if (/^data\/.*\.json$/.test(rel) || /\.(css|js)$/.test(rel)) { event.respondWith(networkFirst(event, C_ASSETS, MAX_ASSETS, false)); return; }
  if (/\.(png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf)$/i.test(rel) || rel === "manifest.webmanifest") { event.respondWith(staleWhileRevalidate(event)); return; }
  /* anything else (video, unknown types): straight to the network */
});
