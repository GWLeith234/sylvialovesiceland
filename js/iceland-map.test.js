/* Homepage region map: real coastline, seven links, no Google frame. Run: node js/iceland-map.test.js */
var fs = require("fs");
var path = require("path");
var assert = require("assert");

var root = path.join(__dirname, "..");
var html = fs.readFileSync(path.join(root, "index.html"), "utf8");
var css = fs.readFileSync(path.join(root, "css", "site.css"), "utf8");
var swap = fs.readFileSync(path.join(root, "js", "zone-swap.js"), "utf8");
var hero = html.split("<!-- MAP:hero -->")[1].split("<!-- /MAP:hero -->")[0];
var regions = html.split("<!-- MAP:regions -->")[1].split("<!-- /MAP:regions -->")[0];

function has(hay, needle) {
  assert.ok(hay.indexOf(needle) !== -1, "missing " + needle);
}

["reykjavik", "reykjanes", "south", "west", "westfjords", "north", "east"].forEach(function (zone) {
  has(css, "--map-" + zone + ":");
  has(hero, 'data-zone="' + zone + '"');
  has(hero, 'href="region-' + zone + '.html"');
  has(regions, 'data-zone="' + zone + '"');
  has(regions, 'href="region-' + zone + '.html"');
  has(hero, 'aria-label="');
});

has(regions, 'href="201.html"');
has(regions, "you are here.");
has(swap, "a.map-region[data-zone]");
has(swap, 'aria-current", "location"');
assert.ok(hero.indexOf("<iframe") === -1, "hero map must not be an iframe");
assert.ok(swap.indexOf("maps.google") === -1, "zone swap must not load Google Maps");
assert.ok(swap.indexOf("gmap-show") === -1, "zone swap must not keep the Show map hold");
assert.ok(html.indexOf("about:blank") === -1, "homepage must not keep the blank map frame");
assert.ok(hero.length < 60000, "hero svg is " + hero.length);
assert.ok(regions.length < 60000, "regions svg is " + regions.length);
assert.ok(fs.existsSync(path.join(root, "design", "map", "build_iceland_map.py")));
assert.ok(fs.existsSync(path.join(root, "design", "map", "SOURCE.md")));
assert.ok(css.indexOf("GADM") === -1 && html.indexOf("GADM") === -1);

console.log("iceland-map.test.js ok");
