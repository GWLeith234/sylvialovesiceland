#!/usr/bin/env python3
"""Build the Iceland365 region map from Natural Earth 10m admin-1.

The source is public domain. Do not switch it to GADM (that set is
non-commercial). OpenStreetMap boundaries are not used here, so the map
does not need an OpenStreetMap credit.

Rebuild from the repository root:

    pip install shapely
    python3 design/map/build_iceland_map.py

The script downloads Natural Earth if you do not pass --source, writes
design/map/iceland-regions.svg, and splices the two inline copies into
index.html between the MAP:hero and MAP:regions markers.
"""

from __future__ import annotations

import argparse
import json
import math
import urllib.request
from pathlib import Path

from shapely.geometry import Point, shape
from shapely.ops import polygonize, polylabel, unary_union
from shapely.validation import make_valid

ROOT = Path(__file__).resolve().parents[2]
MAP_DIR = Path(__file__).resolve().parent
INDEX = ROOT / "index.html"
SVG_OUT = MAP_DIR / "iceland-regions.svg"

# Natural Earth v5.1.0 cultural vectors, commit 117488d (2022-05-05), public domain.
# https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/
SOURCE_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/"
    "117488dc884bad03366ff727eca013e434615127/"
    "geojson/ne_10m_admin_1_states_provinces.geojson"
)
SOURCE_COMMIT = "117488dc884bad03366ff727eca013e434615127"

# Official ISO 3166-2 regions, grouped into the seven Iceland365 pages.
# Reykjavík city (IS-0) is part of the Capital Region, with Höfuðborgarsvæði (IS-1).
# Norðurland vestra and Norðurland eystra share the North page.
GROUP = {
    "IS-0": "reykjavik",
    "IS-1": "reykjavik",
    "IS-2": "reykjanes",
    "IS-8": "south",
    "IS-3": "west",
    "IS-4": "westfjords",
    "IS-5": "north",
    "IS-6": "north",
    "IS-7": "east",
}

# Draw larger land first so the two small southwest regions keep a clean edge.
PAINT_ORDER = (
    "westfjords",
    "north",
    "east",
    "south",
    "west",
    "reykjanes",
    "reykjavik",
)

REGIONS = {
    "reykjavik": {
        "label": "Reykjavík",
        "href": "region-reykjavik.html",
        "name": "Reykjavík, Capital Region",
        "size": 36,
    },
    "reykjanes": {
        "label": "Reykjanes",
        "href": "region-reykjanes.html",
        "name": "Reykjanes region",
        "size": 34,
    },
    "south": {
        "label": "South",
        "href": "region-south.html",
        "name": "South region",
        "size": 48,
    },
    "west": {
        "label": "West",
        "href": "region-west.html",
        "name": "West region",
        "size": 44,
    },
    "westfjords": {
        "label": "Westfjords",
        "href": "region-westfjords.html",
        "name": "Westfjords region",
        "size": 36,
    },
    "north": {
        "label": "North",
        "href": "region-north.html",
        "name": "North region",
        "size": 52,
    },
    "east": {
        "label": "East",
        "href": "region-east.html",
        "name": "East region",
        "size": 52,
    },
}

# Nudge a label when the region is too small to hold the word. dx/dy are viewBox
# units. Leaders are drawn when the label sits outside the shape.
# Reykjavík is the capital district, a small patch on Faxaflói, so its name sits
# in the bay. Reykjanes sits just off the peninsula, in the sea.
LABEL_NUDGE = {
    # Capital name sits in Faxaflói, just west of the district, clear of Snæfellsnes.
    "reykjavik": (-142.4, -4.0),
    "reykjanes": (-6, 58),
    "west": (36, -28),
    "westfjords": (0, 6),
    "north": (30, 8),
    "east": (0, 12),
    "south": (0, 20),
}

# 201 Hotel, Hlíðasmári, Kópavogur, inside the Capital Region.
HOTEL = (-21.8893, 64.0976)

# Degrees. About 1.3 km. Keeps the Westfjords and the east fjords readable.
SIMPLIFY_TOLERANCE = 0.012
# Drop skerries that shrink to a speck. Vestmannaeyjar and Grímsey stay.
MIN_ISLAND_AREA = 0.00045

LAT0 = 65.0
TARGET_WIDTH = 1000.0
PAD = 56.0


def download(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "iceland365-map-prep"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        dest.write_bytes(resp.read())


def load_groups(source: Path) -> dict:
    data = json.loads(source.read_text())
    buckets = {key: [] for key in PAINT_ORDER}
    for feature in data["features"]:
        code = (feature.get("properties") or {}).get("iso_3166_2")
        if code not in GROUP:
            continue
        geom = make_valid(shape(feature["geometry"]))
        if geom.is_empty:
            continue
        buckets[GROUP[code]].append(geom)
    missing = [key for key, parts in buckets.items() if not parts]
    if missing:
        raise SystemExit("Natural Earth extract is missing: " + ", ".join(missing))
    return {key: unary_union(parts) for key, parts in buckets.items()}


def simplify_regions(merged: dict) -> dict:
    """Simplify shared borders once so neighbours do not grow gaps."""
    noded = unary_union([geom.boundary for geom in merged.values()])
    simplified = noded.simplify(SIMPLIFY_TOLERANCE, preserve_topology=True)
    faces = [face for face in polygonize(simplified) if face.area >= MIN_ISLAND_AREA]
    grouped = {key: [] for key in PAINT_ORDER}
    for face in faces:
        point = face.representative_point()
        owner = None
        for key, geom in merged.items():
            if geom.buffer(1e-6).covers(point):
                owner = key
                break
        if owner is None:
            continue
        grouped[owner].append(face)
    out = {}
    for key, faces_for_key in grouped.items():
        if not faces_for_key:
            raise SystemExit("no land left for " + key)
        out[key] = unary_union(faces_for_key)
    return out


def projector(regions: dict):
    cos = math.cos(math.radians(LAT0))
    bounds = unary_union(list(regions.values())).bounds  # minx, miny, maxx, maxy
    min_lon, min_lat, max_lon, max_lat = bounds
    width = (max_lon - min_lon) * cos
    height = max_lat - min_lat
    scale = TARGET_WIDTH / width

    def project(lon: float, lat: float) -> tuple[float, float]:
        x = PAD + (lon - min_lon) * cos * scale
        y = PAD + (max_lat - lat) * scale
        return x, y

    view_w = TARGET_WIDTH + PAD * 2
    view_h = height * scale + PAD * 2
    return project, view_w, view_h


def ring_path(coords, project) -> str:
    parts = []
    for i, (lon, lat) in enumerate(coords):
        x, y = project(lon, lat)
        cmd = "M" if i == 0 else "L"
        parts.append(f"{cmd}{x:.1f} {y:.1f}")
    if parts:
        parts.append("Z")
    return "".join(parts)


def geom_path(geom, project) -> str:
    polygons = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    chunks = []
    for polygon in polygons:
        if polygon.geom_type != "Polygon":
            continue
        chunks.append(ring_path(polygon.exterior.coords, project))
        for hole in polygon.interiors:
            chunks.append(ring_path(hole.coords, project))
    return "".join(chunks)


def label_point(geom):
    polygons = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    main = max(polygons, key=lambda item: item.area)
    # Tolerance is in degrees. A tenth of the bbox keeps the search cheap.
    minx, miny, maxx, maxy = main.bounds
    tol = max(maxx - minx, maxy - miny) / 40 or 0.01
    return polylabel(main, tolerance=tol)


def svg_document(regions: dict, project, view_w: float, view_h: float, *, title_id: str, heading: str, pin: bool) -> str:
    coast = geom_path(unary_union(list(regions.values())), project)
    lines = [
        f'<svg class="iceland-svg" viewBox="0 0 {view_w:.1f} {view_h:.1f}" width="{view_w:.0f}" height="{view_h:.0f}" preserveAspectRatio="xMidYMid meet" role="group" aria-labelledby="{title_id}">',
        f'<title id="{title_id}">{heading}</title>',
        f'<rect class="map-sea" x="0" y="0" width="{view_w:.1f}" height="{view_h:.1f}"></rect>',
        f'<path class="map-coast" d="{coast}"></path>',
    ]
    labels = []
    for key in PAINT_ORDER:
        meta = REGIONS[key]
        geom = regions[key]
        d = geom_path(geom, project)
        anchor = label_point(geom)
        x, y = project(anchor.x, anchor.y)
        dx, dy = LABEL_NUDGE.get(key, (0, 0))
        lx, ly = x + dx, y + dy
        leader = ""
        # Leaders only when the name sits in the sea, not for a small nudge on the land.
        if key in ("reykjavik", "reykjanes"):
            leader = (
                f'<line class="map-leader" aria-hidden="true" x1="{x:.1f}" y1="{y:.1f}" '
                f'x2="{lx:.1f}" y2="{ly:.1f}"></line>'
            )
        lines.append(
            f'<a class="map-region z z-{key}" data-zone="{key}" href="{meta["href"]}" aria-label="{meta["name"]}">'
            f'<path d="{d}"></path>'
            f"{leader}"
            f'<text class="map-label" aria-hidden="true" x="{lx:.1f}" y="{ly:.1f}" font-size="{meta["size"]}" text-anchor="middle" dominant-baseline="middle">{meta["label"]}</text>'
            f"</a>"
        )
        labels.append(key)
    if pin:
        hotel = Point(HOTEL)
        if not regions["reykjavik"].covers(hotel):
            raise SystemExit("201 Hotel pin fell outside the Capital Region")
        px, py = project(HOTEL[0], HOTEL[1])
        # The words sit just above the dot, in the gap between the capital and the South label.
        lines.append(
            f'<a class="map-you" href="201.html" aria-label="201 Hotel, you are here.">'
            f'<circle class="pin" cx="{px:.1f}" cy="{py:.1f}" r="10"></circle>'
            f'<text class="pin-label" aria-hidden="true" x="{px + 16:.1f}" y="{py - 22:.1f}" font-size="22">you are here.</text>'
            f"</a>"
        )
    lines.append("</svg>")
    if labels != list(PAINT_ORDER):
        raise SystemExit("region list drifted")
    return "".join(lines)


def splice(html: str, marker: str, svg: str) -> str:
    start = f"<!-- MAP:{marker} -->"
    end = f"<!-- /MAP:{marker} -->"
    if start not in html or end not in html:
        raise SystemExit(f"index.html is missing {start} markers")
    before, rest = html.split(start, 1)
    _, after = rest.split(end, 1)
    return before + start + "\n" + svg + "\n" + end + after


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Natural Earth admin-1 GeoJSON")
    args = parser.parse_args()
    source = args.source
    if source is None:
        source = MAP_DIR / ".cache" / "ne_10m_admin_1_states_provinces.geojson"
        if not source.exists():
            print("downloading", SOURCE_URL)
            download(SOURCE_URL, source)
    merged = load_groups(source)
    regions = simplify_regions(merged)
    project, view_w, view_h = projector(regions)
    hero = svg_document(
        regions,
        project,
        view_w,
        view_h,
        title_id="iceland-map-hero-title",
        heading="Map of Iceland. Choose a region.",
        pin=False,
    )
    regions_svg = svg_document(
        regions,
        project,
        view_w,
        view_h,
        title_id="iceland-map-regions-title",
        heading="Map of the seven regions of Iceland.",
        pin=True,
    )
    SVG_OUT.write_text(hero.replace("iceland-map-hero-title", "iceland-map-source-title").replace(
        "Map of Iceland. Choose a region.",
        "Map of Iceland. Seven regions.",
    ))
    html = INDEX.read_text()
    html = splice(html, "hero", hero)
    html = splice(html, "regions", regions_svg)
    INDEX.write_text(html)
    hero_bytes = len(hero.encode())
    regions_bytes = len(regions_svg.encode())
    print(f"viewBox {view_w:.1f} x {view_h:.1f}")
    print(f"hero svg {hero_bytes} bytes")
    print(f"regions svg {regions_bytes} bytes")
    print(f"source commit {SOURCE_COMMIT}")
    for key in PAINT_ORDER:
        geom = regions[key]
        parts = len(list(geom.geoms)) if geom.geom_type == "MultiPolygon" else 1
        print(f"  {key}: {geom.geom_type} parts={parts} area={geom.area:.4f}")


if __name__ == "__main__":
    main()
