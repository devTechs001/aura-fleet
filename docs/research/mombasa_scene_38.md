# Mombasa city-scene presentation — batch38

Opened 2026-12-04 before implementation. User explicitly corrected the delivery:
“open the real city view of mombasa not just the layout … then move to the next
steps”. Continue on the active branch after PR102. This batch must deliver an
immersive **view**, not another source-readiness panel or new imaginary network.

## Scope and boundaries

- New `/mombasa` entrypoint: full-viewport Mombasa, compact destination/camera
  controls, optional engineering drawer, no forced audit sidebars/grid/traces.
- Street-eye camera restricted to **one already displayed, source-bound road
  part at a time**. Finite source endpoints stop movement. Switching streets is
  an explicit camera cut; no automatic junction routing, gap traversal or public
  walking/driving claim. Aerial orbit remains available.
- Reuse existing accepted street meshes, original building footprints/heights,
  mapped utilities, palms and source water polygons. No new map data, buildings,
  road geometry, landmark identities, sea/coastline closure or collision edits.
- Daylight/atmosphere/neutral flat reference ground and generic warm facade
  appearance are presentation only. Shader-only windows/colour are **not an
  acquired survey of real facades**. Inferred heights and flat unknown-elevation
  datum remain visibly disclosed; do not market a finished authentic digital twin.
- Preserve `/cities` engineering mode, previous source accounting and exclusions,
  source-city/driving worlds, all earlier Nairobi work and approved Sameer.
- No invented Tusks meshes, bridge decks, tunnel portals, drainage channels,
  cars/people, signage or utility wires. Those need their own verified references.

## Source register and planned gates

Reuse only the already pinned Mombasa mirror and previously validated compilers:
`data/sources/mombasa_mirror.json`, repository `Verdshy12/HOOD`, commit
`f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557`, SHA-256
`249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`.
© OpenStreetMap contributors / ODbL-1.0; snapshot/completeness/current condition
unknown. Existing publication/derivative obligations remain unchanged.

Test pure camera interpolation/end stops/look clamps/elapsed-time handling,
selection only from accepted source ways, invalid/grade/closed/access exclusions,
no mutation, shader-only changes, resource cleanup, optional-module fallback and
legacy mode. Browser desktop/mobile: direct entry, actual street-level image,
movement/end stop/manual street cuts, look/touch/keyboard release, aerial/drawer,
source evidence, resize, no external assets/errors, stable geometry and existing
city/source-world preservation. Document results below as work proceeds.


## Implemented presentation

`tools/mombasa_scene.js` owns only camera state and illustrative presentation.
The city viewer supplies only roads in the existing construction/island/local
**accepted whole-way results**, never withheld ways or partial road-work runs.
A second conservative filter excludes closed/degenerate/budget-invalid ways,
explicit bridge/tunnel/ford/layer/level/incline context, areas and restricted or
conditional access. This filtering does not establish actual public access.

| Camera cut destination | Original source part | Nodes | Retained length (m) |
|---|---|---:|---:|
| Moi Avenue | `way/31020469` | 20 | 700.266638 |
| Digo Road | `way/68899554` | 8 | 463.302300 |
| Nkrumah Road | `way/734532811` | 6 | 231.469635 |
| Jomo Kenyatta Avenue | `way/99384402` | 29 | 434.945613 |

No connector is generated between these four parts. Camera positions interpolate
only original consecutive XY pairs, 1.75 m above the unknown-elevation datum.
Movement is a 1.6 m/s camera study, not a person/vehicle simulation. Elapsed time
is bounded to 50 ms, look pitch is clamped and movement stops at source endpoints.
Releasing a key/pointer, lost pointer capture, focus loss, page visibility changes,
manual seeking, destination changes, mode changes and disposal clear held input.

`/mombasa` (and the opt-in `AURA_START_VIEW=mombasa` root entry) shows this scene
without the engineering columns, grid or canonical source-line overlay. The
original `/cities` layout and default simulator startup remain unchanged. The
source drawer is opt-in and switches to aerial mode. Street selection makes
explicit camera cuts; URL state records only accepted destination and camera
mode. Unknown destination IDs fall back to an eligible displayed part. Missing
optional helper leaves the original engineering viewer, without substitute map
geometry. No eligible streets means aerial only, not an invented street.

Facade UVs already existed in the source prism geometry. Batch38 appends merged
appearance attributes only; shader-only windows respect original height limits.
Walls/roofs receive stable generic colours; legacy source-layer material colours
are decoded once for the scene's sRGB output. Source vertices, footprints,
heights, envelope guards, bounds and source evidence remain unchanged. The flat
reference plane sits below source layers and is explicitly nonphysical. No new
assets/data downloads or claimed reconstruction of real facades were used.
Existing bounded water, 131 artistic palms and 3 symbolic mapped utility supports
remain from earlier batches, with the same original exclusions.

### Next evidence-gated work (not claimed complete here)

Real facade/landmark accuracy needs licensed contemporary imagery, measurements
and identity checks. Continuous city links still need complete original-node
road topology; no camera cut here solves that gap. Changamwe underpass versus
Miritini–Kipevu covered-road identification is still unresolved. Do not infer a
portal/deck/drainage design from this presentation pass. Preserve the approved
Sameer office/showroom; no Sameer or driving-world files were changed.

## Validation log

- Pure camera/material/source selection tests PASS, including finite/budget,
  closed/grade/access rejection, exact accepted-way points/node IDs, endpoint and
  elapsed-time clamps, release/manual cuts, source immutability, shader hooks,
  once-only colour decode and idempotent reference-plane resource disposal.
- Full local regression: **370 Python tests PASS; all 98 JavaScript suites PASS;
  CTest 2/2 PASS; UI build and TypeScript checks PASS**. UI bundle unchanged.
- Chromium batch38 PASS: direct `/mombasa` and opt-in root, full viewport,
  image-changing street movement/look, persistent endpoint stop, focus release,
  all four manual street cuts, aerial/drawer, mobile touch-look and no horizontal
  overflow, canonical/fallback URL state and absent optional helper. Repeated
  identical street/aerial states stabilize at **1,050 uploaded geometries**;
  console/page errors **0**. Source-city JSON and running driving world unchanged.
- Previous Chromium batch37 regression PASS: utility views/8 inspections,
  independent layers, invalid-evidence/helper fallbacks, legacy city switching,
  mobile, source/driving worlds, 131 palms/141 partial runs and Nairobi finish.
- Offline preview preparation PASS. Final focused camera/viewer suites rechecked
  after input validation/cleanup refinements. `git diff --check` PASS.
- Live preview root is launched with `AURA_START_VIEW=mombasa`; this is an opt-in
  process setting, not a change to the default simulator startup for other users.
  CI/PR release identifiers are recorded in the pull-request validation notes.
- Browser memory assertion initially compared different visible frusta: Three.js
  lazily uploads geometries as they first become visible. Corrected the test to
  warm the same street AND aerial states before comparing repeated cycles; did
  not remove scene objects or weaken any source/envelope checks to pass it.

Reproduction: `node tests/mombasa_scene_tests.js` after normal source preparation;
`AURA_PLAYWRIGHT_MODULE=... AURA_CHROMIUM_EXECUTABLE=... node
 tests/construction_batch38_browser_smoke.cjs` against the running C++ preview.
Set `AURA_TEST_MOMBASA_START=1` only when the server has `AURA_START_VIEW=mombasa`
to also verify default-root entry. Screenshots/audits live under ignored
`data/generated/construction-batch38/`, not in Git.

Final review also keeps aerial fog visibility out to 30 km (street-eye remains
350–3,500 m), so the existing **Fit city** inspector control cannot place the
entire city beyond the street-level fog. Camera/source geometry is unchanged.

Final aerial-fit screenshot exposed overlap between the new reference plane and
older bounded water (water is displayed at −0.2 m). Put **only the new artistic
plane** below it at −0.5 m, leaving all source water/road/building coordinates
untouched. Scale aerial camera near/far clipping and fog with orbit distance to
preserve depth precision and full-city visibility; street-eye clipping remains
0.08–18,000 m. Added pure finite/range/depth-order tests. This is a presentation
ordering correction, not terrain, tide, coastline or source-level reconstruction.

Focused final Chromium aerial-fit/reference-plane-depth/return-to-street-eye
check PASS with 0 page/console/WebGL errors; screenshot visually reviewed to
confirm bounded water is visible without reference-plane overlap.
