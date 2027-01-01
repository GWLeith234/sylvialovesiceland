#!/usr/bin/env node
/* Build the Iceland365 business directory from data/directory-src.
 *
 *   node scripts/build-directory.js --import path/to/public-preview-directory.json
 *   node scripts/build-directory.js
 *   node scripts/build-directory.js --check
 *
 * --import writes the public region shards (version 1) and the separated
 * version 2 files, then renders pages. Later runs read data/directory-src.
 * --check renders in memory and exits 1 if a built file differs. It does not write.
 */
"use strict";

var fs = require("fs");
var path = require("path");
var apollo = require("./apollo-tracker");
var adsense = require("./adsense-head");
var assets = require("./asset-version");

var ROOT = path.join(__dirname, "..");
var ORIGIN = "https://iceland365.is/";
var args = process.argv.slice(2);
var CHECK = args.indexOf("--check") !== -1;
var importAt = args.indexOf("--import");
var IMPORT = importAt !== -1;

var REGION_ORDER = [
  "capital-area", "reykjanes", "south-iceland", "west-iceland",
  "westfjords", "north-iceland", "east-iceland"
];
var CATEGORIES = [
  ["tours", "Tours", "tile-tours.jpg", "File photo: Reykjavík shoreline, April 2019"],
  ["activities", "Activities", "tile-activities.jpg", "File photo: Sea wall walk, Reykjavík, April 2019"],
  ["accommodation", "Accommodation", "tile-stay.jpg", "File photo: Street towards Hallgrímskirkja, Reykjavík, April 2019"],
  ["restaurants-cafes", "Restaurants and cafes", "tile-food.jpg", "File photo: Lit doorway, Reykjavík, April 2019"],
  ["car-rental", "Car rental", "tile-car.jpg", "File photo: Roadside near Grindavík, November 2025"],
  ["transport", "Transport", "tile-bus.jpg", "File photo: Harbour path, Reykjavík, April 2019"],
  ["shops", "Shops", "tile-shop.jpg", "File photo: Reykjavík rooftops at dawn, April 2018"],
  ["museums-attractions", "Museums and attractions", "tile-museum.jpg", "File photo: Harpa, Reykjavík, November 2025"],
  ["travel-agencies", "Travel agencies", "tile-agency.jpg", "File photo: Coast path, Reykjavík, April 2019"],
  ["wellness-pools", "Wellness and pools", "tile-pool.jpg", "File photo: Sandy shore, Reykjavík, April 2019"]
];
var CAT_NAME = {};
CATEGORIES.forEach(function (c) { CAT_NAME[c[0]] = c[1]; });
var RESERVED = {};
CATEGORIES.forEach(function (c) { RESERVED[c[0]] = 1; });
["local-services", "professional-b2b", "health-fitness"].forEach(function (s) { RESERVED[s] = 1; });
var V2 = { "local-services": 1, "professional-b2b": 1, "health-fitness": 1 };

var HOST_EXACT = ["ja.is", "t.co", "bit.ly", "business.site"];
var HOST_PREFIX = ["facebook.", "instagram.", "twitter.", "tiktok.", "linkedin.", "booking.", "airbnb.", "tripadvisor.", "yelp."];
var LON0 = -24.616, LON1 = -13.408, LAT0 = 63.286, LAT1 = 66.603;
var RICH_MAX = 80;
var ROW_CAP = 30;
var STAR = '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6Z"/>';
var CHECK_I = '<path d="m5 12.5 4.5 4.5L19 7.5"/>';
var ARROW = '<path d="M5 12h14M13 6l6 6-6 6"/>';
var SEARCH_I = '<path d="M10.5 3a7.5 7.5 0 1 0 4.6 13.4l4.2 4.2 1.4-1.4-4.2-4.2A7.5 7.5 0 0 0 10.5 3Zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z" fill="currentColor" stroke="none"/>';
var PIN_I = '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>';
var GLOBE_I = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>';
var SHIELD_I = '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z"/><path d="m9 12 2 2 4-4"/>';
var CLOCK_I = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
var BAG_I = '<path d="M4 7h16v10H4z"/><path d="M9 7V5h6v2"/><path d="M4 12h16"/>';
var PEN_I = '<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>';
var MAP = JSON.parse(fs.readFileSync(path.join(__dirname, "directory-map.json"), "utf8"));

var PARTNERS = {
  "nordurflug-helicopter-tours": {
    order: 1,
    description: "Helicopter tours from Reykjavík. This page is a partner preview using photos Norðurflug already supplied to Iceland365. The owner can claim the listing to confirm the text, the hours and the gallery.",
    media: {
      logo: { url: "img/directory/logo-nordurflug.png", alt: "Norðurflug Helicopter Tours logo", band: "forest" },
      cover: {
        url: "img/directory/hero-nordurflug-16x9.jpg",
        card: "img/directory/feat-nordurflug-16x9.jpg",
        alt: "Helicopter beside an erupting lava cone",
        caption: "Photo: Norðurflug, partner supplied."
      },
      gallery: [
        { url: "img/directory/gal-nordurflug-1.jpg", alt: "Helicopter landing on a snowfield" },
        { url: "img/directory/gal-nordurflug-2.jpg", alt: "Aerial view of snowy cliffs and moorland" },
        { url: "img/directory/gal-nordurflug-3.jpg", alt: "Aerial view of Reykjavík and Hallgrímskirkja at dusk" }
      ]
    }
  },
  "201-hotel": {
    order: 2,
    description: "A hotel in Kópavogur. This page is a partner preview. The lobby photo is a Flóra Collection image standing in for 201 Hotel, and which Flóra hotel it shows is not recorded. The owner can claim the listing to add the right photos and hours.",
    media: {
      logo: { url: "img/directory/logo-201.jpg", alt: "201 Hotel logo", band: "white", mini: true },
      cover: {
        url: "img/directory/feat-201-16x9.jpg",
        alt: "Flóra Collection lobby photo standing in for 201 Hotel",
        caption: "Flóra Collection partner photo standing in for 201 Hotel. Which Flóra hotel it shows is not recorded."
      }
    }
  },
  "hotel-ranga": {
    order: 3,
    description: "A country hotel near Hella. No photo or logo is on file, so the name shows on a forest banner. The owner can claim the listing to add photos, a logo and hours.",
    media: {}
  }
};

var STORIES = [
  ["article-2026-12-08-wednesday-bright-cold-northern-lights-forecast.html", "Weather · 8 December 2026", "Northern lights forecast for Iceland: global Kp 3.67", "img/directory/story-lights.jpg", "File photo: Reykjavík sky at dawn"],
  ["article-2026-12-05-herjolfur-sails-to-thorlakshofn.html", "Travel · 5 December 2026", "Herjólfur moves Westman Islands sailings to Þorlákshöfn until further notice", "img/directory/story-harbour.jpg", "File photo: Reykjavík harbour"],
  ["article-2026-12-08-bathing-lagoon-vat-24-percent-tax-bill.html", "Business · 8 December 2026", "Lagoon entry VAT: 24% plan reaches second reading", "img/directory/story-shore.jpg", "File photo: Reykjavík shoreline"]
];

var expected = {};
var mismatches = [];
var pageCount = 0;
var pendingPages = [];

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function icon(inner) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + "</svg>";
}
function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
function cmpName(a, b) {
  return String(a).localeCompare(String(b), "is");
}
function badHost(url) {
  var h = "";
  try { h = new URL(url).hostname.toLowerCase().replace(/\.$/, ""); } catch (e) { return true; }
  if (h.indexOf("www.") === 0) h = h.slice(4);
  if (!h) return true;
  for (var i = 0; i < HOST_EXACT.length; i++) {
    if (h === HOST_EXACT[i] || h.slice(-(HOST_EXACT[i].length + 1)) === "." + HOST_EXACT[i]) return true;
  }
  var padded = "." + h;
  for (var j = 0; j < HOST_PREFIX.length; j++) {
    var p = HOST_PREFIX[j];
    if (h.indexOf(p) === 0 || padded.indexOf("." + p) !== -1) return true;
  }
  return false;
}
function cleanWebsite(url) {
  if (!url || typeof url !== "string") return null;
  var t = url.trim();
  if (!/^https?:\/\//i.test(t)) return null;
  var u;
  try { u = new URL(t); } catch (e) { return null; }
  if (badHost(u.href)) return null;
  ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"].forEach(function (k) {
    u.searchParams.delete(k);
  });
  return u.toString();
}
function dedupe(list) {
  var out = [];
  (list || []).forEach(function (item) { if (out.indexOf(item) === -1) out.push(item); });
  return out;
}
function readDate(item) {
  var raw = (item.fetched_at && item.fetched_at[0]) || "2026-12-10";
  var m = String(raw).match(/(\d{4})-(\d{2})-(\d{2})/);
  var months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  if (!m) return "10 December 2026";
  return String(Number(m[3])) + " " + months[Number(m[2]) - 1] + " " + m[1];
}
function whereOf(item) {
  return item.settlement_relation === "near" ? "near " + item.city_town_village : item.city_town_village;
}
function placed(item) {
  var where = whereOf(item);
  if (item.settlement_relation === "near") return where;
  return "in " + where;
}
function lineOf(item) { return item.region_name + " · " + whereOf(item); }
function listingRel(item) {
  return "directory/" + item.region_slug + "/" + item.town_slug + "/" + item.url_slug + "/";
}
function claimHref(root, item) {
  if (!item) return root + "directory/claim/";
  var q = [
    "name=" + encodeURIComponent(item.display_name),
    "region=" + encodeURIComponent(item.region_slug),
    "town=" + encodeURIComponent(item.town_slug),
    "category=" + encodeURIComponent(item.category_slug),
    "slug=" + encodeURIComponent(item.url_slug)
  ];
  if (item.official_website) q.push("website=" + encodeURIComponent(item.official_website));
  return root + "directory/claim/?" + q.join("&");
}
function project(lat, lon) {
  var x = (lon - LON0) / (LON1 - LON0) * 100;
  var y = (LAT1 - lat) / (LAT1 - LAT0) * 100;
  if (x < 2) x = 2;
  if (x > 98) x = 98;
  if (y < 2) y = 2;
  if (y > 98) y = 98;
  return { x: x.toFixed(2), y: y.toFixed(2) };
}
function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return "Website"; }
}
function sourceNote(item) {
  var names = [];
  (item.sources || []).forEach(function (s) {
    var label = s === "overture_maps_places" ? "Overture Maps places"
      : s === "ferdamalastofa_licence_register" ? "the Ferðamálastofa licence register"
      : s === "firecrawl_official_website_check" ? "the business website"
      : s;
    if (names.indexOf(label) === -1) names.push(label);
  });
  return "Source: " + (names.join(" and ") || "the Iceland365 directory seed") + ". Read " + readDate(item) + ".";
}
function emit(rel, text) {
  expected[rel] = 1;
  var dest = path.join(ROOT, rel);
  if (CHECK) {
    var disk = fs.existsSync(dest) ? fs.readFileSync(dest, "utf8") : null;
    if (disk !== text) mismatches.push(rel);
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!fs.existsSync(dest) || fs.readFileSync(dest, "utf8") !== text) fs.writeFileSync(dest, text);
}
function emitJson(rel, data) {
  emit(rel, JSON.stringify(data, null, 2) + "\n");
}

function publicRecord(raw, urlSlug) {
  var site = cleanWebsite(raw.official_website);
  var rec = {
    id: raw.id,
    slug: raw.slug,
    url_slug: urlSlug,
    name: raw.name,
    display_name: raw.display_name || raw.name,
    category_slug: raw.category_slug,
    category_name: raw.category_name,
    region_slug: raw.region_slug,
    region_name: raw.region_name,
    region_name_is: raw.region_name_is,
    city_town_village: raw.city_town_village,
    town_slug: raw.town_slug,
    settlement_relation: raw.settlement_relation,
    lat: raw.lat,
    lon: raw.lon,
    official_website: site,
    website_domain: site ? hostOf(site) : null,
    overture_id: raw.overture_id || null,
    overture_category: raw.overture_category || null,
    overture_datasets: dedupe(raw.overture_datasets || []),
    ferdamalastofa_id: raw.ferdamalastofa_id || null,
    sources: dedupe(raw.sources || []),
    licenses: dedupe(raw.licenses || []),
    fetched_at: raw.fetched_at || [],
    verified_at: raw.verified_at || null,
    status: raw.status || "seeded",
    claimed_at: raw.claimed_at || null,
    licence_line: raw.licence_line || null
  };
  var partner = PARTNERS[raw.slug];
  if (partner && raw.in_v1_scope) {
    rec.featured = true;
    rec.demo_partner = true;
    rec.partner_order = partner.order;
    rec.status = "claimed";
    rec.description = partner.description;
    if (partner.media && (partner.media.logo || partner.media.cover || (partner.media.gallery || []).length)) {
      rec.media = partner.media;
    }
  }
  var out = {};
  Object.keys(rec).forEach(function (k) {
    if (rec[k] === null || rec[k] === undefined || rec[k] === "") return;
    if (Array.isArray(rec[k]) && !rec[k].length) return;
    out[k] = rec[k];
  });
  return out;
}

function groupRecords(records) {
  var used = {};
  var v1 = {};
  var v2 = {};
  var places = {};
  records.forEach(function (raw) {
    var v1scope = raw.in_v1_scope === true && !V2[raw.category_slug];
    var bucket = v1scope ? v1 : v2;
    var key = raw.region_slug;
    if (!bucket[key]) {
      bucket[key] = {
        region_slug: raw.region_slug,
        region_name: raw.region_name,
        region_name_is: raw.region_name_is,
        scope: v1scope ? "v1" : "v2",
        towns: {}
      };
    }
    var reg = bucket[key];
    if (!reg.towns[raw.town_slug]) {
      reg.towns[raw.town_slug] = {
        town_slug: raw.town_slug,
        city_town_village: raw.city_town_village,
        listings: []
      };
    }
    var placeKey = raw.region_slug + "/" + raw.town_slug;
    if (!places[placeKey]) {
      places[placeKey] = {
        region_slug: raw.region_slug,
        region_name: raw.region_name,
        region_name_is: raw.region_name_is,
        town_slug: raw.town_slug,
        city_town_village: raw.city_town_village,
        v1_count: 0
      };
    }
    var slug = raw.slug;
    if (RESERVED[slug]) slug = slug + "-listing";
    var pathKey = raw.region_slug + "/" + raw.town_slug + "/" + slug;
    if (used[pathKey]) {
      var n = 2;
      while (used[raw.region_slug + "/" + raw.town_slug + "/" + slug + "-" + n]) n += 1;
      slug = slug + "-" + n;
      pathKey = raw.region_slug + "/" + raw.town_slug + "/" + slug;
    }
    used[pathKey] = 1;
    var rec = publicRecord(raw, slug);
    reg.towns[raw.town_slug].listings.push(rec);
    if (v1scope) places[placeKey].v1_count += 1;
  });
  function pack(bucket) {
    return REGION_ORDER.filter(function (slug) { return bucket[slug]; }).map(function (slug) {
      var reg = bucket[slug];
      var towns = Object.keys(reg.towns).map(function (k) { return reg.towns[k]; });
      towns.sort(function (a, b) { return cmpName(a.city_town_village, b.city_town_village); });
      towns.forEach(function (town) {
        town.listings.sort(function (a, b) { return cmpName(a.display_name, b.display_name); });
      });
      return {
        region_slug: reg.region_slug,
        region_name: reg.region_name,
        region_name_is: reg.region_name_is,
        scope: reg.scope,
        towns: towns
      };
    });
  }
  var placeList = Object.keys(places).map(function (k) { return places[k]; });
  placeList.sort(function (a, b) {
    var r = REGION_ORDER.indexOf(a.region_slug) - REGION_ORDER.indexOf(b.region_slug);
    if (r) return r;
    return cmpName(a.city_town_village, b.city_town_village);
  });
  return { v1: pack(v1), v2: pack(v2), places: placeList };
}

function writeSources(grouped) {
  grouped.v1.forEach(function (reg) { emitJson("data/directory-src/" + reg.region_slug + ".json", reg); });
  grouped.v2.forEach(function (reg) { emitJson("data/directory-src/v2/" + reg.region_slug + ".json", reg); });
  emitJson("data/directory-src/places.json", { places: grouped.places });
}

function loadModel() {
  var regions = REGION_ORDER.map(function (slug) {
    var file = path.join(ROOT, "data/directory-src", slug + ".json");
    if (!fs.existsSync(file)) throw new Error("Missing " + file + ". Run with --import first.");
    return JSON.parse(fs.readFileSync(file, "utf8"));
  });
  var places = JSON.parse(fs.readFileSync(path.join(ROOT, "data/directory-src/places.json"), "utf8")).places;
  var by = {};
  regions.forEach(function (reg) { by[reg.region_slug] = reg; });
  places.forEach(function (p) {
    var reg = by[p.region_slug];
    if (!reg) return;
    var found = reg.towns.some(function (t) { return t.town_slug === p.town_slug; });
    if (!found) reg.towns.push({ town_slug: p.town_slug, city_town_village: p.city_town_village, listings: [] });
  });
  var listings = [];
  var catCount = {};
  var catTown = {};
  CATEGORIES.forEach(function (c) { catCount[c[0]] = 0; });
  regions.forEach(function (reg) {
    reg.towns.sort(function (a, b) { return cmpName(a.city_town_village, b.city_town_village); });
    reg.towns.forEach(function (town) {
      town.listings.forEach(function (item) {
        listings.push(item);
        catCount[item.category_slug] = (catCount[item.category_slug] || 0) + 1;
        var ck = item.region_slug + "/" + item.town_slug + "/" + item.category_slug;
        catTown[ck] = (catTown[ck] || 0) + 1;
      });
    });
    reg.count = reg.towns.reduce(function (n, t) { return n + t.listings.length; }, 0);
  });
  var featured = listings.filter(function (item) { return item.featured; });
  featured.sort(function (a, b) { return (a.partner_order || 9) - (b.partner_order || 9); });
  var datasets = {};
  var licences = {};
  listings.forEach(function (item) {
    (item.overture_datasets || []).forEach(function (d) { datasets[d] = (datasets[d] || 0) + 1; });
    (item.licenses || []).forEach(function (d) { licences[d] = (licences[d] || 0) + 1; });
  });
  var v2count = 0;
  var v2dir = path.join(ROOT, "data/directory-src/v2");
  if (fs.existsSync(v2dir)) {
    fs.readdirSync(v2dir).forEach(function (name) {
      if (!name.endsWith(".json")) return;
      var doc = JSON.parse(fs.readFileSync(path.join(v2dir, name), "utf8"));
      (doc.towns || []).forEach(function (t) { v2count += (t.listings || []).length; });
    });
  }
  return {
    regions: regions,
    places: places,
    listings: listings,
    catCount: catCount,
    catTown: catTown,
    featured: featured,
    datasets: datasets,
    licences: licences,
    v2count: v2count,
    byRegion: by
  };
}

function rootFor(rel) {
  var depth = rel.split("/").length - 1;
  return "../".repeat(depth);
}
function crumbsHtml(root, crumbs) {
  var html = '<nav class="crumbs wrap" aria-label="Breadcrumb"><ol>';
  crumbs.forEach(function (c, i) {
    if (i === crumbs.length - 1) html += '<li><span aria-current="page">' + esc(c.label) + "</span></li>";
    else html += '<li><a href="' + esc(c.href) + '">' + esc(c.label) + "</a></li>";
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
function jsonScript(obj) {
  return '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, "\\u003c") + "</script>";
}
function header(root) {
  var links = [
    [root + "index.html", "Home", false, ""],
    [root + "news.html", "News", false, ""],
    [root + "index.html#iceland-today", "Iceland Today", false, ' class="nav-it"'],
    [root + "events.html", "Events", false, ""],
    [root + "practical.html", "Info", false, ""],
    [root + "roads.html", "Roads", false, ""],
    [root + "directory/", "Directory", true, ""],
    [root + "directory/category/tours/", "Tours", false, ' class="mf-nav-tours"'],
    [root + "index.html#book", "Book today", false, ""]
  ];
  var nav = links.map(function (l) {
    var cls = l[2] ? ' class="on" aria-current="page"' : l[3];
    return "<a href=\"" + l[0] + "\"" + cls + ">" + l[1] + "</a>";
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
    '<header class="site-hd">' +
    '<div class="hd-bar"><div class="inner">' +
    '<button type="button" class="hd-burger" aria-label="Menu" aria-expanded="false" aria-controls="mf-site-nav"><span></span><span></span><span></span></button>' +
    '<a class="wordmark" href="' + root + 'index.html" aria-label="Iceland365, News and travel conditions for Iceland"><img src="' + root + 'img/brand/iceland365-A-lockup-light-no-subline.svg" width="495" height="76" alt="Iceland365"><small>News and travel conditions for Iceland</small></a>' +
    '<a class="mf-hd-it" href="' + root + 'index.html#iceland-today"><span>Iceland</span> <span>Today</span></a>' +
    '<button type="button" class="mf-search" aria-label="Search" aria-expanded="false" aria-controls="hd-search-panel"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M16 16l5 5"/></svg></button>' +
    '<a class="mf-book" href="' + root + 'index.html#book"><span>Book</span> <span>tours</span></a>' +
    '<a class="hd-it" href="' + root + 'index.html#iceland-today" aria-label="Iceland Today, the Iceland365 newscast"><img src="' + root + 'img/brand/iceland-today-C-lockup-light-no-subline.svg" width="622" height="130" alt="Iceland Today"></a>' +
    '<div class="hd-right"><a class="ask" href="#" data-open-chat aria-label="Ask Sylvia, your AI travel expert"><picture><source type="image/webp" srcset="' + root + 'sylvia-96.webp 96w, ' + root + 'sylvia-192.webp 192w, ' + root + 'sylvia.webp 400w" sizes="40px"><img src="' + root + 'sylvia.jpg" alt="" width="40" height="40"></picture><span>Sylvia<small>Your AI travel expert · Iceland</small></span></a></div>' +
    "</div></div>" +
    '<nav class="hd-nav" id="mf-site-nav"><div class="inner">' + nav +
    '<div class="nav-tools"><span class="heart" aria-hidden="true">♥</span>' +
    '<button class="hd-search" type="button" aria-label="Search">⌕</button>' +
    '<a class="hd-wx" href="https://en.vedur.is/weather/observations/areas/reykjavik/" target="_blank" rel="noopener" title="Veðurstofa Íslands">Reykjavík · weather</a>' +
    "</div></div></nav></header>" +
    '<nav class="region-bar" aria-label="Regions"><div class="inner">' + regNav + "</div></nav>";
}
function footer(root, photo) {
  function a(href, label) {
    return '<li><a href="' + href + '"><span>' + label + "</span></a></li>";
  }
  return '<footer class="ft" aria-label="Site footer">' +
    '<div class="ft-social"><div class="wrap">' +
    '<a class="soc" href="https://www.youtube.com/@Iceland365" target="_blank" rel="noopener" aria-label="Iceland365 on YouTube, @Iceland365"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M23 12.2s0-3.2-.4-4.6c-.2-.9-.9-1.6-1.8-1.8C19.2 5.4 12 5.4 12 5.4s-7.2 0-8.8.4c-.9.2-1.6.9-1.8 1.8C1 9 1 12.2 1 12.2s0 3.2.4 4.6c.2.9.9 1.6 1.8 1.8 1.6.4 8.8.4 8.8.4s7.2 0 8.8-.4c.9-.2 1.6-.9 1.8-1.8.4-1.4.4-4.6.4-4.6zM9.8 15.5v-6.6l6.2 3.3-6.2 3.3z"/></svg><span class="lbl">@Iceland365</span></a>' +
    '<a class="soc" href="https://x.com/iceland365is" target="_blank" rel="noopener" aria-label="Iceland365 on X, @iceland365is"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.7 10.3 22.4 2h-1.8l-6.7 7.2L8.2 2H2l8.1 11.1L2 22h1.8l7.1-7.6L15.8 22H22l-7.3-11.7zm-2.5 2.7-.8-1.1L4.5 3.3h2.8l5.3 7.1.8 1.1 6.9 9.2h-2.8l-5.3-7.7z"/></svg><span class="lbl">@iceland365is</span></a>' +
    "</div></div>" +
    '<div class="wrap ft-map">' +
    '<div class="ft-links a"><nav class="grp" aria-labelledby="g-news"><h2 id="g-news"><a href="' + root + 'news.html"><span>News</span></a></h2><ul>' +
    a(root + "news.html", "All news") + a(root + "events.html", "Events") +
    '</ul></nav><nav class="grp" aria-labelledby="g-regions"><h2 id="g-regions">News by region</h2><ul>' +
    a(root + "region-reykjavik.html", "Reykjavík") + a(root + "region-reykjanes.html", "Reykjanes") +
    a(root + "region-south.html", "South") + a(root + "region-west.html", "West") +
    a(root + "region-westfjords.html", "Westfjords") + a(root + "region-north.html", "North") +
    a(root + "region-east.html", "East") +
    "</ul></nav></div>" +
    '<div class="ft-links b"><nav class="grp" aria-labelledby="g-cond"><h2 id="g-cond">Travel conditions</h2><ul>' +
    a(root + "roads.html", "Roads") +
    '<li><a href="https://en.vedur.is/" target="_blank" rel="noopener"><span>Weather from the Met Office</span></a></li>' +
    a(root + "practical.html", "Practical information") +
    a(root + "practical.html#112-backup", "Safety and 112") +
    '</ul></nav><nav class="grp" aria-labelledby="g-dir"><h2 id="g-dir"><a href="' + root + 'directory/"><span>Directory</span></a></h2><ul>' +
    a(root + "directory/", "Business directory") +
    a(root + "directory/category/tours/", "Tours") +
    a(root + "directory/category/accommodation/", "Accommodation") +
    a(root + "directory/category/restaurants-cafes/", "Restaurants and cafes") +
    a(root + "directory/claim/", "Claim or add a free listing") +
    a(root + "directory/claim/#remove", "Remove or correct this listing") +
    a(root + "creators/", "Creators") +
    "</ul></nav></div>" +
    '<div class="ft-links c"><nav class="grp" aria-labelledby="g-watch"><h2 id="g-watch">Watch Iceland Today</h2><ul>' +
    a(root + "index.html#iceland-today", "Latest episode") +
    '<li><a href="https://www.youtube.com/playlist?list=PLUtXnXEuUuSQ" target="_blank" rel="noopener"><span>All episodes on YouTube</span></a></li>' +
    '<li><a href="https://www.youtube.com/@Iceland365" target="_blank" rel="noopener"><span>Iceland365 on YouTube</span></a></li>' +
    '<li><a href="https://x.com/iceland365is" target="_blank" rel="noopener"><span>Iceland365 on X</span></a></li>' +
    '</ul></nav><nav class="grp" aria-labelledby="g-plan"><h2 id="g-plan">Plan your trip</h2><ul>' +
    a(root + "index.html#book", "Book a tour") + a(root + "201.html", "201 Hotel") +
    "</ul></nav></div>" +
    '<div class="ft-brand"><a class="brand-lock" href="' + root + 'index.html" aria-label="Iceland365 home"><img src="' + root + 'img/brand/iceland365-A-lockup-dark-no-subline.svg" width="260" height="40" alt="Iceland365"></a>' +
    '<p class="brand-line">Iceland365 and Sylvia, your AI travel expert.</p>' +
    '<a class="ft-ask" href="#" data-open-chat><span class="av" aria-hidden="true">S</span><span class="t"><b>Ask Sylvia</b><small>Your AI travel expert</small></span><span class="pill">Chat</span></a>' +
    '<nav class="grp" aria-labelledby="g-about" style="margin-top:24px"><h2 id="g-about">About</h2><ul>' +
    a(root + "about.html", "About Iceland365") + a(root + "about.html", "Contact") +
    a(root + "creators/work-with-creators/", "Work with creators") +
    "</ul></nav></div></div>" +
    '<div class="wrap ft-legal">' +
    "<p>Directory seed data: Byggt á gögnum frá Ferðamálastofu. Map data © OpenStreetMap contributors. Places data: Overture Maps Foundation, overturemaps.org.</p>" +
    '<p class="photo-credits">' + photo + "</p>" +
    "<ul>" +
    '<li><a href="' + root + 'privacy.html">Privacy</a></li>' +
    '<li><a href="' + root + 'directory/sources/">Sources and credits</a></li>' +
    '<li><a href="' + root + 'directory/">Directory home</a></li>' +
    '<li><a href="' + root + 'directory/claim/#remove">Remove or correct this listing</a></li>' +
    '<li><a href="https://www.openstreetmap.org/copyright">OpenStreetMap licence</a></li>' +
    '<li><button type="button" data-sli-consent-link="1">Analytics choices</button></li>' +
    "</ul>" +
    "<p>Weather from the Icelandic Met Office. Road conditions from umferdin.is.</p>" +
    "<p>© 2026 Iceland365</p>" +
    '<div class="pay"><span>Secure checkout</span><img src="' + root + 'img/brand/payment-cards-cream.png" width="428" height="32" alt="Visa, Mastercard, American Express, Diners Club, Discover, JCB, UnionPay"></div>' +
    "</div>" +
    '<div class="ft-band"><div class="wrap">' +
    '<a class="band-logo" href="' + root + 'index.html#iceland-today" aria-label="Iceland Today"><img src="' + root + 'img/brand/iceland-today-C-lockup-light-no-subline.svg" width="230" height="48" alt="Iceland Today"></a>' +
    '<div class="band-note"><b>Iceland Today</b>News for visitors to Iceland, with AI-generated presenters.<ul class="band-links"><li><a href="' + root + 'index.html#iceland-today">Watch the latest episode</a></li></ul></div>' +
    "</div></div></footer>";
}
function titleHasPart(title, part) {
  if (!part) return true;
  return (" | " + title + " | ").indexOf(" | " + part + " | ") !== -1;
}
function withTitleQualifier(title, qualifier) {
  if (!qualifier || titleHasPart(title, qualifier)) return title;
  var cut = title.lastIndexOf(" | ");
  if (cut === -1) return title + " | " + qualifier;
  return title.slice(0, cut) + " | " + qualifier + title.slice(cut);
}
function titleQualifiers(rel, opts) {
  var labels = (opts.crumbs || []).map(function (c) { return c.label; }).filter(Boolean);
  var out = [];
  var i;
  /* Town first, then region: crumbs are Directory / region / town / leaf. */
  for (i = labels.length - 2; i >= 1; i--) out.push(labels[i]);
  var leaf = rel.replace(/\/index\.html$/, "").split("/").pop();
  if (leaf && leaf !== "directory") out.push(leaf);
  out.push(rel.replace(/\/index\.html$/, ""));
  return out;
}
function isListingRel(rel) {
  var parts = rel.split("/");
  return parts.length === 5 && parts[0] === "directory" && parts[4] === "index.html" && !RESERVED[parts[3]];
}
function reservedSiteTitles() {
  var reserved = {};
  fs.readdirSync(ROOT).forEach(function (name) {
    if (!name.endsWith(".html")) return;
    var html = fs.readFileSync(path.join(ROOT, name), "utf8");
    var m = /<title>([\s\S]*?)<\/title>/i.exec(html);
    if (m) reserved[m[1]] = 1;
  });
  return reserved;
}
function applyNextQualifier(entry) {
  var quals = titleQualifiers(entry.rel, entry.opts);
  var q;
  for (q = 0; q < quals.length; q++) {
    var next = withTitleQualifier(entry.opts.title, quals[q]);
    if (next !== entry.opts.title) {
      entry.opts.title = next;
      return true;
    }
  }
  return false;
}
function uniquifyPendingTitles() {
  var reserved = reservedSiteTitles();
  var guard = 0;
  while (guard < 8) {
    guard += 1;
    var counts = {};
    pendingPages.forEach(function (entry) {
      counts[entry.opts.title] = (counts[entry.opts.title] || 0) + 1;
    });
    var groups = {};
    pendingPages.forEach(function (entry) {
      var title = entry.opts.title;
      if (counts[title] < 2 && !reserved[title]) return;
      (groups[title] = groups[title] || []).push(entry);
    });
    var changed = 0;
    Object.keys(groups).forEach(function (title) {
      var group = groups[title];
      var listings = group.filter(function (entry) { return isListingRel(entry.rel); });
      var targets = group;
      /* Keep hub titles when a listing is the colliding page. */
      if (listings.length && listings.length < group.length) targets = listings;
      else if (group.length === 1 && reserved[title] && listings.length) targets = listings;
      targets.forEach(function (entry) {
        if (applyNextQualifier(entry)) changed += 1;
      });
    });
    if (!changed) break;
  }
}
function renderPage(rel, opts) {
  var root = rootFor(rel);
  var canon = ORIGIN + rel.replace(/index\.html$/, "");
  var ld = [crumbLd(opts.crumbs.map(function (c) {
    return { label: c.label, abs: c.abs || canon };
  }))];
  if (opts.extraLd) ld.push(opts.extraLd);
  var html = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n" +
    '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
    '<style data-sli-dir-critical>html.st-alert-pending body,body.has-st-alerts{padding-top:calc(143px + var(--st-alert-h,44px))}.slot-alert{position:fixed;top:0;left:0;right:0;min-height:44px}.dir-cat-pills{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:8px;margin:12px 0}.popular{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,108px),1fr));gap:8px;margin-top:14px}.popular span{grid-column:1/-1}.dir-cat-pills .chip,.popular a{box-sizing:border-box;width:100%;display:inline-flex;align-items:center;justify-content:center;height:44px;min-height:44px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}</style>\n' +
    '<script>(function(){try{var rec=JSON.parse(localStorage.getItem("st-alerts-dismissed")||"null");if(rec&&typeof rec.until==="number"&&Date.now()<rec.until)return;}catch(e){}document.documentElement.style.setProperty("--st-alert-h","44px");document.documentElement.classList.add("st-alert-pending");})();</script>\n' +
    adsense.META + "\n" +
    adsense.SCRIPT + "\n" +
    "<title>" + esc(opts.title) + "</title>\n" +
    '<meta name="description" content="' + esc(opts.description) + '">\n' +
    '<link rel="canonical" href="' + esc(canon) + '">\n' +
    '<link rel="manifest" href="' + root + 'manifest.webmanifest">\n' +
    '<meta name="theme-color" content="#061820">\n' +
    '<meta name="apple-mobile-web-app-capable" content="yes">\n' +
    '<meta name="apple-mobile-web-app-title" content="Iceland365">\n' +
    '<link rel="apple-touch-icon" href="' + root + 'img/pwa/apple-touch-icon.png">\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/pwa.js") + '" defer></script>\n' +
    '<meta property="og:title" content="' + esc(opts.title) + '">\n' +
    '<meta property="og:description" content="' + esc(opts.description) + '">\n' +
    '<meta property="og:type" content="website">\n<meta property="og:url" content="' + esc(canon) + '">\n' +
    '<meta property="og:image" content="' + ORIGIN + 'img/banner-east.jpg">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:image" content="' + ORIGIN + 'img/banner-east.jpg">\n' +
    '<link rel="icon" href="' + root + 'favicon.svg" type="image/svg+xml">\n' +
    '<link rel="stylesheet" href="' + assets.hashedUrlForRoot(root, "css/site.css") + '">\n' +
    '<link rel="stylesheet" href="' + assets.hashedUrlForRoot(root, "css/directory.css") + '">\n' +
    '<link rel="stylesheet" href="' + assets.hashedUrlForRoot(root, "css/sylvia-bar.css") + '">\n' +
    '<link rel="stylesheet" href="' + assets.hashedUrlForRoot(root, "css/dwell.css") + '">\n' +
    '<link rel="stylesheet" href="' + assets.hashedUrlForRoot(root, "css/mobile-fixes.css") + '">\n' +
    '<script>(function(){function s(){document.documentElement.classList.toggle("mf-mobile",window.matchMedia("(max-width: 990px)").matches);}s();window.addEventListener("resize",s);})();</script>\n' +
    ld.map(jsonScript).join("\n") + "\n</head>\n<body class=\"dir-page mf\">\n" +
    header(root) + "\n" + crumbsHtml(root, opts.crumbs) + "\n" +
    '<main id="main" tabindex="-1">\n' + opts.body + "\n</main>\n" +
    footer(root, opts.photo) + "\n" +
    '<script src="' + assets.hashedUrlForRoot(root, "js/directory.js") + '" defer></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/site.js") + '" defer></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/weather.js") + '" defer></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/chat.js") + '" defer></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/dwell.js") + '" defer></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/ga.js") + '" defer></script>\n' +
    '<script src="' + assets.hashedUrlForRoot(root, "js/mobile-fixes.js") + '"></script>\n' +
    "</body>\n</html>\n";
  emit(rel, html);
}
function page(rel, opts) {
  pendingPages.push({ rel: rel, opts: opts });
  pageCount += 1;
}
function flushPages() {
  uniquifyPendingTitles();
  pendingPages.forEach(function (entry) { renderPage(entry.rel, entry.opts); });
  pendingPages = [];
}

function inlineMap(root, highlight) {
  var parts = ['<svg class="imap" viewBox="0 0 400 284" role="group" aria-label="Map of Iceland and the seven Visit Iceland regions"><rect class="sea" width="400" height="284"/>'];
  MAP.regions.forEach(function (reg) {
    var hi = (highlight ? highlight === reg.slug : reg.slug === "capital-area") ? " hi" : "";
    parts.push('<a href="' + root + "directory/" + reg.slug + '/" aria-label="' + esc(reg.label) + ' region"><path class="land' + hi + '" d="' + reg.d + '"/>');
    if (reg.hit && reg.hit.x !== "" && reg.hit.x != null) {
      parts.push('<rect class="hit" x="' + reg.hit.x + '" y="' + reg.hit.y + '" width="' + reg.hit.width + '" height="' + reg.hit.height + '"/>');
    }
    parts.push("</a>");
  });
  MAP.leads.forEach(function (d) { parts.push('<path class="lead" d="' + d + '"/>'); });
  MAP.regions.forEach(function (reg) {
    var t = reg.text;
    parts.push('<text x="' + t.x + '" y="' + t.y + '" text-anchor="' + t.anchor + '" aria-hidden="true">' + esc(reg.label) + "</text>");
  });
  parts.push("</svg>");
  return parts.join("");
}
function themedSvg(highlight, theme) {
  var c = theme === "dark"
    ? { sea: "#13231C", land: "#2C4A3C", hi: "#F28C28", stroke: "#8FAA9C", label: "#F6F1E7" }
    : { sea: "#F6F8F6", land: "#C9D9D0", hi: "#1F4D3A", stroke: "#163528", label: "#163528" };
  var out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 284">', '<rect fill="' + c.sea + '" width="400" height="284"/>'];
  MAP.regions.forEach(function (reg) {
    out.push('<path fill="' + (reg.slug === highlight ? c.hi : c.land) + '" stroke="' + c.stroke + '" stroke-width="1" stroke-linejoin="round" d="' + reg.d + '"/>');
  });
  MAP.leads.forEach(function (d) { out.push('<path fill="none" stroke="' + c.stroke + '" d="' + d + '"/>'); });
  MAP.regions.forEach(function (reg) {
    var t = reg.text;
    out.push('<text x="' + t.x + '" y="' + t.y + '" text-anchor="' + t.anchor + '" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="700" fill="' + c.label + '">' + esc(reg.label) + "</text>");
  });
  out.push("</svg>\n");
  return out.join("");
}
function mapFrame(root, item) {
  var pin = project(item.lat, item.lon);
  var light = root + "img/directory/map/" + item.region_slug + "-light.svg";
  var dark = root + "img/directory/map/" + item.region_slug + "-dark.svg";
  var osm = "https://www.openstreetmap.org/?mlat=" + item.lat.toFixed(5) + "&mlon=" + item.lon.toFixed(5) + "#map=11/" + item.lat.toFixed(5) + "/" + item.lon.toFixed(5);
  return '<div class="map-frame"><img class="mapimg" src="' + light + '" data-light="' + light + '" data-dark="' + dark + '" alt="" width="400" height="284">' +
    '<span class="map-pin" style="left:' + pin.x + "%;top:" + pin.y + '%"></span></div>' +
    '<p class="credit">' + esc(whereOf(item)) + ", " + esc(item.region_name) + ". Map data © OpenStreetMap contributors.</p>" +
    '<a class="tlink" href="' + osm + '" rel="noopener">Open in maps' + icon(ARROW) + "</a>";
}

function rowHtml(root, item) {
  var badge = item.featured
    ? '<span class="badge badge-feat">' + icon(STAR) + "Featured partner</span>"
    : '<span class="badge badge-free">Free listing</span>';
  var side = item.licence_line ? '<span class="meta">' + esc(item.licence_line) + "</span>" : '<span class="meta">Licence not on file</span>';
  var href = root + listingRel(item);
  var web = item.official_website ? '<a class="tlink" href="' + esc(item.official_website) + '" rel="noopener">Visit website</a>' : "";
  var claim = item.featured ? "" : '<a class="tlink" href="' + esc(claimHref(root, item)) + '">Claim this listing</a>';
  var note = item.featured
    ? '<p class="note">Partner preview. The owner confirms the longer text on claim.</p>'
    : '<p class="flag">Hours and contact details show once the owner claims this listing.</p>';
  var key = item.region_slug + "/" + item.town_slug + "/" + item.url_slug;
  return '<li class="row t" data-name="' + esc(item.display_name) + '" data-region="' + esc(item.region_slug) + '" data-slug="' + esc(key) + '"><div><p class="meta"><span><b>' + esc(item.category_name) + "</b></span><span>" + esc(lineOf(item)) + '</span></p><h3><a href="' + href + '">' + esc(item.display_name) + "</a></h3></div><div class=\"side\">" + badge + side + "</div><div class=\"links\">" + note + '<div class="links" style="padding:0"><a class="tlink" href="' + href + '">View listing</a>' + web + claim + "</div></div></li>";
}
function featCard(root, item, lead) {
  var media = item.media || {};
  var visual;
  if (media.cover) {
    var src = (lead && media.cover.card) ? media.cover.card : (media.cover.card || media.cover.url);
    if (!lead) src = media.cover.card || media.cover.url;
    visual = '<figure class="media r169"><img src="' + root + esc(src) + '" alt="' + esc(media.cover.alt) + '" width="1280" height="720"' + (lead ? "" : ' loading="lazy"') + "></figure>";
  } else {
    visual = '<div class="logo-band type" role="img" aria-label="' + esc(item.display_name) + ' name banner"><span>' + esc(item.display_name) + "<small>" + esc(item.category_name + " · " + whereOf(item)) + "</small></span></div>";
  }
  var mini = media.logo && media.logo.mini
    ? '<span class="mini-logo"><img src="' + root + esc(media.logo.url) + '" alt="' + esc(media.logo.alt) + '" width="499" height="500" loading="lazy"></span>'
    : "";
  var href = root + listingRel(item);
  var cap = media.cover && media.cover.caption ? '<p class="cap">' + esc(media.cover.caption) + "</p>" : '<p class="cap">No photo or logo supplied yet, so a typographic banner shows.</p>';
  var web = item.official_website ? '<a class="tlink" href="' + esc(item.official_website) + '" rel="noopener">Visit website</a>' : "";
  return '<article class="feat ph' + (lead ? " lead" : "") + '">' + visual + '<div class="body"><div class="badge-row"><span class="badge badge-feat">' + icon(STAR) + "Featured partner</span>" + mini + "</div>" +
    '<p class="kicker">' + esc(item.category_name + " · " + lineOf(item)) + "</p><h3><a href=\"" + href + "\">" + esc(item.display_name) + "</a></h3>" +
    '<p class="blurb">' + esc(item.description || "Partner preview.") + "</p>" +
    '<div class="meta"><span>' + esc(item.licence_line || "Licence not on file") + "</span></div>" + cap +
    '<div class="links"><a class="tlink" href="' + href + '">View profile' + icon(ARROW) + "</a>" + web + "</div></div></article>";
}

function searchForm(root, model) {
  var regions = '<option value="">All regions</option>' + model.regions.map(function (reg) {
    return '<option value="' + reg.region_slug + '">' + esc(reg.region_name) + "</option>";
  }).join("");
  var towns = '<option value="">All cities, towns and villages</option>' + model.regions.map(function (reg) {
    var opts = reg.towns.filter(function (t) { return t.listings.length; }).map(function (t) {
      var attrs = "";
      CATEGORIES.forEach(function (c) {
        var n = model.catTown[reg.region_slug + "/" + t.town_slug + "/" + c[0]] || 0;
        if (n >= 5) attrs += " data-cat-" + c[0] + "=\"" + root + "directory/" + reg.region_slug + "/" + t.town_slug + "/" + c[0] + '/"';
      });
      return '<option value="' + t.town_slug + '" data-region="' + reg.region_slug + '"' + attrs + ">" + esc(t.city_town_village) + "</option>";
    }).join("");
    return '<optgroup label="' + esc(reg.region_name) + '" data-region="' + reg.region_slug + '">' + opts + "</optgroup>";
  }).join("");
  var cats = '<option value="">All categories</option>' + CATEGORIES.map(function (c) {
    return '<option value="' + c[0] + '">' + esc(c[1]) + "</option>";
  }).join("");
  return '<form class="search s4" role="search" action="' + root + 'directory/" data-base="' + root + '">' +
    '<div class="field q"><label for="q">What are you looking for?</label><div class="qbox">' + icon(SEARCH_I) +
    '<input class="input" id="q" name="q" type="search" placeholder="Business name or activity"></div></div>' +
    '<div class="search-row"><div class="field"><label for="r">Region</label><select class="input" id="r" name="region">' + regions + "</select></div>" +
    '<div class="field"><label for="t">City, town or village</label><select class="input" id="t" name="town">' + towns + "</select></div>" +
    '<div class="field"><label for="c">Category</label><select class="input" id="c" name="cat">' + cats + "</select></div></div>" +
    '<button class="btn btn-primary" type="submit">' + icon(SEARCH_I) + "Search</button></form>";
}

function buildHome(model) {
  var root = rootFor("directory/index.html");
  var tiles = CATEGORIES.map(function (c) {
    return '<a class="tile" href="' + root + "directory/category/" + c[0] + '/"><img src="' + root + "img/directory/" + c[2] + '" alt="' + esc(c[3]) + '" width="800" height="450" loading="lazy"><span class="scrim-cap on-photo"><span class="nm">' + esc(c[1]) + '</span><span class="ct">' + num(model.catCount[c[0]] || 0) + " listings</span></span></a>";
  }).join("");
  var feats = model.featured.slice(0, 3);
  var featHtml = feats.length ? '<div class="feat-lead">' + featCard(root, feats[0], true) + '<div class="feat-stack">' + feats.slice(1).map(function (item) { return featCard(root, item, false); }).join("") + "</div></div>" : "";
  var quick = ["reykjavik", "kopavogur", "akureyri", "vik", "selfoss", "isafjordur", "egilsstadir", "keflavik"].map(function (slug) {
    var place = model.places.filter(function (p) { return p.town_slug === slug; })[0];
    if (!place) return "";
    return '<a class="chip" href="' + root + "directory/" + place.region_slug + "/" + place.town_slug + '/">' + esc(place.city_town_village) + "</a>";
  }).join("");
  var regs = model.regions.map(function (reg) {
    var top = reg.towns.slice().filter(function (t) { return t.listings.length; }).sort(function (a, b) { return b.listings.length - a.listings.length; }).slice(0, 4);
    var towns = top.map(function (t) {
      return '<a href="' + root + "directory/" + reg.region_slug + "/" + t.town_slug + '/">' + esc(t.city_town_village) + "</a>";
    }).join("");
    var sw = reg.region_slug === "capital-area" ? "var(--map-hi)" : "var(--map-land)";
    return '<li class="rg"><a class="rg-a" href="' + root + "directory/" + reg.region_slug + '/"><span class="sw" style="background:' + sw + '" aria-hidden="true"></span><span class="nm">' + esc(reg.region_name) + '</span><span class="ct">' + num(reg.count) + " listings</span>" + icon(ARROW).replace("<svg ", '<svg class="arr" ') + "</a><div class=\"towns\" aria-label=\"Cities, towns and villages in " + esc(reg.region_name) + "\">" + towns + "</div></li>";
  }).join("");
  var sample = [];
  model.regions.forEach(function (reg) {
    var pick = null;
    reg.towns.forEach(function (town) {
      town.listings.forEach(function (item) {
        if (item.featured || !item.licence_line) return;
        if (!pick || cmpName(item.display_name, pick.display_name) < 0) pick = item;
      });
    });
    if (pick) sample.push(pick);
  });
  var pills = '<div class="dir-cat-pills" aria-label="Categories with listing counts">' +
    '<a class="chip" href="' + root + 'directory/">All Iceland365 · ' + num(model.listings.length) + "</a>" +
    CATEGORIES.slice(0, 4).map(function (c) {
      return '<a class="chip" href="' + root + "directory/category/" + c[0] + '/">' + esc(c[1]) + " · " + num(model.catCount[c[0]] || 0) + "</a>";
    }).join("") + "</div>";
  var body = '<section class="hero wrap"><div class="hero-grid"><div><p class="kicker">Iceland365 Directory</p><h1>Find Icelandic businesses, <em>region by region</em></h1>' +
    '<p class="dek">Find tours, places to stay, food and local services across Iceland.</p></div>' +
    '<div class="dir-claim-slim"><a href="' + root + 'directory/claim/">Claim Free Listing</a></div></div>' +
    searchForm(root, model) + pills +
    '<div class="popular" aria-label="Popular cities, towns and villages"><span>Jump to a town:</span>' + quick + "</div>" +
    '<a class="claim-strip" href="' + root + 'directory/claim/"><span><b>Own a business in Iceland?</b> Claim or add your free listing</span>' + icon(ARROW) + "</a></section>" +
    '<section class="dir-news-strip wrap" aria-labelledby="dir-news-h"><h2 id="dir-news-h">Latest Regional News Before You Go</h2><div class="dir-news-grid"></div></section>' +
    '<section class="sec wrap" aria-labelledby="cat-h"><div class="sec-hd"><h2 id="cat-h">Browse by category</h2><a class="more" href="' + root + 'directory/category/tours/">Browse tours</a></div><div class="tile-grid">' + tiles + "</div>" +
    '<p class="sec-note">Category photos: George Leith, Iceland365 photo library. Each description names the place. These are file photos, not photos of a listed business. <a href="' + root + 'directory/claim/#remove">Report a photo</a>.</p></section>' +
    '<section class="sec wrap" aria-labelledby="feat-h"><div class="sec-hd"><h2 id="feat-h">Featured partners</h2></div>' + featHtml +
    '<p class="feat-label">Featured partners here are existing Iceland365 partners. Free listings follow in A to Z order. Safety and road stories are never paid placements.</p></section>' +
    '<section class="sec wrap" aria-labelledby="reg-h"><div class="sec-hd"><h2 id="reg-h">Browse by region, then town</h2></div><div class="reg-grid"><div class="mapcard">' + inlineMap(root, "capital-area") +
    '<p class="credit">Tap a region, then pick a city, town or village. Map data © OpenStreetMap contributors.</p></div><ul class="reg-list r2l">' + regs + "</ul></div></section>" +
    '<section class="sec wrap" aria-labelledby="free-h"><div class="sec-hd"><h2 id="free-h">Free listings</h2><a class="more" href="' + root + 'directory/category/accommodation/">See a category</a></div><ul class="rows rows-2col">' + sample.map(function (item) { return rowHtml(root, item); }).join("") + "</ul></section>" +
    '<div class="wrap claim-band"><div class="claim"><div><p class="kicker">Own one of these businesses?</p><h2>Your free listing may already be here</h2><p>Search for the business name, then claim it and add your own photos.</p></div><div class="actions"><a class="btn btn-orange" href="' + root + 'directory/claim/">Claim a listing</a><a class="btn btn-ghost-inv" href="' + root + 'directory/claim/?mode=add">Add my business</a></div></div></div>';
  var crumbs = [
    { href: root + "index.html", label: "Home", abs: ORIGIN },
    { href: root + "directory/", label: "Directory", abs: ORIGIN + "directory/" }
  ];
  page("directory/index.html", {
    title: "Business directory | Iceland365",
    description: "Find Icelandic businesses by Visit Iceland region, then by city, town or village. Free basic listings in 10 visitor categories.",
    crumbs: crumbs,
    body: body,
    photo: "Category and file photos: George Leith, Iceland365 photo library. Norðurflug photos and logo, and the 201 Hotel logo and lobby photo: partner supplied files, shown as a partner preview. No photo on this page is scraped or generated.",
    image: ORIGIN + "img/directory/tile-tours.jpg"
  });
}

function buildRegions(model) {
  model.regions.forEach(function (reg) {
    var rel = "directory/" + reg.region_slug + "/index.html";
    var root = rootFor(rel);
    var towns = reg.towns.map(function (t) {
      return '<a class="cat" href="' + root + "directory/" + reg.region_slug + "/" + t.town_slug + '/"><span class="nm">' + esc(t.city_town_village) + '</span><span class="ct">' + num(t.listings.length) + '</span><span class="chev" aria-hidden="true">›</span></a>';
    }).join("");
    var cats = CATEGORIES.map(function (c) {
      var n = 0;
      reg.towns.forEach(function (t) { n += model.catTown[reg.region_slug + "/" + t.town_slug + "/" + c[0]] || 0; });
      if (!n) return "";
      return '<a class="cat" href="' + root + "directory/category/" + c[0] + "/?region=" + reg.region_slug + '"><span class="nm">' + esc(c[1]) + '</span><span class="ct">' + num(n) + "</span></a>";
    }).join("");
    var feats = [];
    var free = [];
    reg.towns.forEach(function (t) {
      t.listings.forEach(function (item) {
        if (item.featured) feats.push(item);
        else if (free.length < 8) free.push(item);
      });
    });
    var body = '<section class="dir-news-strip wrap" aria-labelledby="dir-news-h"><h2 id="dir-news-h">Latest Regional News Before You Go</h2><div class="dir-news-grid"></div></section>' +
      '<section class="page-hd wrap"><p class="kicker">Visit Iceland region</p><h1>' + esc(reg.region_name) + "</h1>" +
      '<p class="dek">' + esc(reg.region_name_is) + ". " + num(reg.count) + " visitor listings in " + reg.towns.filter(function (t) { return t.listings.length; }).length + " cities, towns and villages.</p></section>" +
      '<section class="sec wrap"><div class="reg-grid"><div class="mapcard">' + inlineMap(root, reg.region_slug) + '<p class="credit">Map data © OpenStreetMap contributors.</p></div>' +
      '<div><h2>Cities, towns and villages</h2><div class="cat-grid">' + towns + "</div></div></div></section>" +
      '<section class="sec wrap"><div class="sec-hd"><h2>Categories in ' + esc(reg.region_name) + '</h2></div><div class="cat-grid">' + cats + "</div></section>" +
      (feats.length ? '<section class="sec wrap"><div class="sec-hd"><h2>Featured partners</h2></div><div class="feat-grid">' + feats.map(function (item) { return featCard(root, item, false); }).join("") + "</div></section>" : "") +
      '<section class="sec wrap"><div class="sec-hd"><h2>Free listings</h2></div><ul class="rows" data-list>' + free.map(function (item) { return rowHtml(root, item); }).join("") + "</ul>" +
      "<p class=\"sec-note\">Open a city, town or village to see every listing there.</p></section>";
    page(rel, {
      title: reg.region_name + " businesses | Iceland365",
      description: "Businesses in " + reg.region_name + " (" + reg.region_name_is + "), listed by city, town and village.",
      crumbs: [
        { href: root + "directory/", label: "Directory", abs: ORIGIN + "directory/" },
        { href: root + "directory/" + reg.region_slug + "/", label: reg.region_name, abs: ORIGIN + "directory/" + reg.region_slug + "/" }
      ],
      body: body,
      photo: "The map uses OpenStreetMap outlines. This page shows no business photos unless a featured partner card is included."
    });
  });
}

function buildTowns(model) {
  model.regions.forEach(function (reg) {
    reg.towns.forEach(function (town) {
      var rel = "directory/" + reg.region_slug + "/" + town.town_slug + "/index.html";
      var root = rootFor(rel);
      var counts = CATEGORIES.map(function (c) {
        return { slug: c[0], name: c[1], n: model.catTown[reg.region_slug + "/" + town.town_slug + "/" + c[0]] || 0 };
      }).filter(function (c) { return c.n; });
      var catLinks = counts.map(function (c) {
        var href = c.n >= 5
          ? root + "directory/" + reg.region_slug + "/" + town.town_slug + "/" + c.slug + "/"
          : "#cat-" + c.slug;
        return '<a class="chip" href="' + href + '">' + esc(c.name) + " · " + c.n + "</a>";
      }).join("");
      var blocks;
      if (!town.listings.length) {
        blocks = "<p class=\"dek\">No visitor listings in this place yet. Local categories are held for a later version and are not shown here.</p>";
      } else if (town.listings.length <= RICH_MAX) {
        blocks = counts.map(function (c) {
          var items = town.listings.filter(function (item) { return item.category_slug === c.slug; });
          var more = c.n >= 5 ? '<a class="more" href="' + root + "directory/" + reg.region_slug + "/" + town.town_slug + "/" + c.slug + '/">Category page</a>' : "";
          return '<section class="town-block" id="cat-' + c.slug + '"><div class="sec-hd"><h2>' + esc(c.name) + "</h2>" + more + '</div><ul class="rows" data-list>' + items.map(function (item) { return rowHtml(root, item); }).join("") + "</ul></section>";
        }).join("");
      } else {
        blocks = counts.map(function (c) {
          var items = town.listings.filter(function (item) { return item.category_slug === c.slug; });
          var head = items.slice(0, 6).map(function (item) { return rowHtml(root, item); }).join("");
          var rest = items.map(function (item) {
            return '<li data-name="' + esc(item.display_name) + '"><a href="' + root + listingRel(item) + '">' + esc(item.display_name) + "</a></li>";
          }).join("");
          var more = c.n >= 5 ? '<a class="more" href="' + root + "directory/" + reg.region_slug + "/" + town.town_slug + "/" + c.slug + '/">Category page</a>' : "";
          return '<section class="town-block" id="cat-' + c.slug + '"><div class="sec-hd"><h2>' + esc(c.name) + " · " + num(c.n) + "</h2>" + more + '</div><ul class="rows">' + head + '</ul><details class="town-cat"><summary>All names</summary><ul class="az">' + rest + "</ul></details></section>";
        }).join("");
      }
      var pinItem = town.listings[0] || { lat: 64.9, lon: -18.6, region_slug: reg.region_slug, region_name: reg.region_name, city_town_village: town.city_town_village, settlement_relation: "in" };
      var body = '<section class="page-hd wrap"><p class="kicker">' + esc(reg.region_name) + " · " + esc(reg.region_name_is) + "</p><h1>" + esc(town.city_town_village) + "</h1>" +
        '<p class="dek">' + num(town.listings.length) + " visitor listings. Local categories are not shown in this version.</p><div class=\"cat-links\">" + catLinks + "</div></section>" +
        '<section class="sec wrap"><div class="mapcard">' + mapFrame(root, pinItem) + "</div></section>" +
        '<section class="sec wrap">' + blocks + "</section>";
      page(rel, {
        title: town.city_town_village + " businesses | " + reg.region_name + " | Iceland365",
        description: "Visitor businesses in " + town.city_town_village + ", " + reg.region_name + ".",
        crumbs: [
          { href: root + "directory/", label: "Directory", abs: ORIGIN + "directory/" },
          { href: root + "directory/" + reg.region_slug + "/", label: reg.region_name, abs: ORIGIN + "directory/" + reg.region_slug + "/" },
          { href: root + "directory/" + reg.region_slug + "/" + town.town_slug + "/", label: town.city_town_village, abs: ORIGIN + "directory/" + reg.region_slug + "/" + town.town_slug + "/" }
        ],
        body: body,
        photo: "Locator map only, unless a featured partner in this place has a photo. Map data © OpenStreetMap contributors."
      });
    });
  });
}

function facetLink(href, label, count, on) {
  return '<a class="chip' + (on ? " on" : "") + '" href="' + href + '">' + esc(label) + (on ? icon('<path d="M6 6l12 12M18 6 6 18"/>') : "") + "</a>";
}

function buildCategoryTowns(model) {
  model.regions.forEach(function (reg) {
    reg.towns.forEach(function (town) {
      CATEGORIES.forEach(function (cat) {
        var n = model.catTown[reg.region_slug + "/" + town.town_slug + "/" + cat[0]] || 0;
        if (n < 5) return;
        var rel = "directory/" + reg.region_slug + "/" + town.town_slug + "/" + cat[0] + "/index.html";
        var root = rootFor(rel);
        var items = town.listings.filter(function (item) { return item.category_slug === cat[0]; });
        var feats = items.filter(function (item) { return item.featured; });
        var free = items.filter(function (item) { return !item.featured; });
        var shown = free.slice(0, ROW_CAP);
        var rows = shown.map(function (item) { return rowHtml(root, item); }).join("");
        var more = free.length > shown.length
          ? '<p class="sec-note">Showing ' + shown.length + " of " + free.length + ' free listings. <a href="' + root + "directory/" + reg.region_slug + "/" + town.town_slug + '/#cat-' + cat[0] + '">All names on the ' + esc(town.city_town_village) + " page</a>.</p>"
          : "";
        var regionFacets = model.regions.map(function (r) {
          var count = 0;
          r.towns.forEach(function (t) { count += model.catTown[r.region_slug + "/" + t.town_slug + "/" + cat[0]] || 0; });
          return '<a href="' + root + "directory/category/" + cat[0] + "/?region=" + r.region_slug + '">' + esc(r.region_name) + " <span class=\"ct\">" + count + "</span></a>";
        }).join("");
        var body = '<section class="wrap"><figure class="banner"><img src="' + root + 'img/directory/banner-tours-reykjavik.jpg" alt="File photo: fishing boat moored at a harbour boardwalk in Reykjavík" width="1600" height="838"><figcaption class="scrim-cap on-photo"><span class="kick">Directory · ' + esc(reg.region_name) + " · " + esc(town.city_town_village) + "</span><h1>" + esc(cat[1]) + " in " + esc(town.city_town_village) + "</h1></figcaption></figure>" +
          '<p class="banner-cap">File photo: Reykjavík harbour, April 2019. Photo: George Leith, Iceland365 photo library. <a class="report" href="' + root + 'directory/claim/#remove">Report this image</a>.</p>' +
          '<p class="dek cat-dek">' + num(n) + " " + esc(cat[1].toLowerCase()) + " listings in " + esc(town.city_town_village) + ", " + esc(reg.region_name) + ". Featured partners first, then free listings A to Z.</p>" +
          '<div class="toolbar"><div class="chips" aria-label="Active filters">' +
          facetLink(root + "directory/category/" + cat[0] + "/", reg.region_name, 0, true) +
          facetLink(root + "directory/" + reg.region_slug + "/" + town.town_slug + "/", town.city_town_village, 0, true) +
          facetLink(root + "directory/" + reg.region_slug + "/" + town.town_slug + "/", cat[1], 0, true) +
          '<a class="chip chip-clear" href="' + root + "directory/category/" + cat[0] + '/">Clear all</a></div></div>' +
          '<p class="res-count"><b>' + num(n) + " businesses</b> in this category and place.</p></section>" +
          '<div class="wrap results"><aside class="facets" aria-label="Filters"><div class="facet"><h2>Region</h2>' + regionFacets + "</div></aside><div>" +
          (feats.length ? '<h2 class="group-hd">Featured partners</h2><div class="feat-grid">' + feats.map(function (item) { return featCard(root, item, false); }).join("") + "</div>" : "") +
          '<h2 class="group-hd">Free listings, A to Z</h2><ul class="rows" data-list>' + rows + "</ul>" + more +
          "</div></div>";
        var canonPath = "directory/" + reg.region_slug + "/" + town.town_slug + "/" + cat[0] + "/";
        page(rel, {
          title: cat[1] + " in " + town.city_town_village + " | Iceland365",
          description: cat[1] + " in " + town.city_town_village + ", " + reg.region_name + ". Free Iceland365 listings.",
          crumbs: [
            { href: root + "directory/", label: "Directory", abs: ORIGIN + "directory/" },
            { href: root + "directory/" + reg.region_slug + "/", label: reg.region_name, abs: ORIGIN + "directory/" + reg.region_slug + "/" },
            { href: root + "directory/" + reg.region_slug + "/" + town.town_slug + "/", label: town.city_town_village, abs: ORIGIN + "directory/" + reg.region_slug + "/" + town.town_slug + "/" },
            { href: root + canonPath, label: cat[1], abs: ORIGIN + canonPath }
          ],
          body: body,
          photo: "Banner file photo: George Leith, Iceland365 photo library, Reykjavík harbour, April 2019. Partner photos appear only on featured cards.",
          image: ORIGIN + "img/directory/banner-tours-reykjavik.jpg"
        });
      });
    });
  });
}

function buildCategories(model) {
  var shardList = model.regions.map(function (r) { return r.region_slug; }).join(",");
  CATEGORIES.forEach(function (cat) {
    var rel = "directory/category/" + cat[0] + "/index.html";
    var root = rootFor(rel);
    var items = model.listings.filter(function (item) { return item.category_slug === cat[0]; });
    var feats = items.filter(function (item) { return item.featured; });
    var free = items.filter(function (item) { return !item.featured; }).sort(function (a, b) { return cmpName(a.display_name, b.display_name); });
    var shown = free.slice(0, ROW_CAP);
    var regionLinks = model.regions.map(function (r) {
      var count = 0;
      r.towns.forEach(function (t) { count += model.catTown[r.region_slug + "/" + t.town_slug + "/" + cat[0]] || 0; });
      return '<label><a href="' + root + "directory/category/" + cat[0] + "/?region=" + r.region_slug + '">' + esc(r.region_name) + '</a><span class="ct">' + count + "</span></label>";
    }).join("");
    var townLinks = [];
    model.regions.forEach(function (r) {
      r.towns.forEach(function (t) {
        var count = model.catTown[r.region_slug + "/" + t.town_slug + "/" + cat[0]] || 0;
        if (count >= 5) townLinks.push({ name: t.city_town_village, count: count, href: root + "directory/" + r.region_slug + "/" + t.town_slug + "/" + cat[0] + "/" });
      });
    });
    townLinks.sort(function (a, b) { return b.count - a.count; });
    var townHtml = townLinks.slice(0, 24).map(function (t) {
      return '<label><a href="' + t.href + '">' + esc(t.name) + '</a><span class="ct">' + t.count + "</span></label>";
    }).join("");
    var catLinks = CATEGORIES.map(function (c) {
      var on = c[0] === cat[0] ? " on" : "";
      return '<a class="chip' + on + '" href="' + root + "directory/category/" + c[0] + '/">' + esc(c[1]) + "</a>";
    }).join("");
    var moreBtn = free.length > shown.length
      ? '<button class="btn btn-ghost" type="button" data-more data-base="' + root + '" data-category="' + cat[0] + '" data-category-name="' + esc(cat[1]) + '" data-shards="' + shardList + '">Show more listings</button>'
      : "";
    var body = '<section class="wrap"><figure class="banner"><img src="' + root + 'img/directory/banner-tours-reykjavik.jpg" alt="File photo: fishing boat moored at a harbour boardwalk in Reykjavík" width="1600" height="838"><figcaption class="scrim-cap on-photo"><span class="kick">Directory · All Iceland</span><h1>' + esc(cat[1]) + " in Iceland</h1></figcaption></figure>" +
      '<p class="banner-cap">File photo: Reykjavík harbour, April 2019. Photo: George Leith, Iceland365 photo library. The banner is a file photo, not a photo of each business. <a class="report" href="' + root + 'directory/claim/#remove">Report this image</a>.</p>' +
      '<p class="dek cat-dek">' + num(items.length) + " " + esc(cat[1].toLowerCase()) + " listings across the seven Visit Iceland regions. Featured partners first, then free listings A to Z.</p>" +
      (cat[0] === "tours" ? '<div class="mf-tour-prompt"><p>Looking for a tour to book?</p><a class="mf-cta" href="https://gilsi.tourdesk.is/Tour" target="_blank" rel="noopener sponsored">Browse tours to book</a><span class="partner-note">Partner link</span><button type="button" data-mf-tour-chat>Ask Sylvia to suggest a tour</button></div>' : "") +
      '<div class="toolbar"><div class="chips" aria-label="Active filters"><a class="chip on" href="' + root + "directory/" + '">' + esc(cat[1]) + icon('<path d="M6 6l12 12M18 6 6 18"/>') + '</a><a class="chip chip-clear" href="' + root + 'directory/">Clear all</a>' +
      '<button class="chip filters-btn" type="button" aria-expanded="false">' + icon('<path d="M4 6h16M7 12h10M10 18h4"/>') + "Filters</button></div>" +
      '<label class="sort">Sort<select class="input"><option value="az">A to Z</option><option value="za">Z to A</option></select></label></div>' +
      '<p class="res-count"><b>' + num(items.length) + " businesses</b>. Showing featured partners and the first " + shown.length + " free listings.</p>" +
      '<div class="chips" aria-label="Categories">' + catLinks + "</div></section>" +
      '<div class="wrap results"><aside class="facets" aria-label="Filters"><div class="facet"><h2>Region</h2>' + regionLinks + '</div><div class="facet"><h2>City, town or village</h2>' + townHtml + '<p class="sec-note">Towns with 5 or more listings in this category.</p></div></aside><div>' +
      (feats.length ? '<h2 class="group-hd">Featured partners</h2><div class="feat-grid">' + feats.map(function (item) { return featCard(root, item, false); }).join("") + "</div><p class=\"feat-label\">Featured partners are existing Iceland365 partners. Free listings follow.</p>" : "") +
      '<h2 class="group-hd">Free listings, A to Z</h2><ul class="rows" data-list>' + shown.map(function (item) { return rowHtml(root, item); }).join("") + "</ul>" + moreBtn +
      "</div></div>";
    page(rel, {
      title: cat[1] + " in Iceland | Iceland365",
      description: "All Iceland365 " + cat[1].toLowerCase() + " listings, with region and town filters.",
      crumbs: [
        { href: root + "directory/", label: "Directory", abs: ORIGIN + "directory/" },
        { href: root + "directory/category/" + cat[0] + "/", label: cat[1], abs: ORIGIN + "directory/category/" + cat[0] + "/" }
      ],
      body: body,
      photo: "Banner file photo: George Leith, Iceland365 photo library. Partner photos appear only on featured cards.",
      image: ORIGIN + "img/directory/banner-tours-reykjavik.jpg"
    });
  });
}

function nearby(model, item) {
  var reg = model.byRegion[item.region_slug];
  var pool = [];
  reg.towns.forEach(function (town) {
    if (town.town_slug !== item.town_slug) return;
    town.listings.forEach(function (other) {
      if (other.url_slug !== item.url_slug) pool.push(other);
    });
  });
  if (pool.length < 4) {
    reg.towns.forEach(function (town) {
      if (town.town_slug === item.town_slug) return;
      town.listings.forEach(function (other) { pool.push(other); });
    });
  }
  pool.sort(function (a, b) { return cmpName(a.display_name, b.display_name); });
  return pool.slice(0, 4);
}
function storiesHtml(root) {
  return '<ul class="stories th">' + STORIES.map(function (s) {
    return '<li><a href="' + root + s[0] + '"><img src="' + root + s[3] + '" alt="' + esc(s[4]) + '" width="240" height="160" loading="lazy"><span><small>' + esc(s[1]) + "</small>" + esc(s[2]) + "</span></a></li>";
  }).join("") + "</ul>";
}

function buildListings(model) {
  var freeExample = model.listings.filter(function (item) { return item.slug.indexOf("three-ravens") === 0; })[0];
  var featExample = model.featured.filter(function (item) { return item.slug === "nordurflug-helicopter-tours"; })[0];
  model.listings.forEach(function (item) {
    var rel = listingRel(item) + "index.html";
    var root = rootFor(rel);
    var bits = lineOf(item);
    var canon = ORIGIN + listingRel(item);
    var ld = {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      name: item.display_name,
      url: canon,
      areaServed: item.city_town_village,
      containedInPlace: { "@type": "AdministrativeArea", name: item.region_name },
      geo: { "@type": "GeoCoordinates", latitude: item.lat, longitude: item.lon }
    };
    if (item.official_website) ld.sameAs = item.official_website;
    var body;
    var photo;
    var image = ORIGIN + "img/directory/" + (CATEGORIES.filter(function (c) { return c[0] === item.category_slug; })[0] || CATEGORIES[0])[2];
    if (item.featured) {
      var media = item.media || {};
      var logo = media.logo
        ? '<div class="logo-band' + (media.logo.band === "white" ? " white" : "") + '"><img src="' + root + esc(media.logo.url) + '" alt="' + esc(media.logo.alt) + '"></div>'
        : '<div class="logo-band type" role="img" aria-label="' + esc(item.display_name) + ' name banner"><span>' + esc(item.display_name) + "<small>" + esc(item.category_name + " · " + whereOf(item)) + "</small></span></div>";
      var hero = media.cover
        ? '<figure class="media r169 hero-ph"><img src="' + root + esc(media.cover.url) + '" alt="' + esc(media.cover.alt) + '" width="1920" height="1080"></figure><p class="cap">' + esc(media.cover.caption || "Partner supplied photo.") + ' <a class="report" href="' + root + 'directory/claim/#remove">Report this image</a></p>'
        : "";
      var gallery = (media.gallery || []).length
        ? '<section aria-labelledby="gal-h"><h2 id="gal-h">Photos</h2><div class="gallery">' + media.gallery.map(function (g) {
          return '<figure class="media r32"><img src="' + root + esc(g.url) + '" alt="' + esc(g.alt) + '" width="900" height="600" loading="lazy"></figure>';
        }).join("") + '</div><p class="src">Partner supplied photos, up to 6 at 3:2. <a class="report" href="' + root + 'directory/claim/#remove">Report this image</a></p></section>'
        : "";
      if (media.cover) image = ORIGIN + media.cover.url;
      var webBtn = item.official_website
        ? '<a class="btn btn-primary" href="' + esc(item.official_website) + '" rel="noopener">' + icon(GLOBE_I) + "Visit website</a>"
        : "";
      var osm = "https://www.openstreetmap.org/?mlat=" + item.lat.toFixed(5) + "&mlon=" + item.lon.toFixed(5) + "#map=12/" + item.lat.toFixed(5) + "/" + item.lon.toFixed(5);
      body = '<section class="wrap biz-hd"><div><div class="lockup">' + logo + '<div class="badges"><span class="badge badge-feat">' + icon(STAR) + 'Featured partner</span><span class="badge badge-ok">Partner preview</span>' +
        (item.licence_line ? '<span class="badge badge-ok">' + icon(SHIELD_I) + esc(item.licence_line) + "</span>" : "") + "</div></div>" +
        '<p class="kicker" style="margin-top:16px">' + esc(item.category_name + " · " + bits) + "</p><h1>" + esc(item.display_name) + "</h1>" +
        '<p class="dek">' + esc(item.description) + "</p></div><div class=\"actbar\">" + webBtn +
        '<a class="btn btn-ghost" href="' + osm + '" rel="noopener">' + icon(PIN_I) + "Directions</a></div>" + hero + "</section>" +
        '<div class="wrap biz"><div class="prose"><section aria-labelledby="about-h"><h2 id="about-h">About</h2><p>' + esc(item.description) + '</p><p class="src">Partner preview copy. A claimed listing shows the owner text after staff review. Hours are not published until the owner confirms them.</p></section>' +
        gallery +
        '<section aria-labelledby="st-h"><h2 id="st-h">Related stories</h2>' + storiesHtml(root) + '<p class="src">Iceland365 headlines. Thumbnails are Iceland365 file photos by George Leith.</p></section></div>' +
        '<aside><section class="side-card" aria-labelledby="ct-h"><h2 id="ct-h">Listing details</h2><dl class="dl">' +
        "<div>" + icon(PIN_I) + "<span><dt>Town and region</dt><dd>" + esc(whereOf(item) + ", " + item.region_name) + "</dd></span></div>" +
        "<div>" + icon(BAG_I) + "<span><dt>Street address</dt><dd>Held until the owner claims this listing</dd></span></div>" +
        "<div>" + icon(GLOBE_I) + "<span><dt>Website</dt><dd>" + (item.official_website ? '<a href="' + esc(item.official_website) + '" rel="noopener">' + esc(hostOf(item.official_website)) + "</a>" : "Not on file") + "</dd></span></div>" +
        "<div>" + icon(SHIELD_I) + "<span><dt>Licence</dt><dd>" + esc(item.licence_line || "Not on file") + "</dd></span></div>" +
        "<div>" + icon(CLOCK_I) + "<span><dt>Last verified</dt><dd>Not yet verified by the owner</dd></span></div></dl><p class=\"src\">" + esc(sourceNote(item)) + "</p></section>" +
        '<section class="side-card" aria-labelledby="loc-h"><h2 id="loc-h">Location</h2>' + mapFrame(root, item) + "</section>" +
        '<section class="update" aria-labelledby="up-h"><h2 id="up-h">Wrong or missing info?</h2><p>Owners can claim or update this listing for free. Anyone can ask us to remove or correct it.</p><div class="actions"><a class="btn btn-primary" href="' + esc(claimHref(root, item)) + '">' + icon(PEN_I) + 'Claim or update this listing</a><a class="tlink" href="' + root + 'directory/claim/#remove">Remove or correct this listing</a></div></section>' +
        (freeExample ? '<a class="xlink" href="' + root + listingRel(freeExample) + '"><span><small>Compare</small>See how an unclaimed free listing looks</span>' + icon(ARROW) + "</a>" : "") +
        "</aside></div>" +
        '<section class="sec wrap" aria-labelledby="nb-h"><div class="sec-hd"><h2 id="nb-h">Nearby in ' + esc(item.region_name) + '</h2><a class="more" href="' + root + "directory/" + item.region_slug + "/" + item.town_slug + '/">See all</a></div><ul class="rows near-grid">' +
        nearby(model, item).map(function (other) { return rowHtml(root, other); }).join("") + "</ul></section>";
      photo = "Partner preview photos stay in the site repo only for this draft. File photo thumbnails: George Leith. Report any image from the removal link.";
    } else {
      body = '<section class="wrap biz-hd"><div><div class="badges"><span class="badge badge-free">Free listing</span><span class="badge badge-free">Unclaimed</span></div>' +
        '<p class="kicker" style="margin-top:16px">' + esc(item.category_name + " · " + bits) + "</p><h1>" + esc(item.display_name) + "</h1>" +
        '<p class="dek">' + esc(item.category_name) + " " + esc(placed(item)) + ", " + esc(item.region_name) + ".</p></div></section>" +
        '<div class="wrap free-grid"><section class="free-map" aria-labelledby="fm-h"><h2 id="fm-h" class="sr">Location</h2>' + mapFrame(root, item) + "</section><div>" +
        '<section class="side-card" aria-labelledby="det-h"><h2 id="det-h">Listing details</h2><dl class="dl">' +
        "<div>" + icon(PIN_I) + "<span><dt>Town and region</dt><dd>" + esc(whereOf(item) + ", " + item.region_name) + "</dd></span></div>" +
        "<div>" + icon(BAG_I) + "<span><dt>Street address</dt><dd>Held until the owner claims this listing</dd></span></div>" +
        "<div>" + icon(BAG_I) + "<span><dt>Category</dt><dd>" + esc(item.category_name) + "</dd></span></div>" +
        "<div>" + icon(SHIELD_I) + "<span><dt>Licence</dt><dd>" + esc(item.licence_line || "Not on file") + "</dd></span></div>" +
        "<div>" + icon(GLOBE_I) + "<span><dt>Website</dt><dd>" + (item.official_website ? '<a href="' + esc(item.official_website) + '" rel="noopener">' + esc(hostOf(item.official_website)) + "</a>" : "Not on file") + "</dd></span></div>" +
        "<div>" + icon(CLOCK_I) + "<span><dt>Last verified</dt><dd>Not yet verified by the owner</dd></span></div></dl>" +
        '<p class="src">' + esc(sourceNote(item)) + '</p><p class="flag">Street address, hours and contact details show once the owner claims this listing.</p></section>' +
        '<aside class="claim-card" aria-labelledby="cc-h"><p class="kicker">Is this your business?</p><h2 id="cc-h">Claim this free listing to add your photos, logo, and hours</h2>' +
        '<p>Claiming is free. Staff check the details and review every photo before it goes up.</p><a class="btn btn-orange" href="' + esc(claimHref(root, item)) + '">' + icon(PEN_I) + "Claim this free listing</a></aside>" +
        (featExample ? '<a class="xlink" href="' + root + listingRel(featExample) + '"><span><small>Compare</small>See a claimed featured listing: ' + esc(featExample.display_name) + "</span>" + icon(ARROW) + "</a>" : "") +
        '<p class="src"><a class="tlink" href="' + root + 'directory/claim/#remove">Remove or correct this listing</a></p></div></div>' +
        '<section class="sec wrap" aria-labelledby="nb-h"><div class="sec-hd"><h2 id="nb-h">More in ' + esc(item.region_name) + '</h2><a class="more" href="' + root + "directory/" + item.region_slug + '/">See all</a></div><ul class="rows near-grid">' +
        nearby(model, item).map(function (other) { return rowHtml(root, other); }).join("") + "</ul></section>";
      photo = "This page shows no business photos. The locator map uses OpenStreetMap outlines.";
    }
    var titleName = item.display_name.length > 90 ? item.display_name.slice(0, 87).replace(/\s+\S*$/, "") + "..." : item.display_name;
    page(rel, {
      title: titleName + " | Iceland365",
      description: item.display_name + " " + placed(item) + ", " + item.region_name + ". " + item.category_name + " on the Iceland365 directory.",
      crumbs: [
        { href: root + "directory/", label: "Directory", abs: ORIGIN + "directory/" },
        { href: root + "directory/" + item.region_slug + "/", label: item.region_name, abs: ORIGIN + "directory/" + item.region_slug + "/" },
        { href: root + "directory/" + item.region_slug + "/" + item.town_slug + "/", label: item.city_town_village, abs: ORIGIN + "directory/" + item.region_slug + "/" + item.town_slug + "/" },
        { href: root + listingRel(item), label: item.display_name, abs: canon }
      ],
      body: body,
      extraLd: ld,
      photo: photo,
      image: image
    });
  });
}

function buildClaim(model) {
  var rel = "directory/claim/index.html";
  var root = rootFor(rel);
  var regions = model.regions.map(function (r) {
    return '<option value="' + r.region_slug + '">' + esc(r.region_name) + "</option>";
  }).join("");
  var towns = '<option value="">Choose a city, town or village</option>' + model.places.map(function (p) {
    return '<option value="' + p.town_slug + '" data-region="' + p.region_slug + '">' + esc(p.city_town_village) + "</option>";
  }).join("");
  var cats = CATEGORIES.map(function (c) { return '<option value="' + c[0] + '">' + esc(c[1]) + "</option>"; }).join("");
  var preview = model.featured[0] ? '<div class="preview">' + featCard(root, model.featured[0], false) + "</div><p class=\"src\">Preview uses the Norðurflug partner record and partner supplied photos.</p>" : "";
  var body = '<section class="page-hd wrap"><p class="kicker">Free listing</p><h1>Claim or add your business</h1>' +
    '<p class="dek">Claim the listing we already hold, or add the business if it is missing. A basic listing is free. This preview checks the form in your browser and does not send it.</p></section>' +
    '<div class="wrap claim-pg"><div class="value"><div class="value-in"><h2>What your free listing includes</h2><ul class="gets">' +
    '<li><span class="gk">01</span><div><b>Free basic listing</b><span>A basic listing stays free.</span></div></li>' +
    '<li><span class="gk">02</span><div><b>Photos and logo</b><span>Optional cover, logo and up to 6 gallery photos after staff review.</span></div></li>' +
    '<li><span class="gk">03</span><div><b>Licence badge</b><span>Shown when a Ferðamálastofa licence matches the list.</span></div></li>' +
    '<li><span class="gk">04</span><div><b>Hours and contacts</b><span>Published only after you claim the listing and the legal check signs off.</span></div></li></ul>' +
    "<h2>How free listings work</h2><ol class=\"steps\"><li><div><b>Find or add your business</b>Search by name. If we already list you, choose Claim.</div></li>" +
    "<li><div><b>Show you may manage it</b>Use a business domain email, a website or DNS token, or a staff check against the company register. A public company number on its own is never proof.</div></li>" +
    "<li><div><b>Staff review</b>Staff check the proof, the rights tick and the photos. A contested claim is decided within 5 working days.</div></li></ol>" +
    "<h2>How a claimed listing looks</h2>" + preview +
    '<div class="sla" id="remove"><b>Removal and corrections.</b> A reported image is hidden within 2 working days, and within 1 working day for a copyright notice or personal data. A whole listing is hidden within 5 working days of the request. Use Remove or correct on this form. Nothing on this preview is sent.</div></div></div>' +
    '<form class="formcard claim-form" action="" method="get" data-endpoint="" novalidate><h2 id="form-h">Your listing</h2>' +
    '<p class="sub">Fields marked <span class="req">*</span> are required. This preview sends nothing and uploads nothing.</p>' +
    '<fieldset class="seg modes"><legend class="sr">What would you like to do?</legend>' +
    '<input type="radio" name="mode" id="mode-claim" value="claim" checked><label class="seg-opt" for="mode-claim">Claim a listing</label>' +
    '<input type="radio" name="mode" id="mode-add" value="add"><label class="seg-opt" for="mode-add">Add my business</label>' +
    '<input type="radio" name="mode" id="mode-remove" value="remove"><label class="seg-opt" for="mode-remove">Remove or correct</label></fieldset>' +
    '<div class="fgrid"><input type="hidden" id="listing-slug" value="">' +
    '<div class="field"><label for="bn">Business name <span class="req">*</span></label><input class="input" id="bn" name="business_name" autocomplete="organization"></div>' +
    '<div class="field" data-for="claim add"><label for="kt">Company number<span class="hint"> Optional. A public company number (kennitala) on its own does not prove ownership.</span></label><input class="input" id="kt" name="company_number" inputmode="numeric" placeholder="10 digits"></div>' +
    '<div class="two" data-for="claim add"><div class="field"><label for="rg">Region <span class="req">*</span></label><select class="input" id="rg" name="region"><option value="">Choose a region</option>' + regions + '</select></div>' +
    '<div class="field"><label for="tw">City, town or village <span class="req">*</span></label><select class="input" id="tw" name="town">' + towns + "</select></div></div>" +
    '<div class="field" data-for="claim add"><label for="ca">Category <span class="req">*</span></label><select class="input" id="ca" name="category"><option value="">Choose a category</option>' + cats + "</select></div>" +
    '<div class="field" data-for="claim add"><label for="ad">Street address <span class="req">*</span><span class="hint"> Shown on the listing only after the claim is approved. It is not published from the seed.</span></label><input class="input" id="ad" name="street" autocomplete="street-address" placeholder="Street and number"></div>' +
    '<div class="field" data-for="claim add"><label for="wb">Website</label><input class="input" id="wb" name="website" type="url" placeholder="yourbusiness.is"></div>' +
    '<fieldset class="proof" data-for="claim add"><legend class="fs-hd">How you show ownership <span class="req">*</span></legend>' +
    '<label><input type="radio" name="proof" value="domain-email"><span><b>Business domain email</b> A confirmation link goes to an address on the business website domain, not a free mail service.</span></label>' +
    '<label><input type="radio" name="proof" value="website-token"><span><b>Website or DNS token</b> You place a token on the website or in a DNS TXT record. This preview does not issue a token.</span></label>' +
    '<label><input type="radio" name="proof" value="staff-check"><span><b>Staff phone and register check</b> For a business with no website, staff use a number already on the business website or licence record and cross check the company register. A public company number alone is not proof.</span></label></fieldset>' +
    '<p class="fs-hd" data-for="claim add">Photos and logo (optional)</p>' +
    '<div class="field up" data-for="claim add"><label for="lg">Logo<span class="hint">Optional. Square, at least 400 by 400 px. JPEG, PNG or WebP, 5 MB each.</span></label><input class="file" id="lg" name="logo" type="file" accept="image/jpeg,image/png,image/webp"></div>' +
    '<div class="field up" data-for="claim add"><label for="cv">Cover banner<span class="hint">Optional. 16:9, at least 1600 by 900 px. JPEG, PNG or WebP, 5 MB each.</span></label><input class="file" id="cv" name="cover" type="file" accept="image/jpeg,image/png,image/webp"></div>' +
    '<div class="field up" data-for="claim add"><label for="gl">Gallery photos<span class="hint">Optional. Up to 6 gallery photos, 3:2, at least 1200 px wide. JPEG, PNG or WebP, 5 MB each. No SVG.</span></label><input class="file" id="gl" name="gallery" type="file" accept="image/jpeg,image/png,image/webp" multiple></div>' +
    '<label class="consent" data-for="claim add"><input id="rights" type="checkbox">I own these images or have the right to use them, and I allow Iceland365 to show them on this listing.</label>' +
    '<p class="privacy" data-for="claim add">No checkbox, no upload. Staff review every upload before it shows. Files in a later live form would go to a private review queue, not onto the public site.</p>' +
    '<div class="field" data-for="remove"><label for="fix">What should we remove or correct? <span class="req">*</span></label><textarea class="input" id="fix" name="correction"></textarea></div>' +
    '<p class="fs-hd">About you</p><div class="two"><div class="field"><label for="cn">Your name <span class="req">*</span></label><input class="input" id="cn" name="your_name" autocomplete="name"></div>' +
    '<div class="field" data-for="claim add"><label for="cr">Your role</label><input class="input" id="cr" name="role" placeholder="Owner or manager"></div></div>' +
    '<div class="field"><label for="em">Work email <span class="req">*</span><span class="hint"> Use an address on the business domain when you can.</span></label><input class="input" id="em" name="work_email" type="email" autocomplete="email"></div>' +
    '<label class="consent"><input id="auth" type="checkbox">I am authorised to manage this business listing, or to ask for this correction.</label>' +
    '<div class="sla"><b>Service times.</b> A contested claim is decided within 5 working days. A reported image is hidden within 2 working days, and within 1 working day for a copyright notice or personal data. A whole listing is hidden within 5 working days of the request.</div>' +
    '<p class="privacy">This preview does not email anyone and does not post the form. Set data-endpoint on the form later if a review inbox is approved. Leave it empty and nothing is sent.</p>' +
    '<button class="btn btn-primary btn-block" type="submit">Send for review</button>' +
    '<div class="form-receipt" hidden tabindex="-1"><h2>Nothing was sent</h2><p>This preview checked the form and stopped. No email was sent, no file was uploaded, and nothing was stored.</p></div></div></form></div>';
  page(rel, {
    title: "Claim or add your free listing | Iceland365",
    description: "Claim a free Iceland365 business listing, add a missing business, or ask for a correction. This preview does not send the form.",
    crumbs: [
      { href: root + "directory/", label: "Directory", abs: ORIGIN + "directory/" },
      { href: root + "directory/claim/", label: "Claim or add a listing", abs: ORIGIN + "directory/claim/" }
    ],
    body: body,
    photo: "The preview card uses Norðurflug partner supplied photos. No photo on this page is scraped or generated."
  });
}

function buildSources(model) {
  var rel = "directory/sources/index.html";
  var root = rootFor(rel);
  var names = {
    meta: "Meta", Overture: "Overture", Foursquare: "Foursquare", PinMeTo: "PinMeTo",
    Microsoft: "Microsoft", AllThePlaces: "AllThePlaces", Uberall: "Uberall", OpenTravel: "OpenTravel"
  };
  var licenceNote = {
    meta: "CDLA Permissive 2.0, via Overture. Iceland365 did not scrape Facebook.",
    Overture: "Overture Maps places layer.",
    Foursquare: "Apache 2.0 with its NOTICE, via Overture.",
    PinMeTo: "CDLA Permissive 2.0, via Overture.",
    Microsoft: "CDLA Permissive 2.0, via Overture.",
    AllThePlaces: "CC0 1.0, via Overture.",
    Uberall: "CDLA Permissive 2.0, via Overture.",
    OpenTravel: "CDLA Permissive 2.0, via Overture."
  };
  var rows = Object.keys(model.datasets).sort(function (a, b) { return model.datasets[b] - model.datasets[a]; }).map(function (key) {
    return "<li><b>" + esc(names[key] || key) + "</b>: " + num(model.datasets[key]) + " version 1 records. " + esc(licenceNote[key] || "Via Overture.") + "</li>";
  }).join("");
  var lic = Object.keys(model.licences).sort().map(function (key) {
    return "<li>" + esc(key) + ": " + num(model.licences[key]) + " records</li>";
  }).join("");
  var body = '<section class="page-hd wrap"><p class="kicker">Directory</p><h1>Data sources and removals</h1>' +
    '<p class="dek">What the public directory is built from, what is left out, and how fast a report is handled.</p></section>' +
    '<section class="sec wrap prose"><h2>Credits</h2><p>Directory seed data: Byggt á gögnum frá Ferðamálastofu. Map data © OpenStreetMap contributors. Places data: Overture Maps Foundation, overturemaps.org.</p>' +
    "<h2>What is published</h2><p>Version 1 shows " + num(model.listings.length) + " visitor listings in 10 categories, across 7 regions and " + model.places.length + " cities, towns and villages. " +
    num(model.v2count) + " listings in local categories are stored apart from these pages for a later version. They are not linked here.</p>" +
    "<p>A public page shows the business name, category, city town or village, region, the business website when one is on file, a Tourist Board licence line when one matched, a source note and the last checked date. Street address, phone, email, kennitala and legal name are not published.</p>" +
    "<h2>Tourist Board</h2><p>Licence lines use the Ferðamálastofa company registers. The credit is Byggt á gögnum frá Ferðamálastofu. Reuse terms with the Board are still to be confirmed before a public launch.</p>" +
    "<h2>Overture and upstream datasets</h2><p>Overture is a merged places dataset. A record can carry more than one upstream name. Counts below are version 1 records only.</p><ul class=\"src-list\">" + rows + "</ul>" +
    "<h2>Licence names on the records</h2><ul class=\"src-list\">" + lic + "</ul>" +
    "<h2>Left out on purpose</h2><p>Social, booking site, review site and link shortener addresses are not used as the official website. Google is not a content source on these pages. No listing photo is scraped or generated. Category tiles and the category banner are George Leith file photos. Featured photos are partner files already used on Iceland365, and they need George to sign off before a public launch.</p>" +
    "<h2>Claims and takedown</h2><p>Anyone can claim a free listing or ask for a correction. Ownership is shown by a confirmation email on the business website domain, by a token on that website or in DNS, or by a staff check against the company register. A public company number on its own is never proof.</p>" +
    '<div class="sla"><b>Service times, approved with the directory plan.</b> A contested claim is decided within 5 working days. A reported image is hidden within 2 working days, and within 1 working day for a copyright notice or personal data. A whole listing is hidden within 5 working days of the request.</div>' +
    '<p><a class="tlink" href="' + root + 'directory/claim/#remove">Remove or correct this listing</a></p></section>';
  page(rel, {
    title: "Data sources and removals | Iceland365 directory",
    description: "Sources, licences and removal times for the Iceland365 business directory.",
    crumbs: [
      { href: root + "directory/", label: "Directory", abs: ORIGIN + "directory/" },
      { href: root + "directory/sources/", label: "Data sources", abs: ORIGIN + "directory/sources/" }
    ],
    body: body,
    photo: "This page shows no photos."
  });
}

function buildSearchJson(model) {
  var shards = model.regions.map(function (reg) {
    return {
      region_slug: reg.region_slug,
      file: "data/directory/r/" + reg.region_slug + ".json",
      count: reg.count
    };
  });
  emitJson("data/directory.json", {
    version: 1,
    listing_count: model.listings.length,
    place_count: model.places.length,
    note: "Public search manifest. Listing rows are sharded by region.",
    shards: shards,
    categories: CATEGORIES.map(function (c) { return { slug: c[0], name: c[1], count: model.catCount[c[0]] || 0 }; }),
    regions: model.regions.map(function (reg) {
      return {
        slug: reg.region_slug,
        name: reg.region_name,
        name_is: reg.region_name_is,
        count: reg.count,
        towns: reg.towns.filter(function (t) { return t.listings.length; }).map(function (t) {
          return { slug: t.town_slug, name: t.city_town_village, count: t.listings.length };
        })
      };
    })
  });
  model.regions.forEach(function (reg) {
    var listings = [];
    reg.towns.forEach(function (town) {
      town.listings.forEach(function (item) {
        listings.push({
          s: item.url_slug,
          n: item.display_name,
          c: item.category_slug,
          t: item.town_slug,
          tn: item.city_town_village,
          w: item.official_website ? 1 : 0,
          l: item.licence_line ? 1 : 0,
          f: item.featured ? 1 : 0
        });
      });
    });
    emitJson("data/directory/r/" + reg.region_slug + ".json", {
      region_slug: reg.region_slug,
      region_name: reg.region_name,
      listings: listings
    });
  });
}

function buildMaps() {
  REGION_ORDER.forEach(function (slug) {
    emit("img/directory/map/" + slug + "-light.svg", themedSvg(slug, "light"));
    emit("img/directory/map/" + slug + "-dark.svg", themedSvg(slug, "dark"));
  });
}

function prune(dir, test) {
  if (CHECK || !fs.existsSync(dir)) return;
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
    var abs = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      prune(abs, test);
      return;
    }
    var rel = path.relative(ROOT, abs).split(path.sep).join("/");
    if (test(rel) && !expected[rel]) fs.unlinkSync(abs);
  });
}

function main() {
  if (IMPORT) {
    var importPath = args[importAt + 1] && args[importAt + 1].indexOf("--") !== 0 ? args[importAt + 1] : "";
    if (!importPath) throw new Error("Pass the public preview JSON path after --import.");
    var raw = JSON.parse(fs.readFileSync(importPath, "utf8"));
    var records = raw.records || raw;
    console.log("Importing " + records.length + " records");
    writeSources(groupRecords(records));
    if (CHECK) {
      console.error("--check cannot be combined with a fresh import in one pass. Import, then check.");
      process.exit(1);
    }
  }
  var model = loadModel();
  buildMaps();
  buildSearchJson(model);
  buildHome(model);
  buildRegions(model);
  buildTowns(model);
  buildCategoryTowns(model);
  buildCategories(model);
  buildClaim(model);
  buildSources(model);
  buildListings(model);
  flushPages();
  if (!CHECK) {
    prune(path.join(ROOT, "directory"), function (rel) { return rel.endsWith(".html"); });
    prune(path.join(ROOT, "data/directory"), function (rel) { return rel.endsWith(".json"); });
    prune(path.join(ROOT, "img/directory/map"), function (rel) { return rel.endsWith(".svg"); });
  }
  var catTownPages = Object.keys(model.catTown).filter(function (k) { return model.catTown[k] >= 5; }).length;
  console.log("Listings " + model.listings.length + ", places " + model.places.length + ", category town pages " + catTownPages + ", HTML pages " + pageCount + ", v2 listings " + model.v2count);
  if (CHECK) {
    if (mismatches.length) {
      console.error("Directory output is stale (" + mismatches.length + " files). Run: node scripts/build-directory.js");
      mismatches.slice(0, 20).forEach(function (rel) { console.error("  " + rel); });
      process.exit(1);
    }
    console.log("Directory output matches " + pageCount + " HTML pages.");
  }
}

main();
