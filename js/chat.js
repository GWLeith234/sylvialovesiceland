/* Ask Sylvia sticky bar (preview/sylvia-sticky-footer).
   The bar is plain markup. The chat provider is not contacted until either:
   the reader has clicked Accept analytics (then the SDK may load once the page is idle),
   or the reader taps Sylvia (No thanks, no choice yet, Save-Data, and slow links all wait for that tap).
   The widget's own floating launcher stays hidden; this bar is the launcher.
   Phones: full-width bar, always reachable, never hides on scroll. 768 and wider: corner pill. */
(function () {
  "use strict";
  var WIDGET_ID = "df50fe75-9f19-11f1-b1e3-42c104493bd3";
  var SDK = "https://cdn.apigateway.co/webchat-client..prod/sdk.js";
  /* Hosts the SDK actually uses: the script and its module chunks, then config and translations. */
  var ORIGINS = [
    "https://cdn.apigateway.co",
    "https://conversation-prod.apigateway.co",
    "https://lexicon-prod.apigateway.co"
  ];
  var CONSENT_KEY = "sli_analytics_consent";
  var NO_BANNER = { "demo.html": 1, "style.html": 1 }; /* pages js/ga.js skips: no analytics choice is ever asked there */
  var OPEN_MIN_H = 280; /* the widget iframe is at least this tall when its panel is open; its closed launcher or greeting is shorter */
  var FAST_WAIT = 20000;
  var SLOW_WAIT = 45000; /* at least 30s once the script is ready; covers a slow open around half a minute */
  var GREET = "Hi, I'm Sylvia. Opening the chat…";
  var FAIL = "Sylvia could not connect. Try again, or close this.";
  var FACE =
    '<picture>' +
      '<source type="image/webp" srcset="img/sylvia-bar-96.webp 96w, img/sylvia-bar-192.webp 192w" sizes="40px">' +
      '<img class="sy-face" src="img/sylvia-bar-96.jpg" srcset="img/sylvia-bar-96.jpg 96w, img/sylvia-bar-192.jpg 192w" sizes="40px" alt="" width="40" height="40">' +
    "</picture>";

  window.SLI = window.SLI || {};
  var bar, btn, live, state = "idle"; /* idle | waiting-consent | loading | open | error */
  var consentTimer = 0, io = null, wasOpen = false;
  var sdkPromise = null, quietArmed = false, openTimer = 0;
  var scriptReadyAt = 0, attemptAt = 0, asked = false, dismissed = false;

  function file() { return location.pathname.split("/").pop() || "index.html"; }
  function consent() { try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; } }
  function answered() { return !!NO_BANNER[file()] || consent() === "granted" || consent() === "denied"; }
  function accepted() { return consent() === "granted"; }

  /* Save-Data and 2G: do not fetch the SDK until the reader taps. */
  function slowLink() {
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!c) return false;
    if (c.saveData) return true;
    var t = c.effectiveType || "";
    return t === "2g" || t === "slow-2g";
  }

  /* How long to wait after the chat script is ready. Slow radios get at least 30s. */
  function openBudget() {
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!c) return FAST_WAIT;
    var t = c.effectiveType || "";
    var down = typeof c.downlink === "number" ? c.downlink : 99;
    var rtt = typeof c.rtt === "number" ? c.rtt : 0;
    if (t === "slow-2g" || t === "2g" || t === "3g") return SLOW_WAIT;
    if (down > 0 && down <= 1.5) return SLOW_WAIT;
    if (rtt >= 300) return SLOW_WAIT;
    return FAST_WAIT;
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
  /* Fresh hints just before a fetch. The script host needs both pools
     (the classic script is no-cors, the module chunks are CORS). */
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
    document.addEventListener("keydown", onKey);
  }

  /* sy-connect: opening panel. Styles live in the sy-connect block in css/sylvia-bar.css. */
  function connectPanel() {
    var el = document.getElementById("sy-connect");
    if (el) return el;
    el = document.createElement("div");
    el.id = "sy-connect";
    el.className = "sy-connect";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "sy-connect-line");
    el.innerHTML =
      '<div class="sy-connect-row">' +
        '<img class="sy-connect-face" src="sylvia.jpg" alt="" width="56" height="56">' +
        '<div class="sy-connect-copy">' +
          '<p id="sy-connect-line" class="sy-connect-line"></p>' +
          '<p class="sy-connect-dots" aria-hidden="true"><span></span><span></span><span></span></p>' +
        "</div>" +
      "</div>" +
      '<div class="sy-connect-actions">' +
        '<button type="button" class="sy-connect-close">Close chat</button>' +
        '<button type="button" class="sy-connect-retry" hidden>Try again</button>' +
      "</div>";
    el.querySelector(".sy-connect-line").textContent = GREET;
    el.querySelector(".sy-connect-close").addEventListener("click", function () { dismiss(); });
    el.querySelector(".sy-connect-retry").addEventListener("click", function () { retry(); });
    document.body.appendChild(el);
    return el;
  }
  function showConnect(retrying) {
    var el = connectPanel();
    el.hidden = false;
    el.setAttribute("aria-busy", retrying ? "false" : "true");
    var line = el.querySelector(".sy-connect-line");
    var dots = el.querySelector(".sy-connect-dots");
    var again = el.querySelector(".sy-connect-retry");
    if (line) line.textContent = retrying ? FAIL : GREET;
    if (dots) dots.hidden = !!retrying;
    if (again) again.hidden = !retrying;
    say(retrying ? FAIL : GREET);
    var focusEl = retrying ? again : el.querySelector(".sy-connect-close");
    if (focusEl) {
      try { focusEl.focus({ preventScroll: true }); } catch (e) { focusEl.focus(); }
    }
  }
  function hideConnect() {
    var el = document.getElementById("sy-connect");
    if (el) el.hidden = true;
  }
  function onKey(e) {
    if (e.key !== "Escape") return;
    var el = document.getElementById("sy-connect");
    if (!el || el.hidden) return;
    e.preventDefault();
    dismiss();
  }
  function dismiss() {
    dismissed = true;
    asked = false;
    if (state !== "open") state = "idle";
    if (openTimer) { clearInterval(openTimer); openTimer = 0; }
    hideConnect();
    var f = widgetFrame();
    if (f && !wasOpen) f.classList.add("sy-hide-launcher");
    if (btn) btn.focus();
  }

  /* ---- consent gate: the analytics banner is the one choice the visitor makes on this site ---- */
  function watchConsent() {
    if (consentTimer) return;
    consentTimer = setInterval(function () {
      if (!answered()) return;
      clearInterval(consentTimer);
      consentTimer = 0;
      if (accepted()) scheduleQuietLoad();
      if (state === "waiting-consent") start();
    }, 250);
  }
  function showBanner() {
    if (document.getElementById("sli-consent")) return;
    var l = document.querySelector("[data-sli-consent-link]");
    if (l) l.click();
  }

  function tap() {
    if (state === "loading") { showConnect(false); return; }
    if (state === "error") { retry(); return; }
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
    /* Show the widget once the reader has asked and has not closed the greeting.
       A late resize still opens it, including after Try again is on screen. */
    var show = open && asked && !dismissed;
    f.classList.toggle("sy-hide-launcher", !show);
    if (!show && wasOpen && !open) {
      wasOpen = false; state = "idle";
      bar.classList.remove("sy-open"); btn.setAttribute("aria-expanded", "false");
      btn.focus();
      return;
    }
    if (!show) return;
    if (open && !wasOpen) {
      wasOpen = true; state = "open";
      if (openTimer) { clearInterval(openTimer); openTimer = 0; }
      hideConnect();
      bar.classList.add("sy-open"); btn.setAttribute("aria-expanded", "true");
      setHint(); say("");
      setTimeout(function () { focusPanel(f); }, 60);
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
    /* the chat panel lives in an iframe: put focus on its text box when we can reach it, else on the iframe itself */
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

  /* Clock starts when the chat script is ready, not when the reader tapped.
     If the script was already ready, the clock starts now. */
  function clockStart() {
    if (scriptReadyAt && attemptAt && scriptReadyAt > attemptAt) return scriptReadyAt;
    return Date.now();
  }
  function openPanel() {
    if (dismissed) return;
    var f = widgetFrame();
    if (state === "open" && f && isOpenSize(f)) { focusPanel(f); return; }
    if (window.webchatAPI && typeof window.webchatAPI.fillMessage === "function") {
      window.webchatAPI.fillMessage("", WIDGET_ID);
    } else if (!f) {
      location.hash = "#webchat-fill-message?webchat-widgetId=" + encodeURIComponent(WIDGET_ID);
    }
    if (f && isOpenSize(f)) sync();
    if (openTimer) return;
    var t0 = clockStart();
    var budget = openBudget();
    openTimer = setInterval(function () {
      var fr = widgetFrame();
      if (fr && isOpenSize(fr)) sync();
      if (state === "open" || dismissed) { clearInterval(openTimer); openTimer = 0; return; }
      if (Date.now() - t0 > budget) {
        clearInterval(openTimer);
        openTimer = 0;
        if (state === "loading") {
          state = "error";
          showConnect(true);
        }
      }
    }, 300);
  }

  /* One script tag, shared by the idle warm-up and by every tap. */
  function loadSdk(priority) {
    if (window.webchatAPI) {
      if (!scriptReadyAt) scriptReadyAt = Date.now();
      return Promise.resolve();
    }
    if (sdkPromise) return sdkPromise;
    preconnect();
    sdkPromise = new Promise(function (resolve, reject) {
      function ok() {
        scriptReadyAt = Date.now();
        resolve();
      }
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
    dismissed = false;
    asked = true;
    attemptAt = Date.now();
    state = "loading";
    showConnect(false);
    loadSdk("high").then(function () {
      if (dismissed) return;
      observe();
      openPanel();
    }).catch(function () {
      if (dismissed) return;
      state = "error";
      showConnect(true);
    });
  }
  function retry() {
    if (openTimer) { clearInterval(openTimer); openTimer = 0; }
    start();
  }

  /* Idle preload only after Accept analytics, and not on Save-Data or 2G.
     requestIdleCallback's timeout is the fallback when the main thread never goes idle.
     Browsers without requestIdleCallback get a short timer instead.
     Armed from the load event so the fetch cannot compete with first paint or LCP. */
  function scheduleQuietLoad() {
    if (!accepted() || slowLink()) return;
    preconnect();
    if (quietArmed) return;
    quietArmed = true;
    var ran = false;
    function go() {
      if (ran || !accepted()) return;
      ran = true;
      loadSdk("low").then(function () { if (!asked) observe(); }).catch(function () {});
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
  window.SLI.closeChat = function () { dismiss(); };

  function boot() {
    build();
    if (accepted()) scheduleQuietLoad();
    else if (!answered()) watchConsent();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
