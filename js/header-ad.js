/* News page header leaderboard: slide the ad and nav up with scroll so the
   masthead stays put and the nav docks under it. No globals. */
(function () {
  var header = document.querySelector("body.has-header-ad > .site-hd");
  var ad = (header && header.querySelector(".ad-lb-slot.header-ad")) || document.querySelector(".mf-ad-target .header-ad, li.mf-news-ad .header-ad, .ad-lb-slot.header-ad");
  if (!header || !ad) return;
  function relocated() {
    return !!(header.contains && !header.contains(ad));
  }

  var ticking = false;

  function update() {
    ticking = false;
    if (relocated() || (document.body.classList && document.body.classList.contains("mf") && window.innerWidth <= 990)) {
      header.style.setProperty("--header-ad-scroll", "0px");
      ad.style.pointerEvents = "auto";
      return;
    }
    var h = ad.getBoundingClientRect().height;
    var offset = Math.min(Math.max(window.scrollY || 0, 0), h);
    header.style.setProperty("--header-ad-scroll", offset + "px");
    ad.style.pointerEvents = h && offset >= h ? "none" : "auto";
  }

  function request() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }

  function shown(el) {
    if (!el || el.hidden) return false;
    var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
    if (cs && (cs.display === "none" || cs.visibility === "hidden")) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function overlaps(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  function searchNeedsClearance(panel) {
    var pr = panel.getBoundingClientRect();
    var consent = document.getElementById("sli-consent");
    if (shown(consent) && overlaps(pr, consent.getBoundingClientRect())) return true;
    var vh = window.innerHeight || 0;
    if (pr.bottom > vh) return true;
    var thumb = document.getElementById("thumb-nav") || document.querySelector(".thumb-nav, .sy-bar");
    if (shown(thumb) && overlaps(pr, thumb.getBoundingClientRect())) return true;
    return false;
  }

  function scrollInstant(top) {
    try {
      window.scrollTo({ top: top, left: 0, behavior: "instant" });
    } catch (e) {
      window.scrollTo(0, top);
    }
  }

  /* site.js opens the panel on the same click. This listener runs after that
     bubble, then docks the nav if the open panel sits under the consent banner
     or the mobile bottom chrome. Consent stays above the search panel. */
  function clearSearchPanel() {
    var panel = document.getElementById("hd-search-panel");
    if (!panel || !panel.classList.contains("is-open")) return;
    var h = ad.getBoundingClientRect().height;
    if (!h || (window.scrollY || 0) >= h) return;
    if (!searchNeedsClearance(panel)) return;
    var input = panel.querySelector("input");
    scrollInstant(h);
    update();
    if (input && input.focus) input.focus();
  }

  function onSearchClick(ev) {
    var t = ev.target;
    if (!t) return;
    var btn = t.closest ? t.closest(".hd-search") : (t.classList && t.classList.contains("hd-search") ? t : null);
    if (!btn) return;
    clearSearchPanel();
  }

  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  window.addEventListener("pageshow", request);
  document.addEventListener("click", onSearchClick);
  update();
})();
