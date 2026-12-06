/* Ask Sylvia sticky bar (preview/sylvia-sticky-footer).
   The bar is plain markup built here: no third-party script, iframe or request exists on any page until the visitor
   taps it AND has answered the analytics choice (js/ga.js banner). On that tap this file loads the chat widget SDK,
   then opens the panel. The widget's own floating launcher is kept hidden; this bar is the launcher.
   Phones: full-width bar, always reachable, never hides on scroll. 768 and wider: corner pill. */
(function () {
  "use strict";
  var WIDGET_ID = "df50fe75-9f19-11f1-b1e3-42c104493bd3";
  var SDK = "https://cdn.apigateway.co/webchat-client..prod/sdk.js";
  var CONSENT_KEY = "sli_analytics_consent";
  var NO_BANNER = { "demo.html": 1, "style.html": 1 }; /* pages js/ga.js skips: no analytics choice is ever asked there */
  var OPEN_MIN_H = 280; /* the widget iframe is at least this tall when its panel is open; its closed launcher or greeting is shorter */
  var WAIT_MS = 9000;
  var FACE = "sylvia.jpg";

  window.SLI = window.SLI || {};
  var bar, btn, live, state = "idle"; /* idle | waiting-consent | loading | open | error */
  var iframe = null, waitTimer = 0, io = null, wasOpen = false;

  function file() { return location.pathname.split("/").pop() || "index.html"; }
  function consent() { try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; } }
  function answered() { return !!NO_BANNER[file()] || consent() === "granted" || consent() === "denied"; }

  function say(msg) { if (live) live.textContent = msg || ""; }
  function setHint(msg) {
    var h = bar && bar.querySelector(".sy-sub");
    if (!h) return;
    if (!h.hasAttribute("data-html")) h.setAttribute("data-html", h.innerHTML);
    if (msg) h.textContent = msg; else h.innerHTML = h.getAttribute("data-html");
    if (bar) bar.classList.toggle("sy-hint", !!msg);
  }

  function build() {
    if (document.getElementById("sylvia-bar") || !document.body) return;
    bar = document.createElement("div");
    bar.id = "sylvia-bar";
    bar.className = "sy-bar";
    bar.innerHTML =
      '<button type="button" class="sy-btn" id="sylvia-bar-btn" aria-haspopup="dialog" aria-label="Ask Sylvia, your AI travel expert, about Iceland">' +
        '<img class="sy-face" src="' + FACE + '" alt="" width="40" height="40">' +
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

  /* ---- consent gate: the analytics banner is the one choice the visitor makes on this site ---- */
  function watchConsent() {
    clearInterval(waitTimer);
    waitTimer = setInterval(function () {
      if (!answered()) return;
      clearInterval(waitTimer);
      if (state === "waiting-consent") start();
    }, 250);
  }
  function showBanner() {
    if (document.getElementById("sli-consent")) return;
    var l = document.querySelector("[data-sli-consent-link]");
    if (l) l.click();
  }

  function tap() {
    if (state === "loading") return;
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

  /* ---- widget: loaded only here ---- */
  function widgetFrame() { return document.getElementById("webchat-floating-iframe-" + WIDGET_ID); }

  function isOpenSize(f) {
    var r = f.getBoundingClientRect();
    return r.height >= OPEN_MIN_H;
  }
  function sync() {
    var f = widgetFrame();
    if (!f) return;
    var open = isOpenSize(f);
    f.classList.toggle("sy-hide-launcher", !open);
    if (open && !wasOpen) {
      wasOpen = true; state = "open";
      bar.classList.add("sy-open"); btn.setAttribute("aria-expanded", "true");
      setHint(); say("");
      setTimeout(function () { focusPanel(f); }, 60);
    } else if (!open && wasOpen) {
      wasOpen = false; state = "idle";
      bar.classList.remove("sy-open"); btn.setAttribute("aria-expanded", "false");
      btn.focus();
    }
  }
  function focusPanel(f) {
    /* the vendor panel lives in an iframe: put focus on its text box when we can reach it, else on the iframe itself */
    try {
      var d = f.contentDocument;
      var t = d && d.querySelector("textarea, input:not([type=hidden]), [contenteditable=true]");
      if (t && t.offsetParent !== null) { f.focus(); t.focus(); return; }
    } catch (e) { /* cross-origin: fall through */ }
    f.focus();
  }
  function observe() {
    var f = widgetFrame();
    if (!f) return false;
    if (io) io.disconnect();
    if (window.ResizeObserver) { io = new ResizeObserver(sync); io.observe(f); }
    new MutationObserver(sync).observe(f, { attributes: true, attributeFilter: ["style"] });
    sync();
    return true;
  }

  function openPanel() {
    var f = widgetFrame();
    if (f && isOpenSize(f)) { focusPanel(f); return; }
    if (window.webchatAPI && typeof window.webchatAPI.fillMessage === "function") {
      window.webchatAPI.fillMessage("", WIDGET_ID);
    } else {
      location.hash = "#webchat-fill-message?webchat-widgetId=" + encodeURIComponent(WIDGET_ID);
    }
    /* if the panel has not opened shortly, say so instead of leaving a dead tap */
    var t0 = Date.now();
    var chk = setInterval(function () {
      var fr = widgetFrame();
      if (fr && isOpenSize(fr)) { clearInterval(chk); return; }
      if (Date.now() - t0 > WAIT_MS) {
        clearInterval(chk);
        if (state === "loading") {
          state = "idle";
          var m = "Chat did not open. Tap to try again.";
          setHint(m); say(m);
          setTimeout(function () { setHint(); }, 6000);
        }
      }
    }, 300);
  }

  function start() {
    state = "loading";
    setHint("Opening Sylvia…"); say("Opening Sylvia");
    var ready = function () { observe(); openPanel(); };
    if (window.webchatAPI) { ready(); return; }
    var pending = document.querySelector("script[data-sy-sdk]");
    if (pending) { pending.addEventListener("load", function () { setTimeout(ready, 0); }); return; }
    var s = document.createElement("script");
    s.src = SDK;
    s.defer = true;
    s.setAttribute("data-widget-id", WIDGET_ID);
    s.setAttribute("data-sy-sdk", "1");
    s.onload = function () { setTimeout(ready, 0); };
    s.onerror = function () {
      state = "idle";
      var m = "Chat could not load. Tap to try again.";
      setHint(m); say(m);
      s.remove();
      setTimeout(function () { setHint(); }, 6000);
    };
    document.head.appendChild(s);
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

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
