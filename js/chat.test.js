/* Sylvia chat speed wiring. Run: node js/chat.test.js */
var fs = require("fs");
var path = require("path");
var assert = require("assert");
var root = path.join(__dirname, "..");
var chat = fs.readFileSync(path.join(__dirname, "chat.js"), "utf8");
var css = fs.readFileSync(path.join(root, "css", "sylvia-bar.css"), "utf8");
var sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");

["img/sylvia-bar-96.webp", "img/sylvia-bar-192.webp", "img/sylvia-bar-96.jpg", "img/sylvia-bar-192.jpg"].forEach(function (rel) {
  var n = fs.statSync(path.join(root, rel)).size;
  assert.ok(n > 400 && n < 12000, rel + " should be a few KB, got " + n);
});
assert.ok(fs.statSync(path.join(root, "sylvia.jpg")).size > 100000, "full sylvia.jpg stays in the repo");

assert.ok(chat.indexOf("img/sylvia-bar-96.webp") !== -1, "bar uses the webp face");
assert.ok(chat.indexOf('src="sylvia.jpg"') === -1 && chat.indexOf("FACE = \"sylvia.jpg\"") === -1, "bar no longer requests the full photo");
assert.ok(chat.indexOf("requestIdleCallback") !== -1, "idle load");
assert.ok(chat.indexOf("saveData") !== -1 && chat.indexOf('"2g"') !== -1, "save-data and 2g stay on tap");
assert.ok(chat.indexOf("Connecting to Sylvia") !== -1, "connecting shell copy");
assert.ok(chat.indexOf("preconnect") !== -1 && chat.indexOf("dns-prefetch") !== -1, "connection hints");
assert.ok(chat.indexOf("cdn.apigateway.co") !== -1, "cdn origin");
assert.ok(chat.indexOf("conversation-prod.apigateway.co") !== -1, "config origin");
assert.ok(chat.indexOf("lexicon-prod.apigateway.co") !== -1, "translation origin");
assert.ok(chat.indexOf("sdkPromise") !== -1, "single in-flight SDK load");
assert.ok(/Vendasta|AdCellerant|\bXPR\b/i.test(chat + css) === false, "no vendor names in chat UI code");
assert.ok(chat.indexOf("—") === -1 && chat.indexOf("–") === -1, "no dash characters in chat script copy");

assert.ok(css.indexOf(".sy-panel") !== -1, "shell styles");
assert.ok(css.indexOf(".sy-btn picture") !== -1, "picture does not change the bar");

assert.ok(sw.indexOf('VERSION = "2026-12-09.1"') !== -1, "cache version bumped");
assert.ok(sw.indexOf("sylvia-bar-96.webp") !== -1 && sw.indexOf("sylvia-bar-192.jpg") !== -1, "avatars precached");
assert.ok(sw.indexOf("function networkOnlyPage") !== -1, "HTML stays network only");
assert.ok(sw.indexOf('req.mode === "navigate"') !== -1, "navigations still network only");

var html = fs.readdirSync(root).filter(function (f) { return f.endsWith(".html"); });
var barPages = 0;
html.forEach(function (f) {
  var t = fs.readFileSync(path.join(root, f), "utf8");
  if (t.indexOf("js/chat.js") === -1) return;
  barPages++;
  assert.ok(t.indexOf("sylvia.jpg") !== -1 || f.indexOf("checkout") === 0, f + " keeps sylvia.jpg for non-bar uses, or has no portrait");
});
assert.ok(barPages > 10, "chat is on the site pages");
console.log("ok chat speed assets and wiring, pages=" + barPages);
