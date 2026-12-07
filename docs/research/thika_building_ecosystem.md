# Thika building ecosystem — batch 22

Implementation ledger: 2026-12-04. User requested more building varieties and a
finished Thika Superhighway ecosystem. This pass substantially expands scenery;
it must not call a partial, source-limited scene a finished as-built highway.

## Scope recorded before implementation

Eight original fictional typologies: courtyard homes, duplex rows, walkup
apartments, mixed-use blocks, office midrises, workshop sheds, warehouses and
open construction frames. Accompany them with internal garden/forecourt, dry
drain, shade planting and night fixture studies. Do not assign real businesses,
public facilities, occupants, parcels or road access to fictional buildings.

Only five retained Thika source pieces provide context, selected from the earlier
pilot. Source version SHA is pinned to the existing neighborhood road metadata;
this is not new acquisition or a current survey. Up to 160 candidates (16 stations
× two sides × five pieces), 68 × 64 m fictional scene envelopes, offset candidates
110 / 185 m, 3 m known-envelope clearance. Offset fallback relocates only a new
fictional candidate, never an old source road, building or established scenery.
Candidate stations are source-piece distances, not surveyed highway chainage.

Guard against known source buildings, all retained road ribbons (including the
pilot's estimated wider sections), stadium/water/earlier scenery envelopes,
Mwiki source/infill/details/finishing and other new ecosystem ensembles. Withhold
rather than force a site. Unknown land is not proven vacant, legal or buildable.
All new feature geometry must remain within its audited scene envelope. Existing
473 Mwiki buildings, finishing, approved Sameer, weather and driving data stay.

Separate building / grounds / nature / fixture / label layers, master visibility,
per-typology inspection, day/night, source validation and optional-data fallback.
Use spatially bounded instancing, not corridor-wide uncullable detail batches.
No new driving or collision integration.

## Remaining ecosystem work

Actual Allsops walkway/stair plan, current market boundary, surveyed pier style,
full source-plan building census, ramps/grades, service-road roles and driving
connectivity remain unresolved. No randomly placed mainline speed bumps, guessed
historic market stalls or invented civic/medical identities. No new external
research is claimed by an original fictional architectural design pass.

## Inventory and validation

### Constructed inventory

160 bounded ensemble candidates: **153 constructed / 7 withheld**.

| Fictional variety | Ensembles |
| --- | ---: |
| Courtyard homes | 20 |
| Duplex row | 19 |
| Walkup apartments | 19 |
| Mixed-use block | 18 |
| Office midrise | 20 |
| Workshop sheds | 19 |
| Warehouse | 19 |
| Open construction frame | 19 |

309 main solid building volumes plus 19 open frames. The volume count records
main body-generator calls, not every trim/stair-core mesh or real property.
Grounds: 612 garden beds, 612 tree groups, 306 luminaire fixtures and 153 dry-drain
swatches. Forecourt striping is an internal decorative study, not assigned parking,
public access or a road connector. Canopies, shop shutters and doors are not
operational. No completion date or active real construction site is implied.

### Implementation

- `data/sources/thika_ecosystem.json`: bounded original appearance manifest,
  five allowed context IDs, eight types and explicit fictional policy.
- `tools/thika_ecosystem.js`: validation, deterministic candidate layout,
  attempted-offset/withholding audits, per-type counts, eight distinct procedural
  models, grounds/planting/fixture geometry and night response.
- `tools/south_corridor.js`: optional integration after older scenery; builds
  conservative keep-outs from prior source plans, references, decorations,
  stadium/water/runway, Mwiki bodies/street details/piers and both finishing
  audits. Road ribbons honor the wider pilot estimate when present.
- Spatial instancing uses 250 m buckets by layer/material/shape, conservative
  transformed-box bounds and camera/shadow frustum culling. Box, flat-normal
  gabled roof, cylinder and low-poly crown primitives are shared by batches.
  Local feature bounds are checked before instancing. Disposal is idempotent.
- Browser routes serve the optional module, manifest and this ledger. Validation
  rejects source-version metadata mismatch and unbounded plans, retaining older
  scenery with a warning. The pin is the earlier road-source **metadata version**,
  not a new cryptographic digest of current rendered roads or a fresh survey.
- Five new layers (buildings, grounds, nature, fixtures, labels), a master switch,
  eight typology samples and an overview. Camera angles show the illustrated
  frontages rather than the rear faces. Existing views and controls remain.

### Validation actually performed

- `node tests/thika_ecosystem_tests.js`: PASS; all eight varieties present,
  160 bounded candidates, invalid-plan/source-metadata/ambiguous-road rejection,
  independent source/building/road/pilot-width/older-detail/new-site clearance,
  local feature envelopes, finite instancing and conservative bounds, a covering
  blocker fixture, unchanged earlier scene audits/layers/inputs, and disposal.
- All `tests/*_tests.js`: **79 files PASS**. The new ecosystem test was rerun after
  the final front-camera, roof-normal and side-glazing refinements.
- `python -m unittest discover -s tests -p 'test_*.py'`: **281 PASS**.
- CMake preview/native test builds: PASS. Existing compiler warnings remain
  unrelated to this scenery pass; `ctest --test-dir build --output-on-failure`:
  **2/2 PASS**.
- `npm run typecheck`, `npm run build`, unchanged committed UI bundle and
  `git diff --check`: PASS.
- New `tests/construction_batch22_browser_smoke.cjs`: **PASS** on Chromium;
  eight varieties / nine views, five independent layers/master state retention,
  night/rain/mobile, stable warmed allocations, invalid-plan/source-metadata
  fallback, research route, no browser errors and unchanged Sameer/pilot/Mwiki
  finishing and `/world`.
- Courtyard, office and warehouse screenshots visually inspected. Roof normals
  and front-facing sample camera angles were refined afterward. The fresh
  batch22 Chromium rerun passed; updated warehouse, open-frame and office
  screenshots were inspected again.

- Existing `tests/construction_batch20_browser_smoke.cjs`: **PASS** against the
  expanded scene, preserving 15 older finishing views, eight layer controls,
  visibility gating, legacy plans, digest/invalid-data fallback, night/mobile,
  stable warmed allocations, Sameer/pilot/source assets and driving world.

CI's prepared-source construction geometry step now also runs
`tests/thika_ecosystem_tests.js`. Generated map files, screenshots and audit JSON
stay ignored rather than increasing repository size.

### Reproduction

```sh
python3 tools/run_preview.py --prepare-only
node tests/thika_ecosystem_tests.js
# With the corridor server running and Playwright/Chromium installed:
node tests/construction_batch22_browser_smoke.cjs
```

Optional browser overrides: `AURA_ENV_URL`, `AURA_PLAYWRIGHT_MODULE`,
`AURA_CHROMIUM_EXECUTABLE`. The sandbox Chromium uses extracted runtime libraries
via `LD_LIBRARY_PATH`. Evidence stays under ignored
`data/generated/construction-batch22/`: geometry audit, browser audit and
per-typology / night / rain / mobile screenshots.
