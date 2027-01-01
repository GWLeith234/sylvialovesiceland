/* Story video facade, VideoObject JSON-LD, and catalog video slot.
   Run: node js/video-embed.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var http = require("http");
var assert = require("assert");
var spawnSync = require("child_process").spawnSync;

var root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

var css = read("css/video-embed.css");
var js = read("js/video-embed.js");
var buildNews = read("scripts/build-news.js");
var catalog = JSON.parse(read("data/articles.json"));
var home = JSON.parse(read("data/iceland-today.json"));
var index = read("index.html");

var STORIES = [
  ["article-2026-12-30-glodis-perla-sportsperson-of-the-year-2026.html", "Q-EU_UPqbY8", false],
  ["article-2026-12-30-yellow-snowstorm-warnings-four-regions-30-dec.html", "6kNXr3xyFC4", false],
  ["article-2026-12-30-siglufjardarvegur-olafsfjardarmuli-closed-avalanche-danger.html", "yF1FNbqtlEA", false],
  ["article-2026-12-30-reykjavik-events-30-dec-harpa-street-closures.html", "9m5fABa-OwE", false],
  ["article-2026-12-30-sylvia-sky-lagoon-saman-pass-transfer.html", "7rwynD8g7YA", true],
  ["article-2026-12-31-new-years-eve-bonfires-around-iceland.html", "P9EuEVTf6rg", false],
  ["article-2026-12-31-new-years-eve-weather-no-warnings-listed-capital.html", "FeM1Z_U18pI", false],
  ["article-2026-12-31-siglufjordur-roads-closed-avalanche-danger-holiday-road-service.html", "cUHrouYivWY", false],
  ["article-2026-12-31-reykjavik-new-years-eve-ten-bonfires-closures.html", "QfG0817PjbE", false],
  ["article-2026-12-31-sylvia-northern-lights-small-group-hot-cocoa.html", "yCI0KKZtAy0", true]
];

assert.ok(css.indexOf("aspect-ratio: 9 / 16") !== -1, "Shorts reserve a 9:16 media box");
assert.ok(css.indexOf("aspect-ratio: 16 / 9") !== -1, "episodes reserve a 16:9 media box");
assert.ok(css.indexOf(".article figure img") === -1, "video CSS does not restyle every article image");
assert.ok(css.indexOf("height: 280px") === -1, "video posters are not forced to the legacy 280px article image height");
assert.ok(css.indexOf("--yt-short: 280px") !== -1, "phone Shorts cap at 280px");
assert.ok(css.indexOf("max-width: 322px") !== -1, "desktop Shorts leave 320px of media inside the card borders");
assert.ok(css.indexOf("70svh") !== -1, "phone Shorts stay within 70svh");
assert.ok(css.indexOf(".yt-pair") !== -1, "partner tour pairing styles exist");
assert.ok(css.indexOf("grid-template-columns: 302px minmax(0, 1fr)") !== -1, "desktop pair keeps the Short on the left");
assert.ok(css.indexOf("#F28C28") === -1 && css.indexOf("#111122") === -1, "retired colours stay out of the video CSS");
assert.ok(css.indexOf("gradient") === -1 && css.indexOf("box-shadow") === -1, "video CSS uses solid colours only");
assert.ok(css.indexOf("\u2014") === -1 && css.indexOf("\u2013") === -1, "video CSS has no em or en dashes");

assert.ok(js.indexOf("youtube-nocookie.com/embed/") !== -1, "play injects the privacy enhanced embed");
assert.ok(js.indexOf("autoplay=1&rel=0&playsinline=1") !== -1, "embed URL matches the Sprint 1 activation query");
assert.ok(js.indexOf("iframe_api") === -1 && js.indexOf("youtube.com/iframe_api") === -1, "YouTube IFrame API stays unloaded");
assert.ok(js.indexOf("preconnect") === -1 && js.indexOf("prefetch") === -1, "no YouTube connection hints before play");
assert.ok(js.indexOf("/^[A-Za-z0-9_-]{11}$/") !== -1, "video ids are validated before activation");
assert.ok(js.indexOf("preventScroll: true") !== -1, "focus moves to the iframe without scrolling");
assert.ok(js.indexOf("textContent") === -1 || js.indexOf("innerHTML") === -1, "activation writes attributes, not HTML strings");
assert.ok(js.indexOf("innerHTML") === -1, "player markup is created with DOM methods");
assert.ok(js.indexOf("\u2014") === -1 && js.indexOf("\u2013") === -1, "video script has no em or en dashes");

assert.ok(buildNews.indexOf("videoOf") !== -1, "news build reads optional story video metadata");
assert.ok(buildNews.indexOf("VideoObject") !== -1, "news build emits VideoObject JSON-LD");
assert.ok(buildNews.indexOf('"9:16"') !== -1 && buildNews.indexOf('"16:9"') !== -1, "catalog records Short and episode aspects");

assert.strictEqual(home.youtubeId, "6LN5-f4ddgw", "homepage player pins the 1 January 2027 episode");
assert.strictEqual(home.episodeDate, "2027-01-01", "homepage episode date is 1 January 2027");
assert.ok(index.indexOf('id="iceland-shorts"') === -1, "Sprint 2 homepage Shorts strip stays out of this change");
assert.ok(index.indexOf("css/video-embed.css") === -1, "homepage does not load story video CSS in Sprint 1");

var rowsByHref = {};
(catalog.articles || []).forEach(function (row) { rowsByHref[row.href] = row; });

STORIES.forEach(function (item) {
  var file = item[0];
  var id = item[1];
  var pair = item[2];
  var html = read(file);
  assert.ok(html.indexOf('data-yt-id="' + id + '"') !== -1, file + " embeds " + id);
  assert.ok(html.indexOf('data-yt-kind="short"') !== -1, file + " marks the clip as a Short");
  assert.ok(html.indexOf("Watch on Iceland Today") !== -1, file + " uses the Iceland Today eyebrow");
  assert.ok(/<button type="button" class="yt-facade-play"/.test(html), file + " play control is a button");
  assert.ok(html.indexOf('loading="lazy"') !== -1, file + " poster is lazy");
  assert.ok(/<img src="https:\/\/i\.ytimg\.com\/vi\/[^"]+\/hqdefault\.jpg" width="480" height="360"/.test(html), file + " poster has reserved dimensions");
  assert.ok(html.indexOf("<iframe") === -1, file + " ships with zero iframes");
  assert.ok(!/<iframe\b[^>]*(youtube\.com\/embed|youtube-nocookie\.com\/embed)/.test(html), file + " has no initial YouTube embed");
  assert.ok(/href="css\/video-embed\.css(?:\?v=[0-9a-f]+)?"/.test(html), file + " loads video-embed.css");
  assert.ok(/<script src="js\/video-embed\.js(?:\?v=[0-9a-f]+)?" defer><\/script>/.test(html), file + " loads video-embed.js with defer");
  assert.ok(html.indexOf("css/dwell.css") < html.indexOf("css/video-embed.css"), file + " loads video CSS after existing stylesheets");
  assert.ok(html.indexOf('id="story-video"') !== -1, file + " anchors the story video");
  assert.ok(html.indexOf("<noscript>") !== -1 && html.indexOf("Watch on YouTube") !== -1, file + " keeps a no-JS YouTube link");
  assert.ok(html.indexOf("whatson.tourdesk.is") === -1, file + " does not use whatson.tourdesk.is");
  assert.ok(html.indexOf("\u2014") === -1 && html.indexOf("\u2013") === -1, file + " has no em or en dashes");

  var article = (html.match(/<article class="article">([\s\S]*?)<\/article>/) || [])[1] || "";
  var videoAt = article.indexOf('id="story-video"');
  var sourcesAt = article.indexOf('class="story-sources"');
  assert.ok(videoAt !== -1 && sourcesAt !== -1 && videoAt < sourcesAt, file + " places the video before sources");
  assert.ok(article.indexOf('class="rail"') === -1, file + " keeps the video out of the rail");

  var ld = html.match(/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema.org","@type":"VideoObject"[\s\S]*?\})<\/script>/);
  assert.ok(ld, file + " emits VideoObject JSON-LD");
  var videoLd = JSON.parse(ld[1]);
  assert.strictEqual(videoLd["@type"], "VideoObject", file + " JSON-LD type");
  assert.ok(videoLd.name, file + " VideoObject name");
  assert.ok(videoLd.description, file + " VideoObject description");
  assert.strictEqual(videoLd.thumbnailUrl, "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg", file + " VideoObject thumbnail");
  assert.ok(videoLd.uploadDate, file + " VideoObject uploadDate");
  assert.strictEqual(videoLd.embedUrl, "https://www.youtube-nocookie.com/embed/" + id, file + " VideoObject embedUrl");
  assert.strictEqual(videoLd.contentUrl, "https://www.youtube.com/watch?v=" + id, file + " VideoObject contentUrl");

  var row = rowsByHref[file];
  assert.ok(row && row.video, file + " catalog row has video metadata");
  assert.strictEqual(row.video.youtubeId, id, file + " catalog youtubeId");
  assert.strictEqual(row.video.aspect, "9:16", file + " catalog aspect");
  assert.ok(row.video.title, file + " catalog title");
  assert.ok(row.video.caption, file + " catalog caption");
  assert.ok(row.video.uploadDate, file + " catalog uploadDate");

  if (pair) {
    assert.ok(html.indexOf('class="yt-pair"') !== -1, file + " uses the partner tour pairing");
    assert.ok(html.indexOf("Our desk's pick") !== -1, file + " keeps the desk pick badge");
    assert.ok(html.indexOf("Partner link. Iceland365 may earn a commission if you book.") !== -1, file + " shows the partner disclosure");
    assert.ok(/href="https:\/\/gilsi\.tourdesk\.is\/[^"]+"[^>]*rel="noopener sponsored"/.test(html), file + " booking CTA uses gilsi.tourdesk.is");
    assert.ok(html.indexOf("View this tour") !== -1, file + " CTA label");
    var pairAt = article.indexOf('class="yt-pair"');
    var tourAt = article.indexOf('class="yt-tour"');
    assert.ok(pairAt !== -1 && tourAt > pairAt, file + " stacks the tour panel after the Short");
  } else {
    assert.ok(html.indexOf('class="yt-pair"') === -1, file + " stays a standalone Short");
  }
});

var withVideo = (catalog.articles || []).filter(function (row) { return row.video; });
assert.strictEqual(withVideo.length, 10, "only the ten backfilled stories declare video metadata");

function findChrome() {
  var candidates = [process.env.CHROME_PATH, "google-chrome", "google-chrome-stable", "chromium", "chromium-browser"].filter(Boolean);
  for (var i = 0; i < candidates.length; i++) {
    try {
      var r = spawnSync(candidates[i], ["--version"], { encoding: "utf8" });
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
    server.listen(0, "127.0.0.1", function () { resolve(server); });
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

async function withPage(chrome, port, url, width, height, fn) {
  var targets = await fetch("http://127.0.0.1:" + port + "/json/list").then(function (r) { return r.json(); });
  var pageTarget = targets.find(function (t) { return t.type === "page"; }) || targets[0];
  var client = cdp(pageTarget.webSocketDebuggerUrl);
  await client.open;
  await client.send("Page.enable");
  await client.send("Runtime.enable");
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: width, height: height, deviceScaleFactor: 1, mobile: width < 800
  });
  await client.send("Page.navigate", { url: url });
  await wait(1200);
  var result = await fn(client);
  client.close();
  return result;
}

async function evaluate(client, expression) {
  var out = await client.send("Runtime.evaluate", { expression: expression, returnByValue: true, awaitPromise: true });
  if (out.exceptionDetails) throw new Error(JSON.stringify(out.exceptionDetails));
  return out.result ? out.result.value : undefined;
}

async function runBrowserChecks() {
  var chrome = findChrome();
  if (!chrome) {
    console.log("skip browser checks: Chrome is not installed");
    return;
  }
  var server = await startServer();
  var port = server.address().port;
  var debugPort = 9223;
  var child = require("child_process").spawn(chrome, [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--remote-debugging-port=" + debugPort,
    "--user-data-dir=" + path.join(require("os").tmpdir(), "i365-video-embed-chrome")
  ], { stdio: "ignore" });
  try {
    var ready = false;
    for (var i = 0; i < 40; i++) {
      try {
        await fetch("http://127.0.0.1:" + debugPort + "/json/version");
        ready = true;
        break;
      } catch (e) {
        await wait(150);
      }
    }
    assert.ok(ready, "Chrome debugging port opened");

    var story = "http://127.0.0.1:" + port + "/article-2026-12-30-glodis-perla-sportsperson-of-the-year-2026.html";
    var pair = "http://127.0.0.1:" + port + "/article-2026-12-30-sylvia-sky-lagoon-saman-pass-transfer.html";
    var homeUrl = "http://127.0.0.1:" + port + "/index.html";

    var viewports = [
      [320, 640],
      [375, 812],
      [768, 1024],
      [1024, 768],
      [1280, 800],
      [1440, 900]
    ];

    for (var v = 0; v < viewports.length; v++) {
      var w = viewports[v][0];
      var h = viewports[v][1];
      var metrics = await withPage(chrome, debugPort, story, w, h, async function (client) {
        return evaluate(client, `(() => {
          var media = document.querySelector('.yt-facade-media');
          var img = document.querySelector('.yt-facade-play img');
          var iframes = document.querySelectorAll('iframe[src*="youtube"], iframe[src*="youtube-nocookie"]').length;
          var cs = media ? getComputedStyle(media) : null;
          return {
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            iframes: iframes,
            ratio: cs ? cs.aspectRatio : "",
            mediaH: media ? media.getBoundingClientRect().height : 0,
            imgH: img ? img.getBoundingClientRect().height : 0,
            shortW: document.querySelector('.yt-facade') ? document.querySelector('.yt-facade').getBoundingClientRect().width : 0
          };
        })()`);
      });
      assert.ok(metrics.overflow <= 0, "story has no horizontal overflow at " + w + "px, got " + metrics.overflow);
      assert.strictEqual(metrics.iframes, 0, "no YouTube iframe before play at " + w + "px");
      assert.ok(String(metrics.ratio).replace(/\s/g, "") === "9/16" || String(metrics.ratio).indexOf("0.562") === 0, "Short aspect-ratio at " + w + "px is " + metrics.ratio);
      assert.ok(Math.abs(metrics.mediaH - metrics.imgH) < 2, "poster fills the media box at " + w + "px");
      if (w <= 375) assert.ok(metrics.shortW <= 282, "phone Short stays capped at " + w + "px, width " + metrics.shortW);
    }

    var play = await withPage(chrome, debugPort, story, 1280, 800, async function (client) {
      var before = await evaluate(client, `(() => {
        var media = document.querySelector('.yt-facade-media');
        var r = media.getBoundingClientRect();
        return { w: r.width, h: r.height, iframes: document.querySelectorAll('iframe[src*="youtube"]').length };
      })()`);
      await evaluate(client, `document.querySelector('.yt-facade-play').click()`);
      await wait(200);
      var after = await evaluate(client, `(() => {
        var media = document.querySelector('.yt-facade-media');
        var iframe = media && media.querySelector('iframe');
        var r = media.getBoundingClientRect();
        return {
          w: r.width,
          h: r.height,
          iframes: document.querySelectorAll('iframe[src*="youtube-nocookie.com"]').length,
          src: iframe ? iframe.getAttribute('src') : "",
          title: iframe ? iframe.getAttribute('title') : ""
        };
      })()`);
      return { before: before, after: after };
    });
    assert.strictEqual(play.before.iframes, 0, "desktop story starts with no YouTube iframe");
    assert.strictEqual(play.after.iframes, 1, "click injects exactly one nocookie iframe");
    assert.strictEqual(play.after.src, "https://www.youtube-nocookie.com/embed/Q-EU_UPqbY8?autoplay=1&rel=0&playsinline=1", "embed URL is exact");
    assert.ok(play.after.title, "iframe title is nonempty");
    assert.ok(Math.abs(play.after.w - play.before.w) < 1 && Math.abs(play.after.h - play.before.h) < 1, "activation does not resize the media box");

    var pairMetrics = await withPage(chrome, debugPort, pair, 375, 812, async function (client) {
      return evaluate(client, `(() => {
        var pair = document.querySelector('.yt-pair');
        var tour = document.querySelector('.yt-tour');
        var short = document.querySelector('.yt-facade');
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          pairDisplay: pair ? getComputedStyle(pair).display : "",
          tourTop: tour ? tour.getBoundingClientRect().top : 0,
          shortBottom: short ? short.getBoundingClientRect().bottom : 0,
          ctaH: document.querySelector('.yt-tour a.book-adj') ? document.querySelector('.yt-tour a.book-adj').getBoundingClientRect().height : 0
        };
      })()`);
    });
    assert.ok(pairMetrics.overflow <= 0, "partner story has no horizontal overflow at 375px");
    assert.ok(pairMetrics.tourTop >= pairMetrics.shortBottom - 1, "phone pair stacks the tour under the Short");
    assert.ok(pairMetrics.ctaH >= 44, "booking CTA is at least 44px tall");

    var homeMetrics = await withPage(chrome, debugPort, homeUrl, 375, 812, async function (client) {
      return evaluate(client, `(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        shorts: document.querySelectorAll('#iceland-shorts').length,
        iframes: document.querySelectorAll('iframe[src*="youtube"], iframe[src*="youtube-nocookie"]').length
      }))()`);
    });
    assert.ok(homeMetrics.overflow <= 0, "homepage has no horizontal overflow at 375px");
    assert.strictEqual(homeMetrics.shorts, 0, "homepage Shorts strip is not part of Sprint 1");
    assert.strictEqual(homeMetrics.iframes, 0, "homepage player stays a facade before play");
  } finally {
    try { child.kill("SIGKILL"); } catch (e) {}
    server.close();
    try { fs.rmSync(path.join(require("os").tmpdir(), "i365-video-embed-chrome"), { recursive: true, force: true }); } catch (e) {}
  }
}

runBrowserChecks().then(function () {
  console.log("ok video embed, VideoObject JSON-LD, and story backfill");
}).catch(function (err) {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
