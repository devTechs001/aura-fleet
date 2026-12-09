# Kakamega · whole pinned source-city view

Kakamega completes the four-extract BBBike source-city series alongside Nakuru, Eldoret and Kisumu. It replaces no source archive, clips no outlying references, and invents no county administrative boundary or intercity corridor. The disk-catalog view uses the shared natural-city presentation and sidecar evidence reviewers rather than reviving a synthetic or clipped city scene.

## Verified baseline

| Item | Retained / verified |
| --- | --- |
| Source archive | `devTechs001/maps-data`, commit `444e68aa8627565690007692e74b0a88c2c2ef29`, `kakamega.osm.gz` |
| Git blob | `8c6837eda6b008c5b96922f34380ca9c160bb099` |
| gzip | 90,099,810 bytes, SHA-256 `ded3d2171ecdfd3c22ba623ef7c02705783b5eec83e952ae69e777b63a36790b` |
| XML | 1,169,029,770 bytes, SHA-256 `4419c75994c34fca1f05ce21058f15f222ea5b0b1e839600f55ce1df31f45c97` |
| Source records | 5,321,144 nodes, 869,809 ways, 885 relations |
| Disk catalog | 391,561,216 bytes, SHA-256 `7df9c8d7843fd356c1f5d19b3ac4fe8f13e24bee8934f4a0e0bd250509377787` |
| Source frame | `[0.2827, 34.7519]`; metric tiled local projections (`2000 m` cells) |
| Building models | 791,696 (47 relation-member deferrals, 9 invalid/open/elevated rings deferred) |
| Whole-extract model tiles | 2,268 |
| Rendered road fragments / edges | 64,582 / 1,067,801 |
| Searchable rendered highway ways | 49,105; includes 7,566 path-class ways |
| Grade-deferred highway ways | 669; no deck/ramp/bridge engineering inferred |
| Construction-tagged highway ways | 0 in the pinned extract (not live status) |
| Heights | 791,596 default 9.6 m; 89 estimated from source levels at 3.2 m/level; 11 unverified source-height tags |
| Existing source details | 1,385 utility, 677 place (668 named), 10,335 vegetation polygons, 4,007 waterway, 557 water, 86 opening, 9,536 trees, 120 lamps, 2,832 boundaries |

Coverage is the **whole supplied Kakamega bounding-box extract, not a surveyed county administrative boundary**. Outlying source references (up to ~125.4 km from the frame origin) are retained. Camera presets (`[0.2827, 34.7519]` and `[0.2627, 34.7519]`) and the requested BBBike bbox (`[34.344, 0.095, 35.151, 0.899]`) are inspection anchors, not administrative boundaries. The snapshot date is unknown; neither repository timestamps nor OSM element times establish present conditions.

## Shared presentation and derived indexes

See [Source-city views, paths and furnishings](SOURCE_CITY_FURNISHING.md) for camera controls, path overlays and furniture/reference policies.

- **Explore**: source places/tiles (`668` named mapped places across `2,268` tiles), `355` named/height-tagged building focus entries, street-eye/elevated/plan/selected-building camera views.
- **Roads**: full-extract original-way search (`49,105` rendered highway ways including `7,566` path/footway/steps/cycleway/pedestrian ways), optional exact-source path tint, and optional bounded bend finish (off by default, visual estimate only).
- **Water/Sky**: mapped simple water plans (`557`) and waterway ribbons (`4,007`), procedural atmosphere controls, reversible tree/lamp/cover/forest layers and dusk study.
- **Landscape index**: 10,335 vegetation polygons (including 4,092 forest/wood polygons across Kakamega Forest and surrounding woodland), 9,536 tree nodes, 120 lamps, and 8 `traffic_calming` features (4 illustrative raised forms on eligible single flat roads, 4 reference-only anchors).
- **Furniture index**: 11 bus-stop reference symbols, 12 drinking-water reference symbols, and 73 crossing references (0 `bench` and 0 `waste_basket` nodes under the supported query, not evidence that physical benches or bins are absent). Boundary frames follow retained `barrier=wall/fence` segments at an illustrative 1.4 m height.

## Kakamega road-grade and construction-tag inspection

The whole pinned source view has been built and verified: **791,696 building models / 2,268 tiles**, conserving every whole eligible building footprint and every flat highway edge.

- `data/sources/kakamega_road_review.json` audits all **669 grade-deferred highway ways** from the checksum-verified Kakamega disk catalog, retaining original way IDs, node lists, tags/names and middle-node camera anchors (`grade-deferred-camera-only`, `geometryAdded: false`). None are substituted into flat road tiles.
- The pinned Kakamega extract contains **0 highway ways** matching `highway=construction` or non-empty/non-negated `construction=*`. The viewer reports `0` explicitly and disables the construction overlay without claiming that no real-world roadworks exist today.
- Nairobi road-authority document cards remain scoped to Nairobi and are disabled in Kakamega. Nakuru's compatibility validator (`validateNakuruRoadReview`) still refuses Kakamega; cross-city or stale receipts fail closed.

```sh
# After restoring/building the original source catalog:
PYTHONPATH=tools python3 tools/build_kakamega_road_review.py --check
PYTHONPATH=tools python3 tools/build_kakamega_source_view.py --check
node tests/kakamega_road_review_tests.mjs
python3 -m unittest discover -s tests -p 'test_kakamega_*.py'
# With the real source preview running and Playwright/Chromium available:
node tests/kakamega_road_review_browser_smoke.cjs
```

## Reproduce or verify

Optional raw source restoration from the pinned blob:

```sh
mkdir -p data/raw/kakamega
gh api repos/devTechs001/maps-data/git/blobs/8c6837eda6b008c5b96922f34380ca9c160bb099 \
  -H 'Accept: application/vnd.github.raw' > data/raw/kakamega/kakamega.osm.gz
sha256sum data/raw/kakamega/kakamega.osm.gz
# Requires Three.js 0.180.0 in the configured --three-dir:
PYTHONPATH=tools python3 tools/build_kakamega_source_view.py
```

Existing archive/catalog/model outputs are never silently replaced. To verify and restage derived indexes and presentation:

```sh
PYTHONPATH=tools python3 tools/build_kakamega_source_view.py --check
python3 tools/serve_city_models.py --directory data/generated/kakamega_source_models_v1 --port 8086
```

Raw archive: `data/raw/kakamega/kakamega.osm.gz`. Ignored catalog: `data/generated/kakamega_source.sqlite`. Ignored models: `data/generated/kakamega_source_models_v1/`. Compact committed receipts: `data/sources/kakamega_source_view.json` and `data/sources/kakamega_road_review.json`. The historical `data/sources/kakamega_bbbike.json` initial massing receipt remains intact and unmodified.

Native server source-view routes are `/kakamega-map/` and `/kakamega`; `AURA_KAKAMEGA_MAP_DIR` selects a different verified model directory, and `AURA_START_VIEW=kakamega` opens `/kakamega-map/` at `/`.

## Honest completion boundary

This completes the **whole-extract Kakamega source presentation, furnishing/landscape pass, and road-grade inspection**, not Kakamega's surveyed construction or a drivable world. The 536 multipolygon relations (including 4 incomplete relations), 162 relation-member detail polygons, 1 detail way exceeding the 30 km local cell radius, terrain/DEM, detailed roofs/interiors, bridge/river separation, collision, legal turn verification (29 preserved source restriction relations, including 3 with unresolved members, remain uncompiled) and routing remain unfinished (`navigationReady: false`, `constructionReady: false`).
