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
assert.ok(regions.indexOf('aria-label="201 Hotel, you are here."') !== -1, "hotel pin name");
assert.ok(regions.indexOf('class="pin"') !== -1, "hotel pin");
assert.ok(regions.indexOf('class="pin-hit"') !== -1, "hotel hit rect");
assert.ok(regions.indexOf('width="32.0"') !== -1 && regions.indexOf('height="32.0"') !== -1, "hit rect is 32 units square");
assert.ok(css.indexOf(".imap .pin-label{fill:") !== -1 && css.indexOf("font:700 9px") === -1, "pin label shares the region size");
assert.ok(css.indexOf(".pin-label{") !== -1 && css.split(".pin-label{")[1].split("}")[0].indexOf("letter-spacing") === -1, "hotel label has no letter-spacing");
assert.ok(css.indexOf('#regions + .iceland-map .imap .lbl[data-for="westfjords"]{font-size:17.5px}') !== -1, "regions westfjords is 17.5px");
assert.ok(hero.indexOf("you are here.") === -1, "pin stays on the regions map");
assert.ok(hero.indexOf('data-islands="Heimaey Grímsey Hrísey"') !== -1, "islands listed");
assert.ok(regions.indexOf('data-islands="Heimaey Grímsey Hrísey"') !== -1, "islands on both maps");
assert.ok(css.indexOf("paint-order") === -1, "no paint-order halo");
assert.ok(css.indexOf("#F28C28") !== -1 && css.indexOf("#F6AE68") !== -1, "state colours");
assert.ok(swap.indexOf("a.region[data-region]") !== -1, "zone swap uses regions");
assert.ok(sw.indexOf('VERSION = "2026-12-08.1"') !== -1, "service worker version unchanged");
assert.ok(swap.indexOf("maps.google") === -1, "no Google map");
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
function gap(a, b) {
  var dx = Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w));
  var dy = Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h));
  if (dx > 0 && dy > 0) return Math.hypot(dx, dy);
  return Math.max(dx, dy);
}
function pointSegDist(px, py, x1, y1, x2, y2) {
  var dx = x2 - x1, dy = y2 - y1;
  var len2 = dx * dx + dy * dy;
  var t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
function boxSegDist(b, x1, y1, x2, y2) {
  var inside = pointSegDist((b.x + b.x + b.w) / 2, (b.y + b.y + b.h) / 2, x1, y1, x2, y2) === 0;
  if (x1 >= b.x && x1 <= b.x + b.w && y1 >= b.y && y1 <= b.y + b.h) return 0;
  if (x2 >= b.x && x2 <= b.x + b.w && y2 >= b.y && y2 <= b.y + b.h) return 0;
  var corners = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]];
  var best = Math.min(pointSegDist(x1, y1, b.x, b.y, b.x + b.w, b.y), pointSegDist(x1, y1, b.x, b.y + b.h, b.x + b.w, b.y + b.h), pointSegDist(x1, y1, b.x, b.y, b.x, b.y + b.h), pointSegDist(x1, y1, b.x + b.w, b.y, b.x + b.w, b.y + b.h));
  best = Math.min(best, pointSegDist(x2, y2, b.x, b.y, b.x + b.w, b.y), pointSegDist(x2, y2, b.x, b.y + b.h, b.x + b.w, b.y + b.h), pointSegDist(x2, y2, b.x, b.y, b.x, b.y + b.h), pointSegDist(x2, y2, b.x + b.w, b.y, b.x + b.w, b.y + b.h));
  corners.forEach(function (c) { best = Math.min(best, pointSegDist(c[0], c[1], x1, y1, x2, y2)); });
  return inside ? 0 : best;
}

/* Open Sans 700 advances for the hotel lines. The wider line sets the box. */
var youAre = { 14.5: 50.77, 16: 56.02, 18: 63.03 };
var hereDot = { 14.5: 34.91, 16: 38.52, 18: 43.34 };
var pinLabs = regions.match(/<text class="pin-label"[^>]*>[^<]*<\/text>/g);
assert.strictEqual(pinLabs.length, 2, "two hotel lines");
pinLabs.forEach(function (tag) {
  assert.strictEqual(attr(tag, "text-anchor"), "end", "hotel line anchor end");
  assert.strictEqual(num(tag, "x"), 96.4, "hotel line ends at 96.4");
});
var lineY = pinLabs.map(function (tag) { return num(tag, "y"); }).sort(function (a, b) { return a - b; });
assert.ok(Math.abs((lineY[0] + lineY[1]) / 2 - 198) < 0.2, "lines centred on y 198");
var view = regions.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
var viewW = parseFloat(view[1]);
var viewH = parseFloat(view[2]);
[14.5, 16, 18].forEach(function (fs) {
  var w = Math.max(youAre[fs], hereDot[fs]);
  var top = lineY[0] - fs / 2;
  var bot = lineY[1] + fs / 2;
  var box = { x: 96.4 - w, y: top, w: w, h: bot - top };
  assert.ok(box.x >= 4, "label box x " + box.x.toFixed(2) + " at " + fs);
  assert.ok(box.y >= 4, "label box inside the top edge at " + fs);
  assert.ok(box.x + box.w <= viewW - 4, "label box inside the right edge at " + fs);
  assert.ok(box.y + box.h <= viewH - 4, "label box inside the bottom edge at " + fs);
});
var here = (function () {
  var fs = 18;
  var w = Math.max(youAre[fs], hereDot[fs]);
  return { x: 96.4 - w, y: lineY[0] - fs / 2, w: w, h: (lineY[1] + fs / 2) - (lineY[0] - fs / 2) };
})();
var westTag = regions.match(/<text[^>]*class="lbl lbl-glyph"[^>]*data-for="west"[^>]*>/)[0];
var westBox = { x: num(westTag, "x") - 41.7 / 2, y: num(westTag, "y") - 9, w: 41.7, h: 18 };
assert.ok(gap(here, westBox) >= 4, "label is 4 units from West, gap " + gap(here, westBox).toFixed(2));
var rk = { x: 92.1, y: 224.0 };
var rkGap = (function () {
  var dx = Math.max(here.x - rk.x, rk.x - (here.x + here.w));
  var dy = Math.max(here.y - rk.y, rk.y - (here.y + here.h));
  if (dx > 0 && dy > 0) return Math.hypot(dx, dy);
  return Math.max(dx, dy);
})();
assert.ok(rkGap >= 4, "label is 4 units from the Reykjanes dot, gap " + rkGap.toFixed(2));
regions.replace(/<rect class="pill"[^>]*>/g, function (tag) {
  var pill = { x: num(tag, "x"), y: num(tag, "y"), w: num(tag, "width"), h: num(tag, "height") };
  assert.ok(gap(here, pill) >= 4, "label is 4 units from a pill, gap " + gap(here, pill).toFixed(2));
  return tag;
});
regions.replace(/points="([^"]+)"/g, function (_, points) {
  var pts = points.trim().split(/\s+/).map(function (pair) {
    var xy = pair.split(",");
    return [parseFloat(xy[0]), parseFloat(xy[1])];
  });
  for (var i = 0; i < pts.length - 1; i++) {
    var dist = boxSegDist(here, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    assert.ok(dist >= 4, "label is 4 units from a leader, gap " + dist.toFixed(2));
  }
  return _;
});

var hit = regions.match(/<rect class="pin-hit"[^>]*>/)[0];
var hitBox = { x: num(hit, "x"), y: num(hit, "y"), w: num(hit, "width"), h: num(hit, "height") };
assert.strictEqual(hitBox.x, 79);
assert.strictEqual(hitBox.y, 188);
assert.strictEqual(hitBox.w, 32);
assert.strictEqual(hitBox.h, 32);
[[114.8, 202.4], [92.1, 224.0]].forEach(function (c) {
  var inside = c[0] >= hitBox.x && c[0] <= hitBox.x + hitBox.w && c[1] >= hitBox.y && c[1] <= hitBox.y + hitBox.h;
  assert.ok(!inside, "dot " + c.join(",") + " is inside the hit rect");
});

var regionsWestfjords = 17.5 * 300 / 400;
var heroWestfjords = 16 * 340 / 400;
assert.ok(regionsWestfjords >= 13, "regions Westfjords computed " + regionsWestfjords.toFixed(2));
assert.ok(heroWestfjords >= 13, "hero Westfjords computed " + heroWestfjords.toFixed(2));
var wfTag = regions.match(/<text[^>]*class="lbl lbl-glyph"[^>]*data-for="westfjords"[^>]*>/)[0];
var wfBox = { x: num(wfTag, "x") - 87.61 / 2, y: num(wfTag, "y") - 17.5 / 2, w: 87.61, h: 17.5 };
assert.ok(gap(wfBox, westBox) >= 4, "Westfjords is 4 units from West, gap " + gap(wfBox, westBox).toFixed(2));

["hero", "regions"].forEach(function (which) {
  var block = which === "hero" ? hero : regions;
  var glyph = block.match(/<text[^>]*class="lbl lbl-glyph"[^>]*data-for="westfjords"[^>]*>[\s\S]*?<\/text>/);
  assert.ok(glyph, which + " westfjords glyph");
  assert.ok(glyph[0].indexOf("<tspan") === -1, which + " westfjords is one line");
  assert.ok(glyph[0].indexOf("Westfjords") !== -1, which + " westfjords word");
});

console.log("iceland-map.test.js ok", svgOnly(hero).length, svgOnly(regions).length);
