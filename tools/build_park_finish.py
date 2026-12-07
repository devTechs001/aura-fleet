#!/usr/bin/env python3
"""Reproduce the bounded, tracked park source pack from verified offline inputs."""
import copy
import json
from pathlib import Path
from build_nairobi_approaches import compile_approaches
from import_osm_world import valid_footprint

ROOT = Path(__file__).resolve().parents[1]
IDS = [40131525, 40350413, 100126230, 173793757, 173793758, 173820857,
       173820859, 173820861, 173820865, 173959637, 188442931, 188442932,
       297313743, 659024530, 659024531, 659024533, 659024535,
       1063322657, 1063322691, 1063322696, 1071850656, 1117240020,
       1120644701, 1120644702, 1224791352]


def compile_park(plan, raw, major, expansion):
    if plan.get('roadIds') != IDS or plan.get('traceOnlyIds') != IDS[17:20]:
        raise ValueError('Unexpected park road selection')
    roads = compile_approaches(raw, {
        'filename': 'roads_major.geojson', 'sha256': plan['roadSourceSha256'],
        'wayIds': IDS, 'policy': plan['policy'],
        'missingCoverage': ['No sourced internal park drives or current entrance plans'],
    }, major, bounds=(36.65, 37.12, -1.53, -1.28))
    park = expansion.get('park', {})
    if (expansion.get('frame') != roads['frame']
            or park.get('sourceId') != 'relation/21601065'
            or park.get('sha256') != plan['parkSourceSha256']
            or not valid_footprint(park.get('footprint', []))):
        raise ValueError('Invalid park context')
    result = copy.deepcopy(plan)
    result.update(frame=roads['frame'], roadSource=roads['source'],
                  roads=roads['approaches'], park=copy.deepcopy(park))
    for r in result['roads']:
        r['sourceUrl'] = roads['source']['url']
    return result


def main():
    path = ROOT / 'data/sources/nairobi_park_finish.json'
    plan = json.loads(path.read_text())
    # Ignore cached derived evidence; reconstruct it from the verified inputs.
    for key in ('frame', 'roadSource', 'roads', 'park'):
        plan.pop(key, None)
    result = compile_park(plan, (ROOT / 'data/raw/major_roads/roads_major.geojson').read_bytes(),
                          json.loads((ROOT / 'data/sources/kenya_major_roads_mirror.json').read_text()),
                          json.loads((ROOT / 'data/generated/nairobi-landscape-expansion.json').read_text()))
    path.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n')
    print('Park finish: 25 exact road pieces, 3 trace-only, retained park polygon:', path)


if __name__ == '__main__':
    main()
