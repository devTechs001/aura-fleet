#!/usr/bin/env python3
"""Build a local-evaluation, view-only road atlas; never a routing graph.

Only --fetch uses the network, fetching one hash-pinned public DATA file.
No third-party project code runs. Geometry is ignored local output, not a
redistribution-approved dataset. See docs/research/metro_expansion_accuracy.md.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import hashlib
import json
import math
import os
from pathlib import Path
import sys
import tempfile
import urllib.request

from import_osm_world import LocalFrame

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'data/sources/nairobi_metro_inventory.json'
PLAN = ROOT / 'data/worlds/nairobi_metro_expansion.json'
VERSION = 1
CELL_M = 8000
OVERVIEW_TOLERANCE_M = 25
MAX_BYTES = 64 * 1024 * 1024


def bbox(parts):
    pts = [p for part in parts for p in part]
    return [min(p[0] for p in pts), min(p[1] for p in pts),
            max(p[0] for p in pts), max(p[1] for p in pts)]


def simplify(points, tolerance):
    """Iterative Douglas-Peucker; endpoints stay exact. Overview ONLY."""
    if len(points) < 3:
        return points[:]
    keep = {0, len(points)-1}
    stack = [(0, len(points)-1)]
    while stack:
        first, last = stack.pop()
        a, b = points[first], points[last]
        dx, dy = b[0]-a[0], b[1]-a[1]
        length2 = dx*dx+dy*dy
        farthest, best = None, tolerance*tolerance
        for i in range(first+1, last):
            p = points[i]
            t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length2)) if length2 else 0
            distance2 = (p[0]-a[0]-t*dx)**2 + (p[1]-a[1]-t*dy)**2
            if distance2 > best:
                farthest, best = i, distance2
        if farthest is not None:
            keep.add(farthest)
            stack.extend([(first, farthest), (farthest, last)])
    return [points[i] for i in sorted(keep)]


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':'))+'\n'


def fetch_pinned(spec, path):
    # URL is authored in a local manifest, never accepted from downloaded data.
    request = urllib.request.Request(spec['apiUrl'], headers={
        'Accept': 'application/vnd.github.raw+json', 'User-Agent': 'AuraFleet-world-tools'})
    with urllib.request.urlopen(request, timeout=60) as response:
        raw = response.read(MAX_BYTES+1)
    if len(raw) > MAX_BYTES or hashlib.sha256(raw).hexdigest() != spec['sha256']:
        raise ValueError('download size/checksum mismatch; existing input was not replaced')
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as out:
        temporary = Path(out.name)
        out.write(raw)
    os.replace(temporary, path)


def compile_atlas(raw, spec, plan):
    if len(raw) > MAX_BYTES or hashlib.sha256(raw).hexdigest() != spec['sha256']:
        raise ValueError('inventory SHA-256/size mismatch')
    data = json.loads(raw)
    if data.get('type') != 'FeatureCollection' or data.get('crs', {}).get('properties', {}).get('name') != spec['declaredCrs']:
        raise ValueError('expected declared CRS84 FeatureCollection; never guess axis order/CRS')
    features = data.get('features')
    if not isinstance(features, list) or not 1 <= len(features) <= 100000:
        raise ValueError('inventory requires 1..100000 features')
    frame = LocalFrame(*spec['originLatLon'])
    tiles, counties, overview, ids = defaultdict(list), Counter(), [], set()
    source_points = output_points = discarded = 0
    years = Counter()
    for feature in features:
        props, geometry = feature['properties'], feature['geometry']
        ident = props['OBJECTID']
        if not isinstance(ident, int) or isinstance(ident, bool) or ident <= 0 or ident in ids:
            raise ValueError('source OBJECTID must be a unique positive integer')
        ids.add(ident)
        if geometry['type'] != 'MultiLineString':
            raise ValueError('expected MultiLineString; unsupported geometry was not silently dropped')
        if not isinstance(geometry.get('coordinates'), list) or not geometry['coordinates']:
            raise ValueError('source geometry must contain line parts')
        parts = []
        for coordinates in geometry['coordinates']:
            if not isinstance(coordinates, list) or not 2 <= len(coordinates) <= 20000:
                raise ValueError('source part needs 2..20000 coordinate positions')
            points = []
            for point in coordinates:
                if not isinstance(point, list) or len(point) != 2 or any(
                    not isinstance(n, (int, float)) or isinstance(n, bool) or not math.isfinite(n) for n in point):
                    raise ValueError('source requires finite XY longitude/latitude pairs')
                lon, lat = point
                if not 33 <= lon <= 43 or not -6 <= lat <= 6:
                    raise ValueError('source coordinate outside supported Kenya extent; check axis order')
                source_points += 1
                if source_points > 2000000:
                    raise ValueError('source point budget exceeded')
                xy = [round(n, 3) for n in frame.project(lat, lon)]
                if any(abs(n) > 150000 for n in xy):
                    raise ValueError('source exceeds local metro extent; partition into regional frames first')
                if not points or points[-1] != xy:
                    points.append(xy)
            if len(points) < 2:
                discarded += 1
            else:
                parts.append(points)
        if not parts:
            continue
        extent = bbox(parts)
        # Whole-feature ownership only: NO clipping, snapping, guessed edge or
        # intersection creation. Actual tile bounds can extend beyond the grid.
        cell_x = math.floor((extent[0]+extent[2])/2/CELL_M)
        cell_y = math.floor((extent[1]+extent[3])/2/CELL_M)
        county = str(props.get('CountyNa_1') or 'Unknown')
        length_m = sum(math.dist(a, b) for part in parts for a, b in zip(part, part[1:]))
        base = {'id': f'inventory/{ident}', 'name': str(props.get('RdName24_1') or ''),
                'ref': str(props.get('RdNum24_1') or ''), 'county': county,
                'class': str(props.get('RdClass24_') or ''),
                'surface': str(props.get('Agg_Surf_T') or 'Unknown'),
                'condition': str(props.get('AggSurfCon') or 'Unknown'),
                'lengthM': round(length_m, 3), 'bounds': extent}
        tiles[cell_x, cell_y].append(dict(base, parts=parts, properties=props))
        overview.append(dict(base, parts=[simplify(part, OVERVIEW_TOLERANCE_M) for part in parts]))
        counties[county] += 1
        years[str(props.get('Year'))] += 1
        output_points += sum(len(part) for part in parts)
    if not overview:
        raise ValueError('no noncollapsed inventory geometry')
    identity = {'version': VERSION, 'source': spec['sha256'], 'cellM': CELL_M,
                'toleranceM': OVERVIEW_TOLERANCE_M, 'plan': plan}
    generation = 'v1-'+hashlib.sha256(encode(identity).encode()).hexdigest()[:16]
    files, entries, owners = {}, [], {}
    for (x, y), roads in sorted(tiles.items()):
        name = f'{generation}-cell-{x if x>=0 else "m"+str(-x)}-{y if y>=0 else "m"+str(-y)}.json'
        roads.sort(key=lambda r: r['id'])
        for road in roads:
            owners[road['id']] = name
        extent = bbox([[[r['bounds'][0], r['bounds'][1]], [r['bounds'][2], r['bounds'][3]]] for r in roads])
        count = sum(len(part) for r in roads for part in r['parts'])
        files[name] = {'schemaVersion': VERSION, 'type': 'atlas-detail-not-runtime-world',
                       'generation': generation, 'roads': roads}
        entries.append({'file': name, 'bounds': extent, 'roadCount': len(roads), 'pointCount': count})
    for road in overview:
        road['detailFile'] = owners[road['id']]
    overview.sort(key=lambda r: r['id'])
    overview_file = generation+'-overview.json'
    files[overview_file] = {'schemaVersion': VERSION, 'type': 'atlas-overview-not-runtime-world',
                            'generation': generation, 'toleranceM': OVERVIEW_TOLERANCE_M, 'roads': overview}
    views = []
    for view in plan.get('views', []):
        views.append(dict(view, target=[round(n, 3) for n in frame.project(*view['latLon'])]))
    index = {'schemaVersion': VERSION, 'type': 'local-evaluation-road-atlas', 'generation': generation,
             'navigationReady': False, 'redistributionApproved': False,
             'source': {k: spec[k] for k in ('url', 'sha256', 'retrievedDate', 'originalSnapshotDate', 'license', 'attribution')},
             'frame': {'projection': 'local-equirectangular-sphere', 'originLatLon': spec['originLatLon'],
                       'earthRadiusM': 6371008.8, 'axis': '+x east, +y north', 'scale': 1, 'units': 'metres',
                       'elevationStatus': 'unknown; flat display datum, NOT surveyed road height'},
             'bounds': bbox([[[r['bounds'][0], r['bounds'][1]], [r['bounds'][2], r['bounds'][3]]] for r in overview]),
             'summary': {'sourceFeatureCount': len(features), 'roadCount': len(overview),
                         'sourcePointCount': source_points, 'detailPointCount': output_points,
                         'overviewPointCount': sum(len(p) for r in overview for p in r['parts']),
                         'discardedCollapsedPartCount': discarded, 'tileCount': len(entries),
                         'byCountyAttribute': dict(sorted(counties.items())), 'yearAttributes': dict(years)},
             'countyTargets': plan.get('countyTargets', []), 'views': views,
             'overview': overview_file, 'tiles': entries,
             'limitations': spec['limitations'] + [
                 'Centerline display strokes are not carriageway widths or collision meshes',
                 'Overview is simplified by 25 m tolerance; detail preserves source positions to local millimetres',
                 'Tours follow a single source part and stop at its end; no legal route or junction graph is inferred',
                 'Cell partition is complete-feature ownership, not administrative or geometric clipping',
                 'Coordinate compatibility with source-building overlays is not independent alignment verification']}
    return index, files


def build(input_path, output, manifest=MANIFEST, plan_path=PLAN):
    spec = json.loads(Path(manifest).read_text())
    path = Path(input_path)
    if path.stat().st_size > MAX_BYTES:
        raise ValueError('inventory exceeds 64 MiB')
    index, files = compile_atlas(path.read_bytes(), spec, json.loads(Path(plan_path).read_text()))
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    # Generation-addressed files first, index LAST. A failed validation never
    # changes an earlier atlas. Concurrent readers cannot mix generation files.
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        temporary = Path(tmp)
        for name, value in files.items():
            (temporary/name).write_text(encode(value), encoding='utf-8')
        (temporary/'index.json').write_text(encode(index), encoding='utf-8')
        for name in files:
            os.replace(temporary/name, output/name)
        os.replace(temporary/'index.json', output/'index.json')
    return index


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fetch', action='store_true')
    parser.add_argument('--input', type=Path, default=ROOT/'data/raw/kenya-road-network-mirror.geojson')
    parser.add_argument('--output', type=Path, default=ROOT/'data/generated/kenya_atlas')
    args = parser.parse_args(argv)
    try:
        if args.fetch:
            fetch_pinned(json.loads(MANIFEST.read_text()), args.input)
        result = build(args.input, args.output)
        print(json.dumps(result['summary'], indent=2))
        print('Local evaluation only. Not navigation/redistribution approved.')
    except (OSError, ValueError, TypeError, KeyError, IndexError) as exc:
        parser.exit(2, f'atlas build failed: {exc}\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
