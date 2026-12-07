#!/usr/bin/env python3
"""Batch33: exact short-link subset of the canonical source-only batch32 audit."""
import copy
import json
import math
from pathlib import Path
from build_mombasa_remaining import compile_remaining
from build_mombasa_local import compile_local

ROOT = Path(__file__).resolve().parents[1]
SECTORS = ['north-west', 'north-central', 'north-east', 'middle-west', 'middle-central',
           'middle-east', 'south-central', 'south-east']
CLASSES = {'trunk_link', 'secondary_link', 'tertiary_link'}


def compile_links(raw, plan, source, remaining_plan, local_plan, earlier_plans):
    if (type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1
            or plan.get('id') != 'mombasa-links-33' or plan.get('city') != 'mombasa'
            or plan.get('originLatLon') != [-4.055, 39.668]
            or plan.get('sourceSha256') != source['sha256']
            or any(plan.get(k) is not False for k in
                   ('mapPlacement', 'navigationReady', 'collision', 'publicAccessVerified'))):
        raise ValueError('Invalid isolated source-link policy/frame/source')
    prior = compile_remaining(raw, remaining_plan, source, local_plan, earlier_plans)
    roads = [copy.deepcopy(r) for r in prior['roads'] if r['tags']['highway'] in CLASSES]
    if (len(roads) != 44 or plan.get('roadIds') != [int(r['sourceId'][4:]) for r in roads]
            or any(type(i) is not int for i in plan['roadIds'])
            or any(r['nodeIds'][0] == r['nodeIds'][-1] for r in roads)):
        raise ValueError('Expected exact complete44 open source-link subset; no service ways')
    views = plan.get('views', [])
    if [v.get('id') for v in views] != SECTORS:
        raise ValueError('Expected eight whole-source link view bins')
    for v in views:
        ids = [int(r['sourceId'][4:]) for r in roads if r['sector'] == v['id']]
        if (not ids or v.get('roadIds') != ids or type(v.get('distanceM')) not in (int, float)
                or not math.isfinite(v['distanceM']) or not 100 <= v['distanceM'] <= 2500):
            raise ValueError('Invalid/incomplete source-sector camera partition')
    canonical = compile_local(raw, local_plan, source)
    return {**copy.deepcopy(plan), 'source': copy.deepcopy(source), 'frame': prior['frame'],
            'priorSelectionId': prior['id'], 'roads': roads, 'waterGuards': canonical['waterGuards'],
            'priorInventory': prior['summary'], 'sourceReviewStatus': 'reference-only-source-audit'}


def build(raw=None):
    def read(name):
        return json.loads((ROOT / 'data/sources' / ('mombasa_' + name + '.json')).read_text())
    previous = [read(name) for name in ('construction', 'island', 'local', 'connections', 'neighborhoods')]
    result = compile_links(raw if raw is not None else (ROOT / 'data/raw/mombasa-mirror.json').read_bytes(),
                           read('links'), read('mirror'), read('remaining'), read('local'), previous)
    output = ROOT / 'data/generated/mombasa-links.json'
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, allow_nan=False) + '\n')
    return result


if __name__ == '__main__':
    print('Exact open source links:', len(build()['roads']))
