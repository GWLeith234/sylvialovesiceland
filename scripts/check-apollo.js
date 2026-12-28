#!/usr/bin/env node
/* Fail when any HTML page still contains the retired Apollo website tracker.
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

function check(full) {
  var rel = path.relative(ROOT, full).split(path.sep).join("/");
  var html = fs.readFileSync(full, "utf8");
  checked += 1;
  if ((apollo.SNIPPET && html.indexOf(apollo.SNIPPET) !== -1) || html.indexOf("aplo-evnt.com") !== -1 || html.indexOf("assets.apollo.io/micro/website-tracker") !== -1) {
    errors.push(rel + " still includes the retired Apollo tracker");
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
console.log("Apollo tracker is absent on " + checked + " HTML pages.");
