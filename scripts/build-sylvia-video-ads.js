#!/usr/bin/env node
/* Generate Sprint 3 Sylvia video cards into enabled pages.
 *   node scripts/build-sylvia-video-ads.js
 *   node scripts/build-sylvia-video-ads.js --check
 */
"use strict";

var fs = require("fs");
var path = require("path");
var sva = require("../js/sylvia-video-ads.js");
var assets = require("./asset-version");

var ROOT = path.join(__dirname, "..");
var CHECK = process.argv.indexOf("--check") !== -1;
var START = "<!-- SVA:START -->";
var END = "<!-- SVA:END -->";
var SKIP = {
  "roads.html": 1,
  "privacy.html": 1,
  "offline.html": 1,
  "checkout-201.html": 1,
  "checkout-evx.html": 1,
  "404.html": 1,
  "demo.html": 1,
  "style.html": 1
};

var DIALOG = [
  '  <dialog id="shorts-dialog" class="shorts-dialog" aria-labelledby="shorts-dialog-title">',
  '    <div class="shorts-dialog-head">',
  '      <h2 id="shorts-dialog-title">Iceland Today Short</h2>',
  '      <button type="button" class="shorts-close" aria-label="Close video">',
  '        <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  "      </button>",
  "    </div>",
  '    <div class="shorts-media" data-yt-kind="short"></div>',
  '    <div class="shorts-foot"></div>',
  "  </dialog>"
].join("\n");

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), "utf8");
}

function write(file, text) {
  fs.writeFileSync(path.join(ROOT, file), text);
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function htmlFiles() {
  return fs.readdirSync(ROOT).filter(function (f) { return f.endsWith(".html"); }).sort();
}

function pageKind(file, html) {
  if (SKIP[file]) return "";
  if (file === "index.html") return "home";
  if (file === "news.html" || file === "events.html") return "feed";
  if (/^region-[a-z]+\.html$/.test(file)) return "feed";
  if (/^guide-.+\.html$/.test(file)) return "guide";
  if (/^article.*\.html$/.test(file) && /<body\b[^>]*\bstory-page\b/.test(html)) return "article";
  if (/^article.*\.html$/.test(file) && /data-ad-plan="page"/.test(html)) return "article";
  return "";
}

function catalogMeta() {
  var map = {};
  var file = path.join(ROOT, "data/articles.json");
  if (!fs.existsSync(file)) return map;
  var data = JSON.parse(fs.readFileSync(file, "utf8"));
  (data.articles || []).forEach(function (row) {
    if (row && row.href) map[row.href] = row;
  });
  return map;
}

function editorialSafety() {
  var file = path.join(ROOT, "data/mobile-editorial.json");
  var set = {};
  if (!fs.existsSync(file)) return set;
  try {
    var data = JSON.parse(fs.readFileSync(file, "utf8"));
    var rows = Array.isArray(data) ? data : (data.stories || data.articles || []);
    rows.forEach(function (row) {
      var href = row.href || row.file || row.slug;
      var mark = String(row.safety || row.kind || row.category || "").toLowerCase();
      if (href && (mark === "safety" || row.safety === true)) set[String(href).replace(/\.html$/, "") + ".html"] = 1;
    });
  } catch (e) {}
  return set;
}

function categoryOf(file, html, catalog) {
  var row = catalog[file];
  if (row && row.category) return slugify(row.category);
  var kicker = (html.match(/<article class="article">[\s\S]*?<p class="kicker">([^<]+)/) || [])[1] || "";
  var section = kicker.split("·")[0] || kicker;
  return slugify(section);
}

function isSafety(file, catalog, editorial) {
  var row = catalog[file] || {};
  if (row.safety === true || String(row.category || "").toLowerCase() === "safety") return true;
  if (editorial[file]) return true;
  return false;
}

function presentIds(html) {
  var ids = [];
  var stripped = html.replace(/<!-- SVA:START -->[\s\S]*?<!-- SVA:END -->/g, "");
  var re = /<(?:figure|div)([^>]*\b(?:yt-facade|yt-pair)\b[^>]*)>/g;
  var m;
  while ((m = re.exec(stripped))) {
    var id = (m[1].match(/data-yt-id="([^"]+)"/) || [])[1];
    if (id && ids.indexOf(id) === -1) ids.push(id);
  }
  var pair = /<div class="yt-pair"[\s\S]*?<\/div>\s*<\/div>/g;
  while ((m = pair.exec(stripped))) {
    var inner = m[0].match(/data-yt-id="([^"]+)"/g) || [];
    inner.forEach(function (chunk) {
      var id = chunk.slice(13, -1);
      if (ids.indexOf(id) === -1) ids.push(id);
    });
  }
  return ids;
}

function cardHtml(item, heading, root) {
  var titleId = "sva-1-title";
  var partnerId = "sva-1-partner";
  var tag = heading === "h3" ? "h3" : "h2";
  var poster = (root || "") + item.poster;
  return [
    START,
    '<div class="sva-slot">',
    '  <aside class="sva-card" data-sva-id="' + esc(item.id) + '" aria-labelledby="' + titleId + '">',
    '    <figure class="yt-facade" data-yt-id="' + esc(item.youtubeId) + '" data-yt-kind="short"',
    '            data-yt-title="' + esc(item.title) + '">',
    '      <div class="yt-facade-media">',
    '        <button type="button" class="yt-facade-play" aria-label="Play video: ' + esc(item.title) + '">',
    '          <img src="' + esc(poster) + '" width="450" height="800" alt="" loading="eager" decoding="async">',
    '          <span class="yt-facade-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" focusable="false"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>',
    "        </button>",
    "      </div>",
    "    </figure>",
    '    <div class="sva-copy">',
    '      <div class="sva-labels">',
    '        <span class="sva-pick">Our desk\'s pick</span>',
    '        <span class="sva-eyebrow">' + esc(item.eyebrow) + "</span>",
    "      </div>",
    "      <" + tag + ' id="' + titleId + '">' + esc(item.title) + "</" + tag + ">",
    '      <p class="sva-caption">' + esc(item.caption) + "</p>",
    '      <noscript><a href="https://www.youtube.com/watch?v=' + esc(item.youtubeId) + '">Watch on YouTube</a></noscript>',
    "    </div>",
    '    <div class="sva-actions">',
    '      <p class="sva-disclosure" id="' + partnerId + '">Partner link. Iceland365 may earn a commission if you book.</p>',
    '      <a class="sva-book" data-booking-cta href="' + esc(item.bookUrl) + '"',
    '         target="_blank" rel="noopener sponsored" aria-describedby="' + partnerId + '"',
    '         aria-label="Check availability and book: ' + esc(item.title) + '">Check availability and book</a>',
    '      <button type="button" class="sva-ask" data-sva-chat="' + esc(item.sylviaPrompt) + '" aria-controls="sy-drawer">Ask Sylvia</button>',
    "    </div>",
    "  </aside>",
    "</div>",
    END
  ].join("\n");
}

function stripGenerated(html) {
  html = html.replace(/\s*<section class="sva-news"[\s\S]*?<\/section>/g, "\n");
  html = html.replace(/\s*<!-- SVA:START -->[\s\S]*?<!-- SVA:END -->/g, "\n");
  html = html.replace(/\s*<!-- SVA:HOME-FEED -->/g, "\n");
  return html;
}

function removeRailBox(html) {
  html = html.replace(/\s*<div class="sx-slot sx-box" data-sx="box"><\/div>/g, "");
  html = html.replace(/\s*<aside class="ad-unit ad-box[\s\S]*?<\/aside>/g, function (block) {
    if (block.indexOf("ad-infeed") !== -1) return block;
    return "";
  });
  return html;
}

function removeHomeSlots(html) {
  html = html.replace(/\s*<aside class="ad-unit ad-box ad-infeed(?![^"]*\bpto-feed\b)[\s\S]*?<\/aside>/, "\n        <!-- SVA:HOME-FEED -->");
  html = html.replace(/\s*<aside class="ad-unit ad-box ap-unit"[\s\S]*?<\/aside>/, "");
  return html;
}

function findTagEnd(html, openIdx) {
  var gt = html.indexOf(">", openIdx);
  return gt;
}

function directChildren(inner) {
  var kids = [];
  var i = 0;
  while (i < inner.length) {
    while (i < inner.length && /\s/.test(inner.charAt(i))) i++;
    if (i >= inner.length) break;
    if (inner.slice(i, i + 4) === "<!--") {
      var endc = inner.indexOf("-->", i);
      i = endc === -1 ? inner.length : endc + 3;
      continue;
    }
    if (inner.charAt(i) !== "<") {
      i++;
      continue;
    }
    if (inner.charAt(i + 1) === "/") break;
    var openEnd = findTagEnd(inner, i);
    if (openEnd === -1) break;
    var openTag = inner.slice(i, openEnd + 1);
    var nameMatch = openTag.match(/^<([A-Za-z0-9:-]+)/);
    if (!nameMatch) break;
    var name = nameMatch[1].toLowerCase();
    var selfClosing = /\/>$/.test(openTag) || /^(img|br|hr|meta|link|input|source)$/.test(name);
    var start = i;
    var end = openEnd + 1;
    if (!selfClosing) {
      var depth = 1;
      var pos = end;
      var re = new RegExp("<(/)?" + name + "\\b[^>]*>", "ig");
      re.lastIndex = pos;
      var m;
      while ((m = re.exec(inner))) {
        if (m[1]) depth--;
        else if (!/\/>$/.test(m[0])) depth++;
        if (depth === 0) {
          end = m.index + m[0].length;
          break;
        }
      }
    }
    kids.push({ start: start, end: end, html: inner.slice(start, end), name: name, openTag: openTag });
    i = end;
  }
  return kids;
}

function classOf(openTag) {
  var m = openTag.match(/\bclass="([^"]*)"/);
  return m ? m[1] : "";
}

function isBodyPara(kid) {
  if (kid.name !== "p") return false;
  var cls = classOf(kid.openTag).split(/\s+/);
  var skip = { kicker: 1, dek: 1, byline: 1, "byline-note": 1, "story-note": 1, updated: 1, "last-updated": 1, "age-note": 1 };
  for (var i = 0; i < cls.length; i++) if (skip[cls[i]]) return false;
  return true;
}

function isBlocker(kid) {
  var cls = classOf(kid.openTag);
  if (/\byt-pair\b|\byt-facade\b|\bmf-booking\b|\bsva-slot\b|\bsva-card\b|\bad-unit\b|\bsx-slot\b|\bad-infeed\b/.test(cls)) return true;
  if (kid.html.indexOf("gilsi.tourdesk.is") !== -1 && /\bbook-adj\b|\bbook-tour\b/.test(kid.html)) return true;
  return false;
}

function insertIntoArticle(html, card, safety) {
  var open = html.indexOf('<article class="article">');
  if (open === -1) return html;
  var innerStart = open + '<article class="article">'.length;
  var close = html.indexOf("</article>", innerStart);
  if (close === -1) return html;
  var inner = html.slice(innerStart, close);
  var kids = directChildren(inner);
  var paras = kids.filter(isBodyPara);
  var insertAt = inner.length;
  var sourcesIdx = -1;
  kids.forEach(function (kid, idx) {
    if (sourcesIdx === -1 && /\bstory-sources\b/.test(classOf(kid.openTag))) sourcesIdx = idx;
  });

  if (safety) {
    if (sourcesIdx !== -1) insertAt = kids[sourcesIdx].end;
    else insertAt = inner.length;
  } else if (paras.length >= 5) {
    insertAt = paras[4].end;
  } else if (paras.length >= 3) {
    insertAt = paras[2].end;
  } else if (paras.length >= 2) {
    insertAt = paras[paras.length - 1].start;
  } else if (sourcesIdx !== -1) {
    insertAt = kids[sourcesIdx].start;
  }

  function neighborBlocker(at) {
    var prev = null;
    var next = null;
    kids.forEach(function (kid) {
      if (kid.end <= at) prev = kid;
      if (!next && kid.start >= at) next = kid;
    });
    return (prev && isBlocker(prev)) || (next && isBlocker(next));
  }

  if (!safety && neighborBlocker(insertAt)) {
    var moved = false;
    for (var p = 0; p < paras.length; p++) {
      if (paras[p].end > insertAt) {
        insertAt = paras[p].end;
        moved = true;
        if (!neighborBlocker(insertAt)) break;
      }
    }
    if (!moved || neighborBlocker(insertAt)) {
      if (sourcesIdx !== -1) insertAt = kids[sourcesIdx].end;
    }
  }

  var nextInner = inner.slice(0, insertAt).replace(/\s*$/, "") + "\n        " + card + "\n        " + inner.slice(insertAt).replace(/^\s*/, "");
  return html.slice(0, innerStart) + nextInner + html.slice(close);
}

function insertHome(html, card) {
  if (html.indexOf("<!-- SVA:HOME-FEED -->") !== -1) {
    return html.replace("<!-- SVA:HOME-FEED -->", card);
  }
  return html.replace(/(<a class="feed-item"[\s\S]*?<\/a>\s*<a class="feed-item"[\s\S]*?<\/a>)/, "$1\n        " + card);
}

function insertNews(html, card) {
  var block = '<section class="sva-news" aria-label="Sylvia video pick">\n        ' + card + "\n        </section>";
  if (html.indexOf("<!-- BUILD:NEWS-PROMOS -->") !== -1) {
    return html.replace("<!-- BUILD:NEWS-PROMOS -->", block + "\n        <!-- BUILD:NEWS-PROMOS -->");
  }
  if (html.indexOf('id="mf-news-promos"') !== -1) {
    return html.replace(/<[^>]+id="mf-news-promos"/, block + "\n        $&");
  }
  if (html.indexOf("<!-- /BUILD:NEWS -->") !== -1) {
    return html.replace(/<!-- \/BUILD:NEWS -->\s*/, "<!-- /BUILD:NEWS -->\n        " + block + "\n      ");
  }
  return html.replace("</ol>", "</ol>\n        " + block);
}

function insertEvents(html, card) {
  var open = html.indexOf('<article class="article">');
  var innerStart = open + '<article class="article">'.length;
  var close = html.indexOf("</article>", innerStart);
  var inner = html.slice(innerStart, close);
  var kids = directChildren(inner);
  var months = kids.filter(function (kid) { return /\bcal-month\b/.test(classOf(kid.openTag)); });
  var at = inner.length;
  if (months.length >= 3) at = months[1].end;
  else if (months.length) at = months[months.length - 1].end;
  var nextInner = inner.slice(0, at).replace(/\s*$/, "") + "\n        " + card + "\n        " + inner.slice(at).replace(/^\s*/, "");
  return html.slice(0, innerStart) + nextInner + html.slice(close);
}

function insertRegion(html, card, file) {
  var open = html.indexOf('<article class="article">');
  var innerStart = open + '<article class="article">'.length;
  var close = html.indexOf("</article>", innerStart);
  var inner = html.slice(innerStart, close);
  var heading = inner.search(/<h2 class="sec">Sylvia(?:'|&#8217;|\u2019)s 4<\/h2>/);
  var at = -1;
  if (heading !== -1) at = heading;
  else {
    var tourRow = inner.search(/<div class="tour-row"/);
    if (tourRow !== -1) {
      var before = inner.slice(0, tourRow);
      var h2 = before.lastIndexOf("<h2");
      at = h2 !== -1 ? h2 : tourRow;
    }
  }
  if (at === -1) {
    var kids = directChildren(inner);
    var mid = kids[Math.floor(kids.length / 2)];
    at = mid ? mid.end : inner.length;
  }
  inner = inner.slice(0, at).replace(/\s*$/, "") + "\n        " + card + "\n        " + inner.slice(at).replace(/^\s*/, "");
  return html.slice(0, innerStart) + inner + html.slice(close);
}

function setBodyAttrs(html, kind, slug, category, safety) {
  return html.replace(/<body\b([^>]*)>/, function (full, attrs) {
    var next = attrs
      .replace(/\sdata-sva-page="[^"]*"/g, "")
      .replace(/\sdata-sva-slug="[^"]*"/g, "")
      .replace(/\sdata-sva-category="[^"]*"/g, "")
      .replace(/\sdata-sva-slideup="[^"]*"/g, "");
    next += ' data-sva-page="' + kind + '" data-sva-slug="' + slug + '" data-sva-category="' + category + '"';
    if (safety) next += ' data-sva-slideup="off"';
    return "<body" + next + ">";
  });
}

function ensureAssets(html) {
  if (html.indexOf("css/video-embed.css") === -1) {
    html = html.replace("</head>", '  <link rel="stylesheet" href="css/video-embed.css">\n</head>');
  }
  if (html.indexOf("css/mobile-fixes.css") === -1 && fs.existsSync(path.join(ROOT, "css/mobile-fixes.css"))) {
    html = html.replace("</head>", '  <link rel="stylesheet" href="css/mobile-fixes.css">\n</head>');
  }
  html = html.replace(/\s*<link rel="stylesheet" href="css\/sylvia-video-ads\.css[^"]*">/g, "");
  if (html.indexOf("css/quick-access-bg.css") !== -1) {
    html = html.replace(/<link rel="stylesheet" href="css\/quick-access-bg\.css[^"]*">/, '<link rel="stylesheet" href="css/sylvia-video-ads.css">\n  <link rel="stylesheet" href="css/quick-access-bg.css">');
  } else {
    html = html.replace("</head>", '  <link rel="stylesheet" href="css/sylvia-video-ads.css">\n</head>');
  }

  if (html.indexOf('id="shorts-dialog"') === -1) {
    if (/<script src="js\/video-embed\.js/.test(html)) {
      html = html.replace(/<script src="js\/video-embed\.js[^"]*"[^>]*><\/script>/, DIALOG + "\n  $&");
    } else {
      html = html.replace("</body>", DIALOG + "\n</body>");
    }
  }
  if (html.indexOf("js/video-embed.js") === -1) {
    html = html.replace("</body>", '  <script src="js/video-embed.js" defer></script>\n</body>');
  } else {
    html = html.replace(/<script src="js\/video-embed\.js([^"]*)"><\/script>/, '<script src="js/video-embed.js$1" defer></script>');
  }
  html = html.replace(/\s*<script src="js\/sylvia-video-ads\.js[^"]*"[^>]*><\/script>/g, "");
  if (html.indexOf("js/mobile-fixes.js") !== -1) {
    html = html.replace(/(<script src="js\/mobile-fixes\.js[^"]*"[^>]*><\/script>)/, '$1\n  <script src="js/sylvia-video-ads.js" defer></script>');
  } else if (html.indexOf("js/video-embed.js") !== -1) {
    html = html.replace(/(<script src="js\/video-embed\.js[^"]*"[^>]*><\/script>)/, '$1\n  <script src="js/sylvia-video-ads.js" defer></script>');
  } else {
    html = html.replace("</body>", '  <script src="js/sylvia-video-ads.js" defer></script>\n</body>');
  }
  return html;
}

function transform(file, html, data, catalog, editorial) {
  var kind = pageKind(file, html);
  if (!kind) return html;
  var slug = file.replace(/\.html$/, "");
  if ((data.excludeSlugs || []).indexOf(slug) !== -1) return html;
  var category = categoryOf(file, html, catalog);
  var safety = kind === "article" && isSafety(file, catalog, editorial);
  var next = stripGenerated(html);
  if (kind === "home") next = removeHomeSlots(next);
  else next = removeRailBox(next);

  var item = sva.selectItem(data, {
    slug: slug,
    category: category,
    placement: "in-feed",
    presentIds: presentIds(next)
  });
  next = setBodyAttrs(next, kind, slug, category, safety);
  next = ensureAssets(next);
  if (!item) {
    if (kind === "home") next = next.replace(/\s*<!-- SVA:HOME-FEED -->/, "");
    return next;
  }
  var heading = (kind === "home" || kind === "feed") ? "h3" : "h2";
  var card = cardHtml(item, heading, "");
  if (kind === "home") next = insertHome(next, card);
  else if (file === "news.html") next = insertNews(next, card);
  else if (file === "events.html") next = insertEvents(next, card);
  else if (/^region-/.test(file)) next = insertRegion(next, card, file);
  else next = insertIntoArticle(next, card, safety);
  return next;
}

function main() {
  var data = JSON.parse(read("data/sylvia-video-ads.json"));
  var catalog = catalogMeta();
  var editorial = editorialSafety();
  var stale = [];
  var wrote = 0;
  htmlFiles().forEach(function (file) {
    var before = read(file);
    if (!pageKind(file, before) && before.indexOf("data-sva-page") === -1 && before.indexOf(START) === -1) return;
    var after = assets.stampHtml(transform(file, before, data, catalog, editorial), path.join(ROOT, file));
    if (after !== before) {
      if (CHECK) stale.push(file);
      else {
        write(file, after);
        wrote++;
      }
    }
  });
  if (CHECK) {
    if (stale.length) {
      console.error("Sylvia video ads markup is stale. Run: node scripts/build-sylvia-video-ads.js");
      stale.slice(0, 20).forEach(function (line) { console.error("  " + line); });
      process.exit(1);
    }
    console.log("Sylvia video ads markup matches enabled pages.");
    return;
  }
  console.log("Wrote Sylvia video ads on " + wrote + " pages.");
}

module.exports = {
  transform: transform,
  pageKind: pageKind,
  cardHtml: cardHtml,
  presentIds: presentIds
};

if (require.main === module) main();
