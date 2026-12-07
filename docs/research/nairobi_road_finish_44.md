# Nairobi road finish — batch44

## Request and diagnosis

The user reports that the current tarmac looks like a fictional carpet. Priorities
also include junctions, corners, roundabouts, edges, construction/unfinished roads,
planting, grilles, lights, low walls and bumps. This pass starts with the shared
road material in the actual driving renderer, not another inventory panel.

Inspection: the existing CC0 road photograph contains strong directional mottling.
Every ribbon restarts its longitudinal UVs, while junction discs use world UVs.
The normal map is also fairly strong. Together these can produce repeating woven
bands, discontinuous joins and raised/fabric-like aggregate. No measured Nairobi
pavement survey is available; material changes are artistic, not condition data.

## Planned bounded changes

- Use common metric world projection for asphalt and unknown-asphalt fallback,
  including junction caps, corners and existing bump overlays. Offset-blend two
  samples to suppress the recurring photographic motif. Keep normal derivatives
  aligned with the same coordinates; preserve other surface mappings.
- Reduce asphalt normal relief and photographic contrast. Retain fine filtered
  aggregate, broad restrained tone variation and reversible broken wet sheen.
- Keep road edges continuous: soften the overly straight uniform dust band with
  world-space variation, without changing silhouette, width, topology or collision.
- Retain source classification and unknown labels; no randomly invented potholes,
  closures, patches represented as surveyed repairs, roundabouts, bumps or utilities.
  Existing source-context vegetation/structures and approved Sameer remain intact.

## Reference basis

Existing research and its limitations remain in `road_materials_and_access.md`:
FHWA pavement texture advisory https://www.fhwa.dot.gov/pavement/t504036.cfm
(distinguishes micro/macrotexture, not evidence for individual Nairobi roads).
Existing CC0 photographic map credits: `assets/environment/README.md`.
No new reference imagery is imported or claimed as a contemporary road survey.

## Validation plan

Deterministic CPU tests for profile dispatch, shader projection/normal consistency,
unchanged geometry and UVs, resource ownership, wet/dry reset and isolated caches.
Browser checks of dry/wet driver/detail views, curved/junction test geometry and
actual driving compile, plus source-world immutability. Screenshots are ignored
build artifacts. Performance/FPS, surveyed defects and roof rain sheltering are
not claimed. Record actual results below after checks complete.

## Implementation and observed validation

- Implemented in `tools/road_surface.js`, shared by `/drive` and `/road-lab`.
  Asphalt/fresh/unknown share projected, offset-blended colour and normal samples;
  normal-map tangent derivatives and fine roughness use that same projection.
  Photographic colour modulation is limited to32%; base swatches were rebalanced
  alongside reduced normal scales (.14/.10/.12). These are artistic reflectance
  controls, not measured pavement colours or aggregate heights.
- No new textures, materials per road, external runtime requests, geometry,
  collisions, source classifications, marking changes or infrastructure added.
  Two colour samples and (when present) two normal samples replace one each on
  asphalt-like materials. This has a shader sampling cost; no FPS gain is claimed.
- Full local regression **PASS**:370 Python tests;108 JavaScript test files;
  UI typecheck/build; full native build and CTest2/2 (97.19seconds). New CPU suite
  is explicitly wired into CI. Existing road/environment suites rerun after the
  final shader edit, including wet/dry reset and unchanged geometry bytes.
- Actual Chromium checks **PASS**: same-camera baseline/after dry driver/detail
  views, visible dry/wet change, all tested material shaders, mobile layout,
  actual Nairobi source-scene road/junction/roundabout inspection cameras,
  repeated moisture reset, no browser/console/WebGL errors or external requests.
  These are staged inspection cameras, not a completed driving/performance run.
- Actual scene retained1,403 physical road meshes and869 junction caps;
  2,265 asphalt-like materials used the projection,88 shader programs compiled.
  Geometry digest stayed1097380771 before/after moisture cycling, source `/world`
  payload was exactly unchanged,268 source trees retained,0mapped flyovers.
  Circle/junction/roundabout geometry was not reconstructed or smoothed.
- Ignored screenshots and audit: `data/generated/road44/`. Before-reference loaded
  from a local copy of the base branch's road module. Source-scene screenshots
  deliberately hide driving HUD/menu in test DOM only and label the inspection;
  no application UI is removed. The broader flat source datum/sparse context is
  still visible: improving asphalt alone does not complete street-level realism.

### Reproduce

```sh
node tests/road_finish_tests.js
node tests/road_surface_tests.js
node tests/environment_realism_tests.js
python tools/run_preview.py --prepare-only --jobs 4
./build/aura_web_preview
# Separate terminal, with a locally installed Playwright/Chromium runtime:
node tests/road_finish_browser_smoke.cjs
```

Browser overrides: `AURA_PLAYWRIGHT_MODULE`, `AURA_CHROMIUM_EXECUTABLE`,
`AURA_ENV_URL`. Optional `AURA_ROAD_BASELINE` points to a local baseline JS module
for same-camera before/after screenshots. Optional browser/runtime dependencies,
reference copies and generated screenshots remain ignored, not Git artifacts.

## Remaining requested scope

Current pass addresses asphalt, continuity at existing corners/junctions and edge
shading. Construction/unfinished-road evidence, mapped speed-bump improvements,
roadside planting, drainage grilles, lights and low walls need subsequent bounded
passes. Historical roundabout centrelines are not surveyed island boundaries or
proof of the current layout; do not add guessed islands/closures for visual filler.
