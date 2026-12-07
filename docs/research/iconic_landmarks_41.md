# Iconic Nairobi landmarks — realism polish (batch41)

Opened 2026-12-04 before implementation. User: polish KICC and iconic towers to
resemble the real buildings. Clarified other tower: user selected **all three**
(Britam, Times Tower, Co-operative House), alongside KICC.

## Evidence and limits

Consulted 2026-12-04. References are for architectural observation, not licensed
texture/model assets, measured elevations, current operations or new placement.
Reference thumbnails remain ignored under `data/generated/landmarks41/references/`;
no downloaded photography, logos or proprietary meshes ship with the app.

- KICC operator: https://kicc.co.ke/kicc-history/ and https://kicc.co.ke/ (fetched).
  Establishes the complex and 1973 opening; tower/helipad service exists. The
  separate `/view-tower-helipad/` page has navigation but little useful design
  description. Do not infer detailed geometry from that page alone.
- BUILDesign architectural account (fetched):
  https://buildesign.co.ke/the-kenyatta-international-conference-centre/ —
  terracotta facade/window motifs, cylindrical tower, conical amphitheatre,
  rooftop restaurant and helipad; credits David Mutiso and Karl Henrik Nostvik.
  Published floor descriptions differ (28 versus 32 elsewhere). Keep original
  source height/levels, use clearly authored visual rhythm. Exterior thumbnail
  at https://www.skyscrapercenter.com/building/kenyatta-international-conference-centre/11252
  inspected: strong horizontal terracotta lips, dark recessed glazing, radial
  vertical divisions, broad shaded roof disc. This is visual interpretation,
  not an elevation survey.
- Times Tower architect (fetched): https://triad.co.ke/times-tower/ — central lift
  core, office tower, four-storey banking wing/atrium and separate parking.
  Exterior thumbnail at https://www.skyscrapercenter.com/building/times-tower/4324
  inspected: pale solid vertical piers frame a dark central glass strip, narrow
  side window strips and a stepped crown. Do not model it as all-over glass.
  Source 134 m remains unverified, not replaced with popular conflicting heights.
- Britam architect (fetched): https://gapp.net/project/britam-tower/ — prismatic
  geometry inspired by Mount Kenya, sculptural helical mast originally conceived
  as a wind turbine, glazed atrium and parkade. Engineering account (fetched):
  https://www.chapmanbdsp.com/news/britam-tower-wins-prestigious-engineering-award/
  — ceramic-rod brise-soleil veil. GAPP exterior reference inspected. Historical
  rank claims are not adopted. No adding reported mast length to reported total
  height as if the two datums were independently measured.
- Co-operative House: Nation architectural survey search excerpt identifies the
  bell-bottom form and Zevet Kenya authorship; direct fetched page redirects to
  a subscription-limited article, not treated as a newly read full account:
  https://nation.africa/kenya/news/named-kenya-s-top-15-buildings--827344 . Existing
  historical reference remains:
  https://www.standardmedia.co.ke/business/news/article/2001314497/meet-man-under-whose-watch-cooperative-bank-building-was-built .
  Visual references inspected via Flickr:
  https://www.flickr.com/photos/prondis_in_kenya/4941471278 and
  https://www.flickr.com/photos/zug55/52434528386 . Pale stone flared ends,
  recessed vertical glass and pronounced widening at the foot; original model
  should not remain a generic glass slab with one sloping plane. Counts, dims
  and curvature are proportional authorship, not surveyed facts.

## Implementation boundaries

- Improve existing KICC tower/amphitheatre and Times source-bound renderers,
  inside existing envelopes. Preserve source rings/heights, coordinate frames,
  source IDs, collision and navigation. No invented external entrance/apron,
  new connecting podium or guessed public access.
- Use source-ID-gated presentation in the mapped Nairobi view only where the
  existing city actually contains those original source IDs. Never reproject a
  different city's coordinates or identify a parcel by proximity/name guess.
- Add detailed isolated proportional KICC/Britam/Times studies and refine the
  existing Co-operative study. Make all four easy to inspect from the city and
  retain an explicit return to mapped view. Keep Farmers and batch40 synthetic
  street-row designs intact. Britam/Co-op map placement remains unverified.
- Geometry details are authored architectural interpretations, not photogrammetry
  or certification of as-built dimensions. Sameer remains untouched.
- Add finite/envelope/source-preservation/resource tests, actual rendered browser
  checks for all four, mobile/day/night/deep links, regression gates and CI.

Implementation observations and completed validation follow as work proceeds.

## Source integration findings

The existing Nairobi city contains the exact reviewed IDs `way/1396270912`
(KICC tower), `way/123414930` (amphitheatre) and `way/1436349700` (Times).
`tools/iconic_landmarks.js` gates the city adapter on Nairobi and the existing
mirror SHA `7343dd971f147d5380f63da0125e396c6a6dc4ccd75bdc05a34b8c2cbbc6a0b3`.
The retained raw amphitheatre explicitly has `roof:shape=cone`, `roof:height=25`;
that roof value is the same reviewed value used by the driving presentation.
The mapped city's own 9.6 m default base is preserved, not silently replaced
with the driving world's slightly different inferred base. Roof rendering is a
separate source-tag-unverified presentation, not a collision-height correction.
All detail uses each view's OWN original source ring/coordinate frame. Neither
Britam nor Co-op has a reviewed source parcel in this scope, so neither is added
to the source map. Original generic batch40 street studies remain unchanged.

## Implemented design pass

- KICC: stronger terracotta lips, continuous shaded ribbon glazing and radial
  divisions; inset layered roof neck/disc in the source renderer. Isolated model
  has actual repeated floor lips, broader canopy and conical amphitheatre.
- Times: source shader is aligned to axes derived from its own longest source
  edge, with pale solid piers, a central glass strip and narrow side strips.
  No source vertex changes. Isolated model adds geometric piers and stepped crown.
- Britam: authored inclined prism facets, glass seams, derivative-filtered fine
  ceramic veil plus readable major transoms, capped sloping roof and a three-rib
  sculptural helical mast. All inside a reported-total-height study envelope.
- Co-op: 24-segment curved lower glass flare, pale curved end walls/front margins,
  narrow service slot, geometric transoms and restrained stone/glass contrast.
- `/architecture-studies?model=kicc|britam|times|cooperative` supports direct
  links, orbit/zoom, reset, night materials, mobile and return to mapped Nairobi.
  Farmers remains selectable. City/driving links point to the detailed lab.
- The city renderer excludes a source prism from the generic batch ONLY when its
  source-ID-gated detailed replacement was built. Optional-module failure keeps
  all original generic source prisms. Both source and study groups have separate
  disposal. Building visibility covers the separate city detail group too.
- Actual Chromium initial review caught an overly narrow Britam roof apex;
  corrected its authored top corner and capped the roof before final tests.
  KICC camera cut now approaches from the other side to avoid Times occlusion;
  this is a camera-only change, not moving either building.

## Validation observations

Pure `tests/iconic_landmarks_tests.js` PASS: all four finite, bounded studies,
actual per-instance vertex bounds (Three r128 group Box3 alone does not include
instance matrices), distinct form details, pinned raw SHA and amphitheatre roof
tag, exact source-ring containment/retained source heights, no source mutation,
Times material-only facade, prototype/unknown-study rejection and complete
idempotent geometry/material disposal. Existing Nairobi detail and landmark
material suites also PASS. New pure suite is part of the regular CI job.

Initial Chromium screenshots verified all four forms without console/page/GLSL
errors. The final automated release check additionally exercises reverse views,
night/mobile, deep links, model cycling, source-city fallbacks and driving shader
compile. Results are recorded below only after the complete run exits.

### Native harness correction found during validation

The first CTest run failed in the existing
`telemetry_schema_carries_shiftmode_and_parkbrake_columns` fixture: CTest ran the
native executable inside `build/`, while that fixture writes the repo-relative
`build/test_automation_telemetry.csv` and then reads it. On a clean workspace this
requires a nonexistent `build/build/` directory and subsequently dereferences a
failed file open. This is not a landmark/physics change. Set the native CTest
working directory to the repository root, consistent with the Python CTest gate,
instead of creating a misleading nested scratch directory or changing physics.
Native build itself, 370 Python tests, all 101 JS suites, UI build/typecheck had
passed. The full native gate is rerun below after this harness-only correction.

## Completed local release checks

- 370 Python tests and all **101 JavaScript suites PASS**; Preact production build
  and TypeScript no-emit check PASS. Native full build PASS; after the explicit
  CTest working-directory correction above, **CTest 2/2 PASS** (309 native
  cases plus the Python pipeline). Fresh offline preparation and diff checks PASS.
- Final `tests/construction_batch41_browser_smoke.cjs` **PASS**: all four detailed
  day/night/reverse/mobile models; deep links, reset, retained Farmers, warmed
  model cycling; three mapped source replacements, building visibility, Mombasa
  exclusion and optional-detail fallback. Original source-city JSON and `/world`
  unchanged; no external resource requests; zero console/page/WebGL errors.
- Warmed renderer geometry counts: KICC 40, Britam 17, Times 8, Co-op 126,
  Farmers 39; stable after repeated cycles. These are resource counts, not FPS
  or photogrammetric-accuracy claims.
- Driving check is intentionally **boot/compile only** at low graphics: all 20
  original landmark groups remain, KICC/Times original heights retained, 80 GPU
  programs compiled without errors. No full driving screenshot/performance pass
  is claimed; previously documented software-renderer screenshot limits remain.
- Ignored screenshots and machine audit: `data/generated/landmarks41/`.
  No reference photographs, generated screenshots or proprietary assets committed.
- Prior batch40/39/37 actual-browser city regression runs and remote CI are checked
  before merge; their final results are recorded in the release PR audit rather
  than predicted here. Sameer, roads/topology/navigation and source inputs are
  outside this patch and unchanged.

### CI catalogue correction and existing-city browser regressions

- Actual Chromium batch40, batch39 and batch37 regression suites all **PASS**:
  both cities, original synthetic skyline styles, source-only cuts/movement,
  natural-appearance fallback, mobile, utilities/deep links/layers, stable warmed
  resources and unchanged source/driving worlds.
- First push CI `47844738929` and PR CI `47844798490` passed native/unit/Python,
  construction/landmark geometry and headless scenarios, but failed the existing
  “Data-driven vehicles & scenes” step. Hosted log download was blocked by the
  sandbox network boundary; job/check status was available via GitHub API.
- Reproduced the CLI failure locally: `aura_sim_cli vehicles` parsed the tracked
  `data/vehicles/launches.json` roster metadata as a VehicleDef (26 definitions,
  1 invalid). This file and the discovery code were already present in the base;
  the landmark patch had not changed either vehicle definitions or physics.
- Narrow correction: `findVehicleDefs` excludes ONLY reserved `launches.json`,
  not arbitrary invalid JSON. Added native regression proves a real bus is
  discovered/valid, a malformed candidate remains discovered/rejected, the launch
  manifest is excluded but still rejected if directly loaded as a VehicleDef,
  sorting is retained, and text/nested files are not mistaken for definitions.
  Actual launch metadata and fleet roster remain untouched. Full native/CLI/CI
  gates are rerun after this correction; do not count the first failed CI as PASS.

Follow-up verification PASS after reserved-metadata discovery fix: native rebuild,
CTest **2/2** (now 310 native cases plus Python pipeline), vehicle catalogue
**25 definitions / 0 invalid**, two-vehicle cruise, bit-identical replay check,
and full manufacturing CLI gate. All 101 JS and 370 Python checks remain unchanged;
no landmark/browser assets changed by this C++ catalogue-only follow-up. Final
remote CI outcomes and merge status are recorded in the PR release audit.
