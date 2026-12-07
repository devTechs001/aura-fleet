# Mombasa local streets and mapped green space — batch 28

Ledger opened 2026-12-04 before implementation. Continue batch27 on the current
branch; preserve all earlier construction, city payloads, Nairobi and driving.

## Evidence audit and intended scope

Use the existing pinned Mombasa mirror only:
`Verdshy12/HOOD@f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557`,
`data/routes/mombasa.json`, SHA
`249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`.
© OpenStreetMap contributors / ODbL-1.0; snapshot date and current completeness
unknown. No mirror code or new third-party assets acquired.

- The raw extract contains **222 named residential/living-street ways** (218/4),
  not selected in the arterial/tertiary passes. Retain complete geometry and tags.
  Unnamed roads, service-yard access and footpaths do not become constructed
  streets in this pass. Estimated local cross-sections are not measured widths,
  lane layouts, access approval, legal routes or driving links. Grade/access
  uncertainty and building/water conflicts withhold whole pieces.
- **24 complete simple green-space polygons** pass footprint validation and are
  not members of supplied relations: parks, grass, recreation ground and woods.
  Includes source-tagged Uhuru Garden way400430753 and Makadara grounds
  way251751124. Render exact flat source plans in an illustrative palette, not
  actual vegetation cover, topography, parcel ownership or public access.
- Original palm-inspired vegetation may be placed only inside the five mapped
  park polygons, clear of all raw source road/path envelopes, known buildings,
  bounded water and Tusks point references. Tree locations/species/density are
  artistic, not surveyed. Do not plant the wood polygons as assumed palm groves
  or invent park paths, gates, seating, facilities or private-plot development.
- Bamkele Road way99021384 has source layer1: do not flatten it into new ground
  pavement. Other construction gaps remain visible rather than repairing data.
- Tudor/Kilindini missing members, physical bridge profiles, authentic landmarks
  and full coastline remain unresolved. No guessed replacements.

Implement as an independent optional layer with strict source/frame validation,
source-backed views, per-feature audits, clear layer controls and disposal.

## Measured implementation / validation

### Source-street construction

`data/sources/mombasa_local.json` pins explicit IDs, ten source-derived cameras,
planting budget and policy. `tools/build_mombasa_local.py` verifies the raw SHA,
complete local nodes, nondegenerate lines, closed simple polygons, absent green
relation memberships and source classes. It emits only ignored
`data/generated/mombasa-local.json` (about 1.18 MB). Normal Mombasa acquisition and
offline preview preparation regenerate it; nothing is added to a city graph.

`tools/mombasa_local.js` preserves source geometry/tags with zero display shifts:

- **182 whole local street pieces**, **39,514.823 m** of retained source lines.
  Default illustrative paved width 5 m (living street 4 m), or bounded unverified
  width/lane tags. Two simple surface ribbons, no invented lane arrows, markings,
  access rights or connections. Height .16 m is an illustrative display offset.
- **39 whole pieces withheld** by building-envelope conflicts, using .4 m
  separation beyond the estimated pavement/shoulder outline. This is a rendering
  safety rule, not a claim real streets collide with buildings. Never relocate
  a source road or trim corners to conceal conflicts. Bounded water is also an
  exclusion, though all measured real-source conflicts here are buildings.
- **One grade-only reference**, Bamkele Road way99021384 (source layer1), gets no
  ground pavement or invented elevated deck. Reference outlines start hidden.
- **0** new buildings, bridge decks, source joins, collision or navigation links.
  Earlier 111 arterial / 62 tertiary accepted surfaces remain separate and
  unchanged; the original 3,498 building prisms and 4,307 directed city segments
  are not modified.

Per-way status/conflict IDs, exact source lengths and view anchors are recorded
in ignored `data/generated/construction-batch28/geometry-audit.json`.

### Green-space plans and original palms

**24** exact simple green plans (5 parks, 6 grass, 12 wood, 1 recreation ground),
**145,024.079 m²** total polygon area. This is summed source polygon area, not an
independently surveyed or deduplicated coverage statistic. Concave
area-preserving triangulation, not convex hulls; flat display datum .025 m,
outline .035 m. No terrain, parcel-access claim, facilities or measured cover.

**131** original palm-inspired trees, from a deterministic bounded target of at
most 160 and 8,000 placement attempts. Stop at the safe count, not the target:
never reduce exclusions to fill it. Seven angular fronds per palm and a faceted
trunk, 7–10 m artistic height, 4.5 m horizontal crown envelope. All are original
geometry, not imported third-party tree assets or surveyed species. Two
instanced draws (131 trunks / 917 fronds); no per-frame regeneration.

A 4.5 m crown square must clear source buildings, the two bounded source water
polygons and **all 1,171 raw highway ways** (including paths, footways, steps,
service roads and withheld streets) by 1.5 m. Park boundary clearance is at
least 6 m; tree centres at least 11 m apart; three retained Tusks reference
points have an additional 12 m exclusion beyond crown radius. These are artistic
scenery exclusion rules, not canopy surveys or real-world arboriculture rules.
No palms in source grass/wood/recreation polygons, on inferred parcels or outside
mapped parks. No invented paths, gates, benches, buildings or park attractions.

| Source way | Source class / name | Artistic palms |
| --- | --- | ---: |

| way/183669009 | park | 16 |
| way/241638507 | park | 5 |
| way/251751124 | Makadara grounds | 0 |
| way/400430753 | Uhuru Garden | 59 |
| way/546789441 | park | 30 |
| way/1074587352 | grass | 0 |
| way/1074587375 | grass | 0 |
| way/1074587383 | wood | 0 |
| way/1074587385 | recreation_ground | 0 |
| way/1432920396 | wood | 0 |
| way/1432920400 | wood | 0 |
| way/1432920401 | wood | 0 |
| way/1432920408 | wood | 0 |
| way/1432920409 | wood | 0 |
| way/1432936159 | wood | 0 |
| way/1432936160 | wood | 0 |
| way/1432936161 | wood | 0 |
| way/1432936162 | wood | 0 |
| way/1432936163 | wood | 0 |
| way/1432936164 | wood | 0 |
| way/1486014204 | park | 21 |
| way/1574746137 | grass | 0 |
| way/1574929791 | grass | 0 |
| way/1575429180 | grass | 0 |

### Viewer integration and lifecycle

Ten optional views cover retained Old Town, Ganjoni, Kizingo, Biashara,
Majengo and Makupa local street groups; Uhuru Garden, Makadara grounds, another
mapped park and a mapped wood polygon. Camera centres derive from selected
source bounds, not guessed POI locations. Use **`/cities?city=mombasa&local=uhuru-garden`**.
Default city focus remains batch27 Nkrumah; explicit arterial/island deep links
continue to work. Each view group clears the others' selection, not their layers.

Independent local pavement, green plans, artistic palms and withheld-reference
checkboxes; previous/next controls and per-view limitations. Missing renderer,
invalid frame, open green plan or incomplete guard inventory hide only this
optional layer and surface a warning. Earlier construction/water and city
inspection remain available. Switching cities disposes geometries, materials and
instance buffers; deterministic trees regenerate once on the next city load.

### Validation

- Seven new synthetic compiler contracts and pinned-raw reproduction pass.
- Full Python discovery **313 tests pass**; full JavaScript **85 suites pass**.
- Local JS checks raw node/tag/coordinate equality including all road/path
  guards, source selection, exact counts, whole-road building/water clearance,
  every crown's road/building/water/point/park/neighbour exclusion, deterministic
  reproduction, green triangulation area, bounded finite instance matrices,
  unchanged inputs and idempotent geometry/material/instance disposal.
- Native build and **CTest 2/2 pass**; UI typecheck/build pass; full offline
  preview preparation passes. UI bundle unchanged.
- **Chromium batch28, batch27 and batch26 all pass** on the live C++ preview.
  Ten local views, previous/next, four visibly independent layers, explicit deep
  links, cross-group focus, city switching and mobile tested. Local frame/open
  green/incomplete guard/missing-renderer fallbacks preserve earlier layers.
  No page/console errors; source-city and driving-world payloads unchanged.
  Warm identical camera/layer sets (including the normally hidden references)
  before comparing lazy GPU allocation counts: **958 geometries**, stable over
  repeated tours and after city-switch disposal/reload. An initial test compared
  differently warmed hidden references; fixed the test to compare like-for-like.
- Desktop Uhuru Garden/Kizingo and mobile Uhuru screenshots visually reviewed:
  source outlines, complete street pieces, clear artistic planting, no
  procedural city fill. Ignored screenshots and detailed browser audit live in
  `data/generated/construction-batch28/`.

## Remaining gates

No broader acquisition was made in this pass. Unnamed local streets, service
access, footpath construction, physical bridge elevations, tide/coast geometry,
current road operation, authentic landmark architecture, all-county coverage,
legal driving and port permissions remain unbuilt/unverified. Fort Jesus is not
in this extract; Tudor Creek and Kilindini incomplete relations remain unfilled.
Continue with a separate source audit before constructing more classes or any
landmark/shoreline geometry; names and timestamps alone are insufficient.
