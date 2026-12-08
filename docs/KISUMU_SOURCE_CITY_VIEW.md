# Kisumu · whole pinned source-city view

Kisumu follows the Nakuru and Eldoret whole-extract source-city views. It replaces no source archive, clips no outlying references, and invents no Winam Gulf / Lake Victoria shoreline or intercity corridor. The disk-catalog view uses the shared natural-city presentation and sidecar evidence reviewers rather than reviving a synthetic or clipped city scene.

## Verified baseline

| Item | Retained / verified |
| --- | --- |
| Source archive | `devTechs001/maps-data`, commit `444e68aa8627565690007692e74b0a88c2c2ef29`, `kisumu.osm.gz` |
| Git blob | `f004f139f554317a0aa0aaeb0831a21fc49027fc` |
| gzip | 16,239,704 bytes, SHA-256 `de9a3cd87d80f446c9cf065842cf0a2f9b01728a7ff76da1fab63ea1738e308a` |
| XML | 216,699,818 bytes, SHA-256 `afc9b71240d9488d5286168fa5558a047b7e73d22deb6d6d436a1f0d9b45de10` |
| Source records | 943,271 nodes, 174,483 ways, 253 relations |
| Disk catalog | 74,461,184 bytes, SHA-256 `bcb625108e62d219a561bc1fc3964e74a6c69749cce0973773fb6db0108384a8` |
| Source frame | `[-0.0917, 34.768]`; metric tiled local projections (`2000 m` cells) |
| Building models | 160,128 (40 relation-member deferrals, 1 invalid/open/elevated ring deferred) |
| Whole-extract model tiles | 345 |
| Rendered road fragments / edges | 10,756 / 153,817 |
| Searchable rendered highway ways | 8,812; includes 573 path-class ways |
| Grade-deferred highway ways | 150; no deck/ramp/bridge engineering inferred |
| Construction-tagged highway ways | 5 (4 flat review candidates, 1 grade-deferred camera-only way) |
| Heights | 159,963 default 9.6 m; 135 estimated from source levels at 3.2 m/level; 30 unverified source-height tags |
| Existing source details | 1,759 utility, 226 place (225 named), 1,421 vegetation polygons, 354 waterway, 140 water, 299 opening, 311 trees, 14 lamps, 823 boundaries |

Coverage is the **whole supplied Kisumu city-area extract, not all Kisumu County**. Outlying source references (up to ~68.2 km from the frame origin) are retained. Camera presets (`[-0.1022, 34.7617]` and `[-0.0917, 34.768]`) and the requested BBBike bbox are inspection anchors, not administrative boundaries. The snapshot date is unknown; neither repository timestamps nor OSM element times establish present conditions.

## Shared presentation and derived indexes

See [Source-city views, paths and furnishings](SOURCE_CITY_FURNISHING.md) for camera controls, path overlays and furniture/reference policies.

- **Explore**: source places/tiles, 283 named/height-tagged building focus entries, street-eye/elevated/plan/selected-building camera views.
- **Roads**: full-extract original-way search (`8,812` rendered highway ways including `573` path/footway/steps/cycleway/pedestrian ways), optional exact-source path tint, and optional bounded bend finish (off by default, visual estimate only).
- **Water/Sky**: mapped simple water plans and waterway ribbons, procedural atmosphere controls, reversible tree/lamp/cover/forest layers and dusk study. The flat support plane is **not a Winam Gulf / Lake Victoria shoreline, lakebed or dry-land mask**; all 115 multipolygon relations (including 5 with unresolved members) remain explicitly deferred pending relation-ring assembly and shoreline verification.
- **Landscape index**: 1,421 vegetation polygons (including 809 forest/wood polygons), 311 tree nodes, 14 lamps, and 0 `traffic_calming` nodes under the supported query (not evidence that speed bumps or tables are absent on the ground).
- **Furniture index**: 13 mapped bench forms, 6 bus-stop reference symbols, 5 drinking-water reference symbols, and 117 crossing references (0 `waste_basket` nodes under the supported query). Boundary frames follow retained `barrier=wall/fence` segments at an illustrative 1.4 m height.

## Kisumu road-grade and construction-tag inspection

The whole pinned source view has been built and verified: **160,128 building models / 345 tiles**, conserving every whole eligible building footprint and every flat highway edge.

- `data/sources/kisumu_road_review.json` audits all **150 grade-deferred highway ways** from the checksum-verified Kisumu disk catalog, retaining original way IDs, node lists, tags/names and middle-node camera anchors (`grade-deferred-camera-only`, `geometryAdded: false`). None are substituted into flat road tiles.
- `data/sources/kisumu_road_construction_index.json` audits all **5 construction-tagged highway ways** in the pinned extract: 4 flat review candidates (`way/698714115`, `way/698714116`, `way/995758185` on `Kisumu-Busia Road` B1, plus `way/1551032153`) and 1 grade-deferred bridge-tagged way (`way/698714114`, `Kisumu-Busia Road` B1 `bridge=yes, layer=1`). Flat candidates may show a dashed review line over already-rendered source fragments; the bridge-tagged way remains camera-only. Map construction tags are historical/unverified and do not claim live roadworks, closures or site safety.
- Nairobi road-authority document cards remain scoped to Nairobi and are disabled in Kisumu. Nakuru's compatibility validator (`validateNakuruRoadReview`) still refuses Kisumu; cross-city or stale receipts fail closed.

```sh
# After restoring/building the original source catalog:
PYTHONPATH=tools python3 tools/build_kisumu_road_review.py --check
PYTHONPATH=tools python3 tools/build_source_road_construction.py \
  --catalog data/generated/kisumu_source.sqlite \
  --source-manifest data/sources/kisumu_source_view.json \
  --output data/sources/kisumu_road_construction_index.json \
  --city kisumu --check
PYTHONPATH=tools python3 tools/build_kisumu_source_view.py --check
node tests/kisumu_road_review_tests.mjs
python3 -m unittest discover -s tests -p 'test_kisumu_*.py'
# With the real source preview running and Playwright/Chromium available:
node tests/kisumu_road_review_browser_smoke.cjs
```

## Reproduce or verify

Optional raw source restoration from the pinned blob:

```sh
mkdir -p data/raw/kisumu
gh api repos/devTechs001/maps-data/git/blobs/f004f139f554317a0aa0aaeb0831a21fc49027fc \
  -H 'Accept: application/vnd.github.raw+json' > data/raw/kisumu/kisumu.osm.gz
sha256sum data/raw/kisumu/kisumu.osm.gz
# Requires Three.js 0.180.0 in the configured --three-dir:
PYTHONPATH=tools python3 tools/build_kisumu_source_view.py
```

Existing archive/catalog/model outputs are never silently replaced. To verify and restage derived indexes and presentation:

```sh
PYTHONPATH=tools python3 tools/build_kisumu_source_view.py --check
python3 tools/serve_city_models.py --directory data/generated/kisumu_source_models_v1 --port 8085
```

Raw archive: `data/raw/kisumu/kisumu.osm.gz`. Ignored catalog: `data/generated/kisumu_source.sqlite`. Ignored models: `data/generated/kisumu_source_models_v1/`. Compact committed receipts: `data/sources/kisumu_source_view.json`, `data/sources/kisumu_road_review.json`, and `data/sources/kisumu_road_construction_index.json`. The historical `data/sources/kisumu_bbbike.json` 1,297-cell receipt remains intact and unmodified.

Native server source-view routes are `/kisumu-map/` and `/kisumu`; `AURA_KISUMU_MAP_DIR` selects a different verified model directory, and `AURA_START_VIEW=kisumu` opens `/kisumu-map/` at `/`.

## Honest completion boundary

This completes the **whole-extract Kisumu source presentation, furnishing/landscape pass, and road-grade + construction-tag inspection**, not Kisumu's surveyed construction or a drivable world. Winam Gulf / Lake Victoria shoreline assembly, the 115 multipolygon relations (including 5 incomplete relations), terrain/DEM, detailed roofs/interiors, bridge/rail separation, collision, legal turn verification (0 OSM restriction relations does not prove unrestricted turns) and routing remain unfinished (`navigationReady: false`, `constructionReady: false`).
