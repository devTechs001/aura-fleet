#!/usr/bin/env python3
"""Batch30: partition remaining unnamed residential ways; reuse canonical reader."""
import copy
import json
from collections import Counter
from pathlib import Path
from build_mombasa_local import compile_local
from build_mombasa_connections import grade

ROOT = Path(__file__).resolve().parents[1]
SECTORS = ['north-west', 'north-central', 'north-east', 'middle-west', 'middle-central',
           'middle-east', 'south-west', 'south-central', 'south-east']


def sector(points):
    x, y = [(min(p[i] for p in points) + max(p[i] for p in points)) / 2 for i in (0, 1)]
    return ('south' if y < -500 else 'middle' if y < 1000 else 'north') + '-' + (
        'west' if x < -1000 else 'central' if x < 0 else 'east')


def compile_neighborhoods(raw, plan, source, local_plan, connections_plan):
    if (type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1
            or plan.get('id') != 'mombasa-neighborhoods-30' or plan.get('city') != 'mombasa'
            or plan.get('originLatLon') != [-4.055, 39.668]
            or plan.get('sectorCuts') != {'eastM': [-1000, 0], 'northM': [-500, 1000]}
            or any(plan.get(k) is not False for k in ('mapPlacement', 'navigationReady', 'collision'))):
        raise ValueError('Invalid isolated neighborhood plan/frame/sectors')
    ids = plan.get('roadIds', [])
    if not 1 <= len(ids) <= 400 or len(set(ids)) != len(ids) or any(type(i) is not int or i <= 0 for i in ids):
        raise ValueError('Invalid bounded unique neighborhood selection')
    if (plan['sourceSha256'] != source['sha256'] or local_plan['sourceSha256'] != source['sha256']
            or connections_plan['sourceSha256'] != source['sha256']
            or connections_plan.get('id') != 'mombasa-connections-29'
            or connections_plan.get('originLatLon') != plan['originLatLon']):
        raise ValueError('Inconsistent prior selection source/frame')
    # Validates SHA, unique raw records, every highway's complete local geometry,
    # exact tags, retained water and prior green plans. Never mutate this payload.
    canonical = compile_local(raw, local_plan, source)
    all_roads = canonical['roadGuards']
    by_id = {int(r['sourceId'][4:]): r for r in all_roads}
    excluded = local_plan['roadIds'] + connections_plan['roadIds']
    if (len(excluded) != 269 or len(set(excluded)) != len(excluded)
            or any(i not in by_id for i in excluded)
            or any(by_id[i]['tags'].get('highway') != 'residential' or by_id[i]['tags'].get('name')
                   for i in connections_plan['roadIds'])):
        raise ValueError('Invalid/incomplete earlier residential selection')
    expected = [i for i, r in by_id.items() if r['tags'].get('highway') == 'residential'
                and not r['tags'].get('name') and i not in excluded]
    if ids != expected:
        raise ValueError('Selection must exactly partition remaining unnamed residential ways')
    inventory = Counter(r['tags']['highway'] for r in all_roads)
    if inventory['residential'] != 615 or inventory['living_street'] != 4:
        raise ValueError('Unexpected source residential inventory')
    memberships, grade_ids = {}, set()
    for r in all_roads:
        if grade(r['tags']):
            grade_ids.add(r['sourceId'])
        for n in set(r['nodeIds']):
            memberships.setdefault(n, set()).add(r['sourceId'])
    roads = []
    for ident in ids:
        r = copy.deepcopy(by_id[ident])
        junctions, context = [], set()
        for n in dict.fromkeys(r['nodeIds']):
            others = memberships[n] - {r['sourceId']}
            if others:
                junctions.append({'nodeId': n, 'otherSourceIds': sorted(others)})
                context.update(others & grade_ids)
        r.update(sharedSourceNodes=junctions, gradeContextSourceIds=sorted(context), sector=sector(r['points']))
        roads.append(r)
    views = plan.get('views', [])
    if [v.get('id') for v in views] != SECTORS:
        raise ValueError('Expected nine source review sectors')
    for v in views:
        if (v.get('roadIds') != [int(r['sourceId'][4:]) for r in roads if r['sector'] == v['id']]
                or not v['roadIds'] or type(v.get('distanceM')) not in (int, float)
                or not 100 <= v['distanceM'] <= 3500):
            raise ValueError('Invalid/incomplete whole-way sector partition')
    return {**copy.deepcopy(plan), 'source': copy.deepcopy(source), 'frame': canonical['frame'],
            'roads': roads, 'waterGuards': canonical['waterGuards'], 'excludedRoadIds': excluded[:],
            'inventory': {'residential': 615, 'namedResidential': 218, 'unnamedResidential': 397,
                          'earlierUnnamed': 47, 'remainingUnnamed': len(roads), 'livingStreet': 4}}


def build(raw=None):
    def read(name):
        return json.loads((ROOT / 'data/sources' / name).read_text())
    p = compile_neighborhoods(raw if raw is not None else (ROOT / 'data/raw/mombasa-mirror.json').read_bytes(),
                              read('mombasa_neighborhoods.json'), read('mombasa_mirror.json'),
                              read('mombasa_local.json'), read('mombasa_connections.json'))
    out = ROOT / 'data/generated/mombasa-neighborhoods.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(p, ensure_ascii=False, allow_nan=False) + '\n')
    return p


if __name__ == '__main__':
    p = build()
    print('Neighborhood evidence:', len(p['roads']), 'remaining unnamed residential ways /', len(p['views']), 'review sectors')
