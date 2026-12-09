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
var DEFAULT_IMAGE = ORIGIN + "img/kirkjufell.jpg";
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

function leadAbs(html) {
  var art = (html.match(/<article[\s\S]*?<\/article>/) || [""])[0];
  var imgs = art.match(/<img\b[^>]*>/g) || [];
  var i;
  for (i = 0; i < imgs.length; i++) {
    var src = (imgs[i].match(/\bsrc="([^"]+)"/) || [])[1] || "";
    if (!src || /sylvia\.jpg|flora|hotel201|\/ad-|ad-|lockup|qr-/.test(src)) continue;
    if (/^https?:\/\//.test(src)) return src;
    return ORIGIN + src.replace(/^\.\//, "");
  }
  return DEFAULT_IMAGE;
}

function ensureHeads(file, html) {
  var next = html;
  var isArticle = /^article.*\.html$/.test(file);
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
  if (isArticle && !/property="og:image"/.test(next)) {
    var image = leadAbs(next);
    var block = [
      '  <meta property="og:image" content="' + image + '">',
      '  <meta name="twitter:card" content="summary_large_image">',
      '  <meta name="twitter:image" content="' + image + '">'
    ].join("\n");
    if (!/<link rel="canonical" href="[^"]*">/.test(next)) throw new Error(file + " canonical insert failed.");
    next = next.replace(/(<link rel="canonical" href="[^"]*">)/, "$1\n" + block);
  } else if (isArticle && !/name="twitter:image"/.test(next)) {
    var existing = (next.match(/property="og:image" content="([^"]+)"/) || [])[1] || DEFAULT_IMAGE;
    var tw = [
      '  <meta name="twitter:card" content="summary_large_image">',
      '  <meta name="twitter:image" content="' + existing + '">'
    ].join("\n");
    next = next.replace(/(<meta property="og:image" content="[^"]*">)/, "$1\n" + tw);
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
    return {
      href: file,
      title: title,
      date: iso,
      dateLabel: dateLabel(iso),
      region: regionOf(file, html),
      summary: summary,
      image: leadAbs(html).replace(ORIGIN, "")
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
  lines.push('            <img src="' + esc(lead.image) + '" alt="">');
  lines.push('            <p class="kicker">' + esc(lead.region) + " · " + esc(lead.dateLabel) + "</p>");
  lines.push("            <h1>" + esc(lead.title) + "</h1>");
  lines.push('            <p class="teaser">' + esc(lead.summary) + "</p>");
  lines.push("          </a>");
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
  var lines = ['        <ol class="news-list">'];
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
