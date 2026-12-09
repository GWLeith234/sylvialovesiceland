#!/usr/bin/env python3
"""Build the Iceland365 region map from OpenStreetMap.

Snapshot used for the map committed with this script:
  OSM base 2026-12-09T06:54:26Z
  fetched 2026-12-09T06:55:12Z from https://overpass-api.de/api/interpreter

Relations (ODbL, © OpenStreetMap contributors):
  3881596 Höfuðborgarsvæðið  Reykjavík
  4002388 Suðurnes            Reykjanes
  4002410 Suðurland           South
  4001119 Vesturland          West
  4001093 Vestfirðir          Westfjords
  4001055 Norðurland eystra and 4001076 Norðurland vestra, merged as North
  4001011 Austurland          East

Do not commit the raw Overpass JSON. Re-run to fetch a new snapshot:

    pip install shapely fonttools brotli
    python3 scripts/build-map.py
    python3 scripts/build-map.py --json /path/to/osm-regions.json

The page shows the credit under each map. Shared borders are simplified once
at 0.006 degrees, then polygonized, so inner borders and fills use the same edges.
"""

from __future__ import annotations

import argparse
import json
import math
import urllib.request
from pathlib import Path

from fontTools.ttLib import TTFont
from shapely.affinity import translate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import linemerge, polygonize, polylabel, unary_union
from shapely.validation import make_valid

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
SVG_OUT = ROOT / "design" / "map" / "iceland-regions.svg"
FONT_PATH = ROOT / "fonts" / "OpenSans-700.woff2"

OVERPASS = "https://overpass-api.de/api/interpreter"
QUERY = """[out:json][timeout:180];
relation(id:3881596,4001011,4001055,4001076,4001093,4001119,4002388,4002410);
out geom;
"""

# OSM base timestamp of the snapshot this script was written against.
SNAPSHOT_OSM = "2026-12-09T06:54:26Z"
SNAPSHOT_FETCHED = "2026-12-09T06:55:12Z"

REL = {
    3881596: "reykjavik",
    4002388: "reykjanes",
    4002410: "south",
    4001119: "west",
    4001093: "westfjords",
    4001055: "north",
    4001076: "north",
    4001011: "east",
}

NAMES = {
    "reykjavik": "Reykjavík",
    "reykjanes": "Reykjanes",
    "south": "South",
    "west": "West",
    "westfjords": "Westfjords",
    "north": "North",
    "east": "East",
}
ORDER = ("westfjords", "north", "east", "south", "west", "reykjanes", "reykjavik")
ON_LAND = ("south", "north", "east", "west", "westfjords")
LIST_ORDER = ("reykjavik", "south", "westfjords", "east", "north", "west", "reykjanes")
HREF = {key: f"region-{key}.html" for key in NAMES}
ARIA = {key: f"{NAMES[key]} region page" for key in NAMES}

TOL = 0.006
MIN_AREA = 0.0025
KX = math.cos(math.radians(64.8))
# One drawing, close to the homepage column so 13px type matches the pills.
W = 400
M = 16
PW = 99
PILL_H = 44
FS = 13


def fetch(dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(
        OVERPASS,
        data=QUERY.encode(),
        headers={"User-Agent": "iceland365-map-build", "Content-Type": "text/plain"},
    )
    with urllib.request.urlopen(req, timeout=200) as resp:
        dest.write_bytes(resp.read())


def relation_geom(rel: dict):
    lines = []
    for member in rel.get("members") or []:
        if member.get("type") != "way" or member.get("role") == "admin_centre":
            continue
        geom = member.get("geometry") or []
        if len(geom) < 2:
            continue
        lines.append(LineString([(p["lon"], p["lat"]) for p in geom]))
    if not lines:
        raise SystemExit(f"relation {rel.get('id')} has no outer ways")
    faces = [make_valid(face) for face in polygonize(unary_union(lines))]
    faces = [face for face in faces if face.geom_type == "Polygon" and face.area > 0]
    if not faces:
        raise SystemExit(f"relation {rel.get('id')} did not polygonize")
    faces.sort(key=lambda face: face.area, reverse=True)
    # A closed spur in the relation linework can polygonize a patch on a neighbour.
    # Keep the main body and pieces that actually touch it.
    main = faces[0]
    kept = [main]
    for face in faces[1:]:
        if main.distance(face) <= 0.02:
            kept.append(face)
    return unary_union(kept)


def load_regions(path: Path) -> dict:
    data = json.loads(path.read_text())
    buckets = {key: [] for key in NAMES}
    for element in data.get("elements") or []:
        if element.get("type") != "relation":
            continue
        key = REL.get(element.get("id"))
        if not key:
            continue
        buckets[key].append(relation_geom(element))
    missing = [key for key, parts in buckets.items() if not parts]
    if missing:
        raise SystemExit("missing regions: " + ", ".join(missing))
    return {key: unary_union(parts) for key, parts in buckets.items()}


def topo(groups: dict):
    """Shared-edge simplify, then polygonize, so borders and fills coincide."""
    keep = {}
    for key, geom in groups.items():
        parts = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
        kept = [part for part in parts if part.geom_type == "Polygon" and part.area > MIN_AREA]
        if not kept:
            raise SystemExit("nothing left of " + key)
        keep[key] = unary_union(kept)
    lines = unary_union([geom.boundary for geom in keep.values()])
    merged = linemerge(lines)
    segs = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
    simple = []
    for seg in segs:
        shortened = seg.simplify(TOL, preserve_topology=False)
        if shortened.length > 0:
            simple.append(shortened)
    faces = [face for face in polygonize(unary_union(simple)) if face.area >= MIN_AREA]
    reg = {key: [] for key in keep}
    for face in faces:
        point = face.representative_point()
        for key, geom in keep.items():
            if geom.buffer(0.001).contains(point):
                reg[key].append(face)
                break
    regs = {}
    for key, faces_for_key in reg.items():
        if not faces_for_key:
            raise SystemExit("no face for " + key)
        regs[key] = unary_union(faces_for_key)
    inner, coast = [], []
    for seg in simple:
        mid = seg.interpolate(0.5, normalized=True)
        hits = [key for key, geom in regs.items() if geom.buffer(0.003).contains(mid)]
        (inner if len(hits) >= 2 else coast).append(seg)
    return regs, inner, coast


def text_width(text: str, fs: float) -> float:
    font = TTFont(str(FONT_PATH))
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    upem = font["head"].unitsPerEm
    width = 0.0
    for char in text:
        name = cmap.get(ord(char))
        advance = hmtx[name][0] if name else upem * 0.5
        width += advance / upem * fs
    return width


def fit_label(poly: Polygon, text: str, fs: float):
    """Pole of inaccessibility of the region eroded by the label box."""
    width = text_width(text, fs) + 2 * 3 + 4
    height = fs * 1.0 + 2 * 3 + 2
    points = [(dx, dy) for dx in (-width / 2, 0, width / 2) for dy in (-height / 2, 0, height / 2)]
    eroded = poly
    for dx, dy in points:
        eroded = eroded.intersection(translate(poly, xoff=-dx, yoff=-dy))
    if eroded.is_empty:
        x0, y0, x1, y1 = poly.bounds
        best = None
        y = int(math.floor(y0))
        while y <= int(math.ceil(y1)):
            x = int(math.floor(x0))
            while x <= int(math.ceil(x1)):
                sample = box(x - width / 2, y - height / 2, x + width / 2, y + height / 2)
                score = sample.intersection(poly).area
                if best is None or score > best[0] + 1e-6:
                    best = (score, x, y)
                x += 4
            y += 4
        return (best[1], best[2]), best[0] / (width * height)
    parts = list(eroded.geoms) if eroded.geom_type in ("MultiPolygon", "GeometryCollection") else [eroded]
    parts = [part for part in parts if part.geom_type == "Polygon"]
    big = max(parts, key=lambda part: part.area)
    point = polylabel(big, 0.25)
    return (point.x, point.y), 1.0


def ring_d(coords, project) -> str:
    # Whole pixels. At this drawing size a tenth of a pixel does not move the coast.
    pts = []
    for lon, lat in coords:
        x, y = project(lon, lat)
        pts.append(f"{x:.0f} {y:.0f}")
    return "M" + "L".join(pts)


def poly_d(geom, project) -> str:
    polygons = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    chunks = []
    for polygon in polygons:
        if polygon.geom_type != "Polygon":
            continue
        chunks.append(ring_d(polygon.exterior.coords, project) + "Z")
        for hole in polygon.interiors:
            chunks.append(ring_d(hole.coords, project) + "Z")
    return "".join(chunks)


def lines_d(lines, project) -> str:
    return "".join(ring_d(line.coords, project) for line in lines)


def project_poly(geom, project) -> Polygon:
    polygons = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    big = max(polygons, key=lambda polygon: polygon.area)
    shell = [project(lon, lat) for lon, lat in big.exterior.coords]
    holes = [[project(lon, lat) for lon, lat in ring.coords] for ring in big.interiors]
    return Polygon(shell, holes)


def make_svg(regs, inner, coast, prefix: str, title: str) -> str:
    land = unary_union(list(regs.values()))
    lon0, lat0, lon1, lat1 = land.bounds

    def project(lon, lat):
        scale = (W - 2 * M) / ((lon1 - lon0) * KX)
        return (M + (lon - lon0) * KX * scale, M + (lat1 - lat) * scale)

    scale = (W - 2 * M) / ((lon1 - lon0) * KX)
    land_h = (lat1 - lat0) * scale
    pill_x = {"reykjanes": M, "reykjavik": M + PW + 8}
    # Lowest land above the pill row, matching the mock: pills sit under the southwest coast.
    reach = M + 2 * PW + 8 + 4
    lon_r = lon0 + (reach - M) / (KX * scale)
    strip = land.intersection(box(lon0 - 1, lat0 - 1, lon_r, lat1 + 1))
    low = project(0, strip.bounds[1])[1]
    y_pill = low + 22
    view_h = max(M + land_h + M, y_pill + PILL_H + M)

    anchors = {}
    for key in ("reykjavik", "reykjanes"):
        polygons = list(regs[key].geoms) if regs[key].geom_type == "MultiPolygon" else [regs[key]]
        big = max(polygons, key=lambda polygon: polygon.area)
        point = polylabel(big, 0.002)
        anchors[key] = project(point.x, point.y)

    labels = {}
    fit = {}
    for key in ON_LAND:
        spot, score = fit_label(project_poly(regs[key], project), NAMES[key], FS)
        labels[key] = spot
        fit[key] = round(score, 3)
    # Clears the west tip of the Westfjords.
    labels["westfjords"] = (labels["westfjords"][0] + 2, labels["westfjords"][1])

    out = [
        f'<svg class="imap" viewBox="0 0 {W} {view_h:.0f}" width="{W}" height="{view_h:.0f}" role="group" aria-label="{title}">',
        f'<rect class="sea" width="{W}" height="{view_h:.0f}"></rect>',
        '<g class="regions">',
    ]
    for key in ORDER:
        gid = f"{prefix}-shape-{key}"
        out.append(
            f'<a class="region" href="{HREF[key]}" data-region="{key}" aria-label="{ARIA[key]}" '
            f'style="--f:var(--map-{key});--t:var(--map-label-{key})">'
            f'<path class="shape" id="{gid}" d="{poly_d(regs[key], project)}"></path></a>'
        )
    out.append("</g>")
    out.append(
        "<defs>"
        + "".join(
            f'<clipPath id="{prefix}-clip-{key}"><use href="#{prefix}-shape-{key}"></use></clipPath>'
            for key in labels
        )
        + "</defs>"
    )
    out.append('<g class="halos" aria-hidden="true">')
    for key, (x, y) in labels.items():
        out.append(
            f'<text class="lbl lbl-halo" data-for="{key}" clip-path="url(#{prefix}-clip-{key})" '
            f'x="{x:.1f}" y="{y:.1f}" text-anchor="middle" dominant-baseline="middle" '
            f'style="--f:var(--map-{key});font-size:{FS}px">{NAMES[key]}</text>'
        )
    out.append("</g>")
    out.append(f'<path class="inner" d="{lines_d(inner, project)}"></path>')
    out.append(f'<path class="coast" d="{lines_d(coast, project)}"></path>')
    out.append('<g class="outlines" aria-hidden="true">')
    for key in ORDER:
        gid = f"{prefix}-shape-{key}"
        out.append(
            f'<g class="ol" data-for="{key}">'
            f'<use class="ol-ring" href="#{gid}"></use>'
            f'<use class="ol-core" href="#{gid}"></use></g>'
        )
    out.append('</g><g class="labels" aria-hidden="true">')
    for key, (x, y) in labels.items():
        out.append(
            f'<text class="lbl lbl-glyph" data-for="{key}" x="{x:.1f}" y="{y:.1f}" '
            f'text-anchor="middle" dominant-baseline="middle" '
            f'style="--f:var(--map-{key});--t:var(--map-label-{key});font-size:{FS}px">{NAMES[key]}</text>'
        )
    out.append("</g>")
    for key in ("reykjanes", "reykjavik"):
        ax, ay = anchors[key]
        px = pill_x[key]
        cx = px + PW / 2
        points = f"{cx:.1f},{y_pill:.1f} {cx:.1f},{y_pill - 12:.1f} {ax:.1f},{y_pill - 12:.1f} {ax:.1f},{ay:.1f}"
        out.append(
            f'<a class="callout-link" href="{HREF[key]}" data-region="{key}" aria-label="{ARIA[key]}">'
            f'<polyline class="leader-under" points="{points}"></polyline>'
            f'<polyline class="leader" points="{points}"></polyline>'
            f'<circle class="dot" cx="{ax:.1f}" cy="{ay:.1f}" r="3"></circle>'
            f'<rect class="pill" x="{px}" y="{y_pill:.1f}" width="{PW}" height="{PILL_H}" rx="{PILL_H / 2}"></rect>'
            f'<text class="pilltxt" x="{cx:.1f}" y="{y_pill + PILL_H / 2:.1f}" text-anchor="middle" dominant-baseline="middle" '
            f'style="font-size:{FS}px">{NAMES[key]}</text></a>'
        )
    out.append("</svg>")
    svg = "".join(out)
    meta = {"fit": fit, "view_h": view_h, "bytes": len(svg.encode())}
    return svg, meta


def region_list() -> str:
    links = [
        f'<a href="{HREF[key]}" data-region="{key}">{NAMES[key]}</a>'
        for key in LIST_ORDER
    ]
    return '<nav class="rl" aria-label="Regions">' + "".join(links) + "</nav>"


def credit() -> str:
    return (
        '<p class="map-credit"><a href="https://www.openstreetmap.org/copyright">'
        "© OpenStreetMap contributors</a></p>"
    )


def map_block(svg: str) -> str:
    return '<div class="map-wrap">' + svg + credit() + region_list() + "</div>"


def splice(html: str, marker: str, block: str) -> str:
    start = f"<!-- MAP:{marker} -->"
    end = f"<!-- /MAP:{marker} -->"
    if start not in html or end not in html:
        raise SystemExit("index.html is missing " + start)
    before, rest = html.split(start, 1)
    _, after = rest.split(end, 1)
    return before + start + "\n" + block + "\n" + end + after


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", type=Path, help="Overpass JSON instead of fetching")
    args = parser.parse_args()
    source = args.json
    if source is None:
        source = Path("/tmp/osm-regions.json")
        print("fetching", OVERPASS)
        fetch(source)
    groups = load_regions(source)
    regs, inner, coast = topo(groups)
    hero, hero_meta = make_svg(regs, inner, coast, "h", "Map of Iceland by region. Select a region to open its page.")
    regions, regions_meta = make_svg(
        regs, inner, coast, "r", "Map of the seven regions of Iceland. Select a region to open its page."
    )
    SVG_OUT.parent.mkdir(parents=True, exist_ok=True)
    SVG_OUT.write_text(hero)
    html = INDEX.read_text()
    html = splice(html, "hero", map_block(hero))
    html = splice(html, "regions", map_block(regions))
    INDEX.write_text(html)
    print(f"snapshot osm {SNAPSHOT_OSM} fetched {SNAPSHOT_FETCHED}")
    print(f"hero {hero_meta['bytes']} bytes  view {W} x {hero_meta['view_h']:.0f}  fit {hero_meta['fit']}")
    print(f"regions {regions_meta['bytes']} bytes")
    print("areas square degrees:")
    for key in ORDER:
        geom = regs[key]
        parts = len(list(geom.geoms)) if geom.geom_type == "MultiPolygon" else 1
        print(f"  {key:12} {geom.area:.4f}  parts {parts}  {geom.geom_type}")


if __name__ == "__main__":
    main()
