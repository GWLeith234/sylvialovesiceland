/* Homepage region map: OpenStreetMap regions, r2 tokens, clipped halos. Run: node js/iceland-map.test.js */
var fs = require("fs");
var path = require("path");
var assert = require("assert");

var root = path.join(__dirname, "..");
var html = fs.readFileSync(path.join(root, "index.html"), "utf8");
var css = fs.readFileSync(path.join(root, "css", "map.css"), "utf8");
var swap = fs.readFileSync(path.join(root, "js", "zone-swap.js"), "utf8");
var sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
var hero = html.split("<!-- MAP:hero -->")[1].split("<!-- /MAP:hero -->")[0];
var regions = html.split("<!-- MAP:regions -->")[1].split("<!-- /MAP:regions -->")[0];

function svgOnly(block) {
  return block.split("<nav")[0];
}

["reykjavik", "reykjanes", "south", "west", "westfjords", "north", "east"].forEach(function (zone) {
  assert.ok(css.indexOf("--map-" + zone + ":") !== -1, "missing token " + zone);
  assert.ok(hero.indexOf('data-region="' + zone + '"') !== -1, "hero missing " + zone);
  assert.ok(hero.indexOf('href="region-' + zone + '.html"') !== -1, "hero link " + zone);
  assert.ok(regions.indexOf('data-region="' + zone + '"') !== -1, "regions missing " + zone);
});

assert.ok(hero.indexOf('class="lbl lbl-halo"') !== -1, "halo copy");
assert.ok(hero.indexOf('class="lbl lbl-glyph"') !== -1, "glyph copy");
assert.ok(hero.indexOf('class="inner"') !== -1 && hero.indexOf('class="coast"') !== -1, "borders");
assert.ok(hero.indexOf("clip-path=\"url(#h-clip-westfjords)\"") !== -1, "westfjords clip");
assert.ok(hero.indexOf('class="callout-link"') !== -1, "pills");
assert.strictEqual((hero.match(/class="callout-link"/g) || []).length, 2, "two hero pills");
assert.ok(hero.indexOf('tabindex="-1"') !== -1 && hero.indexOf('aria-hidden="true"') !== -1, "pills leave the tab order");
assert.strictEqual((hero.match(/tabindex="-1"/g) || []).length, 2, "both hero pills");
assert.strictEqual((regions.match(/tabindex="-1"/g) || []).length, 2, "both region pills");
assert.ok(hero.indexOf('class="rl"') === -1, "hero has no region chips");
assert.ok(regions.indexOf('class="rl"') !== -1, "region list");
assert.ok(regions.indexOf("you are here.") !== -1, "hotel pin label");
assert.ok(regions.indexOf('aria-label="201 Hotel, you are here."') !== -1, "hotel pin name");
assert.ok(regions.indexOf('class="pin"') !== -1, "hotel pin");
assert.ok(regions.indexOf('class="pin-hit"') !== -1, "hotel hit rect");
assert.ok(regions.indexOf('width="32.0"') !== -1 && regions.indexOf('height="32.0"') !== -1, "hit rect is 32 units square");
assert.ok(css.indexOf(".imap .pin-label{fill:") !== -1 && css.indexOf("font:700 9px") === -1, "pin label shares the region size");
assert.ok(hero.indexOf("you are here.") === -1, "pin stays on the regions map");
assert.ok(hero.indexOf('data-islands="Heimaey Grímsey Hrísey"') !== -1, "islands listed");
assert.ok(regions.indexOf('data-islands="Heimaey Grímsey Hrísey"') !== -1, "islands on both maps");
assert.ok(css.indexOf("paint-order") === -1, "no paint-order halo");
assert.ok(css.indexOf("#F28C28") !== -1 && css.indexOf("#F6AE68") !== -1, "state colours");
assert.ok(swap.indexOf("a.region[data-region]") !== -1, "zone swap uses regions");
assert.ok(swap.indexOf("maps.google") === -1, "no Google map");
assert.ok(sw.indexOf('VERSION = "2026-12-08.1"') !== -1, "service worker version unchanged");
assert.ok(css.indexOf('.imap .lbl[data-for="westfjords"]{font-size:16px}') !== -1, "westfjords is 16px from 991px");
assert.ok(svgOnly(hero).length < 42000, "hero svg " + svgOnly(hero).length);
assert.ok(svgOnly(regions).length < 42000, "regions svg " + svgOnly(regions).length);
assert.ok(hero.indexOf("\u2013") === -1 && hero.indexOf("\u2014") === -1, "no en or em dash");
assert.ok(hero.indexOf("openstreetmap.org/copyright") !== -1, "osm credit");
assert.ok(css.indexOf("Natural Earth") === -1, "map css must not cite Natural Earth");
assert.ok(fs.existsSync(path.join(root, "scripts", "build-map.py")));

function attr(tag, name) {
  var m = tag.match(new RegExp("\\b" + name + '="([^"]+)"'));
  return m ? m[1] : "";
}
function num(tag, name) {
  return parseFloat(attr(tag, name));
}
function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

var pin = regions.match(/<circle class="pin"[^>]*>/)[0];
var lab = regions.match(/<text class="pin-label"[^>]*>/)[0];
var hit = regions.match(/<rect class="pin-hit"[^>]*>/)[0];
assert.strictEqual(attr(lab, "text-anchor"), "end", "hotel label anchor end");
var dot = { x: num(pin, "cx"), y: num(pin, "cy") };
var end = { x: num(lab, "x"), y: num(lab, "y") };
var dist = Math.hypot(end.x - dot.x, end.y - dot.y);
assert.ok(end.x < dot.x, "hotel label is west of the dot");
assert.ok(dist <= 30, "hotel label within 30 units, was " + dist.toFixed(1));
var here = {
  x: end.x - num(lab, "data-w"),
  y: end.y - 9,
  w: num(lab, "data-w"),
  h: 18
};
var others = [];
["south", "north", "east", "west", "westfjords"].forEach(function (key) {
  var tag = regions.match(new RegExp('<text[^>]*class="lbl lbl-glyph"[^>]*data-for="' + key + '"[^>]*>'))[0];
  var word = { south: 45.2, north: 48.6, east: 36.4, west: 41.7, westfjords: 80.1 }[key];
  var cx = num(tag, "x");
  var cy = num(tag, "y");
  others.push({ name: key, x: cx - word / 2, y: cy - 9, w: word, h: 18 });
});
regions.replace(/<rect class="pill"[^>]*>/g, function (tag) {
  others.push({ name: "pill", x: num(tag, "x"), y: num(tag, "y"), w: num(tag, "width"), h: num(tag, "height") });
  return tag;
});
regions.replace(/<circle class="dot"[^>]*>/g, function (tag) {
  var r = num(tag, "r");
  others.push({ name: "dot", x: num(tag, "cx") - r, y: num(tag, "cy") - r, w: r * 2, h: r * 2 });
  return tag;
});
others.push({ name: "hotel-dot", x: dot.x - 5, y: dot.y - 5, w: 10, h: 10 });
others.forEach(function (box) {
  assert.ok(!boxesOverlap(here, box), "hotel label overlaps " + box.name);
});
var hx = num(hit, "x");
var hy = num(hit, "y");
assert.strictEqual(num(hit, "width"), 32);
assert.strictEqual(num(hit, "height"), 32);
assert.ok(Math.abs(hx + 16 - dot.x) < 0.2 && Math.abs(hy + 16 - dot.y) < 0.2, "hit rect centred on the dot");

["hero", "regions"].forEach(function (which) {
  var block = which === "hero" ? hero : regions;
  var glyph = block.match(/<text[^>]*class="lbl lbl-glyph"[^>]*data-for="westfjords"[^>]*>[\s\S]*?<\/text>/);
  assert.ok(glyph, which + " westfjords glyph");
  assert.ok(glyph[0].indexOf("<tspan") === -1, which + " westfjords is one line");
  assert.ok(glyph[0].indexOf("Westfjords") !== -1, which + " westfjords word");
});

console.log("iceland-map.test.js ok", svgOnly(hero).length, svgOnly(regions).length);
