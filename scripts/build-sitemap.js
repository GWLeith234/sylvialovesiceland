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

function gitDates() {
  var r = spawnSync("git", ["log", "--format=%cs", "--name-only"], {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024
  });
  var map = {};
  var date = "";
  String(r.stdout || "").split("\n").forEach(function (line) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(line)) date = line;
    else if (line && date && !map[line]) map[line] = date;
  });
  return map;
}

var DATES = null;
function lastmod(file) {
  if (!DATES) DATES = gitDates();
  if (DATES[file]) return DATES[file];
  return new Date().toISOString().slice(0, 10);
}

function htmlFiles(dir, prefix, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
    var rel = prefix ? prefix + "/" + ent.name : ent.name;
    var abs = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === "node_modules" || ent.name === ".git" || ent.name === "img" || ent.name === "css" || ent.name === "js" || ent.name === "fonts" || ent.name === "data" || ent.name === "scripts") return;
      htmlFiles(abs, rel, out);
      return;
    }
    if (!ent.name.endsWith(".html")) return;
    var html = fs.readFileSync(abs, "utf8");
    if (/name="robots" content="noindex"/.test(html)) return;
    out.push(rel);
  });
}

function pages() {
  var root = fs.readdirSync(ROOT).filter(function (f) {
    if (!f.endsWith(".html")) return false;
    var html = fs.readFileSync(path.join(ROOT, f), "utf8");
    if (/name="robots" content="noindex"/.test(html)) return false;
    return true;
  }).sort(function (a, b) {
    if (a === "index.html") return -1;
    if (b === "index.html") return 1;
    return a < b ? -1 : a > b ? 1 : 0;
  });
  var nested = [];
  if (fs.existsSync(path.join(ROOT, "directory"))) htmlFiles(path.join(ROOT, "directory"), "directory", nested);
  if (fs.existsSync(path.join(ROOT, "creators"))) htmlFiles(path.join(ROOT, "creators"), "creators", nested);
  nested.sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; });
  return root.concat(nested);
}

function build() {
  var files = pages();
  var lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
  ];
  files.forEach(function (file) {
    var loc;
    if (file === "index.html") loc = ORIGIN;
    else if (/\/index\.html$/.test(file)) loc = ORIGIN + file.replace(/index\.html$/, "");
    else loc = ORIGIN + file;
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
