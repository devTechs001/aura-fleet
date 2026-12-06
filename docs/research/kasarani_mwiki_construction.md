# Batch 19 — Kasarani–Mwiki construction and Thika supports

Research / implementation: 2026-12-04. This is a scenery study, not surveyed engineering or a new driving network. Sameer and earlier source files are unchanged.

## Evidence acquired

Compact normalized OSM records: `data/sources/thika_mwiki_expansion.json`, © OpenStreetMap contributors, ODbL 1.0. Coordinates are latitude/longitude, projected with the existing corridor frame. Way IDs, versions, timestamps, ordered node IDs and API URLs are retained. These are selected records, **not a complete building census**.

Six Kasarani Mwiki Road ways: 515100445 v6 (roundabout exit), 986594310 v6, 25786712 v45, 1107999679 v8, 25786642 v47, 1107999678 v12. The last ends at node 10862274342 near -1.2322444, 36.9267512; no continuation to Njiru is inferred. Shared endpoint IDs establish horizontal continuity, not traffic permission or grade. No centre lane paint where `lane_markings=no`. Width and elevation are authored display estimates.

Thirteen selected building plans near ICIPE/Kasarani: way/308236928, 1063528818, 1063528819, 1063528820, 1066013777, 1066013782–3784, 1066013786–3788, 1066013790, 1318780936. Source footprints, including concavities, retained; anonymous buildings are not assigned business names. Only 1318780936 has a retained nine-level tag; metres/storey and all other heights/facades are estimates. Query used: https://www.openstreetmap.org/api/0.6/map.json?bbox=36.8947,-1.2205,36.8955,-1.2198 . Ways' timestamps differ from node timestamps: a node can be moved after its way was last edited. These are current API node coordinates, not historical snapshots reconstructed at the way timestamp.

## Visual / news references

- https://citizen.digital/article/ongoing-renovations-on-kasarani-mwiki-road-leave-more-unanswered-questions-n387750 — reported 1.5 m cabro cycle track / 2 m footpath, lighting and bollards in a limited NMT project. These dimensions inform a **design-study strip**, not a claim that work is completed throughout Mwiki. Describes poor carriageway and drainage conditions. Do not render the whole route as an officially completed upgrade.
- https://peopledaily.digital/news/ntsa-arrests-over-50-pedestrians-for-dodging-allsops-footbridge — named Allsops photo: grey arched steel through-truss, diagonal bracing and lattice support towers.
- https://mjengohub.co.ke/articles/news/design-complexity-at-all-soaps-footbridge-driving-pedestrians-back-onto-the-highway — additional photos show multiple spans and sloping approaches. Used for visual vocabulary only, not dimensions or full plan. Images are not embedded or copied into the delivered scene.
- https://peopledaily.digital/news/kenha-demolishes-kiosks-and-illegal-structures-at-roysambu-roundabout — March 2026 clearance by Kenya Power wall / Shell / Kamiti exit. Historic kiosks must not be labelled as a verified current Roysambu market.

Searches for Roysambu pier photos yielded unrelated foreign structures, landscaping images, or Survey Junction photos; **none establishes the Roysambu pier cross-section**. Generic concrete columns/caps below retained decks are explicitly authored estimates, not a researched as-built match. Foundations and engineering clearances are unknown.

## Boundaries / incomplete requests

- Bulk corridor infill is deterministic **FICTIONAL MASSING**, separately switchable from acquired building plans. It does not represent every existing building or parcel. It is suppressed against known road/building/water/stadium constraints, not unknown real-world objects.
- Actual Allsops footbridge footprint/stair network has not been acquired. The upgraded photo-informed model remains in a separate **UNPLACED** bay; do not move it onto the interchange from photos alone. Nearby OSM road/fence/service-road geometry is not pedestrian bridge evidence.
- Roysambu market's current boundary remains unverified; an inspection target explains the omission instead of fabricating a current market on cleared roadside reserve.
- No geolocated speed-bump evidence acquired. No bumps are placed on Thika main carriageways or randomly across Kasarani–Mwiki. Street fixtures, drains and planting are estimated decorative candidates, withheld at known conflicts; drains are dry visual channels, not a hydraulic model. Lighting fixtures are visual, not road illumination certification.
- No source footprints, approved Sameer appearance, weather logic, earlier pilot decisions, collision or driving topology are changed.

## Implementation / validation log

Acquisition and evidence ledger written before scene integration. See the final validation entry below for commands and actual results; earlier-batch test totals are not new validation.

### Completed construction inventory

- 6 road ways / 134 segments / 4,635 m (length rounded down to metres), all
  constructed on retained coordinates; no source plan shifts or guessed lane paint.
- 13 acquired building plans constructed, no duplicates of earlier IDs.
- 488 fictional infill candidates: 473 built / 15 withheld at known constraints.
  Five shared, metre-scaled instanced facade materials, roofs and water-tank masses.
- 36 generic pier-assembly candidates: 31 built / 5 withheld. Each built assembly
  has two columns and a cap, with the cap top meeting the earlier estimated deck
  underside. Its cross-section/stationing is NOT verified site evidence. The
  independent support switch is gated by the earlier upper-deck visibility switch.
- 1,478 detail candidates: 1,384 built / 94 withheld. Built: 359 footpath swatches,
  385 cycle-track swatches, 385 dry-drain swatches, 127 trees and 128 luminaire
  fixtures. Swatches are intermittent design illustrations, not continuous
  surveyed sidewalks or completed NMT works. Adjacent strips use a smaller
  internal separation guard than buildings/roads; otherwise their intended
  parallel layout would incorrectly suppress the cycle track.
- Photo-informed **UNPLACED** two-span steel diagram, separate from the old
  generic explainer. Arched longitudinal chords, diagonals, cross-braced towers,
  deck panels and two illustrative stair flights. No photo textures embedded.
- 26 inspection targets / 7 independently switchable new layers, an optional-data
  warning/fallback, explicit unresolved-market target and night fixture response.

### Validation actually run

- `python -m unittest discover -s tests -p 'test_*.py'`: **281 PASS**.
- Every `tests/*_tests.js`: **42 files PASS**, including new
  `thika_mwiki_tests.js` (rerun after the final detail-spacing correction).
- CMake preview build PASS. CTest initially could not run `aura_all_tests` because
  this restored workspace had only built the preview target. Built `aura_tests`,
  then reran CTest: **2/2 PASS**, not an ignored test failure.
- `npm run typecheck`, `npm run build`, unchanged committed UI bundle: PASS.
- Chromium `construction_batch19_browser_smoke.cjs`: PASS after final correction.
  Checks all 26 target views, seven layer switches, pier/deck gating, fictional
  infill toggle, unplaced/market warnings, night/mobile/invalid-data fallback,
  stable warmed GPU allocations, Sameer, pilot and unchanged `/world` payload.
- Chromium batch18 regression: PASS. All earlier layer audits and source inputs
  are preserved by the new module's integration test. Unit tests independently
  check infill/source-plan separation, detail separation and pier exclusion from
  lower-ring/approach road envelopes; finite geometry and idempotent disposal.
- Screenshots and machine audits: ignored local `data/generated/construction-batch19/`.
  Visually reviewed acquired-building, corridor overview, steel-model and
  side-on pier views. Browser dependencies remain in ignored `.cache/browser/`.
- `git diff --check`: PASS. No driving data, weather implementation or earlier
  normalized source file edited.

Normalized-source SHA-256:
`01c345fa63fbd48c63e1b2bd4de575d13508a9d4b18fa2a59325aec9eecb4bbb`.

This batch is intentionally **partial fulfilment** of the real-world reconstruction
request: the current market, actual pedestrian network, verified pier style,
remaining buildings and surveyed street installations still require evidence.
