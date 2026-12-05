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
var todo = ads.filter(function (a) { return /^#TODO/.test(a.href); }).length;
console.log("ok house ads wired=" + ads.length + " todoClickUrls=" + todo);
