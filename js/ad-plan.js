/* Homepage ad plan (preview, Kit KQA-11 / SOOTODAY-BASELINE section 5 and 5a). v5: Kit KQA-11 round 2.
   Runs only when <body data-ad-plan> is set; js/ads.js stands down on that page. The homepage uses data-ad-plan="v6";
   the 21 non-home, non-story pages use data-ad-plan="page" (css/page-ads.css) for the same template (Kit FIX 2).
   Rules: wallpaper and the top rail 300x600 are one advertiser (the pair). Every other visible unit is a
   different advertiser from the pair and from each other. Advertiser groups (field g):
     EvolveX360 = house ads 1, 5 and 6; Flóra Collection = Flóra Hotels and 201 Hotel (201 is a Flóra hotel);
     Norðurflug = helicopter.is; Evolved Pros; Transcend Clinic.
   Wallpaper: only rebuilt house art (img.wall). Partners (Flóra Collection, Norðurflug) stay in the 300x250
   rail and inline slots until their wallpaper art is rebuilt to the gutter.
   Book today cards (.gold[data-adv]) are sponsored partner placements: a card is hidden when its advertiser
   holds any unit in the plan, so no screen shows one advertiser twice.
   1050+: no leaderboard, wallpaper + rail. 768 to 1049: one 728x90, no rail, no sticky. Under 768: one 300x120
   above the headline, 320x100 footer slot in flow (no sticky). OzCast and Foundation are not in this rotation.
   No EvolveX360 unit with client logos is used (ad 1 300x600 and every 970x250 are left out). Ad 6 300x250 (names
   streaming services) is held for George and has no entry here, so no plan can serve it (Kit KQA-11 v5 item 1).
   The static index.html markup equals plan 0 so the no-JS page follows the same rules. */
(function () {
  var body = document.body;
  if (!body || !body.hasAttribute("data-ad-plan")) return;
  /* CLS: css/page-ads.css holds the unit's space on the first body paragraph (.sx-foot-done ends it); every path below releases it */
  function release() { body.classList.add("sx-foot-done"); }
  var H = "img/house/";
  var C = {
    EVX1: { g: "EvolveX360", href: "https://www.evolvex360.com/al-solutions/", line: "EvolveX360 AI Workforce",
      img: { "300x250": H + "ad-1-evx-ai-workforce-300x250.png", "728x90": H + "ad-1-evx-ai-workforce-728x90.png", "300x120": H + "ad-1-evx-ai-workforce-300x120.png", "320x100": H + "ad-1-evx-ai-workforce-320x100.png" } },
    EVX6: { g: "EvolveX360", href: "https://www.evolvex360.com/digital-advertising/", line: "Reach audiences in London, New York, Toronto, Denver and Chicago",
      img: { "728x90": H + "ad-6-audience-reach-728x90.png", "300x120": H + "ad-6-audience-reach-300x120.png", "320x100": H + "ad-6-audience-reach-320x100.png" } },
    EP3: { g: "Evolved Pros", href: "https://www.evolvedpros.com/podcast", line: "Evolved Pros podcast",
      img: { "300x600": H + "ad-3-evolved-pros-podcast-300x600.png", "300x250": H + "ad-3-evolved-pros-podcast-300x250.png", "728x90": H + "ad-3-evolved-pros-podcast-728x90.png", "300x120": H + "ad-3-evolved-pros-podcast-300x120.png", "320x100": H + "ad-3-evolved-pros-podcast-320x100.png", wall: H + "ad-3-evolved-pros-podcast-1920x1200.png" } },
    TR2: { g: "Transcend Clinic", href: "https://transcendibogaine.com/?utm_source=iceland365&utm_medium=display&utm_campaign=house-ads-2026-12&utm_content=ad-2-{size}", line: "Transcend Clinic: talk to our intake team",
      img: { "300x600": H + "ad-2-transcend-intake-300x600.png", "300x250": H + "ad-2-transcend-intake-300x250.png", "728x90": H + "ad-2-transcend-intake-728x90.png", "300x120": H + "ad-2-transcend-intake-300x120.png", wall: H + "ad-2-transcend-intake-1920x1200.png" } },
    H201: { g: "Flóra Collection", href: "https://201hotel.is/", line: "201 Hotel",
      img: { "300x600": "img/hotel201-ad-half.jpg", "300x250": "img/hotel201-ad-box.jpg" } },
    HELI: { g: "Norðurflug", href: "https://www.helicopter.is/", line: "Visit helicopter.is",
      img: { "300x600": "img/heli-ad-half.jpg", "300x250": "img/heli-ad-box.jpg" } }
  };
  /* wall + half = pair (house art only); box = BottomBlock; feed = HP BigBox (all widths); t728 tablet; ptop phone;foot phone, in flow (no longer sticky) */
  /* Per width, visible units: 1050+ wall, half, box, feed; 768 to 1049 feed, t728; under 768 ptop, feed, foot.
     Plus whichever Book today card is not held by an advertiser in the plan. */
  var PLANS = [
    { wall: "EP3", half: "EP3", box: "H201", feed: "TR2", t728: "EVX1", ptop: "EVX1", foot: "EP3" },
    { wall: "EP3", half: "EP3", box: "HELI", feed: "EVX1", t728: "TR2", ptop: "TR2", foot: "EP3" },
    { wall: "TR2", half: "TR2", box: "H201", feed: "EVX1", t728: "TR2", ptop: "TR2", foot: "EP3" },
    { wall: "EP3", half: "EP3", box: "TR2", feed: "HELI", t728: "EVX6", ptop: "EVX1", foot: "EP3" },
    { wall: "TR2", half: "TR2", box: "EVX1", feed: "EP3", t728: "EVX6", ptop: "TR2", foot: "EVX6" }
  ];
  function pick() {
    var m = /[?&]plan=(\d+)/.exec(location.search);
    if (m) return PLANS[parseInt(m[1], 10) % PLANS.length];
    var n = 0;
    try { n = parseInt(sessionStorage.getItem("sli_ad_tick") || "0", 10) || 0; sessionStorage.setItem("sli_ad_tick", String(n + 1)); } catch (e) {}
    return PLANS[n % PLANS.length];
  }
  function anchor(id, size) {
    var c = C[id], wh = size.split("x");
    var href = String(c.href || "").replace("{size}", size);
    return '<a class="ap-a" href="' + href + '" target="_blank" rel="noopener" data-adv="' + c.g + '" data-cre="' + id + '" aria-label="Advertisement: ' + c.line + '">' +
      '<img src="' + c.img[size] + '" width="' + wh[0] + '" height="' + wh[1] + '" alt=""></a>';
  }
  function fill(unit, html, extra) {
    if (!unit) return;
    unit.innerHTML = '<span class="ad-lbl">Advertisement</span>' + html + (extra || "");
    unit.classList.remove("ad-flora", "ad-flora201", "ad-nordurflug", "ad-evx", "ad-house", "ad-baked");
    unit.classList.add("ap-unit");
  }
  var P = pick();
  var PI = PLANS.indexOf(P);
  /* data-ad-exclude (201.html, Kit pre-review 2:23 PM CST): advertisers that already show on the page as partner
     cards never get a unit. Copy the plan, then swap each excluded box, feed, t728, ptop or foot creative for the
     first of TR2, EP3 or EVX1 that has the size and whose advertiser no unit on this page already holds.
     Slots missing from the page do not count. Pages without the attribute keep the plan as is. */
  var EX = (body.getAttribute("data-ad-exclude") || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
  if (EX.length) {
    var Q = {}, k0;
    for (k0 in P) Q[k0] = P[k0];
    var lbEl = document.querySelector(".ad-lb-slot:not(.ad-skin-mobile) .ad-unit");
    var SL = { box: [".rail .ad-box", "300x250"], feed: [".ad-infeed", "300x250"], t728: [lbEl, "728x90"], ptop: [lbEl, "300x120"], foot: [".ad-foot", "320x100"] };
    var here = function (k) { var q = SL[k][0]; return typeof q === "string" ? !!document.querySelector(q) : !!q; };
    var used = {}; used[C[Q.wall].g] = true; used[C[Q.half].g] = true;
    Object.keys(SL).forEach(function (k) { if (here(k) && EX.indexOf(C[Q[k]].g) < 0) used[C[Q[k]].g] = true; });
    Object.keys(SL).forEach(function (k) {
      if (!here(k) || EX.indexOf(C[Q[k]].g) < 0) return;
      var size = SL[k][1], alt = ["TR2", "EP3", "EVX1"].filter(function (id) { return C[id].img[size] && !used[C[id].g]; })[0];
      if (alt) { Q[k] = alt; used[C[alt].g] = true; }
    });
    P = Q;
  }
  body.setAttribute("data-ad-plan-id", String(PI));
  /* wallpaper (pair, 1050+) */
  var hit = document.querySelector(".takeover-hit"), bg = document.querySelector(".takeover-bg");
  body.classList.remove("takeover-flora", "takeover-flora201", "takeover-nordurflug", "takeover-evx", "takeover-heli", "takeover-house");
  var w = C[P.wall];
  if (!(w.img && w.img.wall && w.img["300x600"]) || P.half !== P.wall) { release(); return; } /* house wallpaper pairs only */
  body.classList.add("takeover-house");
  if (bg) {
    bg.setAttribute("data-wall-src", w.img.wall);
    if (typeof window.SLI_PLACE_WALL === "function") window.SLI_PLACE_WALL();
    else bg.style.backgroundImage = "url(" + w.img.wall + ")";
  }
  if (hit) { hit.setAttribute("data-adv", w.g); if (w.href) hit.setAttribute("href", String(w.href).replace("{size}", "1920x1200")); hit.setAttribute("aria-label", "Advertisement: " + (w.line || w.g)); hit.removeAttribute("data-ad"); }
  var marks = document.querySelectorAll(".takeover-mark");
  for (var i = 0; i < marks.length; i++) marks[i].textContent = "Advertisement";
  /* rail */
  fill(document.querySelector(".rail .ad-half"), anchor(P.half, "300x600"));
  if (!body.hasAttribute("data-sva-page")) {
    fill(document.querySelector(".rail .ad-box"), anchor(P.box, "300x250"));
    fill(document.querySelector(".ad-infeed"), anchor(P.feed, "300x250"));
  }
  /* leaderboard: masthead slot on tablet/desktop, static below-lead slot on phone, hidden at 1050+ */
  var lbUnits = document.querySelectorAll(".ad-lb-slot:not(.ad-skin-mobile) .ad-unit");
  var lbHtml = '<span class="ap-t">' + anchor(P.t728, "728x90") + '</span><span class="ap-p">' + anchor(P.ptop, "300x120") + "</span>";
  for (var lbi = 0; lbi < lbUnits.length; lbi++) fill(lbUnits[lbi], lbHtml);
  /* phone footer slot: in flow, not sticky (the Ask Sylvia bar owns the sticky bottom position). Same unit, same creative.
     Home: before the Regions heading, so it is the second unit in the main column after the Latest Story block.
     Article pages: right after the first body paragraph. Other pages keep it where the markup puts it, after the main column. */
  var foot = document.querySelector(".ad-foot");
  fill(foot, anchor(P.foot, "320x100"));
  if (foot) {
    foot.hidden = false;
    var regions = document.getElementById("regions"), art = document.querySelector(".article");
    if (regions && regions.parentNode) regions.parentNode.insertBefore(foot, regions);
    else if (art) {
      var paras = art.querySelectorAll(":scope > p:not(.kicker):not(.dek):not(.byline):not(.byline-note):not(.story-note):not(.updated):not(.last-updated):not(.age-note)");
      var relocated = document.querySelector(".mf-ad-target .header-ad, li.mf-news-ad .header-ad");
      if (relocated && window.innerWidth <= 990) art.appendChild(foot);
      else if (paras.length && paras[0].parentNode) paras[0].parentNode.insertBefore(foot, paras[0].nextSibling);
    }
  }
  release();
  /* Book today: hide a sponsored card when its advertiser holds a unit in this plan */
  /* live: the creative each plan slot shows now (null once collapsed). held (advertisers holding a unit) is always
     rebuilt from it, so a swap or a collapse rolls back by itself and Book today cards follow. */
  var live = {}, held = {};
  ["wall", "half", "box", "feed", "t728", "ptop", "foot"].forEach(function (k) { live[k] = P[k]; });
  function rebuildHeld() { held = {}; for (var k in live) if (live[k]) held[C[live[k]].g] = true; }
  rebuildHeld();
  function cardsFor() {
    var cards = document.querySelectorAll(".gold[data-adv]"), shown = 0;
    for (var j = 0; j < cards.length; j++) {
      var off = !!held[cards[j].getAttribute("data-adv")];
      cards[j].hidden = off; if (!off) shown++;
    }
    var bookHd = document.getElementById("book");
    var bookFallback = document.getElementById("book-fallback");
    if (bookHd) bookHd.hidden = false;
    if (bookFallback) bookFallback.hidden = true;
    if (bookHd && location.hash === "#book") {
      bookHd.scrollIntoView({ block: "start" });
    }
  }
  cardsFor();
  /* Load failure guard (Dec 10, George's iPhone: the in feed 300x250 showed the label over an empty box with a broken
     image icon; Kit FIX round 2). A failed creative in a size shown at this width:
     - 300x600 (.rail .ad-half): never swaps alone. It collapses and the wallpaper it is paired with is dropped too
       (SOOTODAY-BASELINE 5a), so the pair can never split.
     - any other unit: at most one swap, to a same size creative whose advertiser holds no unit and is not in
       body[data-ad-exclude]. If there is none, or the one fallback fails too, the unit collapses with its label
       (the phone leaderboard takes its .ad-lb-slot wrapper with it). A failed image in a size hidden at this width
       is ignored. */
  function hide(el) { if (el) el.style.setProperty("display", "none", "important"); }
  function dropWallpaper() {
    live.wall = null;
    body.classList.remove("takeover-house");
    if (bg) { bg.style.backgroundImage = "none"; hide(bg); }
    hide(hit);
    for (var m = 0; m < marks.length; m++) hide(marks[m]);
  }
  function guard(unit, keyFor) {
    if (!unit) return;
    var swapped = false, done = false;
    function collapse() {
      done = true;
      unit.querySelectorAll("a.ap-a").forEach(function (a2) { var k2 = keyFor(a2); if (k2) live[k2] = null; });
      hide(unit);
      unit.setAttribute("data-ad-failed", "1");
      if (unit.parentNode && unit.parentNode.classList.contains("ad-lb-slot") && unit.classList.contains("ad-lb")) hide(unit.parentNode);
    }
    function onFail(im) {
      if (done || !im || im.tagName !== "IMG") return;
      var a = im.closest("a.ap-a");
      if (!a || !im.getBoundingClientRect().width) return;
      var key = keyFor(a), size = im.getAttribute("width") + "x" + im.getAttribute("height");
      if (key === "half") { collapse(); dropWallpaper(); }
      else if (!swapped && key) {
        swapped = true;
        var block = {}; rebuildHeld();
        for (var g in held) block[g] = true;
        EX.forEach(function (x) { block[x] = true; });
        var alt = Object.keys(C).filter(function (id) { return C[id].img[size] && !block[C[id].g]; })[0];
        if (alt) {
          live[key] = alt;
          var tmp = document.createElement("span");
          tmp.innerHTML = anchor(alt, size);
          var na = tmp.firstChild;
          a.parentNode.replaceChild(na, a);
          check(na);
        } else collapse();
      } else collapse();
      rebuildHeld();
      cardsFor();
    }
    function check(root) {
      var ims = root.tagName === "IMG" ? [root] : root.querySelectorAll("img");
      for (var q = 0; q < ims.length; q++) if (ims[q].complete && ims[q].naturalWidth === 0 && ims[q].getAttribute("src")) onFail(ims[q]);
    }
    unit.addEventListener("error", function (ev) { onFail(ev.target); }, true);
    check(unit); /* a cached failure can resolve before the listener is attached */
  }
  function fixed(k) { return function () { return k; }; }
  guard(document.querySelector(".rail .ad-half"), fixed("half"));
  if (!body.hasAttribute("data-sva-page")) {
    guard(document.querySelector(".rail .ad-box"), fixed("box"));
    guard(document.querySelector(".ad-infeed"), fixed("feed"));
  }
  guard(foot, fixed("foot"));
  for (var lbj = 0; lbj < lbUnits.length; lbj++) {
    guard(lbUnits[lbj], function (a) { return a.closest(".ap-t") ? "t728" : a.closest(".ap-p") ? "ptop" : null; });
  }
})();
