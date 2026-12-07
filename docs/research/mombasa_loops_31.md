# Mombasa deferred closed-source residential loops — batch 31

Ledger opened 2026-12-04 before implementation. Narrow seam/clearance review of
ways516368609 and642513393 deferred in batch30. Preserve prior inventories,
source-city/graph/driving data, walking geometry, palms and approved Nairobi.

## Evidence and reconnaissance

Reacquired the same raw map only:
https://github.com/Verdshy12/HOOD/blob/f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557/data/routes/mombasa.json

Verified SHA-256
`249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`.
© OpenStreetMap contributors / ODbL-1.0. Third-party historical source; original
snapshot date, current completeness/operation and independent verification
unknown. No new evidence for lane direction, measured widths, access, central
island treatment or bridge/coast/landmark geometry.

Both ways contain 19 distinct source vertices plus the repeated closing source
node, no missing nodes, movement or inferred closure:

- 516368609: highway=residential, junction=roundabout; no name/width/access tags.
- 642513393: highway=residential, surface=paved; no name/width/access tags. Do not
  promote this to a named or legally operating roundabout from its shape alone.

The prior pure `MombasaConstruction.ribbon` helper already uses cyclic adjacent
vertices at closed seams. This pass does not claim to fix broken earlier roads:
it separately validates its closed offsets, then welds the GPU index seam by
reusing the first pair of indices, with no end caps or centre fill. Keep the exact
19-node polygonal source shape; do not fit a circle, smooth the centreline or
invent an island, landscaping, signs, arrows, curbs, pedestrian access or turns.

Initial 5 m pavement + .8 m shoulder-envelope checks found no known source
building or bounded-water conflicts on either loop. Still validate simple/nested
offset rings, nonfolded strips, fixed palm crowns and grade/access/context gates
before constructing either whole loop. Failed geometry or clearance stays a
source reference, not a narrower or relocated replacement.

## Implementation / validation

### Final measured source construction

Both whole loops accepted. **194.908 m** combined original source length,
**zero** withheld loops, new source joins, centre-fill geometry, buildings,
bridge decks, collision or navigation. Earlier batch30 keeps its original
222/123/5 inventory and historical loop-review statuses; the new surfaces are
separate, independently switchable evidence, not duplicate earlier pavement.

| Source way | Source vertices (without repeated closing node) | Source length m | Shoulder-envelope strip m² | Pavement strip m² | Unfilled hole inside shoulders m² |
| --- | ---: | ---: | ---: | ---: | ---: |

| way/516368609 | 19 | 66.108 | 378.193 | 326.028 | 181.439 |
| way/642513393 | 19 | 128.801 | 736.856 | 635.221 | 965.623 |

Areas are projected **illustrative offset geometry**, not surveyed carriageway
or island areas. Both source outlines remain polygonal, not fitted circles.
Default display width 5 m and total shoulder envelope 5.8 m, inherited pure
profile/ribbon math. Do not construe that as measured or uniform real width.
Display shoulder top .235 m / pavement .25 m separate layers only, not elevation.

Independent minimum distances from each complete shoulder strip to known source
obstacles (metres; not surveyed clearances):

| Source way | Known building | Bounded water | Fixed previous palm crown square |
| --- | ---: | ---: | ---: |
| way/516368609 | 6.956 | 1652.581 | 515.695 |
| way/642513393 | 3.983 | 1691.608 | 991.335 |

Required geometric guard gaps: .4 m from known building/bounded-water polygons;
1.5 m beyond prior 4.5 m crown squares. No geometry is moved to create clearance.
Missing access tags never establish public/legal access; both remain unverified.
The source `paved` tag on642513393 is historical/unverified, not current paving
certification. No additional grade/access/width evidence acquired.

### Compiler and closed-strip validation

`data/sources/mombasa_loops.json` pins two IDs/views and the bounded policy.
`tools/build_mombasa_loops.py` composes the prior canonical neighbourhood compiler,
then requires complete closed simple original loops. Raw SHA, local frame,
source nodes/tags, previous selection membership, missing/degenerate nodes and
bounded views are validated. No source polygon closure is inferred or repaired.
Mombasa acquisition and normal/offline preview preparation generate ignored
`data/generated/mombasa-loops.json`. Raw/generated data and local tool caches
remain ignored; no third-party model or texture assets acquired.

`tools/mombasa_loops.js` binds the new records to the fully validated prior
batch30 closed-reference geometry/tags and source frame. It reuses the unchanged
pure cyclic offset/profile helpers and tests source and both offset rings for
simplicity, correct winding, nesting and nonintersection. Strip triangles must
be nondegenerate and consistently oriented; summed triangle area must equal
outer-ring minus inner-ring area. Invalid geometry, unresolved grade/context,
restricted/unknown/conditional access, oversized width, unsupported area tags
or obstacle/crown conflicts withhold the whole loop. No smoothing, fitted circle,
mitre/width squeeze, end cap, disc fill or new approach/junction joins.

Each mesh has **38 shared vertices / 38 triangles / 114 indices**. Every source
centre point is the midpoint of its two original helper offsets. The last quad
wraps its indices to the first pair rather than duplicating seam vertices.
Seam radial edge has two triangle uses; boundaries are exactly two 19-edge
loops. Euler characteristic **0** (annulus), not **1** (filled disc). No triangle
covers the interior-hole sample point. Cyclic starting-node shifts and reversed
source traversal produce the same strip coordinate set and area, rather than
moving or opening the seam.

Four surface meshes (shoulder/pavement for each accepted loop), two optional
original source outlines, two optional nonphysical seam guides. Hole interiors
are left empty: no inferred turf, central island/curb, vegetation, road signs,
markings, junction turns or landscaping. This is a rendering/topology check,
not road design, traffic engineering or a proof of current operation.

### Viewer and fallback

Open **`/cities?city=mombasa&loops=source-roundabout`** or choose
**source-closed-road**. Two source-bound camera views with previous/next controls;
three independent switches for closed pavement, original reference outlines,
and diagnostic seam guides. Outlines/guides start hidden. The seam line is
explicitly nonphysical, not a road marking or object. Only source516368609 is
labelled as source-roundabout-tagged, not an independently verified roundabout.

Default Nkrumah and explicit earlier view deep links still work. Selecting a
view group clears the other focus/feature selectors, not previous geometry.
City switching disposes new resources once. Invalid/missing optional evidence,
renderer or earlier validated context hides only this layer with a warning;
previous available source-city and construction layers/references remain.
Batch30's old review inventory stays intact and is explicitly historical here.

### Validation

- Full Python discovery: **333 tests pass**, including five new contracts and
  optional pinned-raw reproduction. Exact closed nodes/tags, no mutation, missing
  nodes/digest/selection/frame/view failures, open-way rejection and nonsimple
  source-loop rejection tested using synthetic fixtures, not fictional evidence.
- Full JavaScript: **88 suites pass**. New raw SHA/node/tag/coordinate equality,
  positive source holes, welded seam edge multiplicity, annulus Euler topology,
  triangle orientation/area, no centre coverage, cyclic/reversed invariance and
  unchanged previous inputs/inventories pass.
- Every accepted shoulder quad clears all known buildings, bounded water and
  fixed previous palm crowns. Synthetic coherent water/building/crown, unknown
  access, bridge and oversized-width fixtures exercise whole-loop withholding.
  Open/bow-tie/narrow-overwide/nonfinite geometry fails rather than repairing it.
  Finite mesh geometry, deterministic regeneration and idempotent disposal pass.
- Native build and **CTest 2/2 pass**; UI typecheck/production build pass with
  committed bundle unchanged; full offline preview preparation passes.
- Live Chromium batch31 passes: two views, three visibly independent layers,
  seam guides, cross-group focus/deep links, city switching, mobile, invalid
  frame/open/moved source/water and missing-renderer fallback. No page/console
  errors; previous source-city/driving payloads and palms unchanged.
- Warm identical camera/layer sets: **1,144 geometries**, stable across repeated
  tours and city-switch reloads. Earlier inventories remain 111 arterial,
  62 tertiary, 182 named-local, 39 additional unnamed / 19 walking / one footway
  area, and 222 batch30 surfaces, with 131 unchanged artistic palms.
- Desktop source-roundabout, seam-audit and mobile screenshots visually reviewed:
  polygonal source strips with open centres, no gap or centre fill. Geometry
  audit (including independent minimum clearances), browser audit and screenshots
  stay ignored under `data/generated/construction-batch31/`.
- **Earlier Chromium batches30,29,28,27,26 all pass** on the same live build,
  including layer controls, deep links, city switching/disposal, mobile, earlier
  invalid-evidence fallbacks and unchanged source-city/driving payloads.

## Remaining gates

This resolves only the two deferred source-loop strip reviews. Earlier 123
batch30 conflicts, three explicit unknown-access references, other earlier
exclusions and all service-yard/port access remain unresolved; no lower guard
threshold or fictional source relocation. Broader city/coast evidence, complete
water relations, authentic landmarks, physical bridge/stair/ramp elevations,
measured surfaces/widths and legal/current access still require separate
acquisition and review. No new city/driving connections or full shoreline model.
