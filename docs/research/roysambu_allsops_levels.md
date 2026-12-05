# Roysambu / Allsops — levels, pedestrian crossing and surroundings

Batch 18 · research date 4 December 2026 · bounded construction pass completed; full interchange reconstruction remains partial.

## Evidence acquired

- [OSM Roysambu mainway 321619713](https://www.openstreetmap.org/api/0.6/way/321619713/full.json), version 6, and [321619718](https://www.openstreetmap.org/api/0.6/way/321619718/full.json), version 8: both `bridge=yes`, `layer=1`, complete ordered node coordinates. These establish mapped relative structure, **not metres of clearance**. No lane-count tag on these pieces.
- Five node-connected Roysambu roundabout pieces: 1107841614, 1107852203, 321619704, 1108002398, 1107852204. Complete endpoint-node cycle; secondary/roundabout tags, no measured widths or elevation. Lower display level remains an explicit estimate, not a source elevation.
- Roysambu lower approaches [321619707](https://www.openstreetmap.org/api/0.6/way/321619707/full.json) and [321619710](https://www.openstreetmap.org/api/0.6/way/321619710/full.json), both version 7: `highway=trunk_link`, source endpoints connect to roundabout nodes 3283729070 and 3283729082. These are retained approach alignments, not invented parallel service roads. Their other ends and grade profiles are not joined by proximity.
- [Allsops/Outer Ring 231502117](https://www.openstreetmap.org/api/0.6/way/231502117/full.json), version 10, and [231502134](https://www.openstreetmap.org/api/0.6/way/231502134/full.json), version 9: `bridge=yes`, `layer=1`, `lanes=2`; ordered endpoint coordinates retained. These spans must not be confused with the later additional flyover or the pedestrian bridge.
- [The Star, 20 April 2019](https://www.the-star.co.ke/sasa/lifestyle/2019-04-20-flyover-exchange-to-link-outering-thika-super-highway): attributed KURA explanation of an **additional** flyover, with historical diversions via Survey/Garden City. A works notice is not an as-built drawing or current turn permission.
- [Kenyans.co.ke, 19 April 2019](https://www.kenyans.co.ke/news/38949-kura-close-gsu-overpass-due-ongoing-construction): reports KURA closure of the existing GSU overpass for junction works. Distinguish existing overpass, additional road flyover and pedestrian bridge.
- [Nairobi News, 7 August 2020](https://nairobinews.nation.co.ke/editors-picks/traffic-snarl-up-expected-as-allsopps-interchange-to-be-closed-for-two-days): search excerpt describes footbridge-truss installation at GSU/Allsops. Direct article fetch failed; excerpt only.
- [K24, 28 September 2026, updated 29 September](https://k24.digital/news/motorists-stuck-in-heavy-traffic-on-thika-road-after-accident): corroborates Roysambu flyover/main-carriageway/service-lane terminology, not surveyed geometry. Incident/closure itself is **not** added to the scene.
- [OSM building 1074137089](https://www.openstreetmap.org/way/1074137089): closed, unnamed building polygon from the small Outer Ring map response. No building height or use established; do not name it TRM, a campus or a business.
- Existing checksum-pinned neighborhood cache retains three nearby higher-rise source plans: 1318774682 (Allsops vicinity), 1318780935 and 1318784849 (Roysambu vicinity). Heights from levels are artistic; names are not assigned.

OSM attribution: © OpenStreetMap contributors, ODbL-1.0. API reads are individual live reads, **not an atomic survey or dated as-built snapshot**. Way edit times and node edit times differ. Compact normalized transcriptions retain ordered IDs, coordinates, way version/timestamp and tags used; they are not byte-exact API response archives. Source arrays from previous passes are not changed.

## Scope and uncertainties

Build a switchable **mapped-alignment / estimated-height study**, distinct from the batch-17 fictional roadside designs. Horizontal source lines retained; display heights, lane widths, bridge thickness, paint and parapets explicitly estimated. No legal access, drive topology, surveyed clearance or support-foundation claims. Detailed piers/ramps should not be invented at live road crossings without further geometry.

The Allsops pedestrian crossing is a real documented asset, but a complete matched walkway/stair/ramp network has not been acquired. If shown as a construction explainer, it must be **UNPLACED SCHEMATIC**, not a fabricated crossing in the mapped interchange. Additional Allsops road flyover likewise remains unmatched pending source geometry.


## Batch 18 — constructed result

| Element | What is displayed | What remains estimated / missing |
|---|---|---|
| Roysambu upper mainway | Two complete node-ordered bridge-tagged source pieces, 321619713 / 321619718, at a separate upper display level; deck sides, edge paint and parapets | Constant 7.2 m display top, 0.65 m deck thickness, 8.5 m display width, 0.8 m parapets. **No source lane count**: no internal lane split/BRT assignment is painted. No measured profile, pier foundations, approaches or real clearance. |
| Roysambu lower road | Five node-connected roundabout pieces forming the full source cycle, plus two acquired approach links | 6 m display width / 0.2 m top. No island boundary, inferred landscaping or additional street/driveway connection. Shared source endpoints do not certify current legal movements. |
| Allsops upper road | Two source bridge-tagged Outer Ring spans, 231502117 / 231502134; each has **two lanes tagged in OSM**, with illustrative split paint | 7 m width / 7.2 m top, same artistic slab/parapet estimates. These are **not claimed to identify the later additional flyover**. Constant-height deck termini remain unmatched to measured profiles. |
| Allsops lower context | Existing source-road study retained below the upper display, without new guessed mainline connections | Existing simplified widths/flat datum are not surveyed cutting geometry. No excavation, terrain levels or certified underpass clearance. |
| New surrounding building | Unnamed way/1074137089, complete retained closed footprint, zero display shift | No height/levels in source: **6.4 m / two facade storeys are artistic**. No business, TRM or campus identity assigned. |
| Other nearby buildings | Three existing higher-rise plans receive direct inspection views, without duplicate meshes or relocation | Existing cached source plans and artistic facades/heights, not complete street frontage or an estate inventory. |
| Allsops pedestrian crossing | A **generic UNPLACED explainer** with steel truss, illustrative stairs/landings/rails, on a blue model board in an isolated virtual display bay | **Not the actual Allsops plan, exact truss design, site, stair count, ramp network or accessibility design.** Real asset geometry remains outstanding. |

Totals for this bounded pass: **4 upper pieces, 7 lower ring/approach pieces,
1 new building, 3 existing surrounding-building views, 1 unplaced pedestrian
explainer and 18 camera targets**. The 7 lower pieces comprise 5 roundabout pieces
and 2 approach links; they do not represent seven continuous roads or seven lanes.

Roysambu's 8.5 m deck width is deliberately only a bounded, non-overlapping display
width on these source lines, **not** a statement of its actual mainway cross-section.
It must not be used to infer lane widths/counts or roadway capacity. All estimates
are visual placeholders pending measured geometry. Amber deck end strips show
unmatched study termini, not closures, barriers or engineering transition details.
Supports and foundation locations are withheld rather than invented in live roads.

## Controls, fallback and preservation

In the corridor sidebar, use **Batch 18 · researched level study**. Primary links:

- `/?focus=roysambu-levels`
- `/?focus=allsops-levels`
- `/?focus=allsops-walkover-study` — isolated model bay, not a real location

The selector also includes all 11 acquired road pieces and four building views.
Upper/lower geometry, new building, labels and unplaced explainer have independent
switches. The master **mapped-level study** switch restores the earlier flat road
copies when disabled. Hiding the upper study alone likewise restores those copies.

`tools/thika_junctions.js` temporarily suppresses **4 superseded flat pavement
meshes** and their entries in **2 packed shoulder/paint index buffers** while the
upper study is enabled. It copies/restores only display indices, reusing their
existing buffers; original source arrays, audit records, geometry coordinates and
driving graph remain unchanged. No duplicate flat carriageway is represented as a
second real lower road. The lower mask is separately scoped for approach pieces;
none of the newly acquired approaches had a flat copy in this earlier subset.

A conservative known-building/stadium/approved-reference footprint check can
withhold an entire new road display, never shift its source. The newly acquired
building also checks known source-road envelopes and existing footprints. All
11 road displays and the new building passed these **scene-only checks**. They do
not certify land availability, complete physical clearance, legal access or
engineering safety. Partial source coverage still means unknown, not vacant.

Invalid/missing optional junction JSON shows a warning and leaves earlier scenery
available. The normalized source extract is a small repository asset; no new GIS
network request is needed at preview runtime or restore time. C++ routes serve
JS/JSON/research locally. Weather code, driving data and approved Sameer remain
unchanged; batch-17 fictional roadside spaces stay separately labelled and layered.

## Provenance artifact

- `data/sources/thika_junction_levels.json`: normalized selected fields from fetched
  OSM API responses; ordered way/node IDs, latitude/longitude, way version/edit time
  and selected way tags. Node metadata/tags are not a full archive. The building
  was first found in a small map response, then verified using its full-way API.
- SHA-256 of this **normalized local artifact**, not of the original API bytes:
  `9cb1e076b1817ce1a3b83b95aeaa28e35fcf40101ca044a38066499de2052e16`.
- Uses the existing 6371008.8 m spherical local approximation, origin
  −1.3064 / 36.8255, east/north metres; rendering uses x/up/−north. This is not a
  surveyed CRS or authoritative road stationing system.
- No source photographs, proprietary maps or third-party textures were embedded.
- Overpass query attempts failed or returned database errors. Small OSM map/full-way
  API responses supplied the recorded geometry instead. Searches did not establish
  the actual Allsops pedestrian network; no guessed mapped crossing was substituted.

## Validation ledger

- **281 Python tests PASS.**
- **All 41 JavaScript test files PASS**, including
  `tests/thika_junctions_tests.js`: schema/role/coordinate rejection, closed source
  cycle and approach endpoint validation, source-centred vertex positions, finite
  geometry, tagged vs unknown lane distinction, exact reversible packed-index mask,
  original source/pilot/concept/Sameer preservation and idempotent disposal.
- Preview C++ rebuild **PASS**; **2/2 CTest PASS**.
- **Chromium batch 18 PASS**: four upper/seven lower pieces, all 18 focus targets,
  visible model changes with master/independent toggles, new source building,
  explicit unplaced walkover, stable warmed GPU geometry count, mobile/no overflow,
  invalid optional-data fallback, no page/console errors, Sameer/pilot/concept
  inventories and driving-world JSON preserved.
- **Chromium batches 17 and 16 PASS** after integration, preserving fictional-site
  controls and the complete 833 enhanced / 120 withheld pilot inspector.
- Screenshots reviewed: Roysambu, Allsops, new building, unplaced explainer and
  mobile. The explainer was moved to an isolated virtual bay to avoid overlapping
  unrelated park-display terrain; its label was moved outside the structure, and
  its authored stair landings/rails were joined. No real source feature was moved.
- First parallel browser-18 allocation check found one late-uploaded geometry
  (182 vs 181) because a fast selector tour did not render every intermediate view.
  The test now renders two animation frames at each visited view, warms twice and
  repeats twice; the corrected full test **PASS**. This is not a relaxed tolerance
  or an assertion that unvisited scenery must already be uploaded.
- `git diff --check`, module/browser JS and inline-HTML script syntax **PASS**.

Reproduce from the repository root:

```sh
node tests/thika_junctions_tests.js
node tests/construction_batch18_browser_smoke.cjs
```

The browser check requires a running local preview (default port 8080) and the
existing Playwright/Chromium environment settings. Generated screenshots and audit
JSON stay ignored under `data/generated/construction-batch18/`.

## Next evidence-led construction

1. Match the **later additional Allsops road flyover**, its ramps and level ordering
   separately from the two spans acquired here.
2. Acquire the complete **actual Allsops pedestrian crossing**: spans, landings,
   stair/ramp paths, source-node connectivity and current condition. Replace the
   unplaced explainer only when those are known; its generic shape is not evidence.
3. Obtain surveyed vertical profiles, clearances, retaining/cutting geometry and
   pier footprints for Roysambu/Allsops; replace constant-height placeholders.
4. Extend retained local/service-road and surrounding low-rise building coverage;
   named TRM or other commercial landmarks need matched complete plans and
   appearance evidence. Do not fill unknown frontage with disguised fiction.
