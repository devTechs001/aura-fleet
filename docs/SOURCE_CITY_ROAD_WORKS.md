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

## Continuous 3D surface finishing

Bridge decks now use shared cross-sections instead of independent rectangular
segments. The deck, underside slab, parapets and approach skirts use the same
joint planes. This closes outside bend cracks and removes overlapping inside
bend surface pieces. Lane-paint dashes are split at profile stations so they
follow bends and ramp heights rather than shortcutting between their endpoints.
The 0.03 m outer ramp touchdown height is unchanged.

The viewer precomputes endpoint frames once from the validated whole-city bridge
index, independently of tile loading order. It joins only two-way, source-node-
connected, compatible bridge endpoints: equal widths, matching path/motor and
layer classifications, matching heights within 1 mm and horizontal endpoints
within 2 mm (sidecar coordinate rounding). Proximity alone never creates a join.
Forks, width changes, incompatible levels and short/steep-turn endpoints are left
unsnapped, not converted into invented junctions. Thus this is not a blanket
claim that every bridge-to-ground width transition has been reconstructed.

Miter extensions are bounded. Very short sharp corners locally narrow the
**estimated rendered cross-section**, never the source centerline or stored
width. Hairpins above 120 degrees retain independent source-edge ends rather
than twisted surfaces; the renderer reports these as `deferredSurfaceJoins`.
They require a separate reviewed solution, not an automatically filled crossing.

Ground-level junction fills have their own shared, depth-biased material family,
preventing coplanar boundary flicker without lifting the ground road or modifying
its original material. The model compiler already omits bridge-tagged flat road
fragments; this pass does not indiscriminately mask legitimate ground roads
beneath elevated decks. No pinned JSON, receipt, bridge profile, graph topology,
collision behavior, furniture or retired route is changed.

`window.__sourceCity3d.environment.bulkRoadWorks.surfaceModel` identifies the
shared-cross-section renderer. Its `deferredSurfaceJoins` counts unsupported
hairpin joins in currently loaded bridge groups. Disable **3D bridge decks** to
remove this visual geometry using the existing layer lifecycle.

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

### Surface-continuity regression

The existing `source_road_works_tests.mjs` also checks exact shared deck/slab/
parapet edges, upward winding, short-corner/reversal fallback, chain direction
reversal, incompatible/fork/proximity rejection, paint station subdivision and
nonmutation. These checks run in the existing CI entry.

`tests/source_road_surface_browser_smoke.cjs` is an additional **synthetic**
real-WebGL fixture, not a replacement for testing the actual source-city packs.
It checks rendered pixels in a former outside-bend gap, exactly one ray hit in a
former inside-bend overlap, and real Three.js geometry disposal. It starts and
closes its own local asset server. Run it with the Playwright/Chromium environment
variables above and `AURA_THREE_BUILD` pointing to the `build` directory of a
separately installed `three@0.180.0` package:

```sh
AURA_THREE_BUILD=/absolute/path/to/three/build \
AURA_PLAYWRIGHT_MODULE=/absolute/path/to/playwright-core \
AURA_CHROMIUM_EXECUTABLE=/absolute/path/to/chromium \
node tests/source_road_surface_browser_smoke.cjs
```

### Corner and roundabout continuation (2026-12-04)

- Kerb tops/risers/backs and shoulders now share bounded vertex cross-sections
  instead of ending each segment with an independent normal. This closes ordinary
  bend wedges without changing the imported centerline or stored road width.
  Obstacle checks use the new swept footprint. Junction-mouth cuts remain
  perpendicular and trimmed; hairpins remain split rather than twisted.
- Node references are counted once per road record. The repeated first/last node
  of a closed roundabout no longer creates a junction with itself, removes kerbs
  at the seam, or produces a spurious surface fill. Real source-node feeder roads
  still create trimmed mouths. No central-island fan or guessed island geometry
  is added.
- Closed ground and elevated loops share their first/last cross-section, including
  duplicated seam samples. Elevated endpoints at different heights remain open
  (for example a spiral ramp), even if their horizontal coordinates coincide.
- Native Godot uses `godot/scripts/road_surface_frames.gd` for ground ribbons,
  kerbs and within-way bridge/flyover deck and fascia joins. Native junction
  counting also ignores a road's repeated closing node; kerbs now trim at actual
  source-node mouths. Kerb top winding is upward on both sides. Added native
  bridge soffit faces between the shared rings. Six existing conditional button
  lambdas were expanded into multiline syntax after parser checks rejected them.

Checks run for this continuation:

```sh
node tests/road_continuity_tests.mjs
node tests/source_road_works_tests.mjs
node tests/source_road_bends_tests.mjs
node tests/source_road_furniture_tests.mjs
node tests/cbd_terminal_roles_menu_tests.cjs
node tests/cbd_terminal_camera_tests.cjs
node tests/current_fleet_tests.js
python3 -m unittest discover -s tests -p 'test_*.py'
```

All seven listed Node suites passed; Python ran **517 tests, OK (16 skipped)**
on this fresh checkout without the generated map/build artifacts. The new Node
continuity suite is included in CI. GDScript grammar checks passed with
`gdtoolkit` for the helper, native driver and standalone native regression script.

The standalone numerical Godot test is provided for a machine with Godot:

```sh
godot --headless --path . --script tests/road_surface_frames_test.gd
```

**Not verified here:** Godot runtime/type checking, native rendering and real-map
WebGL smoke. A runtime download was attempted, but GitHub's release-asset redirect
is outside this sandbox's accessible hosts. The native numerical test was parsed,
not executed. No new C++ behavior or physics changes are claimed in this pass.

**Still unfinished:** cross-way native bridge chain stitching, incompatible-width
bridge/ground transitions, ambiguous forks, pathological hairpins and very short
kerb runs, complete cross-tile junction context, surveyed grades/clearances, and
visual inspection of actual Nairobi corridors. Obstacle-suppressed finishes can
still leave intentional gaps rather than intruding into buildings or water.
This remains labelled estimated rendering, not engineering-ready road geometry.


### 360 camera floor protection (2026-12-04)

The source-city viewer now pans parallel to the flat display ground and applies
an eye/target floor guard **after** OrbitControls updates, including damping and
programmatic view changes. A polar-angle limit alone was insufficient: the
camera could remain above its target while panning that target below the city.
The guard translates eye and target together, preserving orbit direction and
distance, with an eye clearance of 1.5 m and a nonnegative target height.
Street-eye views at 1.7 m remain unchanged; horizontal 360 rotation is unrestricted.

The driving client's `free360`/right-button orbit now revolves around the coach's
centre instead of the tyre plane, and clamps pitch/distance when generating each
pose. Previously its lowest pitch at minimum zoom placed the eye only about
0.135 m above the road, allowing near-plane clipping to reveal the underside.
Elevated dispatch still raises the orbit with the coach. Cabin/mechanical views
are not changed by this exterior-camera fix.

`node tests/orbit_camera_safety_tests.mjs` executes the actual camera helpers and
update wrapper, covering below-ground pan recovery, repeated damping, street and
raised views, unrestricted azimuth, extreme zoom/pitch and raised Expressway
poses. It runs in CI. Five focused camera/view/input/graphics Node suites passed
locally. Real WebGL interaction is still not verified in this sandbox. These are
flat display-floor guards, **not** surveyed terrain or building collision checks.
