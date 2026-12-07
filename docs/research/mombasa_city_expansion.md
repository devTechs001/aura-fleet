# Mombasa / multi-city expansion research

Research session date: 2026-12-03. This separates acquired geometry from planning
context. No search-result claim about a road project is used to create geometry.

## Acquired candidate accepted for a limited engineering draft

[Verdshy12/HOOD pinned OSM-structured file](https://github.com/Verdshy12/HOOD/blob/f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557/data/routes/mombasa.json)
contains 33,124 coordinate-bearing nodes, 5,034 node-referenced ways and 68
relations. Its `osm2json-universal` generator label, OSM IDs/tags, one-way/access
attributes and complete way-node references support using the existing OSM
compiler without hand drawing streets. This is **not independent authenticity,
completeness or current-condition verification**.

Observed raw bounds are approximately 39.6196416 to 39.6859076 E and -4.0857162
to -3.9930474 N. Full raw bounds include non-road objects; they are not the
rendered city's extent or county boundaries. Relations comprise 34
multipolygons, 28 boundaries, 5 routes and 1 bridge; **zero turn restrictions**.
The runtime compiler accepts 1,119 road ways / 4,307 directed segments and 3,498
simple ground building prisms. Source edit dates cannot establish extraction
time. The original extraction query and snapshot remain unknown.

Only this pinned data file was acquired from that project. Its code, art, car
models, route definitions and application license were not imported or executed.
OSM attribution and ODbL obligations remain applicable to underlying map data;
the manifest does not claim the mirror application license replaces them.
Raw and derived geometry are local ignored artifacts.

## Rejected or insufficient candidates

| Candidate | Finding / decision |
|---|---|
| [sztanko/solsticestreets](https://github.com/sztanko/solsticestreets) | Mombasa GeoJSON is intentionally filtered for solstice street orientations. Not a complete network; rejected as city coverage. |
| [Arthur-Kamau/road-speed-ke](https://github.com/Arthur-Kamau/road-speed-ke) | A109 geometry is coarse authored speed-zone lines; repository data license not established. `verified` properties do not prove geometry accuracy. Not used. |
| [Eminek-marz/AfriTrack_Simulation](https://github.com/Eminek-marz/AfriTrack_Simulation) | Port sample inspected: a few coarse lines/rectangles with authored-looking identities. Not usable as source reconstruction; no geometry imported. |
| [jkkersey/Nairobi-Mombasa-Mapping-Data](https://github.com/jkkersey/Nairobi-Mombasa-Mapping-Data/tree/59b5effcf89775cd976d662db6c6e3f68b88b946) | CC0-consented Mahabir et al. 2018 mapping is slum-area polygons, not building footprints. Not extruded as buildings. |
| [KevKibush/kenya-roads-webmap](https://github.com/KevKibush/kenya-roads-webmap) | Previous regional inventory has no Mombasa/coast/western-city coverage; source rights/date unresolved. Cannot supply intercity links. |

Research downloads remain ignored under `data/raw/research/`; rejected geometry
is not an input to acquisition, compiler or city publication.

## National acquisition still needed

- [Geofabrik Kenya](https://download.geofabrik.de/africa/kenya.html): potential
  complete OSM PBF for properly clipped road/building/corridor extracts. Not
  acquired in this session; the sandbox's outbound host allowlist excludes the
  download host. Do not label it downloaded or imply country coverage.
- [HOT Kenya roads on HDX](https://data.humdata.org/dataset/hotosm_ken_roads):
  potential road geometry, not proof of lane/turn completeness. Not acquired;
  external download hosts are outside the allowlist.
- [EnergyData Kenya roads](https://energydata.info/dataset/kenya-roads-1):
  previously reviewed national inventory metadata, not an acquired source in
  this session. Its CC-BY metadata does not relicense an unrelated GitHub mirror.
- [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints):
  inspected source documentation as a possible broader building input. Actual
  geographic downloads are external; not acquired, extruded or relabeled as
  observed building heights. License/version and local quality must be reviewed
  for whichever concrete release is selected.

The remaining cities have approximate author-selected local frame anchors in
`data/worlds/kenya_city_network.json`. These are not road endpoints and are not
rendered as connected highways. A supplied licensed local OSM extract can pass
through the existing offline compiler and be registered for a catalog city.

## Intercity / coastal project context, not alignment

The official [Kwa Jomvu–Mariakani project page](https://www.transport.go.ke/kwa-jomvu-mariakani-road-project)
was indexed with a January 2024 description of the Kwa Jomvu–Miritini–Mazeras–
Mariakani upgrade. The page fetch failed (HTTP 500); indexed text is only a lead
for later verification. Its then-planned completion date does **not** prove
present completion, lane operation or drivable geometry.

Review current source road references independently from legacy A109/A104/B8
labels. Proposed bypasses, toll expressways and ferries must never be silently
converted to open road connections. The coast, Rift/west and north-coast
sequences in the catalog are **research/acquisition priorities only**. Full
source topology, elevation/bridge separation, restrictions and independent
construction-date review remain release gates.

## Implementation decision

Deliver source-footprint city construction and exact-source-node local
connectivity now; keep unacquired cities and missing intercity corridors
explicitly empty. Use separate local frames, not a distorted national driving
plane. No fictional roads, procedural building fill or straight intercity links
are used to hide missing data. See [delivery guide](../KENYA_CITY_CONSTRUCTION.md)
for reproduction and actual validation results.

## First arterial construction pass

Batch 26 adds optional source-backed arterial pavement and bridge-plan/landmark
references in the existing city viewer. It does not alter the flat source graph,
resolve deck heights, fill an ocean or invent current conditions. See the
[batch 26 source ledger and validation](mombasa_construction_26.md).

## Island streets and bounded water evidence

Batch27 adds additional tertiary street surfaces, two existing market-plan
references and only the two complete simple water polygons established in the
pinned source. Tudor Creek and Kilindini Harbour relations remain incomplete
and unfilled; no complete coastline or physical water/bridge reconstruction is
claimed. See [batch27 ledger and validation](mombasa_island_27.md).

## Named local streets and mapped green space

Batch28 adds 182 whole named local-street surfaces, 24 exact simple green plans
and 131 explicitly artistic palm-inspired trees confined to five mapped parks.
39 estimated-width conflicts and one grade-only source piece remain unpaved.
All raw street/path ways guard the original planting; no guessed park paths,
private plots, facilities or new city/driving links. See the
[batch28 evidence and validation](mombasa_local_28.md).

## Pedestrian source geometry and bounded local gaps

Batch29 audits all 36 walking-class source ways and 47 complete unnamed street
pieces inside explicit review boxes. Adds 39 street surfaces, 19 walking ribbons
and one exact footway area; 12 conflicts and 12 grade/grade-context pieces remain
references. Original node memberships are inspectable, not new graph or legal
route links. Existing palms, earlier construction, city data and driving remain
unchanged. See the [batch29 audit and validation](mombasa_connections_29.md).

## Remaining unnamed residential source ways

Batch30 reviews the other 350 unnamed residential ways in the same bounded
extract: 222 whole estimated surfaces (25.734 km), 123 footprint exclusions,
three explicit unknown-access references and two closed-loop references.
Nine whole-way source sectors are inspection bins, not administrative boundaries.
No service-yard access, new buildings/vegetation, physical grades, graph joins
or driving added. Earlier source data and all prior construction remain intact.
See [batch30 evidence and validation](mombasa_neighborhoods_30.md).

## Deferred closed-source loops

Batch31 separately validates and surfaces the two batch30 closed-loop references
(194.908 m of original polygonal source lines) with welded seam indices and no
centre fill. Both pass whole-strip exclusions; no fitted circles or invented
islands/traffic controls. Earlier selection/status inventories and source graph
remain unchanged; no new driving/access approval. See the
[batch31 source, seam-topology and clearance ledger](mombasa_loops_31.md).

## Remaining source-way and service-access accounting

Batch32 audits276 service and44 short link ways without new pavement/permissions.
Together with the earlier851 distinct selections, this accounts for all1,171
raw highway ways in the pinned bounded extract. Batch31's two earlier loop
revisits do not inflate coverage. Existing1,119-way runtime lane inclusion is a
separate inventory and not public-access evidence. See the
[batch32 source-only audit and remaining gates](mombasa_remaining_32.md).

## Short link-class source strips

Batch33 separately validates/surfaces the44 source links already audited in
batch32 (845.730m). Original vertices/endpoints, eight whole-way sector bins,
individual inspection and independent optional layers; no new source coverage,
junction fill, legal turns or graph/driving changes. All276 service references
and earlier exclusions/palms remain unchanged. See the
[batch33 construction and validation ledger](mombasa_links_33.md).
