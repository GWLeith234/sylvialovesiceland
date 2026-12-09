#!/usr/bin/env node
/* Rebuild the story catalog from article HTML.
 * Article files are the source of truth. This writes data/articles.json,
 * the news list in news.html, and the home Latest cards in index.html.
 * It also fills a missing canonical link, og:image, and twitter:image.
 * A missing meta description is an error: write that from the story.
 *
 *   node scripts/build-news.js
 *   node scripts/build-news.js --check
 */
"use strict";

var fs = require("fs");
var path = require("path");

var ROOT = path.join(__dirname, "..");
var ORIGIN = "https://gwleith234.github.io/sylvialovesiceland/";
/* kirkjufell.jpg has no licence on record. banner-east.jpg is Seyðisfjörður, Mustang Joe, CC0. */
var DEFAULT_PATH = "img/banner-east.jpg";
var DEFAULT_IMAGE = ORIGIN + DEFAULT_PATH;
var DEFAULT_ALT = "Seyðisfjörður in East Iceland, with lupins in the foreground";
var UNLICENSED_SHARE = ORIGIN + "img/kirkjufell.jpg";
var AI_LINE = "Stories are AI-drafted from cited official sources. Bylines are AI personas.";
var PINNED_DESCRIPTION = {
  "article-2026-12-05-fljotagong-tunnel-siglufjordur.html": "A planned tunnel on the road into Siglufjörður has moved a step closer. Comments on the impact assessment report can be sent until 15 January 2027."
};
var CHECK = process.argv.indexOf("--check") !== -1;
var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

var REGION_BY_FILE = {
  "article-fimmvorduhals.html": "South",
  "article-gilsi.html": "National",
  "article-north.html": "North",
  "article-reykjanes.html": "Reykjanes",
  "article-reykjavik.html": "Reykjavík",
  "article-riff.html": "Reykjavík",
  "article-south.html": "South",
  "article-west.html": "West",
  "article-westfjords.html": "Westfjords",
  "article.html": "North"
};

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), "utf8");
}

function write(file, text) {
  fs.writeFileSync(path.join(ROOT, file), text);
}

function decode(s) {
  return String(s)
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function htmlFiles() {
  return fs.readdirSync(ROOT).filter(function (f) { return f.endsWith(".html"); }).sort();
}

function articleFiles() {
  return htmlFiles().filter(function (f) { return /^article.*\.html$/.test(f); });
}

function canonicalUrl(file) {
  return file === "index.html" ? ORIGIN : ORIGIN + file;
}

function leadInfo(html) {
  var art = (html.match(/<article[\s\S]*?<\/article>/) || [""])[0];
  var imgs = art.match(/<img\b[^>]*>/g) || [];
  var i;
  for (i = 0; i < imgs.length; i++) {
    var tag = imgs[i];
    var src = (tag.match(/\bsrc="([^"]+)"/) || [])[1] || "";
    if (!src || /sylvia\.jpg|flora|hotel201|\/ad-|ad-|lockup|qr-/.test(src)) continue;
    var alt = decode((tag.match(/\balt="([^"]*)"/) || [])[1] || "").replace(/\s+/g, " ").trim();
    var abs = /^https?:\/\//.test(src) ? src : ORIGIN + src.replace(/^\.\//, "");
    var rel = abs.indexOf(ORIGIN) === 0 ? abs.slice(ORIGIN.length) : abs;
    return { abs: abs, path: rel, alt: alt || DEFAULT_ALT };
  }
  return null;
}

function shareFor(html) {
  return leadInfo(html) || { abs: DEFAULT_IMAGE, path: DEFAULT_PATH, alt: DEFAULT_ALT };
}

function upsertMeta(html, attr, key, content) {
  var re = new RegExp("(<meta " + attr + '="' + key + '" content=")[^"]*(")');
  if (re.test(html)) return html.replace(re, "$1" + content + "$2");
  return null;
}

function insertAfter(html, re, block) {
  if (!re.test(html)) return html;
  return html.replace(re, "$1\n" + block);
}

function dropNewsroomClaim(html) {
  return html
    .replace(/Virtual correspondent\. Stories are AI-assisted and edited by the Iceland365 newsroom\./g, AI_LINE)
    .replace(/Stories are AI-assisted and edited by the Iceland365 newsroom\./g, AI_LINE)
    .replace(/Stories are AI-assisted and edited by the newsroom\./g, AI_LINE);
}

function ensureHeads(file, html) {
  var next = dropNewsroomClaim(html);
  var isArticle = /^article.*\.html$/.test(file);
  if (PINNED_DESCRIPTION[file]) {
    var pinned = upsertMeta(next, "name", "description", PINNED_DESCRIPTION[file]);
    if (!pinned) throw new Error(file + " has no meta description to pin.");
    next = pinned;
  }
  if (isArticle && !/name="description"/.test(next)) {
    throw new Error(file + " has no meta description. Write one from the story's first paragraph, then run this script again.");
  }
  if (!/rel="canonical"/.test(next)) {
    var canon = '  <link rel="canonical" href="' + canonicalUrl(file) + '">';
    if (/<meta name="description" content="[^"]*">/.test(next)) {
      next = next.replace(/(<meta name="description" content="[^"]*">)/, "$1\n" + canon);
    } else if (/<title>[^<]*<\/title>/.test(next)) {
      next = next.replace(/(<title>[^<]*<\/title>)/, "$1\n" + canon);
    } else {
      throw new Error(file + " has no title to attach a canonical link to.");
    }
  }
  if (isArticle) {
    var share = shareFor(next);
    var desc = (next.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
    var ogImage = upsertMeta(next, "property", "og:image", share.abs);
    if (ogImage) {
      next = ogImage;
    } else {
      next = insertAfter(next, /(<link rel="canonical" href="[^"]*">)/, '  <meta property="og:image" content="' + share.abs + '">');
    }
    if (!/name="twitter:card"/.test(next)) {
      next = insertAfter(next, /(<meta property="og:image" content="[^"]*">)/, '  <meta name="twitter:card" content="summary_large_image">');
    }
    var twImage = upsertMeta(next, "name", "twitter:image", share.abs);
    if (twImage) {
      next = twImage;
    } else {
      next = insertAfter(next, /(<meta name="twitter:card" content="[^"]*">)/, '  <meta name="twitter:image" content="' + share.abs + '">');
    }
    if (desc) {
      var ogDesc = upsertMeta(next, "property", "og:description", desc);
      next = ogDesc || insertAfter(next, /(<meta name="description" content="[^"]*">)/, '  <meta property="og:description" content="' + desc + '">');
      var twDesc = upsertMeta(next, "name", "twitter:description", desc);
      next = twDesc || insertAfter(next, /(<meta property="og:description" content="[^"]*">)/, '  <meta name="twitter:description" content="' + desc + '">');
    }
    if (share.abs !== UNLICENSED_SHARE && (next.indexOf('property="og:image" content="' + UNLICENSED_SHARE + '"') !== -1 || next.indexOf('name="twitter:image" content="' + UNLICENSED_SHARE + '"') !== -1)) {
      throw new Error(file + " still shares img/kirkjufell.jpg, which has no licence.");
    }
  } else {
    next = next.replace(
      /(content=")https:\/\/gwleith234\.github\.io\/sylvialovesiceland\/img\/kirkjufell\.jpg(")/g,
      "$1" + DEFAULT_IMAGE + "$2"
    );
    var pageImage = (next.match(/property="og:image" content="([^"]+)"/) || [])[1] || "";
    if (pageImage) {
      if (!/name="twitter:card"/.test(next)) {
        next = insertAfter(next, /(<meta property="og:image" content="[^"]*">)/, '  <meta name="twitter:card" content="summary_large_image">');
      }
      var pageTw = upsertMeta(next, "name", "twitter:image", pageImage);
      next = pageTw || insertAfter(next, /(<meta name="twitter:card" content="[^"]*">)/, '  <meta name="twitter:image" content="' + pageImage + '">');
    }
  }
  if (/edited by the(?: Iceland365)? newsroom|checked by the(?: Iceland365)? newsroom/i.test(next)) {
    throw new Error(file + " still says the newsroom edited or checked a story.");
  }
  return next;
}

function textOf(html, re) {
  var m = html.match(re);
  if (!m) return "";
  return decode(m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function isoFrom(file, html) {
  var named = file.match(/^article-(\d{4})-(\d{2})-(\d{2})-/);
  if (named) return named[1] + "-" + named[2] + "-" + named[3];
  var kicker = textOf(html, /<p class="kicker">([\s\S]*?)<\/p>/);
  var m = kicker.match(/(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/i);
  if (!m) return "";
  var month = MONTHS.findIndex(function (name) { return name.toLowerCase() === m[2].toLowerCase(); }) + 1;
  var day = String(m[1]).padStart(2, "0");
  var mon = String(month).padStart(2, "0");
  return m[3] + "-" + mon + "-" + day;
}

function dateLabel(iso) {
  var p = iso.split("-");
  return Number(p[2]) + " " + MONTHS[Number(p[1]) - 1] + " " + p[0];
}

function regionOf(file, html) {
  var line = textOf(html, /<p class="tc-line">([\s\S]*?)<\/p>/);
  if (line) return line;
  return REGION_BY_FILE[file] || "Iceland";
}

function summaryOf(html) {
  var desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
  desc = decode(desc).replace(/\s+/g, " ").trim();
  if (desc) return desc;
  var dek = textOf(html, /<p class="dek">([\s\S]*?)<\/p>/);
  return dek;
}

function catalog() {
  var rows = articleFiles().map(function (file) {
    var html = read(file);
    var iso = isoFrom(file, html);
    var title = textOf(html, /<h1>([\s\S]*?)<\/h1>/);
    if (!iso) throw new Error(file + " has no publication date in the filename or kicker.");
    if (!title) throw new Error(file + " has no h1.");
    var summary = summaryOf(html);
    if (!summary) throw new Error(file + " has no summary.");
    var share = shareFor(html);
    return {
      href: file,
      title: title,
      date: iso,
      dateLabel: dateLabel(iso),
      region: regionOf(file, html),
      summary: summary,
      image: share.path,
      imageAlt: share.alt
    };
  });
  rows.sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.href < b.href ? 1 : a.href > b.href ? -1 : 0;
  });
  return rows;
}

function homeHtml(rows) {
  var lead = rows[0];
  var rest = rows.slice(1, 4);
  var lines = [];
  lines.push('        <article class="latest">');
  lines.push('          <a href="' + esc(lead.href) + '">');
  lines.push('            <img src="' + esc(lead.image) + '" alt="' + esc(lead.imageAlt) + '">');
  lines.push('            <p class="kicker">' + esc(lead.region) + " · " + esc(lead.dateLabel) + "</p>");
  lines.push("            <h1>" + esc(lead.title) + "</h1>");
  lines.push('            <p class="teaser">' + esc(lead.summary) + "</p>");
  lines.push("          </a>");
  lines.push('          <p class="byline-note">' + esc(AI_LINE) + "</p>");
  lines.push("        </article>");
  lines.push('        <div class="latest-more">');
  rest.forEach(function (row) {
    lines.push('          <a class="news-card" href="' + esc(row.href) + '">');
    lines.push('            <p class="kicker">' + esc(row.region) + " · " + esc(row.dateLabel) + "</p>");
    lines.push("            <h3>" + esc(row.title) + "</h3>");
    lines.push("            <p>" + esc(row.summary) + "</p>");
    lines.push("          </a>");
  });
  lines.push("        </div>");
  return lines.join("\n");
}

function newsHtml(rows) {
  var lines = [
    '        <p class="byline-note">' + esc(AI_LINE) + "</p>",
    '        <ol class="news-list">'
  ];
  rows.forEach(function (row) {
    lines.push("          <li>");
    lines.push('            <a href="' + esc(row.href) + '">');
    lines.push('              <p class="kicker">' + esc(row.region) + " · " + esc(row.dateLabel) + "</p>");
    lines.push("              <h2>" + esc(row.title) + "</h2>");
    lines.push('              <p class="summary">' + esc(row.summary) + "</p>");
    lines.push("            </a>");
    lines.push("          </li>");
  });
  lines.push("        </ol>");
  return lines.join("\n");
}

function replaceMarked(html, start, end, inner) {
  var re = new RegExp(start.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\\s\\S]*?" + end.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!re.test(html)) throw new Error("Missing markers " + start + " ... " + end);
  return html.replace(re, start + "\n" + inner + "\n        " + end);
}

function jsonText(rows) {
  return JSON.stringify({
    source: "Generated by scripts/build-news.js from article HTML. Do not edit by hand.",
    articles: rows
  }, null, 2) + "\n";
}

function main() {
  var changed = [];
  htmlFiles().forEach(function (file) {
    var before = read(file);
    var after = ensureHeads(file, before);
    if (after !== before) {
      changed.push(file);
      if (!CHECK) write(file, after);
    }
  });

  var rows = catalog();
  var indexNext = replaceMarked(read("index.html"), "<!-- BUILD:HOME-LATEST -->", "<!-- /BUILD:HOME-LATEST -->", homeHtml(rows));
  var newsNext = replaceMarked(read("news.html"), "<!-- BUILD:NEWS -->", "<!-- /BUILD:NEWS -->", newsHtml(rows));
  var jsonNext = jsonText(rows);
  var indexBefore = read("index.html");
  var newsBefore = read("news.html");
  var jsonBefore = fs.existsSync(path.join(ROOT, "data/articles.json")) ? read("data/articles.json") : "";

  if (indexNext !== indexBefore) changed.push("index.html#latest");
  if (newsNext !== newsBefore) changed.push("news.html#list");
  if (jsonNext !== jsonBefore) changed.push("data/articles.json");

  if (CHECK) {
    if (changed.length) {
      console.error("News index is stale. Run: node scripts/build-news.js");
      console.error(changed.join("\n"));
      process.exit(1);
    }
    console.log("News index matches " + rows.length + " articles.");
    return;
  }

  write("index.html", indexNext);
  write("news.html", newsNext);
  write("data/articles.json", jsonNext);
  console.log("Wrote " + rows.length + " articles. Newest: " + rows[0].href);
}

main();
