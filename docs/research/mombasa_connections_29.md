# Mombasa pedestrian geometry and bounded local gaps — batch 29

Ledger opened 2026-12-04 before implementation, on the branch based on merged
batch27/28. Preserve earlier source-city payloads, construction, parks/palms,
approved Nairobi designs and driving data.

## Acquisition and source audit

Reacquired the same pinned raw map only, not mirror code or assets:
https://github.com/Verdshy12/HOOD/blob/f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557/data/routes/mombasa.json

SHA-256 `249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`
verified. © OpenStreetMap contributors, ODbL-1.0. Third-party historical mirror;
original extraction date, present completeness and independent geographic
verification remain unknown. No new evidence of current operation/access.

Raw highway audit: 397 unnamed residential ways remain after batch28 (615 total
residential minus 218 named); all four living streets were named. Select only
**47 complete unnamed residential ways** wholly inside the union of four
explicit local-frame review boxes (metres east/north from [-4.055,39.668]):

| Review box | Bounds xmin/ymin/xmax/ymax | Whole ways (overlap allowed) |
| --- | --- | ---: |
| Old Town review | 500 / -1200 / 1400 / -100 | 17 |
| Market vicinity review | 0 / -850 / 1000 / 100 | 26 |
| Uhuru vicinity review | -550 / -1000 / 50 / -300 | 12 |
| Mapped park vicinity review | -850 / -550 / -450 / -150 | 2 |

These are selection envelopes, not administrative boundaries or invented roads.
Union/deduplicate by source way ID; never clip, move, join or fabricate names.
350 other unnamed residential ways and all service roads stay outside this pass.

Audit **all 36 source pedestrian-class ways**: 16 path, 16 footway, two pedestrian,
two steps. They are not all park/market connections. None belongs to a supplied
relation. One footway is a closed `area=yes` ring (186953201): retain as an exact
simple polygon, not a centreline ribbon. Three ways carry bridge/layer tags:
593766006, 1451343028 and the source-tagged floating bridge 901873627. Steps
1451343026/1451343030 have no elevations; 1556766511 has incline=up. These must
stay references without guessed bridge profiles, stairs or ramp grades. Shared
source nodes with grade-unresolved ways also require conservative review rather
than flattening connected approaches.

## Implementation rules

Independent optional overlay, strict digest/frame/selection validation, whole-way
building/bounded-water exclusions and explicit road/walking/area/reference layer
controls. Unknown surfaces/widths are estimated cross-sections, not guaranteed
paving, accessibility or public access. No stairs/rails/ramps without elevations.
Missing pedestrian or road links remain gaps. Exact source-node memberships may
be shown for inspection only: no legal routing, source graph edits, pedestrian
simulation, collision, ferry navigation or auto-connect proximity snapping.

The batch28 palm guard already includes every raw source highway. Keep the new
walking envelopes inside its 3 m guard width and new local roads at the existing
5 m default plus .8 m shoulder envelope. If source widths exceed those guards,
withhold pending vegetation coordination; do not silently move existing palms.

## Implementation inventory and validation

### Final measured inventory

- **39 whole unnamed street pieces**, **3,601.222 m** of retained source lines.
  **Eight** of the 47 selected roads are withheld for estimated-envelope/building
  conflicts, not moved or clipped. The other 350 unnamed roads remain outside
  the review boxes/pass. No invented street names.
- **19 walking lines**, **1,757.774 m** of source geometry, and **one exact footway
  area**, way186953201, **264.251 m²**. The area uses the source closed ring and
  area-preserving triangulation, never a road ribbon or convex-hull fill.
- **Four walking pieces** withheld for known building-envelope conflicts.
  **Six** grade-tagged walking ways and **six** directly shared grade-context
  approaches remain references. No decks, stairs, ramps or handrails added.
- Total **24 reference/withheld pieces**: 12 footprint conflicts + 6 grades +
  6 grade-context references. All actual footprint conflicts are buildings;
  the same guard also rejects bounded water and existing artistic palm crowns.
- **83 source-way inspections**, with **171 shared-node memberships over 137
  distinct source node IDs**. These are raw source memberships (including
  interior nodes), not junction engineering, crossing approval or route links.
  Equal/nearby coordinates with different node IDs are never connected.
- **0** new buildings, source connections, bridge decks, stairs, collision or
  navigation links. Earlier 111 arterial / 62 tertiary / 182 named-local surfaces,
  24 green plans, 131 fixed artistic palms and both water polygons unchanged.

### Whole-piece conflict audit

These are rendering exclusions at illustrative widths, **not claims the real
streets or footpaths collide with buildings**. The exact original source line
is retained as a normally hidden reference.

| Source way | Class | Conflicting known source building |
| --- | --- | --- |

| way/31149517 | residential | way/1574749328 |
| way/99394513 | residential | way/556259469 |
| way/99394521 | residential | way/543451550 |
| way/99398726 | residential | way/263829122 |
| way/99904241 | residential | way/1240093878 |
| way/186952631 | residential | way/543451527 |
| way/367663510 | residential | way/1004087541 |
| way/680265416 | residential | way/1315349539 |
| way/114199197 | path | way/1574746136 |
| way/607599996 | path | way/607599133 |
| way/1526411139 | footway | way/634787401 |
| way/1567640983 | footway | way/1567640984 |

### Grade/reference audit

Shared-node context is deliberately conservative: a touching source way does
not prove the whole approach is elevated, but this extract cannot establish
where a bridge landing/stair or ground profile begins. Withhold it rather than
flattening or inventing that profile. Review each separately with elevation
and independent current evidence before physical reconstruction.

| Source way | Reference reason | Direct shared grade-context IDs |
| --- | --- | --- |
| way/593766005 | shared-grade-context | way/593766006 |
| way/593766006 | grade-unresolved | none |
| way/901873627 | grade-unresolved | none |
| way/908723965 | shared-grade-context | way/901873627 |
| way/1451343025 | shared-grade-context | way/1451343026 |
| way/1451343026 | grade-unresolved | way/1451343028 |
| way/1451343027 | shared-grade-context | way/1451343026, way/1451343028 |
| way/1451343028 | grade-unresolved | way/1451343026, way/1451343030 |
| way/1451343029 | shared-grade-context | way/1451343028, way/1451343030 |
| way/1451343030 | grade-unresolved | way/1451343028 |
| way/1451343031 | shared-grade-context | way/1451343030 |
| way/1556766511 | grade-unresolved | none |

### Implementation and presentation

`data/sources/mombasa_connections.json` stores explicit selections, four review
boxes, ten source-bounds cameras and the policy. The compiler
`tools/build_mombasa_connections.py` checks digest, complete source nodes, local
frame, whole-box road selection, source classes and a complete simple footway
area without relation membership. Source-node memberships and grade context
are derived from every raw highway way; no proximity joins or node rewrites.
Mombasa acquisition regenerates ignored `data/generated/mombasa-connections.json`
and normal/offline preview preparation includes it. No raw or generated datasets
or screenshots added to Git.

`tools/mombasa_connections.js` validates isolated source/frame context and uses
pure earlier projection/ribbon/profile/polygon-distance helpers without changing
those inventories. Whole new envelopes need .4 m separation from known source
building prisms and the two bounded water polygons; 1.5 m from the fixed batch28
4.5 m crown squares. All existing palms remain byte-for-byte identical in layout.
Default local roads are 5 m plus .8 m shoulders; walking ribbons 1.8 m within a
2.2 m guard envelope. Bounded source width tags stay unverified; over-budget
widths require separate guard review instead of squeezing widths or moving trees.
Access/private/conditional tags, grades and directly shared grade context are
conservative reference-only gates. Missing access tags **never** establish public
access or accessibility. Surface colours are illustrative, not source paving
certification. Display offsets (.19 m streets, .185 m walking, .05 m area) are
layer separation only, not surveyed ground elevation.

Open **`/cities?city=mombasa&connections=mapped-park-paths`**. Ten views and four
independent layers: new unnamed streets, walking ribbons, exact footway area,
and withheld references. Default reference visibility is off; choosing a
bridge/grade-reference view or a withheld feature reveals source lines only.
Existing default Nkrumah and explicit batch26/27/28 deep links still work.

The feature selector lists every selected source ID, class and status. Inspection
reports original shared node IDs/other-way memberships, grade context, width
status and unverified access. No legal-route or walking simulator UI is added.
Selecting another construction view clears the current focus, not the geometry.
Missing/invalid optional evidence or missing previous planting context hides only
batch29 and explains the fallback; prior city and available overlays stay usable.
Disposal is idempotent and releases geometries/materials on city switch.

### Completed validation

- **321 Python tests pass**, including eight new compiler contracts: exact
  reproduction/no mutation, SHA/duplicate/missing/nonlocal/degenerate rejection,
  correct classes and review envelopes, complete area/no unreviewed relation
  holes, bounded views, exact-node membership and grade-context derivation.
- **86 JavaScript suites pass**, including independent raw SHA/node/tag/coordinate
  equality, recomputed selection and junction membership, no proximity snapping,
  stable 39/19/1/24 inventory, all accepted envelope clearances and area-preserving
  triangulation. Explicit synthetic water, existing-crown, private/conditional
  access and oversized-width fixtures exercise gates not hit by actual data.
  Deterministic output, unchanged prior inputs, finite geometry and idempotent
  resource disposal pass.
- Native build and **CTest 2/2 pass**; UI typecheck/production build pass with
  unchanged committed bundle; full offline preparation passes.
- **Live Chromium batches29,28,27,26 all pass.** Ten new views, 83 inspection
  options, four visible independent layers, reference auto-reveal, cross-group
  selection, deep links, mobile and city switching tested. Invalid frame/open
  area/foreign junction and missing renderer preserve earlier overlays.
- Warm identical visible/hidden layer sets before measuring lazy GPU allocations:
  **1,132 geometries**, stable across repeated tours and city-switch reloads.
  No browser page/console errors. Source-city and driving-world payloads, earlier
  construction inventories and artistic palm positions unchanged.
- Desktop mapped-park/area-inspection and floating-reference screenshots visually
  reviewed: exact small area and source paths visible, no physical bridge deck
  crossing the retained water plan. Detailed geometry/browser audits and
  screenshots stay ignored in `data/generated/construction-batch29/`.

## Remaining gates

350 other unnamed streets, service yards/port access, missing pedestrian ways,
measured widths/surfaces, ramp/stair/bridge elevations, authentic landmarks,
physical coast/tide geometry and all-county coverage remain outside this pass.
Tudor Creek/Kilindini incomplete relations stay unfilled. No current access,
legal walking/driving or continuous ferry/bridge operation is established.
The next construction scope still needs an explicit source audit; names, tag
presence, shared nodes and edit timestamps alone cannot settle those gaps.
