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
4. orients each selected source edge by graph traversal and retains its vertices;
   merges only **exact** endpoint matches, otherwise starts another part.

Schema 2 corrects the earlier flattening/orientation bug. `geometryParts` contains
separate source parts; legacy `geometry` is empty when the result is disjoint.
`sourceContinuous` and `gapCount` expose this explicitly. The snapped graph is a
research aid, not a verified topology: its ~1.3 km endpoint tolerance can
associate unrelated roads. No snap is drawn as a road connector.

The result is a selection of source centre-line fragments near the review
sequence. It does not depend on inconsistent route-reference tags. Missing
settlement anchors are reported as dropped, not fabricated.

## Results (extracted 2026-12-04, gap-preserving schema 2)

| Corridor | Cities | Selected source length (km) | Vertices | Features | Part boundaries / gaps |
|---|---|---:|---:|---:|---:|
| `coast` | Nairobi–Mombasa | 455.0 | 452 | 60 | 47 |
| `rift` | Nairobi–Nakuru | 134.1 | 245 | 41 | 32 |
| `western` | Nakuru–Kisumu | 175.1 | 299 | 27 | 20 |
| `north-rift` | Nakuru–Eldoret | 141.5 | 252 | 24 | 19 |
| `north-coast` | Mombasa–Malindi | 113.2 | 122 | 14 | 4 |
| `kisumu-eldoret` | Kisumu–Eldoret | 127.2 | 262 | 31 | 20 |

The new Kisumu–Eldoret study uses the authored Kakamega/Kapsabet review sequence;
this is not a verified route designation. All six pass approximate endpoint
proximity (`reaches`); **none is source-continuous**. Lengths sum selected source
features (possibly revisited across waypoint segments), omit gap distances and
are **not trip distances**. The earlier claim of a continuous network was too
strong and is superseded by these explicit gaps.

## What this skeleton is — and is not

- **Is:** a pinned, reproducible selection of OSM-derived trunk/primary fragments
  for geographic context and manual corridor research. Five additional pinned
  major-feature layers now support [offline context maps](../CITY_CONTEXT_MAPS.md).
- **Is not:** a continuous seam, routable network, or navigation/driving-ready
  graph. No lane counts/widths, access/turn restrictions, one-way directions,
  surfaces, bridge/ferry separation or elevation/DEM are established. The source
  is simplified and its OSM snapshot date is unknown. `drivable` stays false;
  actual city-network connections remain disabled until exact seams are sourced.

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

`gflexx/Angani-Labs-Geo-Data` was accepted for corridor fragments
(trunk/primary) and now the five documented geographic context layers.
Settlement points are anchors, not city geometry,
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
python3 tools/extract_corridors.py --check       # endpoint proximity only; not continuity
```

The raw tarball and derived geometry stay under ignored `data/raw/` and
`data/generated/`; only manifests, tools, the catalog reference and these docs are
committed.
