#!/usr/bin/env node
/* Fail the build when public directory files leak contact data or drop credits.
 *
 *   node scripts/check-directory.js
 *
 * Phone and kennitala scans skip ids, slugs and URLs. Overture ids are UUIDs
 * and are not phone numbers. official_website is checked as a host, not as a
 * substring, so lyfja.is is not treated as ja.is and ntt.com is not t.co.
 */
"use strict";

var fs = require("fs");
var path = require("path");

var ROOT = path.join(__dirname, "..");
var FORBIDDEN = ["phone", "email", "kennitala", "kennitala_internal", "legal_name", "address", "postal_code"];
var PHONE = /(?<![\d.])(?:\+?354[\s-]?)?[4-8]\d{2}[\s-]?\d{4}(?![\d.])/;
var PLUS354 = /\+354/;
var KENNITALA = /(?<!\d)\d{6}-\d{4}(?!\d)/;
var PHONE_LABEL = /(?:\b(?:sími|simi|tel)\b\s*[:.]?\s*\d|\bS:\s*\d)/i;
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var HOST_EXACT = ["ja.is", "t.co", "bit.ly", "business.site", "fb.me", "abnb.me"];
var HOST_PREFIX = ["facebook.", "instagram.", "twitter.", "tiktok.", "linkedin.", "booking.", "airbnb.", "tripadvisor.", "yelp."];
var CREDITS = [
  "Byggt á gögnum frá Ferðamálastofu",
  "Map data © OpenStreetMap contributors",
  "Places data: Overture Maps Foundation, overturemaps.org"
];
var ID_KEYS = {
  id: 1, slug: 1, url_slug: 1, overture_id: 1, ferdamalastofa_id: 1,
  official_website: 1, website_domain: 1, url: 1
};

var errors = [];

function fail(msg) { errors.push(msg); }

function hostname(url) {
  try {
    var h = new URL(url).hostname.toLowerCase().replace(/\.$/, "");
    if (h.indexOf("www.") === 0) h = h.slice(4);
    return h;
  } catch (e) {
    return "";
  }
}

function badHost(url) {
  var h = hostname(url);
  if (!h) return false;
  var i;
  for (i = 0; i < HOST_EXACT.length; i++) {
    if (h === HOST_EXACT[i] || h.slice(-(HOST_EXACT[i].length + 1)) === "." + HOST_EXACT[i]) return true;
  }
  var padded = "." + h;
  for (i = 0; i < HOST_PREFIX.length; i++) {
    var p = HOST_PREFIX[i];
    if (h.indexOf(p) === 0 || padded.indexOf("." + p) !== -1) return true;
  }
  return false;
}

function skipValue(key, value) {
  if (ID_KEYS[key]) return true;
  if (/_id$/.test(key) || /_slug$/.test(key)) return true;
  if (UUID.test(value)) return true;
  if (/^https?:\/\//i.test(value)) return true;
  return false;
}

function walk(node, key, file, trail) {
  if (Array.isArray(node)) {
    node.forEach(function (item) { walk(item, key, file, trail); });
    return;
  }
  if (!node || typeof node !== "object") {
    if (typeof node === "string") scanString(key || "", node, file, trail);
    return;
  }
  Object.keys(node).forEach(function (k) {
    if (FORBIDDEN.indexOf(k) !== -1) {
      fail(file + ": forbidden key \"" + k + "\" at " + trail);
    }
    if ((k === "official_website" || k === "website") && typeof node[k] === "string" && node[k] && badHost(node[k])) {
      fail(file + ": banned host in " + k + " (" + node[k] + ")");
    }
    walk(node[k], k, file, trail + "." + k);
  });
}

function scanString(key, value, file, trail) {
  if (!value || skipValue(key, value)) return;
  if (PLUS354.test(value) || PHONE.test(value)) {
    fail(file + ": phone-like text at " + trail + " (" + value.slice(0, 80) + ")");
  }
  if (KENNITALA.test(value)) {
    fail(file + ": kennitala-like text at " + trail);
  }
  if (PHONE_LABEL.test(value)) {
    fail(file + ": phone label at " + trail);
  }
}

function walkFiles(dir, out) {
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
    var p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(p, out);
    else out.push(p);
  });
}

function dataFiles() {
  var out = [];
  ["data/directory.json", "data/directory-build-stats.json"].forEach(function (rel) {
    var p = path.join(ROOT, rel);
    if (fs.existsSync(p)) out.push(p);
  });
  walkFiles(path.join(ROOT, "data/directory-src"), out);
  walkFiles(path.join(ROOT, "data/directory"), out);
  return out;
}

function htmlFiles() {
  var out = [];
  walkFiles(path.join(ROOT, "directory"), out);
  return out.filter(function (p) { return p.endsWith(".html") || p.endsWith(".json"); });
}

function checkJsonFile(file) {
  var text = fs.readFileSync(file, "utf8");
  var data;
  try { data = JSON.parse(text); }
  catch (e) { fail(file + ": invalid JSON"); return; }
  walk(data, "", path.relative(ROOT, file), "$");
}

function visibleHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/\s(?:href|src)="[^"]*"/gi, " ")
    .replace(/<[^>]+>/g, " ");
}

function checkHtmlFile(file) {
  var rel = path.relative(ROOT, file);
  var html = fs.readFileSync(file, "utf8");
  CREDITS.forEach(function (line) {
    if (html.indexOf(line) === -1) fail(rel + ": missing credit \"" + line + "\"");
  });
  if (html.indexOf("Remove or correct this listing") === -1) {
    fail(rel + ": missing removal link text");
  }
  if (html.indexOf("claim/#remove") === -1 && html.indexOf("claim/index.html#remove") === -1) {
    fail(rel + ": missing link to the removal form");
  }
  if (html.indexOf("/sources/") === -1 && html.indexOf("sources/") === -1) {
    fail(rel + ": missing sources link");
  }
  var ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || [];
  ld.forEach(function (block) {
    var raw = block.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
    try { walk(JSON.parse(raw), "", rel, "jsonld"); }
    catch (e) { fail(rel + ": invalid JSON-LD"); }
  });
  var hrefs = html.match(/(?:href|src)="(https?:\/\/[^"]+)"/g) || [];
  hrefs.forEach(function (hit) {
    var url = hit.replace(/^(?:href|src)="/, "").replace(/"$/, "");
    if (badHost(url)) fail(rel + ": banned host in link (" + url + ")");
  });
  var text = visibleHtml(html);
  var banned = [
    [/Vendasta|AdCellerant|\bXPR\b|Gilsi/i, "vendor or blocked name"],
    [/\bbreathtaking\b|\b24\/7\b|\bbureau|\bbureaus\b|\bdaily\b|\bevery day\b|\btomorrow\b/i, "banned word"]
  ];
  banned.forEach(function (pair) {
    if (pair[0].test(text)) fail(rel + ": " + pair[1]);
  });
  if (PLUS354.test(text) || PHONE.test(text)) fail(rel + ": phone-like text in page");
  if (KENNITALA.test(text)) fail(rel + ": kennitala-like text in page");
  if (PHONE_LABEL.test(text)) fail(rel + ": phone label in page");
}

function selfTest() {
  function assert(cond, msg) { if (!cond) fail("self-test: " + msg); }
  assert(badHost("https://www.booking.com/hotel") === true, "booking.com");
  assert(badHost("https://ja.is/foo") === true, "ja.is");
  assert(badHost("https://www.lyfja.is/") === false, "lyfja.is");
  assert(badHost("https://ntt.com.ru/x") === false, "ntt.com");
  assert(badHost("https://t.co/abc") === true, "t.co");
  assert(badHost("http://helicopter.is/") === false, "helicopter.is");
  assert(badHost("https://www.facebook.com/x") === true, "facebook");
  assert(badHost("https://fb.me/x") === true, "fb.me");
  assert(badHost("https://abnb.me/x") === true, "abnb.me");
  assert(FORBIDDEN.indexOf("postal_code") !== -1, "postal_code");
  assert(PHONE.test("call 699-2010 today") === true, "bare phone");
  assert(PHONE.test("64.129601") === false, "coordinate");
  assert(skipValue("overture_id", "aa49a40e-f695-4871-8083-a6931c0a6ff0") === true, "uuid skip");
  assert(KENNITALA.test("010190-1234") === true, "kennitala shape");
}

function main() {
  selfTest();
  dataFiles().forEach(checkJsonFile);
  htmlFiles().forEach(function (file) {
    if (file.endsWith(".json")) checkJsonFile(file);
    else checkHtmlFile(file);
  });
  if (!fs.existsSync(path.join(ROOT, "directory/index.html"))) {
    fail("directory/index.html is missing. Run: node scripts/build-directory.js");
  }
  if (errors.length) {
    console.error("Directory check failed (" + errors.length + "):");
    errors.slice(0, 40).forEach(function (msg) { console.error("  " + msg); });
    if (errors.length > 40) console.error("  … " + (errors.length - 40) + " more");
    process.exit(1);
  }
  console.log("Directory check passed (" + dataFiles().length + " data files, " + htmlFiles().length + " built files).");
}

main();
