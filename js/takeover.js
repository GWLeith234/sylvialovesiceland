/* Unified fullscreen takeover runtime. Spec 7f3fb258af29.
   matchMedia selects assets. Desktop rail files never download on fallback screens. */
(function () {
  var DEST = "https://www.evolvedpros.com/";
  var CAMP = "evolved-pros-takeover-2027";
  var FULL = "(min-width: 1520px) and (min-height: 900px)";
  var DESK = "(min-width: 1024px)";
  var TAB = "(min-width: 768px) and (max-width: 1023px)";

  function href(slot) {
    return DEST + "?utm_source=iceland365&utm_medium=display&utm_campaign=" + CAMP + "&utm_content=" + slot;
  }

  function mq(q) {
    try { return window.matchMedia(q).matches; } catch (e) { return false; }
  }

  function headerBottom() {
    var hd = document.querySelector(".site-hd");
    var alert = document.querySelector(".slot-alert");
    var region = document.querySelector(".region-bar");
    var t = 0;
    if (alert && !alert.hidden) t = Math.max(t, alert.getBoundingClientRect().bottom);
    if (hd) t = Math.max(t, hd.getBoundingClientRect().bottom);
    if (region) t = Math.max(t, region.getBoundingClientRect().bottom);
    return t;
  }

  function consentH() {
    var raw = getComputedStyle(document.documentElement).getPropertyValue("--consent-h") || "0";
    var n = parseFloat(raw);
    return isFinite(n) ? n : 0;
  }

  function excludeH() {
    return Math.max(140, 80 + consentH());
  }

  function railSafe() {
    var h = window.innerHeight || 0;
    return h - headerBottom() - 16 - excludeH();
  }

  function modeNow() {
    var w = window.innerWidth || 0;
    var h = window.innerHeight || 0;
    if (mq(FULL) && w >= 1520 && h >= 900 && railSafe() >= 520) return "full";
    if (mq(DESK) || w >= 1024) return "desk";
    if (mq(TAB) || (w >= 768 && w <= 1023)) return "tab";
    return "phone";
  }

  function picture(stem, w, h, alt) {
    return (
      '<picture>' +
      '<source type="image/webp" srcset="img/takeover/' + stem + '.webp">' +
      '<img src="img/takeover/' + stem + '.jpg" width="' + w + '" height="' + h + '" alt="' + alt + '">' +
      "</picture>"
    );
  }

  function topCreative(mode) {
    if (mode === "tab") return { stem: "leaderboard-728x90", w: 728, h: 90, slot: "portal-top-728x90" };
    if (mode === "phone") return { stem: "mobile-320x100", w: 320, h: 100, slot: "portal-top-320x100" };
    return { stem: "billboard-970x250", w: 970, h: 250, slot: "portal-top-970x250" };
  }

  function fillTop(mode) {
    var top = document.querySelector(".pto-top");
    if (!top) return;
    var cre = topCreative(mode);
    var link = top.querySelector("a");
    if (!link) return;
    link.setAttribute("href", href(cre.slot));
    link.setAttribute("aria-label", "Advertisement: Evolved Pros podcast, listen now");
    link.innerHTML = picture(cre.stem, cre.w, cre.h, "Evolved Pros podcast: real conversations on revenue growth");
  }

  function setRailSources(on) {
    var rails = document.querySelectorAll(".pto-rail-art");
    for (var i = 0; i < rails.length; i++) {
      var img = rails[i];
      var stem = img.getAttribute("data-stem");
      if (!stem) continue;
      if (on) {
        if (img.getAttribute("src")) continue;
        var webp = new Image();
        webp.onload = function () {};
        img.src = "img/takeover/" + stem + ".webp";
        img.onerror = function () {
          this.onerror = null;
          this.src = "img/takeover/" + this.getAttribute("data-stem") + ".jpg";
        };
      } else {
        img.removeAttribute("src");
        img.removeAttribute("srcset");
      }
    }
  }

  function fillFeed(mode) {
    var feed = document.querySelector(".pto-feed");
    if (!feed) return;
    var link = feed.querySelector("a");
    if (!link) return;
    if (mode === "full") {
      link.innerHTML = "";
      return;
    }
    link.setAttribute("href", href("portal-feed-300x250"));
    link.setAttribute("aria-label", "Advertisement: Evolved Pros podcast, listen now");
    link.innerHTML = picture("bigbox-300x250", 300, 250, "Evolved Pros podcast: real conversations on revenue growth");
  }

  function applyMode(mode) {
    var root = document.documentElement;
    var body = document.body;
    root.setAttribute("data-pto", mode);
    body.classList.toggle("pto-full", mode === "full");
    body.classList.toggle("pto-fallback", mode !== "full");
    document.documentElement.style.setProperty("--pto-exclude", excludeH() + "px");
    setStick();
    fillTop(mode);
    fillFeed(mode);
    setRailSources(mode === "full");
    var half = document.querySelectorAll(".ad-half");
    for (var i = 0; i < half.length; i++) {
      half[i].hidden = mode === "full";
    }
  }

  function dropRails() {
    applyMode(modeNow() === "full" ? "desk" : modeNow());
    setRailSources(false);
    document.documentElement.setAttribute("data-pto", "desk");
  }

  function watchRailFail() {
    var imgs = document.querySelectorAll(".pto-rail-art");
    for (var i = 0; i < imgs.length; i++) {
      imgs[i].addEventListener("error", dropRails);
    }
  }

  function setStick() {
    var y = window.scrollY || window.pageYOffset || 0;
    var stick = y > 8 ? Math.max(0, headerBottom()) : 0;
    document.documentElement.style.setProperty("--pto-stick", stick + "px");
  }

  function boot() {
    if (!document.body || !document.body.classList.contains("pto-on")) return;
    applyMode(modeNow());
    watchRailFail();
    window.addEventListener("scroll", function () {
      setStick();
    }, { passive: true });
    window.addEventListener("resize", function () { applyMode(modeNow()); });
    window.addEventListener("orientationchange", function () { applyMode(modeNow()); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
