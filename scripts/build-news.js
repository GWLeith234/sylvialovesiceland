#!/usr/bin/env node
/* Rebuild the story catalog from article HTML.
 * Article files are the source of truth. This writes data/articles.json,
 * the news list in news.html, and the home Latest cards in index.html.
 * It also fills a missing canonical link, og:image, and twitter:image,
 * and inserts AdSense verification tags once, early in <head>. The retired Apollo tracker is stripped if found.
 * A missing meta description is an error: write that from the story.
 *
 *   node scripts/build-news.js
 *   node scripts/build-news.js --check
 */
"use strict";

var fs = require("fs");
var path = require("path");
var apollo = require("./apollo-tracker");
var adsense = require("./adsense-head");

var ROOT = path.join(__dirname, "..");
var ORIGIN = "https://iceland365.is/";
/* The only allowed share image. Seyðisfjörður, Mustang Joe, CC0. */
var DEFAULT_PATH = "img/banner-east.jpg";
var DEFAULT_IMAGE = ORIGIN + DEFAULT_PATH;
/* Per-story share image: one named exception to the rule above. George approved the
 * type card for this story's link preview on 15 Dec 2026 (CC BY-SA photos stay out of og:image). */
var SHARE_OVERRIDE = {
  "article-2026-12-15-olfusa-bridge-tower-rises.html": "img/news/2026-12-15/08-olfusa-og-type-card-16x9.jpg",
  "article-2026-12-27-late-december-sunrise-iceland-short-days.html": "img/lagoon-jokulsarlon.jpg",
  "index.html": "img/lagoon-jokulsarlon.jpg"
};
function shareImageFor(file) {
  return ORIGIN + (SHARE_OVERRIDE[file] || DEFAULT_PATH);
}
var AI_LINE = "Stories are AI-drafted from cited sources. Persona bylines are AI.";
var OLD_AI_LINE = "Stories are AI-drafted from cited official sources. Bylines are AI personas.";
var GILSI_LINE = "Sponsored profile, drafted with AI assistance.";
var WEST_ALT = "Búðakirkja, the black church at Búðir on Snæfellsnes";
var WEST_CREDIT = 'Photo: <a href="https://commons.wikimedia.org/wiki/File:The_Black_Church_in_Iceland.jpg">Daniel Oberhaus</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>';
var BANNED_FILE = ["kirkju", "fell.jpg"].join("");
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
  "article.html": "North",
  "article-2026-12-05-christmas-city-reykjavik-weekend.html": "Reykjavík",
  "article-2026-12-05-fljotagong-tunnel-siglufjordur.html": "North",
  "article-2026-12-05-herjolfur-sails-to-thorlakshofn.html": "South",
  "article-2026-12-06-arbaer-open-air-museum-christmas-programme.html": "Capital",
  "article-2026-12-06-jokulsarlon-advent-weekends-vatnajokull-np.html": "South",
  "article-2026-12-06-svinafellsjokull-met-office-advice.html": "South",
  "article-2026-12-08-bathing-lagoon-vat-24-percent-tax-bill.html": "National",
  "article-2026-12-08-iceland-itinerary-landing-day-lagoons.html": "Capital, Reykjanes, South, North",
  "article-2026-12-08-wednesday-bright-cold-northern-lights-forecast.html": "National"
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

function shareFor() {
  return { abs: DEFAULT_IMAGE, path: DEFAULT_PATH };
}

function upsertMeta(html, attr, key, content) {
  var re = new RegExp("(<meta " + attr + '="' + key + '" content=")[^"]*(")');
  if (re.test(html)) return html.replace(re, function (_, start, end) { return start + content + end; });
  return null;
}

function insertAfter(html, re, block) {
  if (!re.test(html)) return html;
  return html.replace(re, "$1\n" + block);
}

function dropNewsroomClaim(html) {
  return html
    .split(OLD_AI_LINE).join(AI_LINE)
    .replace(/Virtual correspondent\. Stories are AI-assisted and edited by the Iceland365 newsroom\./g, AI_LINE)
    .replace(/Stories are AI-assisted and edited by the Iceland365 newsroom\./g, AI_LINE)
    .replace(/Stories are AI-assisted and edited by the newsroom\./g, AI_LINE);
}

function applyWestCredit(file, html) {
  var next = html;
  /* article-west.html keeps its own story lead (Malarrif, PR #50 photo list). Do not repaint that figure. */
  if (file === "index.html") {
    next = next.replace(
      /<p class="zs-credit">[\s\S]*?<\/p>/,
      '<p class="zs-credit">' + WEST_CREDIT + "</p>"
    );
  }
  return next;
}

function forceShareImages(html, file) {
  var image = shareImageFor(file);
  var next = html.replace(/(<meta property="og:image" content=")[^"]*(")/g, "$1" + image + "$2");
  next = next.replace(/(<meta name="twitter:image" content=")[^"]*(")/g, "$1" + image + "$2");
  if (/property="og:image"/.test(next)) {
    if (!/name="twitter:card"/.test(next)) {
      next = insertAfter(next, /(<meta property="og:image" content="[^"]*">)/, '  <meta name="twitter:card" content="summary_large_image">');
    }
    if (!/name="twitter:image"/.test(next)) {
      next = insertAfter(next, /(<meta name="twitter:card" content="[^"]*">)/, '  <meta name="twitter:image" content="' + image + '">');
    }
  }
  return next;
}

function ensureHeads(file, html) {
  var next = applyWestCredit(file, dropNewsroomClaim(html));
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
  next = forceShareImages(next, file);
  if (isArticle) {
    var desc = (next.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
    if (!/property="og:image"/.test(next)) {
      next = insertAfter(next, /(<link rel="canonical" href="[^"]*">)/, '  <meta property="og:image" content="' + shareFor().abs + '">');
      next = forceShareImages(next, file);
    }
    if (desc) {
      var ogDesc = upsertMeta(next, "property", "og:description", desc);
      next = ogDesc || insertAfter(next, /(<meta name="description" content="[^"]*">)/, '  <meta property="og:description" content="' + desc + '">');
      var twDesc = upsertMeta(next, "name", "twitter:description", desc);
      next = twDesc || insertAfter(next, /(<meta property="og:description" content="[^"]*">)/, '  <meta name="twitter:description" content="' + desc + '">');
    }
  }
  if (file === "article-gilsi.html") {
    next = next.replace(/<p class="byline-note">[\s\S]*?<\/p>/, '<p class="byline-note">' + GILSI_LINE + "</p>");
  }
  if (/edited by the(?: Iceland365)? newsroom|checked by the(?: Iceland365)? newsroom/i.test(next)) {
    throw new Error(file + " still says the newsroom edited or checked a story.");
  }
  if (isArticle) next = ensureVideoLd(next);
  return adsense.insert(apollo.insert(next));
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

var YT_ID = /^[A-Za-z0-9_-]{11}$/;
var VIDEO_LD = /<script type="application\/ld\+json">\{"@context":"https:\/\/schema.org","@type":"VideoObject"[\s\S]*?<\/script>/;

function attrOf(html, name) {
  var m = html.match(new RegExp(name + '="([^"]*)"'));
  return m ? decode(m[1]) : "";
}

function captionOf(figureHtml) {
  var raw = (figureHtml.match(/<figcaption>([\s\S]*?)<\/figcaption>/) || [])[1] || "";
  raw = raw.replace(/<noscript>[\s\S]*?<\/noscript>/g, " ");
  return decode(raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function videoOf(html) {
  var fig = html.match(/<figure class="yt-facade"[^>]*>[\s\S]*?<\/figure>/);
  if (!fig) return null;
  var block = fig[0];
  var youtubeId = attrOf(block, "data-yt-id").trim();
  if (!YT_ID.test(youtubeId)) return null;
  var kind = attrOf(block, "data-yt-kind").trim();
  var aspect = kind === "episode" ? "16:9" : "9:16";
  var title = attrOf(block, "data-yt-title").trim();
  var caption = captionOf(block);
  var uploadDate = attrOf(block, "data-yt-upload").trim();
  if (!title || !caption || !uploadDate) return null;
  return {
    youtubeId: youtubeId,
    aspect: aspect,
    title: title,
    caption: caption,
    uploadDate: uploadDate
  };
}

function videoJsonLd(video) {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: video.title,
    description: video.caption,
    thumbnailUrl: "https://i.ytimg.com/vi/" + video.youtubeId + "/hqdefault.jpg",
    uploadDate: video.uploadDate,
    embedUrl: "https://www.youtube-nocookie.com/embed/" + video.youtubeId,
    contentUrl: "https://www.youtube.com/watch?v=" + video.youtubeId
  };
}

function ensureVideoLd(html) {
  var video = videoOf(html);
  var next = html.replace(/\n  <script type="application\/ld\+json">\{"@context":"https:\/\/schema.org","@type":"VideoObject"[\s\S]*?<\/script>/, "");
  if (!video) return next;
  var tag = '  <script type="application/ld+json">' + JSON.stringify(videoJsonLd(video)) + "</script>";
  if (/<script type="application\/ld\+json">\{"@context":"https:\/\/schema.org","@type":"Article"[\s\S]*?<\/script>/.test(next)) {
    return next.replace(/(<script type="application\/ld\+json">\{"@context":"https:\/\/schema.org","@type":"Article"[\s\S]*?<\/script>)/, "$1\n" + tag);
  }
  return insertAfter(next, /(<link rel="canonical" href="[^"]*">)/, tag);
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
    var row = {
      href: file,
      title: title,
      date: iso,
      dateLabel: dateLabel(iso),
      region: regionOf(file, html),
      summary: summary
    };
    var video = videoOf(html);
    if (video) row.video = video;
    return row;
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
  lines.push('            <p class="kicker">' + esc(lead.region) + " · " + esc(lead.dateLabel) + "</p>");
  lines.push("            <h2>" + esc(lead.title) + "</h2>");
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

function assertSitePolicy() {
  var files = [];
  var problems = [];
  function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
      if (ent.name === ".git" || ent.name === "scripts" || ent.name === "node_modules") return;
      var full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(html|js|css|json|svg|webmanifest)$/.test(ent.name)) files.push(full);
    });
  }
  walk(ROOT);
  files.forEach(function (full) {
    var rel = path.relative(ROOT, full);
    var text = fs.readFileSync(full, "utf8");
    if (text.indexOf(BANNED_FILE) !== -1) problems.push(rel + " references " + BANNED_FILE);
    if (!full.endsWith(".html")) return;
    var tags = text.match(/<meta\b[^>]*(?:og:image|twitter:image)[^>]*>/g) || [];
    tags.forEach(function (tag) {
      if (tag.indexOf("banner-west.jpg") !== -1) problems.push(rel + " uses banner-west.jpg as a share image");
      else if (SHARE_OVERRIDE[rel]) {
        if (tag.indexOf(SHARE_OVERRIDE[rel]) === -1) problems.push(rel + " share image must be " + SHARE_OVERRIDE[rel]);
      } else if (tag.indexOf("banner-east.jpg") === -1) problems.push(rel + " share image must be img/banner-east.jpg");
    });
  });
  if (problems.length) {
    console.error("Build failed.");
    problems.forEach(function (line) { console.error(line); });
    process.exit(1);
  }
}

function main() {
  assertSitePolicy();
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
  var newsBeforeSva = read("news.html");
  var svaNews = "";
  var svaMatch = newsBeforeSva.match(/<!-- SVA:START -->[\s\S]*?<!-- SVA:END -->/);
  if (svaMatch) svaNews = svaMatch[0];
  var newsNext = replaceMarked(newsBeforeSva, "<!-- BUILD:NEWS -->", "<!-- /BUILD:NEWS -->", newsHtml(rows));
  if (svaNews && newsNext.indexOf("<!-- SVA:START -->") === -1) {
    newsNext = newsNext.replace("<!-- /BUILD:NEWS -->", "<!-- /BUILD:NEWS -->\n        " + svaNews);
  }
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
    assertSitePolicy();
    console.log("News index matches " + rows.length + " articles.");
    return;
  }

  write("index.html", indexNext);
  write("news.html", newsNext);
  write("data/articles.json", jsonNext);
  assertSitePolicy();
  console.log("Wrote " + rows.length + " articles. Newest: " + rows[0].href);
}

main();
