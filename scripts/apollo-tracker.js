"use strict";

/* Apollo website tracker was removed on 28 Dec 2026: the intent pixel returned HTTP 400
 * on every Iceland365 route. Builds must strip any leftover snippet and never insert it. */
var SNIPPET = '<script>function initApollo(){var n=Math.random().toString(36).substring(7),o=document.createElement("script");o.src="https://assets.apollo.io/micro/website-tracker/tracker.iife.js?nocache="+n,o.async=!0,o.defer=!0,o.onload=function(){window.trackingFunctions.onLoad({appId:"6ad4537e64a91700144c01a0"})},document.head.appendChild(o)}initApollo();</script>';

function insert(html) {
  if (html.indexOf(SNIPPET) === -1) return html;
  return html.split(SNIPPET + "\n").join("").split(SNIPPET).join("");
}

module.exports = {
  SNIPPET: SNIPPET,
  insert: insert
};
