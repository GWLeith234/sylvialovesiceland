/* Iceland365 service worker KILL SWITCH. Not registered by the site. To pull the PWA: copy this file over sw.js and deploy.
 * Browsers re-check sw.js on every visit, install this version, which deletes every iceland365-pwa- cache,
 * unregisters the worker and reloads open tabs once. pwa.js can then be removed (or set ENABLED=false) at leisure. */
"use strict";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) { return Promise.all(keys.filter(function (k) { return k.indexOf("iceland365-pwa-") === 0; }).map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.registration.unregister(); })
      .then(function () { return self.clients.matchAll({ type: "window" }); })
      .then(function (cs) { cs.forEach(function (c) { if ("navigate" in c) c.navigate(c.url); }); })
  );
});
/* no fetch handler: every request goes straight to the network */
