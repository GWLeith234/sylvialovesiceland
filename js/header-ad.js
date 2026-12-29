/* News page header leaderboard: slide the ad and nav up with scroll so the
   masthead stays put and the nav docks under it. No globals. */
(function () {
  var header = document.querySelector("body.has-header-ad > .site-hd");
  var ad = header && header.querySelector(".ad-lb-slot.header-ad");
  if (!header || !ad) return;

  var ticking = false;

  function update() {
    ticking = false;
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

  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  window.addEventListener("pageshow", request);
  update();
})();
