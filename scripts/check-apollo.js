#!/usr/bin/env node
/* Fail when any HTML page is missing the Apollo website tracker, or has it more than once.
 * The snippet must be the real <script> element inside <head>, exactly once per page.
 *
 *   node scripts/check-apollo.js
 */
"use strict";

var fs = require("fs");
var path = require("path");
var apollo = require("./apollo-tracker");

var ROOT = path.join(__dirname, "..");
var errors = [];
var checked = 0;

function count(hay, needle) {
  var n = 0;
  var i = 0;
  while ((i = hay.indexOf(needle, i)) !== -1) {
    n += 1;
    i += needle.length;
  }
  return n;
}

function check(full) {
  var rel = path.relative(ROOT, full).split(path.sep).join("/");
  var html = fs.readFileSync(full, "utf8");
  var total = count(html, apollo.SNIPPET);
  var head = html.match(/<head>([\s\S]*?)<\/head>/);
  checked += 1;
  if (!head) {
    errors.push(rel + " has no <head>");
    return;
  }
  var inHead = count(head[1], apollo.SNIPPET);
  if (inHead !== 1 || total !== 1) {
    errors.push(rel + " has the Apollo snippet " + total + " time(s) in the file and " + inHead + " time(s) in <head>");
  }
}

function walk(dir) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
    if (ent.name === ".git" || ent.name === "node_modules") return;
    var full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full);
    else if (ent.name.endsWith(".html")) check(full);
  });
}

walk(ROOT);
if (errors.length) {
  console.error("Apollo tracker check failed (" + errors.length + " of " + checked + " HTML files).");
  errors.slice(0, 20).forEach(function (line) { console.error("  " + line); });
  process.exit(1);
}
console.log("Apollo tracker is in <head> exactly once on " + checked + " HTML pages.");
