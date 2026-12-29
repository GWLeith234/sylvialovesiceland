/* PWA installer wiring, including Iceland Today QR ?pwa=1. Run: node js/pwa.test.js */
var fs = require("fs");
var path = require("path");
var assert = require("assert");
var root = path.join(__dirname, "..");
var pwa = fs.readFileSync(path.join(__dirname, "pwa.js"), "utf8");
var docs = fs.readFileSync(path.join(root, "docs", "PWA.md"), "utf8");
var chat = fs.readFileSync(path.join(__dirname, "chat.js"), "utf8");

function has(hay, needle, msg) {
  assert.ok(hay.indexOf(needle) !== -1, msg || ("missing " + needle));
}

has(pwa, "var ENABLED = true", "kill switch stays on by default");
has(pwa, "var DWELL_MS = 12000", "normal visits still wait 12 seconds");
has(pwa, "var DAYS = 14", "normal visits still keep the 14-day cooldown");
has(pwa, "if (!qrPwa && !scrolled)", "normal visits still wait for the first scroll");
has(pwa, 'queryFlag("pwa")', "QR scans use ?pwa=1");
has(pwa, "if (qrPwa) return true", "QR scans skip the dismissed cooldown");
has(pwa, 'r.s === "installed"', "installed visits still hide the prompt");
has(pwa, "if (standalone()) return false", "standalone mode still hides the prompt");
has(pwa, "if (!qrPwa && consentPending()) return waitForConsent()", "normal visits still wait for the consent banner");
has(pwa, "qrPwa", "QR scans can surface the install prompt without waiting on consent");
has(pwa, "beforeinstallprompt", "Android install uses beforeinstallprompt");
has(pwa, "Add to Home screen", "Android fallback hint when the install event has not fired");
has(pwa, "Tap Share", "iOS Safari keeps Share instructions");
has(pwa, "Add&nbsp;to&nbsp;Home&nbsp;Screen", "iOS Safari keeps Add to Home Screen instructions");
has(pwa, "qrHoldSylvia", "combined QR links still expose the Sylvia release hook");
has(pwa, "releaseSylvia()", "QR scans release Ask Sylvia immediately");
has(pwa, "i365-pwa-qr-done", "prompt release notifies Ask Sylvia");
has(pwa, ".i365-pwa.qr{z-index:2147482500", "QR prompt sits above the Sylvia dock and under consent");
has(docs, "?pwa=1", "PWA notes document the QR install flag");
has(docs, "?sylvia=1", "PWA notes document the QR Sylvia flag");
has(chat, "tap();", "Sylvia QR open uses the drawer, not a silent SDK load");
assert.ok(pwa.indexOf("gtag(") === -1, "installer still does not call gtag");
has(pwa, 'addEventListener("controllerchange"', "update refresh listens for controllerchange");
has(pwa, "if (!hadController)", "first service worker install does not show the update bar");
has(pwa, "Refresh now", "open tabs get a one-click refresh prompt");
assert.ok(pwa.indexOf("\u2014") === -1 && pwa.indexOf("\u2013") === -1, "pwa.js visible copy has no em or en dashes");
has(pwa, "data-a=\\\"dismiss\\\"", "update bar is dismissible");
has(pwa, "i365-update", "update bar uses a dedicated class so it does not shift layout");
has(pwa, "i365-update-actions", "desktop update buttons stay in one nowrap group");
has(pwa, "flex-wrap:nowrap", "update buttons do not wrap onto a second line");
console.log("ok pwa qr wiring");
