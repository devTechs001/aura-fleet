#!/usr/bin/env python3
"""Retain Nairobi ground/island/drain/pole evidence; never infer features from road gaps."""
import copy
import hashlib
import json
import math
from pathlib import Path
from import_osm_world import LocalFrame, valid_footprint

ROOT = Path(__file__).resolve().parents[1]
FIELDS = ('areas', 'islands', 'drains', 'poles', 'trees', 'waters', 'barriers', 'openings', 'deferred')


def digest(value):
    def clean(v):
        if isinstance(v, float) and v.is_integer():
            return int(v)
        if isinstance(v, dict):
            return {k: clean(x) for k, x in v.items()}
        if isinstance(v, list):
            return [clean(x) for x in v]
        return v
    return hashlib.sha256(json.dumps(clean(value), sort_keys=True, ensure_ascii=False,
                                    separators=(',', ':'), allow_nan=False).encode()).hexdigest()


def compile_realm(raw, city, trees):
    frame = LocalFrame(-1.286389, 36.817223)
    if (city.get('id') != 'nairobi' or city.get('geo', {}).get('referenceLat') != -1.286389
            or city['geo'].get('referenceLon') != 36.817223):
        raise ValueError('Invalid Nairobi frame')
    nodes = raw['nodes']
    result = {k: [] for k in FIELDS}
    relation_ways = {int(m['ref']) for r in raw.get('relations', [])
                     for m in r.get('members', []) if m.get('type') == 'way'}
    if len({int(w['id']) for w in raw['ways']}) != len(raw['ways']):
        raise ValueError('Duplicate source ways')
    for w in sorted(raw['ways'], key=lambda w: int(w['id'])):
        t = w.get('tags', {})
        island = t.get('area:highway') == 'traffic_island' or t.get('highway') == 'traffic_island'
        drain = t.get('waterway') in {'drain', 'ditch'}
        cover = ('grass' if t.get('landuse') == 'grass' else 'soil' if t.get('landuse') == 'brownfield'
                 else 'garden' if t.get('leisure') in {'park', 'garden'} else 'wood' if t.get('natural') == 'wood'
                 else 'tile' if t.get('area') == 'yes' and t.get('highway') == 'pedestrian' and t.get('surface') in {'paving_stones', 'sett'} else None)
        barrier = t.get('barrier') in {'fence', 'wall', 'hedge', 'guard_rail', 'handrail'}
        water = t.get('natural') == 'water' or bool(t.get('water'))
        if not (island or drain or cover or water or barrier):
            continue
        sid = 'way/' + str(w['id'])
        if (int(w['id']) in relation_ways or t.get('layer', '0') != '0' or t.get('bridge', 'no') != 'no'
                or t.get('tunnel', 'no') != 'no' or t.get('access') in {'no', 'private'}):
            result['deferred'].append({'sourceId': sid, 'reason': 'relation-grade-or-access-review'})
            continue
        refs = [int(n) for n in w['nodes']]
        if not 2 <= len(refs) <= 512 or any(str(n) not in nodes for n in refs):
            result['deferred'].append({'sourceId': sid, 'reason': 'incomplete-or-oversized'})
            continue
        geo = [[nodes[str(n)]['lon'], nodes[str(n)]['lat']] for n in refs]
        pts = [[round(v, 3) for v in frame.project(lat, lon)] for lon, lat in geo]
        if any(not math.isfinite(v) or abs(v) > 5000 for p in pts for v in p):
            raise ValueError('Nonlocal public-realm evidence')
        row = {'sourceId': sid, 'nodeIds': refs, 'points': pts, 'sourceGeometry': geo,
               'tags': copy.deepcopy(t), 'displayShiftM': 0}
        if barrier:
            row['gateNodeIds'] = [n for n in refs if nodes[str(n)].get('tags', {}).get('barrier') in {'gate', 'lift_gate', 'entrance', 'swing_gate', 'kissing_gate', 'cycle_barrier'}]
        if not (drain or barrier) and (refs[0] != refs[-1] or not valid_footprint(pts[:-1])):
            result['deferred'].append({'sourceId': sid, 'reason': 'not-a-valid-closed-source-area'})
            continue
        key = 'barriers' if barrier else 'waters' if water else 'drains' if drain else 'islands' if island else 'areas'
        result[key].append({**row, 'kind': 'barrier' if barrier else 'water' if water else 'drain' if drain else 'island' if island else cover})
    for ident, n in sorted(nodes.items(), key=lambda x: int(x[0])):
        tags = n.get('tags', {})
        if tags.get('barrier') in {'gate', 'lift_gate', 'entrance', 'swing_gate', 'kissing_gate', 'cycle_barrier'}:
            xy = [round(v, 3) for v in frame.project(n['lat'], n['lon'])]
            if any(abs(v) > 5000 or not math.isfinite(v) for v in xy):
                raise ValueError('Nonlocal opening')
            result['openings'].append({'sourceId': 'node/' + str(ident), 'point': xy,
                                       'sourceGeometry': [n['lon'], n['lat']], 'tags': copy.deepcopy(tags), 'displayShiftM': 0})
        if tags.get('power') not in {'pole', 'tower'}:
            continue
        if tags['power'] == 'tower' or tags.get('layer', '0') != '0':
            result['deferred'].append({'sourceId': 'node/' + str(ident), 'reason': 'tower-or-grade-review'})
            continue
        xy = [round(v, 3) for v in frame.project(n['lat'], n['lon'])]
        if any(abs(v) > 5000 or not math.isfinite(v) for v in xy):
            raise ValueError('Nonlocal pole')
        result['poles'].append({'sourceId': 'node/' + str(ident), 'point': xy,
                                'sourceGeometry': [n['lon'], n['lat']], 'tags': copy.deepcopy(tags), 'displayShiftM': 0})
    for tree in trees:
        tags = nodes.get(tree['sourceId'].split('/')[1], {}).get('tags', {})
        n = nodes[tree['sourceId'].split('/')[1]]
        result['trees'].append({**copy.deepcopy(tree), 'tags': copy.deepcopy(tags),
                                'sourceGeometry': [n['lon'], n['lat']]})
    if any(len(result[k]) > limit for k, limit in zip(FIELDS, (200, 100, 200, 200, 400, 100, 200, 200, 1000))):
        raise ValueError('Public-realm evidence budget exceeded')
    return {'schemaVersion': 1, 'id': 'nairobi-public-realm-v1', 'city': 'nairobi',
            'frame': copy.deepcopy(city['geo']), 'sourceSha256': city['source']['mirrorSha256'],
            'navigationReady': False, 'collision': False, 'surveyed': False,
            **result, 'evidenceSha256': digest([result[k] for k in FIELDS])}


def build():
    from nairobi_east_sources import expand_mirror
    from build_city_network import city_payload, atomic_json
    source = json.loads((ROOT / 'data/sources/nairobi_mirror.json').read_text())
    raw = (ROOT / 'data/raw/nairobi-cbd-mirror.json').read_bytes()
    if hashlib.sha256(raw).hexdigest() != source['sha256']:
        raise ValueError('Pinned Nairobi SHA mismatch')
    merged, _, _ = expand_mirror(json.loads(raw))
    world = json.loads((ROOT / 'data/generated/nairobi_cbd_source_draft.json').read_text())
    result = compile_realm(merged, city_payload(world, 'nairobi'), world['presentation']['streetscape']['trees'])
    result['supplementalSources'] = world['geo']['supplementalSources']
    atomic_json(ROOT / 'data/generated/nairobi-public-realm.json', result)
    return result


if __name__ == '__main__':
    result = build()
    print('Nairobi public-realm source evidence:', {k: len(result[k]) for k in FIELDS})
