#!/usr/bin/env python3
"""Forest 365 tile and the iOS splash screens.

svg() is the rounded forest tile with the white 365 mark, the same mark as the
icon set (the favicon path, scaled so the letters match icon-512). A splash is
white #FFFFFF with that tile at 22% of the point width, centred.

Run from the repo root: python3 design/pwa-icons/build.py
"""
import math
import re
from pathlib import Path

import skia
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
FAVICON = ROOT / "favicon.svg"
OUT = ROOT / "img" / "pwa"
# The favicon path fills more of the tile than the shipped icons. 0.825
# brings the 365 in line with icon-512.
MARK_SCALE = 0.825
RX = 6.621

# (point width, point height, device pixel ratio). Pixel size is points times dpr.
SPLASH = [
    (440, 956, 3),
    (402, 874, 3),
    (430, 932, 3),
    (393, 852, 3),
    (390, 844, 3),
    (428, 926, 3),
    (375, 812, 3),
    (414, 896, 3),
    (414, 896, 2),
    (375, 667, 2),
    (414, 736, 3),
    (420, 912, 3),  # iPhone Air
    (466, 678, 3),  # iPhone Duo outer
    (669, 951, 3),  # iPhone Duo inner, secondary sources, confirm on a device
]


def _path():
    text = FAVICON.read_text()
    match = re.search(r"<path\b[^>]*/>", text)
    if not match:
        raise SystemExit("favicon.svg has no path")
    return match.group(0)


def svg(size):
    """Forest tile SVG at `size` by `size` pixels."""
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 32 32">'
        '<rect width="32" height="32" rx="{rx}" fill="#1F4D3A"/>'
        '<g transform="translate(16 16) scale({scale}) translate(-16 -16)">{path}</g>'
        "</svg>"
    ).format(s=size, rx=RX, scale=MARK_SCALE, path=_path())


def round_half_up(value):
    return int(math.floor(value + 0.5))


def tile_box(point_w, point_h, dpr):
    """Pixel size of the tile and its top-left on the splash."""
    tile_pt = round(point_w * 0.22)
    tile = tile_pt * dpr
    x = round_half_up((point_w - tile_pt) / 2.0) * dpr
    y = round_half_up((point_h - tile_pt) / 2.0) * dpr
    return tile, x, y


def _render_tile(size):
    # Keep the bytes and the stream alive: Skia reads them lazily.
    raw = svg(size).encode()
    stream = skia.MemoryStream(raw)
    dom = skia.SVGDOM.MakeFromStream(stream)
    if dom is None:
        raise SystemExit("skia could not read the tile svg")
    surface = skia.Surface(size, size)
    canvas = surface.getCanvas()
    canvas.clear(skia.ColorWHITE)
    dom.setContainerSize(skia.Size(size, size))
    dom.render(canvas)
    data = surface.makeImageSnapshot().encodeToData()
    return Image.open(__import__("io").BytesIO(bytes(data))).convert("RGBA")


def render_splash(point_w, point_h, dpr):
    width, height = point_w * dpr, point_h * dpr
    tile, x, y = tile_box(point_w, point_h, dpr)
    canvas = Image.new("RGB", (width, height), (255, 255, 255))
    mark = _render_tile(tile)
    canvas.paste(mark, (x, y), mark)
    return canvas


def splash_name(point_w, point_h, dpr):
    return "splash-{}x{}.png".format(point_w * dpr, point_h * dpr)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    new = {(420, 912, 3), (466, 678, 3), (669, 951, 3)}
    for spec in SPLASH:
        if spec not in new:
            continue
        image = render_splash(*spec)
        path = OUT / splash_name(*spec)
        image.save(path, "PNG")
        print("wrote", path.relative_to(ROOT), image.size)


if __name__ == "__main__":
    main()
