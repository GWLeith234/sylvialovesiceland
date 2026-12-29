/* Iceland365 PWA: registers the service worker and shows the "Add to home screen" prompt.
 * - Does not call gtag and does not read the analytics choice. It only checks whether the #sli-consent banner is on
 *   screen, so the prompt never stacks on top of it. When the visitor installs, it stores a same-tab note
 *   (sessionStorage sli_pwa_install_events) that js/ga.js may send after they accept analytics, and never before.
 * - Prompt: at the bottom of the screen, above the Ask Sylvia dock,
 *   not before 12 s on the page AND the reader's first scroll, not while the consent banner is open, once per 14 days at most, never when already installed.
 * - ?pwa=1 (Iceland Today QR): same prompt on arrival, with no 12 s wait, no first-scroll wait, and no 14-day cooldown.
 *   Still hidden when already installed or the kill switch is off. QR scans do not wait for the consent banner.
 *   Android shows Add when beforeinstallprompt is ready, otherwise a short install hint. iOS Safari shows Share, then Add to Home Screen.
 *   When ?sylvia=1 is also present, this prompt finishes first so Ask Sylvia can open after it.
 * - Stored on the device: localStorage "iceland365_pwa_prompt" (shown, dismissed or installed), and, only in this tab,
 *   sessionStorage "sli_pwa_install_events" until analytics accepts or refuses it. This file sends nothing off the device.
 * - When a new service worker replaces an existing controller, a fixed "Refresh now" bar asks the
 *   open tab to reload. The first-ever install does not show it (controllerchange is ignored until a controller existed).
 * - KILL SWITCH: set ENABLED to false (or replace sw.js with sw.kill.js). See docs/PWA.md. */
(function () {
  "use strict";
  var ENABLED = true;
  var KEY = "iceland365_pwa_prompt";
  var DAYS = 14;
  var DWELL_MS = 12000;
  var script = document.currentScript;
  var base = new URL("../", script && script.src ? script.src : location.href);
  var swUrl = new URL("sw.js", base).href;
  var scopeUrl = base.href;

  function read() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function write(s) { try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), s: s })); } catch (e) { /* private mode: prompt may show again next visit */ } }
  function standalone() { return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true; }
  function queryFlag(name) {
    try { return new URLSearchParams(location.search).get(name) === "1"; } catch (e) { return false; }
  }
  var qrPwa = queryFlag("pwa");
  var qrSylvia = queryFlag("sylvia");
  function allowed() {
    if (standalone()) return false;
    var r = read();
    if (r && r.s === "installed") return false;
    if (qrPwa) return true;
    if (!r) return true;
    return Date.now() - r.t > DAYS * 86400000;
  }

  /* ---- service worker ---- */
  var hadController = false;
  var updateBar = null;
  if ("serviceWorker" in navigator) {
    if (!ENABLED) {
      navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { if (r.scope === scopeUrl) r.unregister(); }); });
      if (window.caches) caches.keys().then(function (ks) { ks.forEach(function (k) { if (k.indexOf("iceland365-pwa-") === 0) caches.delete(k); }); });
      return;
    }
    hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      /* First visit: the installing worker claims the page. That is not an update. */
      if (!hadController) {
        hadController = true;
        return;
      }
      showUpdateBar();
    });
    window.addEventListener("load", function () {
      /* On load, not on an idle timeout: installability checks the worker as soon as the page has loaded. */
      navigator.serviceWorker.register(swUrl, { scope: scopeUrl, updateViaCache: "none" }).catch(function () {});
    });
  } else if (!ENABLED) { return; }

  /* ---- shared bits ---- */
  function headerBottom() { var h = document.querySelector(".site-hd"); return h ? Math.round(h.getBoundingClientRect().bottom) : 0; }
  var styled = false;
  function css() {
    if (styled) return; styled = true;
    var st = document.createElement("style");
    st.textContent =
      ".i365-pwa{position:fixed;left:calc(12px + env(safe-area-inset-left,0px));right:calc(12px + env(safe-area-inset-right,0px));z-index:50;max-width:440px;margin:0 auto;box-sizing:border-box;background:#fff;color:#243028;" +
      "border:1px solid #dce6e0;border-left:4px solid #1F4D3A;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.18);padding:12px 14px;" +
      "font:14px/1.45 \"Open Sans\",system-ui,sans-serif}" +
      ".i365-pwa strong{display:block;font:700 15px/1.3 \"Open Sans\",system-ui,sans-serif;color:#163528;margin:0 0 2px}" +
      ".i365-pwa p{margin:0}" +
      ".i365-pwa .row{display:flex;gap:8px;margin-top:10px}" +
      ".i365-pwa button{min-height:44px;padding:8px 14px;border-radius:6px;font:700 14px \"Open Sans\",system-ui,sans-serif;cursor:pointer;border:2px solid #1F4D3A;background:#fff;color:#163528}" +
      ".i365-pwa button.go{background:#1F4D3A;color:#fff}" +
      ".i365-pwa button:focus-visible{outline:3px solid #1F4D3A;outline-offset:2px}" +
      ".i365-pwa svg{vertical-align:-3px;margin:0}" +
      ".i365-pwa.b{top:auto!important;bottom:calc(var(--sy-h,56px) + env(safe-area-inset-bottom,0px) + 8px)}" +
      ".i365-update{position:fixed;left:calc(12px + env(safe-area-inset-left,0px));right:calc(12px + env(safe-area-inset-right,0px));" +
      "top:calc(var(--hd,143px) + var(--st-alert-h,0px) + var(--header-ad-h,0px) + 8px);z-index:46;max-width:440px;margin:0 auto;" +
      "box-sizing:border-box;background:#F7F4EA;color:#122126;border:1px solid #C9DDD5;border-left:4px solid #0A3D38;border-radius:8px;" +
      "box-shadow:0 4px 18px rgba(18,33,38,.16);padding:10px 12px;font:14px/1.45 \"Open Sans\",system-ui,sans-serif;" +
      "display:flex;align-items:center;flex-wrap:wrap;gap:10px}" +
      ".i365-update p{margin:0;flex:1 1 auto}" +
      ".i365-update .i365-update-actions{display:flex;flex-wrap:nowrap;align-items:center;gap:8px;white-space:nowrap;flex:0 0 auto}" +
      ".i365-update button{min-height:44px;padding:8px 12px;border-radius:6px;font:700 14px \"Open Sans\",system-ui,sans-serif;cursor:pointer;" +
      "border:2px solid #0A3D38;background:#fff;color:#122126;white-space:nowrap}" +
      ".i365-update button.go{background:#0A3D38;color:#F7F4EA}" +
      ".i365-update button:focus-visible{outline:3px solid #0A3D38;outline-offset:2px}" +
      "body:has(#sli-consent) .i365-update{z-index:46}" +
      ".i365-pwa.qr{z-index:2147482500;padding:8px 10px;max-width:none;left:0;right:0;border-radius:0}" +
      ".i365-pwa.qr strong{font-size:13px;display:inline;margin:0 8px 0 0}" +
      ".i365-pwa.qr p{display:inline}" +
      ".i365-pwa.qr .row{display:inline-flex;margin:0 0 0 8px}" +
      ".i365-pwa.qr button{min-height:36px;padding:4px 10px}" +
      "body:has(#sli-consent) .i365-pwa.qr{bottom:calc(var(--sy-h,56px) + 56px + env(safe-area-inset-bottom,0px))}";
    document.head.appendChild(st);
  }

  function hideUpdateBar() {
    if (updateBar && updateBar.parentNode) updateBar.parentNode.removeChild(updateBar);
    updateBar = null;
  }
  function showUpdateBar() {
    if (updateBar) return;
    function paint() {
      if (updateBar || !document.body) return;
      css();
      var el = document.createElement("aside");
      el.className = "i365-update";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      el.setAttribute("aria-label", "Update available");
      el.innerHTML = "<p>A new version of Iceland365 is ready.</p>" +
        "<span class=\"i365-update-actions\">" +
        "<button type=\"button\" class=\"go\" data-a=\"refresh\">Refresh now</button>" +
        "<button type=\"button\" data-a=\"dismiss\" aria-label=\"Dismiss update notice\">Dismiss</button>" +
        "</span>";
      el.addEventListener("click", function (e) {
        var a = e.target && e.target.getAttribute && e.target.getAttribute("data-a");
        if (a === "refresh") location.reload();
        else if (a === "dismiss") hideUpdateBar();
      });
      document.body.appendChild(el);
      updateBar = el;
      var go = el.querySelector("button.go");
      if (go) go.focus();
    }
    if (document.body) paint();
    else document.addEventListener("DOMContentLoaded", paint);
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && updateBar) hideUpdateBar();
  });

  /* ---- offline notice (only when the browser says it is offline) ---- */
  if (navigator.onLine === false) {
    window.addEventListener("DOMContentLoaded", function () {
      css();
      var n = document.createElement("div");
      n.className = "i365-pwa"; n.setAttribute("role", "status");
      n.style.top = (headerBottom() + 8) + "px";
      n.innerHTML = "<p>You are offline. Connect to load the latest stories.</p>";
      document.body.appendChild(n);
      setTimeout(function () { n.remove(); }, 7000);
    });
  }

  /* ---- install prompt ---- */
  var deferred = null, shown = false, timer = null, android = false, current = null, mo = null;
  var ua = navigator.userAgent || "";
  var inApp = /FBAN|FBAV|Instagram/i.test(ua);
  var ios = !inApp && (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1));
  var SHARE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#163528" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M5 11v9h14v-9"/></svg>';

  function remove(el) { if (el && el.parentNode) el.parentNode.removeChild(el); document.removeEventListener("keydown", onKey); }
  function onKey(e) { if (e.key === "Escape" && current) { write("dismissed"); remove(current); current = null; releaseSylvia(); } }

  function releaseSylvia() {
    if (!qrPwa || !qrSylvia) return;
    window.SLI = window.SLI || {};
    if (!window.SLI.qrHoldSylvia) return;
    window.SLI.qrHoldSylvia = false;
    try { document.dispatchEvent(new CustomEvent("i365-pwa-qr-done")); } catch (e) {}
  }
  function holdSylvia() {
    if (!qrPwa || !qrSylvia) return;
    window.SLI = window.SLI || {};
    window.SLI.qrHoldSylvia = true;
  }
  /* QR scans open Ask Sylvia immediately; the install prompt stays visible beside it. */
  if (qrPwa && qrSylvia) releaseSylvia();

  /* first scroll: the prompt (Android) and the add-to-home hint (iOS) wait for it, so neither covers the hero on arrival */
  var scrolled = (window.pageYOffset || 0) > 0, scrollWait = false;
  window.addEventListener("scroll", function () { scrolled = true; if (scrollWait) { scrollWait = false; show(); } }, { passive: true, once: true });

  function consentPending() {
    if (document.getElementById("sli-consent")) return true;
    try {
      var v = localStorage.getItem("sli_analytics_consent");
      if (v === "granted" || v === "denied") return false;
    } catch (e) {}
    var file = (location.pathname.split("/").pop() || "index.html");
    if (file === "demo.html" || file === "style.html") return false;
    /* ga.js is injected by site.js or loaded on directory pages. Wait until the banner appears or consent is stored. */
    if (!document.querySelector('script[src*="js/ga.js"], script[data-sli-ga]')) return true;
    return !document.getElementById("sli-consent") && !window.__i365ConsentReady;
  }
  function promptBody() {
    if (android && deferred) {
      return "<p>Open Iceland365 like an app, one tap from your home screen.</p><div class=\"row\"><button type=\"button\" class=\"go\" data-a=\"add\">Add</button><button type=\"button\" data-a=\"no\">Not now</button></div>";
    }
    if (ios) {
      return "<p>Tap Share&nbsp;" + SHARE + ", then Add&nbsp;to&nbsp;Home&nbsp;Screen.<br>No Share button? Tap the Page&nbsp;Menu button (three&nbsp;dots)&nbsp;first.</p><div class=\"row\"><button type=\"button\" data-a=\"no\">Got it</button></div>";
    }
    return "<p>Open the browser menu and choose Install app or Add to Home screen.</p><div class=\"row\"><button type=\"button\" data-a=\"no\">Got it</button></div>";
  }
  function paint(el) {
    el.innerHTML = "<strong>Add Iceland365 to your home screen</strong>" + promptBody();
  }
  function show() {
    if (shown || !allowed() || document.visibilityState === "hidden") return;
    if (!(android && deferred) && !ios && !qrPwa) return;
    if (!qrPwa && !scrolled) { scrollWait = true; return; }
    if (!qrPwa && consentPending()) return waitForConsent();
    shown = true; css();
    var el = document.createElement("aside");
    el.className = "i365-pwa"; el.setAttribute("role", "region"); el.setAttribute("aria-label", "Add Iceland365 to your home screen");
    if (qrPwa) el.className += " qr";
    if (qrPwa || document.documentElement.classList.contains("sy-on")) el.className += " b"; else el.style.top = (headerBottom() + 8) + "px";
    paint(el);
    el.addEventListener("click", function (e) {
      var a = e.target && e.target.getAttribute && e.target.getAttribute("data-a");
      if (!a) return;
      if (a === "add" && deferred) {
        var d = deferred; deferred = null;
        remove(el); current = null;
        d.prompt();
        d.userChoice.then(function (c) {
          var accepted = c && c.outcome === "accepted";
          write(accepted ? "installed" : "dismissed");
          if (accepted) rememberInstall("beforeinstallprompt_accepted");
          releaseSylvia();
        });
      } else { write("dismissed"); remove(el); current = null; releaseSylvia(); }
    });
    document.body.appendChild(el);
    current = el;
    document.addEventListener("keydown", onKey);
    write("shown"); /* counts as this period's one showing even if the visitor ignores it */
  }

  function waitForConsent() { /* try again once the consent banner is answered or never needed */
    if (mo || !window.MutationObserver) {
      setTimeout(show, qrPwa ? 120 : 400);
      return;
    }
    mo = new MutationObserver(function () {
      if (!consentPending()) { mo.disconnect(); mo = null; show(); }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(function () { if (!shown) show(); }, qrPwa ? 250 : 1500);
  }
  function schedule() {
    if (shown || !allowed()) {
      if (qrPwa && qrSylvia && !allowed()) releaseSylvia();
      return;
    }
    if (qrPwa) {
      if (timer) return;
      var ready = function () { timer = null; show(); };
      if (document.body) ready();
      else document.addEventListener("DOMContentLoaded", ready);
      return;
    }
    if (timer) return;
    var start = function () { timer = setTimeout(function () { timer = null; show(); }, DWELL_MS); };
    if (document.readyState === "complete") start(); else window.addEventListener("load", start);
  }

  /* Same-tab note only. js/ga.js sends it after Accept analytics and deletes it on No thanks. Nothing is sent from here. */
  function rememberInstall(name) {
    try {
      var k = "sli_pwa_install_events";
      var q = [];
      try { q = JSON.parse(sessionStorage.getItem(k) || "[]"); } catch (e1) { q = []; }
      if (!Array.isArray(q)) q = [];
      if (q.indexOf(name) === -1) q.push(name);
      sessionStorage.setItem(k, JSON.stringify(q));
    } catch (e2) { /* private mode: the install is not counted */ }
    try { document.dispatchEvent(new CustomEvent("i365-pwa-event")); } catch (e3) {}
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferred = e; android = true;
    if (qrPwa && shown && current) { paint(current); return; }
    schedule();
  });
  window.addEventListener("appinstalled", function () {
    write("installed");
    rememberInstall("appinstalled");
    if (current) { remove(current); current = null; }
    releaseSylvia();
  });
  if (!standalone() && (ios || qrPwa)) schedule();
})();
