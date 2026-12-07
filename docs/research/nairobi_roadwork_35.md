# Nairobi source road finish and infrastructure — batch35

Ledger opened 2026-12-04, before implementation. User requests the Mombasa method
for Nairobi, followed by city-linking corridors, poles/pathways/drainage, the
road tunnel entering Mombasa, and polished source-faithful roads/flyovers. User
selected existing repository references and asked us to research the tunnel.

## Delivery order and boundaries

1. This batch: Nairobi source-shaped surfaces/pathways and mapped lamp positions
   in the separate `/cities` viewer. Whole-source strips only; failed geometry,
   access/grade/width and obstacle cases remain explicit references. Do not
   narrow, move, subdivide, bridge gaps or infer junction fills to force a pass.
2. Next: corridor continuity/acquisition and exact city seams. The existing six
   corridor skeletons remain disconnected references, not through-driving links.
3. Drainage/pole coverage, source-evidenced structures and finish passes. No
   invented drain locations, outfalls, pipe slopes/capacities, blanket lamp
   spacing or guessed flyover decks. Preserve approved Sameer and driving world.

Use the pinned Nairobi base and explicit dated supplements, retaining source
node IDs, original coordinates/tags and mixed-date provenance. Existing CC0
Calinou texture references and shared `road_surface.js` supply artistic finish,
not measured road materials. Surface `paved` is not automatically asphalt.
Unknown materials remain visibly identified as unknown. No automatic markings,
kerbs, engineered drainage, signal timing or legal access claim.

## Mombasa entry tunnel research

Two plausible leads are the **Changamwe interchange underpass** and the
**Miritini–Kipevu airport-side covered-road section**. The first search favoured
Changamwe; follow-up results also mention a tunnel on the Miritini SGR link.
Neither is uniquely identified yet. This is not evidence of an intercity
Nairobi–Mombasa tunnel. Identification needs a trustworthy as-built plan or
identifiable imagery binding individual arms/portals/levels.

- Capital FM / KNA, 1 June2022, describes the three-decker Changamwe interchange
  as part of Mombasa–Mariakani Lot1 (Mombasa–Kwa Jomvu). Article fetched/read.
  https://www.capitalfm.co.ke/business/2022/06/government-invest-billions-in-mombasa-in-new-infrastructure-drive/
- Kenya News Agency,19 December2024, reports drainage problems/missing road link
  between Makupa Bridge and Changamwe and an additional culvert. Search excerpt,
  not an as-built culvert/portal survey or current completion proof.
  https://www.kenyanews.go.ke/kenha-to-complete-construction-works-at-makupa-bridge-road/
- Airial travel aggregator excerpt describes Mikindani underpass and A8 overpass.
  Low-authority lead only; do not use its directions as construction geometry.
  https://www.airial.travel/attractions/kenya/mombasa/changamwe-AMsk2l1s
- Forum discussions describe a tunnel/multiple levels but are not primary design
  evidence. Do not turn them into dimensions. A search result at KeNHA's
  `changamwe-interchange-taking-shape` URL actually indexed unrelated Turkana
  content; URL slug alone is not corroboration.
- Tuko,23 November2018, search excerpt of a Miritini SGR–Mombasa link report
  includes a traveller mentioning passage through a tunnel. Direct page fetch
  failed; low-confidence identification lead, not survey/design evidence.
  https://www.tuko.co.ke/283582-breathtaking-photos-road-linking-miritini-sgr-terminus-mombasa-cbd.html
- A2015 forum quotation of Daily Nation describes an airport-side canopy on
  Kipevu–Miritini and a separate security-only tunnel proposal. These must not
  be conflated or promoted to a current public drivable tunnel.
  https://www.skyscrapercity.com/threads/port-reitz-moi-international-airport-road-mombasa-6-4km-u-c.1844512/
- Search results for “New Mombasa105 East” refer to a fictional game highway:
  excluded entirely. Rail tunnels, airport security proposals and proposed
  Likoni crossings are not this road feature.

No outside application code, imagery, geometry or assets acquired from these
pages. Current road designation/operation and complete portal/deck/clearance
geometry still require verification. Do not mistake a dated works notice or
project rendering for an as-built surveyed road.

## Gates to record during implementation

Pinned-input compiler contracts; exact canonical-city road/node/edge binding;
complete known building/tree/water exclusions; full body/envelope topology;
no roads forced past mapped obstacles. Mapped infrastructure must retain source
identity; absent mapping must not be called absence on the ground. Metric UVs,
material grouping, no per-pole point lights; finite/bounded batched geometry and
idempotent disposal. Desktop/mobile Chromium, city switching, optional-data
failure, source-city/driving invariance, native/UI and existing road regressions.

## Implemented source inventory and geometry

`tools/build_nairobi_roadwork.py` reuses the verified base mirror
`7343dd971f147d5380f63da0125e396c6a6dc4ccd75bdc05a34b8c2cbbc6a0b3`
and the **same three pinned supplemental files/shared-node refresh allowlist**
as the existing Nairobi compiler. No new remote map inputs. Output binds to the
canonical city's773 ways/2,128 directed segments/1,225 building prisms, not the
older pre-supplement581-way inventory. Original node IDs/coordinates/tags and
mixed-date provenance retained; no city/driving payload edits.

- **381 complete road strips:43,585.25247031926m**.
- **70 complete mapped path strips:7,110.633348662544m**.
- **484 whole ways stay references**, out of773 road +162 walking source ways:
  291 service/major-road review,90 known-obstacle conflicts,70 unresolved grade
  or exact-node grade adjacency,16 closed sources,8 strip-geometry failures,
  5 stairs,2 areas,1 access refusal,1 ambiguous water-tagged footway. Some service
  ways fall under the earlier grade/access refusal, so291 is not a service count.
- **3 mapped lamp nodes**,2 unobstructed positions displayed as6m upright poles
  with small globe heads (artistic symbolic forms, not authentic bent-mast
  reconstruction). One stays a source-road-envelope reference. No point lights,
  invented spacing/cables/traffic controls or claim of complete pole coverage.
- **0 mapped drain/ditch ways** in this retained input. This is a mapping gap,
  not zero drainage in Nairobi. No drainage construction/capacity claim.
- **20 complete mapped water polygons** are exclusion guards. One open
  water-tagged footway stays ambiguous/reference-only: no inferred water closure.
  The268 mapped tree positions are unchanged; conservative crown-square guards
  use `heightM*.36+.15` half-extent +0.4m clearance. This exceeds the existing
  source-tree artwork's radial bound; these are artistic model envelopes, not
  species/survey measurements. Green-space boundaries are not obstacles to
  their own mapped paths; no additional paths or park landscaping are invented.

Whole strips are tested once. No edge pruning, repeated subdivision, shifted
source geometry or narrowed widths to obtain clearance. Default6m road (7m trunk)
and1.8m path widths are explicitly illustrative; finite source width tags retained
within conservative display budgets. Shoulders0.4m road/0.15m path each side.
Areas, closed loops, stairs, unknown grade/access and motorway/service references
are not converted to flat continuous roads. Body containment, simple offset
boundary, consistently wound nondegenerate triangles/convex quads and complete
known building/water/tree polygons checked. No gap bridges/junction infill.

Independent accepted-envelope minima: buildings **0.49400881787982015m**,
water **1.8312460952013225m**, tree square **0.4232665335992516m**, against0.4m
model guards. Narrow margins are not survey tolerances or permission to build.
Combined envelope316,358.0293576785m²/body279,416.3007631227m²; no area unions
or engineered/legal intersection continuity inferred from overlapping displays.

## Appearance and viewer controls

`/cities?city=nairobi&finish=kenyatta` has five bounded study cameras and938
source inspections (935 ways +3 lamp nodes). Independent road/path/lamp/reference
controls; references initially hidden. Selecting a withheld feature makes its
nonphysical reference visible. Individual `finish=way/...` or `finish=node/...`
deep links preserve source identity. Original source-centreline toggle remains
separate from the new surfaces; lines are not road paint.

Source-tag dispatch yields324 accepted asphalt strips,2 sett studies and125
unknown-material artistic asphalt fallbacks. `surface=paved` remains unknown,
not asphalt. Metric UVs follow original source distance and cross-section,
normal/roughness maps use the repository's pinned CC0 road/stone references.
No new copyrighted image assets or remote texture requests. Artist-chosen repeat
scale is not measured aggregate size. Source-bound surfaces are still a first
finish pass, **not finished photorealistic streets, road markings or ride feel**.

The shared road-surface shader gives bounded variation, subtle internal dusty
edges and reversible dry/wet darkening/roughness. Moisture slider is appearance
only, not rain/drainage hydraulics, grip, tyre-noise or pothole simulation. New
Nairobi viewer output uses sRGB/ACES to display the PBR finish; legacy Mombasa
output remains unchanged. No lamp floods, mirror-metal asphalt or invented paint.

Seven batched pavement meshes: roads4144 shoulder vertices, body3434 asphalt +710
unknown; paths754 shoulder vertices, body720 unknown +14 asphalt +20 sett.
No triangle indices cross between source ways. Two instanced lamp batches for
exactly two poles, plus two nonphysical reference-line objects. Materials and
textures shared within a city instance, bounded and disposed once on switches.
Optional evidence includes a stable content checksum (corruption detector, **not
an authenticity signature**) checked before construction, plus canonical node/
edge/tag/frame validation. Missing renderer/invalid evidence hides only this
finish; original city/inspection remains usable with a warning.

## Local targeted validation so far

Five new compiler contracts and12 preview-launcher tests pass; pinned real-source
reproduction passes. JS source binding, independent polygon distances, body/strip
area/topology/midpoints/reversal, coherent policy refusals, malformed data/checksum,
material unknown dispatch, metric finite UV/index ranges, reversible wetness,
fixed lamps/path clearance and idempotent resource disposal pass.

Chromium35 passes desktop/mobile, five views/938 inspections, independent visible
layers, moisture appearance, source deep links, invalid evidence/missing renderer
fallback, unchanged source-city/driving and Mombasa141 runs/131 palms. No console/
page errors. Desktop source-road/path/lamp and mobile screenshots reviewed.
Warmed geometry includes the viewer's engineering grid: fit full extents before
comparison, rather than mistaking lazy grid allocation after visiting Mombasa
for an overlay leak. City-switch and repeated-tour allocations then stay stable.

Generated preflight/geometry/browser audits and screenshots remain ignored under
`data/generated/construction-batch35/`. Source database stays attributed to
© OpenStreetMap contributors / ODbL-1.0; texture credits remain in
`assets/environment/README.md`.

```sh
python tools/build_nairobi_roadwork.py
node tools/review_nairobi_roadwork.js
python -m unittest discover -s tests -p 'test_nairobi_roadwork.py' -v
node tests/nairobi_roadwork_tests.js
# with Playwright/compatible Chromium and live native server:
node tests/construction_batch35_browser_smoke.cjs
```

## Next batches — explicitly not delivered here

1. Audit exact corridor/city source-node continuity, direction/access and terrain
   on each city link. Current major-road skeletons lack source-node evidence and
   use approximate snapped study topology: never publish those as real seams.
2. Resolve Changamwe versus Miritini–Kipevu covered-road identity and acquire
   corroborating portal/arm/deck/clearance evidence;
   do not turn the provisional research identification into a guessed tunnel.
3. Acquire mapped drainage/inlets/outfalls and additional lamp/support positions,
   verify footway widths/accessibility and demonstrate conflict-free placements.
4. Refine verified junctions/flyovers as built, lane/edge marking conventions,
   grade/kerb/drain interfaces, road finish and driving integration only after
   their evidence/collision/access tests. No wholesale geometric smoothing or
   idealised flyover ramp generated from a road name or photo alone.

## Broader regression notes

Full355 Python tests and native CTest2/2 pass. The broader JS run exposed two
**pre-existing test-harness assumptions at this branch's base**, not road regressions:
`current_fleet_tests.js` sliced past the static roster into the launched-vehicle
loader and counted its legitimate `vehicles/` strings; now it inspects just the
static initializer while preserving current-factory/retired-ID checks.
`scene_boot_tests.js` lacked `document.getElementById` used by the actual boot
status update; its fake DOM now supplies the same existing node map. Both pass
without changing the production vehicle launcher or scene boot controller.
Remaining JS/UI/offline checks are rerun after these harness repairs.

Earlier Chromium34 and33 both pass on the new live build, including repeated
city switches through the new Nairobi finish, preserved Mombasa inventories and
unchanged source-city/driving worlds.

## Final local regression record

**355 Python tests, all96 JavaScript suites, native build/CTest2/2, UI production
build/typecheck/unchanged committed bundle, full offline preview preparation and
standalone no-renderer preflight PASS.** The all-JS sweep was repeated in full
after the two baseline harness repairs, not merely the newly added suite.
Chromium35 desktop/mobile passes with14 warmed geometries and no page/console
errors; earlier Chromium34/33 pass. Known inputs and driving payloads unchanged.
This validates implementation consistency, not on-device performance, geographic
survey accuracy, physical construction, legal access or complete road coverage.
