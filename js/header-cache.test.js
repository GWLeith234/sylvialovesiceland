/* Header layout, content-hash URLs, and 12-viewport nav-tools checks.
 * Run: node js/header-cache.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var http = require("http");
var assert = require("assert");
var spawn = require("child_process").spawn;
var assets = require("../scripts/asset-version");

var root = path.join(__dirname, "..");
var VIEWPORTS = [1920, 1600, 1440, 1366, 1280, 1200, 1100, 1024, 960, 768, 375, 320];

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function walkHtml(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
    if (ent.name === ".git" || ent.name === "node_modules" || ent.name === "img" || ent.name === "fonts" || ent.name === "data") return;
    var abs = path.join(dir, ent.name);
    if (ent.isDirectory()) walkHtml(abs, out);
    else if (ent.name.endsWith(".html")) out.push(abs);
  });
}

var htmlFiles = [];
walkHtml(root, htmlFiles);
assert.ok(htmlFiles.length > 100, "found site HTML");

htmlFiles.forEach(function (abs) {
  var html = fs.readFileSync(abs, "utf8");
  var problems = assets.collectMismatches(html, abs);
  assert.strictEqual(problems.length, 0, path.relative(root, abs) + " hash mismatch: " + problems[0]);
  assert.ok(html.indexOf("pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=") !== -1 || html.indexOf("adsbygoogle") === -1, path.relative(root, abs) + " keeps the AdSense URL");
  assert.ok(!/pagead2\.googlesyndication\.com[^"']*\?v=/.test(html), path.relative(root, abs) + " does not hash the AdSense script");
});

var pwa = read("js/pwa.js");
assert.ok(pwa.indexOf('new URL("sw.js", base)') !== -1, "service worker registration stays unversioned");
assert.ok(read("js/site.js").indexOf("appendChild(tools)") === -1, "site.js does not reparent .nav-tools");
assert.ok(read("css/site.css").indexOf("flex-wrap: nowrap") !== -1, "nav tools stay on one row in CSS");
console.log("ok content hashes on " + htmlFiles.length + " HTML pages");

function findChrome() {
  var candidates = [
    process.env.CHROME_PATH,
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser"
  ].filter(Boolean);
  for (var i = 0; i < candidates.length; i++) {
    try {
      var r = require("child_process").spawnSync(candidates[i], ["--version"], { encoding: "utf8" });
      if (r.status === 0) return candidates[i];
    } catch (e) {}
  }
  return "";
}

function contentType(file) {
  if (file.endsWith(".html")) return "text/html; charset=utf-8";
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  if (file.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (file.endsWith(".svg")) return "image/svg+xml";
  if (file.endsWith(".json") || file.endsWith(".webmanifest")) return "application/json";
  if (file.endsWith(".png")) return "image/png";
  if (file.endsWith(".jpg") || file.endsWith(".jpeg")) return "image/jpeg";
  if (file.endsWith(".webp")) return "image/webp";
  if (file.endsWith(".woff2")) return "font/woff2";
  return "application/octet-stream";
}

function startServer() {
  return new Promise(function (resolve) {
    var server = http.createServer(function (req, res) {
      var urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      if (urlPath === "/") urlPath = "/index.html";
      var abs = path.normalize(path.join(root, urlPath));
      if (abs.indexOf(root) !== 0) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) abs = path.join(abs, "index.html");
      fs.readFile(abs, function (err, buf) {
        if (err) {
          res.writeHead(404);
          res.end("not found");
          return;
        }
        res.writeHead(200, { "Content-Type": contentType(abs), "Cache-Control": "no-store" });
        res.end(buf);
      });
    });
    server.listen(0, "127.0.0.1", function () {
      resolve(server);
    });
  });
}

function getJson(url) {
  return new Promise(function (resolve, reject) {
    http.get(url, function (res) {
      var body = "";
      res.on("data", function (c) { body += c; });
      res.on("end", function () {
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    }).on("error", reject);
  });
}

function wait(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function cdp(wsUrl) {
  var nextId = 0;
  var pending = {};
  var ws = new WebSocket(wsUrl);
  var open = new Promise(function (resolve, reject) {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });
  ws.addEventListener("message", function (ev) {
    var msg = JSON.parse(ev.data);
    if (msg.id && pending[msg.id]) {
      pending[msg.id](msg);
      delete pending[msg.id];
    }
  });
  function send(method, params) {
    var id = ++nextId;
    return open.then(function () {
      return new Promise(function (resolve, reject) {
        pending[id] = function (msg) {
          if (msg.error) reject(new Error(method + ": " + JSON.stringify(msg.error)));
          else resolve(msg.result || {});
        };
        ws.send(JSON.stringify({ id: id, method: method, params: params || {} }));
      });
    });
  }
  function close() { try { ws.close(); } catch (e) {} }
  return { send: send, close: close, open: open };
}

var MEASURE = `(() => {
  function rect(el) {
    if (!el) return null;
    var r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
  }
  var tools = document.querySelector(".nav-tools");
  var nav = document.querySelector(".hd-nav");
  var inner = document.querySelector(".hd-nav .inner");
  var chips = document.querySelector(".zs-chips:not([hidden])") || document.querySelector(".region-bar") || document.querySelector("main");
  var kids = tools ? Array.prototype.slice.call(tools.children).filter(function (el) {
    var s = getComputedStyle(el);
    return s.display !== "none" && s.visibility !== "hidden" && el.getBoundingClientRect().width > 0;
  }) : [];
  var centers = kids.map(function (el) {
    var r = el.getBoundingClientRect();
    return (r.top + r.bottom) / 2;
  });
  var minC = centers.length ? Math.min.apply(null, centers) : 0;
  var maxC = centers.length ? Math.max.apply(null, centers) : 0;
  var maxH = kids.reduce(function (h, el) { return Math.max(h, el.getBoundingClientRect().height); }, 0);
  return {
    tools: rect(tools),
    nav: rect(nav),
    inner: rect(inner),
    chips: rect(chips),
    childCount: kids.length,
    rowSpread: maxC - minC,
    tallestChild: maxH,
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    viewport: document.documentElement.clientWidth,
    viewportH: document.documentElement.clientHeight
  };
})()`;

var MOBILE_NAV = `(() => {
  var tools = document.querySelector(".nav-tools");
  var inner = document.querySelector(".hd-nav .inner");
  var tr = tools.getBoundingClientRect();
  var vw = document.documentElement.clientWidth;
  var links = Array.prototype.slice.call(document.querySelectorAll(".hd-nav .inner > a"));
  var peekRight = [];
  var clipped = [];
  var whole = [];
  var badTaps = [];
  links.forEach(function (a) {
    var r = a.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    var visLeft = Math.max(r.left, 0);
    var visRight = Math.min(r.right, vw, tr.left);
    if (r.left < tr.left - 0.5 && r.right > 0.5) {
      if (r.left >= -0.5 && r.right <= tr.left + 0.5) whole.push(a.textContent.trim());
      else clipped.push(a.textContent.trim());
    }
    if (visRight - Math.max(r.left, 0) <= 0.5) return;
    if (Math.min(r.right, vw) > tr.right + 0.5) peekRight.push(a.textContent.trim());
    var tapLeft = visLeft;
    var tapRight = Math.min(visRight, tr.left);
    if (tapRight - tapLeft < 4) return;
    var x = (tapLeft + tapRight) / 2;
    var y = (Math.max(r.top, tr.top) + Math.min(r.bottom, tr.bottom)) / 2;
    var hit = document.elementFromPoint(x, y);
    if (!hit || (hit !== a && !a.contains(hit))) badTaps.push(a.textContent.trim());
    if (hit && tools.contains(hit)) badTaps.push(a.textContent.trim() + " hit tools");
  });
  var before = inner.scrollLeft;
  var prevBehavior = inner.style.scrollBehavior;
  inner.style.scrollBehavior = "auto";
  inner.scrollLeft = inner.scrollWidth;
  var book = inner.querySelector('a[href$="#book"]');
  var bookRect = book ? book.getBoundingClientRect() : null;
  var toolsAfter = tools.getBoundingClientRect();
  var bookVisible = !!(bookRect && bookRect.left >= -1 && bookRect.right <= toolsAfter.left + 1);
  inner.scrollLeft = before;
  inner.style.scrollBehavior = prevBehavior;
  return {
    toolsRight: tr.right,
    toolsLeft: tr.left,
    viewport: vw,
    peekRight: peekRight,
    clipped: clipped,
    whole: whole,
    badTaps: badTaps,
    scrolled: inner.scrollWidth > inner.clientWidth + 1,
    bookReachable: bookVisible || (bookRect && bookRect.right <= tr.left + 1)
  };
})()`;

function assertLayout(label, m) {
  if (m.viewport <= 990) {
    assert.ok(m.overflowX <= 1, label + " has zero horizontal overflow (" + m.overflowX + ")");
    return;
  }
  assert.ok(m.tools && m.nav && m.inner, label + " has header tools");
  assert.ok(m.childCount >= 1, label + " shows the header tools");
  if (m.viewport > 430) assert.ok(m.childCount >= 2, label + " shows search and weather tools");
  assert.ok(m.rowSpread <= 4, label + " .nav-tools stays on one row (center spread " + m.rowSpread + ")");
  assert.ok(m.tools.height <= Math.max(m.nav.height, m.tallestChild) + 2, label + " .nav-tools stays inside the nav row");
  assert.ok(m.overflowX <= 1, label + " has zero horizontal overflow (" + m.overflowX + ")");
  if (m.chips && m.chips.height > 0) {
    var overlap = !(m.tools.bottom <= m.chips.top + 0.5 || m.tools.top >= m.chips.bottom - 0.5 || m.tools.right <= m.chips.left || m.tools.left >= m.chips.right);
    assert.ok(!overlap, label + " .nav-tools does not overlap .zs-chips / main");
    assert.ok(m.tools.bottom <= m.chips.top + 1, label + " .nav-tools sits fully above the region chips / main");
  }
  if (m.viewport >= 1280) {
    assert.ok(m.inner.width <= 1280 + 2, label + " desktop nav column stays at the header width (" + m.inner.width + ")");
    var leftGap = m.inner.left;
    var rightGap = m.viewport - m.inner.right;
    assert.ok(Math.abs(leftGap - rightGap) <= 3, label + " desktop nav column is centered");
  }
}

async function runBrowser() {
  var chrome = findChrome();
  assert.ok(chrome, "Chrome is available for the 12-viewport header check");
  var server = await startServer();
  var port = server.address().port;
  var userDir = fs.mkdtempSync(path.join(require("os").tmpdir(), "i365-chrome-"));
  var chromeLog = "";
  var child = spawn(chrome, [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--remote-debugging-address=127.0.0.1",
    "--remote-debugging-port=0",
    "--user-data-dir=" + userDir,
    "about:blank"
  ], { stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", function (chunk) { chromeLog += chunk; });
  child.stderr.on("data", function (chunk) { chromeLog += chunk; });

  var debugPort = 0;
  var version = null;
  for (var i = 0; i < 80; i++) {
    var found = /(?:127\.0\.0\.1|localhost|\[::1\]):(\d+)/.exec(chromeLog);
    if (found) debugPort = parseInt(found[1], 10);
    if (debugPort) {
      try {
        version = await getJson("http://127.0.0.1:" + debugPort + "/json/version");
        if (version && version.webSocketDebuggerUrl) break;
      } catch (e1) {
        try {
          version = await getJson("http://localhost:" + debugPort + "/json/version");
          if (version && version.webSocketDebuggerUrl) break;
        } catch (e2) {}
      }
    }
    await wait(250);
  }
  assert.ok(version && version.webSocketDebuggerUrl, "Chrome DevTools is reachable" + (chromeLog ? " (" + chromeLog.trim().split("\n").slice(-3).join(" | ") + ")" : ""));

  async function measure(pagePath, width) {
    var targets = await getJson("http://127.0.0.1:" + debugPort + "/json/list");
    var pageTarget = targets.filter(function (t) { return t.type === "page"; })[0];
    assert.ok(pageTarget && pageTarget.webSocketDebuggerUrl, "Chrome page target");
    var client = cdp(pageTarget.webSocketDebuggerUrl);
    await client.open;
    await client.send("Page.enable");
    await client.send("Runtime.enable");
    var height = width === 375 ? 812 : width === 320 ? 640 : 900;
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: width,
      height: height,
      deviceScaleFactor: 1,
      mobile: width <= 768
    });
    await client.send("Page.navigate", { url: "http://127.0.0.1:" + port + pagePath });
    await wait(900);
    var result = await client.send("Runtime.evaluate", { expression: MEASURE, returnByValue: true });
    var mobile = null;
    if (width === 375 || width === 320) {
      var mobileResult = await client.send("Runtime.evaluate", { expression: MOBILE_NAV, returnByValue: true });
      mobile = mobileResult.result && mobileResult.result.value;
    }
    client.close();
    var value = result.result && result.result.value;
    if (value) value.mobile = mobile;
    return value;
  }

  function assertMobileNav(label, m) {
    assert.ok(m && m.mobile, label + " collected mobile nav metrics");
    var nav = m.mobile;
    assert.ok(nav.toolsRight >= nav.viewport - 2, label + " .nav-tools reaches the right edge (" + nav.toolsRight + " vs " + nav.viewport + ")");
    assert.strictEqual(nav.peekRight.length, 0, label + " no nav link peeks to the right of .nav-tools: " + nav.peekRight.join(", "));
    assert.strictEqual(nav.clipped.length, 0, label + " initial load shows only whole nav labels: " + nav.clipped.join(", "));
    if (nav.viewport >= 375) {
      assert.ok(nav.whole.indexOf("Directory") !== -1, label + " Directory is fully visible beside search");
      assert.ok(nav.whole.indexOf("Book today") === -1, label + " Book today stays off the initial row");
    } else {
      assert.ok(nav.whole.indexOf("Roads") !== -1, label + " Roads is fully visible beside search");
      assert.ok(nav.whole.indexOf("Directory") === -1, label + " Directory stays off the initial row");
    }
    assert.strictEqual(nav.badTaps.length, 0, label + " visible nav links stay tappable: " + nav.badTaps.join(", "));
    assert.ok(nav.bookReachable, label + " Book today can scroll into view beside .nav-tools");
  }

  try {
    var mobilePages = ["/index.html", "/news.html", "/events.html", "/region-reykjavik.html", "/directory/"];
    for (var v = 0; v < VIEWPORTS.length; v++) {
      var width = VIEWPORTS[v];
      var home = await measure("/index.html", width);
      assertLayout("index.html @" + width, home);
      var news = await measure("/news.html", width);
      assertLayout("news.html @" + width, news);
      if (width === 375 || width === 320) {
        /* Mobile P0 header keeps Book tours and Search in the compact bar; the old scrolling nav row is closed until Menu. */
        for (var p = 0; p < mobilePages.length; p++) {
          if (mobilePages[p] === "/index.html" || mobilePages[p] === "/news.html") continue;
          var extra = await measure(mobilePages[p], width);
          assertLayout(mobilePages[p] + " @" + width, extra);
        }
      }
    }
    console.log("ok 12-viewport nav-tools layout");
  } finally {
    child.kill("SIGKILL");
    server.close();
    try { fs.rmSync(userDir, { recursive: true, force: true }); } catch (e) {}
  }
}

runBrowser().catch(function (err) {
  console.error(err);
  process.exit(1);
});
