# Environment realism fine-tuning — batch43

Opened 2026-12-04, before implementation. While the user prepares the Nakuru
extract, they requested fine-tuning weather, roads, realistic flyovers, vegetation,
trees, poles and buildings using available data and research references.

## Bounded implementation plan

This pass improves the **existing driving scene and shared materials**, not a new
inventory panel, city acquisition or speculative road network. Preserve the
approved Sameer, source footprints/heights/locations, station/elevation geometry,
collision, navigation, terrain exclusions and authoritative simulation wetness.
Missing Nakuru geometry remains unavailable. No invented bridges or utility routes.

1. Roads: spatially broken wet sheen tied to existing simulation moisture, with
   per-profile response and dry reversibility. No puddle-depth/displacement,
   new defects, traction changes, tyre lanes or claimed real drainage.
2. Weather: bounded rain streaks with per-drop variation and ground clipping;
   subtle local impacts only where a ground-height callback is available. Fresh
   production randomness, opt-in lightning and reduced-motion safety retained.
   Ground sampling is **not roof/deck occlusion**; no claim rain shelters under
   bridges/buildings without geometry-aware collision evidence.
3. Flyovers/poles: material-only concrete grain/vertical runoff variation and
   galvanized-metal finish on existing geometry. Existing abstract structural
   elements retain their status; no new measured bridge reconstruction claimed.
4. Trees: better wind direction/phase variation, bounded/damped motion and wet
   foliage response; roots/trunks and source locations remain unchanged. Generic
   spreading/umbrella/conifer silhouettes, not surveyed species assignments.
5. Buildings: restrained rain-darkened mineral walls, while keeping window and
   named-landmark designs distinct. No invented facade damages/openings.

## Research register

- FHWA, *Drainage System on Bridge Decks and Approach Slabs*, inspection protocol:
  https://www.fhwa.dot.gov/publications/research/infrastructure/structures/ltbp/16007/054.cfm
  Water staining/ponding and underside leakage are inspection evidence, not
  properties to assume for every bridge. Use only restrained generic material
  vocabulary; **do not add damage, drains or a condition assessment**.
- Blender manual, *Surfaces*:
  https://docs.blender.org/manual/en/latest/render/materials/components/surface.html
  Roughness controls reflection sharpness. Shared road shader remains a dielectric
  with synthetic sky probe, not real scene reflections, a water/fluid solver or
  calibrated Kenyan pavement optics.
- ICRAF Agroforestree database:
  https://apps.worldagroforestry.org/treedb/index.php?keyword=Ornamental
  Documents varied urban/avenue forms, including Terminalia mantaly used for street
  shade in Nairobi/coast. Supports avoiding one identical tree silhouette; it does
  **not** identify individual source trees or justify relocating/adding them.

Search references consulted for design reasoning; no photos/models/code are
redistributed. Model parameters remain authored presentation tuning. Implementation
observations and actual test results will be appended as work proceeds.

## Implementation observations

- `road_surface.js` now carries a reversible shared wetness uniform per material.
  Two metric noise scales break up wet sheen; loose profiles receive only one
  quarter of the patch response. Existing dry/wet base profiles, metalness0,
  unknown-surface labels and geometry/grip remain intact. No new texture fetches.
- Rain keeps700/2000 drop capacity. Per-drop streak length approximates exposure
  rather than growing into long uniform rods. Supplied ground height clips the
  lower endpoints; ground contacts generate at most48/128 tiny short-lived
  impacts in one additional draw call. Dry/reduced-motion clears impacts.
  Missing/nonfinite ground means no impacts. No roof/bridge shelter model claimed.
- Shared street materials use filtered concrete/metal micrograin, subtle vertical
  variation and reversible dampness. Instance transforms are included in world
  coordinates. Distinct concrete/metal cache keys avoid a latent shared-program
  cache collision. Existing drive flyover and lamp-pole branches use these finishes.
- The default source driving world currently exports **zero mapped flyovers** and
  zero generic simulation trees. Actual source trees use `createStreetscape`;
  its cutout foliage now receives dampness. Generic game-tree library motion is
  additionally phase-varied/damped/paused for callers that use it. No new trees
  are inserted just to activate that branch. Bark swatches decode sRGB once.
- The existing **detached, labelled engineering kit** in `corridor_landscape.js`
  also receives the concrete finish on its existing deck/pier meshes. This makes
  the flyover material improvement inspectable without pretending the kit is an
  acquired Nairobi/Thika bridge. Its40 existing deck pieces, piers, ramps,
  coordinates and supplied elevation structure are unchanged.
- Source generic building walls gain uniform-driven dampness outside the window
  mask and filtered fine grain. Window occupancy/design and source rings/heights
  remain intact. Neither landmark identity nor new damage is inferred.
- Initial actual-Chromium component render + existing road/street labs/mobile +
  real production driving boot/shader compile passed with no errors. The component
  fixture is ephemeral test-only geometry, not a new application lab or city.
  Full regressions and final renders follow; no full-driving screenshot/FPS claim.
- An initial detached-kit material allocation failed the existing exact disposal
  test (105 disposed vs106 attached). Fixed by passing the parent-owned shared
  concrete material into the landscape builder instead of creating an untracked
  resource. The unchanged ownership/disposal regression now passes; no weakened
  test or expanded cleanup loophole was introduced.

## Final observed local validation

- **370 Python tests, all103 JavaScript test files, full native build,
  310 native tests / CTest2of2, UI typecheck and production build: PASS.**
  After the last parent-owned kit material change, all13 affected geometry,
  ecosystem, park, Sameer, facade, weather, road, tree and landmark suites passed
  again. Existing exact geometry/disposal assertions were retained.
- **New environment43 actual-Chromium PASS**: dry/rain/night component screenshots,
  four rain intensities, stable14-geometry component allocation across repeated
  moisture toggles, exact dry reset, existing road/street lab wet and mobile
  rendering, existing unplaced kit rendering and production driving shader compile.
  No browser/console/WebGL errors or external runtime requests. Source `/world`
  payload unchanged before/after. Ignored audit:
  `data/generated/environment43/browser-audit.json`.
- Production drive compile:20 landmark groups,2,273 road materials,27 shared
  source-facade materials,268 source-context trees and34 fixture records retained.
  Program count83 (previous80) reflects additional explicit material variants and
  rain-impact rendering, not per-building material growth. No full driving
  screenshot, real-time performance or physical rain-shelter claim is made.
- **Prior streetscape browser PASS**: all five material views, wind/pause/wet/night,
  mobile/reduced-motion, exact268 source-tree anchors/93 boundary records, bounded
  normal/low foliage geometry, source geometry/scenario unchanged and night light
  response. Updated two range-control actions to dispatch DOM input events,
  because Playwright text-field fill is not the supported range-input operation.
- **Prior iconic41 browser PASS**: four Nairobi day/night/reverse/mobile studies,
  Farmers fallback, resource cycling, mapped source-bound landmarks/visibility,
  Mombasa exclusion and driving boot/compile with no errors. The approved Sameer
  office/showroom/slab and source25m KICC amphitheatre roof remain unchanged.
- Catalogue25 definitions/0invalid, two-vehicle driving smoke, bit-identical replay
  and manufacture passed. `git diff --check` clean. GitHub CI still must pass on
  the pushed head before the authorized merge; its run IDs will be logged on PR.

### Reproduce

```sh
python tools/run_preview.py --prepare-only --jobs 4
python -m unittest discover -s tests -p 'test_*.py'
for f in tests/*_tests.js; do node "$f" || exit; done
npm ci && npm run typecheck && npm run build
cmake --build build -j 4 && ctest --test-dir build --output-on-failure
# Start ./build/aura_web_preview and provide a local Playwright/Chromium runtime:
node tests/environment_realism_browser_smoke.cjs
node tests/streetscape_refinement_browser_smoke.cjs
node tests/construction_batch41_browser_smoke.cjs
```

Browser scripts accept `AURA_PLAYWRIGHT_MODULE`, `AURA_CHROMIUM_EXECUTABLE` and
`AURA_ENV_URL`. The local software renderer needed its packaged libraries through
`LD_LIBRARY_PATH`; those optional dependencies and screenshots stay ignored.
