#!/usr/bin/env python3
"""Thika-side batch 13: supplied OSM-derived waterways and stadium outer outline.
No source application code is executed and no driving-world data is modified.
"""
import argparse
import copy
import hashlib
import json
import math
from pathlib import Path
import urllib.request
from acquire_nairobi_landmarks import verified
from build_nairobi_south_study import source_geometry, measure_ring
from import_osm_world import LocalFrame, valid_footprint

ROOT = Path(__file__).resolve().parents[1]
FRAME = {'referenceLat': -1.3064, 'referenceLon': 36.8255, 'axes': 'metres east/north; renderer x/up/-north'}
NAMES = {'Mathare River', 'Gitathuru River', 'Ruiruaka River', 'Karura River'}


def intersection(a, b, c, d):
    """Planar segment intersection, NOT topology or a confirmed bridge location."""
    u, v = [b[i]-a[i] for i in (0, 1)], [d[i]-c[i] for i in (0, 1)]
    den = u[0]*v[1]-u[1]*v[0]
    if abs(den) < 1e-9:
        return None
    q = [c[i]-a[i] for i in (0, 1)]
    t, s = (q[0]*v[1]-q[1]*v[0])/den, (q[0]*u[1]-q[1]*u[0])/den
    return [a[i]+t*u[i] for i in (0, 1)] if 0 <= t <= 1 and 0 <= s <= 1 else None


def compile_thika(plan, raw, stadium_raw, roads):
    if type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1:
        raise ValueError('Invalid Thika schema')
    source = plan['waterSource']
    if hashlib.sha256(raw).hexdigest() != source['sha256']:
        raise ValueError('Thika waterway SHA-256 mismatch')
    data = json.loads(raw)
    meta = data.get('metadata', {})
    if data.get('type') != 'FeatureCollection' or meta.get('license') != 'ODbL 1.0' or meta.get('source') != 'OpenStreetMap contributors' or meta.get('osm_base_timestamp') != source['snapshotDate'] or 'clipped' not in meta.get('length_method', ''):
        raise ValueError('Missing dated licensed clipped-waterway provenance')
    ids = plan['waterWayIds']
    if not isinstance(ids, list) or not 1 <= len(ids) <= 40 or any(type(v) is not int or v <= 0 for v in ids) or len(set(ids)) != len(ids):
        raise ValueError('Invalid bounded waterway allowlist')
    frame, records = LocalFrame(FRAME['referenceLat'], FRAME['referenceLon']), []
    for ident in ids:
        matches = [f for f in data['features'] if f.get('id') == ident]
        if len(matches) != 1:
            raise ValueError('Missing/duplicate waterway feature')
        f = matches[0]
        props, geometry = f['properties'], f['geometry']
        if props.get('osm_id') != ident or props.get('name') not in NAMES or props.get('waterway') not in ('river', 'stream') or geometry.get('type') != 'MultiLineString':
            raise ValueError('Unexpected named waterway')
        parts = geometry.get('coordinates', [])
        if not 1 <= len(parts) <= 8:
            raise ValueError('Invalid waterway part count')
        projected, length = [], 0
        for part in parts:
            if not isinstance(part, list) or not 2 <= len(part) <= 1024:
                raise ValueError('Invalid complete supplied line part')
            for p in part:
                if not isinstance(p, list) or len(p) != 2 or any(type(v) not in (int, float) or not math.isfinite(v) for v in p) or not 36.68 <= p[0] <= 37.04 or not -1.42 <= p[1] <= -1.16:
                    raise ValueError('Invalid bounded waterway coordinate')
            points = [list(frame.project(lat, lon)) for lon, lat in part]
            for a, b in zip(points, points[1:]):
                dist = math.dist(a, b)
                if not .005 < dist < 2000:
                    raise ValueError('Degenerate/excessive waterway segment')
                length += dist
            projected.append(points)
        tunnel = props.get('tunnel', 'unknown')
        hidden = tunnel not in ('no', 'unknown', None, '')
        records.append({'sourceId': 'way/'+str(ident), 'name': props['name'], 'sourceGeometry': copy.deepcopy(geometry),
                        'properties': copy.deepcopy(props), 'parts': projected, 'lengthM': length,
                        'sourceNodeIds': None, 'sourceUrl': source['url'], 'sha256': source['sha256'],
                        'surfaceEligible': not hidden, 'surfaceStatus': 'Source culvert/tunnel: evidence overlay only' if hidden else 'Unknown grade; artistic width at flat datum, not verified exposed/perennial flow'})
    stadium_data = verified(stadium_raw, plan['stadiumSource'])
    matches = [e for e in stadium_data['elements'] if e.get('type') == 'way' and e.get('id') == plan['stadiumWayId']]
    if len(matches) != 1:
        raise ValueError('Missing/duplicate stadium outline')
    stadium = matches[0]
    if stadium.get('tags', {}).get('name') != 'Kasarani Stadium' or stadium['tags'].get('leisure') != 'stadium':
        raise ValueError('Wrong stadium identity')
    g = source_geometry(stadium, True, bounds=(-1.24, -1.22, 36.88, 36.90))
    if len(g) > 256:
        raise ValueError('Excessive stadium outline')
    ring = [list(frame.project(p['lat'], p['lon'])) for p in g[:-1]]
    if not valid_footprint(ring):
        raise ValueError('Invalid stadium outline')
    s = {'sourceId': 'way/'+str(stadium['id']), 'name': stadium['tags']['name'], 'sourceGeometry': copy.deepcopy(g),
         'nodeIds': stadium['nodes'][:], 'tags': copy.deepcopy(stadium['tags']), 'footprint': ring, 'dimensions': measure_ring(ring),
         'sourceUrl': plan['stadiumSource']['url'], 'sha256': plan['stadiumSource']['sha256'],
         'snapshotDate': stadium_data['osm3s']['timestamp_osm_base'],
         'status': 'Retained historical outer stadium outline only; tiers, track, pitch, lighting, heights and roof/detail are artistic, not acquired building plans or a current renovation survey.'}
    views = copy.deepcopy(plan['views'])
    if len(views) != 4 or len({v['id'] for v in views}) != 4:
        raise ValueError('Invalid Thika views')
    for v in views:
        record = next((r for r in records if r['sourceId'] == 'way/'+str(v['waterWayId'])), None)
        if record is None or not v['id'].startswith('thika-'):
            raise ValueError('Unbound Thika camera')
        points = max(record['parts'], key=len)
        v['point'] = points[len(points)//2][:]
        v['sourceId'] = record['sourceId']
    # Audit all supplied intersections with retained Thika Road pieces. Do not
    # snap/join either dataset or infer bridge/culvert type from this calculation.
    crossings = []
    for water in records:
        for road in roads:
            if road.get('name') not in ('Thika Road', "Murang'a Road", 'Muranga Road'):
                continue
            for part_no, part in enumerate(water['parts']):
                for wi, (a, b) in enumerate(zip(part, part[1:])):
                    for ri, (c, d) in enumerate(zip(road['points'], road['points'][1:])):
                        point = intersection(a, b, c, d)
                        if point is not None:
                            crossings.append({'waterId': water['sourceId'], 'waterName': water['name'], 'roadId': road['sourceId'], 'waterPart': part_no, 'waterSegment': wi, 'roadSegment': ri, 'point': point, 'status': 'Horizontal map intersection only; no verified bridge, road height, flow connectivity or current culvert profile'})
    if len(crossings) > 160:
        raise ValueError('Excessive crossing audit')
    return {'schemaVersion': 1, 'frame': FRAME.copy(), 'mapPlacement': False, 'collision': False, 'navigationReady': False,
            'connectionPolicy': 'none-no-inferred-joins', 'policy': plan['policy'], 'source': copy.deepcopy(source),
            'upstreamMetadata': copy.deepcopy(meta), 'waterways': records, 'stadium': s, 'views': views,
            'crossings': crossings, 'pending': copy.deepcopy(plan['pending'])}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--fetch', action='store_true')
    args = ap.parse_args()
    plan = json.loads((ROOT/'data/sources/nairobi_thika_side.json').read_text())
    path = ROOT/'data/raw/thika/waterways.geojson'
    if args.fetch:
        request = urllib.request.Request(plan['waterSource']['apiUrl'], headers={'Accept': 'application/vnd.github.raw+json', 'User-Agent': 'AuraFleet-world-tools'})
        with urllib.request.urlopen(request, timeout=45) as response:
            raw = response.read(2*1024*1024+1)
        if hashlib.sha256(raw).hexdigest() != plan['waterSource']['sha256']:
            raise ValueError('Downloaded Thika waterway SHA-256 mismatch')
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix('.tmp'); tmp.write_bytes(raw); tmp.replace(path)
    south = json.loads((ROOT/'data/generated/nairobi-south-corridor.json').read_text())
    roads = next(r['approaches'] for r in south['neighborhoods']['regions'] if r['id'] == 'thika-side')
    result = compile_thika(plan, path.read_bytes(), (ROOT/'data/raw/nairobi-landmarks'/plan['stadiumSource']['filename']).read_bytes(), roads)
    output = ROOT/'data/generated/nairobi-thika-side.json'
    tmp = output.with_suffix('.tmp'); tmp.write_text(json.dumps(result, indent=2)+'\n'); tmp.replace(output)
    print('Thika study:', len(result['waterways']), 'retained waterway features,', len(result['crossings']), 'planar-only crossing candidates, Kasarani source outline:', output)


if __name__ == '__main__':
    main()
