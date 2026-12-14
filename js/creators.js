/* Iceland365 Influencer Directory.
 * Theme matches the business directory (same saved choice).
 * Search and filters run in the browser against data/creators/index.json.
 * The apply form posts only when js/creators-config.js has a real Apps Script URL.
 */
(function () {
  "use strict";

  var THEME_KEY = "iceland365_dir_theme";

  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function theme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function applyTheme(next) {
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    var btn = qs(".theme-btn");
    if (!btn) return;
    var dark = next === "dark";
    btn.setAttribute("aria-pressed", dark ? "true" : "false");
    var label = btn.querySelector("span");
    if (label) label.textContent = dark ? "Light mode" : "Dark mode";
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function num(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function wireTheme() {
    var nav = qs(".hd-nav .wrap");
    var on = nav && nav.querySelector(".on");
    if (nav && on && nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft = Math.max(0, on.offsetLeft - nav.offsetLeft - 120);
    }
    applyTheme(theme());
    var btn = qs(".theme-btn");
    if (btn) btn.addEventListener("click", function () {
      applyTheme(theme() === "dark" ? "light" : "dark");
    });
  }

  function wireFiltersToggle() {
    var d = document.getElementById("filters");
    var st = document.getElementById("filters-state");
    if (!d || !st) return;
    var mq = window.matchMedia("(min-width: 1024px)");
    function lab() { st.textContent = d.open ? "Hide filters" : "Show filters"; }
    function sync() {
      if (mq.matches) d.setAttribute("open", "");
      else d.removeAttribute("open");
      lab();
    }
    d.addEventListener("toggle", function () {
      if (mq.matches && !d.open) { d.setAttribute("open", ""); return; }
      lab();
    });
    if (mq.addEventListener) mq.addEventListener("change", sync);
    sync();
  }

  function checked(name) {
    return qsa('input[name="' + name + '"]:checked').map(function (el) { return el.value; })
      .filter(function (v) { return v && v !== "any"; });
  }

  function setChecked(name, values) {
    var want = {};
    values.forEach(function (v) { if (v) want[v] = 1; });
    qsa('input[name="' + name + '"]').forEach(function (el) {
      el.checked = !!want[el.value];
    });
  }

  function selectValue(id) {
    var el = qs("#" + id);
    return el && el.value ? el.value : "";
  }

  function setSelect(id, value) {
    var el = qs("#" + id);
    if (el) el.value = value || "";
  }

  function syncSelectToBoxes(selectId, boxName) {
    var value = selectValue(selectId);
    if (!value) return;
    var current = checked(boxName);
    if (current.length === 1 && current[0] === value) return;
    setChecked(boxName, [value]);
  }

  function syncBoxesToSelect(boxName, selectId) {
    var values = checked(boxName);
    setSelect(selectId, values.length === 1 ? values[0] : "");
  }

  function audienceValue() {
    var picked = checked("f-aud");
    if (picked.length) return picked[0];
    return selectValue("audience");
  }

  function inBand(max, band) {
    if (!band || band === "any") return true;
    if (band === "u10") return max < 10000;
    if (band === "10-50") return max >= 10000 && max <= 50000;
    if (band === "50-250") return max >= 50001 && max <= 250000;
    if (band === "250-1000") return max >= 250001 && max <= 1000000;
    if (band === "over") return max > 1000000;
    return true;
  }

  function split(attr) {
    if (!attr) return [];
    return attr.split("|").filter(Boolean);
  }

  function overlaps(have, want) {
    if (!want.length) return true;
    return want.some(function (w) { return have.indexOf(w) !== -1; });
  }

  function cardData(card) {
    return {
      name: card.getAttribute("data-name") || "",
      handle: card.getAttribute("data-handle") || "",
      bio: card.getAttribute("data-bio") || "",
      region: card.getAttribute("data-region") || "",
      regions: split(card.getAttribute("data-regions")),
      topics: split(card.getAttribute("data-topics")),
      platforms: split(card.getAttribute("data-platforms")),
      langs: split(card.getAttribute("data-langs")),
      followers: Number(card.getAttribute("data-followers") || 0),
      added: card.getAttribute("data-added") || ""
    };
  }

  function matches(data, f) {
    if (f.q) {
      var hay = (data.name + " " + data.handle + " " + data.bio + " " + data.topics.join(" ") + " " + data.region).toLowerCase();
      if (hay.indexOf(f.q) === -1) return false;
    }
    var regions = data.regions.slice();
    if (regions.indexOf(data.region) === -1) regions.push(data.region);
    if (!overlaps(regions, f.regions)) return false;
    if (!overlaps(data.topics, f.topics)) return false;
    if (!overlaps(data.platforms, f.platforms)) return false;
    if (f.langs.length && !overlaps(data.langs, f.langs)) return false;
    if (!inBand(data.followers, f.audience)) return false;
    return true;
  }

  function readFilters() {
    syncSelectToBoxes("region", "f-region");
    syncSelectToBoxes("niche", "f-niche");
    syncSelectToBoxes("platform", "f-plat");
    var aud = selectValue("audience");
    if (aud) {
      qsa('input[name="f-aud"]').forEach(function (el) { el.checked = el.value === aud; });
    }
    return {
      q: (qs("#q") && qs("#q").value || "").trim().toLowerCase(),
      regions: checked("f-region"),
      topics: checked("f-niche"),
      platforms: checked("f-plat"),
      langs: checked("f-lang"),
      audience: audienceValue()
    };
  }

  function filtersActive(f) {
    return !!(f.q || f.regions.length || f.topics.length || f.platforms.length || f.langs.length || (f.audience && f.audience !== "any"));
  }

  function sortCards(cards, mode) {
    var list = cards.slice();
    if (mode === "az") {
      list.sort(function (a, b) {
        return cardData(a).name.localeCompare(cardData(b).name, "en");
      });
    } else if (mode === "audience") {
      list.sort(function (a, b) { return cardData(b).followers - cardData(a).followers; });
    } else if (mode === "new") {
      list.sort(function (a, b) { return cardData(b).added.localeCompare(cardData(a).added); });
    }
    return list;
  }

  function chip(label, key, value) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.setAttribute("data-clear", key);
    b.setAttribute("data-value", value);
    b.innerHTML = esc(label) + ' <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
    return b;
  }

  function renderChips(f) {
    var host = qs("#active-chips");
    if (!host) return;
    host.innerHTML = "";
    function add(name, value) { host.appendChild(chip(value, name, value)); }
    f.regions.forEach(function (v) { add("f-region", v); });
    f.topics.forEach(function (v) { add("f-niche", v); });
    f.platforms.forEach(function (v) { add("f-plat", v); });
    f.langs.forEach(function (v) { add("f-lang", v); });
    if (f.audience && f.audience !== "any") {
      var label = f.audience;
      qsa('input[name="f-aud"]').forEach(function (el) {
        if (el.value === f.audience) {
          var span = el.parentNode && el.parentNode.querySelector("span");
          if (span) label = span.textContent;
        }
      });
      host.appendChild(chip(label, "f-aud", f.audience));
    }
    if (f.q) host.appendChild(chip(f.q, "q", f.q));
    host.hidden = !host.children.length;
  }

  function applyDirectory() {
    var box = qs("#cards");
    var launch = qs("#launch");
    var empty = qs("#no-match");
    var count = qs("#res-h");
    if (!box || !count) return;
    var f = readFilters();
    var cards = qsa(".ccard", box);
    var total = cards.length;
    var mode = selectValue("sort") || "recommended";
    var shown = [];
    cards.forEach(function (card) {
      var ok = matches(cardData(card), f);
      card.hidden = !ok;
      if (ok) shown.push(card);
    });
    sortCards(shown, mode).forEach(function (card) { box.appendChild(card); });
    var n = shown.length;
    count.textContent = "Showing " + n + (n === 1 ? " listing" : " listings");
    var active = filtersActive(f);
    if (launch) launch.hidden = !(total === 0 && !active);
    if (empty) empty.hidden = !(n === 0 && (active || total > 0));
    box.hidden = n === 0;
    renderChips(f);
  }

  function clearFilters() {
    ["f-region", "f-niche", "f-plat", "f-lang"].forEach(function (name) { setChecked(name, []); });
    qsa('input[name="f-aud"]').forEach(function (el) { el.checked = el.value === "any"; });
    ["region", "niche", "platform", "audience"].forEach(function (id) { setSelect(id, ""); });
    var q = qs("#q");
    if (q) q.value = "";
    setSelect("sort", "recommended");
    applyDirectory();
  }

  function wireDirectory() {
    if (!qs("#cards")) return;
    var params = new URLSearchParams(location.search);
    if (params.get("region")) setSelect("region", params.get("region"));
    if (params.get("topic")) setSelect("niche", params.get("topic"));
    if (params.get("platform")) setSelect("platform", params.get("platform"));
    if (params.get("q") && qs("#q")) qs("#q").value = params.get("q");
    var root = document.body.getAttribute("data-root") || "";
    fetch(root + "data/creators/index.json", { credentials: "same-origin" })
      .then(function (res) { if (!res.ok) throw new Error("index"); return res.json(); })
      .then(function (list) {
        if (!Array.isArray(list)) return;
        var box = qs("#cards");
        var have = {};
        qsa(".ccard", box).forEach(function (card) { have[card.getAttribute("data-slug")] = 1; });
        list.forEach(function (item) {
          if (!item || !item.slug || have[item.slug]) return;
          box.insertAdjacentHTML("beforeend", cardHtml(item));
        });
        var keep = {};
        list.forEach(function (item) { if (item && item.slug) keep[item.slug] = 1; });
        qsa(".ccard", box).forEach(function (card) {
          var slug = card.getAttribute("data-slug");
          if (slug && !keep[slug]) card.remove();
        });
      })
      .catch(function () {})
      .then(function () { applyDirectory(); });

    ["region", "niche", "platform", "audience", "sort", "q"].forEach(function (id) {
      var el = qs("#" + id);
      if (!el) return;
      el.addEventListener("input", applyDirectory);
      el.addEventListener("change", applyDirectory);
    });
    qsa('#filters input').forEach(function (el) {
      el.addEventListener("change", function () {
        if (el.name === "f-region") syncBoxesToSelect("f-region", "region");
        if (el.name === "f-niche") syncBoxesToSelect("f-niche", "niche");
        if (el.name === "f-plat") syncBoxesToSelect("f-plat", "platform");
        if (el.name === "f-aud") setSelect("audience", el.value === "any" ? "" : el.value);
        applyDirectory();
      });
    });
    var form = qs("form.search");
    if (form) form.addEventListener("submit", function (e) {
      e.preventDefault();
      applyDirectory();
      var res = qs("#res-h");
      if (res) res.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    var applyBtn = qs("#apply-filters");
    if (applyBtn) applyBtn.addEventListener("click", function () {
      applyDirectory();
      var res = qs("#res-h");
      if (res) res.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    qsa("[data-clear-all]").forEach(function (btn) {
      btn.addEventListener("click", clearFilters);
    });
    var chips = qs("#active-chips");
    if (chips) chips.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest("[data-clear]") : null;
      if (!btn) return;
      var key = btn.getAttribute("data-clear");
      var value = btn.getAttribute("data-value");
      if (key === "q") { var q = qs("#q"); if (q) q.value = ""; }
      else if (key === "f-aud") {
        qsa('input[name="f-aud"]').forEach(function (el) { el.checked = el.value === "any"; });
        setSelect("audience", "");
      } else {
        qsa('input[name="' + key + '"]').forEach(function (el) {
          if (el.value === value) el.checked = false;
        });
        if (key === "f-region") syncBoxesToSelect("f-region", "region");
        if (key === "f-niche") syncBoxesToSelect("f-niche", "niche");
        if (key === "f-plat") syncBoxesToSelect("f-plat", "platform");
      }
      applyDirectory();
    });
  }

  function cardHtml(item) {
    var platforms = item.platforms || [];
    var stats = platforms.slice(0, 2).map(function (p) {
      var figure = num(p.followers || 0);
      if (p.unit === "monthly readers") figure += " monthly readers";
      return "<dt>" + esc(p.name) + "</dt><dd>" + esc(figure) + "</dd>";
    }).join("");
    var topics = (item.topics || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
    return '<article class="ccard" data-slug="' + esc(item.slug) + '" data-name="' + esc(item.name) + '" data-handle="' + esc(item.handle) + '" data-bio="' + esc(item.bio || "") + '" data-region="' + esc(item.region || "") + '" data-regions="' + esc((item.regions || []).join("|")) + '" data-topics="' + esc((item.topics || []).join("|")) + '" data-platforms="' + esc(platforms.map(function (p) { return p.name; }).join("|")) + '" data-langs="' + esc((item.languages || []).join("|")) + '" data-followers="' + esc(item.maxFollowers || 0) + '" data-added="' + esc(item.added || "") + '">' +
      '<div class="ccard-top"><div class="mono ' + esc(item.mono || "m-a") + '" aria-hidden="true"><i></i><span>' + esc(item.initials || "") + "</span></div></div>" +
      '<h3><a href="' + esc(item.slug) + '/">' + esc(item.name) + "</a></h3>" +
      '<p class="handle">' + esc(item.handle) + "</p>" +
      '<p class="meta"><b>' + esc(item.region || "") + "</b></p>" +
      '<ul class="tags">' + topics + "</ul>" +
      '<p class="blurb">' + esc(item.bio || "") + "</p>" +
      '<div class="stats"><dl>' + stats + "</dl></div></article>";
  }

  function fieldError(el, msg) {
    if (!el) return;
    var p = document.createElement("p");
    p.className = "field-error";
    p.textContent = msg;
    el.insertAdjacentElement("afterend", p);
  }

  function clearErrors(form) {
    qsa(".field-error", form).forEach(function (el) { el.remove(); });
  }

  function liveEndpoint() {
    var url = String(window.ICELAND365_APPLY_ENDPOINT || "").trim();
    if (!url || url.indexOf("PASTE_APPS_SCRIPT_WEB_APP_URL") !== -1) return "";
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) return "";
    return url;
  }

  function selectedBoxes(form, name) {
    return qsa('input[name="' + name + '"]:checked', form).map(function (el) { return el.value; });
  }

  function scriptOrigin(origin) {
    return origin === "https://script.google.com" || /^https:\/\/([a-z0-9-]+\.)*googleusercontent\.com$/.test(origin);
  }

  function wireSent() {
    var closed = qs("#apply-closed");
    var success = qs("#apply-success");
    if (!success) return;
    if (liveEndpoint()) {
      if (closed) closed.hidden = true;
      success.hidden = false;
    }
  }

  function wireApply() {
    var form = qs("#apply-form");
    if (!form) return;
    var opened = Date.now();
    var note = qs("#apply-closed");
    var send = qs("#apply-send", form);
    if (send) send.disabled = false;
    var url = liveEndpoint();
    if (url && note) note.hidden = true;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.getAttribute("data-sending") === "1") return;
      clearErrors(form);
      var errors = [];
      function need(id) {
        var el = qs("#" + id, form);
        if (!el || !String(el.value || "").trim()) errors.push({ el: el, msg: "Please fill in this field." });
        return el;
      }
      need("full");
      need("handle");
      var email = need("email");
      if (email && String(email.value || "").trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
        errors.push({ el: email, msg: "Please enter an email address in the format name@example.com." });
      }
      var site = need("site");
      if (site && String(site.value || "").trim() && site.value.trim().indexOf("https://") !== 0) {
        errors.push({ el: site, msg: "Please enter a full link, starting with https://" });
      }
      var regions = selectedBoxes(form, "a-region");
      var topics = selectedBoxes(form, "a-topic");
      var platforms = selectedBoxes(form, "a-plat");
      var langs = selectedBoxes(form, "a-lang");
      if (!regions.length) errors.push({ el: qs('input[name="a-region"]', form), msg: "Please fill in this field." });
      if (!topics.length) errors.push({ el: qs('input[name="a-topic"]', form), msg: "Please fill in this field." });
      if (topics.length > 3) errors.push({ el: qs('input[name="a-topic"]', form), msg: "Please choose up to three topics." });
      if (!platforms.length) errors.push({ el: qs('input[name="a-plat"]', form), msg: "Please fill in this field." });
      platforms.forEach(function (name) {
        var input = qs('[data-followers-for="' + name.replace(/"/g, "") + '"]', form);
        if (input && !String(input.value || "").trim()) errors.push({ el: input, msg: "Please fill in this field." });
      });
      if (!langs.length) errors.push({ el: qs('input[name="a-lang"]', form), msg: "Please fill in this field." });
      var bio = need("bio");
      if (bio && String(bio.value || "").length > 300) errors.push({ el: bio, msg: "Your bio is over 300 characters. Please shorten it." });
      var links = qs("#links", form);
      if (links && String(links.value || "").trim()) {
        var bad = links.value.split(/\n/).map(function (line) { return line.trim(); }).filter(Boolean)
          .some(function (line) { return line.indexOf("https://") !== 0; });
        if (bad) errors.push({ el: links, msg: "Please enter a full link, starting with https://" });
      }
      var based = qs('input[name="based"]:checked', form);
      if (!based) errors.push({ el: qs("#based-y", form), msg: "Please fill in this field." });
      var accuracy = qs('input[name="consent_accuracy"]', form);
      var listing = qs('input[name="consent_listing"]', form);
      if (!accuracy || !accuracy.checked || !listing || !listing.checked) {
        errors.push({ el: accuracy || form, msg: "Please tick the required boxes to continue." });
      }
      if (errors.length) {
        var seen = {};
        errors.forEach(function (err) {
          var key = (err.el && err.el.id) || err.msg;
          if (seen[key]) return;
          seen[key] = 1;
          fieldError(err.el, err.msg);
        });
        var first = qs(".field-error", form);
        if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (!url) {
        if (note) {
          note.hidden = false;
          note.textContent = "Applications are not open yet. Nothing was sent.";
          note.focus();
        }
        return;
      }
      var honey = qs('input[name="company"]', form);
      if ((honey && honey.value) || Date.now() - opened < 3000) {
        fieldError(qs("button[type=submit]", form), "Something went wrong and your application was not sent. Please try again.");
        return;
      }
      var followers = {};
      qsa("[data-followers-for]", form).forEach(function (input) {
        followers[input.getAttribute("data-followers-for")] = String(input.value || "").trim();
      });
      var payload = {
        full_name: qs("#full", form).value.trim(),
        display_name: qs("#display", form).value.trim(),
        handle: qs("#handle", form).value.trim(),
        email: qs("#email", form).value.trim(),
        website: qs("#site", form).value.trim(),
        other_platforms: qs("#other", form).value.trim(),
        regions: regions,
        topics: topics,
        platforms: platforms,
        followers: followers,
        languages: langs,
        bio: qs("#bio", form).value.trim(),
        featured_links: qs("#links", form).value.trim(),
        collabs: selectedBoxes(form, "a-collab"),
        based_in_iceland: based.value,
        news_opt_in: !!(qs('input[name="consent_news"]', form) || {}).checked,
        consent_accuracy: true,
        consent_listing: true,
        company: ""
      };
      var button = qs("button[type=submit]", form);
      if (button) button.disabled = true;
      var nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
      var nonceInput = qs("#apply-nonce", form);
      var appInput = qs("#application", form);
      if (nonceInput) nonceInput.value = nonce;
      payload.nonce = nonce;
      if (appInput) appInput.value = JSON.stringify(payload);
      var done = false;
      function finish(ok) {
        if (done) return;
        done = true;
        window.removeEventListener("message", onMsg);
        form.action = "#";
        form.removeAttribute("target");
        form.removeAttribute("data-sending");
        if (ok) {
          location.href = form.getAttribute("data-sent") || "sent/";
          return;
        }
        if (button) button.disabled = false;
        fieldError(button, "Something went wrong and your application was not sent. Please try again.");
      }
      function onMsg(event) {
        if (!scriptOrigin(event.origin)) return;
        var data = event.data;
        if (typeof data === "string") {
          try { data = JSON.parse(data); } catch (err) { return; }
        }
        if (!data || data.nonce !== nonce || typeof data.ok !== "boolean") return;
        finish(data.ok === true);
      }
      window.addEventListener("message", onMsg);
      setTimeout(function () { finish(false); }, 20000);
      form.setAttribute("data-sending", "1");
      form.action = url;
      form.target = "apply-frame";
      form.submit();
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    wireTheme();
    wireFiltersToggle();
    wireDirectory();
    wireSent();
    wireApply();
  });
})();
