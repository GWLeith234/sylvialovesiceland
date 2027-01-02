/* Service worker navigation redirects. Run: node js/sw.test.js */
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var assert = require("assert");
var root = path.join(__dirname, "..");
var swSrc = fs.readFileSync(path.join(root, "sw.js"), "utf8");
var ORIGIN = "https://iceland365.is";

assert.ok(swSrc.indexOf('VERSION = "2027-01-02.1"') !== -1, "cache version bumped");
assert.ok(swSrc.indexOf("c.delete(req.url)") !== -1, "HTTP errors drop the cached CSS/JS copy");
assert.ok(swSrc.indexOf("function cleanNavigationResponse") !== -1, "redirect cleaner is present");
assert.ok(swSrc.indexOf("function networkOnlyPage") !== -1, "HTML stays network only");

function headerMap(init) {
  var h = new Headers(init || {});
  return h;
}

function redirectedResponse(body, status, headers) {
  var real = new Response(body, { status: status || 200, headers: headers || { "Content-Type": "text/html; charset=utf-8" } });
  return {
    redirected: true,
    ok: real.ok,
    status: real.status,
    statusText: real.statusText || "OK",
    type: "basic",
    headers: real.headers,
    body: real.body,
    blob: function () { return real.blob(); },
    arrayBuffer: function () { return real.arrayBuffer(); },
    text: function () { return real.text(); }
  };
}

function loadWorker(fetchImpl, offlineHtml) {
  var listeners = {};
  var sandbox = {
    location: { href: ORIGIN + "/sw.js", origin: ORIGIN },
    addEventListener: function (type, fn) { listeners[type] = fn; },
    skipWaiting: function () { return Promise.resolve(); },
    clients: { claim: function () { return Promise.resolve(); } },
    URL: URL,
    Request: Request,
    Response: Response,
    Headers: Headers,
    Promise: Promise,
    fetch: fetchImpl,
    caches: {
      open: function () {
        return Promise.resolve({
          match: function (url) {
            if (String(url).indexOf("offline.html") !== -1 && offlineHtml != null) {
              return Promise.resolve(new Response(offlineHtml, {
                status: 200,
                headers: { "Content-Type": "text/html; charset=utf-8" }
              }));
            }
            return Promise.resolve(undefined);
          },
          put: function () { return Promise.resolve(); },
          keys: function () { return Promise.resolve([]); },
          delete: function () { return Promise.resolve(true); }
        });
      },
      keys: function () { return Promise.resolve([]); },
      delete: function () { return Promise.resolve(true); }
    }
  };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(swSrc, sandbox);
  return listeners;
}

function navigate(listeners, url) {
  var responded = null;
  var req = {
    method: "GET",
    url: url,
    mode: "navigate",
    headers: headerMap({ accept: "text/html" })
  };
  listeners.fetch({
    request: req,
    respondWith: function (p) { responded = Promise.resolve(p); },
    waitUntil: function () {}
  });
  return responded;
}

function bypassed(listeners, req) {
  var called = false;
  listeners.fetch({
    request: req,
    respondWith: function () { called = true; },
    waitUntil: function () {}
  });
  return !called;
}

function run() {
  var lastFetch = null;
  var html = "<!DOCTYPE html><title>News</title><p>Redirected page</p>";
  var listeners = loadWorker(function (input, init) {
    lastFetch = { url: String(input), init: init || {} };
    return Promise.resolve(redirectedResponse(html, 200, {
      "Content-Type": "text/html; charset=utf-8",
      "X-Final": "1"
    }));
  }, "<html>offline</html>");

  return navigate(listeners, ORIGIN + "/news").then(function (res) {
    assert.ok(res, "navigation is handled");
    assert.strictEqual(res.redirected, false, "respondWith response is not redirected");
    assert.strictEqual(res.status, 200, "status is preserved");
    assert.strictEqual(res.headers.get("Content-Type"), "text/html; charset=utf-8", "Content-Type is preserved");
    assert.strictEqual(res.headers.get("X-Final"), "1", "other headers are preserved");
    assert.strictEqual(lastFetch.url, ORIGIN + "/news", "fetch uses the navigation URL");
    assert.strictEqual(lastFetch.init.cache, "reload", "navigation fetch still reloads");
    assert.strictEqual(lastFetch.init.credentials, "same-origin", "navigation fetch stays same-origin");
    assert.strictEqual(lastFetch.init.redirect, "follow", "navigation fetch follows redirects");
    return res.text();
  }).then(function (text) {
    assert.strictEqual(text, html, "body is preserved");

    var plain = "<!DOCTYPE html><title>Home</title>";
    var plainListeners = loadWorker(function () {
      return Promise.resolve(new Response(plain, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" }
      }));
    }, "<html>offline</html>");
    return navigate(plainListeners, ORIGIN + "/").then(function (res) {
      assert.strictEqual(res.redirected, false, "plain navigation stays non-redirected");
      assert.strictEqual(res.status, 200, "plain navigation status");
      return res.text().then(function (body) {
        assert.strictEqual(body, plain, "plain navigation body");
      });
    });
  }).then(function () {
    var offlineListeners = loadWorker(function () {
      return Promise.reject(new Error("offline"));
    }, "<html>You are offline</html>");
    return navigate(offlineListeners, ORIGIN + "/about.html").then(function (res) {
      assert.strictEqual(res.redirected, false, "offline fallback is not redirected");
      assert.strictEqual(res.status, 200, "offline fallback status");
      assert.ok((res.headers.get("Content-Type") || "").indexOf("text/html") !== -1, "offline fallback is HTML");
      return res.text();
    }).then(function (body) {
      assert.ok(body.indexOf("You are offline") !== -1, "offline fallback body");
    });
  }).then(function () {
    var listeners = loadWorker(function () {
      return Promise.resolve(new Response("nope"));
    }, "<html>offline</html>");
    assert.ok(bypassed(listeners, {
      method: "GET",
      url: "https://www.google-analytics.com/g/collect",
      mode: "cors",
      headers: headerMap()
    }), "cross-origin stays bypassed");
    assert.ok(bypassed(listeners, {
      method: "POST",
      url: ORIGIN + "/",
      mode: "navigate",
      headers: headerMap({ accept: "text/html" })
    }), "non-GET stays bypassed");
    assert.ok(bypassed(listeners, {
      method: "GET",
      url: ORIGIN + "/video.mp4",
      mode: "no-cors",
      headers: headerMap({ range: "bytes=0-1" })
    }), "Range stays bypassed");
    assert.ok(bypassed(listeners, {
      method: "GET",
      url: ORIGIN + "/js/ga.js",
      mode: "no-cors",
      headers: headerMap()
    }), "ga.js stays bypassed");
    assert.ok(bypassed(listeners, {
      method: "GET",
      url: ORIGIN + "/js/chat.js",
      mode: "no-cors",
      headers: headerMap()
    }), "chat.js stays bypassed");
    assert.ok(bypassed(listeners, {
      method: "GET",
      url: ORIGIN + "/js/consent.js",
      mode: "no-cors",
      headers: headerMap()
    }), "consent scripts stay bypassed");
    assert.ok(bypassed(listeners, {
      method: "GET",
      url: ORIGIN + "/img/house/ad.webp",
      mode: "no-cors",
      headers: headerMap()
    }), "house ads stay uncached");
    console.log("ok sw navigation redirects");
  });
}

run().catch(function (err) {
  console.error(err);
  process.exit(1);
});
