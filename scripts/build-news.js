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

function editorialMap() {
  var file = path.join(ROOT, "data/mobile-editorial.json");
  if (!fs.existsSync(file)) return {};
  try {
    var data = JSON.parse(fs.readFileSync(file, "utf8"));
    return (data && data.articles) || {};
  } catch (e) {
    return {};
  }
}

function icelandToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Atlantic/Reykjavik", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function detectKind(file, html, meta) {
  if (meta && meta.kind) return meta.kind;
  var kicker = textOf(html, /<p class="kicker">([\s\S]*?)<\/p>/);
  if (/^Our desk's pick/.test(kicker) || /^Sponsored/.test(kicker) || file === "article-gilsi.html") return "promo";
  return "news";
}

function detectSafety(html, meta) {
  if (meta && typeof meta.safety === "boolean") return meta.safety;
  var kicker = textOf(html, /<p class="kicker">([\s\S]*?)<\/p>/);
  var title = textOf(html, /<h1>([\s\S]*?)<\/h1>/);
  if (!/(Safety|Roads|Weather|River hazard)/i.test(kicker)) return false;
  return /(warning|closure|closed|avalanche|eruption|hazard|disruption)/i.test(title);
}

function detectCategory(html, meta) {
  if (meta && meta.category) return meta.category;
  var kicker = textOf(html, /<p class="kicker">([\s\S]*?)<\/p>/);
  var title = textOf(html, /<h1>([\s\S]*?)<\/h1>/);
  var blob = kicker + " " + title;
  if (/(Safety|Roads|avalanche|closure|closed)/i.test(blob)) return "safety-and-roads";
  if (/Weather|wind|snow|frost|warning/i.test(blob)) return "weather";
  if (/Event|festival|bonfire|culture|museum|concert/i.test(blob)) return "events-and-culture";
  if (/Our desk's pick|tour|lagoon|hotel/i.test(blob)) return "travel";
  return "business-and-local-news";
}

function regionSlugs(region) {
  var raw = String(region || "");
  var out = [];
  function add(s) { if (out.indexOf(s) === -1) out.push(s); }
  if (/Nationwide|Countrywide|National|All Iceland|^Iceland$/i.test(raw)) add("all");
  if (/Capital|Reykjav/i.test(raw)) add("capital");
  if (/South/i.test(raw)) add("south");
  if (/North/i.test(raw)) add("north");
  if (/East/i.test(raw)) add("east");
  if (/Westfjord/i.test(raw)) add("westfjords");
  else if (/\bWest\b/i.test(raw)) add("west");
  if (/Reykjanes/i.test(raw)) add("reykjanes");
  if (!out.length) add("all");
  return out;
}

function catalog() {
  var editorial = editorialMap();
  var rows = articleFiles().map(function (file) {
    var html = read(file);
    var iso = isoFrom(file, html);
    var title = textOf(html, /<h1>([\s\S]*?)<\/h1>/);
    if (!iso) throw new Error(file + " has no publication date in the filename or kicker.");
    if (!title) throw new Error(file + " has no h1.");
    var summary = summaryOf(html);
    if (!summary) throw new Error(file + " has no summary.");
    var meta = editorial[file] || {};
    var region = regionOf(file, html);
    var row = {
      href: file,
      title: title,
      date: iso,
      dateLabel: dateLabel(iso),
      region: region,
      summary: summary,
      kind: detectKind(file, html, meta),
      category: detectCategory(html, meta),
      regions: regionSlugs(region),
      safety: detectSafety(html, meta),
      safetyPriority: typeof meta.safetyPriority === "number" ? meta.safetyPriority : 0,
      expiresAt: meta.expiresAt || ""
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

function newsRows(rows) {
  return rows.filter(function (row) { return row.kind !== "promo"; });
}

function promoRows(rows) {
  return rows.filter(function (row) { return row.kind === "promo"; });
}

function pickLead(rows) {
  var today = icelandToday();
  var cutoff = new Date(today + "T00:00:00Z");
  cutoff.setUTCDate(cutoff.getUTCDate() - 2);
  var cutoffIso = cutoff.toISOString().slice(0, 10);
  var news = newsRows(rows);
  var safety = news.filter(function (row) {
    if (!row.safety) return false;
    if (row.date < cutoffIso) return false;
    if (row.expiresAt && row.expiresAt < today) return false;
    return true;
  });
  safety.sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.safetyPriority !== b.safetyPriority) return b.safetyPriority - a.safetyPriority;
    return 0;
  });
  return safety[0] || news[0] || rows[0];
}

function homeHtml(rows) {
  var lead = pickLead(rows);
  var news = newsRows(rows).filter(function (row) { return row.href !== lead.href; });
  var latest = news[0];
  var rest = news.slice(1, 4);
  var lines = [];
  if (latest) {
    lines.push('        <article class="latest">');
    lines.push('          <a href="' + esc(latest.href) + '">');
    lines.push('            <p class="kicker">' + esc(latest.region) + " · " + esc(latest.dateLabel) + "</p>");
    lines.push("            <h2>" + esc(latest.title) + "</h2>");
    lines.push('            <p class="teaser">' + esc(latest.summary) + "</p>");
    lines.push("          </a>");
    lines.push("        </article>");
  }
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
  newsRows(rows).forEach(function (row) {
    lines.push('          <li data-mf-category="' + esc(row.category) + '" data-mf-regions="' + esc(row.regions.join(" ")) + '">');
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

function promoHtml(rows, id) {
  var promo = promoRows(rows)[0];
  if (!promo) return '        <section id="' + id + '" hidden></section>';
  return '        <section id="' + id + '">\n' +
    "          <h2>Tour picks from our desk</h2>\n" +
    '          <article class="mf-promo-card">\n' +
    '            <p class="mf-pick">Our desk\'s pick</p>\n' +
    '            <p class="partner-note">Partner link</p>\n' +
    '            <h3><a href="' + esc(promo.href) + '">' + esc(promo.title) + "</a></h3>\n" +
    "            <p>" + esc(promo.summary) + "</p>\n" +
    "          </article>\n" +
    "        </section>";
}

function leadHtml(lead) {
  var winter = /siglufjordur|late-december-sunrise|lagoon/.test(lead.href);
  var img = winter ? "img/lagoon-jokulsarlon.jpg" : "img/banner-east.jpg";
  var webp = winter
    ? "img/lagoon-jokulsarlon-400.webp 400w, img/lagoon-jokulsarlon-800.webp 800w, img/lagoon-jokulsarlon.webp 1280w"
    : "img/banner-east-400.webp 400w, img/banner-east-800.webp 800w, img/banner-east.webp 1400w";
  var alt = winter ? "Icebergs on Jökulsárlón glacial lagoon below a snow covered glacier" : "";
  var credit = winter ? '\n            <p class="mf-file-credit">File photo: Jökulsárlón</p>' : "";
  var kicker = lead.href.indexOf("siglufjordur-roads-closed") !== -1
    ? "North Iceland · 31 December 2026"
    : (lead.region + " · " + lead.dateLabel);
  var dek = lead.href.indexOf("siglufjordur-roads-closed") !== -1
    ? "North Iceland: RÚV reported both roads into Siglufjörður closed because of avalanche danger on Wednesday afternoon, leaving the town cut off before New Year."
    : lead.summary;
  return '<article class="home-lead" id="home-lead" data-lead-ready="1">\n' +
    "          <picture>\n" +
    '            <source type="image/webp" srcset="' + webp + '" sizes="(max-width: 990px) 100vw, 640px">\n' +
    '            <img class="home-lead-photo" src="' + img + '" width="1280" height="800" alt="' + esc(alt) + '" fetchpriority="high">\n' +
    "          </picture>\n" +
    '          <div class="home-lead-copy">\n' +
    '            <p class="kicker">' + esc(kicker) + "</p>\n" +
    '            <h1 class="home-lead-title">' + esc(lead.title) + "</h1>\n" +
    '            <p class="dek">' + esc(dek) + "</p>" + credit + "\n" +
    '            <div class="home-lead-actions">\n' +
    '              <a class="read" href="' + esc(lead.href) + '">Read full story</a>\n' +
    '              <a class="dir" href="directory/">Explore Iceland listings</a>\n' +
    "            </div>\n" +
    "          </div>\n" +
    "        </article>";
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
  var lead = pickLead(rows);
  var indexNext = replaceMarked(read("index.html"), "<!-- BUILD:HOME-LATEST -->", "<!-- /BUILD:HOME-LATEST -->", homeHtml(rows));
  indexNext = indexNext.replace(/<article class="home-lead" id="home-lead"[\s\S]*?<\/article>/, leadHtml(lead));
  if (indexNext.indexOf("<!-- BUILD:HOME-PROMOS -->") !== -1) {
    indexNext = replaceMarked(indexNext, "<!-- BUILD:HOME-PROMOS -->", "<!-- /BUILD:HOME-PROMOS -->", promoHtml(rows, "mf-home-promos"));
  }
  var newsBeforeSva = read("news.html");
  var svaNews = "";
  var svaMatch = newsBeforeSva.match(/<!-- SVA:START -->[\s\S]*?<!-- SVA:END -->/);
  if (svaMatch) svaNews = svaMatch[0];
  var newsNext = replaceMarked(newsBeforeSva, "<!-- BUILD:NEWS -->", "<!-- /BUILD:NEWS -->", newsHtml(rows));
  if (newsNext.indexOf("<!-- BUILD:NEWS-PROMOS -->") !== -1) {
    newsNext = replaceMarked(newsNext, "<!-- BUILD:NEWS-PROMOS -->", "<!-- /BUILD:NEWS-PROMOS -->", promoHtml(rows, "mf-news-promos"));
  }
  if (svaNews && newsNext.indexOf("<!-- SVA:START -->") === -1) {
    if (newsNext.indexOf("<!-- BUILD:NEWS-PROMOS -->") !== -1) {
      newsNext = newsNext.replace("<!-- BUILD:NEWS-PROMOS -->", svaNews + "\n        <!-- BUILD:NEWS-PROMOS -->");
    } else {
      newsNext = newsNext.replace("<!-- /BUILD:NEWS -->", "<!-- /BUILD:NEWS -->\n        " + svaNews);
    }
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
