(function () {
  var KEY = "sli_source";
  var KEY_SRC = "sli_src";
  var KEY_SRC_NAME = "sli_src_name";
  var KEY_CLOSER = "sli_closer";

  var DEFAULT_SRC = "201";
  var DEFAULT_SRC_NAME = "201-hotel-flora";
  var DEFAULT_CLOSER = "sylvia";
  var SRC_LABEL = "201 Hotel / Flora lobby";
  var CLOSER_LABEL = "Sylvia";
  var LIVE_ITEM = "https://201hotel.tourdesk.is/Tour/Item/1391/1/reykjavik-summit-helicopter-tour";
  var FLORA_URL = "https://www.floracollection.is/";
  var FLORA201_URL = "https://201hotel.is/";

  var file = (location.pathname.split("/").pop() || "index.html");
  var params = new URLSearchParams(location.search);

  function persist201(src, srcName, closer) {
    sessionStorage.setItem(KEY, "201");
    sessionStorage.setItem(KEY_SRC, src || sessionStorage.getItem(KEY_SRC) || DEFAULT_SRC);
    sessionStorage.setItem(KEY_SRC_NAME, srcName || sessionStorage.getItem(KEY_SRC_NAME) || DEFAULT_SRC_NAME);
    sessionStorage.setItem(KEY_CLOSER, closer || sessionStorage.getItem(KEY_CLOSER) || DEFAULT_CLOSER);
  }

  function persistOrganic() {
    sessionStorage.setItem(KEY, "organic");
    sessionStorage.removeItem(KEY_SRC);
    sessionStorage.removeItem(KEY_SRC_NAME);
    sessionStorage.removeItem(KEY_CLOSER);
  }

  if (params.get("src") === "organic" || params.get("door") === "a") {
    persistOrganic();
  } else if (params.get("src") === "201" || file === "201.html" || file === "demo.html") {
    persist201(params.get("src"), params.get("src_name"), params.get("closer"));
  }
  if (file === "checkout-201.html") {
    persist201(params.get("src"), params.get("src_name"), params.get("closer"));
  }
  if (file === "checkout-evx.html") persistOrganic();

  var source = sessionStorage.getItem(KEY) || "organic";
  var src = sessionStorage.getItem(KEY_SRC) || "";
  var srcName = sessionStorage.getItem(KEY_SRC_NAME) || "";
  var closer = sessionStorage.getItem(KEY_CLOSER) || "";

  function trackParams() {
    if (source !== "201") return null;
    return {
      src: src || DEFAULT_SRC,
      src_name: srcName || DEFAULT_SRC_NAME,
      closer: closer || DEFAULT_CLOSER
    };
  }

  function trackQS() {
    var t = trackParams();
    if (!t) return "";
    var q = new URLSearchParams();
    q.set("src", t.src);
    q.set("src_name", t.src_name);
    q.set("closer", t.closer);
    return "?" + q.toString();
  }

  function closerLabel() {
    if (!closer) return CLOSER_LABEL;
    return closer === "sylvia" ? CLOSER_LABEL : closer;
  }

  function codesText() {
    return "";
  }

  window.SLI = {
    source: source,
    is201: source === "201",
    label: source === "201" ? "201 Hotel QR" : "Found online",
    file: file,
    src: source === "201" ? (src || DEFAULT_SRC) : "",
    src_name: source === "201" ? (srcName || DEFAULT_SRC_NAME) : "",
    closer: source === "201" ? (closer || DEFAULT_CLOSER) : "",
    srcLabel: source === "201" ? SRC_LABEL : "",
    closerLabel: source === "201" ? closerLabel() : "",
    trackQS: trackQS,
    trackParams: trackParams,
    codesText: codesText,
    liveItem: LIVE_ITEM
  };

  document.documentElement.setAttribute("data-source", source);

  document.querySelectorAll("[data-preview]").forEach(function (a) {
    if (a.getAttribute("data-preview") === source) a.classList.add("on");
  });

  document.querySelectorAll("[data-ad]").forEach(function (a) {
    var kind = a.getAttribute("data-ad");
    if (kind === "flora") {
      a.setAttribute("href", FLORA_URL);
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    }
    if (kind === "flora201") {
      a.setAttribute("href", FLORA201_URL);
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    }
  });

  document.querySelectorAll('a[href^="checkout-201.html"]').forEach(function (a) {
    a.setAttribute("href", source === "201" ? "checkout-201.html" + trackQS() : "checkout-201.html");
  });

  if (file === "checkout-201.html") {
    var live = LIVE_ITEM + trackQS();
    var urlEl = document.querySelector(".td-url");
    if (urlEl) urlEl.textContent = LIVE_ITEM;
    var liveA = document.getElementById("sli-live");
    if (liveA) {
      liveA.setAttribute("href", live);
      liveA.textContent = LIVE_ITEM;
    }
  }

  document.addEventListener("click", function (e) {
    var ask = e.target.closest("[data-open-chat]");
    if (ask) {
      e.preventDefault();
      if (window.SLI.openChat) window.SLI.openChat();
    }
  });

  function siteRoot() {
    var tag = document.querySelector('script[src*="js/site.js"]');
    var src = tag ? (tag.getAttribute("src") || "") : "";
    var i = src.indexOf("js/site.js");
    return i > 0 ? src.slice(0, i) : "";
  }

  function pinNavTools() {
    var nav = document.querySelector(".hd-nav");
    var inner = nav && nav.querySelector(".inner");
    var tools = nav && nav.querySelector(".nav-tools");
    var tablet = window.matchMedia && window.matchMedia("(max-width: 990px)").matches;
    if (nav && inner && tools) {
      if (tablet) {
        if (tools.parentNode !== nav) nav.appendChild(tools);
      } else if (tools.parentNode !== inner) {
        inner.appendChild(tools);
      }
    }
    var on = inner && inner.querySelector(".on");
    var home = inner && inner.querySelector('a[href$="index.html"], a[href="index.html"]');
    if (inner && on && inner.scrollWidth > inner.clientWidth) {
      var left = on.offsetLeft;
      var right = left + on.offsetWidth;
      var homeRight = home ? home.offsetLeft + home.offsetWidth : 0;
      if (left < inner.scrollLeft || right > inner.scrollLeft + inner.clientWidth) {
        var next = Math.max(0, left - 12);
        if (home && next > 0 && homeRight - next < 8) next = 0;
        inner.scrollLeft = next;
      }
    }
    if (inner && window.matchMedia && window.matchMedia("(max-width: 767px)").matches) {
      var edge = inner.getBoundingClientRect().right;
      var cut = 0;
      Array.prototype.forEach.call(inner.querySelectorAll("a"), function (a) {
        var r = a.getBoundingClientRect();
        if (r.width > 0 && r.left < edge - 1 && r.right > edge + 1) {
          cut = Math.max(cut, Math.ceil(edge - r.left));
        }
      });
      inner.style.setProperty("--nav-cut", cut + "px");
      if (!inner.getAttribute("data-nav-fade")) {
        inner.setAttribute("data-nav-fade", "1");
        inner.addEventListener("scroll", function () {
          var edge2 = inner.getBoundingClientRect().right;
          var cut2 = 0;
          Array.prototype.forEach.call(inner.querySelectorAll("a"), function (a) {
            var r2 = a.getBoundingClientRect();
            if (r2.width > 0 && r2.left < edge2 - 1 && r2.right > edge2 + 1) {
              cut2 = Math.max(cut2, Math.ceil(edge2 - r2.left));
            }
          });
          inner.style.setProperty("--nav-cut", cut2 + "px");
        }, { passive: true });
      }
    }
    var wx = document.querySelector(".hd-wx");
    if (wx && window.matchMedia && window.matchMedia("(max-width: 430px)").matches) {
      if (!wx.getAttribute("data-wx-short")) {
        wx.setAttribute("data-wx-short", "1");
        wx.textContent = "Weather";
      }
    } else if (wx && window.matchMedia && window.matchMedia("(max-width: 990px)").matches) {
      if (!wx.getAttribute("data-wx-short") && /weather/i.test(wx.textContent || "")) {
        wx.textContent = "Reykjavík";
      }
    }
  }

  function wireHeaderSearch() {
    var btn = document.querySelector(".hd-search");
    if (!btn || btn.getAttribute("data-wired") === "1") return;
    btn.setAttribute("data-wired", "1");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", "hd-search-panel");
    btn.addEventListener("click", function () {
      var pageSearch = document.getElementById("q");
      if (pageSearch) {
        pageSearch.scrollIntoView({ block: "center", behavior: "smooth" });
        pageSearch.focus();
        return;
      }
      var panel = document.getElementById("hd-search-panel");
      if (!panel) {
        panel = document.createElement("div");
        panel.id = "hd-search-panel";
        panel.className = "hd-search-panel";
        panel.innerHTML =
          '<form role="search" action="' + siteRoot() + 'directory/">' +
          '<label class="sr" for="hd-q">Search the directory</label>' +
          '<input id="hd-q" name="q" type="search" placeholder="Business name or activity" autocomplete="off">' +
          '<button type="submit">Search</button></form>';
        var nav = document.querySelector(".hd-nav") || document.querySelector(".site-hd");
        if (nav) nav.appendChild(panel);
        else document.body.appendChild(panel);
      }
      var open = !panel.classList.contains("is-open");
      panel.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        var input = panel.querySelector("input");
        if (input) input.focus();
      }
    });
  }

  function bootHeader() {
    pinNavTools();
    wireHeaderSearch();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootHeader);
  else bootHeader();
  window.addEventListener("resize", pinNavTools);

  window.addEventListener("load", function () {
    var q = new URLSearchParams(location.search);
    if ((q.get("chat") === "1" || q.get("sylvia") === "1") && window.SLI.openChat) {
      window.SLI.openChat();
    }
  });

  /* SafeTravel / ICE-SAR alert chip (George YES 2026-09-15) */
  (function loadSafeTravelAlerts() {
    if (document.querySelector("script[data-st-alerts]")) return;
    var s = document.createElement("script");
    s.src = siteRoot() + "js/safetravel-alerts.js";
    s.setAttribute("data-st-alerts", "1");
    document.head.appendChild(s);
  })();

  /* GA4 behind Consent Mode v2 (js/ga.js; nothing loads until the visitor accepts) */
  (function loadAnalytics() {
    if (document.querySelector("script[data-sli-ga]") || document.querySelector('script[src*="js/ga.js"]')) return;
    var s = document.createElement("script");
    s.src = siteRoot() + "js/ga.js";
    s.setAttribute("data-sli-ga", "1");
    document.head.appendChild(s);
  })();
})();
