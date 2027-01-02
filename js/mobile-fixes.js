/* Iceland365 mobile P0/P1 fixes. One IIFE. No new globals except window.SLI.mf*. */
(function () {
  "use strict";
  var body = document.body;
  if (!body) return;
  body.classList.add("mf");

  var mqMobile = window.matchMedia("(max-width: 990px)");
  var mqThumb = window.matchMedia("(max-width: 767px)");
  var placed = [];
  var lastY = window.pageYOffset || 0;
  var accDown = 0;
  var accUp = 0;
  var compact = false;
  var chromeRaf = 0;
  var fabRaf = 0;
  var lastChrome = {};
  var searchTrigger = null;
  var newsState = { category: "", region: "", show: 12 };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function icelandToday() {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Atlantic/Reykjavik",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date());
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function setMobileClass() {
    document.documentElement.classList.toggle("mf-mobile", mqMobile.matches);
  }

  function mfPlace(node, target, before) {
    if (!node || !target) return;
    var rec = null;
    for (var i = 0; i < placed.length; i++) if (placed[i].node === node) rec = placed[i];
    if (!rec) {
      var marker = document.createComment("mf-place");
      if (node.parentNode) node.parentNode.insertBefore(marker, node);
      rec = { node: node, marker: marker };
      placed.push(rec);
    }
    if (before) target.insertBefore(node, before);
    else target.appendChild(node);
  }

  function mfRestoreAll() {
    placed.forEach(function (rec) {
      if (rec.marker && rec.marker.parentNode) {
        rec.marker.parentNode.insertBefore(rec.node, rec.marker);
      }
    });
  }

  function visible(el) {
    if (!el || el.hidden) return false;
    var cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function writeVar(name, value) {
    if (lastChrome[name] === value) return;
    lastChrome[name] = value;
    document.documentElement.style.setProperty(name, value);
  }

  function syncChrome() {
    var thumb = document.getElementById("thumb-nav");
    var consent = document.getElementById("sli-consent");
    var thumbOn = mqThumb.matches && visible(thumb);
    var consentOn = visible(consent);
    var navH = 0;
    if (thumbOn) navH = Math.ceil(thumb.getBoundingClientRect().height);
    else if (mqThumb.matches) navH = 56;
    writeVar("--mf-nav", thumbOn ? navH + "px" : (mqThumb.matches ? "calc(56px + env(safe-area-inset-bottom, 0px))" : "0px"));
    if (!consentOn) writeVar("--consent-h", "0px");
    else writeVar("--consent-h", Math.ceil(consent.getBoundingClientRect().height) + "px");
    var consentH = consentOn ? Math.ceil(consent.getBoundingClientRect().height) : 0;
    var base;
    if (thumbOn) base = navH + consentH;
    else if (consentOn) base = consentH;
    else base = 0;
    if (!thumbOn && !consentOn) {
      writeVar("--mf-base", "env(safe-area-inset-bottom, 0px)");
    } else {
      writeVar("--mf-base", base + "px");
    }
    writeVar("--mf-chrome-bottom", (thumbOn || consentOn ? base : 0) + "px");
    checkFabAvoid();
  }

  function intendedFabRect() {
    var fab = document.getElementById("sylvia-bar");
    if (!fab) return null;
    var prevVis = fab.style.visibility;
    var prevPtr = fab.style.pointerEvents;
    fab.style.visibility = "visible";
    fab.style.pointerEvents = "none";
    var r = fab.getBoundingClientRect();
    fab.style.visibility = prevVis;
    fab.style.pointerEvents = prevPtr;
    return {
      left: r.left - 8,
      right: r.right + 8,
      top: r.top - 8,
      bottom: r.bottom + 8
    };
  }

  function intersects(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top &&
      (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1) &&
      (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1);
  }

  function bookingNodes() {
    return $all(".mf-booking a, .mf-booking button, .book-tour-list a, .book-browse, .mf-tour-prompt button, .mf-tour-prompt a, .sva-book, .book-adj, [data-booking-cta], a[href*='gilsi.tourdesk.is'], a[href*='tourdesk.is']");
  }

  function fabAvoidNodes() {
    return bookingNodes().concat($all(".zone-map-wrap, .zone-map-open, .gmap"));
  }

  function checkFabAvoid() {
    var fab = document.getElementById("sylvia-bar");
    if (!fab || !visible(fab) && !body.classList.contains("mf-fab-avoid")) {
      if (!fab) return;
    }
    var fr = intendedFabRect();
    if (!fr) return;
    var hit = fabAvoidNodes().some(function (el) {
      if (!visible(el)) return false;
      return intersects(fr, el.getBoundingClientRect());
    });
    body.classList.toggle("mf-fab-avoid", hit);
  }

  function scheduleFab() {
    if (fabRaf) return;
    fabRaf = requestAnimationFrame(function () {
      fabRaf = 0;
      checkFabAvoid();
    });
  }

  function overlayOpen() {
    if (body.classList.contains("nav-open")) return true;
    if (body.classList.contains("sy-drawer-open") || body.classList.contains("sy-live-chat")) return true;
    var panel = document.getElementById("hd-search-panel");
    if (panel && panel.classList.contains("is-open")) return true;
    var details = document.getElementById("st-alert-details");
    if (details && !details.hasAttribute("hidden")) return true;
    var map = document.getElementById("mf-map");
    if (map && map.classList.contains("mf-map-expanded")) return true;
    var ae = document.activeElement;
    if (ae && ae.closest && ae.closest(".site-hd")) return true;
    return false;
  }

  function setCompact(on) {
    compact = !!on;
    body.classList.toggle("mf-compact", compact);
  }

  function onScrollChrome() {
    if (!mqMobile.matches) {
      setCompact(false);
      return;
    }
    if (overlayOpen()) return;
    var y = window.pageYOffset || 0;
    var dy = y - lastY;
    lastY = y;
    if (Math.abs(dy) < 4) return;
    if (y <= 24) {
      accDown = 0;
      accUp = 0;
      setCompact(false);
      return;
    }
    if (dy > 0) {
      accUp = 0;
      accDown += dy;
      if (y > 120 && accDown >= 12) setCompact(true);
    } else {
      accDown = 0;
      accUp += -dy;
      if (accUp >= 24) setCompact(false);
    }
  }

  function closeMenu(restore) {
    body.classList.remove("nav-open");
    var burger = $(".hd-burger");
    if (burger) burger.setAttribute("aria-expanded", "false");
    if (restore && burger) {
      try { burger.focus({ preventScroll: true }); } catch (e) { burger.focus(); }
    }
  }

  function closeSearch(restore) {
    var panel = document.getElementById("hd-search-panel");
    if (panel) panel.classList.remove("is-open");
    $all(".mf-search, .hd-search").forEach(function (btn) {
      btn.setAttribute("aria-expanded", "false");
    });
    if (restore && searchTrigger) {
      try { searchTrigger.focus({ preventScroll: true }); } catch (e) { searchTrigger.focus(); }
    }
  }

  function closeAlert() {
    var details = document.getElementById("st-alert-details");
    var toggle = $(".st-alert-toggle");
    if (details && !details.hasAttribute("hidden")) {
      details.setAttribute("hidden", "");
      if (toggle) {
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Show alert details");
        toggle.textContent = "Details";
      }
    }
  }

  function closeMap() {
    var wrap = document.getElementById("mf-map");
    if (!wrap || !wrap.classList.contains("mf-map-expanded")) return false;
    wrap.classList.remove("mf-map-expanded");
    wrap.removeAttribute("role");
    wrap.removeAttribute("aria-modal");
    $all("[data-mf-inert]").forEach(function (el) {
      el.removeAttribute("inert");
      el.removeAttribute("data-mf-inert");
    });
    document.documentElement.style.overflow = "";
    var btn = wrap.querySelector(".mf-map-full");
    if (btn) {
      btn.textContent = "Full screen";
      try { btn.focus({ preventScroll: true }); } catch (e) { btn.focus(); }
    }
    return true;
  }

  function wireBurger() {
    var burger = $(".hd-burger");
    if (!burger || burger.getAttribute("data-mf-wired") === "1") return;
    burger.setAttribute("data-mf-wired", "1");
    burger.setAttribute("aria-controls", "mf-site-nav");
    burger.addEventListener("click", function () {
      var open = !body.classList.contains("nav-open");
      closeSearch(false);
      closeAlert();
      body.classList.toggle("nav-open", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    var nav = document.querySelector(".hd-nav");
    if (nav) {
      nav.id = "mf-site-nav";
      nav.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest("a");
        if (a) closeMenu(false);
      });
    }
  }

  function mfRoot() {
    var tag = document.querySelector('script[src*="js/mobile-fixes.js"]');
    var src = tag ? (tag.getAttribute("src") || "") : "";
    var i = src.indexOf("js/mobile-fixes.js");
    return i > 0 ? src.slice(0, i) : "";
  }

  function ensureSearchPanel() {
    var panel = document.getElementById("hd-search-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "hd-search-panel";
      panel.className = "hd-search-panel";
      panel.innerHTML =
        '<form role="search" action="' + mfRoot() + 'directory/">' +
        '<label class="sr" for="hd-q">Search the directory</label>' +
        '<input id="hd-q" name="q" type="search" placeholder="Business name or activity" autocomplete="off">' +
        '<button type="submit">Search</button></form>';
      var hd = document.querySelector("header.site-hd");
      var nav = document.querySelector(".hd-nav");
      if (mqMobile.matches && hd) hd.appendChild(panel);
      else if (nav) nav.appendChild(panel);
      else if (hd) hd.appendChild(panel);
      else document.body.appendChild(panel);
    }
    var host = document.querySelector("header.site-hd");
    if (panel && host && mqMobile.matches && panel.parentNode !== host) host.appendChild(panel);
    return panel;
  }

  function toggleSearch(trigger) {
    searchTrigger = trigger || $(".mf-search") || $(".hd-search");
    var pageSearch = document.getElementById("q");
    if (pageSearch && body.classList.contains("dir-page")) {
      closeMenu(false);
      closeAlert();
      closeSearch(false);
      pageSearch.scrollIntoView({ block: "center", behavior: "smooth" });
      try { pageSearch.focus({ preventScroll: true }); } catch (e) { pageSearch.focus(); }
      return;
    }
    closeMenu(false);
    closeAlert();
    var panel = ensureSearchPanel();
    if (!panel) return;
    var open = !panel.classList.contains("is-open");
    panel.classList.toggle("is-open", open);
    $all(".mf-search, .hd-search").forEach(function (btn) {
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    if (open) {
      var input = panel.querySelector("input");
      if (input) {
        try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
      }
    }
  }

  window.SLI = window.SLI || {};
  window.SLI.toggleSearch = toggleSearch;
  window.SLI.mfPlace = mfPlace;
  window.SLI.syncChrome = syncChrome;

  function wireSearchButtons() {
    $all(".mf-search").forEach(function (btn) {
      if (btn.getAttribute("data-mf-wired") === "1") return;
      btn.setAttribute("data-mf-wired", "1");
      btn.addEventListener("click", function () { toggleSearch(btn); });
    });
  }

  function onKey(e) {
    if (e.key !== "Escape") return;
    var map = document.getElementById("mf-map");
    if (map && map.classList.contains("mf-map-expanded")) {
      e.preventDefault();
      e.stopPropagation();
      closeMap();
      return;
    }
    var drawer = document.getElementById("sy-drawer");
    if ((drawer && !drawer.hidden) || body.classList.contains("sy-drawer-open") || body.classList.contains("sy-live-chat")) return;
    var panel = document.getElementById("hd-search-panel");
    if (panel && panel.classList.contains("is-open")) {
      e.preventDefault();
      e.stopPropagation();
      closeSearch(true);
      return;
    }
    if (body.classList.contains("nav-open")) {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
      return;
    }
    var details = document.getElementById("st-alert-details");
    if (details && !details.hasAttribute("hidden")) {
      e.preventDefault();
      e.stopPropagation();
      closeAlert();
      var toggle = $(".st-alert-toggle");
      if (toggle) {
        try { toggle.focus({ preventScroll: true }); } catch (err) { toggle.focus(); }
      }
    }
  }

  function onDocClick(e) {
    var t = e.target;
    if (body.classList.contains("nav-open")) {
      if (!(t.closest && (t.closest(".hd-nav") || t.closest(".hd-burger")))) closeMenu(false);
    }
    var panel = document.getElementById("hd-search-panel");
    if (panel && panel.classList.contains("is-open")) {
      if (!(t.closest && (t.closest("#hd-search-panel") || t.closest(".mf-search") || t.closest(".hd-search")))) closeSearch(false);
    }
    var details = document.getElementById("st-alert-details");
    if (details && !details.hasAttribute("hidden")) {
      if (!(t.closest && t.closest(".slot-alert"))) closeAlert();
    }
  }

  function layoutMoves() {
    if (!mqMobile.matches) {
      mfRestoreAll();
      var promo = document.getElementById("mf-home-promos");
      var bookH = document.getElementById("book");
      if (promo && bookH && bookH.parentNode) bookH.parentNode.insertBefore(promo, bookH);
      return;
    }
    var homeBook = document.getElementById("mf-home-booking");
    var book = document.getElementById("book");
    var tours = document.getElementById("book-tours");
    if (homeBook && book) mfPlace(book, homeBook);
    if (homeBook && tours) mfPlace(tours, homeBook);
    var promo = document.getElementById("mf-home-promos");
    if (homeBook && promo) mfPlace(promo, homeBook, homeBook.firstChild);

    var headerAd = document.querySelector(".site-hd .ad-lb-slot.header-ad") || document.querySelector(".mf-ad-target .header-ad, li.mf-news-ad .header-ad");
    if (headerAd && body.classList.contains("has-header-ad")) {
      if (document.querySelector("ol.news-list")) {
        placeNewsAd(headerAd);
      } else {
        var target = $(".mf-ad-target");
        if (target) mfPlace(headerAd, target);
      }
    }

    if (body.classList.contains("dir-page") && document.querySelector(".hero-grid")) {
      var form = document.querySelector("form.search.s4");
      var h1 = document.querySelector(".hero-grid h1");
      if (form && h1 && h1.parentNode) mfPlace(form, h1.parentNode, h1.nextSibling);
      var region = document.querySelector("nav.region-bar");
      var hero = document.querySelector("section.hero");
      if (region && hero && hero.parentNode) mfPlace(region, hero.parentNode, hero.nextSibling);
    }
    ensureSearchPanel();
  }

  function placeNewsAd(ad) {
    var list = document.querySelector("ol.news-list");
    if (!list) return;
    var slot = list.querySelector("li.mf-news-ad");
    if (!slot) {
      slot = document.createElement("li");
      slot.className = "mf-news-ad";
      slot.setAttribute("aria-hidden", "false");
    }
    var visibleStories = $all("li:not(.mf-news-ad)", list).filter(function (li) { return !li.hidden; });
    var anchor = visibleStories[2] || visibleStories[visibleStories.length - 1];
    if (anchor && anchor.nextSibling) list.insertBefore(slot, anchor.nextSibling);
    else list.appendChild(slot);
    mfPlace(ad, slot);
  }

  function upgradeHomeBooking() {
    var list = document.querySelector("#book-tours .book-tour-list");
    if (!list) return;
    $all("li", list).forEach(function (li) {
      if (li.getAttribute("data-mf-upgraded") === "1") return;
      var a = li.querySelector("a");
      if (!a) return;
      var title = (a.textContent || "").replace(/\s+/g, " ").trim();
      var href = a.getAttribute("href");
      li.innerHTML = "";
      var t = document.createElement("div");
      t.className = "mf-booking-title";
      t.textContent = title;
      var note = document.createElement("span");
      note.className = "partner-note";
      note.textContent = "Partner link";
      var cta = document.createElement("a");
      cta.className = "mf-cta";
      cta.href = href;
      cta.target = "_blank";
      cta.rel = "noopener sponsored";
      cta.textContent = "Check availability and book";
      cta.setAttribute("aria-label", "Check availability and book: " + title);
      li.appendChild(t);
      li.appendChild(note);
      li.appendChild(cta);
      li.setAttribute("data-mf-upgraded", "1");
    });
    var browse = document.querySelector("a.book-browse");
    if (browse && browse.getAttribute("data-mf-upgraded") !== "1") {
      browse.textContent = "Browse 1,750+ tours";
      browse.rel = "noopener sponsored";
      var note = document.createElement("span");
      note.className = "partner-note";
      note.textContent = "Partner link";
      if (browse.parentNode) browse.parentNode.insertBefore(note, browse.nextSibling);
      browse.setAttribute("data-mf-upgraded", "1");
    }
  }

  function newsItems() {
    return $all("ol.news-list > li").filter(function (li) { return !li.classList.contains("mf-news-ad"); });
  }

  function matchesNews(li) {
    var cat = li.getAttribute("data-mf-category") || "";
    var regions = (li.getAttribute("data-mf-regions") || "").split(/\s+/).filter(Boolean);
    if (newsState.category && cat !== newsState.category) return false;
    if (newsState.region) {
      if (regions.indexOf("all") !== -1) return true;
      if (regions.indexOf(newsState.region) === -1) return false;
    }
    return true;
  }

  function applyNews() {
    var list = document.querySelector("ol.news-list");
    if (!list) return;
    var items = newsItems();
    var matched = items.filter(matchesNews);
    items.forEach(function (li) { li.hidden = true; });
    matched.forEach(function (li, i) { li.hidden = i >= newsState.show; });
    var more = document.getElementById("mf-news-more");
    if (more) more.hidden = newsState.show >= matched.length;
    var status = document.getElementById("mf-news-status");
    var empty = document.querySelector(".mf-news-empty");
    if (!matched.length) {
      if (status) status.textContent = "No stories match these filters.";
      if (empty) empty.hidden = false;
    } else {
      if (status) status.textContent = "Showing " + Math.min(newsState.show, matched.length) + " of " + matched.length + " stories";
      if (empty) empty.hidden = true;
    }
    var ad = document.querySelector(".mf-ad-target .header-ad, li.mf-news-ad .header-ad, .site-hd .header-ad");
    if (ad && mqMobile.matches) placeNewsAd(ad);
    writeNewsUrl();
  }

  function writeNewsUrl() {
    if (!document.querySelector("ol.news-list")) return;
    try {
      var u = new URL(location.href);
      if (newsState.category) u.searchParams.set("category", newsState.category); else u.searchParams.delete("category");
      if (newsState.region) u.searchParams.set("region", newsState.region); else u.searchParams.delete("region");
      if (newsState.show && newsState.show !== 12) u.searchParams.set("show", String(newsState.show)); else u.searchParams.delete("show");
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  function readNewsUrl() {
    try {
      var q = new URLSearchParams(location.search);
      newsState.category = q.get("category") || "";
      newsState.region = q.get("region") || "";
      newsState.show = Math.max(12, parseInt(q.get("show") || "12", 10) || 12);
    } catch (e) {}
    var cat = document.getElementById("mf-news-category");
    var reg = document.getElementById("mf-news-region");
    if (cat) cat.value = newsState.category;
    if (reg) reg.value = newsState.region;
  }

  function wireNews() {
    var list = document.querySelector("ol.news-list");
    if (!list) return;
    var controls = document.querySelector(".mf-news-controls");
    if (controls) controls.hidden = false;
    readNewsUrl();
    applyNews();
    var cat = document.getElementById("mf-news-category");
    var reg = document.getElementById("mf-news-region");
    if (cat) cat.addEventListener("change", function () {
      newsState.category = cat.value;
      newsState.show = 12;
      applyNews();
    });
    if (reg) reg.addEventListener("change", function () {
      newsState.region = reg.value;
      newsState.show = 12;
      applyNews();
    });
    var more = document.getElementById("mf-news-more");
    if (more) more.addEventListener("click", function () {
      var before = newsState.show;
      newsState.show += 12;
      applyNews();
      var matched = newsItems().filter(matchesNews);
      var first = matched[before];
      var link = first && first.querySelector("a");
      if (link) {
        try { link.focus({ preventScroll: true }); } catch (e) { link.focus(); }
      }
    });
    var clear = document.querySelector(".mf-news-clear");
    if (clear) clear.addEventListener("click", function () {
      newsState.category = "";
      newsState.region = "";
      newsState.show = 12;
      if (cat) cat.value = "";
      if (reg) reg.value = "";
      applyNews();
    });
    window.addEventListener("popstate", function () {
      readNewsUrl();
      applyNews();
    });
  }

  function expireCopy() {
    var today = icelandToday();
    $all("[data-mf-tour-copy]").forEach(function (el) {
      var until = el.getAttribute("data-mf-valid-through") || "";
      var evergreen = el.getAttribute("data-mf-evergreen") || "";
      if (until && evergreen && today > until) el.textContent = evergreen;
    });
  }

  function scheduleMidnight() {
    expireCopy();
    var now = new Date();
    var fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Atlantic/Reykjavik", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    var parts = fmt.formatToParts(now);
    var h = 0, m = 0, s = 0;
    parts.forEach(function (p) {
      if (p.type === "hour") h = Number(p.value);
      if (p.type === "minute") m = Number(p.value);
      if (p.type === "second") s = Number(p.value);
    });
    var ms = ((24 - h) * 3600 - m * 60 - s) * 1000 + 1500;
    setTimeout(function () {
      expireCopy();
      scheduleMidnight();
    }, Math.max(ms, 1500));
  }

  function moveAiNotes() {
    var notes = $all("p.byline-note");
    if (!notes.length) return;
    var keep = notes[0];
    notes.slice(1).forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    var article = document.querySelector("main article.article, article.article");
    var sources = document.querySelector(".story-sources");
    if (sources && sources.parentNode) sources.parentNode.insertBefore(keep, sources.nextSibling);
    else if (article) article.appendChild(keep);
    else {
      var main = document.querySelector("main.sheet, main");
      if (main) main.appendChild(keep);
    }
  }

  function insertAdTargets() {
    if ($(".mf-ad-target") || $("li.mf-news-ad")) return;
    if (!body.classList.contains("has-header-ad")) return;
    var target = document.createElement("div");
    target.className = "mf-ad-target";
    if (document.querySelector("ol.news-list")) return;
    var month = document.querySelector(".cal-month");
    if (month && month.parentNode) {
      month.parentNode.insertBefore(target, month.nextSibling);
      return;
    }
    var h2s = $all("main article.article h2, main h2");
    if (document.body.contains(document.querySelector("h1")) && /Practical/.test(document.title) && h2s[1]) {
      h2s[1].parentNode.insertBefore(target, h2s[1]);
      return;
    }
    var umf = $all("h2").filter(function (h) { return /Umfer/.test(h.textContent || ""); })[0];
    if (umf && umf.parentNode) {
      umf.parentNode.insertBefore(target, umf);
      return;
    }
    var article = document.querySelector("main article.article");
    if (article) {
      var paras = $all(":scope > p", article).filter(function (p) {
        return !p.classList.contains("kicker") && !p.classList.contains("dek") && !p.classList.contains("byline") && !p.classList.contains("byline-note");
      });
      if (paras[2] && paras[2].parentNode) paras[2].parentNode.insertBefore(target, paras[2].nextSibling);
      else article.appendChild(target);
    }
  }

  function wireTourChat() {
    document.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("[data-mf-tour-chat]");
      if (!btn) return;
      e.preventDefault();
      if (window.SLI && typeof window.SLI.openChat === "function") {
        window.SLI.openChat("Suggest a tour for me. What tours would you recommend for my trip?");
      }
    });
  }

  function observeChrome() {
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { syncChrome(); });
      ["thumb-nav", "sli-consent", "sylvia-bar"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) ro.observe(el);
      });
    }
    if (window.MutationObserver) {
      var observing = false;
      var mo = new MutationObserver(function () {
        if (observing) return;
        observing = true;
        try {
          syncChrome();
          wireBurger();
          var fab = document.getElementById("sylvia-bar");
          if (fab) fab.classList.add("sylvia-fab");
        } finally {
          observing = false;
        }
      });
      mo.observe(body, { childList: true, attributes: true, attributeFilter: ["class"] });
    }
  }

  function boot() {
    setMobileClass();
    wireBurger();
    wireSearchButtons();
    insertAdTargets();
    layoutMoves();
    upgradeHomeBooking();
    wireNews();
    moveAiNotes();
    expireCopy();
    scheduleMidnight();
    wireTourChat();
    observeChrome();
    syncChrome();
    var fab = document.getElementById("sylvia-bar");
    if (fab) fab.classList.add("sylvia-fab");
  }

  document.addEventListener("keydown", onKey, true);
  document.addEventListener("click", onDocClick);
  window.addEventListener("scroll", function () {
    if (chromeRaf) return;
    chromeRaf = requestAnimationFrame(function () {
      chromeRaf = 0;
      onScrollChrome();
      scheduleFab();
    });
  }, { passive: true });
  window.addEventListener("resize", function () {
    setMobileClass();
    layoutMoves();
    syncChrome();
  });
  window.addEventListener("orientationchange", syncChrome);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", syncChrome);
    window.visualViewport.addEventListener("scroll", syncChrome);
  }
  window.addEventListener("pageshow", expireCopy);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) expireCopy();
  });
  if (mqMobile.addEventListener) mqMobile.addEventListener("change", function () {
    setMobileClass();
    layoutMoves();
    syncChrome();
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
