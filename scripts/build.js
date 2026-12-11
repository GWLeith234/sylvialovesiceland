#!/usr/bin/env node
/* Run the story index and the sitemap rebuild.
 *   node scripts/build.js
 *   node scripts/build.js --check
 *
 * --check compares the generated files with what is committed. It does not write.
 */
"use strict";

var path = require("path");
var spawnSync = require("child_process").spawnSync;

var args = process.argv.slice(2);
["build-news.js", "build-directory.js", "build-sitemap.js", "check-directory.js"].forEach(function (name) {
  var r = spawnSync(process.execPath, [path.join(__dirname, name)].concat(args), { stdio: "inherit" });
  if (r.status) process.exit(r.status || 1);
});
