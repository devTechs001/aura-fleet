# Kenya city context maps — local source review

Nakuru, Kisumu and Eldoret now have reproducible **geographic context maps**, not
completed city street/building maps. The same tools also render Mombasa, Nairobi
and Malindi. All geometry comes from the existing pinned OSM-derived Angani data;
no roads or building footprints are invented. `/cities` and the driving simulator
are unchanged: detailed Nakuru/Kisumu/Eldoret acquisitions remain blocked.

## Reproduce

Python standard library only. No network is used unless `--fetch` is explicit.
From the repository root:

```sh
python3 tools/acquire_major_roads.py --fetch    # initial acquisition only
python3 tools/acquire_major_roads.py            # offline: verify all seven pins
python3 tools/extract_corridors.py --check      # endpoint proximity, NOT continuity
python3 tools/build_city_context.py             # -> data/generated/city_context.json
python3 tools/build_city_context.py --check      # every city has context + a corridor study
python3 tools/render_city_map.py --check         # SVGs + self-contained index.html
```

Open `data/generated/maps/index.html` for the self-contained, responsive review
gallery; the individual SVGs are next to it. No tile service, external font,
JavaScript library or map API is needed. Raw and generated files stay ignored.
Only the tools, manifests, catalog, documentation and synthetic tests belong in
Git. This is local evaluation, not approval to redistribute a verified map.

## Source and provenance

`data/sources/kenya_major_roads_mirror.json` pins repository
`gflexx/Angani-Labs-Geo-Data`, commit
`81414c26b31af76fad4c96c917c9355c3beb0af5`. In addition to `roads_major.geojson`
and `settlements.geojson`, it now pins the SHA-256 and actual byte size of:

| Layer | Purpose |
|---|---|
| `water_bodies.geojson` | Source water polygons/lines/points; Lake Nakuru and Lake Victoria context |
| `railways.geojson` | Source railway context, not drivable geometry or verified operating status |
| `protected_areas.geojson` | Source park/reserve/forest context boundaries |
| `dams.geojson` | Source dam markers |
| `airports.geojson` | Source aerodrome markers (not verified airport operations) |

Acquisition verifies each member before replacing that local file. Both context
tools independently verify their layer inputs against the manifest; the corridor
extractor verifies roads and settlements. The context tools reject changed
corridor content hashes, mismatched source pins and old flattened schema-1
corridors. They require gap-preserving schema 2. No upstream code is executed.

Attribution: **© OpenStreetMap contributors / ODbL-1.0**. Source generation was
lossily simplified with Shapely; the original OSM snapshot date is unknown.
Pinned bytes establish reproducibility, not independent geographic truth,
completeness, legal access or present-day conditions. Observe applicable ODbL
derivative-database obligations before distributing raw or derived geometry.

## Context output

`city_context.json` lists up to five nearest features per context layer within
40 km of each authored city origin, plus corridor-study IDs, selected lengths,
endpoint-proximity and source-continuity flags. Unnamed features retain source
OSM IDs rather than receiving invented names. Distances use a local
equirectangular point/segment/polygon approximation, including holes; **not the
whole lake's centroid**, not a survey or navigation distance. Representative
vertex means are not published as feature locations. Lake Nakuru and Lake
Victoria are therefore correctly included as nearby context for Nakuru and
Kisumu, even though Lake Victoria's whole-feature centre is far from Kisumu.

The maps use a local equirectangular projection, approximately 78 km wide, with
north up, a metric scale bar, an authored city-origin marker and an explicit
context-only legend. Protected-area and water holes remain holes (`evenodd`
fill), and polygons/lines intersecting the map bounding box are retained even
when none of their vertices lies inside it. Source railway points and water
points are not drawn as lines/polygons; context inventory may include them.
Dam/airport point names reflect source tags. Marker overlap and label collisions
are possible; no missing features are procedurally filled in.

## Corridor correction: endpoint proximity is not continuity

The old extractor flattened source features into one polyline, dropped a vertex
at each join and could orient its first edge incorrectly. This could draw
unsourced straight-line connectors. Schema 2 now:

- orients edges from their graph traversal and selects the shortest parallel edge;
- preserves source vertices and merges only **exact** endpoint matches;
- emits `geometryParts` with separate parts at every source gap;
- leaves legacy `geometry` empty for disjoint paths;
- reports `gapCount` and `sourceContinuous` independently from `reaches`.

All six current studies reach endpoint areas in the approximate snapped graph;
**none has continuous source geometry**. The ~1.3 km graph snap is a research
heuristic, not proof of a connection. The map renders separate `M` commands at
gaps; it never draws those graph snaps as roads. Source lengths sum selected
features, may revisit features between review towns, omit gaps and must not be
used as trip distances. A newly authored Kisumu–Eldoret study via Kakamega and
Kapsabet does not establish an official route designation.

For an explicit stricter gate:

```sh
python3 tools/extract_corridors.py --require-continuous
# Expected exit 2 with current data: disjoint fragments remain.
```

No city links are enabled in the published driving network. Exact source-node
seams, detailed streets/buildings, directions, access/turn restrictions,
grade separation, DEM and independent geographic review remain required.

## Validation

```sh
python3 -m unittest discover -s tests -p 'test_*.py'
```

Synthetic regressions cover source-hash rejection, point/line/polygon handling,
nearest-feature ordering, large lake shoreline distances, polygon holes,
bounding-box intersection, projection orientation, SVG text escaping, separate
corridor subpaths, reverse first edges, shortest parallel edges, gap preservation
and the existing acquisition fail-closed behavior. Real-source smoke checks
verify all seven pins, build the six contexts/maps and assert every rendered
corridor edge is a source-road segment. These are implementation checks, not
independent survey validation.
