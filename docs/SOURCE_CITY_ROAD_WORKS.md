# Source-city bulk road works

The shared source-city viewer adds independent, reversible visual road layers at
`/nairobi-map/`, `/nakuru-map/`, `/eldoret-map/`, `/kisumu-map/`,
`/kakamega-map/` and `/mombasa-map/`. Open **Roads → Bulk road construction**
to toggle shared-node junction fills, shoulders/kerbs, source-tagged lane
markings and estimated elevated bridge decks. The bridge search selects and
frames a source way and displays its provenance and estimation method.

## Data and rendering boundaries

- `tools/build_source_road_works.py` reads a verified source catalog and existing
  model tiles. It writes `source_road_works.json`, bound to the city, source hash
  and manifest hash. It does not rewrite `index.json`, `verification.json`, model
  tiles or the pinned receipts in `data/sources/`.
- All six source-city builders stage this sidecar before `stage_viewer_assets()`.
  The viewer module, its dependencies and the sidecar use content-addressed URLs.
  `tools/run_preview.py` also prepares the sidecar for existing model packs.
- `tools/source_road_works.mjs` validates the sidecar before admitting its lane
  tags or elevated bridges. A missing/stale/mismatched index adds no substitute
  bridges. Tile-derived junction and edge estimates can still render.
- Junctions use shared source node IDs, not proximity-based invented connections.
  Kerbs/shoulders are trimmed at junctions. Lane counts come from source tags,
  not assumptions about an entire road class.
- Bridge-tagged ways receive estimated decks, approach profiles, parapets and
  obstacle-checked piers. Shared endpoints are joined; outer ramp endpoints meet
  the ground road surface at 0.03 m. Dimensions, heights and clearances are
  **visual estimates**, not surveyed engineering, proven clearance or collision
  geometry. Obstacle checks use known source features, not a complete survey.
- Construction-tagged bridges, tunnels and bare nonzero-layer ways without
  bridge tags remain deferred. In particular, Nairobi `way/881142923` is not
  admitted as a completed bridge.
- Existing grade and construction review datasets/panels remain separate and
  camera/evidence-only. Their geometry-free policy is unchanged; the new bridge
  layer is a separate opt-out estimate, not a change to review evidence.
- Road works use separate groups from the original road ribbons, share materials
  and dispose their geometry on rebuild/unload. Camera-local bridge loading is
  bounded by nearby grid cells, with an explicit selection retained for inspection.

These are source-snapshot visualizations, not current construction progress,
road closures, navigation or site-safety advice. Original source centerlines and
pinned receipts remain unchanged. Retired routes and `/mombasa` are not changed.

## Verified whole-extract totals

| City | Tiles | Lane-tagged ways | Elevated bridge ways |
| --- | ---: | ---: | ---: |
| Nairobi | 698 | 1,347 | 717 |
| Nakuru | 228 | 48 | 22 |
| Eldoret | 527 | 47 | 70 |
| Kisumu | 345 | 14 | 148 |
| Kakamega | 2,268 | 9 | 631 |
| Mombasa | 12 | 32 | 8 |
| **Total** | **4,078** | **1,497** | **1,596** |

These are index totals, not simultaneous rendered counts. Only nearby loaded
geometry is displayed. The debug interface exposes current counts and provenance
flags at `window.__sourceCity3d.environment.bulkRoadWorks`.

## Tests

Offline regression commands:

```sh
python3 -m unittest discover -s tests -p 'test_*.py'
for f in tests/*.js tests/*.mjs; do node "$f" || exit; done
ctest --test-dir build --output-on-failure
```

`tests/test_source_road_works.py` covers sidecar staging, receipt preservation,
bridge endpoint profiles and deferred cases. `tests/source_road_works_tests.mjs`
covers all four layers, cross-city/schema validation, pier guards and disposal;
it also runs in CI.

For the optional real-WebGL test, prepare the six pinned source packs and run the
preview server, then install Playwright/Chromium separately and run:

```sh
AURA_PREVIEW_URL=http://127.0.0.1:8080 \
AURA_PLAYWRIGHT_MODULE=/absolute/path/to/playwright-core \
AURA_CHROMIUM_EXECUTABLE=/absolute/path/to/chromium \
node tests/source_road_works_browser_smoke.cjs
```

That test visits all six routes and checks the Nairobi layer toggles, deferred
construction bridge exclusion, bridge selection/evidence, warmed geometry/shader
parity, mobile overflow and browser errors. Existing full-map, road-review,
cloud/roof, road-bend and landscape/furnishing browser suites are retained.
