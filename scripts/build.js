#!/usr/bin/env node
/* Run the story index, the directory, the creator directory, the sitemap, the retired Apollo tracker check,
 * and the local CSS/JS content-hash stamp.
 *   node scripts/build.js
 *   node scripts/build.js --check
 *
 * --check compares the generated files with what is committed. It does not write.
 * The Apollo check always reads the HTML pages. It does not write.
 * The asset-hash check fails when a local stylesheet or script URL is missing the current ?v= hash.
 */
"use strict";

var path = require("path");
var spawnSync = require("child_process").spawnSync;

var args = process.argv.slice(2);
["build-news.js", "build-directory.js", "build-creators.js", "build-sitemap.js", "check-directory.js", "check-apollo.js", "build-sylvia-video-ads.js", "asset-version.js"].forEach(function (name) {
  var r = spawnSync(process.execPath, [path.join(__dirname, name)].concat(args), { stdio: "inherit" });
  if (r.status) process.exit(r.status || 1);
});
