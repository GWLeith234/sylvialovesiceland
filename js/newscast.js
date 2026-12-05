/* Watch Iceland Today: YouTube playlist facade.
   #iceland-today ships hidden. The inline script right after its </section> in index.html unhides it during parsing,
   only when data-youtube-playlist="PL..." is set, so nothing below it moves. This file only builds the facade in the sized box.
   No request goes to YouTube until the button is pressed (click, Enter or Space). */
(function () {
  var mod = document.getElementById('iceland-today');
  if (!mod) return;
  var list = (mod.getAttribute('data-youtube-playlist') || '').trim();
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(list)) return;
  var frame = mod.querySelector('.newscast-frame');
  if (!frame) return;
  var poster = (mod.getAttribute('data-poster') || '').trim();

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'newscast-facade' + (poster ? '' : ' is-placeholder');
  btn.setAttribute('aria-label', 'Play Iceland Today, latest episode');
  if (poster) {
    var img = document.createElement('img');
    img.src = poster; img.alt = ''; img.width = 1280; img.height = 720;
    btn.appendChild(img);
  } else {
    var mark = document.createElement('span');
    mark.className = 'newscast-ph-mark'; mark.setAttribute('aria-hidden', 'true');
    mark.textContent = 'Iceland Today';
    btn.appendChild(mark);
  }
  var play = document.createElement('span');
  play.className = 'newscast-play'; play.setAttribute('aria-hidden', 'true');
  btn.appendChild(play);
  frame.appendChild(btn);

  btn.addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/videoseries?list=' + encodeURIComponent(list) + '&autoplay=1&rel=0';
    f.title = 'Iceland Today, latest episode (video player)';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('tabindex', '0');
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.replaceChild(f, btn);
    f.focus();
  });

})();
