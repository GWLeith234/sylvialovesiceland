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
Polygons under 0.0025 square degrees are dropped, except Heimaey (Vestmannaeyjar,
South), Grímsey (North) and Hrísey (North), which stay on the drawing.
"""

from __future__ import annotations

import argparse
import json
import math
import urllib.request
from pathlib import Path

from fontTools.ttLib import TTFont
from shapely.affinity import scale as geom_scale, translate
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
# Tighter than the shared borders so a small island does not collapse.
ISLAND_TOL = 0.0015
# One factor for every kept island, so none is drawn larger than the others by scale.
ISLAND_SCALE = 2.0
KX = math.cos(math.radians(64.8))
# One drawing. CSS then sets the painted label size per viewport, because a
# fixed user-unit size tracks the slot.
W = 400
M = 16
PW = 99
# 62 user units is at least 44px tall in the 300px Regions column.
PILL_H = 62
FS = 18

# Faces the area filter would drop. The seed sits inside the island on the
# 2026-12-09 snapshot, and the way id is the longest coastline way of that face.
# Heimaey is Vestmannaeyjar and belongs to South. Grímsey and Hrísey belong to North.
ISLANDS = (
    {"name": "Heimaey", "region": "south", "lon": -20.2723, "lat": 63.4312, "way": 1177258005},
    {"name": "Grímsey", "region": "north", "lon": -18.0017, "lat": 66.5441, "way": 1165427848},
    {"name": "Hrísey", "region": "north", "lon": -18.3836, "lat": 65.9983, "way": 863530467},
)
# 201 Hotel, Hlíðasmári 5, Kópavogur. Inside Höfuðborgarsvæðið on this snapshot.
HOTEL = (-21.8806, 64.1002)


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
    # Keep the main body, pieces that touch it, and the three whitelisted islands.
    main = faces[0]
    kept = [main]
    for face in faces[1:]:
        if main.distance(face) <= 0.02 or _island_face(face):
            kept.append(face)
    return unary_union(kept)


def _island_face(face) -> bool:
    for spec in ISLANDS:
        if face.contains(Point(spec["lon"], spec["lat"])) and face.area <= 0.02:
            return True
    return False


def take_island(geom, spec):
    point = Point(spec["lon"], spec["lat"])
    parts = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    hits = [part for part in parts if part.geom_type == "Polygon" and part.contains(point)]
    if not hits:
        raise SystemExit("missing island " + spec["name"])
    hit = min(hits, key=lambda part: part.area)
    if hit.area > 0.02:
        raise SystemExit(spec["name"] + " seed landed in the mainland")
    return hit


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
    """Shared-edge simplify, then polygonize, so borders and fills coincide.

    Heimaey, Grímsey and Hrísey are pulled out first. They are simplified on
    their own, at a tighter tolerance, and their shores are coast rather than
    an inner border.
    """
    islands = {key: [] for key in NAMES}
    for spec in ISLANDS:
        islands[spec["region"]].append((spec, take_island(groups[spec["region"]], spec)))
    keep = {}
    for key, geom in groups.items():
        parts = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
        seeds = [Point(spec["lon"], spec["lat"]) for spec in ISLANDS if spec["region"] == key]
        kept = []
        for part in parts:
            if part.geom_type != "Polygon":
                continue
            if any(part.contains(seed) and part.area <= 0.02 for seed in seeds):
                continue
            if part.area > MIN_AREA:
                kept.append(part)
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
    for key, specs in islands.items():
        drawn = []
        mainland = regs[key]
        for spec, poly in specs:
            simple = poly.simplify(ISLAND_TOL, preserve_topology=True)
            if simple.is_empty or simple.geom_type != "Polygon" or simple.area < poly.area * 0.5:
                simple = poly
            simple = geom_scale(simple, xfact=ISLAND_SCALE, yfact=ISLAND_SCALE, origin="centroid")
            if simple.intersects(mainland):
                raise SystemExit(spec["name"] + " enlarged 2x meets the mainland")
            drawn.append(simple)
            coast.append(LineString(list(simple.exterior.coords)))
        if drawn:
            regs[key] = unary_union([regs[key], *drawn])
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


def hotel_markup(project, regs, labels, leaders, pills, view_h) -> str:
    """The regions drawing carries the 201 Hotel mark: same dot, words, and link as before."""
    lon, lat = HOTEL
    point = Point(lon, lat)
    if not regs["reykjavik"].buffer(0.002).contains(point):
        raise SystemExit("201 Hotel is not on the Reykjavík region")
    pin_x, pin_y = project(lon, lat)
    land = unary_union([project_poly(geom, project) for geom in regs.values()])
    west = project_poly(regs["west"], project)
    # Top of the Reykjanes callout dot (centre 92.1, 224, radius 3).
    dot_top = Point(92.1, 221.0)
    words = ("you are", "here.")

    def line_box(anchor, cy, text, fs):
        width = text_width(text, fs)
        return box(anchor - width, cy - fs / 2, anchor, cy + fs / 2)

    def gap_to(shape, geom):
        if shape.intersects(geom):
            return 0.0
        return shape.distance(geom)

    def line_gaps(anchor, y1, fs):
        """Full-height box of each line. The second baseline is 1.15em below the first."""
        centres = (y1, y1 + 1.15 * fs)
        gaps = []
        for text, cy in zip(words, centres):
            shape = line_box(anchor, cy, text, fs)
            gaps.append((shape, gap_to(shape, land), shape.distance(dot_top)))
        return gaps

    def clears(anchor, y1, fs=FS):
        # The drawn coast is rounded to a pixel, so the smooth gap needs a little over 4.
        for shape, land_gap, dot_gap in line_gaps(anchor, y1, fs):
            if shape.bounds[0] < 4 or land_gap < 4.6 or dot_gap < 4:
                return False
        return True

    def seek(start, stop, step, mid_step):
        trial = start
        while trial >= stop - 1e-6:
            mid = 201.0
            while mid >= 175:
                trial_y = mid - (1.15 * FS) / 2
                if clears(trial, trial_y) and all(clears(trial, trial_y, fs) for fs in (16, 14.5)):
                    return trial, trial_y
                mid = round(mid - mid_step, 2)
            trial = round(trial - step, 2)
        return None

    # Block centred on y 201 at 18px: the two line centres sit 1.15em apart.
    y1 = 201 - (1.15 * FS) / 2
    anchor = 96.4
    top = line_box(anchor, y1, "you are", FS)
    if gap_to(top, west) < 4:
        anchor = 94.0
    if not clears(anchor, y1):
        # 94.0 still leaves the lower line on Reykjanes. Step west, then lift the
        # block only as far as the coast requires, so the centre stays near 201.
        rough = seek(anchor, 60.0, 1.0, 0.5)
        if rough is None:
            raise SystemExit("hotel label is closer than 4 units to land or the Reykjanes dot")
        found = seek(round(rough[0] + 1.0, 1), rough[0], 0.1, 0.1)
        if found is None:
            found = rough
        anchor, y1 = found
    for fs in (18, 16, 14.5):
        if not clears(anchor, y1, fs):
            raise SystemExit(f"hotel label at {fs}px is closer than 4 units to land or the Reykjanes dot")
    hx, hy, hw = 79.0, 188.0, 32.0
    spans = (
        f'<tspan x="{anchor:.1f}" dy="0">you are</tspan>'
        f'<tspan x="{anchor:.1f}" dy="1.15em">here.</tspan>'
    )
    parts = [
        f'<a class="here" href="201.html" aria-label="201 Hotel, you are here.">',
        f'<rect class="pin-hit" x="{hx:.1f}" y="{hy:.1f}" width="{hw:.1f}" height="{hw:.1f}"></rect>',
        f'<circle class="pin" cx="{pin_x:.1f}" cy="{pin_y:.1f}" r="5"/>',
        f'<text class="pin-label" y="{y1:.2f}" text-anchor="end" dominant-baseline="middle">{spans}</text>',
        "</a>",
    ]
    print(f"  hotel anchor {anchor:.1f} first line {y1:.2f}  pin {pin_x:.1f},{pin_y:.1f}")
    for fs in (14.5, 16, 18):
        for text, (shape, land_gap, dot_gap) in zip(words, line_gaps(anchor, y1, fs)):
            left, top, right, bot = shape.bounds
            print(
                f"    {fs:4} {text:7} {left:.2f},{top:.2f} {right:.2f},{bot:.2f}"
                f"  land {land_gap:.2f}  dot {dot_gap:.2f}"
            )
    return "".join(parts)


def make_svg(regs, inner, coast, prefix: str, title: str, pin: bool) -> str:
    land = unary_union(list(regs.values()))
    lon0, lat0, lon1, lat1 = land.bounds

    def project(lon, lat):
        scale = (W - 2 * M) / ((lon1 - lon0) * KX)
        return (M + (lon - lon0) * KX * scale, M + (lat1 - lat) * scale)

    scale = (W - 2 * M) / ((lon1 - lon0) * KX)
    land_h = (lat1 - lat0) * scale
    pill_w = {key: text_width(NAMES[key], FS) + 24 for key in ("reykjanes", "reykjavik")}
    pill_x = {"reykjanes": M, "reykjavik": M + pill_w["reykjanes"] + 8}
    # Lowest land above the pill row, matching the mock: pills sit under the southwest coast.
    reach = pill_x["reykjavik"] + pill_w["reykjavik"] + 4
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
        poly = project_poly(regs[key], project)
        if key == "westfjords":
            # One line, at the pole of inaccessibility, so the name stays inside the coast.
            pole = polylabel(poly, 0.5)
            labels[key] = [(pole.x, pole.y, NAMES[key])]
            fit[key] = round(poly.exterior.distance(pole), 1)
            continue
        spot, score = fit_label(poly, NAMES[key], FS)
        labels[key] = [(spot[0], spot[1], NAMES[key])]
        fit[key] = round(score, 3)

    out = [
        f'<svg class="imap" viewBox="0 0 {W} {view_h:.0f}" width="{W}" height="{view_h:.0f}" role="group" aria-label="{title}" data-islands="Heimaey Grímsey Hrísey">',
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
    def label_text(key, lines, extra):
        if len(lines) == 1:
            lx, ly, text = lines[0]
            return (
                f'<text class="lbl {extra}" data-for="{key}" x="{lx:.1f}" y="{ly:.1f}" '
                f'text-anchor="middle" dominant-baseline="middle" '
                f'style="--f:var(--map-{key});--t:var(--map-label-{key})">{text}</text>'
            )
        spans = "".join(
            f'<tspan x="{lx:.1f}" y="{ly:.1f}">{text}</tspan>' for lx, ly, text in lines
        )
        return (
            f'<text class="lbl {extra}" data-for="{key}" text-anchor="middle" dominant-baseline="middle" '
            f'style="--f:var(--map-{key});--t:var(--map-label-{key})">{spans}</text>'
        )

    out.append('<g class="halos" aria-hidden="true">')
    for key, lines in labels.items():
        clip = f' clip-path="url(#{prefix}-clip-{key})"'
        # Halo copy is clipped. Westfjords glyphs are clipped too, so the name stays inside the coast.
        body = label_text(key, lines, "lbl-halo")
        out.append(body.replace("<text ", f"<text{clip} ", 1))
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
    for key, lines in labels.items():
        out.append(label_text(key, lines, "lbl-glyph"))
    out.append("</g>")
    leader_segs = []
    pill_boxes = []
    callouts = []
    for key in ("reykjanes", "reykjavik"):
        ax, ay = anchors[key]
        px = pill_x[key]
        pw = pill_w[key]
        cx = px + pw / 2
        seg = [(cx, y_pill), (cx, y_pill - 12), (ax, y_pill - 12), (ax, ay)]
        leader_segs.append(seg)
        pill_boxes.append((px, y_pill, pw))
        points = " ".join(f"{sx:.1f},{sy:.1f}" for sx, sy in seg)
        callouts.append(
            f'<a class="callout-link" href="{HREF[key]}" data-region="{key}" aria-label="{ARIA[key]}" tabindex="-1" aria-hidden="true">'
            f'<polyline class="leader-under" points="{points}"></polyline>'
            f'<polyline class="leader" points="{points}"></polyline>'
            f'<circle class="dot" cx="{ax:.1f}" cy="{ay:.1f}" r="3"></circle>'
            f'<rect class="pill" x="{px:.1f}" y="{y_pill:.1f}" width="{pw:.1f}" height="{PILL_H}" rx="{PILL_H / 2:.1f}"></rect>'
            f'<text class="pilltxt" x="{cx:.1f}" y="{y_pill + PILL_H / 2:.1f}" text-anchor="middle" dominant-baseline="middle">'
            f'{NAMES[key]}</text></a>'
        )
    if pin:
        # The hotel mark is under the callouts, so a dot that shares the hit square stays clickable.
        out.append(hotel_markup(project, regs, labels, leader_segs, pill_boxes, view_h))
        for spec in ISLANDS:
            part = take_island(regs[spec["region"]], spec)
            minx, miny, maxx, maxy = project_poly(part, project).bounds
            print(f"  island {spec['name']:10} {maxx - minx:.1f} x {maxy - miny:.1f} user px  way {spec['way']}")
    out.extend(callouts)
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


def map_block(svg: str, with_list: bool) -> str:
    # The hero drawing has no region chips. The Regions section keeps them.
    tail = credit() + (region_list() if with_list else "")
    return '<div class="map-wrap">' + svg + tail + "</div>"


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
    hero, hero_meta = make_svg(regs, inner, coast, "h", "Map of Iceland by region. Select a region to open its page.", False)
    regions, regions_meta = make_svg(
        regs, inner, coast, "r", "Map of the seven regions of Iceland. Select a region to open its page.", True
    )
    SVG_OUT.parent.mkdir(parents=True, exist_ok=True)
    SVG_OUT.write_text(hero)
    html = INDEX.read_text()
    html = splice(html, "hero", map_block(hero, False))
    html = splice(html, "regions", map_block(regions, True))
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
