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

Polygons under 0.0025 square degrees are dropped, so the Westman Islands, Grímsey and Hrísey are not drawn. Shared borders are simplified once at 0.006 degrees and polygonized, so the fills and the inner borders use the same edges.

## Rebuild

From the repository root:

```
pip install shapely fonttools brotli
python3 scripts/build-map.py
```

The script fetches Overpass again. Pass `--json` to reuse a file you already downloaded. Do not commit that JSON. The script rewrites the two maps in `index.html` and `design/map/iceland-regions.svg`.

Colours and states live in `css/map.css`. Reykjavík and Reykjanes are named with pill callouts. The other names are two text copies: a halo clipped to the region and painted under the borders, then the glyphs with no stroke. A focused region lights its list row the way a hover does. The 3px ink outline is only on a list row that itself has keyboard focus.
