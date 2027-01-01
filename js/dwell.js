/* Dwell-time upgrades: homepage ATF, story recirculation, directory extras, mobile nav, tap targets. */
(function () {
  "use strict";

  var REGION_DIR = {
    South: "directory/south-iceland/",
    "South Iceland": "directory/south-iceland/",
    Reykjavík: "directory/capital-area/",
    "Capital Area": "directory/capital-area/",
    North: "directory/north-iceland/",
    East: "directory/east-iceland/",
    West: "directory/west-iceland/",
    Westfjords: "directory/westfjords/",
    Reykjanes: "directory/reykjanes/",
    Countrywide: "directory/"
  };
  var REGION_PAGE = {
    South: "region-south.html",
    Reykjavík: "region-reykjavik.html",
    North: "region-north.html",
    East: "region-east.html",
    West: "region-west.html",
    Westfjords: "region-westfjords.html",
    Reykjanes: "region-reykjanes.html"
  };
  var SAVE_KEY = "sli_saved_listings";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function base() {
    var p = location.pathname;
    if (p.indexOf("/directory/") !== -1) {
      var depth = p.split("/directory/")[1].split("/").filter(Boolean).length;
      var up = "";
      for (var i = 0; i < depth + 1; i++) up += "../";
      return up;
    }
    return "";
  }
  function getJSON(url) {
    return fetch(url, { credentials: "same-origin" }).then(function (r) {
      if (!r.ok) throw new Error(url);
      return r.json();
    });
  }
  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function ensureCss() {
    if (document.querySelector('link[href*="dwell.css"]')) return;
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = base() + "css/dwell.css";
    document.head.appendChild(l);
  }

  /* ---------- tap targets + overflow ---------- */
  function enforceTap() {
    if (!window.matchMedia || !window.matchMedia("(max-width: 767px)").matches) return;
    $$("a, button, input, select, textarea, [role='button']").forEach(function (el) {
      if (el.closest && el.closest(".slot-alert .st-alert-bar")) return;
      var r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      if (r.height < 44) el.style.minHeight = "44px";
      var headingSec = el.closest && el.closest("h2.sec");
      var wrapSec = el.closest && (el.closest(".sec.wrap") || el.closest("section.sec"));
      if (el.closest && el.closest(".hd-nav")) {
        el.style.flexShrink = "0";
        el.style.width = "auto";
      } else if (headingSec && !wrapSec) {
        el.style.flexShrink = "0";
        el.style.width = "auto";
      }
      if (r.width < 44) el.style.minWidth = "44px";
    });
  }

  /* ---------- thumb nav ---------- */
  function thumbNav() {
    if (document.getElementById("thumb-nav")) return;
    var b = base();
    var nav = document.createElement("nav");
    nav.id = "thumb-nav";
    nav.className = "thumb-nav";
    nav.setAttribute("aria-label", "Primary");
    nav.innerHTML =
      '<a href="' + b + 'index.html">Home</a>' +
      '<a href="' + b + 'news.html">News</a>' +
      '<a href="' + b + 'directory/">Directory</a>' +
      '<button type="button" data-open-chat>Ask Sylvia</button>';
    document.body.appendChild(nav);
    document.documentElement.classList.add("thumb-on");
    nav.querySelector("[data-open-chat]").addEventListener("click", function () {
      if (window.SLI && typeof window.SLI.openChat === "function") window.SLI.openChat();
    });
  }

  /* ---------- homepage ---------- */
  function homepage() {
    if (!document.getElementById("zone-home")) return;
    var latest = $(".latest a[href*='article-']") || $(".latest a");
    var leadHost = $("#home-lead");
    if (leadHost && latest && leadHost.getAttribute("data-lead-ready") !== "1") {
      var href = latest.getAttribute("href");
      var kicker = ($(".latest .kicker") || {}).textContent || "Latest story";
      var title = (($(".latest h1") || $(".latest h2") || {}).textContent) || latest.textContent;
      var dek = ($(".latest .teaser") || {}).textContent || "";
      var region = (kicker.split("·")[0] || "").trim();
      var dir = REGION_DIR[region] || "directory/";
      var winterLead = href.indexOf("late-december-sunrise") !== -1;
      var img = winterLead ? "img/lagoon-jokulsarlon.jpg" : (region === "South" ? "img/banner-south.jpg" : "img/banner-east.jpg");
      var webp = winterLead
        ? "img/lagoon-jokulsarlon-400.webp 400w, img/lagoon-jokulsarlon-800.webp 800w, img/lagoon-jokulsarlon.webp 1280w"
        : (region === "South"
          ? "img/banner-south-400.webp 400w, img/banner-south-800.webp 800w, img/banner-south.webp 1400w"
          : "img/banner-east-400.webp 400w, img/banner-east-800.webp 800w, img/banner-east.webp 1400w");
      var alt = winterLead ? "Icebergs on Jökulsárlón glacial lagoon below a snow covered glacier" : "";
      var dim = winterLead ? ' width="1280" height="800"' : (region === "South" ? ' width="2400" height="1591"' : ' width="2400" height="1350"');
      leadHost.innerHTML =
        '<picture><source type="image/webp" srcset="' + webp + '" sizes="(max-width: 990px) 100vw, 640px">' +
        '<img class="home-lead-photo" src="' + img + '"' + dim + ' alt="' + alt + '" fetchpriority="high"></picture>' +
        '<div class="home-lead-copy">' +
          '<p class="kicker">' + esc(kicker) + "</p>" +
          '<h1 class="home-lead-title">' + esc(title) + "</h1>" +
          '<p class="dek">' + esc(dek) + "</p>" +
          '<div class="home-lead-actions">' +
            '<a class="read" href="' + esc(href) + '">Read full story</a>' +
            '<a class="dir" href="' + dir + '">Explore ' + esc(region || "Iceland") + " listings</a>" +
          "</div>" +
        "</div>";
    }

    var strip = $("#now-strip");
    if (strip) {
      fillNow(strip);
    }

    /* Keep the leaderboard in its first-paint slot so moving it cannot shift main.sheet. */

    getJSON("data/iceland-today.json").then(function (ep) {
      var list = $("#chapter-jumps");
      if (!list) return;
      var stories = (ep && ep.stories) || [];
      return getJSON("data/articles.json").then(function (data) {
        var titles = {};
        (data.articles || []).forEach(function (a) { titles[a.href] = a.title; });
        list.innerHTML = stories.map(function (s, i) {
          var href = s.href;
          var title = titles[href] || "Story " + (i + 1);
          return '<li><a href="' + esc(href) + '">' + esc(title) + "</a></li>";
        }).join("");
      });
    }).catch(function () {});
  }

  function fillNow(strip) {
    var wx = strip.querySelector("[data-now='wx']");
    var roads = strip.querySelector("[data-now='roads']");
    var alert = strip.querySelector("[data-now='alert']");
    if (wx) {
      wx.innerHTML = "Weather<small>Checking Veðurstofa Íslands</small>";
      fetch("https://api.vedur.is/weather/observations/aws/hour/latest?parameters=basic&station_id=1470", { credentials: "omit" })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
        .then(function (rows) {
          var row = Array.isArray(rows) ? rows[0] : rows;
          if (row && row.t != null && isFinite(Number(row.t))) {
            var c = Math.round(Number(row.t));
            var f = Math.round(c * 9 / 5 + 32);
            wx.textContent = "";
            wx.appendChild(document.createTextNode("Weather"));
            var s1 = document.createElement("small");
            s1.textContent = f + "°F";
            var s2 = document.createElement("small");
            s2.textContent = c + "°C";
            wx.appendChild(s1);
            wx.appendChild(s2);
            wx.setAttribute("aria-label", "Weather, Reykjavik station, " + f + " F, " + c + " C");
          } else {
            wx.textContent = "";
            wx.appendChild(document.createTextNode("Weather"));
            var miss = document.createElement("small");
            miss.textContent = "Open the Met Office reading";
            wx.appendChild(miss);
          }
        })
        .catch(function () {
          wx.textContent = "";
          wx.appendChild(document.createTextNode("Weather"));
          var miss = document.createElement("small");
          miss.textContent = "Open the Met Office reading";
          wx.appendChild(miss);
        });
    }
    if (roads) {
      roads.textContent = "";
      roads.appendChild(document.createTextNode("Roads"));
      var rs = document.createElement("small");
      rs.textContent = "Official IRCA maps";
      roads.appendChild(rs);
    }
    if (alert) {
      function decodeTitle(raw) {
        var text = "";
        try { text = new DOMParser().parseFromString(String(raw || ""), "text/html").body.textContent || ""; }
        catch (e) { text = String(raw || "").replace(/<[^>]+>/g, ""); }
        text = text.replace(/\s+/g, " ").trim();
        text = text.replace(/((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2})\s*[\u2013\u2014\-]\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2})/gi, "$1 to $2");
        text = text.replace(/\s+[\u2013\u2014]\s+/g, ", ");
        return text;
      }
      function paintAlert(items) {
        alert.setAttribute("href", "practical.html");
        alert.textContent = "";
        alert.appendChild(document.createTextNode("Travel advisories"));
        var small = document.createElement("small");
        if (Array.isArray(items) && items.length) {
          var first = items[0];
          var label = decodeTitle(first.title || first.headline || first.name || "");
          var href = first.permalink || first.link || "";
          if (label) {
            if (href) alert.setAttribute("href", href);
            if (href) {
              alert.setAttribute("target", "_blank");
              alert.setAttribute("rel", "noopener");
            }
            var shortLabel = /strong winds/i.test(label) ? "Strong winds" : label;
            small.textContent = shortLabel;
            alert.setAttribute("aria-label", label);
            alert.appendChild(small);
            return;
          }
        }
        alert.removeAttribute("target");
        alert.removeAttribute("rel");
        small.textContent = "112 and SafeTravel";
        alert.appendChild(small);
      }
      alert.textContent = "";
      alert.appendChild(document.createTextNode("Travel advisories"));
      var checking = document.createElement("small");
      checking.textContent = "Checking SafeTravel";
      alert.appendChild(checking);
      fetch("https://safetravel.is/wp-json/wp/v2/alert", { credentials: "omit" })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
        .then(function (arr) {
          var items = Array.isArray(arr) ? arr.map(function (a) {
            var title = (a.title && a.title.rendered) || a.title || "";
            return { title: title, permalink: a.link || a.permalink || "" };
          }) : [];
          paintAlert(items);
        })
        .catch(function () {
          fetch("data/safetravel-alerts-cache.json", { credentials: "same-origin" })
            .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
            .then(function (data) {
              paintAlert((data && data.alerts) || []);
            })
            .catch(function () { paintAlert([]); });
        });
    }
  }

  /* ---------- story pages ---------- */
  function storyPage() {
    if (!document.body.classList.contains("story-page")) return;
    setTimeout(function () { document.body.classList.add("dwell-ready"); }, 1200);
    var nav = $(".hd-nav .inner") || $(".hd-nav");
    if (nav && !nav.querySelector('a[href="directory/"], a[href$="/directory/"]')) {
      var a = document.createElement("a");
      a.href = "directory/";
      a.textContent = "Directory";
      var roads = nav.querySelector('a[href="roads.html"]');
      if (roads && roads.nextSibling) nav.insertBefore(a, roads.nextSibling);
      else nav.appendChild(a);
    }

    var article = $(".article");
    if (!article) return;
    /* Keep the phone top unit where first paint reserved it. Moving it into the article
       after load shoves DIV.sheet up and is the mobile story CLS jump. */

    if (!$(".read-progress")) {
      var bar = document.createElement("div");
      bar.className = "read-progress";
      bar.setAttribute("aria-hidden", "true");
      bar.innerHTML = "<span></span>";
      document.body.insertBefore(bar, document.body.firstChild);
      var fill = bar.querySelector("span");
      function onScroll() {
        var h = document.documentElement;
        var max = h.scrollHeight - h.clientHeight;
        var pct = max > 0 ? Math.min(100, (h.scrollTop / max) * 100) : 0;
        fill.style.width = pct + "%";
      }
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }

    var words = (article.innerText || "").trim().split(/\s+/).length;
    var mins = Math.max(1, Math.round(words / 200));
    if (!$(".read-time")) {
      var badge = document.createElement("p");
      badge.className = "read-time";
      badge.textContent = mins + " min read";
      var h1 = article.querySelector("h1");
      if (h1) h1.parentNode.insertBefore(badge, h1);
    }

    var kicker = (article.querySelector(".kicker") || {}).textContent || "";
    var region = "";
    Object.keys(REGION_DIR).forEach(function (k) {
      if (!region && kicker.indexOf(k) !== -1) region = k;
    });
    var related = article.querySelector('a[href^="region-"]');
    if (!region && related) {
      var rh = related.getAttribute("href") || "";
      Object.keys(REGION_PAGE).forEach(function (k) {
        if (REGION_PAGE[k] === rh) region = k;
      });
    }

    if (region && REGION_DIR[region] && !$(".dir-bridge")) {
      var bridge = document.createElement("aside");
      bridge.className = "dir-bridge";
      bridge.innerHTML =
        "<h2>Explore " + esc(region) + "</h2>" +
        "<p>Open the visitor directory for this region: tours, stays, food and services.</p>" +
        '<p><a class="dir-go" href="' + REGION_DIR[region] + '">Browse ' + esc(region) + " listings</a></p>";
      var paras = article.querySelectorAll(":scope > p");
      var mid = paras[Math.min(2, paras.length - 1)];
      if (mid && mid.parentNode) mid.parentNode.insertBefore(bridge, mid.nextSibling);
      else article.appendChild(bridge);
    }

    if (region && !$(".cond-box")) {
      var box = document.createElement("aside");
      box.className = "cond-box";
      box.innerHTML =
        "<h2>" + esc(region) + " conditions</h2>" +
        "<dl>" +
          "<dt>Region</dt><dd>" + esc(region) + "</dd>" +
          "<dt>Weather</dt><dd><a href=\"https://en.vedur.is/\" target=\"_blank\" rel=\"noopener\">Veðurstofa Íslands</a></dd>" +
          "<dt>Roads</dt><dd><a href=\"roads.html\">Official IRCA maps</a></dd>" +
          "<dt>Safety</dt><dd><a href=\"practical.html\">112 and SafeTravel</a></dd>" +
        "</dl>";
      var byline = article.querySelector(".byline");
      if (byline) byline.parentNode.insertBefore(box, byline.nextSibling);
      else article.insertBefore(box, article.firstChild);
    }

    var railMost = $(".rail .most");
    if (railMost && region) {
      getJSON("data/articles.json").then(function (data) {
        var hits = (data.articles || []).filter(function (a) { return a.region === region; }).slice(0, 5);
        if (!hits.length) return;
        railMost.innerHTML = '<p class="kicker">More in ' + esc(region) + "</p>" + hits.map(function (a) {
          return '<a href="' + esc(a.href) + '">' + esc(a.title) + "</a>";
        }).join("");
      }).catch(function () {});
    }

    if (!$(".keep-reading")) {
      getJSON("data/articles.json").then(function (data) {
        var here = (location.pathname.split("/").pop() || "");
        var pool = (data.articles || []).filter(function (a) { return a.href !== here; });
        if (region) {
          var same = pool.filter(function (a) { return a.region === region; });
          if (same.length >= 3) pool = same.concat(pool.filter(function (a) { return a.region !== region; }));
        }
        var cards = pool.slice(0, 3);
        if (!cards.length) return;
        var wrap = document.createElement("section");
        wrap.className = "keep-reading";
        wrap.innerHTML = "<h2>Keep Reading</h2><div class=\"keep-grid\">" + cards.map(function (a) {
          return '<a class="keep-card" href="' + esc(a.href) + '"><small>' + esc(a.region || "") + " · " + esc(a.dateLabel || "") + "</small><strong>" + esc(a.title) + "</strong></a>";
        }).join("") + "</div>";
        var ask = document.createElement("aside");
        ask.className = "ask-story";
        ask.innerHTML = "<h2>Ask Sylvia about this story</h2><p>Get a grounded answer with links back into Iceland365 news and the directory.</p><p><button type=\"button\" data-open-chat>Ask Sylvia</button></p>";
        article.appendChild(wrap);
        article.appendChild(ask);
        ask.querySelector("[data-open-chat]").addEventListener("click", function () {
          if (window.SLI && window.SLI.openChat) window.SLI.openChat();
        });
      }).catch(function () {});
    }

    document.body.classList.add("dwell-ready");
  }

  /* ---------- directory ---------- */
  function directoryPage() {
    if (location.pathname.indexOf("/directory") === -1) return;
    var b = base();
    $$(".row.t, .feat").forEach(function (card) {
      if (card.querySelector(".dir-save")) return;
      var link = card.querySelector("h3 a");
      if (!link) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dir-save";
      btn.textContent = "Save";
      btn.addEventListener("click", function () {
        var saved = [];
        try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "[]"); } catch (e) { saved = []; }
        var href = link.getAttribute("href");
        if (saved.indexOf(href) === -1) saved.push(href);
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved)); } catch (e2) {}
        btn.textContent = "Saved";
      });
      var plan = document.createElement("a");
      plan.href = "#";
      plan.setAttribute("data-open-chat", "1");
      plan.textContent = "Plan with Sylvia";
      plan.addEventListener("click", function (e) {
        e.preventDefault();
        if (window.SLI && window.SLI.openChat) window.SLI.openChat();
      });
      var host = card.querySelector(".links") || card.querySelector(".body") || card;
      host.appendChild(btn);
      host.appendChild(plan);
    });

    if (!$(".dir-plan-bar") && $("#main")) {
      var bar = document.createElement("div");
      bar.className = "dir-plan-bar wrap";
      bar.innerHTML = "<h2>Save to Trip</h2><p>Save listings on this page, then plan the day with Sylvia.</p>" +
        '<button type="button" class="dir-save-all">Save visible listings</button>' +
        '<a href="#" data-open-chat>Plan with Sylvia</a>';
      var main = $("#main");
      main.appendChild(bar);
      bar.querySelector("[data-open-chat]").addEventListener("click", function (e) {
        e.preventDefault();
        if (window.SLI && window.SLI.openChat) window.SLI.openChat();
      });
      bar.querySelector(".dir-save-all").addEventListener("click", function () {
        $$(".dir-save").forEach(function (btn) { btn.click(); });
      });
    }

    var newsHost = $(".dir-news-strip");
    if (newsHost) {
      getJSON(b + "data/articles.json").then(function (data) {
        var regionHint = "";
        var h1 = $("h1");
        if (h1 && /South/i.test(h1.textContent)) regionHint = "South";
        var arts = (data.articles || []).filter(function (a) {
          return !regionHint || a.region === regionHint || a.region === "Countrywide";
        }).slice(0, 3);
        var grid = newsHost.querySelector(".dir-news-grid");
        if (!grid) return;
        grid.innerHTML = arts.map(function (a) {
          return '<a class="keep-card" href="' + b + esc(a.href) + '"><small>' + esc(a.region || "") + "</small><strong>" + esc(a.title) + "</strong></a>";
        }).join("");
      }).catch(function () {});
    }
  }

  function wrapAds() {
    document.querySelectorAll(".ad-unit, .ad-lb-slot, .sx-slot, .takeover-hit").forEach(function (el, i) {
      if (!el.getAttribute("data-ad-slot")) el.setAttribute("data-ad-slot", "i365-slot-" + i);
      if (!el.getAttribute("data-ad-network")) el.setAttribute("data-ad-network", "house");
    });
  }

  function boot() {
    ensureCss();
    document.addEventListener("click", function (e) {
      var ask = e.target && e.target.closest ? e.target.closest("[data-open-chat]") : null;
      if (!ask) return;
      if (ask.closest("#thumb-nav")) return;
      e.preventDefault();
      if (window.SLI && typeof window.SLI.openChat === "function") window.SLI.openChat();
    });
    homepage();
    storyPage();
    directoryPage();
    wrapAds();
    thumbNav();
    enforceTap();
    window.addEventListener("resize", enforceTap);
    setTimeout(enforceTap, 400);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
