# Iceland region map

The homepage map is a real coastline, not a sketch and not a Google frame. Two inline copies live in `index.html`: one beside the hero, one in the Regions section. `iceland-regions.svg` in this folder is the same drawing, kept so the geometry can be reviewed without opening the page.

## Source and licence

Natural Earth, 1:10m cultural vectors, Admin 1 states and provinces, version 5.1.0.

- Commit: `117488dc884bad03366ff727eca013e434615127` (5 May 2022, “v5.1.0 packaging”)
- File: `geojson/ne_10m_admin_1_states_provinces.geojson`
- Download: https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/
- Direct file used by the script: `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/117488dc884bad03366ff727eca013e434615127/geojson/ne_10m_admin_1_states_provinces.geojson`

Licence: public domain. Natural Earth states that all versions are in the public domain. No permission is required and attribution is not required. The terms are also recorded in `img/SOURCES.md`.

Do not rebuild this from GADM. GADM is not licensed for commercial use. Do not switch the land polygons to OpenStreetMap. If a later edit does use OpenStreetMap boundaries, the map must show “© OpenStreetMap contributors” (ODbL).

## How the eight official regions become seven pages

| ISO 3166-2 | Natural Earth name | Iceland365 page |
| --- | --- | --- |
| IS-0 Reykjavík and IS-1 Höfuðborgarsvæði | Capital Region, including the city | `region-reykjavik.html` |
| IS-2 Suðurnes | Southern Peninsula | `region-reykjanes.html` |
| IS-8 Suðurland | South | `region-south.html` |
| IS-3 Vesturland | West | `region-west.html` |
| IS-4 Vestfirðir | Westfjords | `region-westfjords.html` |
| IS-5 Norðurland vestra and IS-6 Norðurland eystra | Northwest and Northeast | `region-north.html` |
| IS-7 Austurland | East | `region-east.html` |

Shared borders are simplified once (Douglas–Peucker, tolerance 0.012 degrees, topology kept) so neighbouring regions do not grow gaps. Vestmannaeyjar and Grímsey stay. Skerries smaller than 0.00045 square degrees are dropped. The drawing is an equirectangular projection scaled by cos(65°).

The Capital Region is too small for a word inside the shape, so “Reykjavík” sits in Faxaflói with a leader. “Reykjanes” sits in the sea just south of the peninsula. The other names sit on their regions.

Colours are not baked into the paths. They come from `--map-reykjavik`, `--map-reykjanes`, `--map-south`, `--map-west`, `--map-westfjords`, `--map-north`, and `--map-east` in `css/site.css`.

## Rebuild

From the repository root, with Python 3 and [Shapely](https://pypi.org/project/shapely/):

```
pip install shapely
python3 design/map/build_iceland_map.py
```

The script downloads the Natural Earth file into `design/map/.cache/` (not committed) unless you pass `--source`. It rewrites `iceland-regions.svg` and the two marked blocks in `index.html`.

Uncompressed sizes from the current build: hero SVG about 33 KB, Regions SVG about 33 KB. Both are under the 60 KB target.
