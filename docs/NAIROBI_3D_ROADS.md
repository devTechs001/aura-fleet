# Nairobi 3D roads — ground grades

Status: **Tasks 1–2 complete** (ground elevation and estimated deck profiles).
Export and meshes are still open; see
[NAIROBI_3D_ROADS_TODO.md](NAIROBI_3D_ROADS_TODO.md).

This page records what the ground heights and deck profiles are, where they came
from, how they were processed, and what they must not be used for.

## Source

| | |
|---|---|
| Product | Copernicus DEM GLO-30 Public (2021 release) |
| Tile | `Copernicus_DSM_COG_10_S02_00_E036_00_DEM` (covers 2°S–1°S, 36°E–37°E) |
| File | 38,977,060 bytes |
| SHA-256 | `e7984d6826564293fff54b518250b9e3f8b0fd68b119d618ae6f66a515d145ed` |
| MD5 | `2cac31b2ce2652c211fcbb94972fd3f1` — equals the S3 ETag |
| Vertical datum | EGM2008 geoid (orthometric), per the product spec |
| Surface model | **DSM** — buildings, infrastructure and canopy are in the heights |
| Licence | Copernicus DEM free and open licence (GLO-30 Public) |
| Receipt | `data/sources/nairobi_dem.json` |

No geoid conversion was needed: the product is already orthometric. Bulk data
stays in `data/raw/dem/` (gitignored); only the receipt is versioned.

## Method

`tools/sample_dem.py`:

1. Project each lane vertex from the world's local metres back to WGS84 with
   the same spherical frame the compiler used (R = 6,371,008.8 m).
2. Sample the 3×3 pixel neighbourhood and take the **25th percentile**. This
   reduces, but does not remove, building/canopy bias in the DSM.
3. Resample the lane profile at uniform **10 m** stations, then apply a
   centred moving average with a **±40 m** half-window. This removes
   pixel-boundary steps on sub-metre OSM segments.
4. Report heights back at the original vertices.

The 3×3 window is a bias-reduction heuristic, not a bare-earth correction.

## Result on the core world

| | |
|---|---|
| Lanes | 32,377 |
| Vertices | 121,440 |
| Ground range | **1,605.9 – 1,872.2 m** |
| Grade p50 | 0.47 % |
| Grade p95 | 4.64 % |
| Grade p99 | 8.64 % |
| Lanes over 12 % | 371 (flagged per lane) |
| Lanes over 20 % | 103 (flagged per lane) |

Steep lanes are listed in the sidecar under
`summary.grade.over12PercentLaneIds`; they are mostly short service driveways
at DSM edges. They are flagged, not silently averaged away.

Output: `data/generated/nairobi_core4_ground.json` (1.8 MB), indexed by lane id,
each entry `[[station_m, ground_m], ...]`.

## Cross-check

Copernicus was compared with an independent SRTM 30 m service and with the
published airport elevation. These are sanity checks, **not** a survey.

| Point | Copernicus | SRTM 30 m | Δ |
|---|---|---|---|
| CBD origin | 1,670.7 m | 1,667.0 m | +3.7 m |
| KICC | 1,670.3 m | 1,668.0 m | +2.3 m |
| Railway Station | 1,665.5 m | 1,661.0 m | +4.5 m |
| JKIA | 1,619.9 m | 1,607.0 m | +12.9 m |

JKIA's published elevation is about 1,624 m, closer to Copernicus than to the
SRTM sample. The often-quoted "Nairobi 1,795 m" is not CBD ground; both DEMs
put the CBD near 1,670 m.

## Flyover deck profiles (Task 2)

`tools/build_bridge_profiles.py` turns the 114 OSM bridge ways into estimated
deck profiles. OSM records that a way is a bridge and its layer, but not its
deck height, clearance or ramp length. Every derived value is labelled
`status: "estimate"`.

| Input | Method |
|---|---|
| Clearance | Highest requirement of the road classes the deck centreline crosses (`motorway/trunk` 7.0 m, `primary` 6.0 m, `secondary/tertiary` 5.5 m, `residential/unclassified` 4.8 m, `service/track` 4.5 m) |
| Fallback clearance | Layer default (layer 0 → 5.0 m, 1 → 5.5 m, 2 → 6.5 m) when no road is detected below |
| Deck thickness | 2.0 m for viaducts/motorways, 1.5 m otherwise |
| Deck height | clearance + thickness, capped at 16 m |
| Ramp | `max(72 m, deck height / 5 %)`, i.e. a 5 % approach grade |
| Deck window | `s0 = 0`, `s1 = lane length` on each bridge lane |

The clearance figures are engineering defaults for a game world, **not Kenyan
legal clearances**. The crossing test uses segment intersections of source
centrelines inside a padded bounding box; it is not a survey and does not see
lanes, medians, signs or utilities.

### Result on the core world

| | |
|---|---|
| Bridge ways | 114 (164 bridge lanes) |
| Profile groups (way + direction) | 141 |
| Decks with a detected crossing | 123 |
| Decks using the layer default | 18 |
| Clearance range | 4.5 – 7.0 m |
| Deck height range (way estimate) | 6.0 – 9.0 m |
| Lane endpoint range (after relaxation) | 6.0 – 9.0 m |
| Ramp length range | 120 – 180 m |
| Internal joins without a ramp | 70 lane ends |

Output: `data/generated/nairobi_core4_bridges.json` (sidecar) and
`data/generated/nairobi_core4_world_3d.json` (world copy with the `bridges`
array and `environment.flyovers` populated). Both are gitignored.

### Continuity across lane and way splits

One physical deck is often split across several OSM ways. A naive per-way
height produced 12 internal steps of up to 0.5 m on the Expressway. The builder
therefore gives every bridge lane a start and end height (`h0`, `h1`) and
relaxes shared joins:

1. Build an undirected graph of bridge lanes joined by `next`.
2. Union the end node of lane A with the start node of lane B at each join.
3. Give every node in a connected set the mean of that set's per-way estimates.
4. Ramp only at the true outer ends of a deck run; internal ends stay flat.

Result: **0 internal steps above 1 cm** across 62 bridge-to-bridge joins
(maximum 0.000 m after rounding). The two large Expressway components (26 and
25 lanes) relax to 8.5–9.0 m and 7.5–9.0 m respectively; the remaining spread is
the deck sloping between different per-way clearance requirements, not a step.

The C++ parser reads `h0`/`h1` (falling back to `h` when absent), and
`roadElevationAt` linearly interpolates between them.

## What this does not provide

- **No measured decks, clearances or ramps.** Every flyover value is a labelled
  estimate derived from source tags and crossing classes, not a survey or an
  as-built drawing.
- **No bare-earth terrain.** Copernicus is a DSM. Under canopy or beside a tall
  building a sample can read high even after the low percentile.
- **No survey accuracy.** 30 m cells and 80 m smoothing cannot resolve kerbs,
  crown, superelevation or short crests.
- **No construction status.** The 12 construction lanes remain source geometry
  with an unknown opening schedule.

## Reproduce

```sh
# 1. Download the tile (receipt has the hash and ETag).
curl -o data/raw/dem/Copernicus_DSM_COG_10_S02_00_E036_00_DEM.tif \
  https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S02_00_E036_00_DEM/Copernicus_DSM_COG_10_S02_00_E036_00_DEM.tif

# 2. Sample the compiled world (needs GDAL Python bindings).
python3 tools/sample_dem.py data/generated/nairobi_core4_world.json \
  --dem data/raw/dem/Copernicus_DSM_COG_10_S02_00_E036_00_DEM.tif \
  --output data/generated/nairobi_core4_ground.json \
  --checkpoint "origin=-1.286389,36.817223" \
  --checkpoint "JKIA=-1.3192,36.9278"
```

A remote COG works too: pass the HTTPS URL instead of a local path and GDAL
reads it with range requests via `/vsicurl/`.

```sh
# 3. Build estimated deck profiles, merge DEM ground, and export 3D/preview worlds.
python3 tools/build_bridge_profiles.py \
  data/generated/nairobi_core4_world.json \
  --ground data/generated/nairobi_core4_ground.json \
  --output data/generated/nairobi_core4_bridges.json \
  --apply data/generated/nairobi_core4_world_3d.json \
  --export-preview data/generated/nairobi_core4_preview.json
```

## Runtime Vertical Query, 3D Meshes & Provenance Guards (Tasks 3–6)

- **Shared C++/Python vertical query (`< 1 mm` parity):**
  `aura::world::roadElevationAt` (`src/aura/world/environment.cpp`) and
  `tools/build_bridge_profiles.py:road_elevation_at` both evaluate
  `groundElevationAt(lane, s) + deckElevationAt(lane, s)` with exact combined
  longitudinal slope `atan(tan(groundSlope) + tan(deckSlope))` and optional
  per-flyover `rampLen` (`max(72 m, deckHeight / 5 %)`). Player tyres, AI
  grade separation, expansion joints, and `SimLoopBridge::laneGeometry`
  `[east, north, station, height]` all read from this single C++ authority.
- **3D viewer elevated structures (`tools/world_geometry.js`, `tools/web_preview3d.html`):**
  When a flyover carries `status: "estimate"` (or verified `"measured"`), the
  viewer builds continuous box-girder deck slabs, raised parapets, DEM-anchored
  retaining embankment skirts (`skirtGeometry`), outer abutments at `s0`/`s1`,
  and ~55 m instanced piers + crossheads (`flyoverPier`, `flyoverPierCap`,
  `flyoverAbutment`). `AuraWorldGeometry.createSite(...).pierAllowed` uses an
  O(1) 64 m spatial hash to skip any pier landing on crossing carriageways,
  rivers, or building pads while allowing twin carriageways sharing `pavementKey`.
- **Tunnels & provenance guards:**
  OSM `tunnel=*` ways are indexed in `tunnels` with `status: "topology-only"`
  (no fabricated cut-and-cover portals). Both `validate_sidecar` (Python) and
  `loadEnvironment` (C++) reject any flyover claiming `status: "measured"`
  without a 64-hex `surveySourceSha256`, and the 3D HUD surfaces an explicit
  `#elevatedEstimateBadge` (`heights: estimate`) plus `window._elevatedRoadAudit`.
