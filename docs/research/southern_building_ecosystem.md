# Southern Bypass / Lang’ata / Magadi scenery — batch 23

Implementation ledger: 2026-12-04. User requested a construction pass for these
three areas. Preserve the uncommitted Thika batch22 pass on the current branch.

## Evidence and scope recorded before implementation

Existing pinned major-road mirror: `kenya_major_roads_mirror.json`, source SHA
`9fe8fb27ea85e289d713f0a9bab0e089a7da4be4e5b3f70fbf7c6e23754fa037`.
Southern Bypass and Magadi have substantial retained source pieces already
constructed by older passes. They are context, not duplicated road surfaces.

**Lang’ata gap:** that mirror contains only way/655547452 (about 6.48 m) and
way/658273333 (about 3.52 m) named Langata Road. These fragments must not be
extended, joined or presented as the full Lang’ata alignment. No sampled highway
line establishes lanes, road access, bridge profiles or permitted turns.

The existing pinned high-rise-biased building cache contains complete plans for
way/1316210471 (source-tagged Checkper Apartments Langata, 11 levels) and
way/1316213969 (source-tagged Seefar Apartments, 13 levels). Retain exact ordered
source nodes/coordinates/tags, not hand-redrawn rectangles. Heights at 3.2 m per
source level and facades remain artistic; names are historical source tags, not
newly verified occupancy. Existing source building cache SHA:
`1bc2e818d0c4fcfcb1353c3b33317fedecab9f60aa1b2e0bf2cc7148b71735c9`.
The cache retains Overpass-base timestamp `2026-10-25T14:30:06Z`; this is
not each way's edit timestamp or fresh occupancy verification. The simplified
major-road mirror's original extraction date remains unknown.

Use the earlier retained Nairobi National Park footprint as a **whole exclusion
polygon**, not just a fence strip. Withhold new development within or within 10 m
of the simplified historical boundary. That is a conservative scene rule, not a
surveyed legal setback. Park source SHA:
`0ad4768393453b257f7b7a20ed9730820d58d3812c4280698c70e684726f396a`.

## Intended implementation

- Bounded, separately auditable source-plan construction and original fictional
  ensembles: courtyard homes, duplexes, walkups, mixed-use blocks, offices,
  workshops, warehouses and open frames as appropriate to each area study.
- Candidate footprints have no real parcel/occupancy/business/access claim.
  Sparse map coverage is not vacant or developable land. No named civic, medical,
  commercial or park-access facility is invented.
- Check existing roads/buildings/references, protected area, water/runway,
  Mwiki/Thika scenery and new ensembles. Withhold conflicts, never move old assets.
- Reuse the tested spatial architectural renderer, keeping Thika behavior and
  inventory unchanged. Add separate southern layers, views, master switch,
  provenance/fallback handling and source-plan inspections.
- Preserve Sameer, weather, collision and driving world. No new road joins,
  guessed bumps, national-park entrances or extension of the Lang’ata fragments.

## Measured inventory / validation

### Delivered inventory

148 candidates: **123 fictional ensembles constructed / 25 withheld**.

| Area study | Constructed | Withheld |
| --- | ---: | ---: |
| Southern Bypass | 62 | 10 |
| Lang’ata fragment context (not a full neighborhood reconstruction) | 1 | 3 |
| Magadi Road corridor | 60 | 12 |

Typology totals: 13 courtyard-home ensembles, 10 duplex rows, 13 walkups,
12 mixed-use blocks, 15 office midrises, 29 workshop groups, 16 warehouses and
15 open construction frames. Main body-generator count: **250 solid volumes +
15 frames**, excluding trim, stair cores and source buildings. Internal grounds:
**492 trees / 492 garden beds, 246 night fixtures and 123 dry-drain swatches**.
None of these is a public utility, legal parking allocation or real occupancy.

23 withheld candidates have final-attempt conflict `relation/21601065` (whole
National Park exclusion); the other two conflict with earlier new ensembles.
Every attempt records offset and conflict ID; no old geometry moves. The park
polygon is a simplified historical source boundary, not a cadastral/legal survey.

Source plans: **one new retained-footprint model**, way/1316210471, source-tagged
Checkper Apartments Langata, 11 source levels × artistic 3.2 m = 35.2 m; **one
already-existing source plan**, way/1316213969, source-tagged Seefar Apartments,
13 source levels × 3.2 m = 41.6 m. Seefar is not duplicated or moved. Its geometry
remains in the earlier owning layer, so the new southern source-layer switch
controls the new Checkper model only. Both have source-plan inspection views.
Neither model is an acquired facade/interior reconstruction or fresh name check.

### Implementation and provenance

- `data/sources/southern_ecosystem.json`: bounded area/road/type selection,
  source building IDs and raw-source SHA pins, appearance parameters and policy.
- `tools/build_southern_ecosystem.py`: verifies pinned raw road/building input
  digests; uses the existing source-preserving approach compiler for eight already
  displayed roads. Retains exact source building nodes, closed lat/lon geometry,
  tags, 11/13 levels and estimated height, plus the cached Overpass-base timestamp.
  It requires the earlier full park exclusion and consistent coordinate frame.
- Prepared context is ignored `data/generated/nairobi-southern-ecosystem.json`.
  `tools/run_preview.py` compiles it **after** landscape and ordered-road inputs,
  including offline preparation. No new map download is needed for this pass.
- `tools/southern_ecosystem.js`: validates context IDs/coordinates against earlier
  source pieces, validates complete source plans and whole-park availability,
  audits source rendering/deduplication separately from fictional candidates,
  tests road/old-scene/new-site clearances, then delegates architectural rendering.
- `tools/thika_ecosystem.js` now exposes the shared spatial renderer separately
  from its original validated layout. Layer/target prefixes and titles are area
  scoped; original Thika inventory, target IDs and layers remain. No copy of a
  long rendering implementation is maintained for the new area.
- Integration retains prior source plans, references, stadium/water/runway,
  ordered decorations, Mwiki/finishing and Thika ensemble envelopes. All source
  road points are unchanged; this pass **does not add duplicate road surfaces**.
- New six-layer group: source plans, fictional buildings, grounds, nature,
  fixtures, labels. A master switch preserves individual checkbox choices.
  Eight typology samples + overview + three area views + two source-plan views
  = **14 inspection views**. Day/night/rain/mobile and safe optional-data fallback.
- Browser source-version checks compare the pinned metadata and retained points;
  raw cryptographic verification is performed by the preparation compiler.
  This is not a claim of a new current survey or cryptographic attestation of
  arbitrary browser-modified data.

### Validation actually executed

- Offline `python3 tools/run_preview.py --prepare-only --offline --jobs 4`: PASS,
  including regeneration of all existing scenery and the new context.
- `python -m unittest discover -s tests -p 'test_*.py'`: **287 PASS**, including six
  new offline synthetic compiler tests: source/closure preservation, no mutation,
  tiny Lang’ata fragments, digest mismatch, missing/repeated/incomplete plans,
  whole-park/frame requirements and missing/changed road selection. Launcher
  tests now assert the new compiler runs after ordered/landscape preparation.
- All `tests/*_tests.js`: **80 files PASS**. The new southern suite checks known
  plans/roads/new-site separation independently, full-park clearance including a
  containment fixture, source-plan dedup/zero shift, no Lang’ata extension,
  individual feature bounds, finite instancing and conservative batch bounds,
  bounded-plan/context validation, covering-blocker fixture, old Thika/Mwiki/
  Sameer scene audits and source arrays unchanged, and idempotent disposal.
- CMake preview build and native `ctest --test-dir build --output-on-failure`:
  **2/2 PASS**. UI typecheck/build, unchanged committed UI bundle and
  `git diff --check`: PASS.
- `tests/construction_batch23_browser_smoke.cjs`: **Chromium PASS**. Three areas /
  14 views, six independent layers/master choice retention, exact source-plan
  dispositions and visible Lang’ata gap, night/rain/mobile, stable warmed
  allocations, missing-whole-park and source-metadata fallback, retained older
  Thika/Mwiki/Sameer/pilot and identical driving `/world`, no browser errors.
- `tests/construction_batch22_browser_smoke.cjs`: **Chromium PASS** after renderer
  reuse, retaining eight Thika types / nine views, five layers/master,
  night/rain/mobile, warmed allocation stability, fallbacks and earlier assets.
- Visually inspected fresh Southern Bypass / Magadi area screenshots and the new
  source-plan apartment screenshot. These demonstrate procedural appearance,
  not real-world architectural fidelity.

CI's prepared-source geometry step includes both new ecosystem tests; ignored
raw/generated files and screenshots remain out of Git. Reproduce with:

```sh
python3 tools/run_preview.py --prepare-only
node tests/thika_ecosystem_tests.js
node tests/southern_ecosystem_tests.js
# With the preview and Playwright/Chromium available:
node tests/construction_batch23_browser_smoke.cjs
```

Browser overrides: `AURA_ENV_URL`, `AURA_PLAYWRIGHT_MODULE`,
`AURA_CHROMIUM_EXECUTABLE`; sandbox Chromium also uses its extracted libraries
via `LD_LIBRARY_PATH`. Geometry/browser audits and screenshots remain under
ignored `data/generated/construction-batch23/`.

### Still missing

Full Lang’ata alignment and local street grid, broader low-rise source footprints,
current survey/occupancy/facades, Magadi/Bypass grade and interchange details,
service-road roles, source-proven ramps/entrances and new drivable connectivity.
National Park gates/roads, speed bumps and parcel boundaries are not guessed.
These are partial source studies with artistic scenery, not completed suburbs.
