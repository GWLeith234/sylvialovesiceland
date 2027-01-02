/* Mobile P0/P1 checks. Run: node js/mobile-fixes.test.js */
var fs = require("fs");
var path = require("path");
var assert = require("assert");
var vm = require("vm");
var root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

var css = read("css/mobile-fixes.css");
var js = read("js/mobile-fixes.js");
var alerts = read("js/safetravel-alerts.js");
var chat = read("js/chat.js");
var newsBuild = read("scripts/build-news.js");
var index = read("index.html");
var news = read("news.html");
var roads = read("roads.html");

assert.ok(css.indexOf(".yt-facade") === -1, "mobile CSS does not target Sprint 1 video facades");
assert.ok(js.indexOf("yt-facade") === -1, "mobile JS does not move Sprint 1 video nodes");
assert.ok(css.indexOf("--deep-green") !== -1, "booking CTA uses Deep Green");
assert.ok(css.indexOf("#F28C28") === -1, "retired orange is unused");
assert.ok(index.indexOf("css/mobile-fixes.css") !== -1, "homepage loads mobile CSS");
assert.ok(index.indexOf("js/mobile-fixes.js") !== -1, "homepage loads mobile JS");
assert.ok(index.indexOf('class="mf-book"') !== -1, "homepage has Book tours");
assert.ok(index.indexOf("siglufjordur-roads-closed") !== -1, "homepage lead is the Siglufjordur safety story");
assert.ok(index.indexOf("6LN5-f4ddgw") !== -1, "homepage keeps the pinned Iceland Today episode");
assert.ok(news.indexOf("mf-news-more") !== -1, "news page has Load more");
assert.ok(roads.indexOf("Load live road map") !== -1, "roads map is tap to load");
assert.ok(!/<iframe[^>]*src="https:\/\/vegasja\.vegagerdin\.is\/eng\/"/.test(roads), "Vegasja iframe is not loaded up front");
assert.ok(chat.indexOf("Suggest a tour for me") !== -1, "tour prompt is first");
assert.ok(chat.indexOf("startLive()") !== -1, "tap starts live chat");
assert.ok(chat.indexOf("sylvia-fab") !== -1, "launcher uses sylvia-fab");
assert.ok(newsBuild.indexOf("pickLead") !== -1, "build picks a safety lead");
assert.ok(newsBuild.indexOf("mf-home-promos") !== -1, "promos have their own homepage slot");

var sandbox = { String: String, RegExp: RegExp, Math: Math, Number: Number, isFinite: isFinite };
vm.createContext(sandbox);
var extracted = alerts.match(/var MONTH = [\s\S]*?function noDash\(s\) \{[\s\S]*?\n  \}/);
assert.ok(extracted, "noDash is present");
vm.runInContext(extracted[0] + "\nthis.noDash = noDash;", sandbox);
assert.strictEqual(sandbox.noDash("Dec 31 \u2013 Jan 1: Strong winds"), "Dec 31 to Jan 1: Strong winds");
assert.ok(sandbox.noDash("Dec 31 \u2013 Jan 1: Strong winds").indexOf("Dec 31: Jan 1:") === -1, "date range is not colon split");

var units = alerts.match(/function convertUnits\(s\) \{[\s\S]*?\n  \}/);
assert.ok(units, "convertUnits is present");
vm.runInContext(units[0] + "\nthis.convertUnits = convertUnits;", sandbox);
assert.ok(sandbox.convertUnits("Strong wind 15-25 m/s (54-90 km/h)").indexOf("mph") !== -1, "wind speeds show both units");

assert.ok(news.indexOf("Load more") !== -1, "pagination controls exist");
assert.ok(news.indexOf('id="mf-news-category"') !== -1, "news category filter exists");
assert.ok(news.indexOf('id="mf-news-region"') !== -1, "news region filter exists");
assert.ok(news.indexOf('id="mf-news-status"') !== -1, "news live status exists");
assert.ok(js.indexOf("newsState.show += 12") !== -1, "Load more reveals 12 more stories");
assert.ok(js.indexOf("history.replaceState") !== -1, "news filters persist in the URL");
assert.ok(js.indexOf("fab.style.visibility = \"visible\"") !== -1, "FAB collision check does not toggle body class while measuring");
assert.ok(css.indexOf("min-height: 60px") !== -1, "collapsed header can shrink to 60px");
assert.ok(css.indexOf("bottom: var(--mf-nav) !important") !== -1, "consent sits flush on the bottom nav");
assert.ok(read("data/iceland-today.json").indexOf('"youtubeId": "6LN5-f4ddgw"') !== -1, "Sprint 1 episode pin is preserved");
var lead = (index.match(/id="home-lead"[\s\S]*?<\/article>/) || [""])[0];
assert.ok(lead.indexOf("\u2014") === -1 && lead.indexOf("\u2013") === -1, "homepage lead has no em or en dash");
assert.strictEqual(sandbox.noDash("Dec 31 - Jan 1: Strong winds"), "Dec 31 to Jan 1: Strong winds");
assert.strictEqual(sandbox.noDash("Dec 31: Dec 31: Strong winds"), "Dec 31: Strong winds");

var newsItems = news.match(/<ol class="news-list">[\s\S]*?<\/ol>/)[0];
assert.ok(newsItems.indexOf("sylvia-northern-lights") === -1, "promotional stories stay out of the news list");
assert.ok((newsItems.match(/<li data-mf-category=/g) || []).length >= 12, "news list keeps every editorial story in static HTML");

assert.ok(js.indexOf("existing.click()") === -1, "search toggle does not click the header button");
assert.ok(js.indexOf('panel.id = "hd-search-panel"') !== -1, "search toggle creates the header panel");
assert.ok(read("js/site.js").indexOf("window.SLI.toggleSearch(btn)") !== -1, "header search delegates to the shared toggle");
assert.ok(css.indexOf("height: auto !important") !== -1, "opened mobile nav drops the legacy 51px height");
assert.ok(css.indexOf("gap: 4px") !== -1, "Book tours keeps a gap between the two words");
assert.ok(js.indexOf(".sva-book") !== -1 && js.indexOf("[data-booking-cta]") !== -1, "launcher collision query covers booking CTAs on the full document");
assert.ok(js.indexOf(".zone-map-wrap") !== -1 && js.indexOf(".zone-map-open") !== -1, "launcher steps aside when it would cover the region map");
assert.ok(css.indexOf("color: var(--paper) !important") !== -1, "episode title uses cream on the night panel");
assert.ok(css.indexOf("roads-frame-live iframe") !== -1 && css.indexOf("max-height: 100% !important") !== -1, "Vegasja iframe stays inside the mobile map frame");
assert.ok(css.indexOf("min-width: 0") !== -1 && css.indexOf("max-width: 100%") !== -1, "news and roads grids stay inside the viewport");
assert.ok(chat.indexOf("hideLiveStatus") !== -1, "live chat hides the opening status once the iframe is ready");
assert.ok(chat.indexOf("watchLiveSlot()") !== -1, "related stories remeasure the live chat slot");
assert.ok(read("js/dwell.js").indexOf(".slot-alert .st-alert-bar") !== -1, "tap inflation skips the collapsed alert bar");
assert.ok(css.indexOf("min-height: 44px !important") !== -1 && css.indexOf("st-alert-toggle") !== -1, "alert Details and Dismiss keep 44px tap targets");
assert.ok(css.indexOf("padding: 0 2px 0 8px !important") !== -1, "alert icon is inset from the left viewport edge");
assert.ok(js.indexOf('body.classList.contains("dir-page")') !== -1, "Directory header Search focuses the page field");
assert.ok(chat.indexOf("filledPrompt === prompt") !== -1, "tour prompt is filled into the composer once");
assert.ok(css.indexOf("max-height: 600px") !== -1 && css.indexOf("#sy-drawer-follow") !== -1, "short screens free chat slot height");

console.log("mobile-fixes.test.js ok");
