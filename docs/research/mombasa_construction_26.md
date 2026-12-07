# Mombasa first construction pass — batch 26

Implementation ledger, 2026-12-04. Starts the accepted Makupa → Island → Nyali
sequence after Nairobi's visual park pass. Nairobi construction and simulation
assets must remain unchanged. This is a source-backed engineering view, not a
claim of current as-built condition or complete coastal coverage.

## Source audit, recorded before implementation

Reacquired only the previously pinned OSM-structured JSON using the existing
SHA-verifying acquisition adapter. Source:
`Verdshy12/HOOD@f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557/data/routes/mombasa.json`,
SHA `249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`.
33,124 nodes / 5,034 ways / 68 relations. Original snapshot date and completeness
remain unknown. © OpenStreetMap contributors / ODbL-1.0. No mirror code/assets
are acquired or executed. Raw inputs and compiled output remain ignored.

The existing city compiler produces 1,119 road ways / 4,307 directed source
segments and 3,498 simple building prisms. Their inferred heights remain marked.
The mirror has 125 trunk/primary/secondary ways suitable for a bounded arterial
review. Bridge road ways include Nyali 26396716 / 69250425 and Makupa 679965354 /
1084695971. Makupa also has a closed `man_made=bridge` footprint, way1451340418.
Nyali relation1085459 is retained as source evidence, not treated as a deck plan.
Source lane/layer/start_date tags do not supply surveyed deck profiles or current
construction/traffic conditions. Internal source topology remains unchanged.

## Construction scope

Extend the existing `/cities?city=mombasa` viewer rather than duplicate a city
or switch the simulation. Retain whole source ways, ordered source node IDs,
coordinates and tags in the new construction payload. Add visual pavement,
shoulder/edge treatment on eligible arterial source alignments with explicitly
estimated widths and a flat display datum. Withhold complete pieces whose
estimated width conflicts with existing building footprints; do not move a
building or trim/rejoin the road. Unknown/elevated/tunnel bridge pieces stay
reference-only. No artificial ramps, piers or sea-spanning ground roads.

Use the closed Makupa footprint as an optional **plan-only outline**, not a
physical deck. Bridge centreline views inspect source alignments with heights
still unresolved. No ocean/creek fill without a complete shoreline polygon;
no ferry-as-road connections or fabricated coastline, port permissions or new
legal navigation. No new source graph links, driving or collision changes.

Add source-backed inspection jumps for Makupa Bridge / Circus, Island streets,
Nyali Bridge / approaches and selected source landmark points (Tusks / Old Town).
Point evidence is not a reconstructed landmark building or an entrance.
Nairobi must retain its own local frame; Mombasa uses [-4.055, 39.668].

## Implementation and measured results

### Measured inventory

| Component | Result |
|---|---:|
| Complete arterial ways retained | 125 |
| Pavement / estimated shoulders / edge treatment | 111 pieces |
| Constructed source-line length (separate carriageways counted separately) | 33,699.900 m |
| Whole pieces withheld at existing building envelopes | 9 |
| Bridge/elevated pieces kept reference-only | 5 |
| New physical bridge decks / supports / ramps | 0 |
| Makupa bridge footprint | 41 distinct vertices + closing point, plan-only |
| Nyali bridge relation | 1085459 / 2 retained across members |
| Landmark points | 3 Tusks nodes + 1 Old Town quarter node |
| Inspection views | 9 |
| Existing city source buildings / directed segments | 3,498 / 4,307, unchanged |
| New source connections / driving or collision geometry | 0 |

The nine withheld ways are 26396713, 26525632, 95855249, 97866901, 639362503,
679213984, 734532813, 734532816 and 734532822. The corresponding source building
IDs and dispositions are recorded in the per-piece audit. These are conflicts
of an **estimated display width**, not a claim that actual roads strike buildings.
Complete source ways remain available as original centrelines and optional gold
reference lines. No source array or approved building was moved.

Grade-only ways: Nyali 26396716 / 69250425, Makupa 679965354 / 1084695971 and
unnamed secondary bridge99696230. Each remains a source reference without an
invented elevated or ground deck. Makupa's outline is optional/nonphysical at a
small annotation offset, not actual sea level or deck height. A `start_date` tag
is copied as evidence, never interpreted as proof of current operation.

### Files and reproduction

- `data/sources/mombasa_construction.json`: explicit bounded road allowlist and
  source-ID-backed view definitions, not fabricated map coordinates.
- `tools/build_mombasa_construction.py`: SHA-checked source compiler preserving
  complete ordered node IDs, source coordinates, source tags, bridge relation and
  footprint. Missing nodes, duplicate elements, open footprints and unacquired
  view anchors fail rather than generating shortcuts or closing polygons.
- Existing `tools/acquire_mombasa_draft.py` now also produces the ignored
  `data/generated/mombasa-construction.json` after successful city compilation.
  No extra launcher command or network dependency. Run
  `python3 tools/run_preview.py --prepare-only --offline --jobs 4` once acquired;
  that exact offline preparation passed after this integration. Alternatively,
  rebuild the optional evidence with `python3 tools/build_mombasa_construction.py`.
- `tools/mombasa_construction.js`: strict Mombasa-frame/source-node/tag validation,
  bounded estimated cross-sections, 0.4 m illustrative building-envelope guard,
  deterministic dispositions, source-reference views and independently disposable
  rendering. Three surfaces per accepted piece: shoulder, edge treatment and
  asphalt. They form no lane graph or traffic permissions. Source-tagged widths,
  if present, remain unverified; otherwise widths are display estimates, including
  3.2 m per numeric lane tag with an 18 m cap. No lane markings imply legal turns.
- Existing `/cities?city=mombasa` UI gains its own optional construction section.
  Default camera: retained Makupa Circus ring. Pavement enabled; plan references
  hidden by default. Nine views, previous/next, independent layer controls and
  evidence readout. `/cities?city=mombasa&construction=nyali-bridge` jumps to a
  particular source-backed view. Main source search and connection inspection
  still operate on the unchanged city payload.
- C++ server adds only three local construction asset/research routes. No changes
  to Nairobi source packs, Nairobi rendering modules, city graph compiler,
  simulation, navigation, weather, source building heights or collision systems.

### Validation completed

- **299 Python tests pass**, including eight new compiler tests (synthetic source
  contracts plus an optional actual raw-data check). Tests need no ignored input
  on a clean checkout; prepared regression verifies actual pinned raw inputs.
- **All 83 JavaScript test files pass**, including raw SHA/node/coordinate/tag/
  bridge-relation/landmark equality; frame/source mismatches; complete source-way
  budgets; 111/9/5 dispositions; building-envelope clearances; identical closed
  ring seam; deterministic input-preserving layout; finite geometry; idempotent
  disposal. Existing city-viewer VM regression now also asserts graceful behavior
  when the optional construction module is unavailable.
- **CTest 2/2 pass**; native preview/all targets build. UI typecheck and production
  build pass; committed UI bundle remains unchanged.
- **Chromium batch26 passes**: nine views and previous/next, visible pavement
  toggle, hidden-by-default reference toggle, bridge-plan and landmark-point
  distinctions, source street search/connection inspector, Mombasa → Nairobi →
  pending Nakuru → Mombasa switching, stable warmed geometry allocations,
  responsive mobile layout, invalid-frame fallback preserving the source city,
  unchanged city payload and unchanged running Nairobi driving world. The same
  browser run opens Nairobi's Sameer view: approved 22 m body / zero shift,
  1,800 new park tree groups and 123 southern ensembles still present.
- Screenshot/audit evidence remains ignored in
  `data/generated/construction-batch26/`. Makupa Circus, Moi Avenue and Nyali
  source-alignment screenshots inspected. No external images/assets were added.

Initial regression exposed a browser-only `window` assumption in the new audit
hook and a stale frame-delayed toggle readout. Fixed with `globalThis`, optional
renderer/module fallback and synchronous layer audit updates; full checks above
were rerun successfully. No failures are being hidden as geographic fallbacks.

### Next batch / unresolved evidence

Continue detailed island street construction and supported landmark research,
then source-backed coastal landscape only where complete water/coast boundaries
can be established. Fort Jesus has not been established in this acquired subset;
no substitute footprint or claimed Fort Jesus model was added. Tusks remain three
separately retained source points, not a fabricated sculpture model. Old Town's
point is not a perimeter or a surveyed townscape.

Nyali and Makupa need independent deck/profile/abutment/approach-height and
shoreline evidence before physical bridges, creek/sea surfaces or drivable
crossings can be certified. Do not add generic piers and label them as-built.
Building heights/facades remain inferred/generic; source extraction date is
unknown. Likoni, Bamburi, the port and full county coverage are not claimed.
Ferries, private port access, turn restrictions and intercity source continuity
remain release gates. Nairobi's previously documented unresolved items remain
pending, not silently completed by moving to the coast.
