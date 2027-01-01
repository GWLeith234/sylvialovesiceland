#!/usr/bin/env node
/* Influencer Directory pages from data/creators/creators.json.
 *   node scripts/build-creators.js
 *   node scripts/build-creators.js --check
 *
 * --check compares the generated files with what is committed. It does not write.
 * The build fails if a record is marked example or fictional, or if EXAMPLE
 * appears in a name or handle. The fixture in scripts/fixtures/ is rejected
 * in memory and is never written into the site.
 *
 * ORIGIN matches scripts/build-sitemap.js. Draft PR #54 changes that origin.
 */
"use strict";

var fs = require("fs");
var path = require("path");
var apollo = require("./apollo-tracker");
var adsense = require("./adsense-head");
var assets = require("./asset-version");

var ROOT = path.join(__dirname, "..");
var ORIGIN = "https://iceland365.is/";
var CHECK = process.argv.indexOf("--check") !== -1;
var DATA = path.join(ROOT, "data/creators/creators.json");
var FIXTURE = path.join(ROOT, "scripts/fixtures/creators-example-rejected.json");

var REGIONS = [
  "Reykjavík and Capital Region",
  "Reykjanes",
  "South Iceland",
  "West Iceland",
  "Westfjords",
  "North Iceland",
  "East Iceland",
  "Highlands",
  "Whole island (creators who cover several regions)"
];
var TOPICS = [
  "Northern Lights", "Hiking", "Food", "Road trips", "Photography", "Luxury",
  "Family", "Wildlife and nature", "Culture and history", "Winter travel"
];
var PLATFORMS = ["Instagram", "TikTok", "YouTube", "Facebook", "Pinterest", "Blog or website"];
var LANGUAGES = ["English", "Icelandic", "German", "French", "Spanish", "Other"];
var COLLABS = ["Hosted trips", "Sponsored posts", "Photo licensing"];
var AUDIENCE = [
  ["any", "Any size"],
  ["u10", "Under 10,000 followers"],
  ["10-50", "10,000 to 50,000 followers"],
  ["50-250", "50,000 to 250,000 followers"],
  ["250-1000", "250,000 to 1 million followers"],
  ["over", "Over 1 million followers"]
];
var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
var MONO = ["m-a", "m-b", "m-c", "m-d"];
var ART = ["art-a", "art-b", "art-c"];

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function num(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
function rootFor(rel) {
  return "../".repeat(rel.split("/").length - 1);
}
function initials(name) {
  var parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return parts[0].charAt(0) + parts[parts.length - 1].charAt(0);
}
function longDate(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return "";
  return Number(m[3]) + " " + MONTHS[Number(m[2]) - 1] + " " + m[1];
}
function known(list, value) {
  return list.indexOf(value) !== -1;
}
function exampleProblems(records) {
  var out = [];
  records.forEach(function (rec, i) {
    if (!rec || typeof rec !== "object" || Array.isArray(rec)) {
      out.push("record " + i + ": not an object");
      return;
    }
    if (rec.example === true || rec.fictional === true) out.push("record " + i + ": example: true");
    if (/example/i.test(String(rec.name || ""))) out.push("record " + i + ": EXAMPLE in the name");
    if (/example/i.test(String(rec.handle || ""))) out.push("record " + i + ": EXAMPLE in the handle");
  });
  return out;
}
function schemaProblems(records) {
  var out = [];
  var seen = {};
  records.forEach(function (rec, i) {
    var where = "record " + i;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rec.slug || "")) out.push(where + ": slug must be lowercase words separated by single hyphens");
    if (seen[rec.slug]) out.push(where + ": duplicate slug");
    seen[rec.slug] = 1;
    if (!rec.name || !String(rec.name).trim()) out.push(where + ": name is required");
    if (!rec.handle || !String(rec.handle).trim()) out.push(where + ": handle is required");
    if (rec.email) out.push(where + ": email must stay in the sheet, not in creators.json");
    if (!known(REGIONS, rec.region)) out.push(where + ": region is not a known region");
    var topics = rec.topics || [];
    if (!topics.length || topics.length > 3) out.push(where + ": choose one to three topics");
    topics.forEach(function (t) { if (!known(TOPICS, t)) out.push(where + ": unknown topic " + t); });
    var platforms = rec.platforms || [];
    if (!platforms.length) out.push(where + ": at least one platform");
    platforms.forEach(function (p) {
      if (!p || !known(PLATFORMS, p.name)) out.push(where + ": unknown platform");
      if (!isFinite(p.followers) || p.followers < 0 || Math.round(p.followers) !== p.followers) out.push(where + ": followers must be a whole number");
      if (p.checked && !/^\d{4}-\d{2}-\d{2}$/.test(p.checked)) out.push(where + ": checked date must be YYYY-MM-DD");
      if (p.unit && p.unit !== "monthly readers" && p.unit !== "followers") out.push(where + ": unknown follower unit");
    });
    (rec.languages || []).forEach(function (lang) {
      if (!known(LANGUAGES, lang)) out.push(where + ": unknown language " + lang);
    });
    if (!rec.languages || !rec.languages.length) out.push(where + ": at least one content language");
    if (!rec.bio || !String(rec.bio).trim()) out.push(where + ": bio is required");
    if (String(rec.bio || "").length > 300) out.push(where + ": bio is over 300 characters");
    (rec.regions || []).forEach(function (r) { if (!known(REGIONS, r)) out.push(where + ": unknown region " + r); });
    (rec.collabs || []).forEach(function (c) { if (!known(COLLABS, c)) out.push(where + ": unknown collaboration " + c); });
    (rec.featured || []).forEach(function (f) {
      if (!f || !f.title) out.push(where + ": featured item needs a title");
    });
    if ((rec.featured || []).length > 3) out.push(where + ": at most three featured items");
    if (rec.added && !/^\d{4}-\d{2}-\d{2}$/.test(rec.added)) out.push(where + ": added date must be YYYY-MM-DD");
  });
  return out;
}

function toPublic(rec, index) {
  var platforms = (rec.platforms || []).map(function (p) {
    return {
      name: p.name,
      followers: p.followers,
      unit: p.unit || "followers",
      checked: p.checked || ""
    };
  });
  var max = 0;
  platforms.forEach(function (p) { if (p.followers > max) max = p.followers; });
  var regions = (rec.regions && rec.regions.length) ? rec.regions.slice() : [rec.region];
  if (regions.indexOf(rec.region) === -1) regions.unshift(rec.region);
  var handle = String(rec.handle).trim();
  if (handle.charAt(0) !== "@") handle = "@" + handle;
  var bio = String(rec.bio || "").trim();
  return {
    slug: rec.slug,
    name: String(rec.name).trim(),
    handle: handle,
    region: rec.region,
    regions: regions,
    topics: rec.topics.slice(),
    platforms: platforms,
    languages: rec.languages.slice(),
    bio: bio.split(/\n\s*\n/)[0].trim(),
    search: bio.replace(/\s+/g, " "),
    maxFollowers: max,
    added: rec.added || "",
    mono: MONO[index % MONO.length],
    initials: initials(rec.name),
    featured: (rec.featured || []).slice(0, 3),
    collabs: rec.collabs || []
  };
}

function icon(inner) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + "</svg>";
}
function checks(name, labels, type) {
  return labels.map(function (label) {
    var value = label;
    var checked = "";
    if (type === "radio" && label === "Any size") {
      value = "any";
      checked = " checked";
    }
    if (Array.isArray(label)) {
      value = label[0];
      label = label[1];
      if (type === "radio" && value === "any") checked = " checked";
    }
    return '<label class="chk-row"><input class="chk" type="' + type + '" name="' + name + '" value="' + esc(value) + '"' + checked + "><span>" + esc(label) + "</span></label>";
  }).join("");
}
function options(items, allLabel) {
  var html = '<option value="">' + esc(allLabel) + "</option>";
  items.forEach(function (item) {
    var value = Array.isArray(item) ? item[0] : item;
    var label = Array.isArray(item) ? item[1] : item;
    if (value === "any") return;
    html += '<option value="' + esc(value) + '">' + esc(label) + "</option>";
  });
  return html;
}
function crumbsHtml(crumbs) {
  var html = '<nav class="crumbs wrap" aria-label="Breadcrumb"><ol>';
  crumbs.forEach(function (c, i) {
    var mid = c.mid ? ' class="crumb-mid"' : "";
    if (i === crumbs.length - 1) {
      html += "<li" + mid + '><span aria-current="page">' + esc(c.label) + "</span></li>";
    } else {
      html += "<li" + mid + '><a href="' + esc(c.href) + '">' + esc(c.label) + '</a><span class="sep" aria-hidden="true">&#8250;</span></li>';
    }
  });
  return html + "</ol></nav>";
}
function crumbLd(crumbs) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(function (c, i) {
      return { "@type": "ListItem", position: i + 1, name: c.label, item: c.abs };
    })
  };
}
function header(root, subOn) {
  var links = [
    ["index.html", "Home"],
    ["news.html", "News"],
    ["events.html", "Events"],
    ["practical.html", "Info"],
    ["roads.html", "Roads"],
    ["directory/", "Directory"]
  ];
  var nav = links.map(function (l) {
    var on = l[0] === "directory/" ? ' class="on"' : "";
    return '<a href="' + root + l[0] + '"' + on + ">" + l[1] + "</a>";
  }).join("");
  var subs = [
    ["creators/", "Creators", "home"],
    ["creators/work-with-creators/", "Work with creators", "work"],
    ["creators/apply/", "Apply to be listed", "apply"]
  ];
  var sub = subs.map(function (s) {
    var on = s[2] === subOn ? ' class="on" aria-current="page"' : "";
    return '<a href="' + root + s[0] + '"' + on + ">" + s[1] + "</a>";
  }).join("");
  var regLinks = [
    [root + "index.html", "All Iceland"],
    [root + "region-reykjavik.html", "Reykjavík"],
    [root + "region-south.html", "South"],
    [root + "region-westfjords.html", "Westfjords"],
    [root + "region-east.html", "East"],
    [root + "region-north.html", "North"],
    [root + "region-west.html", "West"],
    [root + "region-reykjanes.html", "Reykjanes"]
  ];
  var regNav = regLinks.map(function (r) {
    return '<a href="' + r[0] + '">' + r[1] + "</a>";
  }).join("");
  return '<a class="skip-link" href="#main">Skip to main content</a>' +
    '<header class="hd"><div class="hd-bar"><div class="wrap">' +
    '<a class="wordmark" href="' + root + 'index.html">Iceland365<small>News and travel conditions for Iceland</small></a>' +
    '<div class="hd-tools"><a class="hd-ask" href="' + root + 'index.html"><span class="face" aria-hidden="true">S</span><span>Ask Sylvia<small>Your AI travel expert</small></span></a>' +
    '<button class="theme-btn" type="button" aria-pressed="false">' + icon('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>') + "<span>Dark mode</span></button>" +
    "</div></div></div>" +
    '<nav class="hd-nav" aria-label="Main"><div class="wrap">' + nav + "</div></nav>" +
    '<nav class="region-bar" aria-label="Regions"><div class="wrap">' + regNav + "</div></nav>" +
    '<nav class="subnav" aria-label="Influencer Directory"><div class="wrap"><span class="lbl">Influencer Directory</span>' + sub + "</div></nav></header>";
}
function footer(root) {
  return '<footer class="ft"><div class="wrap"><div class="ft-in">' +
    '<a class="wordmark" href="' + root + 'index.html">Iceland365</a>' +
    "<p>Influencer Directory. A listing appears only after the Iceland365 team reviews the application.</p>" +
    '<nav aria-label="Footer">' +
    '<a href="' + root + 'creators/">Creators</a>' +
    '<a href="' + root + 'creators/work-with-creators/">Work with creators</a>' +
    '<a href="' + root + 'creators/apply/">Apply to be listed</a>' +
    '<a href="' + root + 'directory/">Business directory</a>' +
    '<a href="' + root + 'privacy.html">Privacy</a>' +
    "</nav></div></div></footer>";
}
function page(rel, opts) {
  var root = rootFor(rel);
  var canon = ORIGIN + rel.replace(/index\.html$/, "");
  var crumbs = opts.crumbs.map(function (c) {
    return { label: c.label, href: c.href, mid: c.mid, abs: c.abs };
  });
  var ld = '<script type="application/ld+json">' + JSON.stringify(crumbLd(crumbs)).replace(/</g, "\\u003c") + "</script>";
  return "<!DOCTYPE html>\n<html lang=\"en\" data-theme=\"light\">\n<head>\n" +
    '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
    adsense.META + "\n" +
    adsense.SCRIPT + "\n" +
    "<title>" + esc(opts.title) + "</title>\n" +
    '<meta name="description" content="' + esc(opts.description) + '">\n' +
    (opts.noindex ? '<meta name="robots" content="noindex">\n' : "") +
    '<link rel="canonical" href="' + esc(canon) + '">\n' +
    '<meta name="theme-color" content="#061820">\n' +
    '<meta property="og:title" content="' + esc(opts.title) + '">\n' +
    '<meta property="og:description" content="' + esc(opts.description) + '">\n' +
    '<meta property="og:type" content="website">\n<meta property="og:url" content="' + esc(canon) + '">\n' +
    '<meta property="og:image" content="' + ORIGIN + 'img/banner-east.jpg">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:image" content="' + ORIGIN + 'img/banner-east.jpg">\n' +
    '<link rel="icon" href="' + root + 'favicon.svg" type="image/svg+xml">\n' +
    '<link rel="stylesheet" href="' + assets.hashedUrlForRoot(root, "css/creators.css") + '">\n' +
    '<link rel="stylesheet" href="' + assets.hashedUrlForRoot(root, "css/sylvia-bar.css") + '">\n' +
    '<link rel="stylesheet" href="' + assets.hashedUrlForRoot(root, "css/dwell.css") + '">\n' +
    '<link rel="stylesheet" href="' + assets.hashedUrlForRoot(root, "css/mobile-fixes.css") + '">\n' +
    '<script>(function(){function s(){document.documentElement.classList.toggle("mf-mobile",window.matchMedia("(max-width: 990px)").matches);}s();window.addEventListener("resize",s);})();</script>\n' +
    '<script>(function(){var K="iceland365_dir_theme",p=new URLSearchParams(location.search).get("theme"),s=null;try{s=localStorage.getItem(K);}catch(e){}var t=(p==="dark"||p==="light")?p:(s==="dark"?"dark":"light");document.documentElement.setAttribute("data-theme",t);})();</script>\n' +
    ld + "\n</head>\n<body class=\"mf\" data-root=\"" + esc(root) + "\">\n" +
    header(root, opts.sub) + "\n" + crumbsHtml(crumbs) + "\n" +
    '<main id="main" tabindex="-1">\n' + opts.body + "\n</main>\n" +
    footer(root) + "\n" +
    '<script src="' + assets.hashedUrlForRoot(root, "js/creators-config.js") + '"></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/creators.js") + '" defer></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/site.js") + '" defer></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/chat.js") + '" defer></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/ga.js") + '" defer></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/mobile-fixes.js") + '"></script>\n' +
    "</body>\n</html>\n";
}
function baseCrumbs(root, tail) {
  var crumbs = [
    { label: "Home", href: root + "index.html", abs: ORIGIN },
    { label: "Directory", href: root + "directory/", abs: ORIGIN + "directory/" }
  ];
  if (!tail) {
    crumbs.push({ label: "Influencer Directory", href: root + "creators/", abs: ORIGIN + "creators/" });
  } else {
    crumbs.push({ label: "Influencer Directory", href: root + "creators/", abs: ORIGIN + "creators/", mid: true });
    crumbs.push(tail);
  }
  return crumbs;
}
function cardArticle(item, href) {
  var platforms = item.platforms || [];
  var stats = platforms.slice(0, 2).map(function (p) {
    var figure = num(p.followers || 0);
    if (p.unit === "monthly readers") figure += " monthly readers";
    return "<dt>" + esc(p.name) + "</dt><dd>" + esc(figure) + "</dd>";
  }).join("");
  var topics = (item.topics || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
  return '<article class="ccard" data-slug="' + esc(item.slug) + '" data-name="' + esc(item.name) + '" data-handle="' + esc(item.handle) + '" data-bio="' + esc(item.search || item.bio || "") + '" data-region="' + esc(item.region) + '" data-regions="' + esc((item.regions || []).join("|")) + '" data-topics="' + esc((item.topics || []).join("|")) + '" data-platforms="' + esc(platforms.map(function (p) { return p.name; }).join("|")) + '" data-langs="' + esc((item.languages || []).join("|")) + '" data-followers="' + esc(item.maxFollowers || 0) + '" data-added="' + esc(item.added || "") + '">' +
    '<div class="ccard-top"><div class="mono ' + item.mono + '" aria-hidden="true"><i></i><span>' + esc(item.initials) + "</span></div></div>" +
    "<h3><a href=\"" + esc(href) + "\">" + esc(item.name) + "</a></h3>" +
    '<p class="handle">' + esc(item.handle) + "</p>" +
    '<p class="meta"><b>' + esc(item.region) + "</b></p>" +
    "<ul class=\"tags\">" + topics + "</ul>" +
    '<p class="blurb">' + esc(item.bio) + "</p>" +
    '<div class="stats"><dl>' + stats + "</dl></div></article>";
}
function launchHome() {
  return '<section class="hero wrap"><div class="empty-results launch-lead" id="launch">' +
    '<p class="kicker">Creators wanted</p>' +
    "<h1>Apply to be listed</h1>" +
    '<p class="dek">A directory of the people behind the photos, videos and travel tips from around Iceland.</p>' +
    "<p>We review every application before it is listed.</p>" +
    '<a class="btn btn-primary" href="apply/">Apply to be listed</a>' +
    '<a class="btn btn-ghost" href="work-with-creators/">Work with creators</a>' +
    "</div></section>";
}
function homeBody(list) {
  if (!list.length) return launchHome();
  var n = list.length;
  var cards = list.map(function (item) { return cardArticle(item, item.slug + "/"); }).join("");
  return '<section class="hero wrap"><div class="hero-grid"><div>' +
    '<p class="kicker">Iceland365 Influencer Directory</p>' +
    "<h1>Meet the creators <em>who show Iceland</em></h1>" +
    '<p class="dek">A directory of the people behind the photos, videos and travel tips from around Iceland. Filter by region, topic and platform to find creators whose work matches your trip or your campaign.</p>' +
    '<div class="hero-cta"><a class="btn btn-primary" href="#creators">Find Iceland creators</a><a class="btn btn-ghost" href="apply/">Apply to be listed</a></div>' +
    '<p class="hero-note">Every listing is reviewed by the Iceland365 team before it appears.</p>' +
    "</div>" +
    '<aside class="panel" aria-labelledby="creators-h"><p class="kicker">For creators</p><h2 id="creators-h">Apply to be listed</h2>' +
    "<p>Tell us about your work and where you create. The Iceland365 team reviews every application before a listing goes live.</p><ul>" +
    "<li>" + icon('<path d="m5 12.5 4.5 4.5L19 7.5"/>') + "Reviewed by the Iceland365 team</li>" +
    "<li>" + icon('<path d="m5 12.5 4.5 4.5L19 7.5"/>') + "We review every application before it is listed.</li>" +
    "<li>" + icon('<path d="m5 12.5 4.5 4.5L19 7.5"/>') + "Enquiries come through Iceland365</li>" +
    '</ul><div class="actions"><a class="btn btn-orange" href="apply/">Apply to be listed</a><a class="btn btn-ghost-inv" href="work-with-creators/">Work with creators</a></div></aside></div>' +
    '<a class="panel-strip" href="apply/"><span><b>Are you a creator?</b><span>Apply to be listed in the directory</span></span>' +
    icon('<path d="M5 12h14M13 6l6 6-6 6"/>') + "</a>" +
    '<form class="search" role="search" id="creators" action="index.html">' +
    '<div class="field q"><label for="q">Search creators</label><div class="qbox">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10.5 3a7.5 7.5 0 1 0 4.6 13.4l4.2 4.2 1.4-1.4-4.2-4.2A7.5 7.5 0 0 0 10.5 3Zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z" fill="currentColor"/></svg>' +
    '<input class="input" id="q" name="q" type="search" placeholder="Search by name, handle or keyword"></div></div>' +
    '<div class="search-row">' +
    '<div class="field"><label for="region">Region</label><select class="input" id="region" name="region">' + options(REGIONS, "All regions") + "</select></div>" +
    '<div class="field"><label for="niche">Topic</label><select class="input" id="niche" name="niche">' + options(TOPICS, "All topics") + "</select></div>" +
    '<div class="field"><label for="platform">Platform</label><select class="input" id="platform" name="platform">' + options(PLATFORMS, "All platforms") + "</select></div>" +
    '<div class="field"><label for="audience">Audience size</label><select class="input" id="audience" name="audience">' + options(AUDIENCE, "Any size") + "</select></div>" +
    "</div>" +
    '<button class="btn btn-primary" type="submit">Find Iceland creators</button></form></section>' +
    '<div class="wrap dir"><details class="filters" id="filters"><summary><span>Filter creators</span><span class="cnt" id="filters-state">Show filters</span></summary><div class="fbody">' +
    '<div class="fgroup"><fieldset><legend>Region</legend>' + checks("f-region", REGIONS, "checkbox") + "</fieldset></div>" +
    '<div class="fgroup"><fieldset><legend>Topic</legend>' + checks("f-niche", TOPICS, "checkbox") + "</fieldset></div>" +
    '<div class="fgroup"><fieldset><legend>Platform</legend>' + checks("f-plat", PLATFORMS, "checkbox") + "</fieldset></div>" +
    '<div class="fgroup"><fieldset><legend>Audience size</legend><span class="hint">Based on the creator\'s largest platform.</span>' + checks("f-aud", AUDIENCE, "radio") + "</fieldset></div>" +
    '<div class="fgroup"><fieldset><legend>Content language</legend><label class="chk-row"><input class="chk" type="checkbox" name="f-lang" value="any"><span>Any language</span></label>' + checks("f-lang", LANGUAGES, "checkbox") + "</fieldset></div>" +
    '<div class="factions"><button class="btn btn-primary" id="apply-filters" type="button">Apply filters</button><button class="btn btn-ghost" type="button" data-clear-all>Clear all</button></div>' +
    "</div></details>" +
    '<section aria-labelledby="res-h"><div class="res-bar"><h2 id="res-h">Showing ' + n + (n === 1 ? " listing" : " listings") + "</h2>" +
    '<div class="sort"><label for="sort">Sort by</label><select class="input" id="sort"><option value="recommended">Recommended</option><option value="az">A to Z</option><option value="audience">Largest audience</option><option value="new">Recently added</option></select></div></div>' +
    '<div class="active-chips" id="active-chips" hidden></div>' +
    '<div class="cards" id="cards">' + cards + "</div>" +
    '<div class="empty-results" id="no-match" hidden><p>No creators match those filters yet. Try removing one filter to see more.</p><button class="btn btn-ghost" type="button" data-clear-all>Clear all</button></div>' +
    "<noscript><p class=\"hero-note\">Search and filters run in the browser.</p></noscript>" +
    "</section></div>";
}
function box(name, labels, cols, legend, hint, required) {
  var req = required ? ' <span class="req">(required)</span>' : ' <span class="hint">(optional)</span>';
  return '<fieldset class="opts' + (cols ? " cols-" + cols : "") + '"><legend>' + legend + req + "</legend><span class=\"hint\">" + hint + "</span>" +
    checks(name, labels, "checkbox") + "</fieldset>";
}
function applyBody() {
  var followers = PLATFORMS.map(function (name, i) {
    return '<div class="field"><label for="fc-' + i + '">' + esc(name) + '</label><input class="input" id="fc-' + i + '" data-followers-for="' + esc(name) + '" inputmode="numeric"></div>';
  }).join("");
  return '<div class="wrap"><section class="page-hd"><p class="kicker">For creators</p>' +
    "<h1>Apply to be listed in the Iceland365 Influencer&nbsp;Directory</h1>" +
    '<p class="dek">Tell us about your work and where you create. We review every application before it is listed.</p></section>' +
    '<div class="form-layout solo"><form class="formcard" id="apply-form" method="post" action="#" novalidate data-sent="sent/">' +
    '<p class="closed-note" id="apply-closed" role="status" tabindex="-1">Applications are not open yet.</p>' +
    '<div class="hp" aria-hidden="true"><label for="company">Company</label><input id="company" name="company" type="text" tabindex="-1" autocomplete="off"></div>' +
    '<input type="hidden" name="application" id="application" value="">' +
    '<input type="hidden" name="nonce" id="apply-nonce" value="">' +
    '<div class="fset"><h2>About you</h2><div class="two">' +
    '<div class="field"><label for="full">Full name <span class="req">(required)</span></label><input class="input" id="full" name="full" type="text" autocomplete="name" required aria-describedby="full-h"><span class="hint" id="full-h">The name you want shown on your profile.</span></div>' +
    '<div class="field"><label for="display">Display name or creator name <span class="hint">(optional)</span></label><input class="input" id="display" name="display" type="text" autocomplete="nickname" aria-describedby="display-h"><span class="hint" id="display-h">If you post under a different name.</span></div>' +
    '<div class="field"><label for="handle">Main handle <span class="req">(required)</span></label><input class="input" id="handle" name="handle" type="text" required aria-describedby="handle-h"><span class="hint" id="handle-h">Your main account, for example @yourname.</span></div>' +
    '<div class="field"><label for="email">Email <span class="req">(required)</span></label><input class="input" id="email" name="email" type="email" autocomplete="email" required aria-describedby="email-h"><span class="hint" id="email-h">We use this only to reply about your application.</span></div>' +
    "</div>" +
    '<div class="field"><label for="site">Website or main profile link <span class="req">(required)</span></label><input class="input" id="site" name="site" type="url" placeholder="https://" autocomplete="url" required aria-describedby="site-h"><span class="hint" id="site-h">A link where we can see your recent work.</span></div>' +
    '<div class="field"><label for="other">Other platforms <span class="hint">(optional)</span></label><textarea class="input" id="other" name="other" aria-describedby="other-h"></textarea><span class="hint" id="other-h">Add any other accounts, one per line.</span></div></div>' +
    '<div class="fset"><h2>Your content</h2>' +
    box("a-region", REGIONS, 2, "Region", "Where do you create most? Choose one or more.", true) +
    box("a-topic", TOPICS, 2, "Topics", "Pick the topics that best describe your content. Choose up to three.", true) +
    box("a-plat", PLATFORMS, 3, "Platforms you post on", "Tick all that apply.", true) +
    '<fieldset class="opts"><legend>Follower count per platform <span class="req">(required)</span></legend><span class="hint">Enter your current numbers.</span>' +
    '<div class="opts cols-3" style="display:grid;gap:12px;margin-top:6px">' + followers + "</div></fieldset>" +
    box("a-lang", LANGUAGES, 3, "Content languages", "Which languages do you post in?", true) +
    '<div class="field"><label for="bio">Short bio <span class="req">(required)</span></label><textarea class="input" id="bio" name="bio" maxlength="300" required aria-describedby="bio-h"></textarea><span class="hint" id="bio-h">Two or three sentences about what you make. Up to 300 characters.</span></div>' +
    '<div class="field"><label for="links">Links to three pieces of featured content <span class="hint">(optional)</span></label><textarea class="input" id="links" name="links" aria-describedby="links-h"></textarea><span class="hint" id="links-h">Choose posts, videos or articles you are proud of.</span></div>' +
    box("a-collab", COLLABS, 3, "Collaboration types", "Tell brands and tour operators how you like to work.", false) +
    '<fieldset class="opts"><legend>Based in Iceland? <span class="req">(required)</span></legend><span class="hint">Visiting creators are welcome to apply.</span>' +
    '<div class="seg" role="radiogroup" aria-label="Based in Iceland"><input type="radio" name="based" id="based-y" value="yes"><label class="seg-opt" for="based-y">Yes</label><input type="radio" name="based" id="based-n" value="no"><label class="seg-opt" for="based-n">No</label></div></fieldset>' +
    "</div>" +
    '<div class="fset"><h2>Consent</h2>' +
    '<label class="consent"><input type="checkbox" name="consent_accuracy" value="yes" required><span>I confirm that the details above are accurate and that the accounts listed are mine. <span class="req">(required)</span></span></label>' +
    '<label class="consent"><input type="checkbox" name="consent_listing" value="yes" required><span>I agree that Iceland365 may show my name, handle, bio, public links and follower counts on my listing. <span class="req">(required)</span></span></label>' +
    '<label class="consent"><input type="checkbox" name="consent_news"><span>I would like to hear about Iceland365 creator news by email. <span class="hint">(optional)</span></span></label>' +
    '<p class="privacy">We use your details to review your application and manage your listing. See our <span class="nw"><a href="../../privacy.html#creator-applications">privacy policy</a> for more.</span></p>' +
    '<div><button class="btn btn-orange" type="submit" id="apply-send" disabled>Send application</button></div></div>' +
    '<iframe name="apply-frame" id="apply-frame" class="hp" title="Application send" aria-hidden="true" tabindex="-1"></iframe></form></div></div>';
}
function sentBody() {
  return '<div class="wrap"><section class="page-hd"><p class="kicker">For creators</p>' +
    "<h1>Apply to be listed in the Iceland365 Influencer&nbsp;Directory</h1>" +
    '<p class="dek">Tell us about your work and where you create. We review every application before it is listed.</p></section>' +
    '<div class="form-layout solo">' +
    '<p class="closed-note" id="apply-closed" role="status">Applications are not open yet.</p>' +
    '<div class="success success-page" id="apply-success" hidden role="status"><h2>Thank you, your application has been received</h2>' +
    "<p>We review every application before it is listed. We will email you when the review is finished. Listings appear in the directory only after review.</p></div></div></div>";
}
function workBody() {
  return '<section class="hero wrap"><div class="hero-grid"><div>' +
    '<p class="kicker">For tour operators and brands</p>' +
    "<h1>Work with <em>Iceland creators</em></h1>" +
    '<p class="dek">Tour operators can use the directory to find creators who already tell Iceland stories, by region, topic and audience.</p>' +
    '<div class="hero-cta"><a class="btn btn-primary" href="../">Browse creators</a><a class="tlink" href="#how">How it works</a></div></div>' +
    '<aside class="panel" aria-labelledby="rev-h"><p class="kicker">Iceland365 team</p><h2 id="rev-h">Reviewed by the Iceland365 team</h2>' +
    "<p>We review every application before it is listed.</p>" +
    '<div class="actions" style="margin-top:16px"><a class="btn btn-orange" href="../">Browse creators</a></div></aside></div></section>' +
    '<div class="wrap"><section class="sec" aria-labelledby="why-h"><div class="sec-hd"><h2 id="why-h">Why work with creators</h2></div>' +
    '<ol class="why"><li><span>Reach travellers who plan trips through photos and videos they trust.</span></li>' +
    "<li><span>Find creators by region, so a Westfjords tour can be matched with someone who films there.</span></li>" +
    "<li><span>Choose by topic, from Northern Lights and hiking to food, luxury and family trips.</span></li>" +
    "<li><span>See follower counts before you get in touch.</span></li>" +
    "<li><span>Send enquiries through Iceland365, so contact details stay private.</span></li></ol></section>" +
    '<section class="sec" id="how" aria-labelledby="how-h"><div class="sec-hd"><h2 id="how-h">How it works</h2></div>' +
    '<ol class="steps"><li><p>Browse the directory and filter by region, topic, platform and audience size.</p></li>' +
    "<li><p>Shortlist the creators whose work fits your tours.</p></li>" +
    "<li><p>Send an enquiry through Iceland365 with a short description of your idea.</p></li>" +
    "<li><p>The creator replies through Iceland365, and you agree the details directly.</p></li></ol></section>" +
    '<section class="sec" aria-labelledby="ideas-h"><div class="sec-hd"><h2 id="ideas-h">Ideas for collaborations</h2></div>' +
    '<ul class="ideas"><li>A hosted tour, filmed and shared by the creator</li><li>A short video series about one region</li>' +
    "<li>Photos for your own website and brochures</li><li>A giveaway or competition run with the creator</li>" +
    "<li>Content for a seasonal campaign</li></ul></section>" +
    '<section class="sec" aria-labelledby="price-h"><h2 class="sr" id="price-h">Listing and review</h2><div class="split">' +
    '<div class="price"><h2>Free to list and browse</h2><p>Listing is free for creators. Browsing and enquiries are free for tour operators.</p></div>' +
    '<div class="trust"><h2>Reviewed listings</h2><p>We review every application before it is listed.</p></div>' +
    "</div></section>" +
    '<section class="sec" aria-labelledby="faq-h"><div class="sec-hd"><h2 id="faq-h">Common questions</h2></div><div class="faq">' +
    "<details open><summary>Who can send an enquiry?</summary><p>Tour operators, hotels and other travel businesses.</p></details>" +
    "<details open><summary>Does every creator who applies get listed?</summary><p>No. The Iceland365 team reviews every application first.</p></details>" +
    "<details open><summary>Can creators say no?</summary><p>Yes. Creators decide which collaborations they take on.</p></details></div></section>" +
    '<section class="cta-band" aria-labelledby="cta-h"><h2 id="cta-h">Ready to find your creators?</h2><div class="actions">' +
    '<a class="btn btn-orange" href="../">Browse creators</a><a class="btn btn-ghost-inv" href="../apply/">Apply to be listed</a></div></section></div>';
}
function profileBody(item, all, root) {
  var bioParas = String(item.fullBio || item.bio || "").split(/\n\s*\n/).filter(function (p) { return p.trim(); }).map(function (p) { return "<p>" + esc(p.trim()) + "</p>"; }).join("");
  var langs = item.languages.length
    ? '<dl class="kv"><div><dt>Content languages</dt><dd>' + esc(item.languages.join(", ")) + "</dd></div></dl>"
    : "";
  var tiles = (item.featured || []).map(function (f, i) {
    var n = String(i + 1).padStart(2, "0");
    var art = ART[i % ART.length];
    return '<div class="tile"><div class="art ' + art + '"><i class="s1"></i><i class="s2"></i><span class="n">' + n + '</span></div><div class="tt"><b>' + esc(f.title) + "</b></div></div>";
  }).join("");
  var featured = tiles
    ? '<section class="block" aria-labelledby="feat-h"><h2 id="feat-h">Featured content</h2><div class="tiles">' + tiles + "</div></section>"
    : "";
  var regs = (item.regions || []).map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("");
  var plats = (item.platforms || []).map(function (p) {
    var figure = num(p.followers || 0);
    var kind = p.unit === "monthly readers" ? "Monthly readers" : "Followers";
    var line = kind;
    return '<li><span class="pn">' + esc(p.name) + '</span><span class="pv">' + esc(figure) + '</span><span class="pc">' + esc(line) + "</span></li>";
  }).join("");
  var collabs = (item.collabs || []).map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("");
  var collabList = collabs ? '<ul class="plain">' + collabs + "</ul>" : "";
  var related = all.filter(function (other) {
    if (other.slug === item.slug) return false;
    if (other.region === item.region) return true;
    return (other.topics || []).some(function (t) { return item.topics.indexOf(t) !== -1; });
  }).slice(0, 3);
  var more = related.length
    ? '<section class="sec" aria-labelledby="more-h"><div class="sec-hd"><h2 id="more-h">More creators like&nbsp;this</h2><a class="more" href="' + root + 'creators/">See all creators</a></div><div class="cards">' +
      related.map(function (other) { return cardArticle(other, root + "creators/" + other.slug + "/"); }).join("") +
      "</div></section>"
    : "";
  var mail = "mailto:george@evolvex360.com";
  return '<div class="wrap"><section class="prof-hd" aria-labelledby="p-name">' +
    '<div class="mono ' + item.mono + '" aria-hidden="true"><i></i><span>' + esc(item.initials) + "</span></div>" +
    '<div class="prof-id"><h1 id="p-name">' + esc(item.name) + "</h1>" +
    '<p class="handle-lg">' + esc(item.handle) + "</p>" +
    '<p class="meta"><b>' + esc(item.region) + "</b>" + item.topics.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</p>" +
    "<ul class=\"tags\">" + item.platforms.map(function (p) { return "<li>" + esc(p.name) + "</li>"; }).join("") + "</ul></div>" +
    '<div class="prof-actions"><a class="btn btn-orange" href="#work">Send an enquiry</a></div></section>' +
    '<div class="prof-grid"><div>' +
    '<section class="block about" aria-labelledby="about-h"><h2 id="about-h">About this creator</h2>' + bioParas + langs + "</section>" +
    featured +
    '<section class="block" aria-labelledby="reg-h"><h2 id="reg-h">Regions covered</h2><ul class="reglist">' + regs + "</ul></section></div>" +
    "<aside>" +
    '<div class="side-card" aria-labelledby="plat-h"><h2 id="plat-h">Platforms and audience</h2><ul class="plat">' + plats + "</ul>" +
    '<p class="note-box">We review every application before it is listed.</p></div>' +
    '<div class="side-card work" id="work" aria-labelledby="work-h"><h2 id="work-h">Work with this creator</h2>' + collabList +
    '<a class="btn btn-orange btn-block" href="' + root + 'creators/work-with-creators/#how">Send an enquiry</a>' +
    '<p class="note-box" style="background:transparent;border-color:var(--panel-sub);color:var(--panel-sub)">Enquiries go through Iceland365. Contact details are not shown publicly.</p></div>' +
    "</aside></div>" + more +
    '<p class="prof-foot"><a href="' + mail + "?subject=" + encodeURIComponent("Report this listing " + item.name) + '">Report this listing</a>' +
    '<a href="' + mail + "?subject=" + encodeURIComponent("Request an update " + item.name) + '">Is this your profile? Request an update</a></p></div>';
}

function render(records) {
  var bios = {};
  records.forEach(function (rec) { bios[rec.slug] = String(rec.bio || ""); });
  var list = records.map(toPublic);
  var files = {};
  files["data/creators/index.json"] = JSON.stringify(list.map(function (item) {
    return {
      slug: item.slug,
      name: item.name,
      handle: item.handle,
      region: item.region,
      regions: item.regions,
      topics: item.topics,
      platforms: item.platforms,
      languages: item.languages,
      bio: item.bio,
      search: item.search,
      maxFollowers: item.maxFollowers,
      added: item.added,
      mono: item.mono,
      initials: item.initials
    };
  }), null, 2) + "\n";
  files["creators/index.html"] = page("creators/index.html", {
    title: "Influencer Directory | Iceland365",
    description: "Meet the creators who show Iceland. A directory of the people behind the photos, videos and travel tips from around Iceland.",
    sub: "home",
    crumbs: baseCrumbs("../", null),
    body: homeBody(list)
  });
  files["creators/apply/index.html"] = page("creators/apply/index.html", {
    title: "Apply to be listed | Iceland365",
    description: "Apply to be listed in the Iceland365 Influencer Directory.",
    sub: "apply",
    crumbs: baseCrumbs("../../", { label: "Apply to be listed", href: "../../creators/apply/", abs: ORIGIN + "creators/apply/" }),
    body: applyBody()
  });
  files["creators/apply/sent/index.html"] = page("creators/apply/sent/index.html", {
    title: "Application received | Iceland365",
    description: "The Iceland365 team will review your application.",
    sub: "apply",
    noindex: true,
    crumbs: baseCrumbs("../../../", { label: "Apply to be listed", href: "../../../creators/apply/", abs: ORIGIN + "creators/apply/" }),
    body: sentBody()
  });
  files["creators/work-with-creators/index.html"] = page("creators/work-with-creators/index.html", {
    title: "Work with creators | Iceland365",
    description: "Tour operators can use the directory to find creators who already tell Iceland stories, by region, topic and audience.",
    sub: "work",
    crumbs: baseCrumbs("../../", { label: "Work with creators", href: "../../creators/work-with-creators/", abs: ORIGIN + "creators/work-with-creators/" }),
    body: workBody()
  });
  list.forEach(function (item) {
    var withBio = Object.create(item);
    withBio.fullBio = bios[item.slug] || item.bio;
    var rel = "creators/" + item.slug + "/index.html";
    var root = rootFor(rel);
    files[rel] = page(rel, {
      title: item.name + " | Iceland365",
      description: item.bio,
      sub: "home",
      crumbs: baseCrumbs(root, { label: item.name, href: root + "creators/" + item.slug + "/", abs: ORIGIN + "creators/" + item.slug + "/" }),
      body: profileBody(withBio, list.map(function (other) {
        var copy = Object.create(other);
        return copy;
      }), root)
    });
  });
  return files;
}

function assertCleanCopy(files) {
  Object.keys(files).forEach(function (rel) {
    if (!/\.html$/.test(rel)) return;
    if (/EXAMPLE PROFILE|Example profile|example data/i.test(files[rel])) {
      console.error(rel + " contains example labelling");
      process.exit(1);
    }
  });
}
function htmlUnder(dir, prefix, out) {
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
    var rel = prefix + "/" + ent.name;
    var abs = path.join(dir, ent.name);
    if (ent.isDirectory()) htmlUnder(abs, rel, out);
    else if (ent.name.endsWith(".html")) out.push(rel);
  });
}
function selfTest() {
  var fixture = JSON.parse(fs.readFileSync(FIXTURE, "utf8"));
  var problems = exampleProblems(fixture);
  var text = problems.join("\n");
  ["example: true", "EXAMPLE in the name", "EXAMPLE in the handle"].forEach(function (needle) {
    if (text.indexOf(needle) === -1) {
      console.error("Example fixture was not rejected for: " + needle);
      process.exit(1);
    }
  });
  var sample = [{
    slug: "checked-record",
    name: "Checked Record",
    handle: "@checkedrecord",
    region: "South Iceland",
    topics: ["Food"],
    platforms: [{ name: "Instagram", followers: 1200, checked: "2026-12-01" }],
    languages: ["English"],
    bio: "A short bio for the generator check.",
    added: "2026-12-01"
  }];
  if (exampleProblems(sample).length) {
    console.error("Clean sample was rejected");
    process.exit(1);
  }
  if (schemaProblems(sample).length) {
    console.error(schemaProblems(sample).join("\n"));
    process.exit(1);
  }
  var built = render(sample);
  var html = built["creators/checked-record/index.html"];
  if (!html || html.indexOf("Checked Record") === -1 || html.indexOf("About this creator") === -1) {
    console.error("Clean sample profile did not render");
    process.exit(1);
  }
  if (/EXAMPLE PROFILE|Example profile/i.test(html)) {
    console.error("Clean sample profile contains example labelling");
    process.exit(1);
  }
  var empty = render([]);
  if (empty["creators/checked-record/index.html"]) {
    console.error("Empty data still wrote a profile");
    process.exit(1);
  }
  var home = empty["creators/index.html"];
  if (home.indexOf("Creators wanted") === -1) {
    console.error("Empty home is missing the launch state");
    process.exit(1);
  }
  if (home.indexOf("Find Iceland creators") !== -1 || home.indexOf('id="filters"') !== -1 || home.indexOf("Showing 0") !== -1) {
    console.error("Empty home still shows search, filters or a zero count");
    process.exit(1);
  }
  if (home.indexOf("Avatars are initials") !== -1) {
    console.error("Footer still says avatars are initials");
    process.exit(1);
  }
  var sent = empty["creators/apply/sent/index.html"];
  if (sent.indexOf('name="robots" content="noindex"') === -1 || sent.indexOf("Applications are not open yet") === -1) {
    console.error("Sent page is missing noindex or the closed line");
    process.exit(1);
  }
  var applyHtml = empty["creators/apply/index.html"];
  if (applyHtml.indexOf('method="post"') === -1 || applyHtml.indexOf('action="#"') === -1 || applyHtml.indexOf("disabled") === -1) {
    console.error("Apply form is missing post, a non navigating action, or a disabled submit button");
    process.exit(1);
  }
  if (applyHtml.indexOf("privacy.html#creator-applications") === -1) {
    console.error("Apply form does not link to the creator applications privacy section");
    process.exit(1);
  }
  console.log("Example fixture rejected (" + problems.length + " problems). Clean sample stays in memory.");
}
function loadLive() {
  var raw = fs.readFileSync(DATA, "utf8");
  var data;
  try { data = JSON.parse(raw); } catch (e) {
    console.error("data/creators/creators.json is not valid JSON");
    process.exit(1);
  }
  if (!Array.isArray(data)) {
    console.error("data/creators/creators.json must be an array");
    process.exit(1);
  }
  return data;
}
function main() {
  selfTest();
  var records = loadLive();
  var problems = exampleProblems(records);
  if (problems.length) {
    console.error("creators.json rejected:\n" + problems.join("\n"));
    process.exit(1);
  }
  var schema = schemaProblems(records);
  if (schema.length) {
    console.error("creators.json schema:\n" + schema.join("\n"));
    process.exit(1);
  }
  var files = render(records);
  assertCleanCopy(files);
  var disk = [];
  htmlUnder(path.join(ROOT, "creators"), "creators", disk);
  if (CHECK) {
    var drift = [];
    Object.keys(files).sort().forEach(function (rel) {
      var abs = path.join(ROOT, rel);
      var cur = fs.existsSync(abs) ? fs.readFileSync(abs, "utf8") : "";
      if (cur !== files[rel]) drift.push(rel);
    });
    disk.forEach(function (rel) { if (!files[rel]) drift.push(rel + " (unexpected)"); });
    if (drift.length) {
      console.error("Creator pages are stale (" + drift.length + "). Run: node scripts/build-creators.js");
      drift.slice(0, 20).forEach(function (rel) { console.error("  " + rel); });
      process.exit(1);
    }
    console.log("Creator pages match (" + Object.keys(files).length + " files).");
    return;
  }
  Object.keys(files).forEach(function (rel) {
    var abs = path.join(ROOT, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, files[rel]);
  });
  disk.forEach(function (rel) {
    if (!files[rel]) fs.rmSync(path.join(ROOT, rel), { force: true });
  });
  console.log("Wrote " + Object.keys(files).length + " creator files.");
}

main();
