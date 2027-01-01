/* Story video facade. No YouTube iframe, script, or connection hint loads until play.
   Click, Enter or Space on the poster button injects one youtube-nocookie iframe. */
(function () {
  var ID_RE = /^[A-Za-z0-9_-]{11}$/;
  var active = null;

  function restore(state) {
    if (!state || !state.media || !state.button) return;
    if (state.iframe && state.iframe.parentNode === state.media) {
      state.media.replaceChild(state.button, state.iframe);
    }
  }

  function activate(figure) {
    if (!figure) return;
    var id = String(figure.getAttribute("data-yt-id") || "").trim();
    if (!ID_RE.test(id)) return;
    var media = figure.querySelector(".yt-facade-media");
    if (!media) return;
    if (media.querySelector("iframe")) return;
    var button = media.querySelector(".yt-facade-play");
    if (!button) return;
    if (active && active.media !== media) restore(active);

    var iframe = document.createElement("iframe");
    iframe.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0&playsinline=1";
    iframe.title = figure.getAttribute("data-yt-title") || "Iceland Today video";
    iframe.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen");
    iframe.setAttribute("allowfullscreen", "");
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    iframe.setAttribute("tabindex", "0");
    media.replaceChild(iframe, button);
    active = { media: media, button: button, iframe: iframe };
    try {
      iframe.focus({ preventScroll: true });
    } catch (e) {
      iframe.focus();
    }
  }

  function bindPoster(img) {
    if (!img || img.getAttribute("data-yt-poster-bound") === "1") return;
    img.setAttribute("data-yt-poster-bound", "1");
    img.addEventListener("error", function () {
      var src = String(img.getAttribute("src") || "");
      if (src.indexOf("maxresdefault.jpg") !== -1) {
        img.src = src.replace("maxresdefault.jpg", "hqdefault.jpg");
        return;
      }
      if (img.parentNode) img.parentNode.removeChild(img);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll(".yt-facade-play img"), bindPoster);

  document.addEventListener("click", function (event) {
    var node = event.target;
    if (!node || !node.closest) return;
    var button = node.closest(".yt-facade-play");
    if (!button) return;
    var figure = button.closest(".yt-facade");
    if (!figure) return;
    event.preventDefault();
    activate(figure);
  });
})();
