/* Iceland365 story pages only. At 480px and below, move the in-body leaderboard
   (placed after the byline by ads.js) to after body paragraph 2, so it does not
   share the first screen with the sticky footer unit. Desktop and tablet unchanged. */
(function () {
  function place() {
    if (!window.matchMedia("(max-width: 480px)").matches) return;
    var slot = document.querySelector(".article .ad-lb-slot.ad-lb-moved");
    if (!slot) return;
    var paras = document.querySelectorAll(".article > p:not(.kicker):not(.dek):not(.byline):not(.story-note)");
    var target = paras[1];
    if (!target || !target.parentNode) return;
    target.parentNode.insertBefore(slot, target.nextSibling);
    slot.classList.add("ad-lb-story-moved");
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", place);
  } else {
    place();
  }
})();
