#!/usr/bin/env python3
"""Batch 12: retained park/runway/streets plus explicitly artistic area references.

Independent visual study only; never edits navigation, collision, or simulation.
"""
import argparse
import copy
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import urllib.request
from acquire_nairobi_landmarks import verified
from build_nairobi_approaches import compile_approaches
from build_nairobi_south_study import source_geometry
from import_osm_world import LocalFrame, valid_footprint

ROOT = Path(__file__).resolve().parents[1]
PLAN = ROOT/'data/sources/nairobi_landscape_expansion.json'
OUTPUT = ROOT/'data/generated/nairobi-landscape-expansion.json'
FRAME = {'referenceLat': -1.3064, 'referenceLon': 36.8255, 'axes': 'metres east/north; renderer x/up/-north'}


def checked(raw, sha):
    if hashlib.sha256(raw).hexdigest() != sha:
        raise ValueError('Landscape source SHA-256 mismatch')
    return raw


def ids(values, maximum):
    if not isinstance(values, list) or not 1 <= len(values) <= maximum or any(type(v) is not int or v <= 0 for v in values) or len(set(values)) != len(values):
        raise ValueError('Invalid bounded unique landscape allowlist')


def compile_landscape(plan, park_raw, road_raw, cbd_raw, runway_raw, major, *, excluded_roads=()):
    if type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1:
        raise ValueError('Invalid landscape schema')
    frame = LocalFrame(FRAME['referenceLat'], FRAME['referenceLon'])
    ps = plan['parkSource']
    if ps['filename'] != 'protected_areas.geojson' or ps['sourceId'] != 'relation/21601065':
        raise ValueError('Unexpected park source')
    park_data = json.loads(checked(park_raw, major['files'][ps['filename']]['sha256']))
    matches = [f for f in park_data['features'] if f.get('properties', {}).get('osm_id') == ps['sourceId']]
    if len(matches) != 1:
        raise ValueError('Missing/duplicate park')
    feature = matches[0]
    geometry = feature['geometry']
    if feature['properties'].get('name') != 'Nairobi National Park' or geometry.get('type') != 'Polygon' or len(geometry['coordinates']) != 1:
        raise ValueError('Expected complete park polygon without discarded holes')
    ring = geometry['coordinates'][0]
    if not 4 <= len(ring) <= 512 or ring[0] != ring[-1] or any(not isinstance(p, list) or len(p) != 2 or any(type(v) not in (int, float) or not math.isfinite(v) for v in p) or not 36.70 < p[0] < 37.0 or not -1.5 < p[1] < -1.3 for p in ring):
        raise ValueError('Invalid complete park boundary')
    polygon = [list(frame.project(lat, lon)) for lon, lat in ring[:-1]]
    if not valid_footprint(polygon):
        raise ValueError('Invalid projected park polygon')
    park = {'sourceId': ps['sourceId'], 'name': feature['properties']['name'], 'sourceGeometry': copy.deepcopy(geometry),
            'properties': copy.deepcopy(feature['properties']), 'footprint': polygon,
            'sourceUrl': 'https://github.com/'+major['repository']+'/blob/'+major['commit']+'/'+ps['filename'],
            'sha256': major['files'][ps['filename']]['sha256'], 'attribution': major['attribution'],
            'dataLicense': major['dataLicense'], 'snapshotDate': major['originalOsmSnapshotDate'],
            'status': 'Complete retained simplified historical boundary, not a legal survey or fence. Flat savanna, trees, colours and heights are artistic; no invented park roads, gates or wildlife census.'}
    rs = plan['runwaySource']
    rows = list(csv.DictReader(io.StringIO(checked(runway_raw, rs['sha256']).decode('utf-8'))))
    matches = [r for r in rows if r.get('id') == rs['rowId'] and r.get('airport_ident') == rs['airportIdent']]
    if len(matches) != 1 or rs['airportIdent'] != 'HKJK':
        raise ValueError('Missing/duplicate JKIA runway')
    row = matches[0]
    if row['closed'] != '0' or row['surface'] != 'ASP' or row['le_ident'] != '06' or row['he_ident'] != '24':
        raise ValueError('Unexpected JKIA runway')
    ends = [[float(row[k+'_longitude_deg']), float(row[k+'_latitude_deg'])] for k in ('le', 'he')]
    if any(not math.isfinite(lon) or not math.isfinite(lat) or not 36.90 < lon < 36.96 or not -1.35 < lat < -1.30 for lon, lat in ends):
        raise ValueError('Invalid runway endpoints')
    width = float(row['width_ft'])*.3048
    if not 30 <= width <= 65:
        raise ValueError('Invalid runway width')
    runway = {'id': 'jkia-runway', 'name': 'JKIA · runway 06 / 24', 'sourceRow': copy.deepcopy(row), 'source': copy.deepcopy(rs),
              'sourceGeometry': ends, 'points': [list(frame.project(lat, lon)) for lon, lat in ends], 'widthM': width,
              'status': 'OurAirports row 237261 endpoints and database width retained. Flat runway at visual datum, markings and lights are artistic; not an aviation chart. Database width 148 ft (~45.11 m) conflicts with other published widths; do not silently substitute 60 m. Terminals, taxiways and access topology are not derived from the runway.'}
    source = verified(cbd_raw, plan['cbdRoadSource'])
    ids(plan['cbdRoadWayIds'], 300)
    ids(plan['airportRoadWayIds'], 40)
    seen = set(excluded_roads)
    roads = []
    for ident in plan['cbdRoadWayIds']:
        sid = 'way/'+str(ident)
        if sid in seen:
            raise ValueError('Repeated existing landscape road')
        seen.add(sid)
        ways = [e for e in source['elements'] if e.get('type') == 'way' and e.get('id') == ident]
        if len(ways) != 1:
            raise ValueError('Missing/duplicate CBD street')
        way = ways[0]
        tags = way.get('tags', {})
        if tags.get('highway') not in ('unclassified', 'secondary', 'living_street', 'service', 'residential', 'trunk', 'tertiary', 'tertiary_link', 'motorway_link', 'trunk_link') or tags.get('bridge', 'no') != 'no' or tags.get('tunnel', 'no') != 'no' or tags.get('layer', '0') != '0':
            raise ValueError('Not a complete ground CBD street')
        g = source_geometry(way, bool(way.get('nodes')) and way['nodes'][0] == way['nodes'][-1], bounds=(-1.30, -1.275, 36.81, 36.835))
        if len(g) > 512:
            raise ValueError('Excessive street geometry')
        points = [list(frame.project(p['lat'], p['lon'])) for p in g]
        stations = [0.0]
        for a, b in zip(points, points[1:]):
            length = math.dist(a, b)
            if not .01 < length < 2000:
                raise ValueError('Invalid street segment')
            stations.append(stations[-1]+length)
        roads.append({'sourceId': sid, 'name': tags.get('name', 'Unnamed CBD street'), 'tags': copy.deepcopy(tags),
                      'sourceGeometry': copy.deepcopy(g), 'nodeIds': way['nodes'][:], 'points': points,
                      'stationsM': stations, 'lengthM': stations[-1], 'sourceUrl': plan['cbdRoadSource']['url'],
                      'sha256': plan['cbdRoadSource']['sha256'], 'snapshotDate': source['osm3s']['timestamp_osm_base']})
    airport = compile_approaches(road_raw, {'filename': 'roads_major.geojson', 'sha256': major['files']['roads_major.geojson']['sha256'],
                                'wayIds': plan['airportRoadWayIds'], 'policy': plan['policy'], 'missingCoverage': ['Terminal access and current grades']}, major,
                                bounds=(36.90, 36.96, -1.35, -1.30))
    for r in airport['approaches']:
        if r['sourceId'] in seen:
            raise ValueError('Repeated airport road')
        seen.add(r['sourceId'])
        r['sourceUrl'] = airport['source']['url']
    refs = copy.deepcopy(plan['references'])
    expected = {'jkia-terminal': 'terminal', 'gsu-candidate': 'camp', 'neema-candidate': 'hospital', 'utalii-candidate': 'college', 'kca-candidate': 'university'}
    if len(refs) != 5 or {r['id']: r['kind'] for r in refs} != expected:
        raise ValueError('Invalid bounded area references')
    for r in refs:
        if any(type(r[k]) not in (int, float) or not math.isfinite(r[k]) for k in ('lat', 'lon', 'widthM', 'depthM')) or not -1.35 < r['lat'] < -1.19 or not 36.83 < r['lon'] < 36.95 or not 20 <= r['widthM'] <= 240 or not 20 <= r['depthM'] <= 180:
            raise ValueError('Invalid reference bounds')
        if r['userIdentityConfirmed'] is not (r['id'] == 'jkia-terminal'):
            raise ValueError('Unconfirmed institution identity')
        if not r['identityUrl'].startswith('https://') or not r['positionUrl'].startswith(('https://', 'http://wikimapia.org/')):
            raise ValueError('Invalid reference evidence')
        r['point'] = list(frame.project(r['lat'], r['lon']))
    views = copy.deepcopy(plan['cbdViews'])
    if len(views) != 3 or len({v['id'] for v in views}) != 3:
        raise ValueError('Invalid CBD cameras')
    for v in views:
        r = next((r for r in roads if r['name'] == v['roadName']), None)
        if r is None:
            raise ValueError('Unbound CBD camera')
        v.update(point=r['points'][len(r['points'])//2][:], sourceId=r['sourceId'], sourceUrl=r['sourceUrl'])
    if plan['kit'] != {'id': 'streetscape-kit', 'name': 'UNPLACED · hump / decorated roundabout / river-crossing flyover kit', 'point': [18000, 1000], 'mapPlacement': False}:
        raise ValueError('Kit must stay detached from the geographic scene')
    return {'schemaVersion': 1, 'frame': FRAME.copy(), 'mapPlacement': False, 'navigationReady': False, 'collision': False,
            'connectionPolicy': 'none-no-inferred-joins', 'policy': plan['policy'], 'park': park, 'runway': runway,
            'cbdRoads': roads, 'airportRoads': airport['approaches'], 'references': refs, 'cbdViews': views,
            'kit': copy.deepcopy(plan['kit']), 'pending': copy.deepcopy(plan['pending'])}


def acquire_runways(spec, path):
    """One pinned HTTPS download, checked before atomically replacing local input."""
    request = urllib.request.Request(spec['apiUrl'], headers={'Accept': 'application/vnd.github.raw+json', 'User-Agent': 'AuraFleet-world-tools'})
    with urllib.request.urlopen(request, timeout=45) as response:
        raw = response.read(8*1024*1024+1)
    checked(raw, spec['sha256'])
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix('.tmp')
    tmp.write_bytes(raw)
    tmp.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fetch', action='store_true')
    args = parser.parse_args()
    plan = json.loads(PLAN.read_text())
    path = ROOT/'data/raw/nairobi-expansion/runways.csv'
    if args.fetch:
        acquire_runways(plan['runwaySource'], path)
    major = json.loads((ROOT/'data/sources/kenya_major_roads_mirror.json').read_text())
    south = json.loads((ROOT/'data/generated/nairobi-south-corridor.json').read_text())
    cbd = json.loads((ROOT/'data/generated/nairobi-cbd-stages.json').read_text())
    existing = south['roads']+south['bulk']['approaches']+south['airtelRoutes']['approaches']+cbd['roads']+cbd['alignments']+[r for region in south['neighborhoods']['regions'] for r in region['approaches']]
    result = compile_landscape(plan, (ROOT/'data/raw/major_roads/protected_areas.geojson').read_bytes(),
                               (ROOT/'data/raw/major_roads/roads_major.geojson').read_bytes(),
                               (ROOT/'data/raw/nairobi-landmarks'/plan['cbdRoadSource']['filename']).read_bytes(), path.read_bytes(), major,
                               excluded_roads=[r['sourceId'] for r in existing])
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUTPUT.with_suffix('.tmp')
    tmp.write_text(json.dumps(result, indent=2)+'\n')
    tmp.replace(OUTPUT)
    print('Landscape expansion:', len(result['cbdRoads']), 'CBD pieces,', len(result['airportRoads']), 'airport piece, full park boundary, one runway and five explicit artistic area references:', OUTPUT)


if __name__ == '__main__':
    main()
