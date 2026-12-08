# Pre-Nairobi fictional-world removal audit

> **Subsequent policy change:** older guessed/partial scenes, including the
> former driving and Sameer/Thika presentations, are now retired from the active
> app. Keep labelled visual estimates on source geometry. See
> [current baseline policy](SOURCE_BASELINE_POLICY.md); route-preservation notes
> below describe the earlier milestone, not the current active navigation.

## Follow-up user-visible impact review

See [CLEANUP_IMPACT_REVIEW.md](CLEANUP_IMPACT_REVIEW.md) for the subsequent
Sameer/menu/Thika/flyover/vehicle/cloud runtime review, confirmed losses,
preview-route mismatch, and unresolved vehicle smoke-test limitation. Preserved
source files must not be equated with full integration or verified fleet behavior.

## Agreed scope

The user selected **old fictional worlds only**, not removal of the newer
source-map cities. This audit follows runtime entry points, generated-data
producers, client branches, duplicate demo assets, tests and launch documentation.
It is a code/dependency audit, not a geographic or real-world condition survey.

Nairobi, the approved Sameer model and the newer Mombasa, Nakuru, Kisumu, Eldoret
and Kakamega acquisition/model systems remain intact. In particular, keep the
full Nakuru extract/coverage and the newer bounded import pipeline. Names such
as `mombasa_links.js` are not enough to identify obsolete code: Nairobi imports
geometry and clearance helpers from them. They must not be deleted wholesale.

## Findings and action

| Finding | Action |
| --- | --- |
| `data/worlds/kenya_cities.json`: compressed 1:10 map with approximate city anchors, oval streets and interpolated intercity corridors | **Deleted**, not relabelled or replaced with invented source geometry. |
| `tools/gen_kenya_cities.py`: regenerated that obsolete map | **Deleted** so the old product is not silently recreated. |
| Five native `kenya_cities_tests.cpp` tests tested the obsolete product rather than shared physics | **Deleted** and removed from the CMake target. |
| `four_biome_loop.json` and `kenya_training_loop.json` were still in the runtime data tree | Removed from `data/worlds/`. Their small synthetic geometries survive **only** as explicitly named test fixtures; see below. |
| `demo/`: old top-down Godot game with its own loop copy, old fleet selector, 24 duplicated vehicle JSONs and project assets | **Deleted**, including its extension descriptor and obsolete `scripts/build_demo.sh` staging launcher. Current canonical vehicle definitions remain in `data/vehicles/`. |
| Optional Godot adapter defaulted to a fictional loop, truck and four AI agents | Retained the adapter but removed the default world, set its vehicle default to the current Tourismo and disabled legacy agents. A host must explicitly set a world path before loading; an unset path fails visibly. |
| CLI `traffic` command hard-coded the old 5.1 km loop, vehicle spawns and lap assumptions | **Deleted** the command, function and help entry. Unknown/retired scenarios now fail with exit 2 rather than looking successful. Shared `traffic_idm`/cruise/rain benchmarks remain. |
| CLI `tyres` and `boarding` loaded the old loop even though they are current service/flow diagnostics | `tyres` now requires the current compiled Nairobi world and fails with acquisition guidance if missing. `boarding` is now map-independent; it only needs passenger-flow math. |
| Exercising rejected CLI commands exposed an old unescaped `6% climb` printf format | Escaped the literal percent; rejection/help output is now deterministic valid text. |
| Live game menu still exposed Highway Flyover, Forest Road, River Bridge and Village Speed Hump at fictional coordinates | **Deleted** the four controls, handlers and hard-coded views. Scenic views are populated from current landmarks/studies only. Showcase orbit uses the current free-orbit camera; absent scenic views have a safe camera fallback. |
| `buildWorld` already rejected non-source worlds, but still shipped unreachable procedural forest-floor, grass, curb, crack, sign-gantry, inferred-pier and terrain-grading branches | **Deleted** those legacy branches and their unused state/materials. Retained source-road meshes, authoritative elevations, source detail, shader/material work, weather/sky, libraries and isolated studios. No replacement DEM/foliage/topology is inferred. |
| Optional grounded-world/environment GPU demos assumed fictional rivers, forests, damage and piers existed in the playable map | **Deleted** those product-specific browser tests. Shared mechanics retain native test coverage; current GPU coverage uses Nairobi. Updated the terrain-studio and Nairobi browser checks to assert that old runtime terrain/viewpoint paths are absent. |
| README/pipeline/tooling docs still advertised removed launch commands and the old Godot game | Corrected current instructions; marked old research/phase records as historical and linked this audit. |

## Test-only synthetic maps

- `tests/fixtures/worlds/physics_loop.json`: synthetic contact, surface,
  suspension, traffic, environment, jobs, camera/audio and bridge regression.
- `tests/fixtures/worlds/alignment_loop.json`: synthetic left-traffic,
  road-height/alignment, climate and environment regression.

Only the fixture name/description and location changed; their geometry and
physical test settings were not rebuilt into a different map. These are not
cities, downloadable source inputs or selectable runtime worlds.

Native tests use `tests/world_fixture.hpp` and a **test-target-only** CMake
`AURA_TEST_WORLD_FIXTURES` path. Runtime code does not resolve these files through
its normal data tree. This preserves independent deterministic physics tests
without requiring a large Nairobi download for unit tests or removing shared
simulation features. The explicitly labelled synthetic OSM importer example in
`/survey` remains: it is a tiny format/inspection fixture, not an old city game.
The separate road/terrain/material studios are also retained as non-geographic
asset tools, not fictional city routes.

## Preserved and deliberately not renamed

- All current source manifests, immutable raw-source pins and current source
  city/corridor/model compilers; no source geometry or coverage was trimmed.
- Nairobi's source footprints, road nodes, accepted road/path surfaces, public
  realm, barrier/gate guards, researched illustrative asphalt wear and Sameer.
- Shared C++ physics/contact, jobs, traffic algorithms, weather, terrain and
  environment libraries; shared JS geometry, materials, vegetation and studios.
- Current manufacturing, garage/coach systems and canonical vehicle definitions.
- Mombasa-named shared helpers used by Nairobi and the current Mombasa viewer.
- Historical planning/research records where useful, clearly distinguished from
  supported runtime commands. The current `kenya_city_network.json` catalog is
  source-city metadata, **not** the deleted `kenya_cities.json` blockout.

## Verification

- CMake builds of `aura_tests`, `aura_sim_cli` and `aura_web_preview` succeed.
- **310 native tests pass, zero failures** after removing the five obsolete
  city-product tests; shared physics tests run against isolated fixtures.
- **426 Python tests pass**, including seven new removal/isolation guards,
  CLI executable checks, source/pipeline validation and inline-script syntax.
- All `tests/*_tests.js` suites pass, including current coach/fleet, source city,
  road geometry/materials, public realm, wear, source-building and UI checks.
- Actual Chromium/WebGL Nairobi driving check passes: **1,403 distinct road
  meshes / 1,400 textured**, exact exported road heights, zero invalid vertices,
  preserved source corners, current start marker/route studies, zero AI traffic
  or enabled autopilot. Old scenic controls are absent. Zero console/page errors
  and external requests. Reviewed screenshot:
  `data/generated/nairobi_game_review/kenyatta-start.png` (ignored).
- Actual Chromium/WebGL public-realm check passes street/aerial/mobile, mapped
  boundary focus, wear/wetness controls, city switching to Mombasa and back,
  fallback/reload/disposal and unchanged `/world` and city payloads.
- Updated Chromium/WebGL terrain-studio smoke passes all four grass profiles,
  three terrains, six sky types, day/night/pause, desktop/mobile and source-city
  integration with no legacy terrain/viewpoints, console errors or remote assets.
- The optional Godot binary/SDK is not installed here, so its thin adapter edit
  is statically checked, not presented as a newly built or visually tested Godot
  client. The engine-independent bridge is built and exercised by native tests.

Reproduce the main gates from the repository root:

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --target aura_tests aura_sim_cli aura_web_preview -j 2
./build/aura_tests
python3 -m unittest discover -s tests -p 'test_*.py'
for f in tests/*_tests.js; do node "$f" || exit; done
./build/aura_sim_cli boarding --quiet
# After compiling the pinned Nairobi source world:
./build/aura_sim_cli tyres --quiet
# With a running preview and locally installed Playwright/Chromium:
node tests/nairobi_game_browser_smoke.cjs
node tests/nairobi_public_realm_browser_smoke.cjs
```
