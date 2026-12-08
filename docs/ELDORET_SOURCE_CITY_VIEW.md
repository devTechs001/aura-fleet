# Eldoret · whole pinned source-city view

Eldoret is the next city after the Nakuru source-based furnishing pass. This replaces no source archive and invents no geographic connections. The new whole-extract disk-catalog view uses the shared natural-city presentation, rather than reviving a guessed or clipped city scene.

## Verified baseline

| Item | Retained / verified |
| --- | --- |
| Source archive | `devTechs001/maps-data`, commit `444e68aa8627565690007692e74b0a88c2c2ef29`, `eldoret.osm.gz` |
| Git blob | `b92313057ce8869b30c75d2f35e4633973a3eb4c` |
| gzip | 3,657,906 bytes, SHA-256 `8f53873a9651cdcfec8764244f95f5fbcddd37be1362dcae331d458c5ee1d8d2` |
| XML | 42,883,209 bytes, SHA-256 `3e88db6ce62a8a31347850eb6e5c539ccf5ec98ba96b54d6e06042bc650de5b2` |
| Source records | 196,704 nodes, 30,887 ways, 153 relations |
| Source frame | `[0.5143, 35.2698]`; metric tiled local projections |
| Building models | 21,335 |
| Whole-extract model tiles | 527 |
| Rendered road fragments / edges | 10,569 / 69,428 |
| Searchable rendered highway ways | 8,412; includes 265 path-class ways |
| Grade-deferred highway ways | 73; no deck/ramp/bridge engineering inferred |
| Heights | 21,328 default 9.6 m; 3 estimated from source levels at 3.2 m/level; 4 unverified source-height tags |
| Existing source details | 853 utility, 69 place, 178 waterway, 56 opening, 42 water, 53 vegetation polygons, 9 trees, 80 lamps, 24 boundaries |

Coverage is the **whole supplied Eldoret city-area extract, not all Uasin Gishu County**. Outlying source references, including nodes far beyond the requested core, are retained. Camera presets and a requested bbox are not administrative boundaries. The snapshot date is unknown; neither repository timestamps nor OSM element times establish present conditions.

## Shared presentation and new derived indexes

See [Source-city views, paths and furnishings](SOURCE_CITY_FURNISHING.md) for camera controls, path overlays and furniture/reference policies.

- Explore: source places/tiles, source-name building inspection, street-eye/elevated/plan/selected-building camera views.
- Roads: full-extract original-way search, dedicated paths/footways/steps/cycleways group, optional exact-source path tint, and the shared optional bounded bend finish. The bend finish remains off by default for Eldoret and is a visual estimate, not a joined or engineered road network.
- Water/Sky: mapped water/detail presentation, atmosphere controls, reversible tree/lamp/cover/forest layers and dusk emission study. No operational street-lighting claim or point-light network.
- Landscape index: 53 vegetation polygons, including 14 forest/wood polygons; 9 tree nodes, 80 lamps; 27 traffic-calming features, with 23 eligible source-aligned illustrative forms and 4 reference-only. Source catalog and manifest binding are checked; missing parents/unsupported types/grades do not produce guessed bumps.
- Furniture index: 1 mapped bench form, 6 bus-stop reference symbols and 98 crossing references. No source waste-bin or drinking-water nodes in the supported query; this is **not** evidence they do not exist on the ground.
- Large cover polygons retain whole original owner tiles near the camera using conservative bounds, with at most eight extra cover-owner tiles. There is no guessed forest tree scattering or polygon reconstruction.

## Continuation: Eldoret-specific road-grade inspection

The whole pinned source view has been reproduced and verified: **21,335 building models / 527 tiles**, with the original index and verification digests unchanged. This follow-up adds an **Eldoret-specific camera/evidence review for all 73 grade-deferred highway ways**, not a relabelled copy of Nakuru's 24 records.

`data/sources/eldoret_road_review.json` is generated from the checksum-verified Eldoret disk catalog. It retains original way IDs, full node references, tags/name, the actual middle-node camera anchor and pinned receipt identity. The Roads menu shows names/IDs and exact-source links; all ways remain withheld from flat rendering. The extract has **zero construction-tagged highway ways** under the supported query. That is not evidence of no present-day construction.

No source building, road edge, bridge deck, ramp, support, closure, terrain, new connection or physical geometry was added by this review pass. Existing source building forms/furnishings remain available. Nairobi authority proposal references do not establish Eldoret as-built works.

Both cities now use the same validator mechanics, but city/receipt/kind/count binding remains strict. Nakuru's compatibility validator still refuses Eldoret. Missing, stale or cross-city evidence disables review destinations rather than supplying substitute geometry. The source-view builder now requires the Eldoret review ledger to agree with the original catalog before staging the viewer.

```sh
# After restoring/building the original source catalog:
python tools/build_eldoret_road_review.py --check
python tools/build_eldoret_source_view.py --check
node tests/eldoret_road_review_tests.mjs
python -m unittest discover -s tests -p 'test_*road_review.py'
# With the real source preview running and Playwright/Chromium available:
node tests/eldoret_road_review_browser_smoke.cjs
```

The real-data builder check and browser smoke passed locally: 73 selectable source-grade reviews, retained-node evidence, original manifest counts, no deferred ways substituted into loaded flat roads, mobile layout and stale-receipt failure. Zero page/console/shader errors. Screenshots under ignored `.cache/eldoret-road-review/` were visually reviewed. The city is still a source-based visual construction study, **not a drivable or finished city**.


## Reproduce or verify

Optional raw source restoration from the pinned blob:

```sh
mkdir -p data/raw/eldoret
gh api repos/devTechs001/maps-data/git/blobs/b92313057ce8869b30c75d2f35e4633973a3eb4c \
  -H 'Accept: application/vnd.github.raw+json' > data/raw/eldoret/eldoret.osm.gz
sha256sum data/raw/eldoret/eldoret.osm.gz
# Requires Three.js 0.180.0 in the configured --three-dir:
python tools/build_eldoret_source_view.py
```

Existing archive/catalog/model outputs are never silently replaced. To verify and restage derived indexes and presentation:

```sh
python tools/build_eldoret_source_view.py --check
python tools/serve_city_models.py --directory data/generated/eldoret_source_models_v1 --port 8084
```

Raw archive: `data/raw/eldoret/eldoret.osm.gz`. Ignored catalog: `data/generated/eldoret_source.sqlite`. Ignored models: `data/generated/eldoret_source_models_v1/`. Compact committed receipt: `data/sources/eldoret_source_view.json`. This is a new whole-extract view, not a rewrite of the historical `eldoret_bbbike.json` 1,291-cell/initial-model receipt.

The receipt pins catalog bytes and manifest/verification digests. Every serialized building, road fragment and source detail is rechecked against source IDs/coordinates/tags. The generator also verifies source archive bytes and rejects city relabeling. Content-addressed application/sidecar staging changes no pinned geometry.

Native server source-view routes are `/eldoret-map/` and `/eldoret`; `AURA_ELDORET_MAP_DIR` selects a different verified model directory. Native startup retains its existing source-world dependency. The standalone preview above has been tested without that dependency; no partial/guessed driving environment is generated to bypass it.

## Honest completion boundary

This completes the **initial whole-extract source presentation and shared furnishing/control pass**, not Eldoret's final surveyed construction. Relation polygon assembly, terrain, detailed roofs/interiors, bridge/tunnel engineering, the 66 restriction relations' traffic semantics, collision, legal access and navigation still need independent work. Flat ground is not a terrain/shoreline model; source-width/default-height values are not surveyed measurements. Geometry overlaps in the supplied source and unresolved junctions are not silently repaired.

Actual browser checks passed for both Eldoret and Nakuru cameras, source paths, buildings, furniture layers, vegetation/lamps, mobile layout, resource stability and unchanged source manifests. Full source verification passes and the native targets compile; native HTTP route serving still depends on the pre-existing runtime source-world setup described above.
