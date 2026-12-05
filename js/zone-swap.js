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
  var frame = mapWrap.querySelector("iframe");
  var chips = root.querySelector(".zs-chips");
  var status = root.querySelector(".zs-status");
  var copy = hero.querySelector(".home-hero-copy");

  var Z = {
    all: { name: "All Iceland", head: "Iceland, all year round", sub: "News, travel tips, and practical information in one place.", kick: kicker.textContent,
      img: img.getAttribute("src"), srcset: "", alt: img.getAttribute("alt"), pos: "50% 50%", credit: "", map: [64.9, -18.6, 6], href: "" },
    reykjavik: { name: "Reykjavík", head: "Reykjavík", sub: "A day from 201 Hotel.", kick: "Visit Iceland region", pos: "36% 50%", map: [64.10, -21.80, 9], href: "region-reykjavik.html",
      credit: "Photo: “Reykjavik 037 - panorama from Hallgrimskirkja cathedral” by McKay Savage, CC BY 2.0, cropped.", alt: "Reykjavík rooftops and the bay, seen from Hallgrímskirkja" },
    south: { name: "South", head: "The South", sub: "A day from 201 Hotel.", kick: "Visit Iceland region", pos: "50% 62%", map: [63.9, -19.4, 7], href: "region-south.html",
      credit: "Photo: “Reynisfjara, seen from Dyrhólaey” by Jakub Hałun, CC BY 4.0, cropped.", alt: "Reynisfjara black sand beach on the south coast, seen from Dyrhólaey" },
    westfjords: { name: "Westfjords", head: "The Westfjords", sub: "Overnight from 201 Hotel.", kick: "Visit Iceland region", pos: "50% 55%", map: [65.9, -22.6, 7], href: "region-westfjords.html",
      credit: "Photo: “Dýrafjörður” by Diego Delso, CC BY-SA 4.0, cropped.", alt: "Dýrafjörður in the Westfjords, mountains mirrored in still water" },
    north: { name: "North", head: "The North", sub: "Overnight from 201 Hotel.", kick: "Visit Iceland region", pos: "50% 48%", map: [65.7, -18.2, 7], href: "region-north.html",
      credit: "Photo: “Goðafoss Waterfall” by Jakub Hałun, CC BY 4.0, cropped.", alt: "Goðafoss waterfall in North Iceland" },
    east: { name: "East", head: "The East", sub: "Overnight from 201 Hotel.", kick: "Visit Iceland region", pos: "66% 50%", map: [65.0, -14.6, 7], href: "region-east.html",
      credit: "Photo: “Seyðisfjörður, Iceland” by Mustang Joe, CC0, cropped.", alt: "Seyðisfjörður in East Iceland, with lupins in the foreground" },
    west: { name: "West", head: "The West", sub: "A long day from 201 Hotel.", kick: "Visit Iceland region", pos: "62% 50%", map: [64.85, -22.4, 7], href: "region-west.html",
      credit: "Photo: “The Black Church in Iceland” by Daniel Oberhaus, CC BY 4.0, cropped.", alt: "A black wooden church on a green field under a grey sky" },
    reykjanes: { name: "Reykjanes", head: "Reykjanes Peninsula", sub: "A day from 201 Hotel.", kick: "Visit Iceland region", pos: "58% 50%", map: [63.92, -22.4, 8], href: "region-reykjanes.html",
      credit: "Photo: “Blue Lagoon Iceland January 2012” by Acediscovery, CC BY 4.0, cropped.", alt: "Blue Lagoon, pale blue water beside black lava rock" }
  };
  var cred = document.createElement("p"); cred.className = "zs-credit"; hero.appendChild(cred);
  var open = document.createElement("a"); open.className = "zs-open"; open.hidden = true; copy.appendChild(open);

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
    cred.textContent = z.credit; cred.hidden = !z.credit;
    if (z.href) { open.hidden = false; open.href = z.href; open.textContent = "Open " + z.name + " >"; } else { open.hidden = true; }
    frame.title = "Map of " + (key === "all" ? "Iceland" : z.head) + ". Drag to pan, scroll or use the controls to zoom.";
    var src = mapSrc(z.map); if (frame.getAttribute("src") !== src) frame.src = src;
    status.textContent = "Showing " + z.name + (z.credit ? ". " + z.credit : "");
    if (fromUser) { hero.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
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
  root.classList.add("zs-on"); chips.hidden = false; mapWrap.hidden = false;
  select("all", false);
})();
