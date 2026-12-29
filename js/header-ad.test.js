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
assert.ok(/href="css\/header-ad\.css(?:\?v=[0-9a-f]+)?"/.test(news), "news.html loads header-ad.css");
assert.ok(news.indexOf('css/page-ads.css') < news.indexOf('css/header-ad.css'), "header-ad.css follows page-ads.css");
assert.ok(/src="js\/header-ad\.js(?:\?v=[0-9a-f]+)?"/.test(news), "news.html loads header-ad.js");
assert.ok(/<script src="js\/header-ad\.js(?:\?v=[0-9a-f]+)?" defer><\/script>/.test(news), "header-ad.js is deferred");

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

assert.ok(events.indexOf("has-header-ad") !== -1, "events.html rolled out has-header-ad");
assert.ok(events.indexOf('class="ad-lb-slot header-ad"') !== -1, "events.html has the header-ad slot");
assert.ok(index.indexOf("has-header-ad") === -1, "index.html is unchanged");
assert.ok(index.indexOf("css/header-ad.css") === -1, "index.html does not load header-ad.css");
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
assert.ok(!/\bwindow\.[A-Za-z]/.test(js.replace(/window\.(scrollY|addEventListener|getComputedStyle|innerHeight|scrollTo)/g, "")), "header-ad.js sets no globals");
assert.ok(js.indexOf('{ passive: true }') !== -1, "scroll listener is passive");
assert.ok(js.indexOf("requestAnimationFrame") !== -1, "updates are rAF-coalesced");
assert.ok(js.indexOf('"resize"') !== -1 && js.indexOf('"pageshow"') !== -1, "resize and pageshow remeasure");
assert.ok(js.indexOf("getBoundingClientRect().height") !== -1, "offset uses the live ad height");
assert.ok(js.indexOf("--header-ad-scroll") !== -1, "scroll offset is written to the header");
assert.ok(js.indexOf('ad.style.pointerEvents') !== -1, "collapsed ad ignores pointer events");
assert.ok(js.indexOf("sli-consent") !== -1, "search clearance checks the analytics consent banner");
assert.ok(js.indexOf("z-index") === -1, "header-ad.js does not raise search above consent");
assert.ok(css.indexOf("2147483000") === -1, "header-ad.css does not raise search above consent");

assert.ok(plan.indexOf('.ad-lb-slot:not(.ad-skin-mobile) .ad-unit') !== -1, "ad-plan.js still fills non-skin leaderboard slots");
assert.ok(plan.indexOf('"728x90"') !== -1 && plan.indexOf('"300x120"') !== -1, "ad-plan.js still supplies desktop and phone creatives");
assert.ok(buildNews.indexOf("<!-- BUILD:NEWS -->") !== -1, "build-news.js rewrites only the marked news list");
assert.ok(buildNews.indexOf("header-ad") === -1, "build-news.js does not rewrite header ad markup");
assert.ok(buildNews.indexOf("ad-lb-slot") === -1, "build-news.js does not touch ad slots");

/* 320x640 first visit: SafeTravel alert + consent banner, search opens at scrollY 0. */
(function overlapCase() {
  var vm = require("vm");
  var AD_H = 171;
  var CONSENT_TOP = 442.1;
  var state = {
    scrollY: 0,
    open: false,
    focused: null,
    scrollCalls: []
  };

  function rect(top, height, left, width) {
    return {
      top: top,
      bottom: top + height,
      left: left || 0,
      right: (left || 0) + (width || 320),
      width: width || 320,
      height: height,
      x: left || 0,
      y: top
    };
  }

  function classList(names) {
    var set = {};
    String(names || "").split(/\s+/).forEach(function (n) { if (n) set[n] = true; });
    return {
      contains: function (n) { return !!set[n]; },
      add: function (n) { set[n] = true; },
      remove: function (n) { delete set[n]; }
    };
  }

  var input = {
    id: "hd-q",
    focus: function () { state.focused = input; },
    getBoundingClientRect: function () {
      var shift = Math.min(state.scrollY, AD_H);
      return rect(448 - shift, 44, 12, 220);
    }
  };
  var panel = {
    id: "hd-search-panel",
    classList: classList(""),
    querySelector: function (sel) { return sel === "input" ? input : null; },
    getBoundingClientRect: function () {
      if (!state.open) return rect(0, 0, 0, 0);
      var shift = Math.min(state.scrollY, AD_H);
      return rect(438 - shift, 68, 0, 320);
    }
  };
  panel.classList.add = function () { state.open = true; panel.classList = classList("hd-search-panel is-open"); panel.classList.add = function () { state.open = true; }; };
  var consent = {
    id: "sli-consent",
    hidden: false,
    getBoundingClientRect: function () { return rect(CONSENT_TOP, 133.9, 0, 320); }
  };
  var alertBar = {
    className: "slot-alert",
    getBoundingClientRect: function () { return rect(0, 114, 0, 320); }
  };
  var ad = {
    className: "ad-lb-slot header-ad",
    style: {},
    getBoundingClientRect: function () { return rect(206, AD_H, 0, 320); }
  };
  var header = {
    className: "site-hd",
    style: {
      props: {},
      setProperty: function (k, v) { this.props[k] = v; }
    },
    querySelector: function (sel) { return sel === ".ad-lb-slot.header-ad" ? ad : null; }
  };
  var searchBtn = {
    className: "hd-search",
    closest: function (sel) { return sel === ".hd-search" ? searchBtn : null; }
  };
  var listeners = { click: [], scroll: [], resize: [], pageshow: [] };

  var document = {
    body: { className: "has-header-ad has-st-alerts" },
    querySelector: function (sel) {
      if (sel === "body.has-header-ad > .site-hd") return header;
      if (sel === ".thumb-nav, .sy-bar") return null;
      return null;
    },
    getElementById: function (id) {
      if (id === "hd-search-panel") return state.open || panel.classList.contains("is-open") ? panel : panel;
      if (id === "sli-consent") return consent;
      if (id === "thumb-nav") return null;
      return null;
    },
    addEventListener: function (type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    }
  };

  var windowObj = {
    scrollY: 0,
    innerHeight: 640,
    getComputedStyle: function () { return { display: "block", visibility: "visible" }; },
    addEventListener: function (type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    scrollTo: function (a, b) {
      var top = typeof a === "object" ? a.top : b;
      state.scrollCalls.push(top);
      state.scrollY = top;
      windowObj.scrollY = top;
    },
    requestAnimationFrame: function (fn) { fn(); }
  };

  panel.classList = classList("hd-search-panel");

  var sandbox = {
    document: document,
    window: windowObj,
    requestAnimationFrame: windowObj.requestAnimationFrame
  };
  sandbox.window.document = document;
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);

  assert.strictEqual(header.style.props["--header-ad-scroll"], "0px", "starts unscrolled");

  /* site.js opens and focuses the panel on the same click, then the event bubbles. */
  state.open = true;
  panel.classList = classList("hd-search-panel is-open");
  input.focus();
  listeners.click.forEach(function (fn) {
    fn({ target: searchBtn });
  });

  assert.ok(state.scrollCalls.length === 1, "overlap scrolls once");
  assert.strictEqual(state.scrollCalls[0], AD_H, "scrolls instantly to header ad height");
  assert.strictEqual(windowObj.scrollY, AD_H, "scrollY lands on h");
  assert.strictEqual(header.style.props["--header-ad-scroll"], AD_H + "px", "--header-ad-scroll updates immediately");
  assert.strictEqual(state.focused, input, "search input keeps focus");
  var inputRect = input.getBoundingClientRect();
  assert.ok(inputRect.bottom < CONSENT_TOP, "search input sits clear of the consent banner");
  assert.ok(alertBar.getBoundingClientRect().height > 0, "SafeTravel alert stays visible");
  console.log("ok 320x640 search clears consent banner");
})();

console.log("ok news header ad placement");
