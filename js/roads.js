(function () {
  function wireFrame(frame, iframe) {
    var fallback = frame.querySelector("[data-roads-fallback]");
    if (!iframe || !fallback) return;
    var expectOpen = frame.getAttribute("data-roads-expect") === "open";
    var painted = false;

    function showFallback() {
      if (painted) return;
      fallback.hidden = false;
    }
    function hideFallback() {
      painted = true;
      fallback.hidden = true;
    }
    function looksPainted() {
      if (!iframe.contentWindow) return false;
      try {
        var doc = iframe.contentDocument;
        if (!doc) return false;
        var href = "";
        try { href = (doc.location && doc.location.href) || ""; } catch (e) { return true; }
        if (!href || href === "about:blank") return false;
        var body = doc.body;
        if (!body) return false;
        return body.childElementCount > 0 || String(body.textContent || "").trim().length > 0;
      } catch (e) {
        return true;
      }
    }
    iframe.addEventListener("error", showFallback);
    iframe.addEventListener("load", function () {
      if (looksPainted()) hideFallback();
      else if (!expectOpen) showFallback();
    });
    setTimeout(function () {
      if (looksPainted()) hideFallback();
      else if (!expectOpen || !iframe.contentWindow) showFallback();
    }, 2000);
  }

  function createVegasja(frame) {
    if (frame.querySelector("iframe")) return frame.querySelector("iframe");
    var src = frame.getAttribute("data-mf-map-src") || "https://vegasja.vegagerdin.is/eng/";
    var iframe = document.createElement("iframe");
    iframe.src = src;
    iframe.title = frame.getAttribute("data-mf-map-title") || "Vegasjá, official IRCA live road map";
    iframe.referrerPolicy = "no-referrer-when-downgrade";
    frame.insertBefore(iframe, frame.firstChild);
    var ph = frame.querySelector(".mf-map-ph");
    if (ph) ph.hidden = true;
    wireFrame(frame, iframe);
    return iframe;
  }

  document.querySelectorAll("[data-roads-frame]").forEach(function (frame) {
    var iframe = frame.querySelector("iframe");
    if (iframe && iframe.getAttribute("src")) {
      wireFrame(frame, iframe);
      return;
    }
    var loadBtn = frame.querySelector(".mf-map-load");
    if (loadBtn) {
      loadBtn.addEventListener("click", function () { createVegasja(frame); });
    }
  });

  var wrap = document.getElementById("mf-map");
  var fullBtn = wrap && wrap.querySelector(".mf-map-full");
  if (wrap && fullBtn) {
    fullBtn.addEventListener("click", function () {
      var frame = wrap.querySelector("[data-roads-frame]");
      if (frame) createVegasja(frame);
      var open = !wrap.classList.contains("mf-map-expanded");
      wrap.classList.toggle("mf-map-expanded", open);
      fullBtn.textContent = open ? "Close full screen" : "Full screen";
      if (open) {
        wrap.setAttribute("role", "dialog");
        wrap.setAttribute("aria-modal", "true");
        Array.prototype.forEach.call(document.body.children, function (el) {
          if (el === wrap || el.contains(wrap) || el.tagName === "SCRIPT") return;
          if (!el.hasAttribute("inert")) {
            el.setAttribute("inert", "");
            el.setAttribute("data-mf-inert", "1");
          }
        });
        document.documentElement.style.overflow = "hidden";
      } else {
        wrap.removeAttribute("role");
        wrap.removeAttribute("aria-modal");
        Array.prototype.forEach.call(document.querySelectorAll("[data-mf-inert]"), function (el) {
          el.removeAttribute("inert");
          el.removeAttribute("data-mf-inert");
        });
        document.documentElement.style.overflow = "";
        try { fullBtn.focus({ preventScroll: true }); } catch (e) { fullBtn.focus(); }
      }
    });
  }
})();

/* Roads page Google map: tap to load, nothing from Google before the tap. */
(function () {
  var map = document.querySelector("[data-roads-gmap]");
  if (!map) return;
  var btn = map.querySelector(".gmap-show");
  if (!btn) return;
  btn.addEventListener("click", function () {
    if (map.querySelector("iframe")) return;
    var f = document.createElement("iframe");
    f.title = map.getAttribute("data-title") || "Map of Iceland";
    f.loading = "lazy";
    f.referrerPolicy = "no-referrer-when-downgrade";
    f.setAttribute("allowfullscreen", "");
    f.src = "https://maps.google.com/maps?ll=" + encodeURIComponent(map.getAttribute("data-lat")) + "," + encodeURIComponent(map.getAttribute("data-lng")) + "&z=" + encodeURIComponent(map.getAttribute("data-zoom")) + "&output=embed";
    map.appendChild(f);
    map.classList.add("is-live");
    map.setAttribute("tabindex", "-1"); map.focus();
  });
})();
