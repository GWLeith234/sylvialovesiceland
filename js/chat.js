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
  var PROMPTS = [
    "Suggest a tour for me",
    "What should I know before driving today?",
    "Plan a South Coast day",
    "Where can I eat near Vík?"
  ];
  var TOUR_FILL = "Suggest a tour for me. What tours would you recommend for my trip?";
  var openerEl = null;
  var chatActive = false;
  var inertAdded = [];
  var liveObs = null;
  function asset(p) {
    var tag = document.querySelector('script[src*="chat.js"]');
    var src = tag ? (tag.getAttribute("src") || "") : "";
    var i = src.indexOf("js/chat.js");
    return (i > 0 ? src.slice(0, i) : "") + p;
  }
  var FACE =
    '<picture>' +
      '<source type="image/webp" srcset="' + asset("img/sylvia-bar-96.webp") + ' 96w, ' + asset("img/sylvia-bar-192.webp") + ' 192w" sizes="40px">' +
      '<img class="sy-face" src="' + asset("img/sylvia-bar-96.jpg") + '" srcset="' + asset("img/sylvia-bar-96.jpg") + ' 96w, ' + asset("img/sylvia-bar-192.jpg") + ' 192w" sizes="40px" alt="" width="40" height="40">' +
    "</picture>";

  window.SLI = window.SLI || {};
  var bar, btn, live, state = "idle"; /* idle | waiting-consent | loading | open | error */
  var consentTimer = 0, io = null, wasOpen = false;
  var sdkPromise = null, quietArmed = false, openTimer = 0;
  var liveWatchArmed = false;
  var chatArmed = false;
  var scriptReadyAt = 0, attemptAt = 0, asked = false, dismissed = false;

  function keepDrawerEscapeFocus() {
    if (chatArmed) return;
    var d = document.getElementById("sy-drawer");
    if (!d || d.hidden) return;
    var closeBtn = d.querySelector(".sy-drawer-close");
    if (!closeBtn) return;
    var active = document.activeElement;
    if (active === closeBtn) return;
    if (active && d.contains(active) && active !== widgetFrame()) return;
    try { closeBtn.focus({ preventScroll: true }); } catch (e) { closeBtn.focus(); }
  }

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
    if (msg) {
      say(msg);
      var ttl = bar && bar.querySelector(".sy-ttl");
      if (ttl) ttl.textContent = "Ask Sylvia";
    } else if (h.hasAttribute("data-html")) {
      h.innerHTML = h.getAttribute("data-html");
    }
    if (bar) bar.classList.toggle("sy-hint", false);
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
    bar.className = "sy-bar sylvia-fab";
    bar.innerHTML =
      '<button type="button" class="sy-btn" id="sylvia-bar-btn" aria-haspopup="dialog" aria-expanded="false" aria-label="Ask Sylvia, your AI travel expert, about Iceland">' +
        FACE +
        '<span class="sy-txt"><span class="sy-ttl">Ask Sylvia</span>' +
        '<span class="sy-sub">Your AI travel expert<span class="sy-where"> · Iceland</span></span></span>' +
        '<span class="sy-go" aria-hidden="true">Chat</span>' +
      "</button>" +
      '<div class="sy-chips" role="group" aria-label="Ask Sylvia prompts"></div>' +
      '<span class="sy-live" role="status" aria-live="polite"></span>';
    document.body.appendChild(bar);
    document.documentElement.classList.add("sy-on");
    btn = bar.querySelector(".sy-btn");
    live = bar.querySelector(".sy-live");
    var chips = bar.querySelector(".sy-chips");
    PROMPTS.forEach(function (label) {
      var c = document.createElement("button");
      c.type = "button";
      c.textContent = label;
      c.addEventListener("click", function () { tap(label); });
      c.setAttribute("aria-controls", "sy-drawer");
      chips.appendChild(c);
    });
    btn.addEventListener("click", function () { tap(PROMPTS[0]); });
    btn.setAttribute("aria-controls", "sy-drawer");
    document.addEventListener("keydown", onKey, true);
  }

  function pageContext() {
    var title = (document.querySelector("h1") || {}).textContent || document.title || "Iceland365";
    var path = location.pathname;
    var kind = "this page";
    if (document.body.classList.contains("story-page")) kind = "this story";
    else if (path.indexOf("/directory") !== -1) kind = "the directory";
    else if (/index\.html$/.test(path) || /\/$/.test(path)) kind = "the homepage";
    return { title: title.replace(/\s+/g, " ").trim(), kind: kind };
  }

  function drawer() {
    var el = document.getElementById("sy-drawer");
    if (el) return el;
    el = document.createElement("aside");
    el.id = "sy-drawer";
    el.className = "sy-drawer";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "sy-drawer-title");
    el.innerHTML =
      '<div class="sy-drawer-hd">' +
        '<img src="' + asset("sylvia.jpg") + '" alt="" width="44" height="44">' +
        '<div><h2 id="sy-drawer-title">Ask Sylvia</h2><p>Your AI travel expert · Iceland</p></div>' +
        '<button type="button" class="sy-drawer-close" aria-label="Close Ask Sylvia">×</button>' +
      "</div>" +
      '<div class="sy-drawer-follow" id="sy-drawer-follow"></div>' +
      '<p class="sy-drawer-status" id="sy-drawer-status"></p>' +
      '<div id="mf-live-slot"></div>' +
      '<details id="mf-related"><summary>Related stories</summary>' +
        '<p class="sy-drawer-ctx" id="sy-drawer-ctx" hidden></p>' +
        '<div class="sy-drawer-body" id="sy-drawer-body"></div>' +
      "</details>" +
      '<button type="button" class="sy-drawer-live" id="sy-drawer-live" hidden>Open live chat</button>';
    el.querySelector(".sy-drawer-close").addEventListener("click", function () { dismiss(); });
    el.querySelector("#sy-drawer-live").addEventListener("click", function () { startLive(); });
    document.body.appendChild(el);
    watchLiveSlot();
    return el;
  }

  function basePrefix() {
    var p = location.pathname;
    if (p.indexOf("/directory/") === -1) return "";
    var depth = p.split("/directory/")[1].split("/").filter(Boolean).length;
    var up = "";
    for (var i = 0; i < depth + 1; i++) up += "../";
    return up;
  }

  var drawerFill = 0;
  function fillDrawer(prompt) {
    var el = drawer();
    var ctx = pageContext();
    var prefix = basePrefix();
    var fillId = ++drawerFill;
    el.querySelector("#sy-drawer-ctx").textContent = "Page context: " + ctx.kind + " · " + ctx.title;
    el.querySelector("#sy-drawer-status").textContent = prompt
      ? "Sylvia will use this prompt: " + prompt
      : "Ask about weather, roads, this story, or a place in the directory.";
    var body = el.querySelector("#sy-drawer-body");
    body.innerHTML = "<p>Grounded links from Iceland365:</p>";
    var story = document.querySelector(".latest a[href*='article-'], .article h1");
    if (document.body.classList.contains("story-page")) {
      var a = document.createElement("a");
      a.className = "sy-cite";
      a.href = prefix + "news.html";
      a.innerHTML = "<strong>More Iceland365 news</strong><small>Open the news list</small>";
      body.appendChild(a);
    }
    fetch(prefix + "data/articles.json", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
      if (fillId !== drawerFill) return;
      if (!data || !data.articles) return;
      var seen = {};
      data.articles.slice(0, 3).forEach(function (art) {
        if (!art || !art.href || seen[art.href]) return;
        seen[art.href] = 1;
        var link = document.createElement("a");
        link.className = "sy-cite";
        link.href = prefix + art.href;
        link.innerHTML = "<strong>" + String(art.title || "").replace(/</g, "") + "</strong><small>" + String(art.region || "Iceland") + " · news</small>";
        body.appendChild(link);
      });
      var dir = document.createElement("a");
      dir.className = "sy-cite";
      dir.href = prefix + "directory/";
      dir.innerHTML = "<strong>Find Icelandic businesses</strong><small>Directory · 7 regions</small>";
      body.appendChild(dir);
    }).catch(function () {});
    var follow = el.querySelector("#sy-drawer-follow");
    follow.innerHTML = "";
    var first = document.createElement("button");
    first.type = "button";
    first.textContent = PROMPTS[0];
    first.addEventListener("click", function () {
      pendingPrompt = TOUR_FILL;
      fillComposer(TOUR_FILL);
    });
    follow.appendChild(first);
    var related = el.querySelector("#mf-related");
    var oldMore = related.querySelector(".mf-more-wrap");
    if (oldMore) oldMore.parentNode.removeChild(oldMore);
    var more = document.createElement("div");
    more.className = "mf-more-wrap";
    var line = document.createElement("p");
    line.className = "mf-more-q";
    line.textContent = "More questions";
    more.appendChild(line);
    PROMPTS.slice(1).forEach(function (label) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mf-more-btn";
      b.textContent = label;
      b.addEventListener("click", function () {
        pendingPrompt = label;
        fillComposer(label);
      });
      more.appendChild(b);
    });
    related.insertBefore(more, body);
    related.open = false;
    el.hidden = false;
    document.body.classList.add("sy-drawer-open");
    lockPage(true);
    alignLive();
  }

  function fillComposer(prompt) {
    if (prompt && window.webchatAPI && typeof window.webchatAPI.fillMessage === "function") {
      window.webchatAPI.fillMessage(prompt, WIDGET_ID);
    }
  }

  function lockPage(on) {
    if (on) {
      Array.prototype.forEach.call(document.body.children, function (el) {
        if (el.id === "sy-drawer" || el.id === "sy-connect") return;
        if (el.tagName === "SCRIPT") return;
        if (!el.hasAttribute("inert")) {
          el.setAttribute("inert", "");
          el.setAttribute("data-sy-inert", "1");
          if (inertAdded.indexOf(el) === -1) inertAdded.push(el);
        }
      });
      document.documentElement.style.overflow = "hidden";
    } else {
      inertAdded.forEach(function (el) {
        if (el.getAttribute("data-sy-inert") === "1") {
          el.removeAttribute("inert");
          el.removeAttribute("data-sy-inert");
        }
      });
      Array.prototype.forEach.call(document.querySelectorAll("[data-sy-inert]"), function (el) {
        el.removeAttribute("inert");
        el.removeAttribute("data-sy-inert");
      });
      inertAdded = [];
      document.documentElement.style.overflow = "";
    }
  }

  function hideLiveStatus() {
    var status = document.getElementById("sy-drawer-status");
    if (!status) return;
    status.textContent = "";
    status.hidden = true;
  }

  function alignLive() {
    var slot = document.getElementById("mf-live-slot");
    var f = widgetFrame();
    var drawerEl = document.getElementById("sy-drawer");
    if (!slot || !drawerEl || drawerEl.hidden) return;
    if (window.visualViewport && window.innerWidth <= 990) {
      drawerEl.style.top = window.visualViewport.offsetTop + "px";
      drawerEl.style.height = window.visualViewport.height + "px";
    }
    if (!f) return;
    var r = slot.getBoundingClientRect();
    var h = Math.max(0, Math.round(r.height));
    var w = Math.max(0, Math.round(r.width));
    f.style.setProperty("position", "fixed", "important");
    f.style.setProperty("top", Math.round(r.top) + "px", "important");
    f.style.setProperty("left", Math.round(r.left) + "px", "important");
    f.style.setProperty("right", "auto", "important");
    f.style.setProperty("bottom", "auto", "important");
    f.style.setProperty("width", w + "px", "important");
    f.style.setProperty("height", h + "px", "important");
    f.style.setProperty("max-width", w + "px", "important");
    f.style.setProperty("max-height", h + "px", "important");
    document.documentElement.style.setProperty("--mf-live-w", w + "px");
    document.documentElement.style.setProperty("--mf-live-h", h + "px");
    document.documentElement.style.setProperty("--mf-live-t", Math.round(r.top) + "px");
    document.documentElement.style.setProperty("--mf-live-l", Math.round(r.left) + "px");
    f.style.setProperty("min-width", "0", "important");
    f.style.setProperty("min-height", "0", "important");
    f.style.setProperty("margin", "0", "important");
    f.style.setProperty("border", "0", "important");
    f.style.setProperty("z-index", "2147483120", "important");
    f.style.setProperty("pointer-events", "auto", "important");
    if (h > 40 && w > 40) hideLiveStatus();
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
        '<img class="sy-connect-face" src="' + asset("sylvia.jpg") + '" alt="" width="56" height="56">' +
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
    var d = document.getElementById("sy-drawer");
    var el = document.getElementById("sy-connect");
    var drawerOpen = (d && !d.hidden) || document.body.classList.contains("sy-drawer-open") || document.body.classList.contains("sy-live-chat");
    var connectOpen = el && !el.hidden;
    if (!drawerOpen && !connectOpen) return;
    e.preventDefault();
    e.stopPropagation();
    dismiss();
  }
  function dismiss() {
    dismissed = true;
    asked = false;
    chatArmed = false;
    state = "idle";
    wasOpen = false;
    if (openTimer) { clearInterval(openTimer); openTimer = 0; }
    hideConnect();
    var d = document.getElementById("sy-drawer");
    if (d) {
      d.hidden = true;
      d.style.top = "";
      d.style.height = "";
    }
    document.body.classList.remove("sy-drawer-open");
    document.body.classList.remove("sy-live-chat");
    if (bar) bar.classList.remove("sy-open");
    if (btn) btn.setAttribute("aria-expanded", "false");
    lockPage(false);
    chatActive = false;
    var f = widgetFrame();
    if (f) {
      f.classList.add("sy-hide-launcher");
      f.style.pointerEvents = "none";
    }
    var restore = openerEl || btn;
    if (restore) {
      try { restore.focus({ preventScroll: true }); } catch (e) { restore.focus(); }
    }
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

  var pendingPrompt = "";
  function tap(prompt) {
    if (prompt) pendingPrompt = prompt === PROMPTS[0] ? TOUR_FILL : prompt;
    if (!pendingPrompt) pendingPrompt = TOUR_FILL;
    openerEl = document.activeElement;
    chatArmed = false;
    fillDrawer(pendingPrompt || "");
    startLive();
    var closeBtn = document.querySelector("#sy-drawer .sy-drawer-close");
    var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (closeBtn && (coarse || window.innerWidth <= 990)) {
      try { closeBtn.focus({ preventScroll: true }); } catch (e) { closeBtn.focus(); }
    }
  }
  function startLive() {
    var prompt = pendingPrompt || "";
    document.body.classList.add("sy-live-chat");
    if (state === "loading") { return; }
    if (state === "error") { retry(); return; }
    if (state === "open") {
      var f = widgetFrame();
      if (f) focusPanel(f);
      if (prompt && window.webchatAPI && typeof window.webchatAPI.fillMessage === "function") {
        window.webchatAPI.fillMessage(prompt, WIDGET_ID);
      }
      return;
    }
    start(prompt);
  }

  /* ---- widget ---- */
  function widgetFrame() { return document.getElementById("webchat-floating-iframe-" + WIDGET_ID); }

  function isOpenSize(f) {
    if (chatActive) return true;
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
      wasOpen = true; state = "open"; chatActive = true;
      if (openTimer) { clearInterval(openTimer); openTimer = 0; }
      hideConnect();
      hideLiveStatus();
      bar.classList.add("sy-open"); btn.setAttribute("aria-expanded", "true");
      setHint(); say("");
      alignLive();
      if (pendingPrompt) fillComposer(pendingPrompt);
      setTimeout(function () {
        keepDrawerEscapeFocus();
        alignLive();
      }, 60);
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
      new MutationObserver(function () {
        sync();
        var d = document.getElementById("sy-drawer");
        var slot = document.getElementById("mf-live-slot");
        if (!d || d.hidden || !slot) return;
        var sr = slot.getBoundingClientRect();
        var ir = f.getBoundingClientRect();
        if (Math.abs(ir.height - sr.height) > 2 || Math.abs(ir.width - sr.width) > 2 || Math.abs(ir.top - sr.top) > 2) alignLive();
      }).observe(f, { attributes: true, attributeFilter: ["style"] });
      f.addEventListener("load", function () {
        hideLiveStatus();
        alignLive();
        sync();
        keepDrawerEscapeFocus();
      });
      f.addEventListener("pointerdown", function () { chatArmed = true; });
      f.addEventListener("focus", function () { keepDrawerEscapeFocus(); });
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

  function start(prompt) {
    dismissed = false;
    asked = true;
    attemptAt = Date.now();
    state = "loading";
    fillDrawer(prompt || "");
    document.body.classList.add("sy-live-chat");
    var status = document.getElementById("sy-drawer-status");
    if (status) status.textContent = GREET;
    loadSdk("high").then(function () {
      if (dismissed) return;
      observe();
      openPanel();
      if (prompt && window.webchatAPI && typeof window.webchatAPI.fillMessage === "function") {
        window.webchatAPI.fillMessage(prompt, WIDGET_ID);
      }
    }).catch(function () {
      if (dismissed) return;
      state = "error";
      var st = document.getElementById("sy-drawer-status");
      if (st) st.textContent = FAIL;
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
  window.SLI.openChat = function (prompt) {
    if (navigator.userActivation && !navigator.userActivation.isActive) {
      /* not a tap (for example ?chat=1 on load): nothing loads; the bar just draws the eye */
      if (bar) { bar.classList.add("sy-nudge"); setTimeout(function () { bar.classList.remove("sy-nudge"); }, 2400); }
      return;
    }
    tap(prompt);
  };
  window.SLI.closeChat = function () { dismiss(); };

  function queryFlag(name) {
    try { return new URLSearchParams(location.search).get(name) === "1"; } catch (e) { return false; }
  }
  var qrSylviaOpened = false;
  function consentSettled() {
    if (queryFlag("sylvia")) return true;
    if (document.getElementById("sli-consent")) return false;
    return answered();
  }
  function pwaHoldingSylvia() {
    return false;
  }
  function openSylviaFromQr() {
    if (!queryFlag("sylvia") || qrSylviaOpened) return;
    if (!consentSettled() || pwaHoldingSylvia()) return;
    qrSylviaOpened = true;
    tap();
  }
  function watchQrSylvia() {
    if (!queryFlag("sylvia")) return;
    openSylviaFromQr();
    if (qrSylviaOpened) return;
    document.addEventListener("i365-pwa-qr-done", openSylviaFromQr);
    var t = setInterval(function () {
      openSylviaFromQr();
      if (qrSylviaOpened) clearInterval(t);
    }, 150);
    if (window.MutationObserver && document.body) {
      var mo = new MutationObserver(function () {
        openSylviaFromQr();
        if (qrSylviaOpened) mo.disconnect();
      });
      mo.observe(document.body, { childList: true, subtree: true });
      mo.observe(document.documentElement, { childList: true, subtree: true });
    }
  }

  function watchLiveSlot() {
    var slot = document.getElementById("mf-live-slot");
    if (slot && window.ResizeObserver) {
      if (liveObs) liveObs.disconnect();
      liveObs = new ResizeObserver(alignLive);
      liveObs.observe(slot);
    }
    if (!liveWatchArmed) {
      liveWatchArmed = true;
      window.addEventListener("resize", alignLive);
      if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", alignLive);
        window.visualViewport.addEventListener("scroll", alignLive);
      }
      setInterval(function () {
        var d = document.getElementById("sy-drawer");
        if (d && !d.hidden) {
          alignLive();
          keepDrawerEscapeFocus();
        }
      }, 250);
      window.addEventListener("blur", function () {
        setTimeout(keepDrawerEscapeFocus, 0);
      });
    }
    var related = document.getElementById("mf-related");
    if (related && related.getAttribute("data-sy-toggle") !== "1") {
      related.setAttribute("data-sy-toggle", "1");
      related.addEventListener("toggle", function () {
        alignLive();
        requestAnimationFrame(alignLive);
      });
    }
  }

  function boot() {
    build();
    watchLiveSlot();
    if (accepted()) scheduleQuietLoad();
    else if (!answered()) watchConsent();
    watchQrSylvia();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
