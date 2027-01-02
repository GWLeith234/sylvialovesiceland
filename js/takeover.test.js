/* Unified takeover wiring. Run: node js/takeover.test.js */
var fs = require("fs");
var path = require("path");
var assert = require("assert");
var root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

var css = read("css/takeover.css");
var js = read("js/takeover.js");
var boot = read("js/takeover-boot.js");
var index = read("index.html");
var news = read("news.html");
var article = read("article-gilsi.html");

assert.ok(index.indexOf("pto-skin") !== -1, "homepage has takeover skin");
assert.ok(news.indexOf("pto-skin") !== -1, "news has takeover skin");
assert.ok(article.indexOf("pto-skin") !== -1, "article has takeover skin");
assert.ok(index.indexOf("takeover-bg") === -1, "homepage dropped legacy wallpaper node");
assert.ok(index.indexOf("#F7F4EA") !== -1 || css.indexOf("#F7F4EA") !== -1, "cream well is present");
assert.ok(css.indexOf("#F28C28") === -1 && js.indexOf("#F28C28") === -1, "retired orange is unused");
assert.ok(css.indexOf("\u2014") === -1 && js.indexOf("\u2013") === -1, "takeover sources have no em or en dashes");
assert.ok(css.indexOf("1520px") !== -1 && css.indexOf("900px") !== -1, "full takeover threshold is 1520 by 900");
assert.ok(boot.indexOf("1520") !== -1 && boot.indexOf("900") !== -1, "boot script uses the same threshold");
assert.ok(js.indexOf("matchMedia") !== -1, "runtime uses matchMedia");
assert.ok(js.indexOf("data-stem") !== -1 && js.indexOf("img/takeover/") !== -1, "rail assets are selected in JS");
assert.ok(index.indexOf('data-stem="rail-left-465x1080"') !== -1, "rail img has no default src so fallback screens skip the download");
assert.ok(!/pto-rail-art"[^>]*\ssrc=/.test(index), "rail images do not ship a src in HTML");
assert.ok(index.indexOf("ADVERTISEMENT") === -1, "homepage does not bake a second ADVERTISEMENT into the billboard markup");
assert.ok((index.match(/pto-top-label">Advertisement/g) || []).length === 1, "billboard has one live Advertisement label");
assert.ok(index.indexOf("utm_source=iceland365") !== -1, "click through carries UTM");
assert.ok(index.indexOf("https://www.evolvedpros.com/") !== -1, "click through stays on evolvedpros.com");
assert.ok(index.indexOf('id="now-strip"') !== -1, "PR 103 photo cards remain");
assert.ok(index.indexOf("img/quick-access/weather-640.jpg") !== -1, "Weather photo card remains");
assert.ok(index.indexOf("Gilsi Sigvaldason") !== -1, "Gilsi credit remains");
assert.ok(index.indexOf("ft-band") === -1, "footer promo stays removed");
assert.ok(index.indexOf('id="iceland-today"') !== -1, "Iceland Today player remains");
assert.ok(index.indexOf('id="iceland-shorts-rail"') !== -1, "shorts rail remains");
assert.ok(fs.existsSync(path.join(root, "img/takeover/billboard-970x250.webp")), "billboard webp exists");
assert.ok(fs.statSync(path.join(root, "img/takeover/billboard-970x250.webp")).size <= 150000, "billboard webp stays within 150 KB");
assert.ok(fs.statSync(path.join(root, "img/takeover/rail-left-465x1080.webp")).size <= 150000, "left rail webp stays within 150 KB");
assert.ok(css.indexOf("--pto-exclude") !== -1, "bottom safe zone is reserved");
assert.ok(css.indexOf("body.pto-on.has-header-ad.zone-heroes .ad-lb-slot.header-ad") !== -1, "takeover hides the sliced header leaderboard on region pages");
assert.ok(css.indexOf("padding: 0 !important") !== -1, "hidden header ad cannot leave a padded sliver");
assert.ok(css.indexOf("prefers-reduced-motion") !== -1, "reduced motion is honored");

console.log("ok unified takeover wiring");
