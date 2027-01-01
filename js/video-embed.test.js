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

var HOME_SHORTS = [
  ["O5XYxJGw3_8", "7 Iceland Road Sections Closed on New Year's Day", "roads.html"],
  ["ExBJRg259Go", "2 Yellow Wind Warnings in Iceland Until 16:00 GMT", "practical.html"],
  ["530PSh4mBO4", "East Iceland Regional Buses Launch New 2027 Route Network", "roads.html"],
  ["CwY6WMRWSvw", "New Year's Day in Reykjavík: Hallgrímskirkja &amp; Harpa Times", "events.html"],
  ["yCI0KKZtAy0", "Northern Lights Small Group Tour With Hot Cocoa", "article-2026-12-31-sylvia-northern-lights-small-group-hot-cocoa.html"]
];

assert.ok(Array.isArray(home.shorts) && home.shorts.length === 5, "iceland-today.json lists the five homepage Shorts");
HOME_SHORTS.forEach(function (item, i) {
  assert.strictEqual(home.shorts[i].youtubeId, item[0], "catalog Short " + item[0]);
  assert.strictEqual(home.shorts[i].title, item[1].replace(/&amp;/g, "&"), "catalog Short title " + item[0]);
});
assert.ok(home.tourdeskShorts && home.tourdeskShorts.length === 3, "catalog records the Tourdesk conversion Shorts");
assert.strictEqual(home.tourdeskShorts[0].youtubeId, "yCI0KKZtAy0", "Tourdesk catalog keeps the northern lights Short");
assert.strictEqual(home.tourdeskShorts[1].youtubeId, "7rwynD8g7YA", "Tourdesk catalog keeps the Sky Lagoon Short");
assert.strictEqual(home.tourdeskShorts[2].youtubeId, "l7sXjHHkpiY", "Tourdesk catalog keeps the Ask Sylvia brand spot");

assert.ok(css.indexOf(".shorts-rail") !== -1, "homepage Shorts rail styles exist");
assert.ok(css.indexOf("--shorts-w: 220px") !== -1, "desktop Shorts cards are 220px");
assert.ok(css.indexOf("--shorts-w: 184px") !== -1, "phone Shorts cards are 184px");
assert.ok(css.indexOf("--shorts-w: 168px") !== -1, "narrow phone Shorts cards are 168px");
assert.ok(css.indexOf(".shorts-dialog") !== -1, "modal player styles exist");
assert.ok(!/\.shorts-dialog\s*\{[^}]*display\s*:/.test(css), "closed dialog is not forced visible with a display rule");
assert.ok(css.indexOf("scroll-snap-type: x mandatory") !== -1, "Shorts rail uses snap scrolling");

assert.ok(js.indexOf("shorts-dialog") !== -1, "homepage Shorts open the modal player");
assert.ok(js.indexOf("showModal") !== -1, "modal uses the native dialog");
assert.ok(js.indexOf("youtube-nocookie.com/embed/") !== -1, "modal reuses the privacy enhanced embed");

assert.ok(index.indexOf('id="iceland-shorts"') !== -1, "homepage includes the Iceland Today Shorts strip");
assert.ok(index.indexOf('id="shorts-dialog"') !== -1, "homepage includes the Shorts modal");
assert.ok(/href="css\/video-embed\.css(?:\?v=[0-9a-f]+)?"/.test(index), "homepage loads video-embed.css");
assert.ok(/<script src="js\/video-embed\.js(?:\?v=[0-9a-f]+)?" defer><\/script>/.test(index), "homepage loads video-embed.js with defer");
assert.ok(index.indexOf("css/dwell.css") < index.indexOf("css/video-embed.css"), "homepage loads video CSS after existing stylesheets");
assert.ok(index.indexOf('id="zone-home"') < index.indexOf('id="iceland-shorts"'), "Shorts strip follows the homepage zone");
assert.ok(index.indexOf('id="iceland-shorts"') < index.indexOf('class="util-strip"'), "Shorts strip sits before the travel conditions strip");
assert.ok(index.indexOf("<iframe") === -1 || !/<iframe\b[^>]*(youtube\.com\/embed|youtube-nocookie\.com\/embed)/.test(index), "homepage ships with zero YouTube iframes");
assert.ok(index.indexOf("whatson.tourdesk.is") === -1, "homepage does not use whatson.tourdesk.is");
assert.ok(index.indexOf("\u2014") === -1 && index.indexOf("\u2013") === -1, "homepage has no em or en dashes");

var shortsAt = index.indexOf('id="iceland-shorts"');
var shortsHtml = index.slice(shortsAt, index.indexOf('class="util-strip"'));
HOME_SHORTS.forEach(function (item) {
  assert.ok(shortsHtml.indexOf('data-yt-id="' + item[0] + '"') !== -1, "strip includes " + item[0]);
  assert.ok(shortsHtml.indexOf(item[1]) !== -1, "strip titles " + item[0]);
  assert.ok(shortsHtml.indexOf('href="' + item[2] + '"') !== -1, "strip taps through for " + item[0]);
  assert.ok(shortsHtml.indexOf("img/video/short-" + item[0] + ".webp") !== -1, "strip uses a local poster for " + item[0]);
});
assert.ok(shortsHtml.indexOf("Our desk's pick") !== -1, "partner Short shows the desk pick badge");
assert.ok(shortsHtml.indexOf("Partner link") !== -1, "partner Short shows the Partner link disclosure");
assert.ok(/href="https:\/\/gilsi\.tourdesk\.is\/[^"]+"[^>]*rel="noopener sponsored"/.test(shortsHtml), "partner Short booking stays on gilsi.tourdesk.is");
assert.ok((shortsHtml.match(/class="shorts-card"/g) || []).length === 5, "strip ships five static Shorts cards");
assert.ok(shortsHtml.indexOf('loading="lazy"') !== -1, "strip posters are lazy");
assert.ok(/width="450" height="800"/.test(shortsHtml), "strip posters reserve 9:16 dimensions");

var bookHtml = index.slice(index.indexOf('id="book-tours"'), index.indexOf('id="book-fallback"'));
assert.ok(bookHtml.indexOf('data-yt-id="yCI0KKZtAy0"') !== -1, "Book today pairs the northern lights Short");
assert.ok(bookHtml.indexOf('data-yt-id="7rwynD8g7YA"') !== -1, "Book today pairs the Sky Lagoon Short");
assert.ok(bookHtml.indexOf('data-yt-id="l7sXjHHkpiY"') !== -1, "Book today includes the Ask Sylvia brand spot");
assert.ok(bookHtml.indexOf("Our desk's pick") !== -1, "Book today keeps the desk pick badge");
assert.ok(bookHtml.indexOf("Partner link. Iceland365 may earn a commission if you book.") !== -1, "Book today keeps the partner disclosure");
assert.ok(/href="https:\/\/gilsi\.tourdesk\.is\/Tour\/Item\/349969\/1\/northern-lights-small-group-tour-with-hot-cocoa-free-photos[^"]*"/.test(bookHtml), "Book today northern lights CTA stays on gilsi.tourdesk.is");
assert.ok(/href="https:\/\/gilsi\.tourdesk\.is\/Tour\/Item\/17\/37\/sky-lagoon-saman-pass-with-transfer-hotel-pickup[^"]*"/.test(bookHtml), "Book today Sky Lagoon CTA stays on gilsi.tourdesk.is");
assert.ok(bookHtml.indexOf('rel="noopener sponsored"') !== -1, "Book today booking links stay sponsored");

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

    var homeViewports = [
      [320, 640],
      [375, 812],
      [768, 1024],
      [1280, 800],
      [1440, 900]
    ];
    for (var hv = 0; hv < homeViewports.length; hv++) {
      var hw = homeViewports[hv][0];
      var hh = homeViewports[hv][1];
      var homeMetrics = await withPage(chrome, debugPort, homeUrl, hw, hh, async function (client) {
        return evaluate(client, `(() => {
          var rail = document.querySelector('#iceland-shorts-rail');
          var card = document.querySelector('.shorts-card');
          var media = document.querySelector('.shorts-card .shorts-media');
          var title = document.querySelector('.shorts-title');
          return {
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            shorts: document.querySelectorAll('#iceland-shorts').length,
            cards: document.querySelectorAll('.shorts-card').length,
            iframes: document.querySelectorAll('iframe[src*="youtube"], iframe[src*="youtube-nocookie"]').length,
            cardW: card ? Math.round(card.getBoundingClientRect().width) : 0,
            ratio: media ? getComputedStyle(media).aspectRatio : "",
            titleH: title ? title.getBoundingClientRect().height : 0,
            railScroll: rail ? rail.scrollWidth - rail.clientWidth : 0
          };
        })()`);
      });
      assert.ok(homeMetrics.overflow <= 0, "homepage has no horizontal overflow at " + hw + "px, got " + homeMetrics.overflow);
      assert.strictEqual(homeMetrics.shorts, 1, "homepage Shorts strip is present at " + hw + "px");
      assert.strictEqual(homeMetrics.cards, 5, "homepage ships five Shorts cards at " + hw + "px");
      assert.strictEqual(homeMetrics.iframes, 0, "homepage player stays a facade before play at " + hw + "px");
      assert.ok(String(homeMetrics.ratio).replace(/\s/g, "") === "9/16" || String(homeMetrics.ratio).indexOf("0.562") === 0, "homepage Short aspect-ratio at " + hw + "px is " + homeMetrics.ratio);
      assert.ok(homeMetrics.titleH <= 42, "Short titles stay within two lines at " + hw + "px");
      if (hw >= 768) assert.strictEqual(homeMetrics.cardW, 220, "desktop Shorts cards are 220px at " + hw + "px");
      if (hw === 375) assert.strictEqual(homeMetrics.cardW, 184, "phone Shorts cards are 184px");
      if (hw === 320) assert.strictEqual(homeMetrics.cardW, 168, "narrow phone Shorts cards are 168px");
      assert.ok(homeMetrics.railScroll > 0, "only the Shorts rail scrolls horizontally at " + hw + "px");
    }

    var modal = await withPage(chrome, debugPort, homeUrl, 1280, 800, async function (client) {
      var before = await evaluate(client, `(() => ({
        iframes: document.querySelectorAll('iframe[src*="youtube"], iframe[src*="youtube-nocookie"]').length,
        dialogs: document.querySelectorAll('#shorts-dialog').length
      }))()`);
      await evaluate(client, `document.querySelector('.shorts-card .yt-facade-play').click()`);
      await wait(250);
      var open = await evaluate(client, `(() => {
        var dialog = document.querySelector('#shorts-dialog');
        var iframe = dialog && dialog.querySelector('iframe');
        var media = dialog && dialog.querySelector('.shorts-media');
        return {
          open: !!(dialog && dialog.open),
          iframes: document.querySelectorAll('iframe[src*="youtube-nocookie.com"]').length,
          src: iframe ? iframe.getAttribute('src') : "",
          title: iframe ? iframe.getAttribute('title') : "",
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          ratio: media ? getComputedStyle(media).aspectRatio : "",
          closeLabel: dialog && dialog.querySelector('.shorts-close') ? dialog.querySelector('.shorts-close').getAttribute('aria-label') : ""
        };
      })()`);
      await evaluate(client, `document.querySelector('.shorts-close').click()`);
      await wait(150);
      var closed = await evaluate(client, `(() => ({
        open: !!(document.querySelector('#shorts-dialog') && document.querySelector('#shorts-dialog').open),
        iframes: document.querySelectorAll('iframe[src*="youtube-nocookie.com"]').length,
        overflowHidden: document.documentElement.style.overflow
      }))()`);
      return { before: before, open: open, closed: closed };
    });
    assert.strictEqual(modal.before.iframes, 0, "homepage starts with no YouTube iframe");
    assert.strictEqual(modal.before.dialogs, 1, "homepage has one Shorts dialog");
    assert.ok(modal.open.open, "clicking a Short opens the modal");
    assert.strictEqual(modal.open.iframes, 1, "modal injects exactly one nocookie iframe");
    assert.strictEqual(modal.open.src, "https://www.youtube-nocookie.com/embed/O5XYxJGw3_8?autoplay=1&rel=0&playsinline=1", "modal embed URL is exact");
    assert.ok(modal.open.title, "modal iframe title is nonempty");
    assert.ok(modal.open.overflow <= 0, "open modal does not cause homepage overflow");
    assert.ok(String(modal.open.ratio).replace(/\s/g, "") === "9/16" || String(modal.open.ratio).indexOf("0.562") === 0, "modal media stays 9:16");
    assert.strictEqual(modal.open.closeLabel, "Close video", "close control is named Close video");
    assert.ok(!modal.closed.open, "close button dismisses the modal");
    assert.strictEqual(modal.closed.iframes, 0, "closing the modal removes the iframe");

    var inline = await withPage(chrome, debugPort, homeUrl, 375, 812, async function (client) {
      await evaluate(client, `document.querySelector('#home-tourdesk .yt-facade-play').click()`);
      await wait(200);
      return evaluate(client, `(() => {
        var media = document.querySelector('#home-tourdesk .yt-facade-media');
        var iframe = media && media.querySelector('iframe');
        return {
          iframes: document.querySelectorAll('iframe[src*="youtube-nocookie.com"]').length,
          src: iframe ? iframe.getAttribute('src') : "",
          overflow: document.documentElement.scrollWidth - window.innerWidth
        };
      })()`);
    });
    assert.strictEqual(inline.iframes, 1, "Book today facade injects one nocookie iframe");
    assert.strictEqual(inline.src, "https://www.youtube-nocookie.com/embed/yCI0KKZtAy0?autoplay=1&rel=0&playsinline=1", "Book today embed URL is exact");
    assert.ok(inline.overflow <= 0, "Book today playback does not cause homepage overflow");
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
