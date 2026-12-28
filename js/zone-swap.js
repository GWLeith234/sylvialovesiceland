/* Iceland365 homepage zone swap (preview). Progressive enhancement: without JS the static hero stays as is. */
(function () {
  var root = document.getElementById("zone-home");
  if (!root) return;
  var hero = root.querySelector(".home-hero");
  var img = hero.querySelector("img");
  var title = hero.querySelector(".home-hero-title");
  var kicker = hero.querySelector(".kicker");
  var line = hero.querySelector(".home-hero-copy p:not(.kicker):not(.home-hero-title)");
  var mapWrap = root.querySelector(".zs-map");
  var frame = mapWrap ? mapWrap.querySelector("iframe") : null;
  var chips = root.querySelector(".zs-chips");
  var status = root.querySelector(".zs-status");
  var copy = hero ? hero.querySelector(".home-hero-copy") : null;
  if (!hero || !chips) return;

  var Z = {
    all: { name: "All Iceland", head: "Everywhere worth visiting in Iceland.", sub: "Thundering waterfalls, black sand beaches, nights when the sky catches fire. Plus the roads, weather and ferries that get you there.", kick: kicker.textContent,
      img: "img/banner-west.jpg", srcset: "", alt: "Búðakirkja, the black church at Búðir on Snæfellsnes", pos: "62% 50%", credit: 'Photo: <a href="https://commons.wikimedia.org/wiki/File:The_Black_Church_in_Iceland.jpg">Daniel Oberhaus</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>', map: [64.9, -18.6, 6], href: "" },
    reykjavik: { name: "Reykjavík", head: "Reykjavík", sub: "Capital area.", kick: "Visit Iceland region", pos: "36% 50%", map: [64.10, -21.80, 9], href: "region-reykjavik.html",
      credit: "Photo: “<a href=\"https://commons.wikimedia.org/wiki/File:Iceland_-_Reykjavik_037_-_panorama_from_Hallgrimskirkja_cathedral_%286571020791%29.jpg\">Reykjavik 037, panorama from Hallgrimskirkja cathedral</a>” by <a href=\"https://www.flickr.com/people/56796376@N00\">McKay Savage</a>, <a href=\"https://creativecommons.org/licenses/by/2.0/\">CC BY 2.0</a>, cropped.", alt: "Reykjavík rooftops and the bay, seen from Hallgrímskirkja" },
    south: { name: "South", head: "The South", sub: "A day from 201 Hotel.", kick: "Visit Iceland region", pos: "50% 62%", map: [63.9, -19.4, 7], href: "region-south.html",
      credit: "Photo: “<a href=\"https://commons.wikimedia.org/wiki/File:Reynisfjara,_seen_from_Dyrh%C3%B3laey,_Iceland,_20240720_1024_2889.jpg\">Reynisfjara, seen from Dyrhólaey</a>” by <a href=\"https://commons.wikimedia.org/wiki/User:Jakubhal\">Jakub Hałun</a>, <a href=\"https://creativecommons.org/licenses/by/4.0/\">CC BY 4.0</a>, cropped.", alt: "Reynisfjara black sand beach on the south coast, seen from Dyrhólaey" },
    westfjords: { name: "Westfjords", head: "The Westfjords", sub: "Overnight from 201 Hotel.", kick: "Visit Iceland region", pos: "62% 45%", map: [65.9, -22.6, 7], href: "region-westfjords.html",
      credit: "Photo: “<a href=\"https://commons.wikimedia.org/wiki/File:L%C3%A1trabjarg_929.jpg\">Látrabjarg 929</a>” by <a href=\"https://commons.wikimedia.org/wiki/User:Steinninn\">Steinninn</a>, <a href=\"https://creativecommons.org/licenses/by/4.0/\">CC BY 4.0</a>, cropped.", alt: "Látrabjarg bird cliffs in the Westfjords, seen from the air" },
    north: { name: "North", head: "The North", sub: "Overnight from 201 Hotel.", kick: "Visit Iceland region", pos: "50% 48%", map: [65.7, -18.2, 7], href: "region-north.html",
      credit: "Photo: “<a href=\"https://commons.wikimedia.org/wiki/File:Go%C3%B0afoss_Waterfall,_Iceland,_20240716_0833_1083.jpg\">Goðafoss Waterfall</a>” by <a href=\"https://commons.wikimedia.org/wiki/User:Jakubhal\">Jakub Hałun</a>, <a href=\"https://creativecommons.org/licenses/by/4.0/\">CC BY 4.0</a>, cropped.", alt: "Goðafoss waterfall in North Iceland" },
    east: { name: "East", head: "The East", sub: "Overnight from 201 Hotel.", kick: "Visit Iceland region", pos: "66% 50%", map: [65.0, -14.6, 7], href: "region-east.html",
      credit: "Photo: “<a href=\"https://commons.wikimedia.org/wiki/File:Sey%C3%B0isfj%C3%B6r%C3%B0ur%2C_Iceland_%2843148255822%29.jpg\">Seyðisfjörður, Iceland</a>” by <a href=\"https://www.flickr.com/people/63234672@N04\">Mustang Joe</a>, <a href=\"https://creativecommons.org/publicdomain/zero/1.0/\">CC0</a>, cropped.", alt: "Seyðisfjörður in East Iceland, with lupins in the foreground" },
    west: { name: "West", head: "The West", sub: "A long day from 201 Hotel.", kick: "Visit Iceland region", pos: "62% 50%", map: [64.85, -22.4, 7], href: "region-west.html",
      credit: "Photo: “<a href=\"https://commons.wikimedia.org/wiki/File:The_Black_Church_in_Iceland.jpg\">The Black Church in Iceland</a>” by <a href=\"https://commons.wikimedia.org/wiki/User:Dmoberhaus\">Daniel Oberhaus</a>, <a href=\"https://creativecommons.org/licenses/by/4.0/\">CC BY 4.0</a>, cropped.", alt: "A black wooden church on a green field under a grey sky" },
    reykjanes: { name: "Reykjanes", head: "Reykjanes Peninsula", sub: "A day from 201 Hotel.", kick: "Visit Iceland region", pos: "58% 50%", map: [63.92, -22.4, 8], href: "region-reykjanes.html",
      credit: "Photo: “<a href=\"https://commons.wikimedia.org/wiki/File:Blue-Lagoon-Iceland-January-2012.jpg\">Blue Lagoon Iceland January 2012</a>” by <a href=\"https://commons.wikimedia.org/wiki/User:Acediscovery\">Acediscovery</a>, <a href=\"https://creativecommons.org/licenses/by/4.0/\">CC BY 4.0</a>, cropped.", alt: "Blue Lagoon, pale blue water beside black lava rock" }
  };
  var cred = hero.querySelector(".zs-credit");
  if (!cred) { cred = document.createElement("p"); cred.className = "zs-credit"; hero.appendChild(cred); }
  var open = document.createElement("a"); open.className = "zs-open"; open.href = "index.html"; open.hidden = true; if (copy) copy.appendChild(open);
  /* Homepage ATF no longer docks the Google map. Keep chip selection; leave the map hidden. */
  var live = false;
  var hold = document.createElement("div"); hold.className = "gmap-hold";
  hold.innerHTML = '<button type="button" class="gmap-show">Show map</button><p>The map is provided by Google and loads only when you tap.</p>';
  if (mapWrap && frame) mapWrap.insertBefore(hold, frame);

  function mapSrc(m) { return "https://maps.google.com/maps?q=" + m[0] + "," + m[1] + "&z=" + m[2] + "&output=embed"; }

  function select(key, fromUser) {
    var z = Z[key]; if (!z) return;
    var btns = chips.querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute("aria-pressed", btns[i].getAttribute("data-zone") === key ? "true" : "false");
    root.setAttribute("data-zone", key);
    if (key === "all") { img.removeAttribute("srcset"); img.removeAttribute("sizes"); img.src = z.img; }
    else {
      img.srcset = "img/zones/" + key + "-1200.jpg 1200w, img/zones/" + key + "-2400.jpg 2400w";
      img.sizes = "(max-width: 990px) 100vw, 640px";
      img.src = "img/zones/" + key + "-1200.jpg";
    }
    img.alt = z.alt; img.style.objectPosition = z.pos;
    kicker.textContent = z.kick; title.textContent = z.head; line.textContent = z.sub;
    cred.innerHTML = z.credit; /* trusted constant from this file */ cred.hidden = !z.credit;
    if (z.href) { open.hidden = false; open.href = z.href; open.textContent = "Open " + z.name + " >"; } else { open.hidden = true; }
    if (frame) {
      frame.title = "Map of " + (key === "all" ? "Iceland" : z.head) + ". Drag to pan, scroll or use the controls to zoom.";
      var src = mapSrc(z.map); if (live && frame.getAttribute("src") !== src) frame.src = src;
    }
    status.textContent = "Showing " + z.name + (z.credit ? ". " + cred.textContent : "");
    if (fromUser) { root.scrollIntoView({ block: "start", behavior: "smooth" }); } /* #zone-home has scroll-margin-top for the fixed header */
  }

  if (hold.querySelector(".gmap-show") && mapWrap && frame) {
    hold.querySelector(".gmap-show").addEventListener("click", function () {
      live = true; mapWrap.classList.add("is-live");
      var z = Z[root.getAttribute("data-zone")] || Z.all; frame.src = mapSrc(z.map);
      mapWrap.setAttribute("tabindex", "-1"); mapWrap.focus();
    });
  }
  chips.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-zone]"); if (b) select(b.getAttribute("data-zone"), false);
  });
  var zones = document.querySelectorAll(".iceland-map a.z");
  for (var i = 0; i < zones.length; i++) {
    (function (a) {
      var m = /z-([a-z]+)/.exec(a.getAttribute("class")); if (!m || !Z[m[1]]) return;
      a.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; /* modified clicks still open the region page */
        e.preventDefault(); select(m[1], true);
      });
    })(zones[i]);
  }
  root.classList.add("zs-on"); chips.hidden = false;
  if (mapWrap) mapWrap.hidden = true;
  select("all", false);
})();
