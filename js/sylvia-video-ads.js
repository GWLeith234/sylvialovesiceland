/* Sprint 3 in-feed Sylvia video cards stay static. This script only runs the
   once-per-session mini slide-up, chat prompts, and the Shorts dialog bridge. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) api.boot(root);
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this), function () {
  "use strict";

  var ID_RE = /^[A-Za-z0-9_-]{11}$/;
  var SESSION_KEY = "i365_sylvia_slideup_seen";
  var BOOK_HOST = "gilsi.tourdesk.is";
  var PAGE_ROOT = "";
  if (typeof document !== "undefined" && document.currentScript) {
    var src = String(document.currentScript.getAttribute("src") || "");
    var cut = src.indexOf("js/sylvia-video-ads.js");
    PAGE_ROOT = cut > 0 ? src.slice(0, cut) : "";
  }

  function validId(value) {
    return ID_RE.test(String(value || "").trim());
  }

  function icelandDate(now) {
    var d = now || new Date();
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Atlantic/Reykjavik",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(d);
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  function fnv1a(str) {
    var h = 0x811c9dc5;
    var utf8 = unescape(encodeURIComponent(String(str || "")));
    for (var i = 0; i < utf8.length; i++) {
      h ^= utf8.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function hostOf(url) {
    try {
      return new URL(String(url || "")).hostname;
    } catch (e) {
      return "";
    }
  }

  function itemValid(item, today) {
    if (!item || typeof item !== "object") return false;
    if (typeof item.id !== "string" || !item.id) return false;
    if (item.enabled !== true) return false;
    if (!validId(item.youtubeId)) return false;
    if (typeof item.title !== "string" || !item.title) return false;
    if (item.eyebrow !== "Sylvia's Pick" && item.eyebrow !== "Ask Sylvia") return false;
    if (typeof item.caption !== "string" || !item.caption) return false;
    if (typeof item.poster !== "string" || !/^img\/video\/[A-Za-z0-9._-]+$/.test(item.poster)) return false;
    if (typeof item.bookUrl !== "string" || item.bookUrl.indexOf("https://") !== 0) return false;
    if (hostOf(item.bookUrl) !== BOOK_HOST) return false;
    if (typeof item.sylviaPrompt !== "string" || !item.sylviaPrompt) return false;
    if (item.placement !== "in-feed" && item.placement !== "slide-up" && item.placement !== "both") return false;
    if (item.expiresAt != null) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(item.expiresAt))) return false;
      if (String(item.expiresAt) < String(today || icelandDate())) return false;
    }
    return true;
  }

  function placementOk(item, placement) {
    return item.placement === "both" || item.placement === placement;
  }

  function itemsById(data) {
    var map = {};
    (data && data.items || []).forEach(function (item) {
      if (item && item.id) map[item.id] = item;
    });
    return map;
  }

  function filterList(ids, data, placement, today) {
    var map = itemsById(data);
    var out = [];
    (ids || []).forEach(function (id) {
      var item = map[id];
      if (itemValid(item, today) && placementOk(item, placement)) out.push(item);
    });
    return out;
  }

  function rotationIds(data, slug, category) {
    var rot = (data && data.rotation) || {};
    if (rot.bySlug && rot.bySlug[slug]) return { ids: rot.bySlug[slug], exact: true };
    if (category && rot.byCategory && rot.byCategory[category]) return { ids: rot.byCategory[category], exact: false };
    return { ids: rot.default || [], exact: false };
  }

  function selectItem(data, opts) {
    opts = opts || {};
    var slug = String(opts.slug || "");
    var category = String(opts.category || "");
    var placement = opts.placement || "in-feed";
    var today = opts.today || icelandDate();
    var present = opts.presentIds || [];
    if (!data || data.version !== 1) return null;
    if ((data.excludeSlugs || []).indexOf(slug) !== -1) return null;
    var chosen = rotationIds(data, slug, category);
    var list = filterList(chosen.ids, data, placement, today);
    if (!list.length) list = filterList((data.rotation && data.rotation.default) || [], data, placement, today);
    if (!list.length) return null;
    var start = 0;
    if (chosen.exact) start = 0;
    else start = fnv1a(slug) % list.length;
    var i;
    for (i = 0; i < list.length; i++) {
      var item = list[(start + i) % list.length];
      if (present.indexOf(item.youtubeId) === -1) return item;
    }
    return null;
  }

  function scrollDepth(scrollY, scrollHeight, innerHeight) {
    var denom = Number(scrollHeight) - Number(innerHeight);
    if (!(denom > 0)) return null;
    return Number(scrollY) / denom;
  }

  function sessionConsumed(store, memory) {
    if (memory) return true;
    try {
      return !!(store && store.getItem(SESSION_KEY));
    } catch (e) {
      return !!memory;
    }
  }

  function writeSession(store, value) {
    try {
      if (store) store.setItem(SESSION_KEY, value);
    } catch (e) {}
    return value;
  }

  function boot(win) {
    var document = win.document;
    var started = false;

    function ready(fn) {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
      else fn();
    }

    function openChat(prompt, returnTarget) {
      if (returnTarget && typeof returnTarget.focus === "function") {
        try { returnTarget.focus({ preventScroll: true }); } catch (e) { returnTarget.focus(); }
      }
      if (win.SLI && typeof win.SLI.openChat === "function") win.SLI.openChat(prompt);
    }

    function visible(el) {
      if (!el) return false;
      var st = win.getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden") return false;
      var r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }

    function launcher() {
      var btn = document.getElementById("sylvia-bar-btn");
      if (visible(btn)) return btn;
      var bar = document.getElementById("sylvia-bar");
      if (visible(bar)) return bar;
      return document.querySelector(".sva-card .sva-ask") || document.querySelector(".sva-card .yt-facade-play");
    }

    ready(function () {
      if (started) return;
      started = true;
      var body = document.body;
      if (!body || !body.hasAttribute("data-sva-page")) return;

      document.addEventListener("click", function (event) {
        var node = event.target;
        if (!node || !node.closest) return;
        var ask = node.closest("[data-sva-chat]");
        if (!ask) return;
        if (ask.closest("#shorts-dialog") || ask.closest("#sva-slide")) return;
        event.preventDefault();
        openChat(ask.getAttribute("data-sva-chat") || "", launcher());
      });

      win.addEventListener("click", function (event) {
        var node = event.target;
        if (!node || !node.closest) return;
        var ask = node.closest("#shorts-dialog [data-sva-chat]");
        if (!ask) return;
        event.preventDefault();
        event.stopPropagation();
        var dialog = document.getElementById("shorts-dialog");
        if (dialog && dialog.open) dialog.close();
        openChat(ask.getAttribute("data-sva-chat") || "", launcher());
      }, true);

      var page = body.getAttribute("data-sva-page") || "";
      var slug = body.getAttribute("data-sva-slug") || "";
      var category = body.getAttribute("data-sva-category") || "";
      var slideOff = body.getAttribute("data-sva-slideup") === "off";
      var path = String((win.location && win.location.pathname) || "");
      var file = path.split("/").pop() || "";
      var slidePage = (page === "article" || page === "guide") && !slideOff;
      if (file === "index.html" || file === "" || file === "roads.html") slidePage = false;
      if (/^region-/.test(file) || file === "news.html" || file === "events.html") slidePage = false;
      if (!slidePage) return;

      var memoryFlag = "";
      var pending = false;
      var shown = false;
      var launchedDialog = false;
      var slideItem = null;
      var cardEl = null;
      var cachedW = 0;
      var cachedH = 0;
      var raf = 0;
      var escapeLock = false;

      function store() {
        try { return win.sessionStorage; } catch (e) { return null; }
      }

      function consumed() {
        return sessionConsumed(store(), memoryFlag);
      }

      function mark(value) {
        memoryFlag = writeSession(store(), value);
      }

      function blocked() {
        if (body.classList.contains("sy-drawer-open") || body.classList.contains("sy-live-chat")) return true;
        var drawer = document.getElementById("sy-drawer");
        if (visible(drawer)) return true;
        if (document.querySelector("dialog[open]")) return true;
        if (body.classList.contains("nav-open")) return true;
        var search = document.getElementById("hd-search-panel");
        if (search && search.classList.contains("is-open")) return true;
        var alertDetails = document.getElementById("st-alert-details");
        if (alertDetails && (alertDetails.open || alertDetails.getAttribute("open") != null) && visible(alertDetails)) return true;
        if (document.querySelector(".yt-facade-media iframe, .shorts-media iframe")) return true;
        var active = document.activeElement;
        if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return true;
        return false;
      }

      function measureBottom(card) {
        var probe = document.createElement("div");
        probe.setAttribute("aria-hidden", "true");
        probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;visibility:hidden;pointer-events:none;height:var(--sva-bottom)";
        card.appendChild(probe);
        var h = probe.offsetHeight;
        card.removeChild(probe);
        if (h) return h;
        var computed = parseFloat(win.getComputedStyle(card).bottom);
        return isFinite(computed) ? computed : 136;
      }

      function intendedRect(card) {
        var width = cachedW || card.offsetWidth;
        var height = cachedH || card.offsetHeight;
        if (!cachedW && width) cachedW = width;
        if (!cachedH && height) cachedH = height;
        var rightGap = parseFloat(win.getComputedStyle(card).right) || 12;
        var right = win.innerWidth - rightGap;
        var left = right - width;
        var bottomDist = measureBottom(card);
        var bottom = win.innerHeight - bottomDist;
        var top = bottom - height;
        return { left: left, right: right, top: top, bottom: bottom, width: width, height: height };
      }

      function intersects(a, b) {
        var w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        var h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        return w > 0 && h > 0;
      }

      function expand(rect, n) {
        return {
          left: rect.left - n,
          right: rect.right + n,
          top: rect.top - n,
          bottom: rect.bottom + n
        };
      }

      function bookingNodes() {
        return document.querySelectorAll('[data-booking-cta], .mf-booking a, .mf-booking button, .book-tour-list a, .book-browse, .mf-tour-prompt button, .mf-tour-prompt a, main a[href^="https://gilsi.tourdesk.is"], article a[href*="gilsi.tourdesk.is"], .sva-card');
      }

      function applyAvoid(card, hide) {
        if (hide) {
          card.classList.add("sva-avoid");
          card.setAttribute("inert", "");
          card.style.pointerEvents = "none";
        } else {
          card.classList.remove("sva-avoid");
          card.removeAttribute("inert");
          card.style.pointerEvents = "";
        }
      }

      function checkCollision() {
        if (!cardEl || cardEl.hidden) return;
        var rect = intendedRect(cardEl);
        var padded = expand(rect, 8);
        var hide = false;
        var header = document.querySelector(".site-hd");
        if (header) {
          var hb = header.getBoundingClientRect();
          if (hb.height > 0 && rect.top < hb.bottom + 8) hide = true;
        }
        Array.prototype.forEach.call(document.querySelectorAll(".slot-alert"), function (alert) {
          if (hide || !visible(alert)) return;
          if (intersects(padded, alert.getBoundingClientRect())) hide = true;
        });
        ["#thumb-nav", "#sli-consent", "#sylvia-bar"].forEach(function (sel) {
          if (hide) return;
          var el = document.querySelector(sel);
          if (!visible(el)) return;
          if (intersects(padded, el.getBoundingClientRect())) hide = true;
        });
        Array.prototype.forEach.call(bookingNodes(), function (el) {
          if (hide) return;
          if (el.closest("#sva-slide") || el.closest("#shorts-dialog")) return;
          if (el.closest(".site-hd")) return;
          if (!visible(el)) return;
          if (intersects(padded, el.getBoundingClientRect())) hide = true;
        });
        applyAvoid(cardEl, hide);
      }

      function schedule() {
        if (raf) return;
        raf = win.requestAnimationFrame(function () {
          raf = 0;
          onScroll();
          checkCollision();
        });
      }

      function fillSlide(card, item) {
        while (card.firstChild) card.removeChild(card.firstChild);
        var media = document.createElement("div");
        media.className = "sva-slide-media";
        var play = document.createElement("button");
        play.type = "button";
        play.className = "sva-slide-play";
        play.setAttribute("aria-haspopup", "dialog");
        play.setAttribute("aria-controls", "shorts-dialog");
        play.setAttribute("aria-label", "Watch video: " + item.title);
        var img = document.createElement("img");
        img.src = PAGE_ROOT + item.poster;
        img.width = 450;
        img.height = 800;
        img.alt = "";
        img.decoding = "async";
        img.addEventListener("error", function () {
          if (img.parentNode) img.parentNode.removeChild(img);
        });
        var icon = document.createElement("span");
        icon.className = "sva-slide-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
        play.appendChild(img);
        play.appendChild(icon);
        media.appendChild(play);

        var copy = document.createElement("div");
        copy.className = "sva-slide-copy";
        var title = document.createElement("div");
        title.className = "sva-slide-title";
        var titleText = document.createElement("span");
        titleText.className = "sva-slide-title-text";
        titleText.textContent = item.title;
        title.appendChild(titleText);
        var actions = document.createElement("div");
        actions.className = "sva-slide-actions";
        var watch = document.createElement("button");
        watch.type = "button";
        watch.className = "sva-watch";
        watch.setAttribute("aria-haspopup", "dialog");
        watch.setAttribute("aria-controls", "shorts-dialog");
        watch.textContent = "Watch & Book";
        var ask = document.createElement("button");
        ask.type = "button";
        ask.className = "sva-ask";
        ask.setAttribute("data-sva-chat", item.sylviaPrompt);
        ask.textContent = "Ask Sylvia";
        actions.appendChild(watch);
        actions.appendChild(ask);
        var meta = document.createElement("div");
        meta.className = "sva-slide-meta";
        var pick = document.createElement("span");
        pick.textContent = "Our desk's pick";
        var dot = document.createElement("span");
        dot.setAttribute("aria-hidden", "true");
        dot.textContent = " · ";
        var partner = document.createElement("span");
        partner.textContent = "Partner link";
        meta.appendChild(pick);
        meta.appendChild(dot);
        meta.appendChild(partner);
        copy.appendChild(title);
        copy.appendChild(actions);
        copy.appendChild(meta);

        var close = document.createElement("button");
        close.type = "button";
        close.className = "sva-slide-close";
        close.setAttribute("aria-label", "Dismiss Sylvia video pick");
        var x = document.createElement("span");
        x.setAttribute("aria-hidden", "true");
        x.textContent = "\u00d7";
        close.appendChild(x);

        card.appendChild(media);
        card.appendChild(copy);
        card.appendChild(close);
      }

      function ensureCard() {
        var card = document.getElementById("sva-slide");
        if (!card) {
          card = document.createElement("aside");
          card.id = "sva-slide";
          card.className = "sva-slide";
          card.setAttribute("aria-label", "Sylvia video pick");
          card.hidden = true;
          body.appendChild(card);
        }
        cardEl = card;
        return card;
      }

      function hideCard(remove) {
        if (!cardEl) return;
        cardEl.hidden = true;
        body.classList.remove("sva-slide-active");
        if (remove && cardEl.parentNode) cardEl.parentNode.removeChild(cardEl);
        if (remove) cardEl = null;
        shown = false;
      }

      function showCard() {
        if (!slideItem || consumed()) return;
        if (blocked()) {
          pending = true;
          return;
        }
        var card = ensureCard();
        fillSlide(card, slideItem);
        card.hidden = false;
        card.classList.add("is-entering");
        void card.offsetHeight;
        mark("shown");
        shown = true;
        pending = false;
        body.classList.add("sva-slide-active");
        card.classList.remove("is-entering");
        cachedW = card.offsetWidth;
        cachedH = card.offsetHeight;
        checkCollision();
      }

      function dismissCard() {
        var hadFocus = cardEl && cardEl.contains(document.activeElement);
        mark("dismissed");
        hideCard(true);
        if (hadFocus) {
          var target = launcher();
          if (target) {
            try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
          }
        }
      }

      function dialogFooter(item) {
        var wrap = document.createElement("div");
        wrap.className = "sva-dialog-actions";
        var pick = document.createElement("p");
        pick.className = "sva-pick";
        pick.textContent = "Our desk's pick";
        var disclosure = document.createElement("p");
        disclosure.className = "sva-disclosure";
        disclosure.textContent = "Partner link. Iceland365 may earn a commission if you book.";
        var book = document.createElement("a");
        book.className = "sva-book";
        book.setAttribute("data-booking-cta", "");
        book.href = item.bookUrl;
        book.target = "_blank";
        book.rel = "noopener sponsored";
        book.setAttribute("aria-label", "Check availability and book: " + item.title + ", Partner link");
        book.textContent = "Check availability and book";
        var ask = document.createElement("button");
        ask.type = "button";
        ask.className = "sva-ask";
        ask.setAttribute("data-sva-chat", item.sylviaPrompt);
        ask.textContent = "Ask Sylvia";
        wrap.appendChild(pick);
        wrap.appendChild(disclosure);
        wrap.appendChild(book);
        wrap.appendChild(ask);
        return wrap;
      }

      function ensureBridge(item) {
        var bridge = document.querySelector(".shorts-card.sva-bridge");
        if (!bridge) {
          bridge = document.createElement("div");
          bridge.className = "shorts-card sva-bridge";
          bridge.hidden = true;
          bridge.setAttribute("inert", "");
          body.appendChild(bridge);
        }
        while (bridge.firstChild) bridge.removeChild(bridge.firstChild);
        bridge.setAttribute("data-yt-id", item.youtubeId);
        bridge.setAttribute("data-yt-kind", "short");
        bridge.setAttribute("data-yt-title", item.title);
        var media = document.createElement("div");
        media.className = "shorts-media";
        var play = document.createElement("button");
        play.type = "button";
        play.className = "yt-facade-play";
        play.setAttribute("aria-label", "Watch video: " + item.title);
        media.appendChild(play);
        var foot = document.createElement("div");
        foot.className = "shorts-foot";
        foot.appendChild(dialogFooter(item));
        bridge.appendChild(media);
        bridge.appendChild(foot);
        return play;
      }

      function openDialog() {
        if (!slideItem || !validId(slideItem.youtubeId)) return;
        var dialog = document.getElementById("shorts-dialog");
        if (!dialog) return;
        mark("opened");
        var play = ensureBridge(slideItem);
        launchedDialog = true;
        play.click();
        if (dialog.open) hideCard(true);
        else launchedDialog = false;
      }

      function onScroll() {
        if (consumed() && !shown) return;
        var depth = scrollDepth(win.scrollY || win.pageYOffset || 0, document.documentElement.scrollHeight, win.innerHeight);
        if (depth == null) return;
        if (depth >= 0.5) {
          pending = true;
          if (!shown && !consumed()) showCard();
        }
        if (pending && !shown && !consumed()) showCard();
      }

      function loadData() {
        var url = PAGE_ROOT + "data/sylvia-video-ads.json";
        return fetch(url, { credentials: "same-origin" }).then(function (res) {
          if (!res.ok) throw new Error("missing");
          return res.json();
        });
      }

      ensureCard();

      loadData().then(function (data) {
        var infeed = document.querySelector(".sva-card");
        var preferred = null;
        if (infeed) {
          var id = infeed.getAttribute("data-sva-id");
          preferred = itemsById(data)[id] || null;
          if (preferred && !(itemValid(preferred) && placementOk(preferred, "slide-up"))) preferred = null;
        }
        slideItem = preferred || selectItem(data, {
          slug: slug,
          category: category,
          placement: "slide-up"
        });
        if (!slideItem || !validId(slideItem.youtubeId)) {
          slideItem = null;
          return;
        }
        if (consumed()) {
          hideCard(true);
          return;
        }
        onScroll();
      }).catch(function () {
        slideItem = null;
      });

      document.addEventListener("click", function (event) {
        var node = event.target;
        if (!node || !node.closest || !cardEl) return;
        if (node.closest(".sva-slide-close")) {
          event.preventDefault();
          dismissCard();
          return;
        }
        if (node.closest(".sva-slide-play") || node.closest(".sva-watch")) {
          event.preventDefault();
          openDialog();
          return;
        }
        var ask = node.closest("#sva-slide [data-sva-chat]");
        if (ask) {
          event.preventDefault();
          event.stopPropagation();
          mark("opened");
          var target = launcher();
          hideCard(true);
          openChat(ask.getAttribute("data-sva-chat") || "", target);
        }
      });

      document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape" || event.repeat || escapeLock) return;
        if (!cardEl || cardEl.hidden) return;
        if (document.querySelector("dialog[open]")) return;
        if (body.classList.contains("sy-drawer-open") || body.classList.contains("sy-live-chat") || body.classList.contains("nav-open")) return;
        var search = document.getElementById("hd-search-panel");
        if (search && search.classList.contains("is-open")) return;
        var alertDetails = document.getElementById("st-alert-details");
        if (alertDetails && alertDetails.open) return;
        escapeLock = true;
        dismissCard();
        setTimeout(function () { escapeLock = false; }, 0);
      });

      var dialog = document.getElementById("shorts-dialog");
      if (dialog) {
        dialog.addEventListener("close", function () {
          if (!launchedDialog) return;
          launchedDialog = false;
          setTimeout(function () {
            if (body.classList.contains("sy-drawer-open") || body.classList.contains("sy-live-chat")) return;
            var target = launcher();
            if (target) {
              try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
            }
          }, 0);
        });
      }

      win.addEventListener("scroll", schedule, { passive: true });
      win.addEventListener("resize", schedule);
      win.addEventListener("orientationchange", schedule);
      if (win.visualViewport) win.visualViewport.addEventListener("resize", schedule);
      document.addEventListener("focusin", schedule);
      document.addEventListener("focusout", schedule);
      win.addEventListener("pageshow", function () {
        if (consumed() && cardEl) hideCard(true);
        schedule();
      });

      if (win.ResizeObserver) {
        var ro = new ResizeObserver(schedule);
        ["thumb-nav", "sli-consent", "sylvia-bar", "sva-slide"].forEach(function (id) {
          var el = document.getElementById(id);
          if (el) ro.observe(el);
        });
      }
      if (win.MutationObserver) {
        var mo = new MutationObserver(schedule);
        mo.observe(body, { childList: true, attributes: true, attributeFilter: ["class"] });
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class"] });
      }
    });
  }

  return {
    ID_RE: ID_RE,
    SESSION_KEY: SESSION_KEY,
    validId: validId,
    icelandDate: icelandDate,
    fnv1a: fnv1a,
    itemValid: itemValid,
    selectItem: selectItem,
    scrollDepth: scrollDepth,
    sessionConsumed: sessionConsumed,
    writeSession: writeSession,
    boot: boot
  };
});
