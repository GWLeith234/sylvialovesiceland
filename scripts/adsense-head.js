"use strict";

/* Google AdSense site verification tags. Keep these strings verbatim. */
var CLIENT = "ca-pub-5180253703498756";
var META = '<meta name="google-adsense-account" content="' + CLIENT + '">';
var SCRIPT = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT + '" crossorigin="anonymous"></script>';
var BLOCK = META + "\n" + SCRIPT;

function indentBefore(html, offset) {
  var lineStart = html.lastIndexOf("\n", offset) + 1;
  var indent = html.slice(lineStart, offset);
  return /^[ \t]*$/.test(indent) ? indent : "";
}

function insert(html) {
  if (html.indexOf(META) !== -1 && html.indexOf(SCRIPT) !== -1) return html;
  var next = html;
  if (next.indexOf(META) === -1 || next.indexOf(SCRIPT) === -1) {
    var patterns = [
      /<script>function initApollo\(\)[\s\S]*?initApollo\(\);<\/script>/,
      /<meta name="viewport" content="[^"]*">/,
      /<meta charset="utf-8">/,
      /<head>/
    ];
    var i;
    for (i = 0; i < patterns.length; i++) {
      var m = patterns[i].exec(next);
      if (!m) continue;
      var indent = indentBefore(next, m.index);
      var block = m[0] + "\n" + indent + META + "\n" + indent + SCRIPT;
      next = next.slice(0, m.index) + block + next.slice(m.index + m[0].length);
      break;
    }
  }
  return next;
}

module.exports = {
  CLIENT: CLIENT,
  META: META,
  SCRIPT: SCRIPT,
  BLOCK: BLOCK,
  insert: insert
};
