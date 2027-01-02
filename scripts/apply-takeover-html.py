#!/usr/bin/env python3
"""Install the unified takeover shell on homepage, section, and article pages."""
from __future__ import print_function

import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BOOT = '  <script src="js/takeover-boot.js"></script>\n'
CSS = '  <link rel="stylesheet" href="css/takeover.css">\n'
JS = '  <script src="js/takeover.js"></script>\n'

LEGACY = re.compile(
    r'\s*<div class="takeover-bg"[^>]*>\s*</div>\s*'
    r'<a class="takeover-hit"[^>]*>\s*</a>\s*'
    r'<p class="takeover-mark takeover-mark-l"[^>]*>.*?</p>\s*'
    r'<p class="takeover-mark takeover-mark-r"[^>]*>.*?</p>\s*',
    re.S,
)

SKIN_OPEN = """  <div class="pto-skin" id="pto-skin">
    <div class="pto-bridge" aria-hidden="true"></div>
    <div class="pto-body">
      <aside class="pto-rail pto-rail-l" aria-label="Advertisement">
        <p class="pto-rail-label">Advertisement</p>
        <a href="https://www.evolvedpros.com/?utm_source=iceland365&amp;utm_medium=display&amp;utm_campaign=evolved-pros-takeover-2027&amp;utm_content=portal-rail-left" target="_blank" rel="noopener noreferrer" aria-label="Advertisement: Evolved Pros podcast, listen now">
          <img class="pto-rail-art" data-stem="rail-left-465x1080" width="465" height="1080" alt="Evolved Pros podcast: real conversations on revenue growth">
        </a>
        <div class="pto-rail-safe" aria-hidden="true"></div>
      </aside>
      <div class="pto-well">
        <div class="pto-top">
          <p class="pto-top-label">Advertisement</p>
          <a href="https://www.evolvedpros.com/?utm_source=iceland365&amp;utm_medium=display&amp;utm_campaign=evolved-pros-takeover-2027&amp;utm_content=portal-top-970x250" target="_blank" rel="noopener noreferrer" aria-label="Advertisement: Evolved Pros podcast, listen now">
            <picture>
              <source media="(max-width: 767px)" type="image/webp" srcset="img/takeover/mobile-320x100.webp">
              <source media="(max-width: 767px)" srcset="img/takeover/mobile-320x100.jpg">
              <source media="(max-width: 1023px)" type="image/webp" srcset="img/takeover/leaderboard-728x90.webp">
              <source media="(max-width: 1023px)" srcset="img/takeover/leaderboard-728x90.jpg">
              <source type="image/webp" srcset="img/takeover/billboard-970x250.webp">
              <img src="img/takeover/billboard-970x250.jpg" width="970" height="250" alt="Evolved Pros podcast: real conversations on revenue growth">
            </picture>
          </a>
        </div>
"""

FEED = """        <aside class="ad-unit ad-box ad-infeed pto-feed" aria-label="Advertisement">
          <span class="ad-lbl">Advertisement</span>
          <a href="https://www.evolvedpros.com/?utm_source=iceland365&amp;utm_medium=display&amp;utm_campaign=evolved-pros-takeover-2027&amp;utm_content=portal-feed-300x250" target="_blank" rel="noopener noreferrer" aria-label="Advertisement: Evolved Pros podcast, listen now">
            <picture>
              <source type="image/webp" srcset="img/takeover/bigbox-300x250.webp">
              <img src="img/takeover/bigbox-300x250.jpg" width="300" height="250" alt="Evolved Pros podcast: real conversations on revenue growth">
            </picture>
          </a>
        </aside>
"""

SKIN_CLOSE = """      </div>
      <aside class="pto-rail pto-rail-r" aria-label="Advertisement">
        <p class="pto-rail-label">Advertisement</p>
        <a href="https://www.evolvedpros.com/?utm_source=iceland365&amp;utm_medium=display&amp;utm_campaign=evolved-pros-takeover-2027&amp;utm_content=portal-rail-right" target="_blank" rel="noopener noreferrer" aria-label="Advertisement: Evolved Pros podcast, listen now">
          <img class="pto-rail-art" data-stem="rail-right-465x1080" width="465" height="1080" alt="Evolved Pros podcast: stories from real builders">
        </a>
        <div class="pto-rail-safe" aria-hidden="true"></div>
      </aside>
    </div>
  </div>
"""


def pages():
    out = []
    for name in os.listdir(ROOT):
        if not name.endswith(".html"):
            continue
        path = os.path.join(ROOT, name)
        text = open(path, encoding="utf-8").read()
        if "takeover-bg" in text or "pto-skin" in text:
            out.append(path)
    return out


def add_head(html):
    if "js/takeover-boot.js" not in html:
        html = html.replace("</head>", BOOT + "</head>", 1)
    if "css/takeover.css" not in html:
        html = html.replace("</head>", CSS + "</head>", 1)
    return html


def add_body_class(html):
    def repl(m):
        tag = m.group(0)
        if "pto-on" in tag:
            return tag
        return tag.replace('class="', 'class="pto-on ', 1)
    return re.sub(r"<body\b[^>]*>", repl, html, count=1)


def insert_feed(html):
    if 'class="ad-unit ad-box ad-infeed' in html or "pto-feed" in html:
        html = html.replace(
            'class="ad-unit ad-box ad-infeed',
            'class="ad-unit ad-box ad-infeed pto-feed',
            1,
        )
        return html
    markers = [
        '</article>\n        <div class="ad-lb-slot ad-lb-below-lead">',
        "</article>",
        "</h1>",
    ]
    if 'id="home-lead"' in html:
        needle = '        <div class="ad-lb-slot ad-lb-below-lead">'
        if needle in html:
            return html.replace(needle, FEED + needle, 1)
    if '<ol class="news-list">' in html:
        return html.replace('<ol class="news-list">', FEED + '        <ol class="news-list">', 1)
    m = re.search(r"(<main class=\"sheet\">[\s\S]*?</h1>)", html)
    if m:
        return html.replace(m.group(1), m.group(1) + "\n" + FEED, 1)
    return html


def wrap_main(html):
    if 'id="pto-skin"' in html:
        return html
    main_at = html.find('<main class="sheet">')
    if main_at < 0:
        return html
    html = html[:main_at] + SKIN_OPEN + html[main_at:]
    main_end = html.find("</main>", main_at)
    if main_end < 0:
        return html
    main_end += len("</main>")
    html = html[:main_end] + "\n" + SKIN_CLOSE + html[main_end:]
    return html


def add_js(html):
    if "js/takeover.js" in html:
        return html
    if 'src="js/ads.js' in html:
        return html.replace('<script src="js/ads.js', JS + '  <script src="js/ads.js', 1)
    return html.replace("</body>", JS + "</body>", 1)


def transform(html):
    html = LEGACY.sub("\n", html)
    html = add_head(html)
    html = add_body_class(html)
    html = wrap_main(html)
    html = insert_feed(html)
    html = add_js(html)
    return html


def main():
    changed = 0
    for path in pages():
        src = open(path, encoding="utf-8").read()
        nxt = transform(src)
        if nxt != src:
            open(path, "w", encoding="utf-8").write(nxt)
            changed += 1
            print("updated", os.path.relpath(path, ROOT))
    print("changed", changed)


if __name__ == "__main__":
    main()
