#!/usr/bin/env node
/* Stamp short content hashes onto local css/*.css and js/*.js HTML references.
 *   node scripts/asset-version.js
 *   node scripts/asset-version.js --check
 *
 * Hashes are the first 10 hex chars of SHA-256. External scripts, fonts, images,
 * and sw.js stay untouched. Directory and creator builders call withHash() so
 * generated pages stay in sync with this stamp.
 */
"use strict";

var fs = require("fs");
var path = require("path");
var crypto = require("crypto");

var ROOT = path.join(__dirname, "..");
var HASH_LEN = 10;
var CHECK = process.argv.indexOf("--check") !== -1;
var SKIP_DIRS = {
  ".git": 1,
  node_modules: 1,
  img: 1,
  fonts: 1,
  data: 1,
  css: 1,
  js: 1,
  scripts: 1
};

var hashCache = Object.create(null);

function fileHash(abs) {
  if (hashCache[abs]) return hashCache[abs];
  var buf = fs.readFileSync(abs);
  var hex = crypto.createHash("sha256").update(buf).digest("hex").slice(0, HASH_LEN);
  hashCache[abs] = hex;
  return hex;
}

function stripQuery(url) {
  var i = String(url || "").search(/[?#]/);
  return i === -1 ? String(url || "") : String(url).slice(0, i);
}

function isExternal(url) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url);
}

function localAssetRel(fromFile, url) {
  if (!url || isExternal(url)) return "";
  var clean = stripQuery(url).replace(/\\/g, "/");
  if (!clean || clean.charAt(0) === "#") return "";
  var abs = path.resolve(path.dirname(fromFile), clean);
  var rel = path.relative(ROOT, abs).split(path.sep).join("/");
  if (rel.indexOf("..") === 0) return "";
  if (/^css\/[^/]+\.css$/.test(rel) || /^js\/[^/]+\.js$/.test(rel)) return rel;
  return "";
}

function withHash(fromFile, url) {
  var rel = localAssetRel(fromFile, url);
  if (!rel) return url;
  var hash = fileHash(path.join(ROOT, rel));
  return stripQuery(url) + "?v=" + hash;
}

function hashedUrlForRoot(rootPrefix, assetRel) {
  var hash = fileHash(path.join(ROOT, assetRel));
  return rootPrefix + assetRel + "?v=" + hash;
}

function stampHtml(html, filePath) {
  var next = html.replace(/<link\b([^>]*?)>/gi, function (full, attrs) {
    if (!/\brel\s*=\s*(["']?)stylesheet\1/i.test(attrs) && !/\brel\s*=\s*["']stylesheet["']/i.test(attrs)) {
      return full;
    }
    return full.replace(/\bhref\s*=\s*(["'])([^"']+)\1/i, function (m, q, href) {
      var stamped = withHash(filePath, href);
      return "href=" + q + stamped + q;
    });
  });
  next = next.replace(/<script\b([^>]*?)>/gi, function (full, attrs) {
    if (!/\bsrc\s*=/i.test(attrs)) return full;
    return full.replace(/\bsrc\s*=\s*(["'])([^"']+)\1/i, function (m, q, src) {
      var stamped = withHash(filePath, src);
      return "src=" + q + stamped + q;
    });
  });
  return next;
}

function htmlFiles(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
    if (SKIP_DIRS[ent.name]) return;
    var abs = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      htmlFiles(abs, out);
      return;
    }
    if (ent.name.endsWith(".html")) out.push(abs);
  });
}

function collectMismatches(html, filePath) {
  var problems = [];
  function checkUrl(kind, url) {
    var rel = localAssetRel(filePath, url);
    if (!rel) return;
    var want = stripQuery(url) + "?v=" + fileHash(path.join(ROOT, rel));
    if (url !== want) problems.push(kind + " " + url + " should be " + want);
  }
  html.replace(/<link\b([^>]*?)>/gi, function (full, attrs) {
    if (!/\brel\s*=\s*(["']?)stylesheet\1/i.test(attrs) && !/\brel\s*=\s*["']stylesheet["']/i.test(attrs)) {
      return full;
    }
    var m = /\bhref\s*=\s*(["'])([^"']+)\1/i.exec(attrs);
    if (m) checkUrl("stylesheet", m[2]);
    return full;
  });
  html.replace(/<script\b([^>]*?)>/gi, function (full, attrs) {
    var m = /\bsrc\s*=\s*(["'])([^"']+)\1/i.exec(attrs);
    if (m) checkUrl("script", m[2]);
    return full;
  });
  return problems;
}

function run(checkOnly) {
  var files = [];
  htmlFiles(ROOT, files);
  var stale = [];
  var wrote = 0;
  files.forEach(function (abs) {
    var html = fs.readFileSync(abs, "utf8");
    if (checkOnly) {
      var problems = collectMismatches(html, abs);
      if (problems.length) stale.push(path.relative(ROOT, abs).split(path.sep).join("/") + ": " + problems[0]);
      return;
    }
    var next = stampHtml(html, abs);
    if (next !== html) {
      fs.writeFileSync(abs, next);
      wrote += 1;
    }
  });
  if (checkOnly) {
    if (stale.length) {
      console.error("Asset hashes are stale (" + stale.length + " HTML files). Run: node scripts/asset-version.js");
      stale.slice(0, 20).forEach(function (line) { console.error("  " + line); });
      process.exit(1);
    }
    console.log("Asset hashes match " + files.length + " HTML pages.");
    return;
  }
  console.log("Stamped asset hashes on " + wrote + " of " + files.length + " HTML pages.");
}

module.exports = {
  HASH_LEN: HASH_LEN,
  fileHash: fileHash,
  withHash: withHash,
  hashedUrlForRoot: hashedUrlForRoot,
  stampHtml: stampHtml,
  localAssetRel: localAssetRel,
  collectMismatches: collectMismatches
};

if (require.main === module) run(CHECK);
