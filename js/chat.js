/* Ask Sylvia sticky bar (preview/sylvia-sticky-footer).
   The bar is plain markup. No third-party script, iframe or request runs until the reader has answered
   the analytics choice (js/ga.js). After that, on a normal connection, the chat SDK is fetched once the
   page is idle so a tap does not pay for DNS, TLS and the download. Save-Data and 2G stay on-tap.
   The widget's own floating launcher stays hidden; this bar is the launcher.
   Phones: full-width bar, always reachable, never hides on scroll. 768 and wider: corner pill. */
(function () {
  "use strict";
  var WIDGET_ID = "df50fe75-9f19-11f1-b1e3-42c104493bd3";
  var SDK = "https://cdn.apigateway.co/webchat-client..prod/sdk.js";
  /* Origins the SDK actually uses: the script and its module chunks, then the widget config and translations. */
  var ORIGINS = [
    "https://cdn.apigateway.co",
    "https://conversation-prod.apigateway.co",
    "https://lexicon-prod.apigateway.co"
  ];
  var CONSENT_KEY = "sli_analytics_consent";
  var NO_BANNER = { "demo.html": 1, "style.html": 1 }; /* pages js/ga.js skips: no analytics choice is ever asked there */
  var OPEN_MIN_H = 280; /* the widget iframe is at least this tall when its panel is open; its closed launcher or greeting is shorter */
  var WAIT_MS = 9000;
  var FACE =
    '<picture>' +
      '<source type="image/webp" srcset="img/sylvia-bar-96.webp 96w, img/sylvia-bar-192.webp 192w" sizes="40px">' +
      '<img class="sy-face" src="img/sylvia-bar-96.jpg" srcset="img/sylvia-bar-96.jpg 96w, img/sylvia-bar-192.jpg 192w" sizes="40px" alt="" width="40" height="40">' +
    "</picture>";

  window.SLI = window.SLI || {};
  var bar, btn, live, state = "idle"; /* idle | waiting-consent | loading | open | error */
  var iframe = null, consentTimer = 0, io = null, wasOpen = false;
  var sdkPromise = null, quietArmed = false, openTimer = 0;

  function file() { return location.pathname.split("/").pop() || "index.html"; }
  function consent() { try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; } }
  function answered() { return !!NO_BANNER[file()] || consent() === "granted" || consent() === "denied"; }

  /* Save-Data and 2G: do not fetch the SDK until the reader taps. */
  function slowLink() {
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!c) return false;
    if (c.saveData) return true;
    var t = c.effectiveType || "";
    return t === "2g" || t === "slow-2g";
  }

  function say(msg) { if (live) live.textContent = msg || ""; }
  function setHint(msg) {
    var h = bar && bar.querySelector(".sy-sub");
    if (!h) return;
    if (!h.hasAttribute("data-html")) h.setAttribute("data-html", h.innerHTML);
    if (msg) h.textContent = msg; else h.innerHTML = h.getAttribute("data-html");
    if (bar) bar.classList.toggle("sy-hint", !!msg);
  }

  function addHint(rel, href, cors) {
    var l = document.createElement("link");
    l.rel = rel;
    l.href = href;
    if (cors) l.crossOrigin = "anonymous";
    l.setAttribute("data-sy-net", "1");
    document.head.appendChild(l);
  }
  /* Fresh hints: a preconnect socket opened at parse time can be gone by the time the idle fetch runs.
     The CDN needs both pools (classic sdk.js is no-cors, the module chunks are CORS). */
  function preconnect() {
    if (!document.head) return;
    var old = document.querySelectorAll("link[data-sy-net]");
    for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
    ORIGINS.forEach(function (href) {
      var cdn = href.indexOf("://cdn.apigateway.co") !== -1;
      if (cdn) addHint("preconnect", href, false);
      addHint("preconnect", href, true);
      addHint("dns-prefetch", href, false);
    });
  }

  function build() {
    if (document.getElementById("sylvia-bar") || !document.body) return;
    bar = document.createElement("div");
    bar.id = "sylvia-bar";
    bar.className = "sy-bar";
    bar.innerHTML =
      '<button type="button" class="sy-btn" id="sylvia-bar-btn" aria-haspopup="dialog" aria-expanded="false" aria-label="Ask Sylvia, your AI travel expert, about Iceland">' +
        FACE +
        '<span class="sy-txt"><span class="sy-ttl">Ask Sylvia</span>' +
        '<span class="sy-sub">Your AI travel expert<span class="sy-where"> · Iceland</span></span></span>' +
        '<span class="sy-go" aria-hidden="true">Chat</span>' +
      "</button>" +
      '<span class="sy-live" role="status" aria-live="polite"></span>';
    document.body.appendChild(bar);
    document.documentElement.classList.add("sy-on");
    btn = bar.querySelector(".sy-btn");
    live = bar.querySelector(".sy-live");
    btn.addEventListener("click", function () { tap(); });
  }

  /* Panel shell: on screen in the same turn as the tap, before the SDK has a panel. */
  function showShell(msg, busy) {
    var el = document.getElementById("sy-panel");
    if (!el) {
      el = document.createElement("div");
      el.id = "sy-panel";
      el.className = "sy-panel";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-modal", "true");
      el.setAttribute("aria-labelledby", "sy-connecting");
      el.tabIndex = -1;
      el.innerHTML =
        '<div class="sy-panel-hd">' + FACE +
          '<p id="sy-connecting" class="sy-panel-ttl"></p>' +
        "</div>" +
        '<div class="sy-panel-bd"><span class="sy-spin" aria-hidden="true"></span></div>';
      document.body.appendChild(el);
    }
    el.hidden = false;
    el.setAttribute("aria-busy", busy ? "true" : "false");
    var ttl = document.getElementById("sy-connecting");
    if (ttl) ttl.textContent = msg;
    var spin = el.querySelector(".sy-spin");
    if (spin) spin.hidden = !busy;
    say(msg);
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
  }
  function hideShell() {
    var el = document.getElementById("sy-panel");
    if (el) el.hidden = true;
  }

  /* ---- consent gate: the analytics banner is the one choice the visitor makes on this site ---- */
  function watchConsent() {
    if (consentTimer) return;
    consentTimer = setInterval(function () {
      if (!answered()) return;
      clearInterval(consentTimer);
      consentTimer = 0;
      scheduleQuietLoad();
      if (state === "waiting-consent") start();
    }, 250);
  }
  function showBanner() {
    if (document.getElementById("sli-consent")) return;
    var l = document.querySelector("[data-sli-consent-link]");
    if (l) l.click();
  }

  function tap() {
    if (state === "loading") { showShell("Connecting to Sylvia", true); return; }
    if (state === "open") {
      var f = widgetFrame();
      if (f) focusPanel(f);
      return;
    }
    if (!answered()) {
      state = "waiting-consent";
      showBanner();
      var msg = "Answer the choice above to start chat.";
      setHint(msg); say(msg);
      watchConsent();
      return;
    }
    start();
  }

  /* ---- widget ---- */
  function widgetFrame() { return document.getElementById("webchat-floating-iframe-" + WIDGET_ID); }

  function isOpenSize(f) {
    var r = f.getBoundingClientRect();
    return r.height >= OPEN_MIN_H;
  }
  function sync() {
    var f = widgetFrame();
    if (!f) return;
    var open = isOpenSize(f);
    /* A quiet load can paint a tall greeting before anyone taps. Keep that hidden. */
    if (open && !wasOpen && state !== "loading") {
      f.classList.add("sy-hide-launcher");
      return;
    }
    f.classList.toggle("sy-hide-launcher", !open);
    if (open && !wasOpen) {
      wasOpen = true; state = "open";
      hideShell();
      bar.classList.add("sy-open"); btn.setAttribute("aria-expanded", "true");
      setHint(); say("");
      setTimeout(function () { focusPanel(f); }, 60);
    } else if (!open && wasOpen) {
      wasOpen = false; state = "idle";
      bar.classList.remove("sy-open"); btn.setAttribute("aria-expanded", "false");
      btn.focus();
    }
  }
  function findField(root, depth) {
    if (!root || depth > 8 || !root.querySelectorAll) return null;
    var nodes = root.querySelectorAll("textarea, input:not([type=hidden]), [contenteditable=true]");
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (r.width > 40 && r.height > 16) return nodes[i];
    }
    var all = root.querySelectorAll("*");
    for (var j = 0; j < all.length; j++) {
      if (all[j].shadowRoot) {
        var inner = findField(all[j].shadowRoot, depth + 1);
        if (inner) return inner;
      }
    }
    return null;
  }
  function focusPanel(f) {
    /* the vendor panel lives in an iframe: put focus on its text box when we can reach it, else on the iframe itself */
    try {
      var t = f.contentDocument && findField(f.contentDocument, 0);
      if (t) { f.focus(); t.focus(); return; }
    } catch (e) { /* cross-origin: fall through */ }
    f.focus();
  }
  function observe() {
    var f = widgetFrame();
    if (!f) return false;
    if (f.getAttribute("data-sy-obs") !== "1") {
      f.setAttribute("data-sy-obs", "1");
      if (io) io.disconnect();
      if (window.ResizeObserver) { io = new ResizeObserver(sync); io.observe(f); }
      new MutationObserver(sync).observe(f, { attributes: true, attributeFilter: ["style"] });
    }
    sync();
    return true;
  }

  function openPanel() {
    var f = widgetFrame();
    if (state === "open" && f && isOpenSize(f)) { focusPanel(f); return; }
    if (window.webchatAPI && typeof window.webchatAPI.fillMessage === "function") {
      window.webchatAPI.fillMessage("", WIDGET_ID);
    } else {
      location.hash = "#webchat-fill-message?webchat-widgetId=" + encodeURIComponent(WIDGET_ID);
    }
    if (f && isOpenSize(f)) sync();
    /* if the panel has not opened shortly, say so instead of leaving a dead tap */
    if (openTimer) return;
    var t0 = Date.now();
    openTimer = setInterval(function () {
      var fr = widgetFrame();
      if (fr && isOpenSize(fr) && state === "open") { clearInterval(openTimer); openTimer = 0; return; }
      if (fr && isOpenSize(fr)) sync();
      if (Date.now() - t0 > WAIT_MS) {
        clearInterval(openTimer);
        openTimer = 0;
        if (state === "loading") {
          state = "idle";
          var m = "Chat did not open. Tap to try again.";
          showShell(m, false); setHint(m);
          setTimeout(function () { hideShell(); setHint(); }, 6000);
        }
      }
    }, 300);
  }

  /* One script tag, shared by the idle warm-up and by every tap. */
  function loadSdk(priority) {
    if (window.webchatAPI) return Promise.resolve();
    if (sdkPromise) return sdkPromise;
    preconnect();
    sdkPromise = new Promise(function (resolve, reject) {
      function ok() { resolve(); }
      function bad() { sdkPromise = null; reject(new Error("sdk")); }
      var pending = document.querySelector("script[data-sy-sdk]");
      if (pending) {
        pending.addEventListener("load", ok);
        pending.addEventListener("error", function () { bad(); });
        return;
      }
      var s = document.createElement("script");
      s.src = SDK;
      s.async = true;
      s.fetchPriority = priority || "low";
      s.setAttribute("fetchpriority", priority || "low");
      s.setAttribute("data-widget-id", WIDGET_ID);
      s.setAttribute("data-sy-sdk", "1");
      s.onload = ok;
      s.onerror = function () { s.remove(); bad(); };
      document.head.appendChild(s);
    });
    return sdkPromise;
  }

  function start() {
    if (state === "loading") { showShell("Connecting to Sylvia", true); return; }
    state = "loading";
    showShell("Connecting to Sylvia", true);
    loadSdk("high").then(function () {
      if (state !== "loading") return;
      observe();
      openPanel();
    }).catch(function () {
      if (state !== "loading") return;
      state = "idle";
      var m = "Chat could not load. Tap to try again.";
      showShell(m, false); setHint(m);
      setTimeout(function () { hideShell(); setHint(); }, 6000);
    });
  }

  /* After the analytics choice, and not on Save-Data or 2G: warm the SDK once the browser is idle.
     requestIdleCallback's timeout is the fallback when the main thread never goes idle.
     Browsers without requestIdleCallback get a short timer instead.
     Armed from the load event so the fetch cannot compete with first paint or LCP. */
  function scheduleQuietLoad() {
    if (slowLink() || !answered()) return;
    preconnect();
    if (quietArmed) return;
    quietArmed = true;
    var ran = false;
    function go() {
      if (ran) return;
      ran = true;
      loadSdk("low").then(function () { observe(); }).catch(function () {});
    }
    function arm() {
      if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2500 });
      else setTimeout(go, 200);
    }
    if (document.readyState === "complete") arm();
    else window.addEventListener("load", arm);
  }

  /* header "Ask" link, rail card and any [data-open-chat] link (js/site.js) call this */
  window.SLI.openChat = function () {
    if (navigator.userActivation && !navigator.userActivation.isActive) {
      /* not a tap (for example ?chat=1 on load): nothing loads; the bar just draws the eye */
      if (bar) { bar.classList.add("sy-nudge"); setTimeout(function () { bar.classList.remove("sy-nudge"); }, 2400); }
      return;
    }
    tap();
  };
  window.SLI.closeChat = function () {};

  function boot() {
    build();
    if (answered()) scheduleQuietLoad();
    else watchConsent();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
