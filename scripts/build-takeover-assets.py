#!/usr/bin/env python3
"""Build optimized Evolved Pros takeover creatives from the KITT-cleared pack.

Masks baked ADVERTISEMENT text so the portal can render one live HTML label.
Writes WebP plus JPEG/PNG fallbacks under img/takeover/.
"""
from __future__ import print_function

import os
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


def compose_leaderboard():
    im = Image.new("RGB", (728, 90), NAVY)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 86, 728, 90), fill=RED)
    d.text((18, 18), "EVOLVED PROS", font=font(16), fill=IVORY)
    d.text((18, 42), "THE PODCAST", font=font(12), fill=IVORY)
    d.rectangle((168, 22, 172, 68), fill=RED)
    d.text((188, 20), "REAL CONVERSATIONS", font=font(16), fill=IVORY)
    d.text((188, 44), "ON REVENUE GROWTH", font=font(16), fill=IVORY)
    d.rounded_rectangle((548, 24, 708, 66), radius=4, fill=RED)
    d.text((568, 34), "LISTEN NOW", font=font(15), fill=WHITE)
    return im


def compose_mobile():
    im = Image.new("RGB", (320, 100), NAVY)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 96, 320, 100), fill=RED)
    d.text((14, 12), "EVOLVED PROS PODCAST", font=font(13), fill=IVORY)
    d.text((14, 34), "REAL CONVERSATIONS", font=font(14), fill=IVORY)
    d.text((14, 54), "ON REVENUE GROWTH", font=font(14), fill=IVORY)
    d.rounded_rectangle((196, 58, 306, 86), radius=4, fill=RED)
    d.text((208, 64), "LISTEN NOW", font=font(12), fill=WHITE)
    return im


def main():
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

    leader = compose_leaderboard()
    mobile = compose_mobile()

    jobs = [
        (billboard, "billboard-970x250", 150000, 120000),
        (left, "rail-left-465x1080", 150000, 150000),
        (right, "rail-right-465x1080", 150000, 150000),
        (bigbox, "bigbox-300x250", 70000, 70000),
        (tall, "tall-300x600", 100000, 100000),
        (leader, "leaderboard-728x90", 70000, 70000),
        (mobile, "mobile-320x100", 40000, 40000),
    ]
    for im, stem, webp_max, jpg_max in jobs:
        webp = os.path.join(OUT, stem + ".webp")
        jpg = os.path.join(OUT, stem + ".jpg")
        png = os.path.join(OUT, stem + ".png")
        save_webp(im, webp, webp_max)
        save_jpeg(im, jpg, jpg_max)
        save_png(im, png)
        print(
            stem,
            "webp",
            os.path.getsize(webp),
            "jpg",
            os.path.getsize(jpg),
            "png",
            os.path.getsize(png),
        )


if __name__ == "__main__":
    main()
