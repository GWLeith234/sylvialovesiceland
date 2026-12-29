/* News header leaderboard placement and wiring. Run: node js/header-ad.test.js */
var fs = require("fs");
var path = require("path");
var assert = require("assert");
var root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

var news = read("news.html");
var events = read("events.html");
var index = read("index.html");
var css = read("css/header-ad.css");
var js = read("js/header-ad.js");
var plan = read("js/ad-plan.js");
var buildNews = read("scripts/build-news.js");
var pageAds = read("css/page-ads.css");
var siteCss = read("css/site.css");

assert.ok(news.indexOf('class="has-takeover takeover-flora has-header-ad"') !== -1, "news.html body has has-header-ad");
assert.ok(news.indexOf('data-ad-plan="page"') !== -1, "news.html keeps data-ad-plan=page");
assert.ok(news.indexOf('href="css/header-ad.css"') !== -1, "news.html loads header-ad.css");
assert.ok(news.indexOf('css/page-ads.css') < news.indexOf('css/header-ad.css'), "header-ad.css follows page-ads.css");
assert.ok(news.indexOf('src="js/header-ad.js"') !== -1, "news.html loads header-ad.js");
assert.ok(/<script src="js\/header-ad\.js" defer><\/script>/.test(news), "header-ad.js is deferred");

var headerMatch = news.match(/<header class="site-hd">([\s\S]*?)<\/header>/);
assert.ok(headerMatch, "news.html has header.site-hd");
var header = headerMatch[1];
var barAt = header.indexOf('<div class="hd-bar">');
var adAt = header.indexOf('<div class="ad-lb-slot header-ad">');
var navAt = header.indexOf('<nav class="hd-nav">');
assert.ok(barAt !== -1 && adAt !== -1 && navAt !== -1, "header has masthead, header ad, and nav");
assert.ok(barAt < adAt && adAt < navAt, "header ad sits between .hd-bar and .hd-nav");
assert.ok(header.indexOf('aria-label="Advertisement 2"') !== -1, "moved slot keeps Advertisement 2");

var afterHeader = news.slice(news.indexOf("</header>"));
var regionAt = afterHeader.indexOf('<nav class="region-bar"');
var mainAt = afterHeader.indexOf('<main class="sheet">');
assert.ok(regionAt !== -1 && mainAt !== -1 && regionAt < mainAt, "region bar still precedes main");
var betweenRegionAndMain = afterHeader.slice(regionAt, mainAt);
assert.ok(betweenRegionAndMain.indexOf("ad-lb-slot") === -1, "no duplicate .ad-lb-slot below nav.region-bar");
assert.strictEqual((news.match(/class="ad-lb-slot header-ad"/g) || []).length, 1, "exactly one header-ad slot");
assert.strictEqual((news.match(/aria-label="Advertisement 2"/g) || []).length, 1, "Advertisement 2 is not duplicated");

assert.ok(events.indexOf("has-header-ad") === -1, "events.html is unchanged");
assert.ok(events.indexOf("header-ad") === -1, "events.html has no header-ad markup");
assert.ok(index.indexOf("has-header-ad") === -1, "index.html is unchanged");
assert.ok(index.indexOf('href="css/header-ad.css"') === -1, "index.html does not load header-ad.css");
assert.ok(siteCss.indexOf("has-header-ad") === -1, "shared site.css header rules stay untouched");
assert.ok(pageAds.indexOf("has-header-ad") === -1, "page-ads.css stays shared and unscoped to the news header ad");

assert.ok(css.indexOf("body.has-header-ad") !== -1, "CSS is scoped to body.has-header-ad");
assert.ok(css.indexOf("--header-ad-h: 171px") !== -1, "mobile band is 171px");
assert.ok(css.indexOf("--header-ad-h: 141px") !== -1, "desktop band is 141px");
assert.ok(css.indexOf("padding: 12px 0 16px") !== -1, "mobile band padding");
assert.ok(css.indexOf("padding: 8px 0 20px") !== -1, "desktop band padding");
assert.ok(css.indexOf("width: 375px") !== -1 && css.indexOf("height: 143px") !== -1, "mobile unit size");
assert.ok(css.indexOf("width: 970px") !== -1 && css.indexOf("height: 113px") !== -1, "desktop unit size");
assert.ok(css.indexOf("display: flex !important") !== -1, "header ad overrides the 1050px hide rule");
assert.ok(css.indexOf(".ap-t { display: block; }") !== -1, "desktop shows the 728x90 creative");
assert.ok(css.indexOf("padding-top: calc(var(--hd) + var(--header-ad-h) + var(--st-alert-h, 0px))") !== -1, "body reserves header plus ad");
assert.ok(css.indexOf("clip-path: inset(0 0 -300px 0)") !== -1, "search dropdown can paint below the taller header");
assert.ok(css.indexOf("pointer-events: none") !== -1, "collapsed header chrome does not steal clicks");

assert.ok(js.indexOf("(function () {") !== -1, "header-ad.js is an IIFE");
assert.ok(!/\bwindow\.[A-Za-z]/.test(js.replace(/window\.(scrollY|addEventListener)/g, "")), "header-ad.js sets no globals");
assert.ok(js.indexOf('{ passive: true }') !== -1, "scroll listener is passive");
assert.ok(js.indexOf("requestAnimationFrame") !== -1, "updates are rAF-coalesced");
assert.ok(js.indexOf('"resize"') !== -1 && js.indexOf('"pageshow"') !== -1, "resize and pageshow remeasure");
assert.ok(js.indexOf("getBoundingClientRect().height") !== -1, "offset uses the live ad height");
assert.ok(js.indexOf("--header-ad-scroll") !== -1, "scroll offset is written to the header");
assert.ok(js.indexOf('ad.style.pointerEvents') !== -1, "collapsed ad ignores pointer events");

assert.ok(plan.indexOf('.ad-lb-slot:not(.ad-skin-mobile) .ad-unit') !== -1, "ad-plan.js still fills non-skin leaderboard slots");
assert.ok(plan.indexOf('"728x90"') !== -1 && plan.indexOf('"300x120"') !== -1, "ad-plan.js still supplies desktop and phone creatives");
assert.ok(buildNews.indexOf("<!-- BUILD:NEWS -->") !== -1, "build-news.js rewrites only the marked news list");
assert.ok(buildNews.indexOf("header-ad") === -1, "build-news.js does not rewrite header ad markup");
assert.ok(buildNews.indexOf("ad-lb-slot") === -1, "build-news.js does not touch ad slots");

console.log("ok news header ad placement");
