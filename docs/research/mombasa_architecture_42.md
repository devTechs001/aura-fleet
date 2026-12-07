# Mombasa coastal architecture and landmark studies — batch42

Opened 2026-12-04 before implementation. User chose **Polish Mombasa next**:
research and refine distinctive coastal buildings and landmarks after Nairobi's
iconic-tower pass. Preserve the immersive mapped city, not another inventory.

## Research register and source boundaries

Consulted 2026-12-04. Text/visual observation only: no downloaded photographs,
proprietary meshes, logo designs or lettering are shipped as application assets.
Reference thumbnails stay ignored in `data/generated/coastal42/references/`.

- National Museums of Kenya (primary, fetched):
  https://museums.or.ke/fort-jesus-museum/ — coral ridge at the harbour entrance,
  fort constructed from 1593, changing uses and later museum. Not a measured
  elevation, current visitor-route survey or source footprint.
- UNESCO (primary, fetched): https://whc.unesco.org/en/list/1295/ — Fort Jesus,
  1593–1596, Giovanni Battista Cairati, Portuguese military fortification and
  Renaissance proportional composition. Listed property area includes moat and
  immediate surroundings; **do not use that area as the building footprint**.
- Iqbal Singh Deogun, Lucelia Rodrigues, Guillermo Guzman, University of
  Nottingham, *Learning From the Swahili Architecture in Mombasa/Kenya*,
  academic paper (fetched): https://mediatum.ub.tum.de/doc/1169323/1169323.pdf .
  Discusses coral-rag/lime construction, whitewash, timber shutters, carved
  doors, shading balconies, baraza benches and courtyard ventilation. This is
  evidence for a design vocabulary, not proof that an individual mapped building
  has a balcony, historic designation, a particular door, or measured dimensions.
- Tusks history secondary search report (primary interview attributed to Fort
  Jesus historical-education staff):
  https://africa.businessinsider.com/lifestyle/how-mombasa-iconic-tusks-came-to-be-and-why-it-has-refused-to-die-from-kenyan-hearts/d0gr189 .
  Four aluminium tusks / paired arches on Moi Avenue. Exterior reference
  thumbnail inspected from TripAdvisor's Mombasa Tusks listing. Heights, taper,
  cross sections and spacing will be authored proportions, not measured clearance.
- Old Town door thumbnail: https://liveandletsfly.com/old-town-mombasa-photo-essay/
  used as visual observation only. Do not copy its carving pattern or inscriptions.
- Bima research remains weaker: secondary tower lists mix metres above sea level
  with building heights. The returned image was a view **from** Bima, not a
  usable exterior reference. No Bima replica, source-height inflation, architect
  attribution or new parcel will be invented from this lead.

## Planned bounded pass

1. Mapped Mombasa: appearance-only, deterministic low-rise coastal shutter/lime
   vocabulary on a subset of original prisms; retain source facade rhythm where
   levels are tagged, all positions, footprints, heights, roads, palms, utilities,
   collisions and navigation. Generic stylistic choice, **not identification of
   Old Town, individual heritage buildings, observed materials or current paint**.
2. Three detailed isolated 3D studies: a generic Swahili-inspired townhouse,
   Mombasa Tusks form study, and Fort Jesus bastion/courtyard form study. Authored
   dimensions and arrangements, not surveyed replicas. No automatic map placement.
3. Existing source evidence has three Tusks reference points, not four verified
   sculpture bases/orientations. Fort Jesus has no reviewed acquired footprint.
   Their studies remain isolated; source references/guards remain untouched.
4. Extend the existing architecture lab with Mombasa-aware deep links, return to
   mapped Mombasa, orbit/reset/day-night/mobile. Preserve every Nairobi model,
   Farmers, Sameer and batch40's separate synthetic skylines.
5. Add pure/actual-browser tests, source/world preservation and resource cycling;
   document results as observed. Existing CI/push/PR/merge authorization applies.

Implementation and validation observations follow below as work proceeds.

## Implementation observations

- Authored `coastal_landmarks.js` supplies three isolated studies through the
  existing lab. Shared box geometries keep townhouse detail to 29 geometry
  resources despite individual louver/baluster/door-panel parts. Tusks use four
  independently tapered curves (5 resources including shared base); fort uses
  extruded ramparts with a genuine courtyard hole and battered outer skirts
  (39 resources). A later review softened the fort's regular grain pattern.
- Shared facade shader adds family5 only for Mombasa's deterministic family0
  subset at <=16m: **1,168** of **3,498** existing source prisms. Split timber/
  louver rhythm and head shade are material-only. No balcony projections or
  invented street obstacles are placed on the map. Existing source floor rhythm
  remains unchanged. Tall-building finishes and all Nairobi style assignments
  remain unchanged. Shutter masks explicitly exclude masonry courses, fins and
  glass-like roughness; fine lines use derivative filtering.
- Deep links and study return/research links follow Mombasa or Nairobi. The
  immersive city shell exposes the separate studies link. Engineering mode
  deliberately hides that shell; its hidden link is not a city-state API.
- Existing generalized material tests caught two new metadata height values that
  differed from actual authored bounds. Corrected the metadata to the envelope
  (10.625m townhouse, 12.675m Tusks), not the geometry or source heights.
- First browser run completed all three day/night/reverse/mobile studies, all
  eight resource cycles, map round trip and source-palm/road checks. A new test
  then incorrectly inspected the hidden immersive link after an engineering-mode
  city switch. Corrected the test to check hidden shell there and the real link
  on immersive `/nairobi`; this was not a city-loading failure. Final rerun pending.
- `370` Python tests passed; full JS/native/UI and browser regression in progress.

### Local checks completed before PR

- All **370 Python** tests and **102 JavaScript** test files passed. The new
  geometry suite checks bounds, finite attributes/indices, genuine courtyard
  opening, four tapered outward-facing/capped tusk skins, required architectural
  parts, no photo textures, deterministic city styles and idempotent disposal.
- Full native build and **CTest 2/2** passed (native suite + Python pipeline).
  UI `npm ci`, typecheck and production build passed. `git diff --check` clean.
- Visual inspection of desktop/mobile study screenshots confirmed model framing,
  original door/balcony/shutter detail, four crossing tusks and open courtyard.
  A winding review corrected the tusk skin and added caps/outward-normal test.
  References were viewed from the academic paper and thumbnail observations:
  Fort Jesus exterior bastion thumbnail from https://www.shutterstock.com/search/fort-jesus
  (visual reference only, no image/model redistributed, no inferred measured plan).
- Final browser42 + earlier browser41/browser39 are running against the preview;
  results will be recorded before merge. No real-time frame-rate claim is made
  from this software-rendered validation environment.

## Final observed validation (supersedes pending notes above)

- **Browser42 PASS**: all three studies day/night/reverse/mobile, orbit/reset,
  deep links, correct coastal/capital return and research links, optional-module
  fallback, map/lab round trip and engineering switches. All eight studies
  reached an identical warmed geometry plateau across repeated cycles:
  townhouse30, Tusks6, fort40, KICC40, Britam17, Times8, Co-op126, Farmers39
  (counts include the lab's ground). No page/console/WebGL errors or external
  runtime fetches. `data/generated/coastal42/browser-audit.json` is ignored output.
- **Prior browser41 PASS**: all four iconic Nairobi studies, Farmers, three
  source-bound Nairobi details, building-layer visibility, generic fallback and
  Mombasa mapped-detail exclusion. Driving boot/shader compile retained20 groups
  and80 programs. As before, **not** a full-driving screenshot/FPS claim.
- **Prior browser39 PASS**: both full-screen cities, source street movement/cuts,
  aerial/fit, mobile, optional material fallback, warmed resource stability,
  engineering city switches and wetness. Mombasa retained141 accepted road runs,
  3,498 buildings and131 palms; Nairobi381 roads and70 paths remain intact.
  All three browser suites compared the source-city payloads and driving `/world`
  before/after: unchanged. Existing authored approved Sameer was not modified.
- Offline preparation and link-audit report check PASS. Catalogue25 definitions,
  0invalid; two-vehicle drive/replay (bit-identical) and manufacture PASS.
- Full checks:370Python,102JavaScript test files, native310tests / CTest2of2,
  UI typecheck/production build PASS; diff clean. No source manifests, acquired
  raw geometry, city construction plans, simulator or vehicle files changed.
- Implementation commit `7da91e3` passed both GitHub CI runs:
  push47864703065 and PR47864744218. PR109:
  https://github.com/devTechs001/aura-fleet/pull/109 . This final evidence-only
  ledger update will also receive fresh required CI before merge.

### Reproduce

```sh
python tools/run_preview.py --prepare-only --offline --jobs 4
python -m unittest discover -s tests -p 'test_*.py'
for f in tests/*_tests.js; do node "$f" || exit; done
npm ci && npm run typecheck && npm run build
cmake --build build -j 4 && ctest --test-dir build --output-on-failure
# Start ./build/aura_web_preview; supply a local Playwright/Chromium installation:
node tests/construction_batch42_browser_smoke.cjs
node tests/construction_batch41_browser_smoke.cjs
node tests/construction_batch39_browser_smoke.cjs
```

Browser scripts accept `AURA_PLAYWRIGHT_MODULE`, `AURA_CHROMIUM_EXECUTABLE`,
`AURA_ENV_URL`. The local headless Chromium used software rendering and required
its packaged runtime libraries via `LD_LIBRARY_PATH`; these are optional local
validation dependencies, not application assets or a measured GPU benchmark.
