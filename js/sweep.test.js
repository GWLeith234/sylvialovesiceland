/* UI/UX sweep regressions for Groups 1-5. Run: node js/sweep.test.js */
var fs = require("fs");
var path = require("path");
var assert = require("assert");
var root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

var siteCss = read("css/site.css");
var siteJs = read("js/site.js");
var storyCss = read("css/story-card.css");
var dwell = read("css/dwell.css");
var ga = read("js/ga.js");
var sylvia = read("css/sylvia-bar.css");
var home = read("css/home-v4.css");
var layout = read("js/story-layout.js");
var dirJs = read("js/directory.js");
var weather = read("js/weather.js");
var index = read("index.html");
var events = read("events.html");
var news = read("news.html");
var region = read("region-reykjavik.html");
var story = read("article-2026-12-28-northerly-turn-snow-north-wednesday-settled-new-years-eve.html");
var dirBuild = read("scripts/build-directory.js");
var headerAd = read("css/header-ad.css");

assert.ok(siteCss.indexOf(".hd-nav {\n  background: var(--brand-bar);\n  height: var(--hd-nav);\n  border-bottom: 3px solid var(--ink);\n  display: flex;") !== -1, "desktop hd-nav is flex so tools stay on the row");
assert.ok(siteCss.indexOf("flex: 0 1 var(--hd-inner);") !== -1, "desktop nav column stays centered at the header width");
assert.ok(siteJs.indexOf("tools.parentNode !== nav") === -1, "nav-tools stay in place without JS reparenting");
assert.ok(siteJs.indexOf(".nav-tools stays inside .inner") !== -1, "header layout stays pure CSS");
assert.ok(siteJs.indexOf("homeRight - next < 8") !== -1, "nav scroll does not hide Home");
assert.ok(dirJs.indexOf("nav.scrollLeft = 0") !== -1, "directory nav starts at Home");
assert.ok(siteCss.indexOf('a[href="events.html"]') === -1 || siteCss.indexOf('.hd-nav a[href="events.html"]') === -1, "Events stays in the phone nav");
assert.ok(siteCss.indexOf("max-width: 9.5em") === -1, "weather chip is not clipped at tablet");
assert.ok(weather.indexOf('max-width: 990px') !== -1, "tablet weather label is shortened");

["events.html", "about.html", "practical.html", "roads.html", "region-reykjavik.html", "region-south.html", "article-reykjavik.html", "article-north.html", "news.html"].forEach(function (f) {
  var t = read(f);
  assert.ok(t.indexOf("has-header-ad") !== -1, f + " has header ad class");
  assert.ok(/href="css\/header-ad\.css(?:\?v=[0-9a-f]+)?"/.test(t), f + " loads header-ad.css");
  assert.ok(/<script src="js\/header-ad\.js(?:\?v=[0-9a-f]+)?" defer><\/script>/.test(t), f + " loads header-ad.js");
  var header = (t.match(/<header class="site-hd">([\s\S]*?)<\/header>/) || [])[1] || "";
  assert.ok(header.indexOf('<div class="hd-bar">') < header.indexOf('<div class="ad-lb-slot header-ad">'), f + " ad follows masthead");
  assert.ok(header.indexOf('<div class="ad-lb-slot header-ad">') < header.indexOf('<nav class="hd-nav"'), f + " ad sits above nav");
  var after = t.slice(t.indexOf("</header>"));
  var regionAt = after.indexOf('<nav class="region-bar"');
  var mainAt = after.indexOf("<main");
  assert.ok(after.slice(regionAt, mainAt).indexOf("ad-lb-slot") === -1, f + " has no duplicate leaderboard under the region bar");
});
assert.ok(index.indexOf("has-header-ad") === -1, "homepage stays on the v6 plan");
assert.ok(story.indexOf("has-header-ad") === -1, "story pages stay off the header-ad rollout");
assert.ok(headerAd.indexOf("body.has-header-ad.zone-heroes .ad-lb-slot.header-ad") !== -1, "region header ads stay visible at desktop");

assert.ok(storyCss.indexOf("height: 28px; overflow: hidden") === -1, "story alert is not locked at 28px");
assert.ok(storyCss.indexOf("min-height: 44px") !== -1, "story alert can grow to 44px on phones");
assert.ok(dwell.indexOf("body.story-page .st-alert-bar { height: auto; min-height: 44px; }") !== -1, "dwell still asks for a 44px phone alert");
assert.ok(ga.indexOf("--consent-h") !== -1, "consent height is published as a CSS variable");
assert.ok(ga.indexOf("consent-on") !== -1, "consent sets a body class");
assert.ok(sylvia.indexOf("var(--consent-h, 0px)") !== -1, "Ask Sylvia pill offsets above consent");
assert.ok(siteCss.indexOf("scroll-padding-top") === -1, "sticky header offset is applied once, on the target");

assert.ok(storyCss.indexOf(".story-page .sx-bb { display: flex; min-height: 118px; }") !== -1, "story billboard height is reserved");
assert.ok(layout.indexOf("sx-bb-empty") !== -1, "empty billboard can collapse after ads resolve");
assert.ok(story.indexOf("st-alert-pending") !== -1, "story pages reserve the alert slot");
assert.ok(index.indexOf('--st-alert-h", "44px"') !== -1, "homepage alert reservation matches the compact bar");
assert.ok(dwell.indexOf(".dir-news-grid { min-height: 168px; }") !== -1, "directory news strip is reserved");

assert.ok(home.indexOf(".book-tour-list a") !== -1 && home.indexOf("min-height: 44px") !== -1, "home Book today links are buttons");
assert.ok(siteCss.indexOf(".book-adj {") !== -1 && siteCss.indexOf("min-height: 44px") !== -1, "region Book links are buttons");
assert.ok(index.indexOf("gilsi.tourdesk.is") !== -1, "home booking stays on gilsi.tourdesk.is");
assert.ok(index.indexOf("whatson.tourdesk.is") === -1, "home does not use whatson.tourdesk.is");
assert.ok(index.indexOf('id="book"') < index.indexOf("Latest Story"), "Book today fills the left home column");
assert.ok(layout.indexOf("c.adv === API.skin && c.img[\"300x600\"]") !== -1, "story rail 300x600 stays paired with the wallpaper advertiser");
assert.ok(layout.indexOf("skinOn") === -1, "story rail does not swap the pair advertiser when the skin is visible");
assert.ok(read("js/ads.js").indexOf("placeStoryWall") !== -1, "wallpaper is placed so each gutter logo stays fully visible");
assert.ok(read("js/ads.js").indexOf("data-ad-plan") !== -1, "gutter wallpaper placement also runs on ad-plan templates");
assert.ok(read("js/ad-plan.js").indexOf("SLI_PLACE_WALL") !== -1, "homepage and page templates call the gutter wallpaper placer");
assert.ok(read("js/dwell.js").indexOf("insertBefore(topAd") === -1, "phone story top ad stays above the sheet");
assert.ok(storyCss.indexOf("dwell-ready") !== -1, "story article stays hidden until dwell widgets mount");
assert.ok(storyCss.indexOf("visibility: hidden") !== -1, "story article is invisible until dwell-ready");
assert.ok(storyCss.indexOf(".story-page .sx-bb.sx-slot:empty") !== -1, "empty story billboard keeps its reserved height");
assert.ok(siteCss.indexOf("scroll-padding-top") === -1, "scroll offset is not doubled with scroll padding");
assert.ok(siteCss.indexOf("scroll-margin-top: calc(var(--hd) + var(--st-alert-h, 0px) + 16px)") !== -1, "headings clear the sticky header");
assert.ok(siteCss.indexOf("scroll-margin-top: calc(var(--hd, 143px) + var(--st-alert-h, 0px) + var(--header-ad-h, 0px)") === -1, "anchor jumps do not reserve the sliding header ad");
assert.ok(siteCss.indexOf(".story-card") !== -1 && siteCss.indexOf(".news-list > li") !== -1 && siteCss.indexOf("footer a") !== -1, "story cards, news rows, and footer anchors clear the sticky header");
assert.ok(siteCss.indexOf(".zone-banner { height: 260px; }") !== -1, "mobile region hero leaves the photo credit above the consent banner");
assert.ok(read("css/directory.css").indexOf(".dir-cat-pills{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr))") !== -1, "directory category chips use width-locked grid columns");
assert.ok(read("directory/index.html").indexOf("minmax(min(100%,240px),1fr)") !== -1, "directory home inlines the chip grid before first paint");
assert.ok(read("css/safetravel-alert.css").indexOf("st-alert-date") !== -1, "alert dates stay on one line");
assert.ok(read("js/ga.js").indexOf("Optional analytics cookies.") !== -1, "mobile consent banner uses the short optional cookies line");
assert.ok(read("css/mobile-fixes.css").indexOf("max-height: none") !== -1, "mobile consent banner is no longer clamped");
assert.ok(read("article-reykjavik.html").indexOf("has-header-ad") !== -1, "Culture Night archive has the Option C header ad");
assert.ok(read("js/ads.js").indexOf("(gutter - 20) / 283") !== -1, "left house art is scaled to the measured 283px logo width");
assert.ok(storyCss.indexOf("body.story-page.takeover-house .takeover-mark { display: none; }") !== -1, "story wallpaper labels do not cover the scaled logo");
assert.ok(siteCss.indexOf(".zone-stage .gmap { height: 132px; }") !== -1, "iPad map hold is tighter");
assert.ok(storyCss.indexOf("body.story-page .st-alert-attr { display: none; }") !== -1, "story phone alert hides the attr so the headline can wrap cleanly");

var htmlFiles = fs.readdirSync(root).filter(function (f) { return f.endsWith(".html"); });
htmlFiles.forEach(function (f) {
  var t = read(f);
  assert.ok(t.indexOf("Christmas in Reykjavík this December") === -1, f + " dropped the stale Christmas rail link");
});
assert.ok(news.indexOf("New Year's Eve bonfires and fireworks in Reykjavík") !== -1, "news rail uses the New Year copy");
assert.ok(dirBuild.indexOf("A legal check still has to sign off") === -1, "directory builder no longer emits the preview legal banner");
assert.ok(region.indexOf("Lava Show Reykjavík Classic and Premium Experience") !== -1, "Reykjavík tour title has no spaced hyphen");
assert.ok(story.indexOf(">https://") === -1, "story sources use short titles");
assert.ok(read("sw.js").indexOf('VERSION = "2026-12-29.5"') !== -1, "service worker cache bumped");
assert.ok(story.indexOf("data-sli-story-critical") !== -1, "story pages inline the final layout before stylesheets arrive");

console.log("ok ui/ux sweep regressions");
