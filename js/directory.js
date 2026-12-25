/* Iceland365 directory: theme already set in the head.
 * Search navigation, list filter, facet toggle, claim form checks.
 * The claim form does not post or email while data-endpoint is empty. */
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
    if (btn) {
      var dark = next === "dark";
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      var label = btn.querySelector("span");
      if (label) label.textContent = dark ? "Light mode" : "Dark mode";
    }
    qsa("img.mapimg").forEach(function (img) {
      var src = img.getAttribute(next === "dark" ? "data-dark" : "data-light");
      if (src && img.getAttribute("src") !== src) img.setAttribute("src", src);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var nav = qs(".hd-nav .inner") || qs(".hd-nav .wrap");
    var on = nav && nav.querySelector(".on");
    if (nav && on && nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft = Math.max(0, on.offsetLeft - nav.offsetLeft - 120);
    }
    applyTheme("light");
    fillSearchForm();
    wireSearch();
    wireList();
    wireMore();
    wireClaim();
  });

  var CAT_NAME = {
    tours: "Tours",
    activities: "Activities",
    accommodation: "Accommodation",
    "restaurants-cafes": "Restaurants and cafes",
    "car-rental": "Car rental",
    transport: "Transport",
    shops: "Shops",
    "museums-attractions": "Museums and attractions",
    "travel-agencies": "Travel agencies",
    "wellness-pools": "Wellness and pools"
  };
  var ALL_REGIONS = ["capital-area", "reykjanes", "south-iceland", "west-iceland", "westfjords", "north-iceland", "east-iceland"];

  function fillSearchForm() {
    var params = new URLSearchParams(window.location.search);
    qsa("form.search").forEach(function (form) {
      var q = qs("[name=q]", form);
      var region = qs("[name=region]", form);
      var town = qs("[name=town]", form);
      var cat = qs("[name=cat]", form);
      if (q && params.get("q")) q.value = params.get("q");
      if (region && params.get("region")) region.value = params.get("region");
      if (town && params.get("town")) town.value = params.get("town");
      if (cat && params.get("cat")) cat.value = params.get("cat");
      var pathCat = categoryFromPath();
      if (cat && !cat.value && pathCat) cat.value = pathCat;
    });
  }

  function categoryFromPath() {
    var m = /\/directory\/category\/([^/]+)/.exec(location.pathname);
    return m ? m[1] : "";
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function formBase() {
    var form = qs("form.search");
    if (form && form.getAttribute("data-base") != null) return form.getAttribute("data-base") || "";
    var p = location.pathname;
    var idx = p.indexOf("/directory/");
    if (idx !== -1) {
      var depth = p.slice(idx + "/directory/".length).split("/").filter(Boolean).length;
      var up = "";
      for (var i = 0; i < depth + 1; i++) up += "../";
      return up;
    }
    if (/\/directory\/?$/.test(p)) return "../";
    return "";
  }

  function runNameSearch(q, region, cat) {
    var base = formBase();
    var shards = region ? [region] : ALL_REGIONS.slice();
    return Promise.all(shards.map(function (slug) {
      return fetch(base + "data/directory/r/" + slug + ".json").then(function (res) {
        if (!res.ok) throw new Error("shard");
        return res.json();
      });
    })).then(function (files) {
      var hits = [];
      files.forEach(function (file) {
        (file.listings || []).forEach(function (item) {
          if (cat && item.c !== cat) return;
          var name = String(item.n || "").toLowerCase();
          if (name.indexOf(q) === -1) return;
          hits.push({
            name: item.n || "",
            cat: item.c || "",
            catName: CAT_NAME[item.c] || item.c || "",
            region: file.region_slug,
            regionName: file.region_name || "",
            town: item.t || "",
            townName: item.tn || "",
            slug: item.s || "",
            featured: !!item.f
          });
        });
      });
      hits.sort(function (a, b) {
        return a.name.localeCompare(b.name, "is");
      });
      return hits;
    });
  }

  function renderSearchHits(hits, q) {
    var host = qs("#dir-search-results");
    if (!host) {
      host = document.createElement("section");
      host.id = "dir-search-results";
      host.className = "sec wrap";
      host.setAttribute("aria-labelledby", "dir-search-h");
      var main = qs("#main");
      var hero = qs(".hero");
      if (hero && hero.parentNode) hero.parentNode.insertBefore(host, hero.nextSibling);
      else if (main) main.insertBefore(host, main.firstChild);
    }
    var base = formBase();
    var shown = hits.slice(0, 60);
    host.innerHTML =
      '<div class="sec-hd"><h2 id="dir-search-h">Search results</h2></div>' +
      '<p class="res-count"><b>' + hits.length + " businesses</b> match \"" + esc(q) + "\".</p>" +
      '<ul class="rows">' + shown.map(function (item) {
        var href = base + "directory/" + item.region + "/" + item.town + "/" + item.slug + "/";
        return '<li class="row t" data-name="' + esc(item.name) + '" data-region="' + esc(item.region) + '">' +
          "<div><p class=\"meta\"><span><b>" + esc(item.catName) + "</b></span><span>" +
          esc(item.regionName + " · " + item.townName) + "</span></p>" +
          '<h3><a href="' + href + '">' + esc(item.name) + "</a></h3></div>" +
          '<div class="links"><a class="tlink" href="' + href + '">View listing</a></div></li>';
      }).join("") + "</ul>" +
      (hits.length > shown.length ? '<p class="sec-note">Showing the first ' + shown.length + " matches.</p>" : "");
    var count = qs(".res-count");
    if (count && count !== host.querySelector(".res-count")) {
      count.innerHTML = "<b>" + hits.length + " businesses</b> match \"" + esc(q) + "\".";
    }
    qsa(".feat").forEach(function (card) {
      var title = ((card.querySelector("h3") || {}).textContent || "").toLowerCase();
      card.hidden = title.indexOf(q) === -1;
    });
    var list = qs("[data-list]");
    if (list) {
      list.innerHTML = shown.map(function (item) {
        var href = base + "directory/" + item.region + "/" + item.town + "/" + item.slug + "/";
        return '<li class="row t" data-name="' + esc(item.name) + '" data-region="' + esc(item.region) + '" data-slug="' +
          esc(item.region + "/" + item.town + "/" + item.slug) + '">' +
          "<div><p class=\"meta\"><span><b>" + esc(item.catName) + "</b></span><span>" +
          esc(item.regionName + " · " + item.townName) + "</span></p>" +
          '<h3><a href="' + href + '">' + esc(item.name) + "</a></h3></div>" +
          '<div class="links"><a class="tlink" href="' + href + '">View listing</a></div></li>';
      }).join("");
    }
    var more = qs("[data-more]");
    if (more) more.hidden = true;
  }

  function wireSearch() {
    qsa("form.search").forEach(function (form) {
      var region = qs("[name=region]", form);
      var town = qs("[name=town]", form);
      if (region && town) {
        var groups = qsa("optgroup", town);
        function narrow() {
          var want = region.value;
          groups.forEach(function (g) {
            g.hidden = !!(want && g.getAttribute("data-region") !== want);
          });
          qsa("option", town).forEach(function (opt) {
            if (!opt.value) return;
            var show = !want || opt.getAttribute("data-region") === want;
            opt.hidden = !show;
            if (!show && opt.selected) town.value = "";
          });
        }
        region.addEventListener("change", narrow);
        narrow();
      }
      var catSel = qs("[name=cat]", form);
      if (catSel) {
        catSel.addEventListener("change", function () {
          if (typeof form.requestSubmit === "function") form.requestSubmit();
          else form.dispatchEvent(new Event("submit", { cancelable: true }));
        });
      }
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var data = new FormData(form);
        var q = String(data.get("q") || "").trim();
        var reg = String(data.get("region") || "");
        var tw = String(data.get("town") || "");
        var cat = String(data.get("cat") || "");
        var base = form.getAttribute("data-base") || "";
        var url;
        if (tw && cat) {
          var opt = town.options[town.selectedIndex];
          var townRegion = opt ? opt.getAttribute("data-region") : reg;
          var catPage = opt ? opt.getAttribute("data-cat-" + cat) : "";
          if (catPage) url = catPage;
          else url = base + "directory/" + townRegion + "/" + tw + "/";
        } else if (tw) {
          var chosen = town.options[town.selectedIndex];
          var tr = chosen ? chosen.getAttribute("data-region") : reg;
          url = base + "directory/" + tr + "/" + tw + "/";
        } else if (cat) {
          url = base + "directory/category/" + cat + "/";
          if (reg) url += "?region=" + encodeURIComponent(reg);
        } else if (reg) {
          url = base + "directory/" + reg + "/";
        } else {
          url = base + "directory/";
        }
        if (q) url += (url.indexOf("?") === -1 ? "?" : "&") + "q=" + encodeURIComponent(q);
        window.location.href = url;
      });
    });
  }

  function wireList() {
    var toggle = qs(".filters-btn");
    var facets = qs(".facets");
    if (toggle && facets) {
      toggle.addEventListener("click", function () {
        var open = facets.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }
    var sort = qs(".sort select");
    var list = qs("[data-list]");
    if (sort && list) {
      sort.addEventListener("change", function () {
        var rows = qsa(".row", list);
        rows.sort(function (a, b) {
          return (a.getAttribute("data-name") || "").localeCompare(b.getAttribute("data-name") || "", "is");
        });
        if (sort.value === "za") rows.reverse();
        rows.forEach(function (row) { list.appendChild(row); });
      });
    }
    var params = new URLSearchParams(window.location.search);
    var region = params.get("region") || "";
    if (region) {
      qsa(".row").forEach(function (row) {
        if (row.getAttribute("data-region") && row.getAttribute("data-region") !== region) row.hidden = true;
      });
    }
    var qRaw = (params.get("q") || "").trim();
    var q = qRaw.toLowerCase();
    if (!q) return;
    var cat = params.get("cat") || categoryFromPath();
    var box = qs(".res-count");
    if (box) box.insertAdjacentHTML("beforeend", " <span>Searching for \"" + esc(qRaw) + "\".</span>");
    runNameSearch(q, region, cat).then(function (hits) {
      renderSearchHits(hits, qRaw);
    }).catch(function () {
      var shown = 0;
      var total = 0;
      qsa(".row, .az > li").forEach(function (row) {
        total += 1;
        var name = (row.getAttribute("data-name") || row.textContent || "").toLowerCase();
        var ok = name.indexOf(q) !== -1;
        row.hidden = !ok;
        if (ok) shown += 1;
      });
      if (box && total) {
        box.insertAdjacentHTML("beforeend", " <span>Name filter: " + shown + " of " + total + ".</span>");
      }
    });
  }

  function wireMore() {
    var btn = qs("[data-more]");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var base = btn.getAttribute("data-base") || "";
      var cat = btn.getAttribute("data-category") || "";
      var catName = btn.getAttribute("data-category-name") || cat;
      var region = btn.getAttribute("data-region") || "";
      var shards = region ? [region] : (btn.getAttribute("data-shards") || "").split(",").filter(Boolean);
      var list = qs("[data-list]");
      if (!list || !shards.length) return;
      btn.disabled = true;
      btn.textContent = "Loading";
      Promise.all(shards.map(function (slug) {
        return fetch(base + "data/directory/r/" + slug + ".json").then(function (res) {
          if (!res.ok) throw new Error("shard");
          return res.json();
        });
      })).then(function (files) {
        var have = {};
        qsa(".row[data-slug]").forEach(function (row) { have[row.getAttribute("data-slug")] = 1; });
        files.forEach(function (file) {
          (file.listings || []).forEach(function (item) {
            if (item.c !== cat || item.f) return;
            var key = file.region_slug + "/" + item.t + "/" + item.s;
            if (have[key]) return;
            have[key] = 1;
            var href = base + "directory/" + file.region_slug + "/" + item.t + "/" + item.s + "/";
            var li = document.createElement("li");
            li.className = "row t";
            li.setAttribute("data-name", item.n || "");
            li.setAttribute("data-slug", key);
            var where = (file.region_name || "") + " · " + (item.tn || "");
            li.innerHTML = '<div><p class="meta"><span><b></b></span><span></span></p><h3><a></a></h3></div><div class="side"><span class="badge badge-free">Free listing</span></div><div class="links"><a class="tlink">View listing</a></div>';
            li.querySelector("b").textContent = catName;
            li.querySelector(".meta span:last-child").textContent = where;
            var title = li.querySelector("h3 a");
            title.textContent = item.n || "";
            title.href = href;
            var view = li.querySelector(".tlink");
            view.textContent = "View listing";
            view.href = href;
            list.appendChild(li);
          });
        });
        btn.hidden = true;
      }).catch(function () {
        btn.disabled = false;
        btn.textContent = "Show more listings";
      });
    });
  }

  var FREE_MAIL = {
    "gmail.com": 1, "googlemail.com": 1, "hotmail.com": 1, "outlook.com": 1,
    "live.com": 1, "yahoo.com": 1, "yahoo.co.uk": 1, "icloud.com": 1, "me.com": 1,
    "aol.com": 1, "proton.me": 1, "protonmail.com": 1, "gmx.com": 1, "mail.com": 1
  };

  function wireClaim() {
    var form = qs("form.claim-form");
    if (!form) return;
    var params = new URLSearchParams(window.location.search);
    function setVal(id, value) {
      var el = qs("#" + id, form);
      if (el && value) el.value = value;
    }
    setVal("bn", params.get("name") || "");
    setVal("rg", params.get("region") || "");
    setVal("tw", params.get("town") || "");
    setVal("ca", params.get("category") || "");
    setVal("wb", params.get("website") || "");
    var slug = qs("#listing-slug", form);
    if (slug && params.get("slug")) slug.value = params.get("slug");
    if (window.location.hash === "#remove") {
      var removeMode = qs("#mode-remove", form);
      if (removeMode) removeMode.checked = true;
    }
    function mode() {
      var picked = qs("input[name=mode]:checked", form);
      return picked ? picked.value : "claim";
    }
    function syncMode() {
      var m = mode();
      qsa("[data-for]", form).forEach(function (el) {
        var ok = el.getAttribute("data-for").indexOf(m) !== -1;
        el.hidden = !ok;
      });
    }
    qsa("input[name=mode]", form).forEach(function (el) {
      el.addEventListener("change", syncMode);
    });
    syncMode();

    var region = qs("#rg", form);
    var town = qs("#tw", form);
    if (region && town) {
      region.addEventListener("change", function () {
        var want = region.value;
        qsa("option", town).forEach(function (opt) {
          if (!opt.value) return;
          var show = !want || opt.getAttribute("data-region") === want;
          opt.hidden = !show;
          if (!show && opt.selected) town.value = "";
        });
      });
      region.dispatchEvent(new Event("change"));
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      qsa(".field-error", form).forEach(function (el) { el.remove(); });
      var errors = [];
      function need(id, msg) {
        var el = qs("#" + id, form);
        if (!el || el.closest("[hidden]")) return;
        if (!String(el.value || "").trim()) errors.push({ el: el, msg: msg });
      }
      need("bn", "Enter the business name.");
      if (mode() !== "remove") {
        need("rg", "Choose a region.");
        need("tw", "Choose a city, town or village.");
        need("ca", "Choose a category.");
        need("ad", "Enter the street the owner wants on the listing after review.");
        need("cn", "Enter your name.");
        need("em", "Enter your work email.");
        var proof = qs("input[name=proof]:checked", form);
        if (!proof) errors.push({ el: qs(".proof", form), msg: "Choose how you will show you may manage this listing." });
        var email = qs("#em", form);
        if (email && email.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) {
          errors.push({ el: email, msg: "Enter a full email address." });
        }
        if (proof && proof.value === "domain-email" && email && email.value.indexOf("@") !== -1) {
          var host = email.value.split("@")[1].toLowerCase().replace(/^www\./, "");
          if (FREE_MAIL[host]) {
            errors.push({ el: email, msg: "Use an address on the business website domain. A free mail address is not ownership proof." });
          }
        }
        var auth = qs("#auth", form);
        if (auth && !auth.checked) errors.push({ el: auth, msg: "Confirm you are allowed to manage this listing." });
        return filesOk().then(function (fileErrors) {
          errors = errors.concat(fileErrors);
          finish(errors);
        });
      }
      need("cn", "Enter your name.");
      need("em", "Enter your email so staff can reply.");
      need("fix", "Say what should be removed or corrected.");
      var auth2 = qs("#auth", form);
      if (auth2 && !auth2.checked) errors.push({ el: auth2, msg: "Confirm you are allowed to ask for this change." });
      finish(errors);
      return Promise.resolve();
    });

    function finish(errors) {
      if (errors.length) {
        errors.forEach(function (err) {
          if (!err.el) return;
          var next = err.el.nextElementSibling;
          if (next && next.classList && next.classList.contains("field-error")) return;
          var p = document.createElement("p");
          p.className = "field-error";
          p.textContent = err.msg;
          err.el.insertAdjacentElement("afterend", p);
        });
        var first = qs(".field-error", form);
        if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      var endpoint = (form.getAttribute("data-endpoint") || "").trim();
      var receipt = qs(".form-receipt", form);
      if (!endpoint) {
        if (receipt) {
          receipt.hidden = false;
          var h = qs("h2", receipt);
          if (h) h.focus();
        }
        return;
      }
      /* Hook for a later form service. The preview ships with an empty endpoint, so this does not run. */
      var body = {
        mode: mode(),
        business_name: val("bn"),
        region: val("rg"),
        town: val("tw"),
        category: val("ca"),
        listing_slug: val("listing-slug"),
        proof: (qs("input[name=proof]:checked", form) || {}).value || "",
        work_email: val("em"),
        your_name: val("cn")
      };
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(body)
      }).then(function (res) {
        if (!res.ok) throw new Error("status");
        if (receipt) receipt.hidden = false;
      }).catch(function () {
        errors.push({ el: qs("button[type=submit]", form), msg: "The form service did not accept this preview. Nothing was sent." });
        finish(errors);
      });
    }

    function val(id) {
      var el = qs("#" + id, form);
      return el ? String(el.value || "").trim() : "";
    }

    function filesOk() {
      var inputs = [
        { el: qs("#lg", form), kind: "logo" },
        { el: qs("#cv", form), kind: "cover" },
        { el: qs("#gl", form), kind: "gallery" }
      ];
      var selected = [];
      inputs.forEach(function (item) {
        if (!item.el || !item.el.files) return;
        Array.prototype.forEach.call(item.el.files, function (file) {
          selected.push({ el: item.el, kind: item.kind, file: file });
        });
      });
      var rights = qs("#rights", form);
      var problems = [];
      if (!selected.length) return Promise.resolve(problems);
      if (!rights || !rights.checked) {
        problems.push({ el: rights || qs("#lg", form), msg: "No checkbox, no upload." });
        return Promise.resolve(problems);
      }
      var galleryCount = selected.filter(function (item) { return item.kind === "gallery"; }).length;
      if (galleryCount > 6) {
        problems.push({ el: qs("#gl", form), msg: "Choose up to 6 gallery photos." });
      }
      return Promise.all(selected.map(checkFile)).then(function (lists) {
        lists.forEach(function (list) { problems = problems.concat(list); });
        return problems;
      });
    }

    function checkFile(item) {
      var file = item.file;
      var out = [];
      var name = (file.name || "").toLowerCase();
      var type = (file.type || "").toLowerCase();
      var okType = type === "image/jpeg" || type === "image/png" || type === "image/webp" ||
        /\.jpe?g$/.test(name) || /\.png$/.test(name) || /\.webp$/.test(name);
      if (/\.svg$/.test(name) || type === "image/svg+xml") {
        out.push({ el: item.el, msg: "SVG files are not accepted." });
        return Promise.resolve(out);
      }
      if (!okType || /\.(gif|heic|heif|bmp|tif|tiff)$/.test(name)) {
        out.push({ el: item.el, msg: "Use JPEG, PNG or WebP only." });
        return Promise.resolve(out);
      }
      if (file.size > 5 * 1024 * 1024) {
        out.push({ el: item.el, msg: "Each file must be 5 MB or smaller." });
        return Promise.resolve(out);
      }
      if (typeof createImageBitmap !== "function") return Promise.resolve(out);
      return createImageBitmap(file).then(function (bmp) {
        var w = bmp.width;
        var h = bmp.height;
        if (bmp.close) bmp.close();
        if (item.kind === "logo") {
          var side = Math.max(w, h) || 1;
          if (w < 400 || h < 400 || Math.abs(w - h) / side > 0.02) {
            out.push({ el: item.el, msg: "Logo must be square, at least 400 by 400 pixels." });
          }
        } else if (item.kind === "cover") {
          var ratio = w / h;
          if (w < 1600 || h < 900 || ratio < 1.7 || ratio > 1.85) {
            out.push({ el: item.el, msg: "Cover must be 16:9 and at least 1600 by 900 pixels." });
          }
        } else {
          var gr = w / h;
          if (w < 1200 || gr < 1.45 || gr > 1.55) {
            out.push({ el: item.el, msg: "Gallery photos must be 3:2 and at least 1200 pixels wide." });
          }
        }
        return out;
      }).catch(function () {
        out.push({ el: item.el, msg: "That file could not be read as an image." });
        return out;
      });
    }
  }
})();
