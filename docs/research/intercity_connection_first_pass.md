# Research-first intercity connection review

Date: 2026-12-04. Scope: inspect the roads connecting the existing initial city
catalogue before constructing any intercity driving connection.

## Evidence acquired and checked

The existing source manifest
[`kenya_major_roads_mirror.json`](../../data/sources/kenya_major_roads_mirror.json)
pins [Angani's OSM-derived geographic data at commit
81414c26b31af76fad4c96c917c9355c3beb0af5](https://github.com/gflexx/Angani-Labs-Geo-Data/tree/81414c26b31af76fad4c96c917c9355c3beb0af5).
All seven local layer SHA-256 hashes were reverified after acquisition. This is
reproducible source evidence, **not** independent verification of current road
conditions. No source route label is treated as a verified current designation.

The source has simplified major-road centreline fragments and settlement
anchors, not full corridor OSM node topology. It lacks direction/access/turn,
lane/vehicle-limit, bridge/ferry separation and terrain information. Approximate
endpoint snapping in the existing extractor is a selection heuristic, not proof
that two carriageways physically meet. The earlier detailed method remains in
[`rift_western_corridors.md`](rift_western_corridors.md).

## Reproduced findings

The gap-preserving schema-2 extractor and city-context checks pass. Every study
reaches the approximate endpoint areas; **none is source-continuous**.

| Review priority | Corridor study | Source part boundaries | Largest endpoint separation |
|---|---|---:|---:|
| First | Nairobi–Nakuru | 32 | 1,987.41 m |
| First | Nairobi–Mombasa | 47 | 2,510.54 m |
| Next | Nakuru–Kisumu | 20 | 1,303.11 m |
| Next | Nakuru–Eldoret | 19 | 1,331.36 m |
| Later | Kisumu–Eldoret | 20 | 2,119.97 m |
| Later | Mombasa–Malindi | 4 | 1,222.33 m |

These priorities are an initial working choice, not a user-confirmed city order.
The catalogue's Kisumu–Eldoret review-town sequence is an authored study, not an
officially established route. Kakamega has its own source-city viewer but is not
an endpoint in this older six-city corridor catalogue.

The 142 boundaries do **not** mean 142 physically missing roads. Some may reflect
simplification, selection order, omitted junctions or unsuitable endpoint snaps.
Reported separations are spherical endpoint-to-endpoint distances, not missing
road lengths or route distances. No segment is inserted at any boundary.

## Preview and implementation

`tools/build_intercity_review.py` consumes the content-hash/source-pin-validated
corridor output and creates an isolated **research preview**, not a substitute
for the full Nairobi 3D city or driving runtime. It provides:

- Separate SVG polylines for every retained source part, with no gap-spanning
  lines, guessed ramps or city-to-city chords.
- Orange endpoint markers with hover labels and gap tables sorted largest first.
- Exact retained endpoint coordinates in latitude/longitude display order;
  JSON retains explicit longitude/latitude coordinate keys.
- A downloadable `review.json` with source identity, input content hash,
  dropped-waypoint/failure counts, part counts and distances.
- Explicit `drivable: false`, `navigationReady: false`, no-connector and
  source-snapshot limitations, including OSM attribution and ODbL licensing.

Reproduce from the repository root:

```sh
python3 tools/acquire_major_roads.py --fetch   # network only for initial restore
python3 tools/extract_corridors.py --check    # endpoint proximity only
python3 tools/build_city_context.py --check
python3 tools/render_city_map.py --check
python3 tools/build_intercity_review.py
python3 -m http.server 8080 --bind 0.0.0.0 --directory data/generated/intercity_review
```

Open the port-8080 live preview at `/`. This server exposes only the generated
review directory; it is **not** the C++ `/drive` server. All raw data, generated
maps and review outputs remain gitignored. Do not commit the source pack.

## Next construction gate

1. Confirm the first corridor: default Nairobi–Nakuru, then Nairobi–Mombasa.
2. Acquire a licensed, pinned full OSM extract spanning the chosen corridor and
   its review towns, with original node/way/relation identities. Use the gap
   coordinates to target review, not to draw replacement alignments.
3. Reconcile source-node joins at each boundary and the city-pack boundaries;
   review mismatched directions, divided carriageways, bridges and ferry links.
4. Compile access/turn/vehicle limits and establish terrain/deck profiles before
   allowing coach routing. Keep incomplete connections visibly blocked.
5. Run exact-node continuity, grade separation and end-to-end driving tests.
   Do not relax graph snap tolerance merely to report connected cities.

## Validation for this pass

- Seven new unit tests cover distance/axis order, immutable source geometry,
  distinct part rendering/no gap connectors, HTML escaping, malformed geometry,
  contradictory schema/count/continuity flags and missing endpoint geometry.
- Full Python discovery: **524 tests OK, 15 skipped**. The new tests are included
  in the existing CI discovery step.
- The six source-context maps regenerated successfully from the verified data.
- Live research preview binds `0.0.0.0:8080`; HTML/JSON HTTP smoke checks pass.
- No C++ intercity driving connection, native runtime or WebGL rendering was
  implemented or claimed verified in this research-first pass.
