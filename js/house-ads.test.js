/* Checks house ad wiring. Run: node js/house-ads.test.js */
var fs = require("fs"), path = require("path"), assert = require("assert");
var src = fs.readFileSync(path.join(__dirname, "ads.js"), "utf8");
var m = /var HOUSE_ADS = ([\s\S]*?);\n\s*\/\* HOUSE_ADS_END/.exec(src);
assert.ok(m, "HOUSE_ADS block missing");
var ads = JSON.parse(m[1]);
ads.forEach(function (a) {
  Object.keys(a.img).forEach(function (k) {
    assert.ok(fs.existsSync(path.join(__dirname, "..", a.img[k])), "missing file " + a.img[k]);
  });
});
assert.ok(/mobile: \["320x100", "300x250"\]/.test(src), "phone leaderboard must try 320x100 then 300x250");
assert.ok(/foot: \["320x100"\]/.test(src), "sticky footer must only take 320x100");
ads.forEach(function (a) {
  ["970x250", "300x600", "300x250"].forEach(function (z) { assert.ok(a.img[z], "ad " + a.n + " missing " + z); });
});
ads.forEach(function (a) { assert.ok(a.n !== 5 && a.n !== 4, "ads 4 and 5 are held"); });
ads.forEach(function (a) { Object.keys(a.img).forEach(function (k) { assert.ok(!/1000-off/.test(a.img[k]), "GWLEITH26 art must not be staged on Iceland365"); }); });
assert.ok(src.indexOf("function oneAboveHero") !== -1, "phone: one unit above hero");
ads.filter(function (a) { return a.n === 2; }).forEach(function (a) {
  assert.ok(/^https:\/\/transcendibogaine\.com\//.test(a.href), "ad 2 href must be transcendibogaine.com");
  ["utm_source=iceland365", "utm_medium=display", "utm_campaign=house-ads-2026-12", "utm_content=ad-2-{size}"].forEach(function (u) { assert.ok(a.href.indexOf(u) !== -1, "ad 2 missing " + u); });
});
assert.ok(src.indexOf('replace("{size}", size)') !== -1, "size must fill utm_content");
var todo = ads.filter(function (a) { return /^#TODO/.test(a.href); }).length;
console.log("ok house ads wired=" + ads.length + " todoClickUrls=" + todo);
