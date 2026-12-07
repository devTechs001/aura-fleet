# Mombasa remaining unnamed residential source pieces — batch 30

Ledger opened 2026-12-04 before implementation. Continue from merged batch29,
without changing earlier source-city/driving payloads, streets, walking geometry,
parks, artistic palms or approved Nairobi designs.

## Source audit and scope decision

Reacquired only the same pinned raw map, no mirror code or assets:
https://github.com/Verdshy12/HOOD/blob/f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557/data/routes/mombasa.json

SHA-256 `249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`
verified. © OpenStreetMap contributors / ODbL-1.0. Unknown original snapshot and
current completeness; third-party source, not independent geographic/current
operation verification. No broader acquisition or evidence for physical bridges,
coastline closure, current access or authentic landmarks was obtained.

615 source residential ways = 218 named (batch28) + 47 unnamed reviewed in
batch29 + **350 remaining unnamed residential ways**. Four living streets were
already reviewed in batch28. Select the 350 remaining raw way IDs explicitly,
not proximity guesses, newly invented streets or building infill. Complete
original geometry/tags only, zero display shifts and no new source joins.

The 350 have 91 surface tags, 20 one-way tags and 12 access tags: three explicit
`access=unknown`, eight `access=yes`, one `access=permissive`. No selected way
has bridge/tunnel/layer/incline/width/lanes tags. Missing tags are not proof of
access, width, elevation or current operation. Explicit unknown/restricted or
conditional access must stay references; source yes/permissive still does not
constitute verified legal access. Direct source-node contact with raw grade
features requires conservative context review.

Two closed ways, 516368609 (source roundabout tag) and 642513393, need separate
closed-ribbon/seam geometry review: leave original outlines as references, not
filled polygons or guessed circles. Keep existing earlier roundabouts unchanged.
Maximum selected way size is 51 nodes; every node must be present/local.

## Planned implementation rules

Independent optional neighbourhood overlay, after earlier layers. Nine review
sectors classify whole ways by source-bounds midpoint using local east cuts
-1000/0 m and north cuts -500/1000 m. These are review bins, **not administrative
neighbourhood boundaries**. Source-derived cameras and per-way inspection, with
separate accepted-pavement/conflict/grade-access-loop reference controls.

Use the previous compiler's validated canonical source-road reader rather than
another geometry parser. Verify that selection exactly partitions the remaining
unnamed residential inventory and excludes earlier plans. Reject incomplete or
moved source geometry. No service roads, port yards or pedestrian construction.

Estimate 5 m pavement plus .8 m shoulders; do not squeeze widths to fit gaps.
Withhold whole ways on known-building/bounded-water conflicts (.4 m clearance)
or fixed earlier palm-crown conflicts (1.5 m beyond existing 4.5 m squares).
Retain source lines for audit. Never move roads, trees or buildings to hide gaps.
No invented lane markings, surfaces claimed as surveyed, elevations, junction
turns, public access, source links, collision, navigation or traffic simulation.

## Measured implementation and validation

### Final inventory

- **350** exact remaining unnamed residential ways reviewed, **222 whole accepted
  pieces / 25,734.269 m of source lines**, **123 whole footprint conflicts
  withheld**, **three explicit unknown-access references**, **two closed-loop
  references**. All actual conflicts here are known source building footprints;
  water and previous palm crowns are also guards, exercised by synthetic tests.
- No selected way has grade tags or direct shared grade-context IDs in the real
  extract. Both gates are implemented and tested with explicit synthetic inputs,
  not claims about actual bridge/grade geometry here.
- Every source residential/living-street way in **this bounded historical
  extract** has now been reviewed across batches28–30: 615 residential + four
  living streets = 619 candidates. Of these, 443 received estimated surfaces
  (182 + 39 + 222); others stay withheld or references. This is **not a full-city
  census**, proof that the extract is complete/current, or legal route coverage.
- **822 source-node memberships across 568 distinct source node IDs** in the new
  selection. These are exact raw memberships, not new graph links, legal turns,
  pedestrian routes, intersection construction or proximity snapping.
- **0** new source joins, buildings, bridge decks, collision, navigation,
  vegetation movement or pedestrian simulation.

### Review sectors (whole-way midpoint bins)

| Source review sector | Selected | Accepted | Footprint conflicts | Other references |
| --- | ---: | ---: | ---: | ---: |

| north-west | 57 | 27 | 30 | 0 |
| north-central | 53 | 40 | 13 | 0 |
| north-east | 4 | 3 | 1 | 0 |
| middle-west | 44 | 32 | 11 | 1 |
| middle-central | 96 | 47 | 48 | 1 |
| middle-east | 41 | 35 | 6 | 0 |
| south-west | 8 | 8 | 0 | 0 |
| south-central | 30 | 18 | 12 | 0 |
| south-east | 17 | 12 | 2 | 3 |

Cross-bin ways stay complete and assigned once; no clipping to sector edges or
invented connecting geometry. Cameras derive from whole source-way bounds.

### Access and closed-loop references

| Source way | Source reason | Physical geometry decision |
| --- | --- | --- |
| 95451921 | access=unknown | Reference line only |
| 95451928 | access=unknown | Reference line only |
| 95451939 | access=unknown | Reference line only |
| 516368609 | Closed source roundabout way | Exact outline only; no guessed circle/fill or new closed ribbon |
| 642513393 | Closed source residential way | Exact outline only; no guessed circular layout/fill or new closed ribbon |

The 123 footprint conflicts are **not claims real roads hit buildings**; they
are whole-way visual exclusions at estimated widths. Keep the historical centre
line and all source nodes/tags, never relocate/squeeze a road or delete a known
building to conceal a conflict. Per-way status/conflicting source IDs and review
sector are reproducibly written to ignored
`data/generated/construction-batch30/geometry-audit.json` by the JS regression.
Every reviewed source ID and sector partition is explicit in the tracked source
plan, not a generated collection of fictitious roads.

### Compiler / rendering decisions

`data/sources/mombasa_neighborhoods.json` pins 350 IDs and nine review sectors.
`tools/build_mombasa_neighborhoods.py` composes the batch28 canonical highway
reader (`compile_local`) and batch29 pure grade predicate; it does not change
or repurpose their selections. This revalidates raw SHA, source record/node
completeness, local bounds, exact geometry/tags and retained water. The new
selection must exactly equal all remaining unnamed residential ways, excluding
269 earlier selected local ways. Source counts, complete disjoint exclusions,
whole-way sectors and bounded views are checked. Compiler returns new payloads;
earlier plans/data are not mutated.

Mombasa acquisition and normal/offline preview preparation regenerate ignored
`data/generated/mombasa-neighborhoods.json` (about 370 kB). No source-city payload
or graph build changes; raw/generated geometry, tool caches and screenshots stay
ignored. No new external source, model, texture or vegetation asset.

`tools/mombasa_neighborhoods.js` cross-checks the full selection against retained
city way IDs/nodes/tags and prior validated inventories. Width/profile comes
from the earlier pure profile helper (default 5 m pavement + .8 m shoulders).
Bounded width tags remain unverified; over-budget widths require separate guard
review. Whole envelope separation is .4 m from known building/water polygons,
1.5 m from existing 4.5 m crown squares. A spatial index accelerates exclusion
queries without changing those geometric checks. Explicit unknown/restricted
vehicle/access tags and conditional tags stay references; absent tags and even
source yes/permissive tags are **not** verified public access. New display tops
(.205 m shoulders / .22 m pavement) separate layers only, not surveyed elevation.
Surface materials are illustrative even when a historical surface tag exists.

**Two batched pavement meshes** (all accepted shoulders / pavement), plus one
normally hidden conflict line batch and one normally hidden access/loop review
line batch. No new per-road draw call or per-frame geometry generation. Batches
retain source-ID index ranges for exact geometry auditing. Shared source
alignments and all original endpoints stay fixed; no path smoothing or joins.

### Viewer, inspection and lifecycle

Open **`/cities?city=mombasa&neighborhoods=middle-central`**. Nine sector views,
previous/next controls, three independent layer checkboxes and **350** source-way
inspection options. Per-way inspection reports width status, raw access/surface,
conflict ID, exact shared node memberships, grade context and source-sector
limitations. Inspecting a withheld/reference piece reveals its appropriate
source-line layer, never physical replacement pavement. Default conflict/review
visibility is off. Earlier default Nkrumah and explicit batch26–29 deep links
continue to work; selecting one group clears the others' focus, not their layers.

The new overlay requires validated prior construction, local planting and
batch29 selection context. Missing/invalid evidence or context hides only this
new overlay with an explanation; earlier available layers/city remain intact.
City switching disposes the four new geometry batches and materials once.

### Completed validation

- **328 Python tests pass**, including seven new contracts and optional pinned-raw
  reproduction. Synthetic tests cover canonical-reader reuse/no mutation,
  digest/completeness/locality/duplicate failure, exact remaining inventory,
  disjoint prior selection, source classes/names, frame/cuts/sector/view budgets
  and exact-node grade context (coincident other node IDs never auto-connect).
- **87 JavaScript suites pass**. New regression independently recomputes all raw
  nodes/tags/coordinates, full remaining selection, exact raw junction/grade
  memberships, nine-sector counts and 222/123/3/2 status inventory. Every accepted
  shoulder envelope clears known buildings, bounded water and earlier palms.
- Synthetic coherent water and crown fixtures, bridge/grade-context, explicit
  unknown/private/conditional access, oversized width and area-review fixtures
  exercise conservative gates without pretending they are acquired real data.
- Batched mesh source ranges, index counts and each Float32 ribbon vertex match
  original helper geometry within .4 mm. Finite geometry, unchanged earlier
  inputs, deterministic regeneration and idempotent geometry/material disposal
  checked. Two accepted-pavement meshes, not 444 per-road meshes.
- Native build and **CTest 2/2 pass**; UI typecheck/production build pass with
  unchanged committed UI bundle; full offline preview preparation passes.
- **Live Chromium batches30,29,28,27,26 pass.** New tests cover nine views, 350
  inspections, three visibly independent layers, unknown-access/closed-loop
  references, cross-group focus, deep links, mobile and city switching.
  Invalid frame/incomplete selection/sector/exclusions, missing renderer and
  missing previous context preserve earlier available layers and show warnings.
- Warm identical layer/camera sets before measuring lazy GPU allocation:
  **1,136 geometries**, stable across repeated tours and city-switch reloads.
  No browser page/console errors; previous palms, city/driving payloads and all
  earlier construction/park/walking counts unchanged.
- Desktop middle-sector and closed-loop reference screenshots visually reviewed:
  source-only infill, visible intentional gaps, closed loop stays line-only.
  Mobile presentation checked separately. Screenshots and detailed geometry/
  browser audits remain ignored under `data/generated/construction-batch30/`.

## Remaining gates

This finishes review of unnamed residential ways **in the acquired extract**,
not Mombasa construction. Service roads/port yards remain outside construction,
not converted to public access. Current widths/surfaces, legal restrictions,
physical bridge/stair/ramp elevations, authentic landmark architecture, broader
Nyali/coastal coverage and all-county completeness still need suitable evidence.
Tudor/Kilindini incomplete relations stay unfilled; no complete shoreline/tide
model or ferry/bridge operation is claimed. Resolve the two closed-loop ribbon
seams separately before paving them. Do not reduce setbacks or move source
geometry just to fill withheld pieces. Any next landmark/coastal/road-class
construction pass starts with its own source/licence/elevation/access audit.
