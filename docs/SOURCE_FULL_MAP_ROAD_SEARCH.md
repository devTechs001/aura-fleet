# Full-map road search and menu dropdowns

## Viewer controls

- **Menu section** switches Explore, Roads, Rivers, Sky and Evidence. The dropdown and existing tabs stay synchronized, including keyboard tab navigation.
- **Roads → Search roads across the full map** searches original road names, highway types and `way/…` IDs. The dropdown browses the first 80 results immediately; filtering reveals others. Counts distinguish total matches from displayed results.
- Selecting a whole-map result moves the camera to a retained node, loads that area, then highlights and inspects an original rendered fragment with its original OSM link, width provenance, surface and node interval.
- **Nearby road fragments** remains available independently. It now browses without typing, sorts named roads first, and caps displayed fragments at 60. Filtering is optional, including single-character queries. No-match selection is disabled.

The canonical Nairobi sidecar contains **76,412 distinct original way IDs**, representing **83,279 rendered fragments**. Distinct ways with the same name remain separate. A long way is represented by a source-node anchor in its first fragment in sorted tile order, not a guessed geographic midpoint or merged route.

## Scope and provenance

The search covers the rendered source roads throughout the uploaded map, not every highway-tagged OSM way. Bridges/tunnels/unresolved-grade ways already deferred by the model compiler are excluded. This does not reconstruct missing links, bridge decks, junctions, terrain, routing or live construction status. All readiness flags remain false.

`tools/build_source_road_index.py` reads the existing manifest and verifies every tile's byte count and SHA-256 before extracting road metadata. Anchors are inverse-projected from a retained source-node position in an existing fragment; the original node ID, tile and start-node index are retained. No geometry files or source manifests are changed. The generated index stays ignored beside the generated map pack, rather than adding a large dataset to Git.

Viewer staging automatically rebuilds the sidecar, fingerprints its bytes, and embeds that versioned URL into the content-addressed viewer script. The sidecar records the exact source manifest SHA-256 and source receipt identity. At runtime both are checked, along with unique way IDs, valid coordinates, fragment anchors and known tile IDs. Once the target tile loads, its actual source way/node interval and anchor ID are checked before inspection. Mismatched/unavailable indices fail visibly while nearby-road selection remains usable.

The canonical JSON is approximately 13.5 MB, fetched once per page load. It contains metadata only; the existing bounded tile loader still controls geometry loading and disposal. Preserving historical source names does not verify them against present-day conditions.

## Reproduce

The standard source viewer staging path generates the index automatically:

```sh
PYTHONPATH=tools python3 -c 'import run_preview; run_preview.prepare_source_baseline()'
```

Or generate only the sidecar for an existing pack:

```sh
python3 tools/build_source_road_index.py --directory data/generated/nairobi_upload_models_v1
```

Checks:

```sh
node tests/source_menu_dropdown_tests.mjs
node tests/source_full_road_search_tests.mjs
node tests/source_cloud_roads_tests.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
# With the canonical preview and locally installed Playwright/Chromium:
AURA_NAIROBI_MAP_URL=http://127.0.0.1:8080 node tests/source_full_road_search_browser_smoke.cjs
```

Validation: 447 Python tests passed (13 skipped); pure menu/full-road/cloud-road/river-sky checks passed. The actual pinned-map browser smoke passed distant-area loading, original evidence, filter/no-result/cap behavior, nearby browsing, dropdown/tab synchronization, mobile bounds and stale-index rejection. Screenshots and audit JSON stay ignored under `data/generated/source-full-road-search/`.
