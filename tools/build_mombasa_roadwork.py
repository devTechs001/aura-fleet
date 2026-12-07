#!/usr/bin/env python3
"""Batch34: original conflict-parent geometry for separately staged node runs."""
import copy
import json
import math
from pathlib import Path
from build_mombasa_neighborhoods import compile_neighborhoods

ROOT = Path(__file__).resolve().parents[1]
SECTORS = ['north-west', 'north-central', 'north-east', 'middle-west', 'middle-central',
           'middle-east', 'south-central', 'south-east']


def compile_roadwork(raw, plan, source, local_plan, connections_plan, neighborhoods_plan):
    if (type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1
            or plan.get('id') != 'mombasa-roadwork-34' or plan.get('city') != 'mombasa'
            or plan.get('originLatLon') != [-4.055, 39.668]
            or plan.get('sourceSha256') != source['sha256']
            or any(plan.get(k) is not False for k in
                   ('mapPlacement', 'navigationReady', 'collision', 'publicAccessVerified', 'wholeWayPromotion'))):
        raise ValueError('Invalid isolated partial road-work policy/frame/source')
    prior = compile_neighborhoods(raw, neighborhoods_plan, source, local_plan, connections_plan)
    ids = plan.get('roadIds', [])
    if (len(ids) != 123 or any(type(i) is not int or i <= 0 for i in ids)
            or len(set(ids)) != 123):
        raise ValueError('Expected123 unique conflict-parent selections')
    roads = [copy.deepcopy(r) for r in prior['roads'] if int(r['sourceId'][4:]) in ids]
    if (ids != [int(r['sourceId'][4:]) for r in roads]
            or any(r['nodeIds'][0] == r['nodeIds'][-1] for r in roads)):
        raise ValueError('Invalid original parent subset/order/open geometry')
    if [v.get('id') for v in plan.get('views', [])] != SECTORS:
        raise ValueError('Expected eight whole-parent source sectors')
    for v in plan['views']:
        expected = [int(r['sourceId'][4:]) for r in roads if r['sector'] == v['id']]
        if (not expected or v.get('roadIds') != expected or type(v.get('distanceM')) not in (int, float)
                or not math.isfinite(v['distanceM']) or not 100 <= v['distanceM'] <= 3500):
            raise ValueError('Invalid/incomplete whole-parent view partition')
    # Runtime binds every parent to the actual validated batch30 conflict list;
    # the compiler never derives an obstacle acceptance decision from ID membership.
    return {**copy.deepcopy(plan), 'source': copy.deepcopy(source), 'frame': prior['frame'],
            'priorSelectionId': prior['id'], 'roads': roads, 'waterGuards': prior['waterGuards']}


def build(raw=None):
    def read(name):
        return json.loads((ROOT / 'data/sources' / ('mombasa_' + name + '.json')).read_text())
    result = compile_roadwork(raw if raw is not None else (ROOT / 'data/raw/mombasa-mirror.json').read_bytes(),
                              read('roadwork'), read('mirror'), read('local'), read('connections'), read('neighborhoods'))
    output = ROOT / 'data/generated/mombasa-roadwork.json'
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, allow_nan=False) + '\n')
    return result


if __name__ == '__main__':
    print('Original conflict parents:', len(build()['roads']))
