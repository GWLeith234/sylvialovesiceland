#!/usr/bin/env python3
"""Build optimized Evolved Pros takeover creatives from the KITT-cleared pack.

Masks baked ADVERTISEMENT text so the portal can render one live HTML label.
Writes WebP plus JPEG/PNG fallbacks under img/takeover/.
Fallback banners also write AVIF and paste the official EVOLVED ★ PROS lockup.
"""
from __future__ import print_function

import os
import sys
import shutil
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACK = "/cursor/stores/bot/takeover-pack-2027-01-01"
OUT = os.path.join(ROOT, "img", "takeover")
NAVY = (27, 60, 90)
NAVY_RAIL = (27, 60, 90)
IVORY = (247, 244, 236)
RED = (239, 14, 48)
WHITE = (255, 255, 255)

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def ensure_out():
    os.makedirs(OUT, exist_ok=True)
    src_dir = os.path.join(OUT, "source")
    os.makedirs(src_dir, exist_ok=True)
    for name in (
        "ep-takeover-wallpaper-1920x1080.png",
        "ep-takeover-wallpaper-1920x800.png",
        "ep-takeover-billboard-970x250.png",
        "ep-takeover-tall-300x600.png",
        "ep-takeover-bigbox-300x250.png",
    ):
        shutil.copy2(os.path.join(PACK, name), os.path.join(src_dir, name))


def mask_band(im, box, color):
    draw = ImageDraw.Draw(im)
    draw.rectangle(box, fill=color)
    return im


def save_webp(im, path, max_bytes, quality=82):
    q = quality
    while q >= 40:
        im.save(path, "WEBP", quality=q, method=6)
        if os.path.getsize(path) <= max_bytes:
            return q
        q -= 4
    return q


def save_jpeg(im, path, max_bytes, quality=82):
    rgb = im.convert("RGB")
    q = quality
    while q >= 40:
        rgb.save(path, "JPEG", quality=q, optimize=True, progressive=True)
        if os.path.getsize(path) <= max_bytes:
            return q
        q -= 4
    return q


def save_png(im, path):
    im.save(path, "PNG", optimize=True)


def font(size, bold=True):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)


def save_avif(im, path, max_bytes, quality=70):
    rgb = im.convert("RGB")
    q = quality
    while q >= 40:
        rgb.save(path, "AVIF", quality=q)
        if os.path.getsize(path) <= max_bytes:
            return q
        q -= 4
    return q


def official_lockup():
    """Crop EVOLVED ★ PROS and THE PODCAST from the cleared billboard."""
    candidates = [
        os.path.join(OUT, "billboard-970x250.png"),
        os.path.join(PACK, "ep-takeover-billboard-970x250.png"),
        os.path.join(OUT, "source", "ep-takeover-billboard-970x250.png"),
    ]
    src = None
    for path in candidates:
        if os.path.exists(path):
            src = path
            break
    if not src:
        raise SystemExit("billboard source missing for Evolved Pros lockup")
    im = Image.open(src).convert("RGB")
    word = im.crop((31, 47, 250, 73))
    podcast = im.crop((28, 91, 189, 104))
    return word, podcast


def compose_leaderboard():
    im = Image.new("RGB", (728, 90), NAVY)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 86, 728, 90), fill=RED)
    word, podcast = official_lockup()
    im.paste(word, (16, 12))
    im.paste(podcast, (16, 44))
    d.rectangle((248, 16, 252, 70), fill=RED)
    d.text((268, 18), "REAL CONVERSATIONS", font=font(16), fill=IVORY)
    d.text((268, 42), "ON REVENUE GROWTH", font=font(16), fill=IVORY)
    d.rounded_rectangle((548, 24, 708, 66), radius=4, fill=RED)
    d.text((568, 34), "LISTEN NOW", font=font(15), fill=WHITE)
    return im


def compose_mobile():
    im = Image.new("RGB", (320, 100), NAVY)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 96, 320, 100), fill=RED)
    word, podcast = official_lockup()
    im.paste(word, (12, 8))
    im.paste(podcast, (12, 36))
    d.text((12, 54), "REAL CONVERSATIONS", font=font(12), fill=IVORY)
    d.text((12, 70), "ON REVENUE GROWTH", font=font(12), fill=IVORY)
    d.rounded_rectangle((198, 50, 308, 82), radius=4, fill=RED)
    d.text((210, 58), "LISTEN NOW", font=font(12), fill=WHITE)
    return im


def write_stem(im, stem, webp_max, jpg_max, avif=False):
    webp = os.path.join(OUT, stem + ".webp")
    jpg = os.path.join(OUT, stem + ".jpg")
    png = os.path.join(OUT, stem + ".png")
    save_webp(im, webp, webp_max)
    save_jpeg(im, jpg, jpg_max)
    save_png(im, png)
    extra = ""
    if avif:
        avif_path = os.path.join(OUT, stem + ".avif")
        save_avif(im, avif_path, jpg_max)
        extra = " avif " + str(os.path.getsize(avif_path))
    print(
        stem,
        "webp",
        os.path.getsize(webp),
        "jpg",
        os.path.getsize(jpg),
        "png",
        os.path.getsize(png),
        extra,
    )


def write_fallbacks():
    os.makedirs(OUT, exist_ok=True)
    write_stem(compose_leaderboard(), "leaderboard-728x90", 70000, 70000, avif=True)
    write_stem(compose_mobile(), "mobile-320x100", 40000, 40000, avif=True)


def main():
    if "--fallbacks-only" in sys.argv:
        write_fallbacks()
        return
    ensure_out()
    billboard = Image.open(os.path.join(PACK, "ep-takeover-billboard-970x250.png")).convert("RGB")
    mask_band(billboard, (0, 0, 970, 4), NAVY)
    mask_band(billboard, (0, 12, 220, 30), NAVY)

    wallpaper = Image.open(os.path.join(PACK, "ep-takeover-wallpaper-1920x1080.png")).convert("RGB")
    left = wallpaper.crop((0, 0, 465, 1080))
    right = wallpaper.crop((1455, 0, 1920, 1080))
    mask_band(left, (0, 0, 465, 4), NAVY)
    mask_band(right, (0, 0, 465, 4), NAVY)
    mask_band(left, (0, 38, 465, 58), NAVY)
    mask_band(right, (0, 38, 465, 58), NAVY)

    bigbox = Image.open(os.path.join(PACK, "ep-takeover-bigbox-300x250.png")).convert("RGB")
    mask_band(bigbox, (0, 8, 180, 28), NAVY)

    tall = Image.open(os.path.join(PACK, "ep-takeover-tall-300x600.png")).convert("RGB")
    mask_band(tall, (0, 10, 200, 32), NAVY)

    jobs = [
        (billboard, "billboard-970x250", 150000, 120000),
        (left, "rail-left-465x1080", 150000, 150000),
        (right, "rail-right-465x1080", 150000, 150000),
        (bigbox, "bigbox-300x250", 70000, 70000),
        (tall, "tall-300x600", 100000, 100000),
    ]
    for im, stem, webp_max, jpg_max in jobs:
        write_stem(im, stem, webp_max, jpg_max)
    write_fallbacks()


if __name__ == "__main__":
    main()
