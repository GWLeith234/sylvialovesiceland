/* Zone heroes, homepage zone swap, and South story maps.
   Owner flag: tips ("While you're here") and interest buttons.
   Set to false to remove both. Default on. George chose map + While you're here tips + interest buttons (Dec 5, 2026, 11:29 AM CST, relayed by CoS). The merge still needs his yes on this PR.
   Do not add tap counting, analytics, cookies, or ids here.
   See docs/south-map-tap-counting-PLAN.md (PLAN ONLY, needs legal review).

   Zone map centres (keyless embed, no API key):
   Reykjavík     64.1466, -21.9426   z12   capital centre
   South         63.6500, -20.0500   z7    Þorlákshöfn through Múlakvísl
   Westfjords    65.8500, -22.9000   z7    west fjords
   East          65.1500, -14.4000   z7    east fjords and Egilsstaðir
   North         65.8000, -18.2000   z7    Akureyri toward Húsavík
   West          64.9000, -22.4000   z7    Snæfellsnes and Borgarfjörður
   Reykjanes     63.9200, -22.5000   z9    peninsula

   Zone photo crops (design pack v4, object-position):
   South 50% 62%, Reykjavík 36% 50%, Westfjords 62% 45%, North 50% 48%,
   East 66% 50%, West 62% 50%, Reykjanes 58% 50%.
   Credits are the handoff HTML on each zone. Westfjords is Látrabjarg 929,
   Steinninn, CC BY 4.0. Reykjavík chip is "Capital area".
*/
var SHOW_SOUTH_TIPS = true;

(function () {
  var INTEREST_KEY = "iceland365-interest";
  var HOME_ALL = {
    title: "Everywhere worth visiting in Iceland.",
    kicker: "Travel · live · explore · all year",
    dek: "Thundering waterfalls, black sand beaches, nights when the sky catches fire. Plus the roads, weather and ferries that get you there.",
    photo: "img/banner-west.jpg",
    alt: "Búðakirkja, the black church at Búðir on Snæfellsnes",
    crop: "62% 50%",
    credit: 'Photo: <a href="https://commons.wikimedia.org/wiki/File:The_Black_Church_in_Iceland.jpg">Daniel Oberhaus</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'
  };
  var CLASS_ZONE = {
    "z-reykjavik": "reykjavik",
    "z-south": "south",
    "z-westfjords": "westfjords",
    "z-east": "east",
    "z-north": "north",
    "z-west": "west",
    "z-reykjanes": "reykjanes"
  };
  var southStories = null;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function num(n) {
    var x = Number(n);
    return isFinite(x) ? String(x) : "0";
  }

  function embedSrc(lat, lng, zoom, withMarker) {
    var la = num(lat);
    var ln = num(lng);
    var z = num(zoom);
    var src = "https://maps.google.com/maps?ll=" + la + "," + ln + "&z=" + z + "&output=embed";
    if (withMarker) src += "&q=" + la + "," + ln;
    return src;
  }

  function creditHtml(c) {
    if (!c || !c.title) return "";
    var html = "Photo: <a href=\"" + esc(c.titleHref || "#") + "\">" + esc(c.title) + "</a>";
    if (c.author && c.licence && c.licenceHref) {
      var authorHref = c.authorHref || c.titleHref || "#";
      html += " by <a href=\"" + esc(authorHref) + "\">" + esc(c.author) + "</a>, ";
      html += "<a href=\"" + esc(c.licenceHref) + "\">" + esc(c.licence) + "</a>";
    } else if (c.gap) {
      html += ". " + esc(c.gap);
    }
    return html;
  }

  function paintCredit(el, credit) {
    if (!el) return;
    var html = credit && credit.html ? credit.html : creditHtml(credit);
    if (!html) {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    el.hidden = false;
    el.innerHTML = html;
  }

  function setPhoto(img, src, srcset, sizes, alt, crop) {
    img.src = src;
    img.alt = alt;
    img.style.objectPosition = crop || "50% 50%";
    if (srcset) {
      img.setAttribute("srcset", srcset);
      img.setAttribute("sizes", sizes || "100vw");
    } else {
      img.removeAttribute("srcset");
      img.removeAttribute("sizes");
    }
  }

  function getJSON(url, done) {
    var req = new XMLHttpRequest();
    req.open("GET", url, true);
    req.onload = function () {
      if (req.status >= 200 && req.status < 300) {
        try { done(JSON.parse(req.responseText)); } catch (e) { done(null); }
      } else done(null);
    };
    req.onerror = function () { done(null); };
    req.send();
  }

  function revealHero() {
    var hero = document.getElementById("home-hero");
    if (!hero) return;
    var margin = 195;
    try {
      var parsed = parseFloat(window.getComputedStyle(hero).scrollMarginTop);
      if (parsed) margin = parsed;
    } catch (e) {}
    var y = hero.getBoundingClientRect().top + window.pageYOffset - margin;
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, y < 0 ? 0 : y);
    root.style.scrollBehavior = prev;
  }

  function zoneFromHash() {
    var raw = (location.hash || "").replace(/^#/, "");
    if (!raw && location.search) {
      raw = new URLSearchParams(location.search).get("zone") || "";
    }
    return raw;
  }

  function initHome(zones) {
    var hero = document.getElementById("home-hero");
    if (!hero || !zones) return;
    var photo = document.getElementById("home-hero-photo");
    var title = document.getElementById("home-hero-title");
    var kicker = document.getElementById("home-hero-kicker");
    var dek = document.getElementById("home-hero-dek");
    var chip = document.getElementById("home-hero-chip");
    var open = document.getElementById("home-hero-open");
    var credit = document.getElementById("home-hero-credit");

    function selectZone(id, shouldScroll) {
      var buttons = hero.querySelectorAll(".zone-select button");
      for (var i = 0; i < buttons.length; i++) {
        var on = buttons[i].getAttribute("data-zone") === id;
        buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
      }
      if (id === "all" || !zones[id]) {
        setPhoto(photo, HOME_ALL.photo, "", "", HOME_ALL.alt, HOME_ALL.crop);
        kicker.textContent = HOME_ALL.kicker;
        title.textContent = HOME_ALL.title;
        dek.hidden = false;
        dek.textContent = HOME_ALL.dek;
        chip.hidden = true;
        chip.textContent = "";
        open.hidden = true;
        open.removeAttribute("href");
        if (credit) {
          credit.hidden = false;
          credit.innerHTML = HOME_ALL.credit;
        }
      } else {
        var z = zones[id];
        setPhoto(photo, z.photo, z.srcset, z.sizes, z.alt, z.crop);
        kicker.textContent = "Visit Iceland";
        title.textContent = z.title;
        dek.hidden = true;
        chip.hidden = false;
        chip.textContent = z.chip;
        open.hidden = false;
        open.href = z.page;
        open.textContent = "Open " + z.title + " >";
        paintCredit(credit, z.credit);
      }
      if (shouldScroll) revealHero();
    }

    hero.querySelectorAll(".zone-select button").forEach
      ? hero.querySelectorAll(".zone-select button").forEach(function (btn) {
          btn.addEventListener("click", function () {
            selectZone(btn.getAttribute("data-zone"), true);
          });
        })
      : (function () {
          var btns = hero.querySelectorAll(".zone-select button");
          for (var i = 0; i < btns.length; i++) {
            (function (btn) {
              btn.addEventListener("click", function () {
                selectZone(btn.getAttribute("data-zone"), true);
              });
            })(btns[i]);
          }
        })();

    var mapLinks = document.querySelectorAll(".iceland-map a.z");
    for (var m = 0; m < mapLinks.length; m++) {
      (function (a) {
        a.addEventListener("mousedown", function (e) {
          e.preventDefault();
        });
        a.addEventListener("click", function (e) {
          var zone = null;
          var cls = a.getAttribute("class") || "";
          var parts = cls.split(/\s+/);
          for (var p = 0; p < parts.length; p++) {
            if (CLASS_ZONE[parts[p]]) zone = CLASS_ZONE[parts[p]];
          }
          if (!zone || !zones[zone]) return;
          e.preventDefault();
          selectZone(zone, false);
          revealHero();
          setTimeout(revealHero, 60);
        });
      })(mapLinks[m]);
    }

    var start = zoneFromHash();
    if (start && (start === "all" || zones[start])) selectZone(start, true);
    else selectZone("all", false);
  }

  function ensureFrame(map, lat, lng, zoom, withMarker) {
    var frame = map.querySelector("iframe");
    var title = map.getAttribute("data-title") || "Map";
    var autoload = map.getAttribute("data-autoload") === "1";
    if (!frame) {
      frame = document.createElement("iframe");
      frame.setAttribute("loading", autoload ? "eager" : "lazy");
      frame.setAttribute("title", title + ". Drag to pan, scroll or use the controls to zoom.");
      frame.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
      map.insertBefore(frame, map.firstChild);
    }
    armMapStatus(map, frame);
    frame.src = embedSrc(lat, lng, zoom, withMarker);
    map.classList.add("is-live");
    map.classList.remove("is-fail");
    return frame;
  }

  function armMapStatus(map, frame) {
    if (map.getAttribute("data-status-armed") === "1") return;
    map.setAttribute("data-status-armed", "1");
    var hold = map.querySelector(".gmap-hold");
    var fail = map.querySelector(".gmap-fail");
    var settled = false;
    function showFail() {
      if (settled && map.classList.contains("is-ready")) return;
      settled = true;
      map.classList.add("is-fail");
      map.classList.remove("is-ready");
      if (hold) hold.hidden = true;
      if (fail) fail.hidden = false;
    }
    function showReady() {
      settled = true;
      map.classList.add("is-ready");
      map.classList.remove("is-fail");
      if (hold) hold.hidden = true;
      if (fail) fail.hidden = true;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      showFail();
      return;
    }
    var timer = setTimeout(function () {
      if (!map.classList.contains("is-ready")) showFail();
    }, 10000);
    frame.addEventListener("load", function () {
      clearTimeout(timer);
      showReady();
    });
    window.addEventListener("offline", showFail);
  }

  function hideSingleBadge(map) {
    if (map.getAttribute("data-mode") !== "single") return;
    var pins = map.querySelector(".gmap-pins");
    if (pins) pins.innerHTML = "";
    var shield = map.querySelector(".gmap-shield");
    if (shield) shield.hidden = true;
  }

  function armSingleHide(map) {
    var shield = map.querySelector(".gmap-shield");
    if (!shield || shield.getAttribute("data-armed") === "1") return;
    shield.setAttribute("data-armed", "1");
    function onGesture(e) {
      if (map.getAttribute("data-mode") !== "single") return;
      if (e.target && e.target.closest && e.target.closest(".south-pin")) return;
      hideSingleBadge(map);
    }
    shield.addEventListener("pointerdown", onGesture);
    shield.addEventListener("mousedown", onGesture);
    shield.addEventListener("wheel", onGesture, { passive: true });
    window.addEventListener("blur", function () {
      var frame = map.querySelector("iframe");
      if (frame && document.activeElement === frame) hideSingleBadge(map);
    });
  }

  function project(lat, lng, cLat, cLng, zoom, w, h) {
    var scale = 256 * Math.pow(2, zoom);
    function x(lon) { return ((lon + 180) / 360) * scale; }
    function y(la) {
      var s = Math.sin(la * Math.PI / 180);
      var sClamped = Math.max(-0.9999, Math.min(0.9999, s));
      return (0.5 - Math.log((1 + sClamped) / (1 - sClamped)) / (4 * Math.PI)) * scale;
    }
    return {
      left: w / 2 + (x(lng) - x(cLng)),
      top: h / 2 + (y(lat) - y(cLat))
    };
  }

  function pinNode(pin, left, top, w) {
    var el = document.createElement(pin.page ? "a" : "button");
    el.className = "south-pin";
    if (pin.page) el.href = pin.page;
    else el.type = "button";
    el.style.left = left + "px";
    el.style.top = top + "px";
    if (left > w * 0.62) el.className += " label-left";
    var label = esc(pin.name);
    if (pin.approximate) label += " <span class=\"pin-approx\">Approximate</span>";
    el.innerHTML = "<span class=\"south-pin-num\">" + esc(pin.n) + "</span><span class=\"south-pin-label\">" + label + "</span>";
    var story = pin.page ? ". Opens the story." : ".";
    var approx = pin.approximate ? " Approximate." : "";
    el.setAttribute("aria-label", pin.n + ". " + pin.name + approx + story);
    return el;
  }

  function layoutOverview(map, stories) {
    var box = map.querySelector(".gmap-pins");
    if (!box) return;
    box.innerHTML = "";
    var w = map.clientWidth || 360;
    var h = map.clientHeight || 300;
    var cLat = Number(map.getAttribute("data-lat"));
    var cLng = Number(map.getAttribute("data-lng"));
    var zoom = Number(map.getAttribute("data-zoom"));
    for (var i = 0; i < stories.length; i++) {
      var pin = stories[i];
      var pt = project(pin.lat, pin.lng, cLat, cLng, zoom, w, h);
      var el = pinNode(pin, pt.left, pt.top, w);
      (function (pinRef, node) {
        node.addEventListener("click", function (e) {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button === 1) return;
          e.preventDefault();
          enterSingle(map, stories, pinRef);
        });
      })(pin, el);
      box.appendChild(el);
    }
    var shield = map.querySelector(".gmap-shield");
    if (shield) shield.hidden = false;
  }

  function focusLine(map, pin) {
    var box = map.parentNode.querySelector(".gmap-focus");
    if (!box) return;
    var line = box.querySelector(".gmap-focus-line");
    var link = box.querySelector(".gmap-focus-story");
    var text = pin.n + ". " + pin.name;
    if (pin.approximate) text += " (Approximate)";
    if (line) line.textContent = text;
    if (link) {
      if (pin.page) {
        link.hidden = false;
        link.href = pin.page;
        link.textContent = "Open the story";
      } else {
        link.hidden = true;
        link.removeAttribute("href");
      }
    }
    box.hidden = false;
  }

  function enterSingle(map, stories, pin) {
    map.setAttribute("data-mode", "single");
    map._stories = stories;
    ensureFrame(map, pin.lat, pin.lng, pin.zoom || 11, true);
    var box = map.querySelector(".gmap-pins");
    box.innerHTML = "";
    var el = pinNode(pin, 0, 0, map.clientWidth || 300);
    el.style.left = "50%";
    el.style.top = "50%";
    el.className += " is-single";
    el.addEventListener("click", function (e) {
      if (!pin.page) {
        e.preventDefault();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button === 1) return;
      e.preventDefault();
      window.location.href = pin.page;
    });
    box.appendChild(el);
    var shield = map.querySelector(".gmap-shield");
    if (shield) shield.hidden = false;
    armSingleHide(map);
    focusLine(map, pin);
  }

  function showOverview(map, stories) {
    map.setAttribute("data-mode", "overview");
    ensureFrame(
      map,
      map.getAttribute("data-lat"),
      map.getAttribute("data-lng"),
      map.getAttribute("data-zoom"),
      false
    );
    layoutOverview(map, stories);
    var focus = map.parentNode.querySelector(".gmap-focus");
    if (focus) focus.hidden = true;
  }

  function paintLiveSouth() {
    if (!southStories) return;
    var maps = document.querySelectorAll(".gmap.is-live[data-pins='south']");
    for (var i = 0; i < maps.length; i++) {
      if (maps[i].getAttribute("data-mode") !== "single") showOverview(maps[i], southStories);
    }
  }

  function loadZoneMap(map) {
    var stories = southStories;
    var single = map.getAttribute("data-single") === "1";
    var autoload = map.getAttribute("data-autoload") === "1";
    if (single) {
      map.setAttribute("data-mode", "single");
      ensureFrame(
        map,
        map.getAttribute("data-lat"),
        map.getAttribute("data-lng"),
        map.getAttribute("data-zoom") || 11,
        true
      );
      var pins = map.querySelector(".gmap-pins");
      if (pins) {
        pins.innerHTML = "";
        var name = map.getAttribute("data-place") || "Place";
        var fake = {
          n: map.getAttribute("data-pin") || "1",
          name: name,
          page: map.getAttribute("data-page") || null,
          approximate: map.getAttribute("data-approx") === "1",
          lat: Number(map.getAttribute("data-lat")),
          lng: Number(map.getAttribute("data-lng")),
          zoom: Number(map.getAttribute("data-zoom") || 11)
        };
        var el = pinNode(fake, 0, 0, map.clientWidth || 300);
        el.style.left = "50%";
        el.style.top = "50%";
        el.className += " is-single";
        if (fake.page) {
          el.addEventListener("click", function (e) {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
            e.preventDefault();
            window.location.href = fake.page;
          });
        }
        pins.appendChild(el);
      }
      var shield = map.querySelector(".gmap-shield");
      if (shield) shield.hidden = false;
    } else if (map.getAttribute("data-pins") === "south" && stories) {
      showOverview(map, stories);
    } else if (map.getAttribute("data-pins") === "south") {
      map.setAttribute("data-mode", "overview");
      ensureFrame(
        map,
        map.getAttribute("data-lat"),
        map.getAttribute("data-lng"),
        map.getAttribute("data-zoom"),
        false
      );
    } else {
      map.setAttribute("data-mode", "overview");
      ensureFrame(
        map,
        map.getAttribute("data-lat"),
        map.getAttribute("data-lng"),
        map.getAttribute("data-zoom"),
        autoload
      );
    }
  }

  function initZoneMaps() {
    var maps = document.querySelectorAll(".gmap");
    for (var i = 0; i < maps.length; i++) {
      (function (map) {
        if (map.getAttribute("data-wired") === "1") return;
        var btn = map.querySelector(".gmap-show");
        var autoload = map.getAttribute("data-autoload") === "1";
        if (!btn && !autoload) return;
        map.setAttribute("data-wired", "1");
        armSingleHide(map);
        if (autoload) {
          loadZoneMap(map);
        } else if (btn) {
          btn.setAttribute("data-wired", "1");
          btn.addEventListener("click", function () {
            loadZoneMap(map);
          });
        }
        var back = map.parentNode.querySelector(".gmap-back");
        if (back) {
          back.addEventListener("click", function () {
            if (southStories) showOverview(map, southStories);
          });
        }
        window.addEventListener("resize", function () {
          if (map.getAttribute("data-mode") === "overview" && southStories && map.classList.contains("is-live") && map.getAttribute("data-pins") === "south") {
            layoutOverview(map, southStories);
          }
        });
      })(maps[i]);
    }
  }

  function applyInterest(value) {
    var lists = document.querySelectorAll("[data-south-tips]");
    for (var i = 0; i < lists.length; i++) {
      var root = lists[i];
      var buttons = root.querySelectorAll("[data-interest]");
      for (var b = 0; b < buttons.length; b++) {
        var id = buttons[b].getAttribute("data-interest");
        buttons[b].setAttribute("aria-pressed", value && id === value ? "true" : "false");
      }
      var items = root.querySelectorAll("li[data-interest]");
      for (var n = 0; n < items.length; n++) {
        items[n].classList.remove("is-on", "is-dim");
        if (!value) continue;
        if (items[n].getAttribute("data-interest") === value) items[n].classList.add("is-on");
        else items[n].classList.add("is-dim");
      }
      var empty = root.querySelector(".interest-empty");
      if (empty) empty.hidden = value !== "hot-springs";
    }
  }

  function initInterest() {
    var blocks = document.querySelectorAll("[data-south-tips]");
    if (!SHOW_SOUTH_TIPS) {
      for (var i = 0; i < blocks.length; i++) blocks[i].parentNode.removeChild(blocks[i]);
      return;
    }
    var saved = "";
    try { saved = localStorage.getItem(INTEREST_KEY) || ""; } catch (e) { saved = ""; }
    if (saved !== "food" && saved !== "hikes" && saved !== "hot-springs") saved = "";
    applyInterest(saved);
    for (var r = 0; r < blocks.length; r++) {
      (function (root) {
        var buttons = root.querySelectorAll("[data-interest]");
        for (var b = 0; b < buttons.length; b++) {
          buttons[b].addEventListener("click", function (ev) {
            var id = ev.currentTarget.getAttribute("data-interest");
            try { localStorage.setItem(INTEREST_KEY, id); } catch (err) {}
            applyInterest(id);
          });
        }
        var clear = root.querySelector("[data-interest-clear]");
        if (clear) {
          clear.addEventListener("click", function () {
            try { localStorage.removeItem(INTEREST_KEY); } catch (err2) {}
            applyInterest("");
          });
        }
      })(blocks[r]);
    }
  }

  function paintZoneCredits(zones) {
    if (!zones) return;
    var nodes = document.querySelectorAll("[data-credit]");
    for (var i = 0; i < nodes.length; i++) {
      var id = nodes[i].getAttribute("data-credit");
      if (zones[id]) paintCredit(nodes[i], zones[id].credit);
    }
  }

  function boot() {
    initInterest();
    initZoneMaps();
    getJSON("data/zone-heroes.json", function (data) {
      var zones = data && data.zones ? data.zones : null;
      paintZoneCredits(zones);
      initHome(zones);
    });
    getJSON("data/south-places.json", function (data) {
      southStories = data && data.stories ? data.stories : null;
      paintLiveSouth();
      var pending = document.querySelectorAll(".gmap[data-autoload='1'][data-pins='south']");
      for (var s = 0; s < pending.length; s++) {
        if (southStories && pending[s].classList.contains("is-live") && pending[s].getAttribute("data-mode") !== "single") {
          showOverview(pending[s], southStories);
        }
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else boot();
})();
