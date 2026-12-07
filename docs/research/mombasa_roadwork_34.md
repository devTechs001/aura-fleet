# Mombasa staged original-node residential road work — batch 34

Ledger opened 2026-12-04 before implementation. Continue from merged PR96 on the
current branch; user requested road work, PR and merge after validation.

## Evidence and scope decision

Reuse the same pinned historical OSM-structured mirror, raw map only:
https://github.com/Verdshy12/HOOD/blob/f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557/data/routes/mombasa.json

SHA-256 `249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`.
© OpenStreetMap contributors / ODbL-1.0. Extraction date, current completeness,
independent geographic verification, measured widths/grades and current/legal
access remain unknown. No external application code/assets acquired.

The276 service ways remain reference-only. Do not squeeze widths, move source
roads/buildings/palms or infer access to clear old exclusions. Instead, review
**partial original-node runs** within only the123 batch30 conflict parents.
This is separately staged illustrative road work, not a reversal of the earlier
whole-way exclusion policy: no parent is reclassified as wholly constructed.
Earlier batch30 222 accepted/123 conflicts/5 references, batch32 source accounting,
all later overlays/palms, source-city/driving and approved Nairobi/Sameer stay intact.

No source interpolation or invented nodes. Each original adjacent-node edge is
first checked at the unchanged5m pavement +.4m shoulders each side (5.8m envelope).
Group consecutive clear edges into maximal candidate runs. Recompute and check
**each entire run** with its own original-node end tangents, both body and
shoulder topology and complete known-obstacle envelope. If that fails, withhold
the whole candidate; do not repeatedly split/search until something passes.
Blocked edges separate runs permanently, with no bridging or junction fill.

## Initial reconnaissance (not final acceptance)

Reacquired same SHA-verified raw source and rebuilt canonical city/context.
123 earlier conflict parents contain877 original edges. Independent5.8m rectangles
withhold357 edges;147 maximal candidate runs arise from the other edges. First
shoulder-only whole-run check suggests141 runs on79 parents, about7.322km;
six candidates fail. Body nesting/full policy tests and final measurements still
required. Do not treat these preliminary numbers as completed road construction.

## Required gates

- Freeze exact123 parents and whole-parent source-sector bins; bind to validated
  earlier conflict references, not arbitrary roads or service ways.
- Preserve every parent node/tag/coordinate and partition every original edge
  exactly once into accepted-run or withheld/reference coverage.
- Check source/body/shoulder topology, area, convex quads, exact midpoint/source
  end alignment, body containment, reversal invariance and complete known
  building/bounded-water/fixed-palm exclusions without lowering existing guards.
- Whole-parent grade/access/width failures remain reference-only. Never infer
  public access or legal turns, physical bridges/stairs, detours or traffic islands.
- Optional staged pavement, withheld-edge and full-parent reference controls;
  bounded sector and individual run inspection/deep links, safe fallback/disposal.
- Local/native/UI/Chromium regressions, desktop/mobile visual inspection,
  documentation, then commit/push/PR and merge only when checks pass.

## Final geometry and source partition

The full compiler/runtime and independent audit reproduce the preliminary count:
**141 separately staged runs on79 parents**, **7,321.607965484893m**. All123
whole-parent exclusions remain historical and unchanged. Of877 original edges,
476 belong to accepted runs and401 remain unbuilt:357 fail individual envelope
checks and44 belong to six rejected complete candidates. Unbuilt length is
**11,713.658797395892m**; total parent source length **19,035.2667628808m**.
No source node was invented, moved or interpolated, and every edge is accounted
for exactly once. Access is absent on120 parents/`yes` on3; all123 lack measured
width/lanes. None of this establishes surveyed width or current/legal access.

The six maximal candidates withheld **without recursive subdivision/retry**:

- `way/183669328@11-15`, `way/183669328@28-33`, `way/680264900@0-6`,
  `way/734714625@0-10`, `way/1413828054@0-4`: nonsimple offset boundary.
- `way/596551037@0-15`: folded/degenerate strip triangle.

Accepted runs use the unchanged5m body/5.8m shoulder envelope. Independent full
polygon-to-polygon audit minima: building **0.4035352667025359m** (guard0.4m),
bounded water **81.02648072882741m** (guard0.4m), fixed4.5m square palm crown
**23.558018716430542m** (additional guard1.5m). These are illustrative model
clearances, not survey tolerances; the smallest building margin is narrow and
must not be represented as physical construction approval. No narrowing or
source shifting was used to obtain clearance. Envelope area42,358.18475315534m²;
body36,515.67651133887m². Original source endpoints, midpoints, winding/reversal,
nonoverlap/self-crossing/convex-strip checks and body containment pass.

## UI, browser and resources

Open **`/cities?city=mombasa&roadwork=middle-central`**. Eight whole-parent sector
views and270 inspections (123 parents +147 complete candidates) distinguish
partial staging from whole-way approval. Individual deep link example:
`/cities?city=mombasa&roadwork=way%2F183669328%4011-15` shows a rejected candidate.
Independent pavement, unbuilt-edge and complete-parent reference controls;
nonphysical reference layers start hidden. No gap bridging, junction fill,
physical bridges, graph/traffic changes or extra buildings/palms.

Two batched pavement meshes, each1,234 vertices/2,856 indices. Optional reference
lines are bounded and resources disposed idempotently on city changes. Missing
renderer/prior context or invalid optional source/frame/policy/partition evidence
hides only this optional layer with a warning, rather than fabricating roads.

Live Chromium34 passes: sectors/inspections, visible independent layers, rejected
candidates, cross-group focus/deep links, default focus, city switching, stable
warmed **1,194 geometries**, mobile layout/no horizontal overflow, seven malformed
manifest variants and three missing-script/context cases. No page/console errors;
prior111/62/182/39/222/2/44 pavement inventories,123 earlier conflicts/5references,
131 palms,3,498 building prisms/4,307 source directed segments, source-city JSON
and driving-world payload all remain unchanged. Desktop long-run, parent/gaps,
rejected-run and mobile screenshots are generated; desktop long-run and mobile
visually inspected. Green source vegetation and flat unknown-elevation city draft
remain explicitly nonsurveyed. Prior construction may visibly meet at source
nodes; no geometric union or engineered/legal turn continuity is inferred.

## Reproduction and artifacts

After normal preparation of existing pinned inputs:

```sh
python tools/build_mombasa_roadwork.py
node tools/review_mombasa_roadwork.js
python -m unittest discover -s tests -p 'test_mombasa_roadwork.py' -v
node tests/mombasa_roadwork_tests.js
# With Playwright, a compatible Chromium and the live native preview:
node tests/construction_batch34_browser_smoke.cjs
```

The local compiler/preflight/tests make no network requests. Ignored artifacts
under `data/generated/construction-batch34/`: preflight, independent geometry
clearances/partition audit, browser audit and screenshots. Track only authored
source selection/compiler/renderer/tests/docs, not raw/generated/cache artifacts.
CI includes the JS geometry suite, Python discovery and normal preview generation.

## Remaining external gates

All276 service references remain untouched; earlier excluded full ways remain
excluded. Current independent source corroboration, physical/legal access,
measured width/grade, incomplete water/coastline/relations and missing physical
bridge decks remain unresolved. No port/ferry/through-road route or complete,
current or legally approved Mombasa road network is claimed. Approved Sameer and
all earlier Nairobi construction are untouched.

## Local regression gates

- **350 Python tests pass**, including five new compiler contracts and optional
  pinned-raw reproduction. Source digest, original-node geometry/tag equality,
  complete views, malformed policy/frame/subset and missing-node cases covered.
- **91 JavaScript suites pass** (split after the first shell time budget; the
  remaining suites completed under a managed process). New source/partition,
  reversal, topology, guard, coherent access/grade/width/area refusal, no-whole-way
  fallback, finite bounded mesh ranges/no gap triangles and disposal tests pass.
- Full native build and **CTest2/2 pass**. Native suite124.499s; Python CTest
 20.428s. The original foreground invocation exceeded its shell time budget;
  the existing children finished successfully, verified from CTest's final log.
- UI production build/typecheck pass; committed UI bundle unchanged. Full offline
  preview preparation and standalone renderer-free preflight pass.
- Earlier **batch33 Chromium passes** on the same build. Batch34 browser checks
  additionally assert all prior construction counts/source-city/driving payloads.
