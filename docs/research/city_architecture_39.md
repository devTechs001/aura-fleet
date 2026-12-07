# City architectural/material finish — batch39

Opened 2026-12-04 before implementation. User approved batch38 and requested
more natural/realistic buildings, architecture, colours and roads in Mombasa
**and Nairobi**.

## Scope

- Shared source-prism architectural appearance for both city viewers: restrained
  coastal/capital palettes, varied generic bay/floor rhythms, inset-looking
  glazing, frames/sills, plaster/stone/concrete detail, roof finish and subtle
  weathering. Preserve original footprint, height, vertex positions and normals.
- Natural-looking road aggregate/dust/roughness on existing accepted surfaces;
  preserve all road geometry, guards, topology, surface-tag uncertainty and
  wet/dry reversibility. No guessed markings, damage maps, potholes or drains.
- Give Nairobi the same optional fullscreen street-eye presentation as Mombasa,
  using only its already accepted whole source road parts. No public directions,
  junction joins or collision changes. Retain both engineering viewers.
- These are **illustrative architectural/material finishes**, not acquired real
  facade elevations, reconstruction of landmark identities, or a current digital
  twin. Do not change the approved Sameer office/showroom or landmark geometry.
- Reuse pinned source data and local procedural shading only; no new third-party
  imagery/assets/data sources or licensing assumptions.

## Existing sources

Reuse Mombasa and Nairobi manifests/pinned OSM mirrors already documented in
`mombasa_scene_38.md` and `nairobi_roadwork_35.md`. No new map evidence is adopted.
Heights without verified source observations remain inferred. Separate city
inspection from the unchanged driving world; do not silently replace its build.

## Planned validation

Pure tests: deterministic bounded style selection, distinct city palettes, stable
shader keys, antialias/floor/height masks, no displacement, unchanged source
prism vertices/normals/bounds, original accepted source camera parts, material
idempotence/cleanup, wet/dry and optional-helper fallback. Desktop/mobile Chromium
screenshots for BOTH cities, source/city switches, aerial/street views, error
checks, warmed memory, unchanged source-city/driving JSON. Existing city/road/
landmark/Sameer regressions, Python/JS/native/UI/offline checks and CI before merge.

Implementation and observed results are recorded below as work proceeds.


## Implemented appearance and architectural limits

`tools/city_appearance.js` uses one shared batched building material, not a
material or extra mesh for every window. Per-building, deterministic attributes
select three generic aesthetic families, eight wall/four roof swatches per city,
metric bay/storey spacing and stable pane variation. Original edge-distance UVs
support diagonal source walls. Frame/reveal shading suggests depth without
extruding into road clearance envelopes. Sills, floor/coping bands, plinths,
subtle plaster/stone variation and roof joints remain shader-only.

Both scenes preserve all original source prisms: **3,498 Mombasa / 1,225 Nairobi**.
Existing height provenance remains unchanged: Mombasa 3,437 default-height /
61 inferred from original source levels; Nairobi 1,104 default-height /100 from
source levels /21 source-height tags (unverified). Source-level-derived rhythms
respect their original count. Other storey spacing is illustrative. Families
are a deterministic aesthetic allocation, **not a claimed survey of building
use, heritage status or original architecture**. No new identified landmarks,
windows as collision openings, roof machinery or genuine facade photographs.

Mombasa accepted road surfaces (893 meshes /16 shared materials in the first
browser audit) gain scoped metre-based aggregate, shoulder dust and roughness
variation. Water, reference lines, greenery and utilities are not mislabelled
as road surfaces. No source position/normal/index arrays are edited; one edge
appearance attribute is added to existing paired ribbon vertices only. Nairobi
retains the original accepted finish and existing CC0 maps; its shared road
shader gains distance-filtered aggregate while keeping profiles, grip, wetness
updates and unknown-surface labels unchanged. The shared road shader is also
used by the driving preview, but its world/building/landmark files are unchanged.

The two city scenes share daylight/controls and a matte, neutral **reference
plane**, below existing bounded water. It is not inferred terrain or landcover.
Street-eye shadows use only original source prisms, a single 1024px local map
and 300 m square capture. Refresh occurs on cuts, building visibility changes or
3 m camera travel, not allocation on every frame; aerial mode omits local shadow
patches. These shadows do not verify inferred building heights. No extra lights,
traffic or city geometry is constructed.

New `/nairobi` uses the same part-bounded camera implementation. Four retained,
already accepted original whole-way destinations were selected:

| Cut destination | Original source part |
|---|---|
| Kenyatta Avenue | `way/1151075683` |
| Moi Avenue | `way/231934730` |
| Haile Selassie Avenue | `way/7726330` |
| Tom Mboya Street | `way/1110562340` |

Mombasa's four original batch38 cuts remain unchanged. The top city links are
explicit page/view changes, not intercity routes. `AURA_START_VIEW=nairobi-city`
is a new **opt-in presentation setting**; default simulator startup is unchanged.
Missing architectural helper falls back to the earlier city material/scene,
without substitute buildings or roads. `/cities` keeps source controls/evidence.

### Browser findings corrected during implementation

- Initial WebGL compilation caught reserved GLSL word `active`; renamed to
  `facadeMask`. Added a regression assertion and immediate browser error logging
  rather than accepting a visually empty city with only a ready flag.
- Initial pane hashing amplified tiny interpolated seed error into speckles.
  Quantized the per-building seed **before hashing**, so pane tint stays stable;
  added a hook assertion and visually checked the corrected glazing.
- Browser screenshots were reviewed for actual visible buildings/road grain;
  pure source/material checks alone are not treated as visual validation.

## Observed validation

Results and release gates are appended below after completion. Raw data,
preparation dependencies and screenshots/audits remain ignored under
`data/generated/construction-batch39/` and `.cache/`, not in Git.


### Completed local gates

- **370 Python tests PASS; all 99 JavaScript suites PASS; native build and CTest
  2/2 PASS; UI build and TypeScript PASS** (committed UI bundle unchanged).
  Final focused appearance/camera/viewer/road suites rechecked after refinements.
  New appearance suite is included in CI.
- Offline preview preparation PASS using only previously pinned local sources.
- **Chromium39 PASS for both cities**: actual visible architectural/road rendering
  versus missing-helper fallback images, all four original source-part cuts per
  city, camera movement, street/aerial/fit, mobile layout, source evidence,
  engineering city switches and Nairobi wet/dry controls. Repeated identical
  states stabilize at 1,042 uploaded geometries for Mombasa /11 for Nairobi at
  the test's 800×600 warm-up viewport. These are frustum-dependent GPU upload
  counts, not source inventory changes. Console/page/WebGL errors **0**; both
  source-city JSONs and the running driving world unchanged. Screenshots for
  desktop and mobile were visually inspected.
- **Previous Chromium37 PASS**: original 8 utility inspections, independent
  layers/views/deep links, invalid evidence/helper fallback, mobile/city switching,
  warmed geometry stability, prior Mombasa layers and Nairobi finish preserved.
- **Driving preview low-graphics WebGL compile check PASS**: 2,273 road material
  instances, 20 existing landmarks /27 facade materials /80 linked programs,
  physically bounded roughness/metalness, no page/console/shader errors. No
  driving building/landmark geometry was changed. This is shader/boot coverage,
  **not a claim of a complete driving screenshot/performance pass**: an initial
  normal-graphics screenshot timed out under software rendering; a subsequent
  small-viewport start-overlay click was intercepted by existing HUD. The focused
  compile check avoided those unrelated capture/UI actions; default game UI was
  not modified to hide those limitations.
- `git diff --check` PASS. Raw/generated data, screenshots and browser dependencies
  remain ignored. CI/PR identifiers and final release state are recorded in the
  pull-request validation notes.

Reproduce core checks after normal source preparation:
`node tests/city_appearance_tests.js`, `node tests/mombasa_scene_tests.js`,
`node tests/road_surface_tests.js`; use the existing Playwright/executable env
conventions with `tests/construction_batch39_browser_smoke.cjs` for both scenes.
