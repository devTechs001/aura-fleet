# Rift Valley & Western Kenya corridor geometry research

Research session date: 2026-12-04. This separates acquired corridor geometry from
planning context. No search-result claim about a road project is used to create
geometry; the geometry below is extracted from a single pinned, hash-verified
OpenStreetMap-derived source.

## Goal

Connect **Nakuru, Kisumu and Eldoret** with usable intercity road geometry, as a
prerequisite for later through-driving between the Kenya cities already under
construction (Nairobi, Mombasa). The work is explicitly research-first: find a
*real, licensed, provenance-tracked* source rather than drawing straight-line
links between city coordinates.

## Accepted source for the corridor skeleton

[gflexx/Angani-Labs-Geo-Data](https://github.com/gflexx/Angani-Labs-Geo-Data)
is a GitHub-hosted, ODbL OpenStreetMap-derived dataset. It was generated
programmatically from the OSM Overpass API, cleaned and simplified with Shapely,
and exported as lightweight GeoJSON. Two layers are used:

- `roads_major.geojson` — 5,002 `LineString` features of `highway ∈
  {trunk, primary, motorway}` with `ref`/`name`/`osm_id` attributes. This is the
  **corridor skeleton**.
- `settlements.geojson` — point anchors for cities/towns/villages, used for
  corridor endpoints and waypoints.

Pinned (commit `81414c26b31af76fad4c96c917c9355c3beb0af5`, pushed 2026-11-22):

| File | SHA-256 | Use |
|---|---|---|
| `roads_major.geojson` | `9fe8fb27ea85e289d713f0a9bab0e089a7da4be4e5b3f70fbf7c6e23754fa037` | trunk/primary corridor skeleton |
| `settlements.geojson` | `d3e2255c4d883acb612855665a32453b8cc093d915d026b3fd20a9c743a50804` | city/town anchors |

Provenance manifest: `data/sources/kenya_major_roads_mirror.json`. Acquisition is
hash-verified offline: `tools/acquire_major_roads.py` downloads the single pinned
repository tarball (codeload GitHub host) and verifies each file's SHA-256 before
promoting it into `data/raw/`. No upstream code or assets are executed.

This is **not independent authenticity, completeness or current-condition
verification** of the road network, and the simplification is lossy.

## Method

`tools/extract_corridors.py` reads the catalog corridors in
`data/worlds/kenya_city_network.json` together with their documented `reviewAreas`
(review towns). Each corridor is walked as a sequence of segments between
consecutive waypoints (city → town → … → city). For every segment it:

1. selects all major-road features whose geometry falls inside a buffered band
   (~16.5 km half-width) around the straight segment (equirectangular distance);
2. builds a graph by snapping feature endpoints (~1.3 km tolerance);
3. solves the shortest path **by true length** (haversine) through that graph;
4. concatenates the per-segment polylines.

The result is a stitched centre-line that follows the real road through the
review towns, ref-agnostic (it does not depend on inconsistent `A104`/`A1`/`B1`
tagging in the source).

## Results (extracted 2026-12-04)

| Corridor | Cities | Via review towns | Length (km) | Vertices | Features | Reaches both ends |
|---|---|---|---:|---:|---:|:---:|
| `coast` | Nairobi–Mombasa | Mlolongo, Athi River, Emali, Makindu, Mtito Andei, Voi, Mariakani | 455.0 | 411 | 60 | ✓ |
| `rift` | Nairobi–Nakuru | Limuru, Naivasha | 134.1 | 219 | 41 | ✓ |
| `western` | Nakuru–Kisumu | Mau Summit, Kericho | 175.1 | 279 | 27 | ✓ |
| `north-rift` | Nakuru–Eldoret | Mau Summit, Timboroa | 141.5 | 233 | 24 | ✓ |
| `north-coast` | Mombasa–Malindi | Mtwapa, Kilifi | 113.2 | 119 | 14 | ✓ |

Nakuru, Kisumu and Eldoret are now all connected through the skeleton:
Nakuru↔Kisumu (`western`), Nakuru↔Eldoret (`north-rift`), and Nakuru↔Nairobi
(`rift`) which in turn reaches Mombasa (`coast`). A direct Kisumu–Eldoret link is
not a catalog corridor and was not extracted, but both cities reach Nakuru.

Reference road distances for sanity (KeNHA-aligned routing calculators, 2026):
Nairobi–Nakuru ≈ 160 km, Nakuru–Kisumu ≈ 170–185 km, Nakuru–Eldoret ≈ 150–180 km,
Nairobi–Mombasa ≈ 485 km, Mombasa–Malindi ≈ 115 km. Extracted lengths are
shorter because the simplified major-roads centre-lines omit intersections,
roundabouts and minor deviation; they are topology/connection references, not
survey distances.

## What this skeleton is — and is not

- **Is:** a source-attributed, pinned, reproducible trunk/primary centre-line
  network connecting the city centres through the QA review towns. Suitable for
  world-map connection, route planning topology, and as the authoritative
  intercity seam once full extracts exist.
- **Is not:** a lane-level, navigation- or driving-ready graph. It has **no lanes,
  no lane widths, no access or turn restrictions, no one-way, no surfaces, no
  bridge/ferry separation, and no elevation/DEM**. It is simplified (Shapely) and
  reflects an unknown OSM snapshot (export pushed 2026-11-22). The catalog
  `corridors[]` remain `drivable: false` in the published city-network index, and
  `data/generated/corridor_geometry.json` carries `drivable: false`.

## Rejected or insufficient candidates

| Candidate | Finding / decision |
|---|---|
| [Geofabrik Kenya PBF](https://download.geofabrik.de/africa/kenya.html) | Potential complete OSM extract for properly clipped city + corridor extracts. **Not acquired**: its download host is outside the sandbox allowlist (github.com / codeload / api.github.com only). Do not label it downloaded or imply country coverage. |
| [HOT Kenya roads on HDX](https://data.humdata.org/dataset/hotosm_ken_roads) | Potential road geometry (107 MB GeoJSON). **Not acquired**: external download host outside allowlist. Not proof of lane/turn completeness. |
| [WFP Kenya road network](https://geonode.wfp.org/layers/ogcserver.gis.wfp.org:geonode:ken_trs_roads_osm) | Main-roads OSM extract. **Not acquired**: external host outside allowlist. |
| [EnergyData Kenya roads (KRB/World Bank)](https://energydata.info/dataset/kenya-roads-1) | 366 MB national roads. **Not acquired**: external host outside allowlist; CC-BY metadata does not relicense an unrelated mirror. |
| `Verdshy12/HOOD` | Supplies the **Mombasa** mirror only (`data/routes/mombasa.json`). No Nakuru/Kisumu/Eldoret extracts. Its `all-routes.json` is a small fictional Nairobi driving demo, not corridor geometry. |
| `drwjkirkpatrick-web/ascii-city` | Supplies the **Nairobi** mirror only (`nairobi_osm.json`). No other cities. |
| GitHub code search for `nakuru.json` / `kisumu.json` / `eldoret.json` | Returns mostly small town-list JSON, not full OSM road+building extracts. No usable complete-city mirror found on an allowed host. |

`gflexx/Angani-Labs-Geo-Data` was accepted **only** for the corridor skeleton
(trunk/primary). Its building/settlement layers were not used as city geometry,
and its `roads_major` layer does **not** contain the local street grid or
building footprints needed for a city map.

## Remaining gates for through-driving

- **Detailed city maps (Nakuru, Kisumu, Eldoret, Malindi)** still require a
  complete licensed road + building OSM extract per city (Mombasa/Nairobi pattern).
  None was found on a reachable host; manifests `data/sources/{nakuru,kisumu,
  eldoret,malindi}_mirror.json` are in `awaiting-licensed-source` state.
- Exact source-node seam review where corridor meets city extract; grade
  separation (Rift escarpment ascent/descent, Mau Summit, Timboroa ~2,700 m);
  direction, access, turn restrictions and vehicle limits; DEM + bridge/ferry
  separation; independent geographic and construction-date verification; source
  licenses and ODbL derivative obligations.

## Reproduction

```sh
python3 tools/acquire_major_roads.py --fetch      # pinned tarball, SHA-256 verified
python3 tools/extract_corridors.py               # -> data/generated/corridor_geometry.json
python3 tools/extract_corridors.py --check       # assert every corridor reaches both ends
```

The raw tarball and derived geometry stay under ignored `data/raw/` and
`data/generated/`; only manifests, tools, the catalog reference and these docs are
committed.
