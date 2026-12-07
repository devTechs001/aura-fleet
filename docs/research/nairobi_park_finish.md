# National Park scenery and eastern road approaches — batch 25

Implementation ledger: 2026-12-04. User requested the park area and roads as a
Nairobi wrap-up before Mombasa/other cities. Deliver a bounded visual scenery
finish, **not an identical-as-built reconstruction or fabricated internal roads**.

## Scope recorded before implementation

Retain the full historical Nairobi National Park source polygon. Add original
procedural savannah ground patches, acacia-inspired tree groups, shrubs, grass
and rocks strictly inside that polygon, clear of known buildings/roads/runways.
Locations, species appearance, ground colors and density are artistic; no terrain,
vegetation survey, hydrology, wildlife census or new park facilities is inferred.
No guessed lakes, river channels, gates, lodges, fences or named animal locations.

The existing major-road mirror contains 25 additional complete road pieces along
the park's eastern / Athi River / Mombasa-Namanga approaches that earlier scene
passes did not select. Compile them without clipping, resampling or inferred
joins. Names/tags are source-backed; widths, shoulders and flat datum are display
estimates. Three Nairobi Expressway pieces have unresolved grade: retain them as
reference-only traces, not invented elevated pavement or piers. Other conflicting
road envelopes are withheld rather than moving existing scenery. These are not
internal park drives or a new drivable network.

Major-road SHA: `9fe8fb27ea85e289d713f0a9bab0e089a7da4be4e5b3f70fbf7c6e23754fa037`.
Park SHA: `0ad4768393453b257f7b7a20ed9730820d58d3812c4280698c70e684726f396a`.
Source mirror commit: `81414c26b31af76fad4c96c917c9355c3beb0af5`,
`gflexx/Angani-Labs-Geo-Data`; underlying © OpenStreetMap contributors / ODbL.
Original extraction date is unknown; simplified geometry is not lane-accurate.
No new acquisition or current site verification is claimed.

Existing buildings, Sameer, historical source plans, southern/Thika finishing,
landmark reference guide, weather, collision and driving world stay unchanged.
Inspection views use the retained park and source roads; no fabricated entrance
pin or claim of an exact replica. Document remaining Nairobi gaps and a Mombasa
handoff instead of silently certifying missing evidence as completed work.

## Executed inventory / validation

### Measured construction

| Component | Added / retained |
|---|---:|
| Exact retained park polygon | 115 vertices / relation/21601065 |
| Earlier park trees | 240 unchanged |
| Original acacia-inspired tree groups | 1,800 |
| Original shrub groups | 700 |
| Original grass patches (nine-blade tufts) | 3,600 |
| Original low-poly rock groups | 320 |
| Feathered dry-ground albedo patches | 321 |
| New complete source-line pavement pieces | 22 / 29,675.946 m |
| Grade-unresolved Expressway source traces | 3 / hidden by default |
| Conflicting new pavement pieces withheld in current scene | 0 |
| Park-detail / approach-road views | 3 / 25 |
| Spatially culled original landscape instance batches | 333 |

The 25-piece allowlist is explicit, raw-SHA verified and copied in full into
`data/sources/nairobi_park_finish.json`. Reproduce that tracked source pack after
preparing existing inputs with `python3 tools/build_park_finish.py`; no network
request or extra runtime preparation step is required. It preserves complete
source geometries, tags, frame, stations and source URLs. The source pack is
small evidence data, not a generated mesh cache. Raw park provenance is separately
verified against protected_areas.geojson. No raw source asset was changed.

Seeded, multi-scale sampling clusters some vegetation around other trees instead
of distributing everything on a uniform grid. This is an original art rule, not
an inference of actual habitat. Every full placement envelope must be inside the
concave park polygon with 3 m illustrative clearance: corner tests **and**
boundary-segment crossing/distance tests are used. A 2 m illustrative guard
excludes known source buildings, prior constructed/invented ensembles, Sameer,
waterways, the JKIA runway, old park trees and all retained road envelopes,
including traces and withheld roads. These are display guards, not surveyed
setbacks. Existing scene objects are never relocated. The new approach road envelopes must also remain outside the park; no internal
road construction is inferred. No animal placements,
internal roads, water bodies, fences, new navigation or collision geometry.

Original ground patches use a softly feathered albedo shader, not elevation
changes. Vegetation uses shared low-poly geometry, forked acacia-inspired stems,
flattened crowns, shrubs, grass blades and rock clusters. Batches use local
2.5 km cells and conservative bounds compatible with the pinned Three revision.
The earlier park surface and its 240 trees remain intact; overlays are separately
switchable. Labels and grade-only Expressway traces start hidden. The preview root opens
the interior park view by default; explicit focus links and earlier views remain
available. No camera tour
allocates new geometry. New objects participate in existing model disposal.

### Validation performed

- Python: 291 tests pass, including four new compiler/provenance contracts.
  Source-pack reproduction, corrupt/repeated sources, allowlist changes and park
  source geometry are covered. Synthetic compiler tests do not need generated
  input files; the optional acquired-park check skips when raw inputs are absent.
- JavaScript: all 82 `tests/*_tests.js` files pass. New regression checks verify
  exact raw source road geometry/tags and park SHA/feature, projection/stations,
  bounded config, concave-boundary containment, new road clearances, fixture
  withholding/deduplication, old-tree exclusion, finite spatial instances,
  preservation of **all prior targets, layer child counts and construction
  audits**, unchanged inputs and idempotent disposal.
- Chromium batch 25 passes: all 28 views, previous/next, visible nature toggle,
  ground/pavement toggles, hidden grade-only traces, night/mobile, stable warmed
  geometry allocations, bad-SHA/excessive-config fallback, unchanged driving
  world, Sameer 22 m / zero shift / 2.8662392701820782 m clearance, prior southern
  123 / Thika 153 ensembles / Mwiki 473 entrances / five landmark references.
- Chromium batch 24 passes again with park construction enabled.
- UI typecheck/build pass; generated committed UI bundle is unchanged.
- C++ preview target builds successfully. CTest 2/2 pass (completed test log: native suite 53.21 s, Python pipeline 1.63 s).
- Browser evidence and geometry audits are ignored local artifacts in
  `data/generated/construction-batch25/`. Northern/interior screenshots inspected;
  replaced overly sparse first-pass sampling with clustered detail, feathered
  ground patches and non-obstructive hidden labels before final browser checks.

### Nairobi wrap-up / Mombasa handoff

This is a **visual scenery finish, not an as-built-complete Nairobi sign-off**.
Still unresolved: sourced internal park drives/current gate and facility plans;
Lang’ata main-road coverage; exact Allsops elevated walkway/stair footprint;
current Roysambu market boundary; surveyed local pier appearance; current
lane/grade/access topology. Keep pending items visible instead of inventing them.

Next city: audit `data/sources/mombasa_mirror.json` and existing Mombasa importer,
retained source roads and landmarks; establish coverage before adding scenery.
Keep Mombasa in its own local coordinate frame. Begin with supported island /
Makupa / Nyali approach geometry, avoid claiming complete county/port coverage
or legal port access, and document every batch as work proceeds. Nairobi assets,
source evidence and existing driving worlds must remain preserved. No Mombasa
changes are included in this batch and no other city has been falsely marked
complete.
