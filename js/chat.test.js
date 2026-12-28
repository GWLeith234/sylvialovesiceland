/* Sylvia chat wiring. Run: node js/chat.test.js */
var fs = require("fs");
var path = require("path");
var assert = require("assert");
var root = path.join(__dirname, "..");
var chat = fs.readFileSync(path.join(__dirname, "chat.js"), "utf8");
var css = fs.readFileSync(path.join(root, "css", "sylvia-bar.css"), "utf8");
var sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
var privacy = fs.readFileSync(path.join(root, "privacy.html"), "utf8");

["img/sylvia-bar-96.webp", "img/sylvia-bar-192.webp", "img/sylvia-bar-96.jpg", "img/sylvia-bar-192.jpg"].forEach(function (rel) {
  var n = fs.statSync(path.join(root, rel)).size;
  assert.ok(n > 400 && n < 12000, rel + " should be a few KB, got " + n);
});
assert.ok(fs.statSync(path.join(root, "sylvia.jpg")).size > 100000, "full portrait stays in the repo");

assert.ok(chat.indexOf("img/sylvia-bar-96.webp") !== -1, "bar uses the small face");
assert.ok(chat.indexOf('class="sy-face" src="sylvia.jpg"') === -1, "bar does not use the full portrait");
assert.ok(chat.indexOf("sy-connect-face") !== -1 && chat.indexOf('asset("sylvia.jpg")') !== -1, "opening panel uses the full portrait");
assert.ok(chat.indexOf("requestIdleCallback") !== -1, "idle load");
assert.ok(chat.indexOf("saveData") !== -1 && chat.indexOf('"2g"') !== -1, "save-data and 2g stay on tap");
assert.ok(chat.indexOf("Hi, I'm Sylvia. Opening the chat\u2026") !== -1, "greeting line");
assert.ok(chat.indexOf("Sylvia could not connect. Try again, or close this.") !== -1, "error line");
assert.ok(chat.indexOf(">Try again<") !== -1, "retry control is a button");
assert.ok(chat.indexOf(">Close chat<") !== -1, "close control is a button");
assert.ok(chat.indexOf("Chat did not open") === -1, "retry is a button, not a dead sentence");
assert.ok(chat.indexOf('consent() === "granted"') !== -1, "idle preload follows an accept");
assert.ok(chat.indexOf("function openBudget") !== -1 && chat.indexOf("45000") !== -1, "slow links get a long open wait");
assert.ok(chat.indexOf("scriptReadyAt") !== -1, "open wait starts when the script is ready");
assert.ok(chat.indexOf("preconnect") !== -1 && chat.indexOf("dns-prefetch") !== -1, "connection hints");
var hosts = chat.match(/https:\/\/[a-z0-9.-]+/g) || [];
assert.ok(hosts.length >= 3, "script lists the widget hosts");
assert.ok(chat.indexOf("sdkPromise") !== -1, "single in-flight SDK load");
assert.ok(chat.indexOf("\u2014") === -1 && chat.indexOf("\u2013") === -1, "no dash characters in chat script copy");

var block = css.split("/* sy-connect:")[1] || "";
assert.ok(block.length > 200, "opening panel CSS is one named block");
assert.ok(block.indexOf(".sy-connect-dots") !== -1, "typing dots");
assert.ok(block.indexOf("prefers-reduced-motion") !== -1, "dots respect reduced motion");
assert.ok(block.indexOf("min-height: 44px") !== -1, "controls are at least 44px");
assert.ok(block.indexOf("var(--paper, #ffffff)") !== -1, "paper has a fallback");
assert.ok(block.indexOf("var(--line, #dce6e0)") !== -1, "line has a fallback");
assert.ok(block.indexOf("var(--forest, #1F4D3A)") !== -1, "forest has a fallback");
assert.ok(block.indexOf("0 4px 12px") !== -1, "panel uses the dock shadow");
assert.ok(css.indexOf(".sy-btn picture") !== -1, "picture does not change the bar");

assert.ok(sw.indexOf('VERSION = "2026-12-27.1"') !== -1, "cache version bumped");
assert.ok(sw.indexOf("sylvia-bar-96.webp") !== -1 && sw.indexOf("sylvia-bar-192.jpg") !== -1, "avatars precached");
assert.ok(sw.indexOf("function networkOnlyPage") !== -1, "HTML stays network only");
assert.ok(sw.indexOf('req.mode === "navigate"') !== -1, "navigations still network only");

assert.ok(privacy.indexOf("does not load when a page opens") !== -1, "privacy page matches the load rule");
assert.ok(privacy.indexOf("opens the chat drawer immediately") !== -1, "a tap opens chat without waiting on analytics");
assert.ok(chat.indexOf("sy-drawer") !== -1, "branded trip drawer");
assert.ok(chat.indexOf('queryFlag("sylvia")') !== -1, "QR ?sylvia=1 opens Ask Sylvia");
assert.ok(chat.indexOf("qrHoldSylvia") !== -1, "Ask Sylvia waits while the QR install prompt is up");
assert.ok(chat.indexOf("function tap(") !== -1 && chat.indexOf("tap();") !== -1, "QR open uses the existing drawer tap");
assert.ok(chat.indexOf("startLive()") !== -1, "live chat still starts from the drawer button");
assert.ok(chat.indexOf("Answer the choice above to start chat.") === -1, "chat is not gated on the analytics banner");
assert.ok(privacy.indexOf('If you click "No thanks", the chat code loads only when you tap') !== -1, "no thanks loads on tap");
assert.ok(privacy.indexOf("No thanks") !== -1 && privacy.indexOf("Accept analytics") !== -1, "privacy page names both choices");

var html = fs.readdirSync(root).filter(function (f) { return f.endsWith(".html"); });
var barPages = 0;
html.forEach(function (f) {
  var t = fs.readFileSync(path.join(root, f), "utf8");
  if (t.indexOf("js/chat.js") === -1) return;
  barPages++;
  assert.ok(t.indexOf("sylvia.jpg") !== -1 || f.indexOf("checkout") === 0, f + " keeps the portrait for non-bar uses, or has no portrait");
});
assert.ok(barPages > 10, "chat is on the site pages");
console.log("ok chat wiring, pages=" + barPages);
