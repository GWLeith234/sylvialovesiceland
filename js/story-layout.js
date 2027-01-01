/* Iceland365 story pages only (body.story-page). Builds every ad slot to Kit's SooToday
   baseline (SOOTODAY-BASELINE.md section 5, plus Kit KQA-9 r2c list):
   - phone (<=727): one 320x100 above the headline, inline 300x250 after body paragraphs
     5, 10, 15, 20, 24, 29 (or one at the end of a short body), 320x100 footer slot
     (<=767), now in flow after the first body paragraph (no sticky), no rail ads
   - tablet (728 to 990): one 728x90 billboard, inline 300x250, no rail ads, no anchor (768+)
   - 991 to 1049: 728x90 billboard plus right rail
   - desktop (1050+): no leaderboard, right rail only (300x600, 300x250), page skin
   - wallpaper and the top rail big box (300x600) are always one advertiser (a pair); every other
     unit is a different advertiser from that pair
   - never the same advertiser twice on screen (except that pair): units are assigned distinct advertisers, and
     the sticky anchor rotates away from any advertiser that is in view (or holds until free)
   Also: 60px masthead (111px with nav row on desktop) that hides on scroll down at <990,
   hamburger for the nav at 990 and below. No copy is written or changed here. */
(function () {
  var body = document.body;
  if (!body || !body.classList.contains("story-page")) return;
  var API = { tick: 0, house: [], skin: "evolvedpros" };

  /* ---------- creative candidates ---------- */
  var ADV = { 1: "evx", 6: "evx", 2: "transcend", 3: "evolvedpros" };
  /* True 728x90 files (EP Media set, copied into img/house/). Ad 2 has none: it stays out of 728x90. */
  var BB = {
    1: "img/house/ad-1-evx-ai-workforce-728x90.png",
    3: "img/house/ad-3-evolved-pros-podcast-728x90.png",
    6: "img/house/ad-6-audience-reach-728x90.png"
  };
  var cands = [];
  function loadCands() {
  API = window.SLI_ADS || API;
  cands = [];
  (API.house || []).forEach(function (a) {
    var img = {};
    Object.keys(a.img || {}).forEach(function (k) { img[k] = a.img[k]; });
    if (BB[a.n]) img["728x90"] = BB[a.n];
    /* Kit KQA-9 ad-fix item 1: the Transcend 320x100 has no FDA line, so it is not served (phone top or
       sticky) until a 320x100 with a legible "Ibogaine is not an FDA-approved medication." exists. */
    if (a.n === 2) delete img["320x100"];
    /* Kit KQA-9 ad-fix item 2: the ad 6 300x250 names streaming services; held off Iceland365 until George
       decides. Its 728x90 and 320x100 stay. */
    if (a.n === 6) delete img["300x250"];
    var size = img["300x250"] ? "300x250" : "";
    cands.push({
      key: "house" + a.n, adv: ADV[a.n] || ("house" + a.n), name: a.line || a.name,
      hrefTpl: String(a.href || ""), img: img
    });
  });
  /* Kit KQA-9 ad-fix item 3: partners keep their 300x250 slots only; no partner wallpaper or 300x600 pair. */
  cands.push({ key: "flora201", adv: "flora", name: "201 Hotel", hrefTpl: "https://201hotel.is/",
    img: { "300x250": "img/hotel201-ad-box.jpg" } });
  cands.push({ key: "heli", adv: "heli", name: "Norðurflug", hrefTpl: "https://www.helicopter.is/",
    img: { "300x250": "img/heli-ad-box.jpg" } });
  tick = API.tick || 0;
  }
  var tick = 0;

  function pick(size, avoid, off) {
    var n = cands.length, i, c;
    for (i = 0; i < n; i++) {
      c = cands[(tick + (off || 0) + i) % n];
      if (c.img[size] && avoid.indexOf(c.adv) === -1) return c;
    }
    return null;
  }

  function unit(c, size, kind) {
    var a = size.split("x");
    var href = c.hrefTpl.replace("{size}", size);
    var el = document.createElement("aside");
    el.className = "ad-unit sx-ad";
    el.setAttribute("aria-label", "Advertisement");
    el.setAttribute("data-adv", c.adv);
    el.setAttribute("data-key", c.key);
    el.setAttribute("data-size", size);
    el.setAttribute("data-kind", kind);
    el.innerHTML = '<span class="ad-lbl">Advertisement</span>' +
      '<a target="_blank" rel="noopener"><img width="' + a[0] + '" height="' + a[1] + '" alt=""></a>';
    var link = el.querySelector("a");
    link.setAttribute("href", href);
    link.setAttribute("aria-label", "Advertisement: " + c.name);
    el.querySelector("img").setAttribute("src", c.img[size]);
    el.querySelector("img").setAttribute("alt", c.name);
    return el;
  }

  /* ---------- modes ---------- */
  function mode() {
    var w = window.innerWidth;
    if (w <= 727) return "phone";
    if (w <= 990) return "tablet";
    if (w <= 1049) return "mid";
    return "desktop";
  }

  function fill(slot, c, size, kind) {
    if (!slot) return;
    slot.innerHTML = "";
    if (c) slot.appendChild(unit(c, size, kind));
  }

  var curMode = "";
  function build() {
    var m = mode();
    curMode = m;
    Array.prototype.forEach.call(document.querySelectorAll(".sx-inline"), function (n) { n.parentNode.removeChild(n); });
    var top = document.querySelector('[data-sx="top"]');
    var bb = document.querySelector('[data-sx="bb"]');
    var half = document.querySelector('[data-sx="half"]');
    var box = document.querySelector('[data-sx="box"]');
    var foot = document.querySelector('[data-sx="foot"]');
    var used = [];
    var prev = "";
    /* Pair rule (George, Dec 5 10:55 AM CST): wallpaper and the top rail big box (300x600) are the
       same advertiser. Every other unit (the 300x250 square in the rail, inline units, billboard,
       phone unit) is a different advertiser from that pair. The skin and its 300x600 show only at 991+,
       so the pair advertiser is reserved there only. */
    if (m === "mid" || m === "desktop") used.push(API.skin);

    fill(top, null); fill(bb, null); fill(half, null);
    if (!body.hasAttribute("data-sva-page")) fill(box, null);
    if (bb) bb.classList.remove("sx-bb-empty");
    if (m === "phone") {
      var t = pick("320x100", used, 0);
      fill(top, t, "320x100", "top");
      if (t) { used.push(t.adv); prev = t.adv; }
    } else {
      var b = pick("728x90", used, 0);
      fill(bb, b, "728x90", "bb");
      if (bb && !b) bb.classList.add("sx-bb-empty");
      if (b) { used.push(b.adv); prev = b.adv; }
    }
    if (m === "mid" || m === "desktop") {
      /* Same advertiser as the wallpaper. The 300x600 is the rail creative, not a second copy of the skin photo. */
      var h = null;
      cands.forEach(function (c) { if (!h && c.adv === API.skin && c.img["300x600"]) h = c; });
      fill(half, h, "300x600", "half");
      if (h) used.push(h.adv);
      if (!body.hasAttribute("data-sva-page")) {
        var x = pick("300x250", used, 2);
        fill(box, x, "300x250", "box");
        if (x) used.push(x.adv);
      }
    }

    /* inline units after body paragraphs 5, 10, 15, 20, 24, 29; one at the end of a short body */
    var art = document.querySelector(".article");
    var paras = art ? art.querySelectorAll(":scope > p:not(.kicker):not(.dek):not(.byline):not(.byline-note):not(.story-note):not(.updated):not(.last-updated):not(.age-note)") : [];
    var spots = [];
    [5, 10, 15, 20, 24, 29].forEach(function (p) { if (p <= paras.length) spots.push(paras[p - 1]); });
    var atEnd = !spots.length && art;
    var railUsed = used.slice(); /* pair advertiser (skin) is always in used */
    var last = prev;
    var count = body.hasAttribute("data-sva-page") ? 0 : (atEnd ? 1 : spots.length);
    for (var i = 0; i < count; i++) {
      var avoid = railUsed.slice();
      if (last) avoid.push(last);
      var c = pick("300x250", avoid, 3 + i) || pick("300x250", [last], 3 + i);
      if (!c) continue;
      var slot = document.createElement("div");
      slot.className = "sx-slot sx-inline";
      slot.setAttribute("data-sx", "inline");
      slot.appendChild(unit(c, "300x250", "inline"));
      if (atEnd) {
        var src = art.querySelector(".story-sources");
        if (src) art.insertBefore(slot, src); else art.appendChild(slot);
      } else {
        spots[i].parentNode.insertBefore(slot, spots[i].nextSibling);
      }
      last = c.adv;
    }
    buildFoot(foot);
    placePartnerAds();
  }

  function isPartnerArticle() {
    var kicker = document.querySelector(".article .kicker");
    return !!(kicker && /^Our desk's pick/.test((kicker.textContent || "").trim()) && document.querySelector('.article a[href*="gilsi.tourdesk.is"]'));
  }

  function bodyParas(art) {
    return art ? art.querySelectorAll(":scope > p:not(.kicker):not(.dek):not(.byline):not(.byline-note):not(.story-note):not(.updated):not(.last-updated):not(.age-note)") : [];
  }

  function placePartnerAds() {
    if (window.innerWidth > 990) return;
    var art = document.querySelector(".article");
    if (!art) return;
    var booking = art.querySelector(".mf-booking");
    var sources = art.querySelector(".story-sources");
    var paras = bodyParas(art);
    if (isPartnerArticle() && booking) {
      var inline = art.querySelector(".sx-inline");
      if (inline && sources) {
        sources.parentNode.insertBefore(inline, sources.nextSibling);
        inline.style.marginTop = "24px";
        inline.style.marginBottom = "24px";
      }
      var top = document.querySelector('[data-sx="top"]');
      if (top && paras[2]) paras[2].parentNode.insertBefore(top, paras[2].nextSibling);
      var foot = document.querySelector('[data-sx="foot"]');
      var grid = document.querySelector(".article-grid");
      if (foot && grid && grid.parentNode) grid.parentNode.insertBefore(foot, grid.nextSibling);
    } else {
      var topAd = document.querySelector('[data-sx="top"]');
      var bb = document.querySelector('[data-sx="bb"]');
      if (topAd && paras[2]) paras[2].parentNode.insertBefore(topAd, paras[2].nextSibling);
      if (bb && paras[2] && window.innerWidth <= 990) paras[2].parentNode.insertBefore(bb, paras[2].nextSibling);
    }
  }

  /* ---------- phone footer slot (in flow; the Ask Sylvia bar owns the sticky bottom position) ---------- */
  function usedAdvs() {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll(".sx-ad"), function (el) {
      if (el.getAttribute("data-kind") === "foot") return;
      if (getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0) out.push(el.getAttribute("data-adv"));
    });
    if (mode() === "desktop") out.push(API.skin);
    return out;
  }
  function buildFoot(foot) {
    if (!foot) return;
    foot.innerHTML = "";
    /* same 320x100 unit as before, now right after the first body paragraph, from an advertiser no other unit on the page holds */
    var art = document.querySelector(".article");
    var first = art ? art.querySelector(":scope > p:not(.kicker):not(.dek):not(.byline):not(.byline-note):not(.story-note):not(.updated):not(.last-updated):not(.age-note)") : null;
    if (first && first.nextSibling !== foot && first.parentNode) first.parentNode.insertBefore(foot, first.nextSibling);
    if (first) first.classList.add("sx-foot-done"); /* ends the CSS space reserved for this unit (css/story-card.css) */
    var c = pick("320x100", usedAdvs(), 0);
    var u = c ? unit(c, "320x100", "foot") : null;
    if (u) foot.appendChild(u);
  }

  /* ---------- masthead: hamburger at 990 and below, hides on scroll down ---------- */
  function masthead() {
    if (body.classList.contains("mf")) {
      var navMf = document.querySelector(".hd-nav");
      if (navMf) navMf.id = "mf-site-nav";
      return;
    }
    var inner = document.querySelector(".hd-bar .inner");
    if (inner && !inner.querySelector(".hd-burger")) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hd-burger";
      b.setAttribute("aria-label", "Menu");
      b.setAttribute("aria-expanded", "false");
      b.setAttribute("aria-controls", "story-nav");
      b.innerHTML = "<span></span><span></span><span></span>";
      b.addEventListener("click", function () {
        var open = !body.classList.contains("nav-open");
        body.classList.toggle("nav-open", open);
        b.setAttribute("aria-expanded", open ? "true" : "false");
      });
      inner.insertBefore(b, inner.firstChild);
    }
    var nav = document.querySelector(".hd-nav");
    if (nav) nav.id = "story-nav";
  }

  var lastY = window.pageYOffset || 0;
  function onScroll() {
    var y = window.pageYOffset || 0;
    if (window.innerWidth <= 990) {
      if (body.classList.contains("mf")) {
        body.classList.remove("hd-away");
      } else if (y > lastY + 4 && y > 80) { body.classList.add("hd-away"); body.classList.remove("nav-open"); }
      else if (y < lastY - 4 || y <= 80) body.classList.remove("hd-away");
    } else {
      body.classList.remove("hd-away", "nav-open");
    }
    lastY = y;
  }

  var raf = 0;
  function sched() {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; onScroll(); });
  }

  function init() {
    loadCands();
    masthead();
    build();
    window.addEventListener("scroll", sched, { passive: true });
    window.addEventListener("resize", function () {
      if (mode() !== curMode) build(); else sched();
    });
    window.SLI_STORY = { build: build, usedAdvs: usedAdvs };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
