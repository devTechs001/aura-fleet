# Mombasa island streets, market plans and bounded water — batch 27

Ledger opened 2026-12-04 before implementation. Continue the accepted first
Mombasa pass without changing Nairobi, the original city payload or batch 26.

## Source findings and scope

Reacquired and SHA-verified the same pinned Mombasa JSON through the existing
adapter; no new external geometry or mirror application code/assets imported.
Source `Verdshy12/HOOD@f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557`,
`data/routes/mombasa.json`, SHA
`249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`.
© OpenStreetMap contributors / ODbL-1.0. Snapshot date unknown; source edit dates
and historical names are not proof of present conditions or operation.

- 71 complete tertiary road ways remain beyond batch26's 125 arterials. Retain
  all nodes/tags/coordinates. Apply the same estimated cross-section convention,
  withhold complete pieces at source building/water conflicts, keep grade/access
  uncertainty reference-only. No road trimming, relocation, joins or drive links.
- Two source building plans are available: MacKinnon Market way114199185 (4
  distinct corners) and Majengo Sokoni (Farmers Market) way549557327 (5 corners).
  Both already exist among the 3,498 city prisms. Add source-plan inspection and
  reference outlines, not duplicate buildings, invented stalls, facades or roof
  architecture. Existing inferred heights remain unchanged and labelled.
- Two **complete simple closed water polygons** are present and pass the existing
  valid_footprint test: Likoni Channel way215553805 (483 distinct vertices,
  approximately 1.921 km²) and Barge Wharf way215553810 (26 vertices, approximately
  0.037 km²). Neither way is used by a supplied relation. Render only these exact
  bounded water plans on an illustrative flat datum, not a reconstructed ocean,
  tidal/elevation model, navigable water body, permission or ferry connection.
- Tudor Creek relation13410119 is missing **27 of 29** way members; Kilindini
  Harbour relation14248642 is missing **3 of 6**. Do not close, extrapolate or fill
  those incomplete relations. Nyali/Makupa waters/decks remain unresolved.
- Fort Jesus is still not established as an acquired source footprint. Tusks
  remain batch26 point references, not a fabricated sculpture model.

Use an independent optional overlay and per-piece audit, clear views/toggles,
strict local-frame/source validation, and disposal on city switch. Every new
surface remains nonphysical, with no navigation/collision integration. No land
infill, speculative palms, survey claims or concealed source gaps.

## Measured output and validation

### Inventory

| Component | Result |
|---|---:|
| Additional complete tertiary ways retained | 71 |
| Additional visual pavement pieces | 62 / 13,434.060 m of source lines |
| Estimated-width building conflicts withheld | 9 |
| Additional grade/access-only pieces | 0 in this selection |
| Existing market plans inspected / new building volumes | 2 / 0 |
| Exact closed water plans | 2 / 483 + 26 distinct vertices |
| Approximate planar water area (not surveyed) | 1,920,586.744 + 37,144.804 m² |
| Incomplete water relations rendered | 0 |
| New inspection views | 9 |
| New physical decks / joins / collision objects | 0 |

Accepted road pieces retain the complete original alignment. Nine withheld way
IDs are 31149541, 98865900, 98865901, 98866609, 99904221, 642092734, 643334096,
643384954 and 679798725. Conflict IDs and cross-section assumptions are recorded
per piece. All current conflicts are with building envelopes. This is an
estimated display-width conflict, **not a claim that the real street hits a
building**. No narrowing, clipping, relocation or source joins hide those gaps.
The water guard is also tested even though it introduces no additional rejection
in this selection. Existing batch26 remains 111 accepted / 9 building conflicts /
5 grade-only source pieces; its geometry, targets and audit are unchanged.

### Implementation

- `data/sources/mombasa_island.json`: explicit 71-way allowlist, exact market and
  water IDs, missing-relation IDs and source-ID-backed view anchors.
- `tools/build_mombasa_island.py`: raw SHA verification; complete ordered node
  IDs, coordinates and tags; simple closed polygon validity; rejection of missing
  nodes and relation-dependent water; full unrendered relation/missing-member
  records. It never assembles missing ways, extrapolates a shoreline or fills a
  convex hull. Water ways used by supplied relations are rejected for separate
  hole/member review instead of being rendered independently.
- Existing Mombasa acquisition now also regenerates the ignored
  `data/generated/mombasa-island.json`. No extra launcher commands or external
  dependencies. **Offline full preview preparation passes** with both coast
  overlays. Standalone reproduction: `python3 tools/build_mombasa_island.py`.
- `tools/mombasa_island.js`: independent optional overlay, strict Mombasa local
  frame/source/node/tag checks against the unchanged city payload, original
  market footprint comparison, disjointness from arterial source IDs and a
  0.4 m illustrative building/water exclusion guard. Uses batch26's pure ribbon
  and cross-section helpers without changing that renderer. Source widths remain
  unverified; absent widths use the same artistic convention (normally 6 m for
  untagged tertiary pieces). Pavement, estimated shoulder and edge treatment are
  three visual surfaces, not surveyed lanes or a new drive network.
- Closed water rings are triangulated inside their original concave boundary.
  Surface Y = -0.2 m is an **annotation/display offset**, not sea level or a tidal
  datum; it creates no physical water, land terrain, collision or navigable route.
  Perimeter lines retain every source vertex. No surrounding ocean fill or land
  polygons are invented. Tudor Creek and Kilindini Harbour remain unrendered.
- Market outlines are nonphysical reference lines on top of the existing
  inferred-height prism (9.6 m + 0.08 m display offset). This is not an acquired
  roof design, measured height, actual facade or stall plan. Existing building
  volumes, source footprints and height-status colors remain unchanged.
- `/cities?city=mombasa` starts on the new Nkrumah street view unless an explicit
  older construction view is requested. `&island=mackinnon` or
  `&island=likoni-water` jumps directly to new evidence. Nine views, previous/next
  and independent streets/water/market/reference toggles. The withheld-road
  references start hidden. City switching disposes the overlay; invalid optional
  input preserves earlier arterial and city construction. The old batch26 browser
  regression now requests its explicit Makupa Circus view rather than relying on
  an outdated default camera; its assertions and inventory remain unchanged.

### Validation completed

- **306 Python tests pass**, including seven new compiler contracts covering
  preservation, SHA/duplicate/missing data, nonlocal coordinates, open polygons,
  wrong street class, relation-dependent water and unacquired view anchors. Real
  source verification is optional when raw cache is absent; synthetic contracts
  run on a clean checkout without generated files.
- **All 84 JavaScript test files pass**. New checks verify raw SHA, exact ordered
  nodes/coordinates/tags and missing relation members; 62/9 dispositions; no
  duplicate market buildings; unchanged source/city/base inputs; disjoint road
  ownership; road-to-building/water clearance; finite geometry; deterministic
  audits; water triangulation area equals the original concave polygon area;
  precisely two water plans and no incomplete-relation geometry; disposal.
- **CTest 2/2 pass** (native suite 103.75 s, Python pipeline 2.07 s). All native
  targets build. UI typecheck/production build pass; committed UI bundle unchanged.
  An aggregate concurrent validation command reached its tool time limit; the
  native checks completed successfully and remaining JavaScript tests were
  resumed as a bounded group, producing the complete 84-file tally above.
- **Chromium batches27 and26 pass**: nine new views, source deep links, visible
  water/street controls, market/reference controls, mutually synchronized view
  selection, city switching, stable warmed geometry allocations, mobile layout,
  invalid-frame/open-water fallback preserving the previous city, unchanged
  source city payload and driving world. Batch26 also verifies prior source
  connection/search behavior and Nairobi Sameer 22 m / zero shift, park detail
  and southern ensembles remain present.
- Evidence is ignored in `data/generated/construction-batch27/`: per-piece
  geometry/browser audits and screenshots. Likoni bounded-water and MacKinnon
  Market screenshots visually inspected. No downloaded media or large generated
  artifacts enter Git.

### Next evidence gates

Continue source-supported island coverage and building detailing only with clear
separation of measured plans from original artistic appearance. Fort Jesus,
authentic Tusks sculpture geometry, current market architecture/operation,
complete Tudor/Kilindini water relations, Nyali/Makupa bridge structures and
verified deck/shore/tidal elevations still need evidence. No claim of complete
Mombasa County, port access, ferry routes or an identical as-built city. Nairobi's
remaining survey/coverage gaps are unchanged and remain documented.
