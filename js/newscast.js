/* Watch Iceland Today: YouTube playlist facade.
   #iceland-today ships hidden. The inline script right after its </section> in index.html unhides it during parsing,
   only when data-youtube-playlist="PL..." is set, so nothing below it moves. This file only builds the facade in the sized box.
   No request goes to YouTube until the button is pressed (click, Enter or Space).

   Episode data (data/iceland-today.json): when it names a youtubeId, the player plays that one episode instead of the
   playlist, and the right-hand panel lists the written version (headline and link) of each story highlighted in the
   episode. Titles are read from data/articles.json. If the data cannot be loaded, the module behaves as before. */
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

  var videoId = '';

  btn.addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = videoId
      ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId) + '?autoplay=1&rel=0'
      : 'https://www.youtube-nocookie.com/embed/videoseries?list=' + encodeURIComponent(list) + '&autoplay=1&rel=0';
    f.title = 'Iceland Today, latest episode (video player)';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('tabindex', '0');
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.replaceChild(f, btn);
    f.focus();
  });

  function getJSON(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.json();
    });
  }

  function localHref(h) {
    return typeof h === 'string' && /^article-[A-Za-z0-9._-]+\.html$/.test(h) ? h : '';
  }

  function applyEpisode(ep, articles) {
    if (!ep || typeof ep !== 'object') return;
    var id = typeof ep.youtubeId === 'string' ? ep.youtubeId.trim() : '';
    // No valid episode id: the player falls back to the playlist, whose newest video may not be this episode.
    // Keep the original panel copy and make no "in this episode" claim.
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
    videoId = id;
    mod.setAttribute('data-youtube-id', id);
    if (typeof ep.poster === 'string' && /^img\/[A-Za-z0-9._-]+\.(jpg|png|webp)$/.test(ep.poster)) {
      var p = btn.querySelector('img');
      if (p) p.src = ep.poster;
    }
    var titles = {};
    var arr = Array.isArray(articles) ? articles : (articles && Array.isArray(articles.articles) ? articles.articles : []);
    arr.forEach(function (a) { if (a && a.href && a.title) titles[a.href] = a.title; });
    var stories = Array.isArray(ep.stories) ? ep.stories : [];
    var items = [];
    stories.forEach(function (s) {
      var href = localHref(s && s.href);
      if (!href) return;
      var title = titles[href] || (s && typeof s.title === 'string' ? s.title : '');
      if (title) items.push({ href: href, title: title });
    });
    var copy = mod.querySelector('.newscast-copy');
    if (!copy) return;
    var titleEl = copy.querySelector('.mf-episode-title');
    if (!titleEl) {
      titleEl = document.createElement('h3');
      titleEl.className = 'mf-episode-title';
      var kicker0 = copy.querySelector('.kicker');
      if (kicker0 && kicker0.nextSibling) copy.insertBefore(titleEl, kicker0.nextSibling);
      else copy.insertBefore(titleEl, copy.firstChild);
    }
    if (typeof ep.episodeTitle === 'string' && ep.episodeTitle.trim()) titleEl.textContent = ep.episodeTitle.trim();
    var desc = copy.querySelector('p:not(.kicker):not(.newscast-ai)');
    if (desc) desc.textContent = 'Weather, roads and travel news for your trip.';
    var details = copy.querySelector('details.mf-episode-stories');
    if (!items.length) {
      if (details) details.hidden = true;
      var kickerEmpty = copy.querySelector('.kicker');
      if (kickerEmpty && typeof ep.episodeDateLabel === 'string' && ep.episodeDateLabel.trim()) {
        kickerEmpty.textContent = 'Iceland Today · ' + ep.episodeDateLabel.trim();
      }
      return;
    }
    if (!details) {
      details = document.createElement('details');
      details.className = 'mf-episode-stories';
      var sum = document.createElement('summary');
      sum.textContent = 'Stories in this episode';
      details.appendChild(sum);
      copy.appendChild(details);
    }
    details.hidden = false;
    var oldH = details.querySelector('h3');
    var oldP = null;
    var h = document.createElement('h3');
    h.hidden = true;
    h.textContent = (typeof ep.storiesHeading === 'string' && ep.storiesHeading.trim()) ? ep.storiesHeading.trim() : 'In this episode';
    var ul = document.createElement('ul');
    ul.className = 'newscast-stories';
    items.forEach(function (it) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = it.href;
      a.textContent = it.title;
      li.appendChild(a);
      ul.appendChild(li);
    });
    var oldUl = details.querySelector('ul');
    if (oldUl) details.replaceChild(ul, oldUl); else details.appendChild(ul);
    if (oldH) details.removeChild(oldH);
    details.appendChild(h);
    var jumps = document.getElementById('chapter-jumps');
    if (jumps) jumps.innerHTML = '';
    var kicker = copy.querySelector('.kicker');
    if (kicker && typeof ep.episodeDateLabel === 'string' && ep.episodeDateLabel.trim()) {
      kicker.textContent = 'Iceland Today · ' + ep.episodeDateLabel.trim();
    }
  }

  if (window.fetch) {
    Promise.all([
      getJSON('data/iceland-today.json'),
      getJSON('data/articles.json').catch(function () { return null; })
    ]).then(function (res) { applyEpisode(res[0], res[1]); }).catch(function () { /* keep the previous module */ });
  }
})();
