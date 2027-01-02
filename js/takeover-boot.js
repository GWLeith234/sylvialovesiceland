/* Decide the takeover breakpoint before first paint. Asset URLs stay off fallback screens. */
(function () {
  var w = window.innerWidth || 0;
  var h = window.innerHeight || 0;
  var mode = "phone";
  if (w >= 1520 && h >= 900) mode = "full";
  else if (w >= 1024) mode = "desk";
  else if (w >= 768) mode = "tab";
  document.documentElement.setAttribute("data-pto", mode);
})();
