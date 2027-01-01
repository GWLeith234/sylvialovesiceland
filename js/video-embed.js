/* Story and homepage video facades. No YouTube iframe, script, or connection hint loads until play.
   Click, Enter or Space on a story poster injects one youtube-nocookie iframe.
   Homepage Shorts open one modal dialog with the same embed. */
(function () {
  var ID_RE = /^[A-Za-z0-9_-]{11}$/;
  var active = null;
  var dialog = document.getElementById("shorts-dialog");
  var dialogTitle = document.getElementById("shorts-dialog-title");
  var dialogMedia = dialog ? dialog.querySelector(".shorts-media") : null;
  var dialogFoot = dialog ? dialog.querySelector(".shorts-foot") : null;
  var dialogClose = dialog ? dialog.querySelector(".shorts-close") : null;
  var dialogTrigger = null;
  var dialogIframe = null;
  var scrollLock = null;
  var backdropDown = false;

  function validId(value) {
    return ID_RE.test(String(value || "").trim());
  }

  function makeIframe(id, title) {
    var iframe = document.createElement("iframe");
    iframe.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0&playsinline=1";
    iframe.title = title || "Iceland Today video";
    iframe.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen");
    iframe.setAttribute("allowfullscreen", "");
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    iframe.setAttribute("tabindex", "0");
    return iframe;
  }

  function restore(state) {
    if (!state || !state.media || !state.button) return;
    if (state.iframe && state.iframe.parentNode === state.media) {
      state.media.replaceChild(state.button, state.iframe);
    }
  }

  function stopInline() {
    if (!active) return;
    restore(active);
    active = null;
  }

  function activate(figure) {
    if (!figure) return;
    var id = String(figure.getAttribute("data-yt-id") || "").trim();
    if (!validId(id)) return;
    var media = figure.querySelector(".yt-facade-media");
    if (!media) return;
    if (media.querySelector("iframe")) return;
    var button = media.querySelector(".yt-facade-play");
    if (!button) return;
    if (dialog && dialog.open) closeDialog();
    if (active && active.media !== media) restore(active);

    var iframe = makeIframe(id, figure.getAttribute("data-yt-title") || "Iceland Today video");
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

  function lockScroll() {
    var html = document.documentElement;
    var gap = window.innerWidth - html.clientWidth;
    scrollLock = {
      overflow: html.style.overflow,
      paddingRight: html.style.paddingRight
    };
    html.style.overflow = "hidden";
    if (gap > 0) {
      var current = parseFloat(window.getComputedStyle(html).paddingRight) || 0;
      html.style.paddingRight = current + gap + "px";
    }
  }

  function unlockScroll() {
    if (!scrollLock) return;
    document.documentElement.style.overflow = scrollLock.overflow;
    document.documentElement.style.paddingRight = scrollLock.paddingRight;
    scrollLock = null;
  }

  function clearDialogMedia() {
    if (!dialogMedia) return;
    var iframe = dialogMedia.querySelector("iframe");
    if (iframe && iframe.parentNode === dialogMedia) dialogMedia.removeChild(iframe);
    dialogIframe = null;
  }

  function copyFooter(card) {
    if (!dialogFoot) return;
    while (dialogFoot.firstChild) dialogFoot.removeChild(dialogFoot.firstChild);
    var foot = card ? card.querySelector(".shorts-foot") : null;
    if (!foot) return;
    Array.prototype.forEach.call(foot.childNodes, function (node) {
      dialogFoot.appendChild(node.cloneNode(true));
    });
  }

  function closeDialog() {
    if (!dialog || !dialog.open) return;
    dialog.close();
  }

  function openShort(card, button) {
    if (!dialog || !dialogMedia || !card) return;
    var id = String(card.getAttribute("data-yt-id") || "").trim();
    if (!validId(id)) return;
    stopInline();
    dialogTrigger = button || card.querySelector(".yt-facade-play");
    if (dialogTitle) dialogTitle.textContent = card.getAttribute("data-yt-title") || "Iceland Today video";
    copyFooter(card);
    clearDialogMedia();
    dialogIframe = makeIframe(id, card.getAttribute("data-yt-title") || "Iceland Today video");
    dialogMedia.appendChild(dialogIframe);
    if (!dialog.open) {
      lockScroll();
      dialog.showModal();
    }
    if (dialogClose) {
      try {
        dialogClose.focus({ preventScroll: true });
      } catch (e) {
        dialogClose.focus();
      }
    }
  }

  function pointOutside(event) {
    if (!dialog) return false;
    var rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  }

  function railStep(rail) {
    var card = rail.querySelector(".shorts-card");
    if (!card) return 0;
    return Math.round(card.getBoundingClientRect().width + 16);
  }

  function updateRailButtons(rail, prev, next) {
    if (!rail) return;
    var max = Math.max(0, rail.scrollWidth - rail.clientWidth);
    var left = rail.scrollLeft;
    if (prev) prev.disabled = left <= 1;
    if (next) next.disabled = left >= max - 1;
  }

  function bindRail(section) {
    var rail = section.querySelector(".shorts-rail");
    var prev = section.querySelector(".shorts-prev");
    var next = section.querySelector(".shorts-next");
    if (!rail) return;
    function sync() { updateRailButtons(rail, prev, next); }
    if (prev) {
      prev.addEventListener("click", function () {
        rail.scrollBy({ left: -railStep(rail), top: 0, behavior: "auto" });
        sync();
      });
    }
    if (next) {
      next.addEventListener("click", function () {
        rail.scrollBy({ left: railStep(rail), top: 0, behavior: "auto" });
        sync();
      });
    }
    rail.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    sync();
  }

  Array.prototype.forEach.call(document.querySelectorAll(".yt-facade-play img"), bindPoster);
  Array.prototype.forEach.call(document.querySelectorAll(".shorts"), bindRail);

  document.addEventListener("click", function (event) {
    var node = event.target;
    if (!node || !node.closest) return;
    var button = node.closest(".yt-facade-play");
    if (!button) return;
    var card = button.closest(".shorts-card");
    if (card) {
      event.preventDefault();
      openShort(card, button);
      return;
    }
    var figure = button.closest(".yt-facade");
    if (!figure) return;
    event.preventDefault();
    activate(figure);
  });

  if (dialog) {
    if (dialogClose) {
      dialogClose.addEventListener("click", function () {
        closeDialog();
      });
    }
    dialog.addEventListener("cancel", function () {
      backdropDown = false;
    });
    dialog.addEventListener("close", function () {
      clearDialogMedia();
      unlockScroll();
      if (dialogTrigger) {
        try {
          dialogTrigger.focus({ preventScroll: true });
        } catch (e) {
          dialogTrigger.focus();
        }
      }
      dialogTrigger = null;
    });
    dialog.addEventListener("pointerdown", function (event) {
      backdropDown = event.target === dialog && pointOutside(event);
    });
    dialog.addEventListener("click", function (event) {
      if (backdropDown && event.target === dialog && pointOutside(event)) closeDialog();
      backdropDown = false;
    });
    dialog.addEventListener("click", function (event) {
      var node = event.target;
      if (!node || !node.closest) return;
      if (node.closest("[data-open-chat]")) closeDialog();
    }, true);
  }
})();
