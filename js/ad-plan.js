/* Homepage ad plan (preview, Kit KQA-11 / SOOTODAY-BASELINE section 5 and 5a).
   Runs only when <body data-ad-plan> is set; js/ads.js stands down on that page.
   Rules: wallpaper and the top rail 300x600 are one advertiser (the pair). Every other visible unit is a
   different advertiser from the pair and from each other. EvolveX360 house ads (1 and 6) count as ONE advertiser.
   1050+: no leaderboard, wallpaper + rail. 768 to 1049: one 728x90, no rail, no sticky. Under 768: one 300x120
   above the headline, sticky 320x100 with a close button. OzCast and Foundation are not in this rotation.
   No EvolveX360 unit with client logos is used (ad 1 300x600 and every 970x250 are left out). */
(function () {
  var body = document.body;
  if (!body || !body.hasAttribute("data-ad-plan")) return;
  var H = "img/house/";
  var C = {
    EVX1: { g: "EvolveX360", href: "https://www.evolvex360.com/al-solutions/", line: "EvolveX360 AI Workforce",
      img: { "300x250": H + "ad-1-evx-ai-workforce-300x250.png", "728x90": H + "ad-1-evx-ai-workforce-728x90.png", "300x120": H + "ad-1-evx-ai-workforce-300x120.png", "320x100": H + "ad-1-evx-ai-workforce-320x100.png" } },
    EVX6: { g: "EvolveX360", href: "https://www.evolvex360.com/digital-advertising/", line: "Reach audiences in London, New York, Toronto, Denver and Chicago",
      img: { "300x250": H + "ad-6-audience-reach-300x250.png", "728x90": H + "ad-6-audience-reach-728x90.png", "300x120": H + "ad-6-audience-reach-300x120.png", "320x100": H + "ad-6-audience-reach-320x100.png" } },
    EP3: { g: "Evolved Pros", href: "https://www.evolvedpros.com/podcast", line: "Evolved Pros podcast",
      img: { "300x600": H + "ad-3-evolved-pros-podcast-300x600.png", "300x250": H + "ad-3-evolved-pros-podcast-300x250.png", "728x90": H + "ad-3-evolved-pros-podcast-728x90.png", "300x120": H + "ad-3-evolved-pros-podcast-300x120.png", "320x100": H + "ad-3-evolved-pros-podcast-320x100.png", wall: H + "ad-3-evolved-pros-podcast-1920x1200.png" } },
    TR2: { g: "Transcend Clinic", href: "https://transcendibogaine.com/?utm_source=iceland365&utm_medium=display&utm_campaign=house-ads-2026-12&utm_content=ad-2-{size}", line: "Transcend Clinic: talk to our intake team",
      img: { "300x600": H + "ad-2-transcend-intake-300x600.png", "300x250": H + "ad-2-transcend-intake-300x250.png", "728x90": H + "ad-2-transcend-intake-728x90.png", "300x120": H + "ad-2-transcend-intake-300x120.png", wall: H + "ad-2-transcend-intake-1920x1200.png" } },
    H201: { g: "201 Hotel", href: "https://201hotel.is/", line: "201 Hotel", wallClass: "takeover-flora201",
      img: { "300x600": "img/hotel201-ad-half.jpg", "300x250": "img/hotel201-ad-box.jpg" } },
    HELI: { g: "Norðurflug", href: "https://www.helicopter.is/", line: "Visit helicopter.is", wallClass: "takeover-nordurflug",
      img: { "300x600": "img/heli-ad-half.jpg", "300x250": "img/heli-ad-box.jpg" } },
    FLORA: { g: "Flóra Hotels", wallClass: "takeover-flora", keep: true }
  };
  /* wall + half = pair; box = BottomBlock; feed = HP BigBox (all widths); t728 tablet; ptop phone; foot phone sticky */
  var PLANS = [
    { wall: "FLORA", half: "FLORA", box: "H201", feed: "HELI", t728: "EP3", ptop: "EVX1", foot: "EP3" },
    { wall: "EP3", half: "EP3", box: "H201", feed: "HELI", t728: "EVX1", ptop: "TR2", foot: "EVX1" },
    { wall: "H201", half: "H201", box: "EP3", feed: "HELI", t728: "TR2", ptop: "EVX6", foot: "EP3" },
    { wall: "HELI", half: "HELI", box: "TR2", feed: "H201", t728: "EP3", ptop: "TR2", foot: "EVX1" },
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
  body.setAttribute("data-ad-plan-id", String(PLANS.indexOf(P)));
  /* wallpaper (pair, 1050+) */
  var hit = document.querySelector(".takeover-hit"), bg = document.querySelector(".takeover-bg");
  body.classList.remove("takeover-flora", "takeover-flora201", "takeover-nordurflug", "takeover-evx", "takeover-heli", "takeover-house");
  var w = C[P.wall];
  if (w.img && w.img.wall) { body.classList.add("takeover-house"); if (bg) bg.style.backgroundImage = "url(" + w.img.wall + ")"; }
  else body.classList.add(w.wallClass);
  if (hit) { hit.setAttribute("data-adv", w.g); if (w.href) hit.setAttribute("href", String(w.href).replace("{size}", "1920x1200")); hit.setAttribute("aria-label", "Advertisement: " + (w.line || w.g)); hit.removeAttribute("data-ad"); }
  var marks = document.querySelectorAll(".takeover-mark");
  for (var i = 0; i < marks.length; i++) marks[i].textContent = "Advertisement";
  /* rail */
  var half = document.querySelector(".rail .ad-half");
  if (P.half !== "FLORA") fill(half, anchor(P.half, "300x600")); else if (half) half.setAttribute("data-adv", C.FLORA.g);
  fill(document.querySelector(".rail .ad-box"), anchor(P.box, "300x250"));
  fill(document.querySelector(".ad-infeed"), anchor(P.feed, "300x250"));
  /* leaderboard slot under the masthead: 728x90 on tablet, 300x120 on phone, hidden at 1050+ */
  var lb = document.querySelector(".ad-lb-slot:not(.ad-skin-mobile) .ad-unit");
  fill(lb, '<span class="ap-t">' + anchor(P.t728, "728x90") + '</span><span class="ap-p">' + anchor(P.ptop, "300x120") + "</span>");
  /* phone sticky anchor with a close button */
  var foot = document.querySelector(".ad-foot");
  fill(foot, anchor(P.foot, "320x100"), '<button type="button" class="ap-x" aria-label="Close advertisement">×</button>');
  if (foot) foot.querySelector(".ap-x").addEventListener("click", function () { foot.hidden = true; });
})();
