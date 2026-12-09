# Iceland region map

The homepage maps are the seven Iceland365 regions, drawn from OpenStreetMap boundary relations.

## Source and licence

OpenStreetMap, ODbL. The page credits this under each map with a link to https://www.openstreetmap.org/copyright and the text “© OpenStreetMap contributors”.

Snapshot fetched for the committed drawing:

- OSM base: 2026-12-09T06:54:26Z
- Fetched: 2026-12-09T06:55:12Z
- Endpoint: https://overpass-api.de/api/interpreter

Relations:

| Relation | Name | Page |
| --- | --- | --- |
| 3881596 | Höfuðborgarsvæðið | Reykjavík |
| 4002388 | Suðurnes | Reykjanes |
| 4002410 | Suðurland | South |
| 4001119 | Vesturland | West |
| 4001093 | Vestfirðir | Westfjords |
| 4001055 and 4001076 | Norðurland eystra and Norðurland vestra | North |
| 4001011 | Austurland | East |

Polygons under 0.0025 square degrees are dropped. Three islands are whitelisted and drawn anyway: Heimaey (Vestmannaeyjar, coastline way 1177258005) is part of South, and Grímsey (way 1165427848) and Hrísey (way 863530467) are part of North. Those three are simplified at 0.0015 degrees. If the shorter side would draw under 6 user units, the island is scaled about its own centre so it stays visible at 375px. Every other shared border is simplified once at 0.006 degrees and polygonized, so the fills and the inner borders use the same edges.

The Regions map keeps the 201 Hotel mark. The dot is the hotel at Hlíðasmári 5 in Kópavogur, and the label reads “you are here.”

## Rebuild

From the repository root:

```
pip install shapely fonttools brotli
python3 scripts/build-map.py
```

The script fetches Overpass again. Pass `--json` to reuse a file you already downloaded. Do not commit that JSON. The script rewrites the two maps in `index.html` and `design/map/iceland-regions.svg`.

Colours and states live in `css/map.css`. Reykjavík and Reykjanes are named with pill callouts. The other names are two text copies: a halo clipped to the region and painted under the borders, then the glyphs with no stroke. A focused region lights its list row the way a hover does. The 3px ink outline is only on a list row that itself has keyboard focus.
