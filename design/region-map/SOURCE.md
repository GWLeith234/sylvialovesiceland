# Homepage Regions map

Region borders are OpenStreetMap boundary relations (ODbL), credited under the map with a link to https://www.openstreetmap.org/copyright.

- Snapshot: Overpass, OSM base 2026-12-09T05:02:50Z.
- Relations: 3881596 Höfuðborgarsvæðið (Reykjavík), 4002388 Suðurnes (Reykjanes), 4002410 Suðurland (South), 4001119 Vesturland (West), 4001093 Vestfirðir (Westfjords), 4001055 + 4001076 Norðurland eystra and vestra (North), 4001011 Austurland (East).
- Projection: equirectangular, x scaled by cos(65°), 400 units wide.
- Simplification: shapely coverage_simplify, tolerance 0.9 units, so shared borders stay shared. Polygons under 0.0015 sq deg are dropped (Heimaey is kept; Grímsey, Hrísey and other islets are not drawn).
- Result: 7 regions, about 1,400 vertices, about 17 KB inline. viewBox 400x324 (extra sea at the bottom for the 201 Hotel call-out). Coastline: SVG filter `#coast` (dilate 0.8, #4f7d68).
- Pin: 201 Hotel, Hlíðasmári 5, Kópavogur (64.1035, -21.884), labelled "201 Hotel". It is a fixed place, not the reader's location.

Rebuild: put regions.pkl (shapely MultiPolygons per region, built from the Overpass JSON; not committed) in this folder, run `python3 build_map.py && python3 compose.py` (shapely 2.1+), then paste regions-map.svg over the `.iceland-map` svg in index.html.
