#!/usr/bin/env node
/* Rebuild sitemap.xml from the HTML pages in the site root.
 * lastmod is the git commit date of that file (git log -1 --format=%cs).
 * Pages with a noindex robots tag are left out. The sitemap does not list itself.
 *
 * Run this after the commit that changed the pages, then commit sitemap.xml
 * on its own. A second commit does not change the HTML dates, so the check stays true.
 *
 *   node scripts/build-sitemap.js
 *   node scripts/build-sitemap.js --check
 */
"use strict";

var fs = require("fs");
var path = require("path");
var spawnSync = require("child_process").spawnSync;

var ROOT = path.join(__dirname, "..");
var ORIGIN = "https://gwleith234.github.io/sylvialovesiceland/";
var CHECK = process.argv.indexOf("--check") !== -1;

function lastmod(file) {
  var r = spawnSync("git", ["log", "-1", "--format=%cs", "--", file], { cwd: ROOT, encoding: "utf8" });
  var day = (r.stdout || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  return new Date().toISOString().slice(0, 10);
}

function pages() {
  return fs.readdirSync(ROOT).filter(function (f) {
    if (!f.endsWith(".html")) return false;
    var html = fs.readFileSync(path.join(ROOT, f), "utf8");
    if (/name="robots" content="noindex"/.test(html)) return false;
    return true;
  }).sort(function (a, b) {
    if (a === "index.html") return -1;
    if (b === "index.html") return 1;
    return a < b ? -1 : a > b ? 1 : 0;
  });
}

function build() {
  var files = pages();
  var lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
  ];
  files.forEach(function (file) {
    var loc = file === "index.html" ? ORIGIN : ORIGIN + file;
    lines.push("  <url><loc>" + loc + "</loc><lastmod>" + lastmod(file) + "</lastmod></url>");
  });
  lines.push("</urlset>");
  lines.push("");
  return { xml: lines.join("\n"), count: files.length };
}

function main() {
  var built = build();
  var dest = path.join(ROOT, "sitemap.xml");
  var current = fs.existsSync(dest) ? fs.readFileSync(dest, "utf8") : "";
  if (CHECK) {
    if (current !== built.xml) {
      console.error("sitemap.xml is stale (" + built.count + " URLs). Run: node scripts/build-sitemap.js");
      process.exit(1);
    }
    console.log("sitemap.xml matches " + built.count + " URLs.");
    return;
  }
  fs.writeFileSync(dest, built.xml);
  console.log("Wrote sitemap.xml with " + built.count + " URLs.");
}

main();
