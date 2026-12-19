# Mombasa · whole pinned source-city view

Mombasa extends the unified disk-catalog 3D source-city series (`/mombasa-map/`) alongside Nairobi, Nakuru, Eldoret, Kisumu and Kakamega while keeping the existing `/mombasa` and `/cities?city=mombasa` multi-city baseline intact. It deterministically converts the pinned Mombasa OSM JSON mirror into a checksum-verified XML/gzip archive, clips no outlying references, and invents no Indian Ocean, Tudor Creek or Kilindini Harbour coastline, ferry link or county administrative boundary.

## Verified baseline

| Item | Retained / verified |
| --- | --- |
| Upstream mirror | `Verdshy12/HOOD`, commit `f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557`, `data/routes/mombasa.json` |
| Mirror JSON | 11,743,482 bytes, SHA-256 `249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158` |
| Deterministic gzip | 3,402,977 bytes, SHA-256 `8014bb3e9522d7e0c1c36f3b11c954160973df64cb793f7bede363d940e57b89` |
| XML | 3,402,699 bytes, SHA-256 `4be5acd15e39d013b3c59c396a2a580d33b7d4d01ab19b1fc69605eff8c87dbb` |
| Source records | 33,124 nodes, 5,034 ways, 68 relations |
| Source frame | `[-4.055, 39.668]`; metric tiled local projections (`2000 m` cells) |
| Observed node bounds | `[39.6196416, -4.0857162, 39.6859076, -3.9930474]` |
| Building models | 3,498 across 12 tiles |
| Rendered road fragments / edges | 1,260 / 7,678 |
| Searchable rendered highway ways | 1,160; includes 33 path-class ways |
| Grade-deferred highway ways | 11; no deck/ramp/bridge engineering inferred |
| Construction-tagged highway ways | 0 in the pinned extract (not live status) |
| Heights | 3,437 default 9.6 m; 61 estimated from source levels at 3.2 m/level |
| Existing source details | 15 opening, 20 place, 33 vegetation polygons, 2 water, 25 boundaries, 6 trees, 2 utility |

Coverage is the **whole supplied Mombasa Island / Makupa / mainland-approach OSM mirror extract, not all Mombasa County**. Camera presets (`[-4.0608, 39.6682]` Mombasa Island and `[-4.055, 39.668]` Makupa frame origin) are inspection anchors, not administrative boundaries. The snapshot date is unknown; neither repository timestamps nor OSM element edit times establish present conditions.

## Shared presentation, coastal facades and derived indexes

See [Source-city views, paths and furnishings](SOURCE_CITY_FURNISHING.md) for camera controls, path overlays and furniture/reference policies.

- **Explore**: 12 source tiles, `79` named building focus entries (including `MacKinnon Market`, `Kenya Ports Authority`, `Kenya Maritime Authority`, `Cotts House`, `Inchcape House`, `IMAARA Plaza`, `Majengo Sokoni (Farmers Market)` and `Tss Bus Station`), and street-eye/elevated/plan/selected-building camera views.
- **Coastal architecture**: `city_appearance.js` (`city: 'mombasa'`) applies illustrative coastal limestone/coral/shutter facade families (`family 1..5`) while reporting untagged heights, roof shapes and facade materials honestly as visual estimates.
- **Roads**: full-extract original-way search (`1,160` rendered highway ways including `33` path/footway/steps/cycleway/pedestrian ways), optional exact-source path tint, and optional bounded bend finish (off by default, visual estimate only).
- **Landscape & furniture indexes**: 33 vegetation polygons (`12` forest/wood), 6 tree nodes, 5 crossing references, 2 bus-stop reference symbols, and 25 retained `barrier=wall/fence` boundary segments.

## Mombasa road-grade and construction-tag inspection

- `data/sources/mombasa_road_review.json` audits all **11 grade-deferred highway ways** from the checksum-verified Mombasa disk catalog, retaining original way IDs, node lists, tags/names and middle-node camera anchors (`grade-deferred-camera-only`, `geometryAdded: false`). None are substituted into flat road tiles.
- The pinned Mombasa extract contains **0 highway ways** matching `highway=construction` or non-empty/non-negated `construction=*`. The viewer reports `0` explicitly and disables the construction overlay without claiming that no real-world roadworks exist today.

```sh
PYTHONPATH=tools python3 tools/acquire_mombasa_source.py --fetch
PYTHONPATH=tools python3 tools/build_mombasa_road_review.py --check
PYTHONPATH=tools python3 tools/build_mombasa_source_view.py --check
node tests/mombasa_road_review_tests.mjs
python3 -m unittest discover -s tests -p 'test_mombasa_*.py'
# With the real source preview running and Playwright/Chromium available:
node tests/mombasa_road_review_browser_smoke.cjs
```

## Native preview routes

Native server source-view route is `/mombasa-map/`; `AURA_MOMBASA_MAP_DIR` selects a different verified model directory, and `AURA_START_VIEW=mombasa-map` opens `/mombasa-map/` at `/`. Existing `/mombasa` and `AURA_START_VIEW=mombasa` remain active and unchanged for the shared multi-city viewer.

## Honest completion boundary

This completes the **whole-extract Mombasa `/mombasa-map/` source presentation, coastal facade styling, furnishing/landscape pass, and road-grade inspection**, not Mombasa's surveyed construction or a drivable world. Incomplete relation polygons, shoreline/bathymetry, Makupa/Nyali/Likoni crossing engineering, terrain/DEM, detailed roofs/interiors, collision, legal turn verification and routing remain unfinished (`navigationReady: false`, `constructionReady: false`).
