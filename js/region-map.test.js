"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
var css = fs.readFileSync(path.join(__dirname, "..", "css", "site.css"), "utf8");
var m = /<div class="iceland-map">([\s\S]*?)<\/svg>/.exec(html); assert(m, "regions map svg present");
var svg = m[1];
var regions = ["westfjords", "west", "north", "east", "south", "reykjavik", "reykjanes"];
var fills = {};
regions.forEach(function (r) {
  var re = new RegExp('<a class="z z-' + r + '" href="region-' + r + '\\.html" aria-label="[^"]+ region"><path d="([^"]+)"');
  var a = re.exec(svg); assert(a, r + " region link");
  var verts = (a[1].match(/[ML]?-?\d/g) || []).length;
  assert(a[1].split(" ").length / 2 > 30, r + " has real coastline detail");
  assert(fs.existsSync(path.join(__dirname, "..", "region-" + r + ".html")), "region-" + r + ".html exists");
  var f = new RegExp("\\.iceland-map \\.z-" + r + " \\{ --rf: (#[0-9a-fA-F]{6}); \\}").exec(css); assert(f, r + " fill");
  fills[f[1]] = true;
});
assert.strictEqual(Object.keys(fills).length, 7, "seven distinct fills");
assert(!/you are here/i.test(svg), "no fake you-are-here pin");
assert(/openstreetmap\.org\/copyright/.test(html), "OSM credit");
console.log("region-map: ok");
// Kit FIX round (PR #59): hit pads, focus ring, South contrast, leader, credit underline
function rect(cls) { var r = new RegExp('<a class="z z-' + cls + ' zl"[^>]*tabindex="-1" aria-hidden="true"><rect class="hit" x="([\\d.]+)" y="([\\d.]+)" width="([\\d.]+)" height="([\\d.]+)"').exec(svg); assert(r, cls + " sea hit pad"); return r.slice(1).map(Number); }
var rv = rect("reykjavik"), rn = rect("reykjanes");
assert(rv[0] + rv[2] <= 80, "Reykjavik pad ends over the sea (x<=80)");
assert(rv[3] >= 59 && rn[3] >= 59, "sea pads at least 59 units tall (44px in the 300px column)");
assert(rv[1] + rv[3] <= rn[1], "Reykjavik and Reykjanes pads do not overlap");
var pin = /<a class="pin-link" href="201\.html"[^>]*><rect class="hit" x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="([\d.]+)"/.exec(svg);
assert(pin && Number(pin[2]) >= 59 && Number(pin[1]) >= 49, "201 Hotel pin has a 44px tap pad");
var lead = /class="lead" d="M[\d.]+ [\d.]+L([\d.]+) ([\d.]+)"/.exec(svg); assert(lead, "Reykjavik leader");
assert(Math.hypot(Number(lead[1]) - 97.5, Number(lead[2]) - 212.3) >= 10, "Reykjavik leader stops clear of the 201 Hotel dot");
assert(/\.z:focus-visible path:first-child \{[^}]*stroke: #122126/.test(css), "focus ring is ink #122126");
assert(/\.z-reykjavik:focus-visible path:first-child,\s*\.iceland-map \.z-reykjanes:focus-visible path:first-child \{ stroke: #F7F4EA; \}/.test(css), "Reykjavik and Reykjanes focus ring is cream");
assert(!/#F28C28; stroke-width: 3/.test(css), "old orange focus ring removed");
assert(/--rf: #4A5A5C/.test(css) && /filter="url\(#coast\)"/.test(svg), "South is muted #4A5A5C and coastline outline on");
assert(/\.map-credit a \{[^}]*text-decoration: underline/.test(css), "OSM credit link underlined");
console.log("region-map kit fixes: ok");
