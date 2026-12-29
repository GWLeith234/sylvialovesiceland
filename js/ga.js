/* Iceland365 analytics: Google Analytics 4 behind Consent Mode v2 (BASIC mode).
 * - Nothing is sent to Google and gtag.js is not even downloaded until the visitor clicks "Accept analytics".
 * - ad_storage, ad_user_data and ad_personalization stay denied always. We run no ads through Google.
 * - Inert if MEASUREMENT_ID is ever set back to a placeholder: no banner, no network call.
 * - Banner CSS is inline here so css/site.css is not touched (open PRs #29-#32 edit it).
 * Measurement ID is not a secret. Skipped pages: demo.html (lobby poster), style.html (internal style guide). */
(function () {
  "use strict";
  var MEASUREMENT_ID = "G-XGM9HY2WNB";
  var STORE = "sli_analytics_consent"; /* "granted" | "denied", localStorage */
  var SKIP = { "demo.html": 1, "style.html": 1 }; /* lobby poster + internal style guide */

  var file = location.pathname.split("/").pop() || "index.html";
  if (SKIP[file]) return;
  function privacyHref() {
    var tag = document.querySelector('script[src*="js/ga.js"]');
    var src = tag ? (tag.getAttribute("src") || "") : "";
    var i = src.indexOf("js/ga.js");
    return (i > 0 ? src.slice(0, i) : "") + "privacy.html";
  }
  if (/PLACEHOLDER/.test(MEASUREMENT_ID) || !/^G-[A-Z0-9]{6,}$/.test(MEASUREMENT_ID)) return;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  /* Consent Mode v2 defaults: all four denied, set before any config or event call. */
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied"
  });

  var loaded = false;

  function read() { try { return localStorage.getItem(STORE); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(STORE, v); } catch (e) { /* private mode: ask again next page */ } }

  function loadTag() {
    if (loaded) return;
    loaded = true;
    gtag("consent", "update", { analytics_storage: "granted" });
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID;
    /* Flush only after gtag.js has run. Events pushed into the queue before it runs,
       behind the consent update, are dropped while analytics_storage is still the default deny.
       onload means the grant is in effect, so these hits are real consent hits, not denied pings. */
    s.onload = function () { tagReady = true; flushPwaEvents(); };
    document.head.appendChild(s);
    gtag("js", new Date());
    gtag("config", MEASUREMENT_ID, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false
      /* DebugView: add debug_mode: true locally only, never merge it. */
    });
  }

  /* Returns true when analytics had been granted or gtag.js had loaded on this page, so the caller reloads. */
  function revoke() {
    var had = loaded || !!document.querySelector('script[src*="googletagmanager.com/gtag/js"]');
    if (had) window["ga-disable-" + MEASUREMENT_ID] = true; /* stop gtag at once: no denied ping, no unload hit before the reload */
    loaded = false; /* later events are dropped until the visitor accepts again */
    /* Kit FIX 3: remove _ga and _ga_<id> cookies so "sets cookies only if you say yes" stays true after No thanks. */
    document.cookie.split(";").forEach(function (c) {
      var n = c.split("=")[0].trim();
      if (/^_ga/.test(n)) {
        document.cookie = n + "=;Max-Age=0;path=/";
        document.cookie = n + "=;Max-Age=0;path=/;domain=." + location.hostname.replace(/^www\./, "");
      }
    });
    return had;
  }

  function ev(name, params) {
    if (!loaded) return;
    params = params || {};
    params.transport_type = "beacon";
    gtag("event", name, params);
  }

  /* Home screen measurement. Nothing here runs until loadTag() sets loaded, which happens only after Accept analytics.
   * js/pwa.js leaves install names in sessionStorage. We send them after consent, and delete them on No thanks.
   * standalone_launch is one per tab session, and only while the page is actually in standalone display mode. */
  var INSTALL_KEY = "sli_pwa_install_events";
  var STANDALONE_KEY = "sli_pwa_standalone_sent";
  var tagReady = false;

  function standaloneNow() {
    try {
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
    } catch (e) {}
    return window.navigator.standalone === true;
  }
  function clearInstallQueue() {
    try { sessionStorage.removeItem(INSTALL_KEY); } catch (e) {}
  }
  function flushPwaEvents() {
    /* Not before consent, and not before gtag.js has applied the grant. Clearing the note earlier would drop the hit. */
    if (!loaded || !tagReady) return;
    var q = [];
    try { q = JSON.parse(sessionStorage.getItem(INSTALL_KEY) || "[]"); } catch (e) { q = []; }
    if (!Array.isArray(q)) q = [];
    q.forEach(function (name) {
      if (name === "appinstalled" || name === "beforeinstallprompt_accepted") {
        ev(name, { page_path: location.pathname });
      }
    });
    clearInstallQueue();
    if (!standaloneNow()) return;
    var sent = false;
    try { sent = sessionStorage.getItem(STANDALONE_KEY) === "1"; } catch (e2) { sent = true; }
    if (sent) return;
    ev("standalone_launch", { page_path: location.pathname, display_mode: "standalone" });
    try { sessionStorage.setItem(STANDALONE_KEY, "1"); } catch (e3) {}
  }
  document.addEventListener("i365-pwa-event", function () { flushPwaEvents(); });

  /* Events worth having for the goal. Enhanced Measurement already gives page_view, scroll and outbound click. */
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var host = a.hostname || "";
    if (/(^|\.)tourdesk\.is$/.test(host)) {
      ev("tourdesk_click", { link_domain: host, link_path: a.pathname, page_path: location.pathname });
    }
    var ad = a.getAttribute("data-cre") || a.getAttribute("data-ad") || (a.classList.contains("takeover-hit") ? "takeover" : "");
    if (ad) ev("ad_click", { ad_name: ad, link_domain: host, page_path: location.pathname });
  }, true);

  /* Consent banner: two equal buttons, no pre-ticked anything, reopenable from the footer. */
  function banner() {
    if (document.getElementById("sli-consent")) return;
    var st = document.createElement("style");
    st.textContent =
      "#sli-consent{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;max-width:none;margin:0;" +
      "background:#F7F4EA;color:#122126;border:0;border-top:3px solid #0A3D38;border-radius:0;" +
      "padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));font:14px/1.35 \"Open Sans\",system-ui,sans-serif;" +
      "display:flex;flex-wrap:wrap;align-items:center;gap:8px;box-shadow:0 -4px 16px rgba(0,0,0,.08)}" +
      "#sli-consent p{margin:0;flex:1 1 180px}#sli-consent .row{display:flex;gap:8px;flex:0 0 auto}" +
      "#sli-consent button{min-height:44px;min-width:44px;padding:8px 12px;border:2px solid #0A3D38;border-radius:6px;" +
      "background:#F7F4EA;color:#0A3D38;font:700 14px \"Open Sans\",system-ui,sans-serif;cursor:pointer}" +
      "#sli-consent button:hover{background:#C9DDD5}" +
      "#sli-consent button:focus-visible{outline:3px solid #0A3D38;outline-offset:2px}" +
      "@media (max-width:767px){#sli-consent{bottom:calc(var(--sy-h,56px) + env(safe-area-inset-bottom,0px));padding:8px 10px;gap:8px;flex-wrap:nowrap;align-items:center;max-height:64px;overflow:hidden}" +
      "#sli-consent p{flex:1 1 auto;font-size:12px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}" +
      "#sli-consent .row{flex-wrap:nowrap}" +
      "#sli-consent button{padding:0 8px;font-size:12px;min-height:44px;min-width:44px}}" +
      "@media (min-width:768px){#sli-consent{bottom:0}}" +
      "#sli-consent a{color:#122126;text-decoration:underline}";
    document.head.appendChild(st);
    var d = document.createElement("div");
    d.id = "sli-consent";
    d.setAttribute("role", "region");
    d.setAttribute("aria-label", "Analytics choice");
    d.innerHTML =
      "<p>Analytics cookies only if you accept. <a href=\"" + privacyHref() + "\">Privacy</a></p>" +
      '<div class="row"><button type="button" data-c="granted">Accept</button>' +
      '<button type="button" data-c="denied">No thanks</button></div>';
    d.addEventListener("click", function (e) {
      var c = e.target && e.target.getAttribute && e.target.getAttribute("data-c");
      if (!c) return;
      write(c);
      if (c === "granted") { loadTag(); d.remove(); clearConsentOffset(); return; }
      clearInstallQueue(); /* No thanks: drop any install note, send nothing */
      var reload = revoke();
      d.remove();
      clearConsentOffset();
      /* George YES 2026-12-05: reload on No thanks so tracking stops straight away, but only if Google Analytics had been running here. */
      if (reload) location.reload();
    });
    document.body.appendChild(d);
    setConsentOffset(d);
    window.__i365ConsentReady = true;
  }

  function setConsentOffset(el) {
    var h = el ? Math.ceil(el.getBoundingClientRect().height) : 0;
    document.documentElement.style.setProperty("--consent-h", h + "px");
    document.body.classList.add("consent-on");
  }

  function clearConsentOffset() {
    document.documentElement.style.removeProperty("--consent-h");
    document.body.classList.remove("consent-on");
  }

  function footerLink() {
    /* New footer (SooToday structure): the "Analytics choices" button is already in the markup, so wire it and stop. */
    var btn = document.querySelector(".ft [data-sli-consent-link]");
    if (btn) {
      if (!btn.getAttribute("data-sli-wired")) {
        btn.setAttribute("data-sli-wired", "1");
        btn.addEventListener("click", function (e) { e.preventDefault(); banner(); });
      }
      return;
    }
    var host = document.querySelector(".site-ft .ft-info") || document.querySelector(".site-ft .inner");
    if (!host || host.querySelector("[data-sli-consent-link]")) return;
    var b = document.createElement("a");
    b.href = "#";
    b.textContent = "Analytics choices";
    b.setAttribute("data-sli-consent-link", "1");
    b.addEventListener("click", function (e) { e.preventDefault(); banner(); });
    host.appendChild(document.createTextNode(" · "));
    host.appendChild(b);
    if (!host.querySelector('a[href$="privacy.html"]')) {
      var p = document.createElement("a");
      p.href = privacyHref();
      p.textContent = "Privacy";
      host.appendChild(document.createTextNode(" · "));
      host.appendChild(p);
    }
  }

  function armBanner() {
    var shown = false;
    function show() {
      if (shown || read()) return;
      shown = true;
      banner();
    }
    window.addEventListener("scroll", function () {
      if ((window.pageYOffset || 0) > 24) show();
    }, { passive: true });
    window.addEventListener("pointerdown", show, { once: true });
    window.addEventListener("keydown", show, { once: true });
  }

  function start() {
    footerLink();
    var v = read();
    if (v === "granted") loadTag();
    else if (v !== "denied") armBanner();
    window.__i365ConsentReady = true;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
