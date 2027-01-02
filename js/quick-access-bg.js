(function () {
  "use strict";
  var strip = document.getElementById("now-strip");
  if (!strip) return;
  var photos = {
    "wx": { "name": "weather", "height": 425 },
    "roads": { "name": "roads", "height": 427 },
    "alert": { "name": "advisory", "height": 395 }
  };
  var cards = strip.querySelectorAll("a[data-now]");
  Array.prototype.forEach.call(cards, function (card) {
    var p = photos[card.getAttribute("data-now")];
    if (!p) return;
    var picture = card.querySelector(".qa-media");
    if (!picture) {
      picture = document.createElement("picture");
      picture.className = "qa-media";
      picture.setAttribute("aria-hidden", "true");
      var source = document.createElement("source");
      source.type = "image/webp";
      source.srcset = "img/quick-access/" + p.name + "-480.webp 480w, img/quick-access/" + p.name + "-640.webp 640w";
      source.sizes = "(max-width: 767px) 33vw, (max-width: 1000px) 33vw, 320px";
      var img = document.createElement("img");
      img.src = "img/quick-access/" + p.name + "-640.jpg";
      img.alt = "";
      img.width = 640;
      img.height = p.height;
      img.loading = "lazy";
      img.decoding = "async";
      img.setAttribute("fetchpriority", "low");
      picture.appendChild(source);
      picture.appendChild(img);
    }
    var copy = card.querySelector(".qa-copy");
    if (!copy) {
      copy = document.createElement("span");
      copy.className = "qa-copy";
    }
    function restore() {
      var incoming = Array.prototype.some.call(card.childNodes, function (node) {
        return node !== picture && node !== copy;
      });
      if (incoming && copy.parentNode !== card) copy.textContent = "";
      if (picture.parentNode !== card) card.insertBefore(picture, card.firstChild);
      if (copy.parentNode !== card) card.appendChild(copy);
      Array.prototype.slice.call(card.childNodes).forEach(function (node) {
        if (node !== picture && node !== copy) copy.appendChild(node);
      });
      Array.prototype.slice.call(copy.childNodes).forEach(function (node) {
        if (node.nodeType === 3 && node.textContent.trim()) {
          var title = document.createElement("span");
          title.className = "qa-title";
          copy.insertBefore(title, node);
          title.appendChild(node);
        }
      });
      if (card.getAttribute("data-now") === "alert") {
        Array.prototype.forEach.call(copy.querySelectorAll("small"), function (s) {
          var t = s.textContent.trim();
          s.classList.toggle("qa-fallback", !t || t === "112 and SafeTravel" || t === "Checking SafeTravel");
        });
      }
    }
    restore();
    new MutationObserver(restore).observe(card, { childList: true });
  });
})();
