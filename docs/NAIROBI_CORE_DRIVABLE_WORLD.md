# Nairobi core — first drivable source world

Status: **source-derived, unreviewed** (`navigationReady: false`, matching the
project baseline policy). This is the first world compiled from the pinned
Nairobi upload that the C++ core can actually load and drive, not a presentation
catalogue.

## What this is

A 4 km-radius clip of the pinned Nairobi extract, compiled with
`tools/import_osm_world.py` into the runtime lane format
(`data/generated/nairobi_core4_world.json`).

| | |
|---|---|
| Origin | `-1.286389, 36.817223` (existing Nairobi anchor) |
| Radius | 4,000 m, complete ways only |
| Road ways | 9,618 |
| Lanes (directed) | 32,377 |
| Street length, counted once | 1,044.2 km |
| Lanes with an onward link | 27,559 |
| Onward links (`next`) | 52,882 |
| Largest connected component | 32,105 lanes (99.16 %) |
| Dead ends | 4,818 (98 % service/residential — driveways and cul-de-sacs) |
| Construction lanes | 12, from 5 source ways |
| World file | 32.1 MB JSON |
| Traffic side | left |

Artifact hashes (SHA-256):

- clip `data/raw/nairobi_core4.osm.gz` — `1aa604d2fa297321c8bcb12f157b8871ea6209468bdd09db0808d8be74e55b05`
- world `data/generated/nairobi_core4_world.json` — `51552554b7a14d0d74344952fd7510b66d07d5b92106be58aba3427cb91e7287`

The clip covers the CBD, Westlands, Parklands, Ngara, Industrial Area, Kilimani,
Lang'ata and the inner Eastlands. It is a **core slice**, not Nairobi County:
the county extract spans ~49 × 31 km and exceeds both the 30 km local-frame
limit and a practical browser-sized JSON.

## Source and provenance

The input is the same pinned upload the project already tracks in
`data/sources/nairobi_upload.json`:

- `devTechs001/maps-data`, commit `3f0f87677e6a195b5035346560db4a4c9519d989`
- `nairobi.osm.gz`, 74,810,553 bytes
- compressed SHA-256 `28f9fdc89f7696eb1a51eb4837512651b2ab1899b5144a3379dbb8eedfe69f8e`
- ODbL 1.0, © OpenStreetMap contributors

The clip is a strict subset: no way split, no node moved, no tag rewritten.
Only coordinate precision changes, from full doubles to 7 decimal places
(~1 cm).

## Reproduce

```sh
# 1. Clip the county upload to the core (streams it once, ~3 min).
python3 tools/crop_osm.py data/raw/nairobi.osm.gz \
    --origin -1.286389 36.817223 --radius-m 4000 \
    --keep-construction --exclude-unsupported-oneway \
    --output data/raw/nairobi_core4.osm.gz

# 2. Compile the runtime world (~10 s).
python3 tools/import_osm_world.py data/raw/nairobi_core4.osm.gz \
    --origin -1.286389 36.817223 \
    --source-url https://github.com/devTechs001/maps-data/blob/3f0f87677e6a195b5035346560db4a4c9519d989/nairobi.osm.gz \
    --source-date unknown \
    --include-construction --spawn auto \
    --output data/generated/nairobi_core4_world.json \
    --max-uncompressed-mib 1024 --max-input-mib 1024

# 3. Validate with the project's own loader (~2 s to compile).
g++ -std=c++20 -O2 -I src -o build/nairobi_core_smoke \
    tools/nairobi_core_world_smoke.cpp src/aura/world/road_network.cpp
./build/nairobi_core_smoke data/generated/nairobi_core4_world.json
```

Both `data/raw/` and `data/generated/` are gitignored, matching policy: the
receipt and commands are versioned, the bulk data is reproduced locally.

## Two compiler additions this required

Both are opt-in; existing fixtures are byte-identical and all pipeline tests
still pass.

**`--include-construction`.** The compiler previously ignored
`highway=construction` entirely, so the five works in the upload disappeared.
With the flag they compile as normal bidirectional lanes with their source tags
kept, a low default speed taken from the class being built (`construction=primary`
→ primary default), and an explicit note that opening status and schedule are
unknown. Without the flag, behaviour is unchanged.

**`--spawn auto`.** Worlds had no spawn, and the loader defaults to lane 0 at
`s = 50 m`; lane 0 here is 33.7 m long, so the default would place the vehicle
past the end. `auto` puts the spawn on the longest lane at up to 50 m along it
(a 4,093.1 m lane in this build). This is a gameplay choice, not source data.

## What the clip excludes, and why

- **Two `oneway=reversible` residential ways** (563613255, 563614231). The
  compiler rejects reversible/alternating direction because it needs lane
  control the runtime does not model. They are dropped explicitly, with the
  IDs printed by the clipper, not silently.
- **Footways, paths, cycleways, steps** — not drivable.
- **Buildings, waterways, POIs** — the clip carries road ways and their nodes
  only, so this world has `featureCount: 0` and no source buildings. Use the
  full-map tiles for visual context; this file is for driving.

## Known limitations

- Planar world: the compiled lane points carry no elevation, so Nairobi's grades
  are flat in this file. Ground heights are sampled into a separate sidecar
  ([NAIROBI_3D_ROADS.md](NAIROBI_3D_ROADS.md)); they are not merged yet.
  Bridge/tunnel topology is retained as tags but decks and clearances are not
  known.
- Lanes share the source carriageway centreline; junction turn curves and
  asymmetric lane counts need engineering.
- Where `maxspeed`, `lanes`, `width`, `surface` are untagged, values are
  inferred and labelled in each lane's `source.inferred` list. They are
  gameplay defaults, not Kenyan legal limits.
- No signal phases, priority rules, turn restrictions beyond node-via
  relations, or lane-level access.
- Construction lanes are source geometry with an unknown opening status — do
  not present them as current roadworks.
- The world ends at a circle boundary; boundary roads are complete ways, so
  they simply stop where the source does.
- `--keep-construction` keeps works anywhere in the county source, so some
  construction fragments sit outside the 4 km core and form separate
  components. They are retained so the works layer is complete, not because
  they are reachable from the spawn.

## Next steps that fit this pipeline

1. **Full county in cells.** Use `tools/partition_osm_cells.py` to cut the
   county into ≤30 km cells, then compile each cell into its own world and
   stream neighbours at the boundary. A single world cannot hold the county.
2. **Native binary graph.** `game-world/` (outside this repo) already packs the
   whole county as 125 k nodes / 288 k directed edges in 9.5 MB with a C++
   mmap loader. That is the better backend for county-scale traffic; the lane
   JSON stays the authoring/debug format.
3. **3D roads and flyovers (implemented — labelled estimates).**
   See [NAIROBI_3D_ROADS.md](NAIROBI_3D_ROADS.md) for the complete 3D status:
   - **Source:** horizontal road centrelines, lane counts, `bridge=*`,
     `tunnel=*`, and `layer=*` tags come from the pinned OSM extract.
   - **Sampled DEM ground (`status: "dem-dsm-not-bare-earth"`):** Copernicus
     GLO-30 (EGM2008) sampled at 10 m stations with ±40 m smoothing via
     `tools/sample_dem.py` and consumed by `aura::world::groundElevationAt`.
   - **Estimated flyover decks (`status: "estimate"`):** class-clearance +
     deck-thickness profiles, relaxed internal joins (`0` steps > 1 cm), 5 %
     approach/exit ramps, DEM retaining skirts, and ~55 m clearance-checked
     piers via `tools/build_bridge_profiles.py`. Never surveyed or legal
     clearances; `measured` labels are blocked unless backed by a 64-hex
     `surveySourceSha256`.
   - **Tunnels (`status: "topology-only"`):** retained in routing topology with
     no fabricated cut-and-cover depth.
4. **Transit overlay.** Project Digital Matatus stops and routes onto the lane
   graph so AI buses follow real lines.
