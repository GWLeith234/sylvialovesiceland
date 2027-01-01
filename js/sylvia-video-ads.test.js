/* Sprint 3 Sylvia video cards, session cap, dismissal, and ID checks.
   Run: node js/sylvia-video-ads.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var assert = require("assert");
var sva = require("./sylvia-video-ads.js");
var build = require("../scripts/build-sylvia-video-ads.js");

var root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

var data = JSON.parse(read("data/sylvia-video-ads.json"));
var css = read("css/sylvia-video-ads.css");
var js = read("js/sylvia-video-ads.js");
var layout = read("js/story-layout.js");
var plan = read("js/ad-plan.js");
var ads = read("js/ads.js");
var videoCss = read("css/video-embed.css");
var videoJs = read("js/video-embed.js");

assert.strictEqual(data.version, 1, "catalog version is 1");
assert.deepStrictEqual(data.items.map(function (item) { return item.youtubeId; }), [
  "yCI0KKZtAy0",
  "7rwynD8g7YA",
  "l7sXjHHkpiY"
], "catalog keeps the three verified live Shorts IDs");

data.items.forEach(function (item) {
  assert.ok(sva.itemValid(item, "2027-01-01"), item.id + " passes schema checks");
  assert.ok(sva.validId(item.youtubeId), item.id + " has a valid YouTube ID");
  assert.ok(item.bookUrl.indexOf("https://gilsi.tourdesk.is/") === 0, item.id + " books on gilsi.tourdesk.is");
  assert.ok(item.title.length <= 36, item.id + " title stays within 36 characters");
  assert.ok(fs.existsSync(path.join(root, item.poster)), item.poster + " exists");
});

assert.ok(!sva.validId("short"), "short IDs are rejected");
assert.ok(!sva.validId("yCI0KKZtAy0!"), "IDs with punctuation are rejected");
assert.ok(!sva.validId(""), "empty IDs are rejected");
assert.ok(sva.itemValid({
  id: "x",
  enabled: true,
  youtubeId: "yCI0KKZtAy0",
  title: "Northern Lights Small Group Tour",
  eyebrow: "Sylvia's Pick",
  caption: "A northern lights outing with hot cocoa and free photos.",
  poster: "img/video/short-yCI0KKZtAy0.webp",
  bookUrl: "https://gilsi.tourdesk.is/Tour",
  sylviaPrompt: "Tell me about the tour.",
  placement: "both",
  expiresAt: null
}, "2027-01-01"), "a complete item is accepted");
assert.ok(!sva.itemValid({
  id: "bad",
  enabled: true,
  youtubeId: "not-valid",
  title: "Bad",
  eyebrow: "Sylvia's Pick",
  caption: "Nope.",
  poster: "img/video/short-yCI0KKZtAy0.webp",
  bookUrl: "https://gilsi.tourdesk.is/Tour",
  sylviaPrompt: "Hi",
  placement: "both",
  expiresAt: null
}, "2027-01-01"), "invalid YouTube IDs fail item checks");
assert.ok(!sva.itemValid({
  id: "host",
  enabled: true,
  youtubeId: "yCI0KKZtAy0",
  title: "Host",
  eyebrow: "Sylvia's Pick",
  caption: "Nope.",
  poster: "img/video/short-yCI0KKZtAy0.webp",
  bookUrl: "https://whatson.tourdesk.is/Tour",
  sylviaPrompt: "Hi",
  placement: "both",
  expiresAt: null
}, "2027-01-01"), "whatson.tourdesk.is is rejected");

var north = sva.selectItem(data, {
  slug: "article-2026-12-31-sylvia-northern-lights-small-group-hot-cocoa",
  category: "tours",
  placement: "in-feed",
  today: "2027-01-01"
});
assert.strictEqual(north.id, "northern-lights", "exact slug mapping uses the northern lights item");

var northSkip = sva.selectItem(data, {
  slug: "article-2026-12-31-sylvia-northern-lights-small-group-hot-cocoa",
  category: "tours",
  placement: "in-feed",
  today: "2027-01-01",
  presentIds: ["yCI0KKZtAy0"]
});
assert.strictEqual(northSkip, null, "an exact slug with no remaining unique item omits the duplicate card");

var sky = sva.selectItem(data, {
  slug: "article-2026-12-30-sylvia-sky-lagoon-saman-pass-transfer",
  placement: "in-feed",
  today: "2027-01-01"
});
assert.strictEqual(sky.id, "sky-lagoon", "exact slug mapping uses the Sky Lagoon item");

var rotated = sva.selectItem(data, {
  slug: "article-south",
  category: "archive",
  placement: "in-feed",
  today: "2027-01-01"
});
assert.ok(rotated && rotated.id, "legacy pages still receive a rotated item");

assert.strictEqual(sva.scrollDepth(100, 100, 100), null, "a zero scroll range does not trigger");
assert.ok(sva.scrollDepth(0, 2000, 1000) < 0.5, "the top of the page is below 50 percent");
assert.ok(sva.scrollDepth(500, 2000, 1000) >= 0.5, "halfway down the page reaches 50 percent");

var mem = {};
var store = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
  setItem: function (k, v) { mem[k] = String(v); }
};
assert.ok(!sva.sessionConsumed(store, ""), "a fresh session is unused");
sva.writeSession(store, "shown");
assert.ok(sva.sessionConsumed(store, ""), "shown consumes the session");
sva.writeSession(store, "dismissed");
assert.strictEqual(store.getItem(sva.SESSION_KEY), "dismissed", "dismissal writes dismissed");
sva.writeSession(store, "opened");
assert.strictEqual(store.getItem(sva.SESSION_KEY), "opened", "activation writes opened");
assert.ok(sva.sessionConsumed(null, "shown"), "the in-memory flag also consumes the session");

assert.ok(css.indexOf("--deep-green") !== -1 && css.indexOf("var(--paper)") !== -1, "CTA uses Deep Green and Cream tokens");
assert.ok(css.indexOf("2147483030") !== -1, "slide-up sits at the specified stack index");
assert.ok(css.indexOf("var(--mf-base") !== -1 && css.indexOf("var(--mf-gap") !== -1, "slide-up reads P0/P1 offset variables");
assert.ok(css.indexOf("--mf-base:") === -1 && css.indexOf("--consent-h:") === -1, "Sprint 3 CSS does not write shared mobile properties");
assert.ok(css.indexOf("gradient") === -1 && css.indexOf("box-shadow") === -1, "Sprint 3 CSS uses solid colours only");
assert.ok(css.indexOf("\u2014") === -1 && css.indexOf("\u2013") === -1, "Sprint 3 CSS has no em or en dashes");
assert.ok(js.indexOf("i365_sylvia_slideup_seen") !== -1, "slide-up uses the once-per-session key");
assert.ok(js.indexOf("youtube-nocookie") === -1, "Sprint 3 does not create its own YouTube iframe");
assert.ok(js.indexOf("whatson.tourdesk.is") === -1, "runtime never uses whatson.tourdesk.is");
assert.ok(js.indexOf("\u2014") === -1 && js.indexOf("\u2013") === -1, "runtime copy has no em or en dashes");
assert.ok(layout.indexOf('data-sva-page') !== -1, "story-layout.js skips opted-in 300x250 units");
assert.ok(plan.indexOf('data-sva-page') !== -1, "ad-plan.js skips opted-in box and feed fills");
assert.ok(ads.indexOf('data-sva-page') !== -1, "ads.js skips opted-in 300x250 repaint");
assert.ok(videoCss.indexOf("sva-") === -1, "Sprint 1-2 video CSS stays untouched");
assert.ok(videoJs.indexOf("sva-") === -1, "Sprint 1-2 video JS stays untouched");

var sample = [
  "<!DOCTYPE html><html><head>",
  '<link rel="stylesheet" href="css/site.css">',
  "</head>",
  '<body class="story-page">',
  '<div class="article-grid"><article class="article">',
  '<p class="kicker">Travel</p>',
  "<h1>Sample</h1>",
  "<p>One</p><p>Two</p><p>Three</p><p>Four</p><p>Five</p><p>Six</p>",
  '<div class="story-sources">Sources</div>',
  "</article>",
  '<aside class="rail"><div class="sx-slot sx-box" data-sx="box"></div></aside>',
  "</div>",
  '<script src="js/site.js"></script>',
  '<script src="js/chat.js"></script>',
  "</body></html>"
].join("");

var built = build.transform("article-sample.html", sample.replace('<body class="story-page">', '<body class="story-page">'), data, {}, {});
assert.ok(built.indexOf('data-sva-page="article"') !== -1, "builder marks enabled article pages");
assert.ok(built.indexOf('data-sx="box"') === -1, "builder removes the story rail 300x250 slot");
assert.ok(built.indexOf("<!-- SVA:START -->") !== -1, "builder inserts the static card markers");
assert.ok(built.indexOf("Check availability and book") !== -1, "card keeps the booking CTA");
assert.ok(built.indexOf("Our desk's pick") !== -1, "card keeps the desk pick label");
assert.ok(built.indexOf("Partner link") !== -1, "card keeps the partner disclosure");
assert.ok(built.indexOf("gilsi.tourdesk.is") !== -1, "card booking stays on gilsi.tourdesk.is");
assert.ok(built.indexOf('id="shorts-dialog"') !== -1, "builder adds the Shorts dialog when missing");
assert.ok(built.indexOf("js/video-embed.js") < built.indexOf("js/sylvia-video-ads.js"), "Sprint 3 script loads after video-embed.js");
assert.ok(built.indexOf("css/video-embed.css") < built.indexOf("css/sylvia-video-ads.css"), "Sprint 3 CSS loads after video CSS");
var fifth = built.indexOf("<p>Five</p>");
var cardAt = built.indexOf("sva-card");
var sixth = built.indexOf("<p>Six</p>");
assert.ok(fifth !== -1 && cardAt > fifth && cardAt < sixth, "article card sits after the fifth body paragraph");

var again = build.transform("article-sample.html", built, data, {}, {});
assert.strictEqual((again.match(/class="sva-card"/g) || []).length, 1, "rebuild keeps a single in-feed card");

console.log("ok sylvia video ads unit checks");
