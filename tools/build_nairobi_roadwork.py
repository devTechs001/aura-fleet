#!/usr/bin/env python3
"""Offline source-bound Nairobi road/path/lamp evidence; never infer drainage."""
import copy
import hashlib
import json
import math
from pathlib import Path
from import_osm_world import LocalFrame

ROOT = Path(__file__).resolve().parents[1]
WALKING = {'footway', 'path', 'pedestrian', 'steps'}


def compile_roadwork(raw, city, plan, source, trees):
    if (plan.get('schemaVersion') != 1 or plan.get('id') != 'nairobi-roadwork-35'
            or plan.get('city') != 'nairobi' or plan.get('originLatLon') != [-1.286389, 36.817223]
            or plan.get('sourceSha256') != source.get('sha256')
            or any(plan.get(k) is not False for k in ('navigationReady', 'collision', 'publicAccessVerified'))
            or not plan.get('policy', '').startswith('SOURCE-BOUND NAIROBI ROAD FINISH:')):
        raise ValueError('Invalid Nairobi source/policy/frame')
    if (city.get('id') != 'nairobi' or city.get('source', {}).get('mirrorSha256') != source['sha256']
            or city.get('geo', {}).get('referenceLat') != -1.286389
            or city['geo'].get('referenceLon') != 36.817223):
        raise ValueError('Invalid canonical Nairobi binding')
    if [v.get('id') for v in plan.get('views', [])] != ['cbd', 'kenyatta', 'east', 'pathways', 'lighting']:
        raise ValueError('Invalid bounded views')
    for v in plan['views']:
        if (len(v.get('point', [])) != 2 or any(type(n) not in (int, float) or not math.isfinite(n) or abs(n) > 5000 for n in v['point'])
                or type(v.get('distanceM')) not in (int, float) or not math.isfinite(v['distanceM']) or not 100 <= v['distanceM'] <= 5000):
            raise ValueError('Invalid view extent')
    nodes = raw['nodes']
    ways = {int(w['id']): w for w in raw['ways']}
    if len(ways) != len(raw['ways']):
        raise ValueError('Duplicate source ways')
    frame = LocalFrame(-1.286389, 36.817223)

    def record(way):
        ids = [int(n) for n in way['nodes']]
        if len(ids) < 2 or len(ids) > 256 or any(str(n) not in nodes for n in ids):
            raise ValueError('Missing/oversized source geometry')
        geo = [[nodes[str(n)]['lon'], nodes[str(n)]['lat']] for n in ids]
        pts = [[round(v, 3) for v in frame.project(lat, lon)] for lon, lat in geo]
        if any(not math.isfinite(v) or abs(v) > 5000 for p in pts for v in p):
            raise ValueError('Nonfinite/nonlocal source geometry')
        return {'sourceId': 'way/' + str(way['id']), 'nodeIds': ids, 'points': pts,
                'sourceGeometry': geo, 'tags': copy.deepcopy(way.get('tags', {})), 'displayShiftM': 0}

    grade_nodes = {}
    for w in ways.values():
        t = w.get('tags', {})
        if (t.get('bridge', 'no') != 'no' or t.get('tunnel', 'no') != 'no'
                or t.get('layer', '0') != '0' or t.get('level', '0') != '0'):
            for n in w['nodes']:
                grade_nodes.setdefault(int(n), set()).add('way/' + str(w['id']))

    road_ids = sorted({l['source']['wayId'] for l in city['lanes']})
    if any(i not in ways for i in road_ids):
        raise ValueError('Canonical city source way missing')
    roads = [record(ways[i]) for i in road_ids]
    by_id = {int(r['sourceId'][4:]): r for r in roads}
    for lane in city['lanes']:
        r = by_id[lane['source']['wayId']]
        if lane['source']['tags'] != r['tags']:
            raise ValueError('Canonical/source tags differ')
        sequence = list(zip(r['nodeIds'], r['points']))
        for n, point in zip(lane['source']['nodeIds'], lane['points']):
            if (n, point) not in sequence:
                raise ValueError('Canonical/source node differs')
    paths = [record(w) for w in sorted(ways.values(), key=lambda w: int(w['id']))
             if w.get('tags', {}).get('highway') in WALKING]
    water = [record(w) for w in ways.values() if w.get('tags', {}).get('natural') == 'water' or w.get('tags', {}).get('water')]
    for r in roads + paths + water:
        r['gradeContextSourceIds'] = sorted({sid for n in r['nodeIds'] for sid in grade_nodes.get(n, set()) if sid != r['sourceId']})
    lamps = []
    for n, v in sorted(nodes.items(), key=lambda item: int(item[0])):
        if v.get('tags', {}).get('highway') == 'street_lamp':
            point = [round(x, 3) for x in frame.project(v['lat'], v['lon'])]
            if any(not math.isfinite(x) or abs(x) > 5000 for x in point):
                raise ValueError('Invalid mapped lamp location')
            lamps.append({'sourceId': 'node/' + n, 'point': point,
                          'sourceGeometry': [v['lon'], v['lat']], 'tags': copy.deepcopy(v['tags']),
                          'heightM': 6, 'heightStatus': 'artistic-default-not-surveyed', 'displayShiftM': 0})
    # Explicitly count evidence; no zero-count claim about real-world infrastructure.
    drainage = [record(w) for w in ways.values() if w.get('tags', {}).get('waterway') in {'drain', 'ditch'}]
    for r in drainage:
        r['gradeContextSourceIds'] = sorted({sid for n in r['nodeIds'] for sid in grade_nodes.get(n, set()) if sid != r['sourceId']})
    if len(roads) > 1500 or len(paths) > 500 or len(lamps) > 100 or len(trees) > 400:
        raise ValueError('Nairobi roadwork budget exceeded')
    result = {**copy.deepcopy(plan), 'frame': copy.deepcopy(city['geo']), 'source': copy.deepcopy(source),
            'roads': roads, 'paths': paths, 'lamps': lamps, 'trees': copy.deepcopy(trees),
            'waterGuards': [r for r in water if r['nodeIds'][0] == r['nodeIds'][-1]],
            'waterReferences': [r for r in water if r['nodeIds'][0] != r['nodeIds'][-1]],
            'drainageReferences': drainage, 'drainageStatus': 'incomplete-source-not-a-drainage-survey',
            'newDrainGeometry': False, 'newFlyoverDecks': False}
    # Stable JSON evidence hash catches corrupt optional point/tag/guard payloads.
    # Not a signature: authority remains pinned acquisition + reproduction tests.
    def clean(v):
        if isinstance(v, float) and v.is_integer():
            return int(v)
        if isinstance(v, dict):
            return {k: clean(x) for k, x in v.items()}
        if isinstance(v, list):
            return [clean(x) for x in v]
        return v
    evidence = [result[k] for k in ('roads', 'paths', 'lamps', 'trees', 'drainageReferences', 'waterGuards', 'waterReferences')]
    result['evidenceSha256'] = hashlib.sha256(json.dumps(clean(evidence), sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()).hexdigest()
    return result


def build():
    from nairobi_east_sources import expand_mirror
    from build_city_network import city_payload, atomic_json
    source = json.loads((ROOT / 'data/sources/nairobi_mirror.json').read_text())
    raw = (ROOT / 'data/raw/nairobi-cbd-mirror.json').read_bytes()
    if hashlib.sha256(raw).hexdigest() != source['sha256']:
        raise ValueError('Pinned Nairobi raw SHA mismatch')
    merged, _, _ = expand_mirror(json.loads(raw))
    world = json.loads((ROOT / 'data/generated/nairobi_cbd_source_draft.json').read_text())
    plan = json.loads((ROOT / 'data/sources/nairobi_roadwork.json').read_text())
    result = compile_roadwork(merged, city_payload(world, 'nairobi'), plan, source,
                              world['presentation']['streetscape']['trees'])
    result['supplementalSources'] = world['geo']['supplementalSources']
    result['sharedNodeCoordinateUpdates'] = world['geo']['sharedNodeCoordinateUpdates']
    atomic_json(ROOT / 'data/generated/nairobi-roadwork.json', result)
    return result


if __name__ == '__main__':
    result = build()
    print('Nairobi roadwork evidence:', {k: len(result[k]) for k in ('roads', 'paths', 'lamps', 'trees', 'drainageReferences', 'waterGuards', 'waterReferences')})
