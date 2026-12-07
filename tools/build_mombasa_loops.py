#!/usr/bin/env python3
"""Batch31: exact closed ways from validated prior canonical source selection."""
import copy
import json
from pathlib import Path
from build_mombasa_neighborhoods import compile_neighborhoods
from import_osm_world import valid_footprint

ROOT = Path(__file__).resolve().parents[1]


def compile_loops(raw, plan, source, local_plan, connections_plan, neighborhoods_plan):
    if (type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1
            or plan.get('id') != 'mombasa-loops-31' or plan.get('city') != 'mombasa'
            or plan.get('originLatLon') != [-4.055, 39.668]
            or plan.get('roadIds') != [516368609, 642513393]
            or plan.get('sourceSha256') != source['sha256']
            or any(plan.get(k) is not False for k in ('mapPlacement', 'navigationReady', 'collision'))):
        raise ValueError('Invalid isolated closed-loop selection/frame/source')
    prior = compile_neighborhoods(raw, neighborhoods_plan, source, local_plan, connections_plan)
    by_id = {r['sourceId']: r for r in prior['roads']}
    if any('way/' + str(i) not in by_id for i in plan['roadIds']):
        raise ValueError('Deferred source loop absent from earlier canonical selection')
    roads = [copy.deepcopy(by_id['way/' + str(i)]) for i in plan['roadIds']]
    for r in roads:
        if (r['tags'].get('highway') != 'residential' or r['tags'].get('name')
                or not 4 <= len(r['points']) <= 256 or r['nodeIds'][0] != r['nodeIds'][-1]
                or not valid_footprint(r['points'][:-1])):
            raise ValueError('Incomplete/open/invalid closed source loop; no guessed closure')
    views = plan.get('views', [])
    if ([v.get('id') for v in views] != ['source-roundabout', 'source-closed-road']
            or [v.get('roadId') for v in views] != plan['roadIds']
            or any(type(v.get('distanceM')) not in (int, float) or not 100 <= v['distanceM'] <= 600 for v in views)):
        raise ValueError('Invalid bounded loop views')
    return {**copy.deepcopy(plan), 'source': copy.deepcopy(source), 'frame': prior['frame'],
            'roads': roads, 'waterGuards': prior['waterGuards'], 'priorSelectionId': prior['id']}


def build(raw=None):
    def read(name):
        return json.loads((ROOT / 'data/sources' / name).read_text())
    p = compile_loops(raw if raw is not None else (ROOT / 'data/raw/mombasa-mirror.json').read_bytes(),
                      read('mombasa_loops.json'), read('mombasa_mirror.json'), read('mombasa_local.json'),
                      read('mombasa_connections.json'), read('mombasa_neighborhoods.json'))
    out = ROOT / 'data/generated/mombasa-loops.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(p, ensure_ascii=False, allow_nan=False) + '\n')
    return p


if __name__ == '__main__':
    print('Closed source loops:', len(build()['roads']))
