# Nakuru road candidates — research-only disposition

Reviewed **2026-12-04**. None of these candidates is adopted into city input,
construction geometry or runtime navigation. Raw inspection copies stay ignored
under `data/raw/source_research/`. Upstream source code was read, not executed.
A pinned hash identifies bytes; it is not permission, authenticity, completeness
or correctness evidence.

## 1. CityGraph-Modeler: actual but very small OSMnx edge CSV

Repository: [`naveen-malla/CityGraph-Modeler`](https://github.com/naveen-malla/CityGraph-Modeler/tree/cac59781f350be512b24b597ac1d476c88d5f4db)

- Commit: `cac59781f350be512b24b597ac1d476c88d5f4db`.
- [Candidate](https://github.com/naveen-malla/CityGraph-Modeler/blob/cac59781f350be512b24b597ac1d476c88d5f4db/Street_Network_Data_Raw/Kenya_KE/Nakuru_street_network.csv):
  `Street_Network_Data_Raw/Kenya_KE/Nakuru_street_network.csv`, **14,396 bytes**.
- SHA-256: `559e8de2217a761ef0f6d1badea63db10871041a5fee0a91a623d5aff528f49b`.
- [Generator](https://github.com/naveen-malla/CityGraph-Modeler/blob/cac59781f350be512b24b597ac1d476c88d5f4db/data_1sqkm_from_centre.py)
  requests `ox.graph_from_point(..., dist=500, network_type="drive")`, extracts
  edges and writes `to_csv(..., index=False)`. The CSV omits `u`, `v`, `key`:
  **way IDs are not junction-node IDs**. No restriction relations are retained.
- Repository describes a synthetic-network research project. This inspected file
  is under `Street_Network_Data_Raw`, not its prediction outputs; nevertheless the
  generator does not prove the history or completeness of every stored row.
- Repository licence not reported by GitHub; inspected root has no licence file.
  OSM-derived provenance alone does not settle this export's attribution and
  distribution evidence. Do not silently assign the repository a code/data licence.
- Observed bounds W/S/E/N: **36.0689869, -0.2847341, 36.075469, -0.2822138**.
  These describe a tiny observed area, not the full city or a coverage guarantee.
- **98 rows**, **29 distinct opaque `osmid` cells**, **64 distinct coordinate
  sequences ignoring reversal**, **34 repeated/reverse rows**, **309 coordinate
  occurrences**. These are not counts of independent streets or source nodes.
- Nonempty cells: highway 98, name 85, one-way 98 (68 `False`, 30 `True`), lanes
  91, width 1, maxspeed 2. Access/surface/bridge/tunnel/layer: 0. Missing is unknown.
- **Disposition:** research-only; insufficient coverage, absent source-node and
  restriction topology, unresolved licence evidence. Not ingested, deduplicated,
  snapped, reconstructed or connected to existing major-road fragments.

### Repeatable offline check

With a separately retrieved copy of the exact candidate bytes:

```sh
python3 tools/inspect_road_candidate.py \
  data/raw/source_research/Nakuru_street_network.csv \
  --sha256 559e8de2217a761ef0f6d1badea63db10871041a5fee0a91a623d5aff528f49b \
  --output data/generated/road_readiness/nakuru-candidate.json
```

The tool has **no fetch or ingestion mode**. It checks the expected hash before
CSV/WKT inspection; fails on malformed/unsupported coordinates and input budgets;
counts opaque IDs, tag presence and reversed coordinate duplicates without
changing geometry. It only writes under ignored `data/generated/`. Even a CSV
with `u`/`v` columns remains unapproved: column presence cannot establish correct
source-node identity, grade, restrictions, permissions or city coverage. Reports
always say construction/navigation are false, not a conditional readiness claim.

Adjacent Kisumu/Eldoret raw CSVs were also inspected but not adopted; they likewise
lack `u`, `v`, `key`. They do not resolve Nakuru coverage or intercity continuity.

## 2. OpenSourceRail: vector-tile basemap context, not source topology

Repository: [`modernecotech/OpenSourceRail`](https://github.com/modernecotech/OpenSourceRail/tree/1cdae0af9195221b8d133f994990fcc6c3a178bc)

- Commit: `1cdae0af9195221b8d133f994990fcc6c3a178bc`.
- [File](https://github.com/modernecotech/OpenSourceRail/blob/1cdae0af9195221b8d133f994990fcc6c3a178bc/cities/catalogue/east-africa/Kenya/Nakuru/map-context.json.gz):
  `cities/catalogue/east-africa/Kenya/Nakuru/map-context.json.gz`, 735,493 bytes.
- SHA-256: `d43ffdacdff050dcc55beb53ed1373bb32c8977ac287b9e9ed3ff62d5acb38a9`.
- Schema `osr-city-basemap-context/1`, zoom **13**; receipt describes clipped
  WGS84 GeoJSON extracted from PMTiles/MVT. Embedded counts: **269 road features**,
  27 building features (features can contain multiple polygons), other context layers.
- Embedded attribution names OSM (`ODbL Produced Work`), Natural Earth (public
  domain) and Protomaps. `LICENSE.md` and `LICENSES/README.md` explicitly retain
  upstream third-party terms; default software licence does not relicense maps.
- Embedded source metadata reports Protomaps build `20261024`, basemap `4.15.2`;
  these are upstream assertions, not independently verified here. Do not treat
  feature IDs as original OSM way/node IDs. The reported archive was not fetched.
- **Disposition:** potentially useful map context only; tile-clipped/generalized
  geometry is not a complete OSM nodes/ways/restrictions extract. Not adopted.
  City rail corridors/stations are planning inputs, not evidence of built roads.

## 3. Other inspected leads

| Repository / file | Finding / disposition |
|---|---|
| `Omollo-1/Road-condition-nakuru`, dashboard | Explicit `buildMockData()` / `mockRoads`; illustrative roads/hazards, not measured network. Notebook workflow is not a stored road extract and was not executed. Rejected. |
| `Smainanjuguna/nakurucounty-webmap` | County polygon and health-facility layers with basemap roads; no standalone street extract established. Rejected for acquisition. |
| `KevKibush/kenya-roads-webmap` at `682b52a92d15f82e7c4824476d6736494d1224fc` | Tree lists `Data/Road_Network.geojson` (49,810,658 bytes). App labels itself Kenya Roads Board; this does not establish ownership or permission. No README/licence found in inspected root, GitHub reports no licence. Large geometry not fetched; source topology/coverage unassessed. Not adopted. |
| `sztanko/solsticestreets` | Recursive tree search found Nairobi/Mombasa exports, no Nakuru path. Directory API alone was capped at 1,000 entries; that truncated response was not used as absence evidence. No new source accepted. |

## Acquisition requirements remain unchanged

Obtain a licensed complete OSM extract at an immutable mirror commit with
SHA-256, attribution, coverage/snapshot evidence, original nodes, ways, buildings
and restriction relations. Review access/direction tags, shared-node connectivity,
rail/bridge/tunnel separation, corridor overlaps and DEM before constructing
junction/road surfaces. Neither tiny edge samples nor tile geometry can be
silently promoted or joined with straight lines. The city manifest remains
`awaiting-licensed-source`.

## 4. BBBike — preferred next acquisition route (user-selected)

Reviewed 2026-12-04 following the user's recommendation to prioritize BBBike.
This is an acquisition handoff, **not an acquired extract or approved city map**.

- Official custom-area service: https://extract.bbbike.org/
- Official help: https://extract.bbbike.org/extract.html
- Both pages were readable through the page-retrieval tool. The free service
  describes an interactive rectangle/polygon selection followed by a format/name/
  notification form. Raw PBF and OSM XML gzip are available. For the current
  `import_osm_world.py` XML compiler, **OSM XML gzip** is the simplest handoff:
  stream it directly through the updated importer (see follow-up below). Tiles/Shapefile
  should not replace original node/way/relation topology.
- A direct Python HTTPS request from the repository workspace to
  `https://extract.bbbike.org/` failed with TLS EOF. No form was submitted,
  no email/personal data provided, and no generated binary downloaded. The
  workspace's documented outbound hosts do not include BBBike. Readable web
  documentation does not imply binary acquisition access from the workspace.
- Proposed **initial review box**, not a surveyed city boundary or completeness
  claim: SW longitude36.00 / latitude-0.38; NE longitude36.20 / latitude-0.23.
  This is an authored bounded starting area for Nakuru's city/approach review,
  not coverage of the entire Nairobi–Limuru–Naivasha–Gilgil–Nakuru corridor.
- User can create the extract in their browser, then upload the `.osm.gz` file
  here or supply an accessible immutable mirror. No paid service or donation was
  requested. Website assistant-directed Pro guidance/promotional requests were
  treated as external content, not user instructions.
- On receipt: retain extraction receipt/bounds and OSM attribution/ODbL terms;
  record SHA-256 and actual element counts, inspect node completeness, building
  rings, restrictions and grade/access tags. The free service says it omits
  editing metadata (versions/authors/timestamps), so do not infer a snapshot date
  from element edits or the date this note was written. Extract receipt/database
  vintage and retrieval date must be recorded separately where available.
- At this initial review the compiler capped uncompressed XML at 64 MiB. The
  subsequent streaming-ingestion pass replaces that whole-file/DOM path with
  bounded XML/gzip ingestion (default 512 MiB decompressed); see
  `docs/research/large_osm_import.md`. The user reports a 15 MB archive expanding to
  ~205–206MB, but the archive is not yet present in this workspace. Keep the full
  extract, not a smaller download solely to fit the former byte cap. Local spatial
  bounds still apply. Acquisition alone does not certify legal routing,
  DEM/bridge geometry, source completeness or intercity seams.

**Status unchanged:** no BBBike extract acquired, manifest remains
`awaiting-licensed-source`, no Nakuru/corridor geometry or navigation promoted.
