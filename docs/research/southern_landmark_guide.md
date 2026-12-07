# Landmark-led southern orientation — batch 24

Implementation ledger: 2026-12-04. User asked to use major landmarks as
construction proceeds. Make the existing scenery easier to locate without
turning known place names into fabricated buildings or access routes.

## Scope before implementation

Five selected records from the existing SHA-pinned Angani/OSM mirror:

- Wilson Airport: way/305663625, **published aerodrome point**, not airport
  boundary, terminal, road entrance or a newly acquired way footprint.
- Nairobi National Park: relation/21601065, complete simplified historical
  boundary. A boundary inspection point must not be labelled as a park gate.
- Ongata Rongai: node/44931662, published town reference point.
- Kiserian: node/44989849, published town reference point.
- Ngong: node/44924787, published town reference point. Other similarly named
  towns/villages exist in the same countrywide dataset; select by exact ID,
  expected name and bounds, not a loose name match.

Wilson runway rows 237271 (07/25) and 237272 (14/32) from the already pinned
OurAirports CSV provide endpoint/width **overlay diagrams only**. No airport
buildings, taxiways, operational markings or drivable runway construction.

`data/sources/southern_landmarks.json` retains the five original source features,
two complete CSV rows and per-source SHA/URL/license metadata. This compact
selected evidence pack follows existing source-record conventions; full raw
countrywide datasets remain ignored. Original OSM extraction date is unknown;
OurAirports is a historical pinned database, not a flight chart or real-time
operational status. No new acquisition or fresh site verification is claimed.

## Intended behavior / protections

Add five landmark inspection views and a nearby-landmark readout that updates
when selecting any corridor view. Distances are planar straight-line distances
to published points or to the retained park boundary, not routes or travel times.
No airport/town point should be described as the nearest building or entrance.

Optional reference-only overlays are off by default. Symbols, labels, boundary
and runway diagrams must be visually and verbally distinct from constructed
scenery, and independently switchable. Invalid/missing evidence leaves older
scenery available. Existing source coordinates, buildings, roads, Sameer,
weather, park exclusions and driving world remain unchanged.

Bomas of Kenya, Galleria and Carnivore remain research candidates: this prepared
source set does not establish their point/footprint/entrance. No named structures
or guessed pins are added for them just because they are recognizable names.

## Executed inventory / validation

### Delivered

- **Five source-backed landmark references / five inspection views.**
- **Two Wilson runway row diagrams**, preserving original database endpoints and
  widths (72 ft / 76 ft converted to metres), with no physical pavement, markings,
  airport buildings or connections. These are historical reference diagrams only.
- **20 symbolic line objects**: five circular reference symbols / ten crosshair
  strokes, the complete park boundary and four runway outline/axis objects.
  Five labels say `REFERENCE ONLY`. All are in one independently switchable,
  nonphysical overlay layer, **hidden by default in both the model and browser**.
- A nearby-reference panel updates for every selected construction view. It lists
  up to three prepared references within 15 km, with direct inspection buttons.
  Park distance is to its nearest retained boundary segment, including when a
  query lies inside the park. Town/airport distances are to representative source
  points, never the nearest building, entrance, road or urban boundary.
- Source-only previous/next inspection controls, explicit park-not-gate and
  airport-not-terminal language, and safe invalid/missing-data fallback.

### Implementation / integrity

`tools/landmark_guide.js` validates bounded identities, names, geographic bounds,
coordinate frame, source-version metadata, complete park ring and two bounded
Wilson rows. Degenerate boundary edges / runway endpoints are rejected before
scene creation so optional bad evidence cannot blank older scenery. It projects
retained coordinates, computes planar nearest-reference results and draws only
symbolic overlays. No new solid structures or source-road changes.

The scene integration adds a single guide layer and five targets after prior
construction. `focus()` updates the nearby panel without changing any existing
building, road, source audit, park exclusion, weather, collision or `/world`.
Shared geometry/material/texture disposal remains idempotent. Renderer allocation
counts stay stable after repeated warmed tours.

The compact source pack retains original source features and complete selected
CSV rows. JavaScript geometry tests read the actual pinned raw sources, verify
all four file SHA-256 digests, and compare every selected record/row exactly.
Browser validation checks the known metadata and bounded records; it does **not**
claim cryptographic attestation of arbitrary user-modified browser JSON. Original
major-feature extraction date remains unknown. Point geometry in the lossy mirror
is representative even when its original OSM ID names a way.

### Validation executed

- `node tests/landmark_guide_tests.js`: **PASS**. Exact raw feature/CSV-row
  retention and SHA checks; correct exact-ID place selection; invalid identity,
  source metadata, coordinates, frame, park closure/degenerate edge and runway
  rejection; point/boundary distance tests, inside-park boundary distance and
  15 km limit; nonphysical line geometry; overlays off by default; all previous
  targets/layers/audits/inputs preserved; finite geometry and disposal.
- Every `tests/*_tests.js`: **81 files PASS**.
- Python discovery: **287 tests PASS**.
- Preview build and native CTest: **2/2 PASS**.
- UI typecheck/build, committed UI-bundle cleanliness and `git diff --check`:
  **PASS**.
- `tests/construction_batch24_browser_smoke.cjs`: **Chromium PASS**. Five views,
  live nearby readout/jumps, off-by-default overlay with visible pixel difference
  when enabled, Wilson diagrams, park-not-gate labeling, previous/next behavior,
  warmed allocation stability, night/mobile, source-metadata fallback and a
  degenerate-boundary fallback fixture; southern/Thika/Mwiki/Sameer retained,
  `/world` unchanged and no browser errors. A final rerun passed after adding the
  degenerate-source check.
- `tests/construction_batch23_browser_smoke.cjs`: **Chromium PASS** against the
  landmark-enabled scene, preserving three southern areas / 14 views / six layer
  controls, source-plan deduplication, Lang’ata gap, night/rain/mobile, warmed
  allocation stability, missing-park/source fallback and earlier assets.
- Wilson overlay and nearby-Magadi screenshots visually inspected. The nearby
  readout clearly distinguishes straight-line point vs boundary distances.

CI's prepared-source geometry step runs the landmark test alongside the prior
construction tests. Full raw sources and browser evidence remain ignored; only
compact selected source records, code, tests and documentation are versioned.
Reproduce after preparing the pinned source inputs:

```sh
python3 tools/run_preview.py --prepare-only
node tests/landmark_guide_tests.js
# With the preview and Playwright/Chromium available:
node tests/construction_batch24_browser_smoke.cjs
```

Browser path/URL overrides are the same as earlier construction tests:
`AURA_PLAYWRIGHT_MODULE`, `AURA_CHROMIUM_EXECUTABLE`, `AURA_ENV_URL` and, for this
sandbox Chromium, extracted libraries via `LD_LIBRARY_PATH`. Screenshots and
browser audit stay under ignored `data/generated/construction-batch24/`.

## Approach for subsequent construction

1. Start from a recognizable landmark whose point/outline is supported by the
   prepared evidence. Select by exact ID, not approximate place-name matching.
2. Keep its positional evidence separate from appearance, footprint, entrance and
   access evidence. A known point does not justify fabricating the rest.
3. Orient retained road pieces and inspection views around that context before
   adding separately labelled artistic scenery. Never move approved/source assets
   merely to fit an invented context model.
4. Leave missing major landmarks as documented research candidates; record the
   actual source, verification limits, construction inventory and executed checks
   with each pass. No implied road routes, gates or complete-as-built claim.
