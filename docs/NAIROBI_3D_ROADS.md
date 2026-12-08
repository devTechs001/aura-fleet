# Nairobi 3D roads — ground grades

Status: **Task 1 complete** (ground elevation). Deck profiles, export and meshes
are still open; see [NAIROBI_3D_ROADS_TODO.md](NAIROBI_3D_ROADS_TODO.md).

This page records what the ground heights are, where they came from, how they
were processed, and what they must not be used for.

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

## What this does not provide

- **No flyover decks, clearances or ramps.** Ground elevation is not a bridge
  profile; Task 2 must author those separately and label them as estimates.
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

## Next

Task 2 in the TODO: derive per-bridge deck windows, estimated deck heights,
clearances and ramp lengths from the 114 bridge ways, and emit the empty
`bridges` array the C++ loader currently reports as zero.
