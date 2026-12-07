# Mombasa short source links — batch 33

Ledger opened 2026-12-04 on the branch based on merged PR95. Recreate the prior
uncommitted preflight rather than assuming files or generated evidence survived.
Status: implementation, local geometry/native/UI checks and the complete
Mombasa browser regression sweep are complete. Ready for review with CI enabled.
This is not road engineering, a surveyed width or current/legal-access approval.

## Evidence and scope

Reuse only the pinned historical source map:
https://github.com/Verdshy12/HOOD/blob/f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557/data/routes/mombasa.json

SHA-256 `249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`.
© OpenStreetMap contributors / ODbL-1.0. Third-party mirror; current completeness,
original extraction date and independent verification unknown. No new external
code/assets or evidence of public/legal access, widths, grades or operation.

Exactly44 link-class ways from batch32's complete remaining-source partition:
16 trunk_link,15 secondary_link,13 tertiary_link. Earlier851-source selections
and the276 service ways remain unchanged. No service road is surfaced here.
Source-city graph/driving, palms, walking, earlier construction/exclusions and
approved Nairobi/Sameer must be preserved. No inferred legal turns, approach
widening, junction fills, central islands, landscaping, curbs, arrows or signs.

Trial hypothesis inherited from the preliminary probe:6m pavement plus .4m
shoulder per side,6.8m envelope. Estimated illustrative width, not measured lane
count, road reserve or physical roadway approval. Keep all source vertices,
coordinates/tags and display alignment. Known building/water gaps .4m; artistic
palm crown-square gap1.5m. Never squeeze widths or move sources to pass guards.

## Gates

- Reproduce geometry and complete known-obstacle preflight for all44 exact ways.
- Freeze source IDs/sector views with complete, canonical raw provenance.
- Validate source/body/shoulder simplicity, triangle winding/area/topology;
  source midpoints/reversal invariance; whole-way grade/access/width exclusions.
- Optional independent pavement and source-reference layers, bounded views,
  cross-group deep links, safe missing/invalid-data fallback and disposal.
- Tests, visual review and measured final results recorded here as work proceeds.

## Reproduced preflight and frozen selection

Reacquired the same pinned raw map, SHA verified. The three prior uncommitted
files were absent on this branch, so geometry and exclusions were recreated and
rerun rather than assumed. `tools/review_mombasa_links.js` creates no renderer:
**44/44** trial strips pass topology and whole-envelope known-obstacle checks,
**845.7299754319108m** combined source line length, zero new GPU surfaces or graph
edges from the preflight command. Ignored `link-preflight.json` records only
trial evidence, not approval. No outside data/service permissions acquired.

`data/sources/mombasa_links.json` freezes exactly44 IDs and eight whole-way source
sector bins. `tools/build_mombasa_links.py` composes the existing canonical
batch32 compiler and earlier raw reader: complete selection, nodes, tags,
coordinates, shared-node metadata, source SHA/frame and unchanged prior audit
flags. No graph/source edits, omitted links, service selections or guessed
closure. Eight views partition every link exactly once; cameras fit the source
bins, not administrative areas. Individual44-feature inspection is also available.

Batch32's851 earlier selections +320 remaining records still account for1,171
raw highway ways. Batch33 revisits44 of those320; **not44 newly acquired ways or
additional source coverage**. The unchanged existing runtime retains1,119 ways;
that separate inventory still grants no legal/current access.

## Final geometric construction

| Source class | Whole ways surfaced | Original source length m |
| --- | ---: | ---: |
| trunk_link | 16 | 384.276 |
| secondary_link | 15 | 289.255 |
| tertiary_link | 13 | 172.200 |
| Total | 44 | 845.730 |

**Zero withheld** at this gate.38 original two-node ways and six multivertex ways
retain every source vertex; lengths9.046–113.538m. No end extension, fitted curve,
mitre/width squeeze or invented join. Trial width6m is now the explicitly
illustrative pavement profile, still **not surveyed**; .4m shoulders each side.
Neither source width nor access is tagged on any of these44 ways. Source
one-way/surface/name tags are retained, not converted into new driving rules.
Only643383111 has a source name (`Narok Road`); labels are not independently
verified. No source own/shared-node grade flag occurs here, but absence does not
establish physical elevations or compatible bridge/stair geometry.

`tools/mombasa_links.js` validates source/frame/selection against the existing
source-city nodes, exact edges and tags. Original lon/lat must reproduce projected
geometry; lengths are independently recomputed. The unchanged original ribbon
helper supplies offsets; this pass does not claim to repair earlier road geometry.

For **both** pavement and shoulder bands: source/open-boundary simplicity,
nondegenerate consistently wound triangles, convex quads, complete triangle vs
boundary area equality. Body vertices must lie inside their corresponding convex
shoulder quads, so the complete body is covered by the checked envelope. No
triangle spans between unrelated source ways. Each original centre remains the
midpoint of its offset pair. Reversed traversal preserves coordinate set/area.
Open strips have Euler characteristic1 with one boundary, not a manufactured
closing road. No cap/deck/island/extra junction patch geometry.

- Illustrative shoulder-envelope area: **5,744.460532m²**.
- Illustrative pavement-strip area: **5,068.641646m²**.
- Display shoulder top .265m / pavement .28m only separate overlay layers; these
  are not physical road elevations, ramps or survey measurements.
- All original source centrelines displaced **0m**.

Independent complete-quad checks against3,498 known building footprints, both
complete bounded-water polygons, and131 original artistic palm crown squares:

| Known obstacle class | Minimum distance m | Required guard gap m |
| --- | ---: | ---: |
| Retained building footprints | 1.613216 | .4 |
| Complete bounded water only | 487.411135 | .4 |
| Previous fixed palm crown squares | 10.506508 | 1.5 |

These are distances in the projected illustrative model, not surveyed
clearances. Missing real-world obstacles/shorelines/roads are not reconstructed.
Invalid/folded/body-outside geometry, own/shared grade evidence, explicit
unknown/restricted/conditional access, bad/oversized width or an obstacle conflict
withholds the **whole** way; no squeezing/moving source roads/buildings/palms.
Missing access never sets `publicAccessVerified:true`. No legal approval path.

## Viewer, performance and fallback

Open **`/cities?city=mombasa&links=middle-central`**, or inspect a specific original
way: **`/cities?city=mombasa&links=way%2F680036050`**. Eight previous/next views and
44 feature options, with independent estimated pavement and nonphysical source
outline switches. Reference outlines start hidden; no new traffic markings.
Source inspection/sector focus clears other group selectors and conflicting URL
parameters without hiding earlier geometry. Existing Nkrumah default, earlier
explicit deep links and original source connection inspection still work.

Two batched surface meshes total (shoulders/body), each232 vertices/432 indices
(144 triangles), and44 optional original outline lines. No new buildings,
vegetation, bridge decks, centre islands, junction fill, collisions or source graph
edges. Material/display values illustrative. City switching disposes each new
resource once. Missing/invalid optional evidence/renderer or earlier local/palm
context hides just this layer with a warning; earlier available city/construction
remain. No fictional replacement roads or fallback access permissions.

## Validation and artifacts

- **345 Python tests pass**, including five new source compiler contracts using
  clearly synthetic fixtures plus optional pinned-raw reproduction. Exact subset,
  canonical equality/no mutation, complete views, open source selection,
  no-service/closure repair, corrupt SHA/missing nodes/prior mismatches, changed
  policy/frame/partition and nonfinite view distances fail closed.
- **90 JavaScript suites pass**, including full raw node/tag/coordinate equality,
  unchanged batch32 reference records, source/end/midpoint and reversal invariants,
  body/envelope area/topology/guard coverage, synthetic self-crossing/degenerate/
  nonfinite/oversized geometry, coherent grade/access/width/area failures,
  synthetic building/water/crown guards, deterministic output, finite batched
  geometry and idempotent disposal. No synthetic fixture is imported evidence.
- Full native build and **CTest2/2 pass**; UI typecheck/production build pass with
  committed UI bundle unchanged. Full offline preview preparation passes and now
  emits `mombasa-links.json` through normal Mombasa acquisition.
- Live batch33 Chromium passes:8 views/44 inspections, visible independent
  layers, cross-group focus/deep links, default focus, mobile, city switching/
  disposal and stable warmed **1,190 geometries**, invalid frame/open/moved/
  water/view/policy and missing renderer/context fallback. No page/console errors;
  earlier inventories/palms and source-city/driving payloads unchanged.
- Desktop curved source680036050, ten-vertex source680387981, long source713194925
  and mobile screenshots visually reviewed. Polygonal source geometry and original
  ends retained; no invented junction patches/islands/traffic arrows. Different
  earlier width profiles can overlap at original source nodes; no geometric union,
  turn geometry or road-design continuity is inferred from that display overlap.
- Camera distances were fitted to complete sector extents; targeted compiler/
  geometry tests and final batch33 Chromium rerun **pass** afterward.
- **Earlier Chromium batches31,30,29,28,27,26 all pass** on the same live build:
  controls/views/deep links, city switching/disposal, stable allocations, mobile,
  invalid-evidence fallbacks and unchanged earlier source-city/driving worlds.

Ignored generated artifacts live under `data/generated/construction-batch33/`:
preflight, geometry audit (including independent clearances), browser audit and
screenshots. Raw/generated data/cache files remain ignored; only compact authored
plans/compiler/renderer/tests/docs are tracked with the existing ODbL attribution.

Reproduce after preparing the separately acquired pinned source inputs:

```sh
python tools/build_mombasa_links.py
node tools/review_mombasa_links.js
python -m unittest discover -s tests -p 'test_mombasa_links.py' -v
node tests/mombasa_links_tests.js
```

The preflight/compiler/tests make no network requests. Normal offline preview
preparation additionally requires the existing pinned Nairobi/Thika inputs and
native/UI tooling. CI includes the new JS contract and normal Python discovery.

## Remaining gates outside this batch

The276 service roads remain reference-only under batch32, including private,
permit/customer and missing-access sources. Earlier building conflicts, explicit
unknown access, walking/grade exclusions, incomplete water relations and absent
landmarks/physical bridge decks remain unresolved. No ferry/port/legal-through
route, complete coastline, surveyed carriageway or full/current Mombasa coverage
is claimed. Corroborating current source, widths/grades/access and independent
verification are prerequisites for a separate physical/legal reconstruction pass.
