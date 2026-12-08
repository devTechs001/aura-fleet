# Nakuru inspect-only source-map preview

The requested new-city preview is available as a **2D source inspection map**,
not a drivable 3D city. Kisumu has no acquired city extract/model yet. Rather
than relabel Nairobi or fabricate Kisumu, this view shows the most recently
acquired city, Nakuru, explicitly named in the page.

## Start

With the full pinned `data/raw/nakuru.osm.gz` restored (see
[nakuru_local_cells.md](nakuru_local_cells.md)):

```sh
python tools/build_source_map_preview.py
python -m http.server 8080 --bind 0.0.0.0 \
  --directory data/generated/nakuru_source_preview
```

The builder checks the acquired archive against the compressed/XML hashes and
source counts in `data/sources/nakuru_bbbike.json`. Raw/archive/derived map data
remain ignored. Browser assets use relative requests, with no browser-facing
localhost URLs or external JavaScript/map-tile dependencies.

## What is displayed

From the unchanged full extract:

- 7,342 source ways tagged `highway` (not all are motor-drivable).
- 163,861 closed building ways (`building=no` excluded).
- 47 closed water ways.

All displayed coordinates retain source node order, with no simplification,
interpolation, snapping, fake closure or manufactured links. Missing way-node
references fail rather than creating shortcuts. The city button fits the
requested bbox; full geometry fits the complete selected source features,
including extended ways. It does not fit every unrendered node/relation.

Drag/pinch/wheel navigate the map. Road/building toggles and source-way picking
help inspection. Geometry bounds cull off-screen features, without deleting
source features. Building/water relation polygons are **not** assembled here;
open ways are not filled as polygons. No guessed lakeshore or synthetic lake
background is rendered. This is not a complete feature/landcover renderer.

This preview is independent of the construction-cell pack, not a test that its
runtime integration works. Geographic positions are displayed directly on a
2D map; no runtime local-world radius rule is changed. The original full archive
and catalogs remain authoritative, including unrendered relations/tags.

## Checks and limitations

- Two source-feature tests pass: closed-way selection/exact coordinates and
  missing-reference rejection.
- JavaScript syntax check passes; preview root responds HTTP 200.
- No automated browser/WebGL/performance or 3D-world validation is claimed.
- No driving, turn permissions, 3D buildings, terrain, surveyed materials,
  weather, clearances or intercity connections are provided by this source map.
- Attribution links to OpenStreetMap, with BBBike/ODbL noted in the viewer.
  Source snapshot date remains unknown.
