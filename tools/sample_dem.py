#!/usr/bin/env python3
"""Sample a georeferenced DEM along a compiled lane world's vertices.

Produces a ground-elevation sidecar for the 3D road work. This is **not** a
survey: Copernicus GLO-30 is a surface model (DSM), so buildings and canopy
can bias a sample. The default 3x3 low-percentile sample plus distance
resampling and smoothing only reduces that bias; it does not remove it.

    python3 tools/sample_dem.py data/generated/nairobi_core4_world.json \
        --dem data/raw/dem/Copernicus_DSM_COG_10_S02_00_E036_00_DEM.tif \
        --output data/generated/nairobi_core4_ground.json \
        --checkpoint "CBD=-1.286389,36.817223" \
        --checkpoint "JKIA=-1.3192,36.9278"

Requires GDAL Python bindings (`osgeo`) to read the GeoTIFF. All other logic is
standard library. A local file or an HTTP COG (read through `/vsicurl/`, which
issues range requests) is accepted.

Output schema (version 1):

    {
      "schemaVersion": 1,
      "type": "ground-elevation-sidecar-not-survey",
      "dem": {...}, "method": {...}, "origin": {...},
      "lanes": [ [[station_m, ground_m], ...], ... ],   # index == lane id
      "summary": {...}
    }

Heights are orthometric metres on the DEM's own vertical datum. The datum and
surface model are copied into the output; consumers must not relabel them.
"""
from __future__ import annotations

import argparse
from array import array
import json
import math
import sys

R_DEFAULT = 6371008.8
NODATA_LOW, NODATA_HIGH = -1000.0, 9000.0


def fail(message: str) -> None:
    raise SystemExit(f"sample_dem: {message}")


def local_to_latlon(x: float, y: float, lat0: float, lon0: float, radius: float):
    lat = lat0 + math.degrees(y / radius)
    lon = lon0 + math.degrees(x / (radius * math.cos(math.radians(lat0))))
    return lat, lon


def read_window(ds, xoff: int, yoff: int, xsize: int, ysize: int) -> list[list[float]]:
    from osgeo import gdal
    band = ds.GetRasterBand(1)
    raw = band.ReadRaster(xoff, yoff, xsize, ysize, buf_type=gdal.GDT_Float32)
    if raw is None:
        fail("DEM window read returned no data")
    values = array("f")
    values.frombytes(raw)
    if sys.byteorder != "little":
        values.byteswap()
    rows = []
    for r in range(ysize):
        rows.append(list(values[r * xsize:(r + 1) * xsize]))
    return rows


def percentile_sorted(values: list[float], pct: float) -> float:
    if not values:
        return float("nan")
    idx = int(round((len(values) - 1) * pct / 100.0))
    return sorted(values)[idx]


def weighted_percentile(pairs: list[tuple[float, float]], pct: float) -> float:
    """pairs = (value, weight); returns a weight-aware percentile."""
    if not pairs:
        return float("nan")
    pairs = sorted(pairs)
    total = sum(w for _, w in pairs)
    if total <= 0:
        return float("nan")
    target = total * pct / 100.0
    seen = 0.0
    for value, weight in pairs:
        seen += weight
        if seen >= target:
            return value
    return pairs[-1][0]


def parse_checkpoint(text: str) -> tuple[str, float, float]:
    try:
        name, coords = text.split("=", 1)
        lat, lon = (float(v) for v in coords.split(","))
    except ValueError:
        fail(f"bad --checkpoint {text!r}; expected name=lat,lon")
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        fail(f"checkpoint {name!r} out of range")
    return name.strip(), lat, lon


def uniform_profile(stations: list[float], values: list[float],
                    step: float) -> tuple[list[float], list[float]]:
    """Resample a vertex profile onto uniform distance stations."""
    length = stations[-1]
    count = max(1, int(math.ceil(length / step)))
    grid = [length * i / count for i in range(count + 1)]
    out, j = [], 0
    for s in grid:
        while j + 1 < len(stations) - 1 and stations[j + 1] < s:
            j += 1
        if s <= stations[0]:
            out.append(values[0])
        elif s >= stations[-1]:
            out.append(values[-1])
        else:
            span = stations[j + 1] - stations[j]
            u = 0.0 if span <= 0 else (s - stations[j]) / span
            out.append(values[j] + (values[j + 1] - values[j]) * u)
    return grid, out


def smooth_grid(grid: list[float], values: list[float],
                half: float, step: float) -> list[float]:
    """Centered moving average over a distance half-window."""
    if half <= 0 or len(values) < 3:
        return list(values)
    half_n = max(1, int(round(half / step)))
    out = []
    for i in range(len(values)):
        lo, hi = max(0, i - half_n), min(len(values), i + half_n + 1)
        out.append(sum(values[lo:hi]) / (hi - lo))
    return out


def value_at(grid: list[float], values: list[float], s: float) -> float:
    """Linear interpolation on a uniform grid."""
    if s <= grid[0]:
        return values[0]
    if s >= grid[-1]:
        return values[-1]
    j = min(len(grid) - 2, max(0, int(s / (grid[1] - grid[0]))))
    while j + 1 < len(grid) - 1 and grid[j + 1] < s:
        j += 1
    span = grid[j + 1] - grid[j]
    u = 0.0 if span <= 0 else (s - grid[j]) / span
    return values[j] + (values[j + 1] - values[j]) * u


def main() -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("world")
    ap.add_argument("--dem", required=True,
                    help="GeoTIFF path or http(s) URL (read as a COG via /vsicurl/)")
    ap.add_argument("--output", required=True)
    ap.add_argument("--percentile", type=float, default=25.0,
                    help="low percentile of the 3x3 sample (default 25; 50 = median)")
    ap.add_argument("--step-m", type=float, default=10.0,
                    help="uniform sampling step along each lane before smoothing (default 10)")
    ap.add_argument("--smooth-m", type=float, default=40.0,
                    help="half-window of the distance moving average (default 40)")
    ap.add_argument("--radius-m", type=float, default=0.0,
                    help="override the local sphere radius (default: world geo value or 6371008.8)")
    ap.add_argument("--checkpoint", action="append", default=[], metavar="NAME=LAT,LON",
                    help="report the sampled height at a point (repeatable)")
    args = ap.parse_args()

    if not 0 <= args.percentile <= 100:
        fail("--percentile must be within 0..100")
    if args.step_m <= 0 or args.step_m > 100:
        fail("--step-m must be within 0..100")
    if args.smooth_m < 0:
        fail("--smooth-m must be non-negative")
    checkpoints = [(name, lat, lon) for name, lat, lon in
                   (parse_checkpoint(spec) for spec in args.checkpoint)]

    from osgeo import gdal
    gdal.UseExceptions()
    gdal.SetConfigOption("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")

    try:
        with open(args.world, encoding="utf8") as stream:
            world = json.load(stream)
    except (OSError, json.JSONDecodeError) as exc:
        fail(f"cannot read world: {exc}")

    geo = world.get("geo") or {}
    lat0 = float(geo.get("referenceLat", 0.0))
    lon0 = float(geo.get("referenceLon", 0.0))
    radius = args.radius_m or float(geo.get("earthRadiusM") or R_DEFAULT)
    lanes = world.get("lanes")
    if not isinstance(lanes, list) or not lanes:
        fail("world has no lanes")
    for i, lane in enumerate(lanes):
        if lane.get("id") != i:
            fail(f"lane array is not indexed by id at {i}")

    dem_path = args.dem
    if dem_path.startswith(("http://", "https://")):
        dem_path = "/vsicurl/" + dem_path
    try:
        ds = gdal.Open(dem_path)
    except RuntimeError as exc:
        fail(f"cannot open DEM {args.dem}: {exc}")
    if ds is None:
        fail(f"cannot open DEM {args.dem}")
    gt = ds.GetGeoTransform()
    if gt[2] != 0.0 or gt[4] != 0.0:
        fail("rotated GeoTIFF transforms are not supported")

    # Pixel window covering every lane vertex and checkpoint, padded by two
    # pixels. Checkpoints may sit outside the lane geometry on purpose.
    lats, lons = [], []
    for lane in lanes:
        for point in lane["points"]:
            lat, lon = local_to_latlon(point[0], point[1], lat0, lon0, radius)
            lats.append(lat)
            lons.append(lon)
    for _, lat, lon in checkpoints:
        lats.append(lat)
        lons.append(lon)
    px = [(lon - gt[0]) / gt[1] for lon in lons]
    py = [(lat - gt[3]) / gt[5] for lat in lats]
    xoff = max(0, int(math.floor(min(px))) - 2)
    yoff = max(0, int(math.floor(min(py))) - 2)
    xend = min(ds.RasterXSize, int(math.ceil(max(px))) + 3)
    yend = min(ds.RasterYSize, int(math.ceil(max(py))) + 3)
    if xend <= xoff or yend <= yoff:
        fail("lane geometry does not overlap the DEM tile")
    rows = read_window(ds, xoff, yoff, xend - xoff, yend - yoff)
    height, width = len(rows), len(rows[0])

    cache: dict[tuple[int, int], float] = {}
    outside = nodata = 0

    def sample(pxf: float, pyf: float) -> float:
        nonlocal outside, nodata
        cx, cy = int(round(pxf)) - xoff, int(round(pyf)) - yoff
        if not (0 <= cx < width and 0 <= cy < height):
            outside += 1
            return float("nan")
        key = (cx, cy)
        if key in cache:
            return cache[key]
        values = []
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                x, y = cx + dx, cy + dy
                if 0 <= x < width and 0 <= y < height:
                    value = rows[y][x]
                    if NODATA_LOW < value < NODATA_HIGH:
                        values.append(value)
        if not values:
            nodata += 1
            result = float("nan")
        else:
            result = percentile_sorted(values, args.percentile)
        cache[key] = result
        return result

    lane_output = []
    lane_worst: list[float] = []
    grade_pairs: list[tuple[float, float]] = []
    over12 = over20 = 0
    total_vertices = 0
    min_z = math.inf
    max_z = -math.inf

    for lane in lanes:
        points = lane["points"]
        stations: list[float] = []
        raw: list[float] = []
        station = 0.0
        for i, point in enumerate(points):
            if i:
                station += math.dist(points[i - 1], point)
            stations.append(station)
            lat, lon = local_to_latlon(point[0], point[1], lat0, lon0, radius)
            raw.append(sample((lon - gt[0]) / gt[1], (lat - gt[3]) / gt[5]))
        if not any(math.isfinite(z) for z in raw):
            fail(f"lane {lane['id']}: no valid DEM samples")
        # Bridge voids from the nearest good neighbour so the profile stays
        # continuous; a void at one end takes the nearest good value.
        filled = list(raw)
        for i, value in enumerate(filled):
            if not math.isfinite(value):
                left = next((filled[j] for j in range(i - 1, -1, -1)
                             if math.isfinite(filled[j])), None)
                right = next((filled[j] for j in range(i + 1, len(filled))
                              if math.isfinite(filled[j])), None)
                filled[i] = left if left is not None else right
        # Uniform distance sampling removes pixel-boundary steps on short OSM
        # segments; the moving average then suppresses residual DSM noise.
        grid, profile = uniform_profile(stations, filled, args.step_m)
        profile = smooth_grid(grid, profile, args.smooth_m, args.step_m)
        heights = [value_at(grid, profile, s) for s in stations]
        lane_output.append([[round(stations[i], 1), round(heights[i], 1)]
                            for i in range(len(points))])
        total_vertices += len(points)
        min_z, max_z = min(min_z, min(profile)), max(max_z, max(profile))
        worst = 0.0
        for i in range(1, len(grid)):
            ds_m = grid[i] - grid[i - 1]
            dz = profile[i] - profile[i - 1]
            if ds_m > 0.05 and math.isfinite(dz):
                grade = abs(dz / ds_m)
                grade_pairs.append((grade, ds_m))
                worst = max(worst, grade)
        if worst > 0.12:
            over12 += 1
        if worst > 0.20:
            over20 += 1
        lane_worst.append(worst)

    if total_vertices and outside / total_vertices > 0.05:
        fail(f"{outside}/{total_vertices} vertices fall outside the DEM tile")
    if total_vertices and nodata / total_vertices > 0.01:
        fail(f"{nodata}/{total_vertices} vertices sampled nodata")

    checkpoint_rows = []
    for name, lat, lon in checkpoints:
        lon_px = (lon - gt[0]) / gt[1]
        lat_py = (lat - gt[3]) / gt[5]
        z = sample(lon_px, lat_py)
        checkpoint_rows.append({"name": name, "lat": lat, "lon": lon,
                                "groundM": None if not math.isfinite(z) else round(z, 1)})

    summary = {
        "lanes": len(lanes),
        "vertices": total_vertices,
        "groundMinM": round(min_z, 1),
        "groundMaxM": round(max_z, 1),
        "gradePercent": {
            "p50": round(100 * weighted_percentile(grade_pairs, 50), 2),
            "p95": round(100 * weighted_percentile(grade_pairs, 95), 2),
            "p99": round(100 * weighted_percentile(grade_pairs, 99), 2),
            "max": round(100 * max((g for g, _ in grade_pairs), default=0.0), 2),
        },
        "lanesOver12PercentGrade": over12,
        "lanesOver20PercentGrade": over20,
        "grade": {
            "maxPercentByLane": [round(100 * g, 1) for g in lane_worst],
            "over12PercentLaneIds": [i for i, g in enumerate(lane_worst) if g > 0.12],
            "over20PercentLaneIds": [i for i, g in enumerate(lane_worst) if g > 0.20],
        },
        "checkpoints": checkpoint_rows,
        "outsideDemPixels": outside,
        "nodataPixels": nodata,
    }
    receipt = {
        "schemaVersion": 1,
        "type": "ground-elevation-sidecar-not-survey",
        "world": args.world,
        "dem": {
            "input": args.dem,
            "rasterSize": [ds.RasterXSize, ds.RasterYSize],
            "geoTransform": list(gt),
            "verticalDatum": "EGM2008 (orthometric, per Copernicus DEM product spec)",
            "surfaceModel": "DSM — buildings and canopy are in the heights",
        },
        "method": {
            "sample": f"3x3 low percentile ({args.percentile:g})",
            "resample": f"uniform {args.step_m:g} m stations",
            "smoothing": f"moving average, +/-{args.smooth_m:g} m",
            "localFrame": {"lat": lat0, "lon": lon0, "radiusM": radius,
                           "projection": "local equirectangular sphere"},
            "percentile": args.percentile,
            "stepM": args.step_m,
            "smoothM": args.smooth_m,
        },
        "origin": {"lat": lat0, "lon": lon0},
        "lanes": lane_output,
        "summary": summary,
    }
    with open(args.output, "w", encoding="utf8") as stream:
        json.dump(receipt, stream, separators=(",", ":"), allow_nan=False)

    print(f"wrote {args.output}", file=sys.stderr)
    print(json.dumps(summary, indent=2), file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
