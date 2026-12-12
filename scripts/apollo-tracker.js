"use strict";

/* Official Apollo Website Visitor Tracking snippet. Keep this string verbatim. */
var SNIPPET = '<script>function initApollo(){var n=Math.random().toString(36).substring(7),o=document.createElement("script");o.src="https://assets.apollo.io/micro/website-tracker/tracker.iife.js?nocache="+n,o.async=!0,o.defer=!0,o.onload=function(){window.trackingFunctions.onLoad({appId:"6ad4537e64a91700144c01a0"})},document.head.appendChild(o)}initApollo();</script>';

function indentBefore(html, offset) {
  var lineStart = html.lastIndexOf("\n", offset) + 1;
  var indent = html.slice(lineStart, offset);
  return /^[ \t]*$/.test(indent) ? indent : "";
}

/* Insert the tracker once, immediately after the viewport meta (or charset, or <head>). */
function insert(html) {
  if (html.indexOf(SNIPPET) !== -1) return html;
  var patterns = [
    /<meta name="viewport" content="[^"]*">/,
    /<meta charset="utf-8">/,
    /<head>/
  ];
  var i;
  for (i = 0; i < patterns.length; i++) {
    var m = patterns[i].exec(html);
    if (!m) continue;
    var indent = indentBefore(html, m.index);
    var block = m[0] + "\n" + indent + SNIPPET;
    return html.slice(0, m.index) + block + html.slice(m.index + m[0].length);
  }
  return html;
}

module.exports = {
  SNIPPET: SNIPPET,
  insert: insert
};
