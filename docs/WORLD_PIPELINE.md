# Kenya world construction pipeline

**Implementation date: 2026-12-03.** Start here before adding more procedural
Kenyan streets. Read the [research and construction specification](research/kenya_world_construction.md)
for the geography, physics, climate, material, vegetation, sound and tooling decisions.

**Latest continuation:** [Nairobi source-geometry draft](NAIROBI_SOURCE_DRAFT.md)
now acquires a pinned, historical OSM-attributed mirror and constructs source
building prisms with polygon contact. Original snapshot date and restriction
relations are unavailable; this is not a verified current extract.

## What exists, and what does not

| Deliverable | Status |
|---|---|
| Retired procedural worlds | The compressed city blockout/generator and old demos are removed. Two small synthetic maps remain only under `tests/fixtures/worlds/` for shared-physics regression. [Removal audit](LEGACY_WORLD_REMOVAL.md). |
| `import_osm_world.py` | Offline streaming compiler for **complete local OSM XML / gzip** extracts. Preserves road geometry, node identity, source tags, building/waterway geometry and provenance. Produces a world loadable by the C++ core. |
| `world_inspector.html` / `/survey` | Engineering map: pan/zoom, layers, source footprints, city anchors, directed paths, road selection, connectivity and uncertainty warnings. Opens compiled JSON locally; files are not uploaded. |
| `osm_local.osm` / `.json` | **Synthetic** regression fixture near a Nairobi coordinate origin. It is NOT actual Nairobi streets or a downloaded OSM extract. |
| Metro 360° atlas | Existing preview `/atlas`: pinned inventory centerlines for Nairobi/Kiambu/limited Machakos, 41 detail cells, city-scale camera and source-part tours. Local evaluation only; source rights/date unresolved; no invented driving graph. [Scope and use](METRO_360_ATLAS.md). |
| Geographic sunlight | Opt-in scenario-date/location NOAA sun approximation drives core darkness and browser sun direction. Nairobi acquisition enables it; map snapshot date stays unknown. Moon remains stylized. See [scope and authoring](GEOGRAPHIC_SUNLIGHT.md). |
| Regional climate | Opt-in C++ weather authoring, four regional presets, seeded smooth transitions, seasonal rain shapes, dawn fog, wind, temperature-aware melt, manual overrides. Numeric tuning is not measured climatology. |
| Nairobi / Mombasa source acquisition | A small historical **Nairobi mirror** is locally acquired/reproducible; see `data/sources/nairobi_mirror.json`. Its original OSM date is unknown and relations absent. Reviewed complete Nairobi and Mombasa extracts, national PBF, DEM, surveys and authentic audio remain pending. |
| Full 3D Kenyan city construction | Pending reviewed source extracts, elevations, lane/junction engineering and assets. Simple source building rings now become browser prisms and planar polygon collision. Production terrain/3D Jolt meshes, authentic facades, relation holes and reviewed traffic are still pending. |

**Do not describe this change as an accurate, complete Kenyan map or a finished
photorealistic simulator.** The working importer makes it possible to start that
construction without treating fictional content as evidence.

**First drivable slice:** [Nairobi core world](NAIROBI_CORE_DRIVABLE_WORLD.md)
— a 4 km CBD clip compiled into the runtime lane format (32 k lanes, construction
included, spawn authored), loadable by the C++ core today. It is a core slice,
not the county. The follow-on grades/decks/mesh work is scoped in
[NAIROBI_3D_ROADS_TODO.md](NAIROBI_3D_ROADS_TODO.md); ground grades are already
sampled from Copernicus GLO-30 and recorded in
[NAIROBI_3D_ROADS.md](NAIROBI_3D_ROADS.md).

## Run and inspect

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j4
ctest --test-dir build --output-on-failure

# Rebuild pinned Nairobi source geometry and launch the current preview.
python3 tools/run_preview.py
# http://<preview-host>/       existing 3D simulation
# http://<preview-host>/survey source/engineering inspector
# http://<preview-host>/2d     current 3D client (old 2D view retired)
```

The server binds `0.0.0.0:8080`; set `AURA_WEB_PORT` to change it. Browser calls
are relative to the same host. There are no API keys, online tile requests or
localhost-only backend URLs. The inspector's **Test fixture** button loads the
synthetic importer example and visibly labels it as such. **Open world JSON**
loads another file in the browser only; it does not replace the running sim.

In the 3D client's command menu (`Tab`), select a **Kenya Regional Climate**
preset. Selecting one releases prior rain/fog/snow/wind manual overrides.
Subsequent manual controls override their own channel. `Scenario Rain` releases
only rain to the active regional generator (or the delivery scenario if regional
mode is off). `Scenario Weather` disables regional generation; current weather
and retained road moisture are not instantly reset. Region selection does **not**
teleport the vehicle or imply the current location has been geolocated.

## Acquire a real local extract

1. Obtain the Kenya `.osm.pbf` snapshot from the
   [Geofabrik Kenya page](https://download.geofabrik.de/africa/kenya.html).
   Record its actual snapshot date and SHA-256. It is a large external input;
   do **not** commit it or its raw derivatives.
2. Inspect the proposed first-cell bounds in `data/worlds/kenya_build_plan.json`
   in QGIS. They are **authoring AOIs**, not surveyed boundaries or claims of
   feature completeness. Expand them if necessary to include full junctions,
   restriction relations, ramps and connecting ways.
3. With **osmium-tool** installed in a GIS environment, extract *complete ways*
   and convert to XML. `osmium`, GDAL, QGIS and Blender are planned external tools,
   not installed by this repository. Example for the proposed Nairobi CBD cell:

   ```sh
   mkdir -p data/raw data/generated
   # Put the acquired country snapshot at data/raw/kenya.osm.pbf.
   osmium extract --bbox 36.808,-1.300,36.831,-1.276 \
     --strategy complete_ways data/raw/kenya.osm.pbf \
     -o data/raw/nairobi-cbd.osm.pbf
   osmium cat data/raw/nairobi-cbd.osm.pbf -o data/raw/nairobi-cbd.osm
   osmium check-refs data/raw/nairobi-cbd.osm.pbf
   ```

   `complete_ways` does not guarantee every restriction relation's other ways
   lie in the clip. Retain/re-extract relevant relations and their members;
   inspect and expand the extract rather than deleting a restriction to make
   compilation pass. Multipolygon relations need a later polygon assembler.

4. Compile the small XML, supplying the **real snapshot date**, not today's
   date unless they are the same:

   ```sh
   python3 tools/import_osm_world.py data/raw/nairobi-cbd.osm \
     --origin -1.286389 36.817223 \
     --source-url https://download.geofabrik.de/africa/kenya.html \
     --source-date YYYY-MM-DD \
     --output data/generated/nairobi-cbd.json
   ```

   Replace `YYYY-MM-DD` with the actual date. The compiler validates the date,
   not the veracity of the supplied provenance. Do not set `--synthetic` for a
   real extract. The recorded hash covers the exact input XML, not the upstream
   country PBF; keep the latter's hash separately in the acquisition manifest.
5. Open the compiled JSON in `/survey`. Review inferred values and every
   warning; compare the alignment and node connectivity with the source in
   QGIS. Check disconnected islands, permitted turns, service access,
   bridge/tunnel layers and clipping boundaries. Some dead ends are legitimate.
6. To run a compiled draft in the simulation, copy it into the ignored
   `data/generated/` storage and set an **absolute server-side path**:

   ```sh
   AURA_WORLD_FILE="$PWD/data/generated/nairobi-cbd.json" ./build/aura_web_preview
   ```

   This path is an operator environment variable, not a browser-supplied URL.
   Compiled drafts are **planar**, not street-legal traffic simulations. They
   have no delivery zones, procedural roadside buildings or generated signal phases.
   Simple source building rings use the height-provenance policy below.
   Vehicles may stop at extraction boundaries. The prototype's local-lane
   autopilot is not an intercity route planner.

The sandbox network permits only selected package/GitHub hosts for direct
requests. The full Geofabrik dataset was not downloaded here; the compiler is
intentionally offline so a properly acquired snapshot can be supplied from any
approved GIS workstation or storage system.

## Compiler contract

### Geometry and units

- Input: OSM XML (`.osm`) or gzip-compressed XML (`.osm.gz`); gzip is detected
  from its signature. Both input and decompressed XML default to **512 MiB**
  budgets, with explicit `--max-input-mib` / `--max-uncompressed-mib` overrides
  up to 1024 MiB. XML is event-parsed and gzip is streamed, not expanded into a
  full-file byte buffer or DOM. This supersedes the old 64 MiB XML cap.
- Safety budgets:3 million OSM records,12 million node/member references,
  100,000 references per record, 1,024 tags per record, 64 XML levels and 20 million
  XML elements. A budget failure rejects the import; it never silently drops
  roads/buildings to fit. Retained record dictionaries and world geometry still
  require memory proportional to source complexity. Not a country-scale compiler.
- No live Overpass calls, automatic downloads, OSM edits or API credentials.
  DTD/entity declarations are rejected by the XML parser, including encoded and
  chunk-split declarations. Gzip truncation/CRC failures reject the import.
- `geo.source.sha256` remains the SHA-256 of **XML bytes**, preserving plain-file
  provenance. Gzip imports additionally record `compressedSha256`, `compression`,
  `inputBytes` and `uncompressedBytes`. Source snapshot date can explicitly be
  `--source-date unknown` (JSON null); do not substitute retrieval date.
- CLI output uses streaming JSON serialization and same-directory atomic replace.
  Parse/validation/serialization failures preserve any previous output. The
  output path must differ from the source; keep raw archives under `data/raw/`.
- Origin: WGS84-style latitude, longitude supplied explicitly. Output uses a
  bounded local spherical equirectangular approximation, **1 metre : 1 metre**,
  `+x east, +y north`; inverse defined by `earthRadiusM` and the origin.
- All way nodes must exist. Non-finite/out-of-range coordinates, duplicate node
  or way IDs, segments collapsed at the 1 mm output resolution and geometry over
  **30 km from the origin** are errors. Nonzero sub-25 cm control links are kept
  and reported for review, not deleted. The radius is an engineering safety bound, not an accuracy proof.
- No simplification, smoothing, national-distance compression, snapping of
  nearby streets or invented straight lines over missing points.
- This approximation is **not survey-grade** and has no EPSG designation or
  vertical datum. Use PROJ/GDAL + tile-local transforms for production tiles;
  Kenya spans UTM zones and the equator. Do not treat all of Kenya as one UTM
  zone or one single-precision physics world.

### Full BBBike Nakuru extract: local import

Keep the full original archive. A reported ~15 MB `.osm.gz` expanding to
~205–206 MB XML fits the new default byte budgets; actual geometry, record counts
and restrictions still need validation after the file is supplied. Place it under
ignored `data/raw/`, then run:

```sh
python3 tools/import_osm_world.py data/raw/nakuru.osm.gz \
  --origin -0.3031 36.08 \
  --source-url 'REPLACE_WITH_ACTUAL_BBBIKE_EXTRACT_RECEIPT_URL' \
  --source-date unknown \
  --output data/generated/nakuru_source_draft.json
```

Replace the provenance placeholder with the actual extract receipt/source URL;
this option records provenance and does not download anything. If an authoritative
snapshot date is documented, use that date instead of `unknown`. Retain receipt,
extraction bounds, OSM attribution and ODbL obligations with the original file.
The command accepts the compressed file directly; no 205 MB upload/decompression
is required by the importer. It does **not** change Arena attachment-upload limits.
No real Nakuru extract was available when this feature was tested.

`acquire_city_draft.py` remains the pinned **JSON mirror** acquisition path, not
an XML/gzip adapter. Do not pass `.osm.gz` through that JSON path or promote the
awaiting-source manifest merely because the generic importer supports large files.
Import success remains an unreviewed draft, not routing/build readiness.

The 30 km origin radius and complete-way/restriction checks remain strict. If
an extract exceeds the local spatial bound, preserve the full archive for a
subsequent source-preserving multi-cell workflow; do not shrink/delete source
coverage or disable geographic safeguards to make a city world load.

Implementation, measured test limits and remaining scope:
[`research/large_osm_import.md`](research/large_osm_import.md).

### Supported road topology

- Major motor roads, links, residential/service/living streets, unclassified
  roads and tracks. Footways, cycleways, areas, construction and proposed
  highways are not drivable output.
- Basic access precedence: `motorcar`, `motor_vehicle`, `vehicle`, `access`.
  `no`, `private`, `agricultural`, `forestry` exclude a road from this public
  car-oriented draft. Bus/HGV/destination/private permissions still need review.
- OSM ways are split at shared nodes and control nodes. IDs are allocated in
  sorted source way/segment/direction order. They are repeatable for identical
  input; inserting earlier ways can renumber runtime IDs. Persistent identity
  is `(wayId, segment, direction)` plus source node IDs, not the runtime integer.
- `oneway=yes/1/true/-1/no/0/false`, implicit roundabout/motorway direction.
  Alternating/reversible modes fail rather than inventing traffic control.
- `next` connects **identical source node IDs**, not lines crossing in XY.
  The bridge/layer tags remain attached; crossing a bridge in plan view does
  not create a junction. No automatic U-turns. A genuine shared-node connection
  is retained even when source layer tags differ: source topology needs review.
- Unconditional one-from / one-node-via / one-to `no_*` and `only_*`
  restrictions are applied. Via-way, conditional, same-way U-turn and
  vehicle-specific/exception restrictions fail when relevant to retained roads.
  Their full maneuver semantics require a richer junction graph.
- Extract omissions cannot be detected if an entire relation is absent. This
  is another reason every output explicitly has **`navigationReady: false`**.

### Attributes and environmental features

- OSM source tags are kept per directed path. Basic `maxspeed` and directional
  variants support numeric km/h and mph. Non-numeric/conditional speeds use
  clearly marked gameplay fallback values, **not legal speed limits**.
- Surface tags map to the existing eight runtime presets. Concrete/paved and
  other approximate mappings are labeled inferred. Missing speed, lanes,
  surface, width and dry friction retain explicit inference metadata.
- Width is the full source carriageway width; the current bridge's lateral
  offset convention is retained. Asymmetric lanes, single-track passing,
  dedicated turn lanes and physical intersection connectors are **not** fully
  modeled. Opposing paths still share the mapped source centreline.
- Building footprints, waterways, land cover and tagged point POIs are retained
  as **plan-view source features**. Simple closed building rings also compile to
  runtime prisms, with source or explicitly inferred height. Materials, discharge,
  bathymetry, pump counts and traffic-signal phases are not inferred as observations.
- Polygon relations/holes, river/lake surfaces, restrictions on specialized
  fleets and traffic-light programs need later authoring. The importer never
  claims that preserved waterways/POI metadata already drives hydrology or acoustics.
- Output suppresses automatic roadside buildings and uses connector biomes to
  avoid invented urban crossings, fuel stations and street furniture. This is
  deliberately sparse until sources are engineered.

### Source buildings (compiler schema version 2)

`environment.sourceBuildings` stores simple rings (3..512 vertices, no repeated
closing point), source ID/name, height, floors and explicit `heightStatus`.
Self-intersections, degeneracy, available multipolygon members and elevated
structures are excluded rather than turned into solid boxes. Unknown holes in
relation-free mirrors cannot be recovered. Height priority is source `height`,
then labeled `building:levels × 3.2 m`, then labeled 9.6 m default. A tagged height
is not a verified measurement.

The browser and planar C++ collision consume the same ring. The old Godot demo
is removed; this is not full 3D collision or building interiors.
See [the Nairobi continuation notes](NAIROBI_SOURCE_DRAFT.md) for limitations,
counts and reproduction. Source-file drafts default to no AI and autopilot off;
`AURA_TRAFFIC_COUNT` must remain `0`; the old AI fleet is retired.

### Validation output and release gates

`geo.validation` reports lane/way/feature counts, weak components of the
**directed-link graph treated as undirected**, directed sinks, applied
restrictions, status and warnings. It does **not** assert full physical road
connectivity, legal turning completeness, gradient/clearance correctness,
route optimality, asset quality or geographic accuracy.

A release cell needs human-reviewed source provenance, valid attribution,
vertical road/deck alignment, authored safe junctions and signal programs,
per-wheel road/terrain collision consistency, asset/licensing review and
physical driving tests. No compiler output currently passes those release gates.

## Reproduce the offline fixture and tests

```sh
python3 tools/import_osm_world.py tests/fixtures/osm_local.osm \
  --origin -1.286389 36.817223 --source-url synthetic:osm_local \
  --source-date 2026-12-03 --synthetic \
  --output tests/fixtures/osm_local.json
python3 -m unittest discover -s tests -p 'test_*.py' -v
ctest --test-dir build --output-on-failure
```

Python tests verify projection/inverse, deterministic compilation, units,
one-way/access, internal junctions, physical endpoint continuity, turn
restrictions, grade-separated non-connections, provenance, preserved features,
invalid XML/nodes/coordinates, unsupported restrictions and failure behavior.
C++ tests load the compiled fixture in the real bridge, exercise its environment
and verify regional weather continuity, bounds, seasonality and manual overrides.

## Plan-view engineering audit

Run `python3 tools/audit_world.py WORLD.json --report data/generated/audit.json
--annotated-world data/generated/audited.json --fail-on-errors` (one line), then
open the annotated world in `/survey`. The Nairobi acquisition attaches the audit
automatically. Findings are review candidates, not repairs or navigation approval.
See [audit scope, results and fingerprint checks](WORLD_ENGINEERING_AUDIT.md).

## Optional DEM ground & labelled bridge profile sidecars

Compiled lane worlds remain planar by default. For 3D corridor/core studies,
`tools/sample_dem.py` samples a Copernicus GLO-30 COG tile along each lane and
`tools/build_bridge_profiles.py` derives `status: "estimate"` deck/ramp
profiles (`--ground`, `--apply`, `--export-preview`), consumed by
`aura::world::roadElevationAt` and `tools/web_preview3d.html`. Tunnels remain
`status: "topology-only"`, and any height labelled `measured` is rejected unless
accompanied by a 64-hex `surveySourceSha256`. See [NAIROBI_3D_ROADS.md](NAIROBI_3D_ROADS.md).
