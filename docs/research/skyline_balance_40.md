# Researched skyline styles and balanced building rows — batch40

Opened 2026-12-04 before implementation. User requested skyscrapers with
researched styles and coherent rows of lower buildings leading toward tall
focal buildings. Clarification: apply both real-city and illustrative approaches,
for **both** cities. Response explicitly distinguishes the original mapped city
from an isolated architectural arrangement; time passing is not evidence of
new surveyed heights, coordinates or construction completion.

## Research register

Consulted 2026-12-04; text/design references only. No photographs, proprietary
models, textures or elevation drawings downloaded into the application.

- GAPP Architects, primary project page:
  https://gapp.net/project/britam-tower/ — fetched. Describes prismatic form,
  variable floorplates, glazed atrium and a sculptural mast. Its historical
  tallest-building ranking is not adopted as a current ranking. A generic
  faceted/prismatic study is design-inspired, **not a placed Britam replica**.
- chapmanbdsp, primary engineering project account:
  https://www.chapmanbdsp.com/news/britam-tower-wins-prestigious-engineering-award/
  — fetched. Describes ceramic-rod brise-soleil in front of glazing. Supports
  vertical shading as a style cue, not measured facade or energy-performance
  claims for our models.
- Triad Architects, primary Times Tower project page:
  https://triad.co.ke/times-tower/ — fetched. Describes office tower, banking
  wing, central lift core and solar-conscious curtain wall. Published floor
  counts differ across secondary sources; no unreviewed change to source heights
  or a new exact Times Tower model. Use an abstract office/grid silhouette.
- Who Owns Kenya, secondary report, 2022-01-14:
  https://whownskenya.com/ten-tallest-buildings-in-mombasa-and-the-architects-who-designed-them/
  — fetched. Identifies Bima, Kizingo, Aum and other Mombasa high-rise examples.
  Several figures say “above sea level”, not unambiguously building height.
  **Do not treat those figures as surveyed geometry**. Mombasa concepts use
  explicitly artistic heights and coastal high-rise vocabulary, not certified
  replicas, identities or locations.
- Research conflict: secondary Aum reports place it near Nyali while indexed
  Mapcarta/OSM lead `way/1315326714` locates it in Kizingo and differs on levels/
  completion. No new Aum footprint/identity/height is adopted from this lead.
  Kizingo published heights also differ. These remain research leads, not map
  changes. Search descriptions alone are not placement evidence.

## Planned implementation boundaries

1. Mapped view: retain existing source buildings/heights/footprints. Make their
   existing tall buildings easier to inspect and distinguish via generic
   high-rise facade families and source-only tower camera cuts. Display source
   height provenance, not a claim of current height or verified identity.
2. Separate skyline-design mode/page for both cities: local-coordinate synthetic
   street-front rows stepping from low to mid-rise toward tall focal forms.
   Distinct Nairobi prismatic/grid studies and Mombasa coastal/stepped studies.
   Dimensions, plots, road, rows and silhouettes are **artistic study values**,
   not map additions, public routes or reconstructions of named towers.
3. Strong on-screen mode/provenance labels and a clear return to the mapped city.
   No mixing synthetic tower meshes into source/driving groups. Preserve approved
   Sameer, landmark/source worlds, collision/navigation state and source files.
4. Bounded models, shared materials, deterministic style/row selection, complete
   disposal and mobile controls. Pure geometry/clearance/balance/source tests,
   actual browser screenshots for both cities/modes, legacy regressions and CI.

Implementation findings and completed checks are appended below as observed.

## Implemented

- `/skyline-study?city=nairobi` and `?city=mombasa`: fully rendered isolated
  WebGL scene, not an inventory panel. Twenty bilateral row buildings with
  deterministic palettes, ten increasing height steps, a terminating plaza,
  one dominant focal tower and two smaller balancing towers. Four styles:
  `prismatic`, `office-grid`, `coastal-terraces`, `slender-coastal`.
- Study form geometry and dimensions are authored, not a claim that Britam,
  Times, Bima, Kizingo or Aum occupies this axis. Nairobi principal authored
  heights are 162/144 m; Mombasa 84/72 m; these are **composition values only**.
  Neither research dates nor the passage of time establish real construction.
- Shared facade material, capped mesh/material counts, no downloaded textures,
  idempotent resource disposal on style/city replacement. Orbit/zoom drag,
  keyboard-accessible sliders, street-axis and composition-view buttons,
  mobile split layout, deep-linked city/style and explicit return-to-map.
- Both full mapped city views link to the matching study and offer up to eight
  source-only tall-building camera cuts. Labels include original source height
  status; identity is not verified. These are cuts, not routes. Existing mapped
  heights >=45 m get generic capital vertical-fin / coastal-band facade styling
  only. Three lower-building facade families and original source-level rhythm
  remain. This does not place named tower replicas into the map.
- `tools/city_skyline.js` never mounts concepts into the source/driving scene.
  `tools/skyline_study.js` owns its own renderer. No new acquired coordinates,
  road nodes, junctions, collisions, navigation, source data or Sameer edits.

## Validation in progress / observations

- Pure tests `tests/city_skyline_tests.js` PASS: both source-target sets,
  deterministic four compositions, monotonic stepped rows, road/focal clearance,
  height hierarchy, finite geometry, bounded resources, idempotent disposal,
  generic height thresholds and unchanged source objects. Appearance tests PASS.
- Actual Chromium `tests/construction_batch40_browser_smoke.cjs` PASS: both
  mapped tower selectors, four rendered studies, street-axis/composition cameras,
  style/city cycling, mobile, return-to-map, stable warmed GPU geometry counts,
  original city JSON and `/world` unchanged, zero console/page/WebGL errors.
  Screenshots/audit ignored under `data/generated/construction-batch40/`.
- First browser40 run reached all screenshots but a return-navigation wait read
  its global before the new document installed it. Fixed test readiness guard;
  the subsequent complete run passed. No shader compile failure observed.
- Corrected a <=0.2 m coastal row reversal found by the monotonic-height test;
  small height accents now cannot exceed the next step. Corrected unit bounding
  test to include each mesh's local translation. No source changes involved.
- Batch39's earlier driving screenshot/software-renderer limitations still apply;
  this release does not claim a new full driving performance/visual gate.

Further regression/CI results are recorded below when completed.

## Completed local release gates

- 370 Python tests PASS; all 100 `tests/*_tests.js` suites PASS (including the
  new skyline suite). The initial all-suite shell reached its orchestration
  timeout during Mwiki finishing; that child subsequently logged PASS. Remaining
  alphabetically later suites were run separately in a tracked process and all
  passed. No failed suite is counted as a pass on the strength of a timeout.
- Native full build and CTest **2/2 PASS**; Preact production build and TypeScript
  no-emit check PASS; fresh offline preview preparation PASS; diff whitespace
  checks PASS. New pure skyline suite is included in regular GitHub CI.
- Final browser40 rerun after coping and mapped-focus-status refinements PASS,
  both cities, zero console/page/WebGL errors. Mapped focus status now identifies
  the building, original height status and unverified identity rather than
  continuing to describe the previous street cut.
- Browser39 regression PASS: both cities, optional material fallback, street
  movement/cuts, aerial/fit, mobile, city switching/wetness and source/world
  preservation. Browser37 regression PASS: utility inspections/layers/deep links,
  missing-renderer/invalid-evidence fallback, pathways, 131 palms, 141 staged runs,
  Nairobi switching and source/world preservation.
- Final browser40: 8 source tall-building targets per city; study GPU geometries
  Nairobi 74/84 and Mombasa 99/85 by preset; warmed preset cycling plateaus at
  84/85 respectively. These are resource-count checks, not frame-rate guarantees.
- No source manifests, raw inputs, generated source geometry, original landmark
  geometry, Sameer architecture, driving state or navigation files changed.
  Reference-source claims above remain bounded by the original confidence notes.

Push/PR/CI/merge status is reported in the release PR rather than predicted here.
