#!/usr/bin/env python3
"""Compile pinned southern context and two complete source apartment plans.

No road joins, resampling, building relocation or navigation integration.
"""
import copy
import json
from pathlib import Path

from build_nairobi_approaches import compile_approaches
from acquire_nairobi_landmarks import verified
from import_osm_world import LocalFrame, valid_footprint

ROOT = Path(__file__).resolve().parents[1]
BUILDING_IDS = [1316210471, 1316213969]
ROAD_IDS = [336024448, 295905516, 679968812, 655547452, 658273333,
            901196124, 1117239321, 1119014746]


def compile_southern(plan, road_raw, building_raw, major, expansion):
    if (type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1
            or plan.get('id') != 'southern-building-ecosystem-23'
            or plan.get('sourceBuildingIds') != BUILDING_IDS
            or [r.get('id') for r in plan.get('regions', [])] != ['southern-bypass', 'langata', 'magadi']):
        raise ValueError('Invalid bounded southern source plan')
    ids = [int(s.removeprefix('way/')) for r in plan['regions'] for s in r['contextRoadIds']]
    if ids != ROAD_IDS:
        raise ValueError('Unexpected southern context selection')
    roads = compile_approaches(road_raw, {
        'filename': 'roads_major.geojson', 'sha256': plan['roadSourceSha256'],
        'wayIds': ids, 'policy': plan['policy'],
        'missingCoverage': ['Langata main alignment missing; only two tiny fragments retained'],
    }, major, bounds=(36.65, 36.94, -1.43, -1.28))
    source = verified(building_raw, plan['buildingSource'])
    frame = LocalFrame(-1.3064, 36.8255)
    buildings = []
    for ident in BUILDING_IDS:
        matches = [e for e in source.get('elements', []) if e.get('type') == 'way' and e.get('id') == ident]
        if len(matches) != 1:
            raise ValueError('Missing or repeated southern source building')
        b = matches[0]
        nodes, coords, tags = b.get('nodes'), b.get('geometry'), b.get('tags', {})
        if (not isinstance(nodes, list) or not 4 <= len(nodes) <= 64
                or any(type(n) is not int or n <= 0 for n in nodes)
                or len(set(nodes[:-1])) != len(nodes) - 1 or nodes[0] != nodes[-1]
                or not isinstance(coords, list) or len(coords) != len(nodes)
                or coords[0] != coords[-1] or not tags.get('building')
                or tags.get('building:levels') not in ('11', '13')):
            raise ValueError('Incomplete southern source footprint')
        for c in coords:
            if not (type(c.get('lat')) in (int, float) and type(c.get('lon')) in (int, float)
                    and -1.33 < c['lat'] < -1.31 and 36.79 < c['lon'] < 36.82):
                raise ValueError('Invalid southern building coordinate')
        footprint = [list(frame.project(c['lat'], c['lon'])) for c in coords[:-1]]
        if not valid_footprint(footprint):
            raise ValueError('Invalid southern source polygon')
        levels = int(tags['building:levels'])
        buildings.append({'sourceId': 'way/' + str(ident), 'sourceNodes': nodes[:],
                          'sourceGeometry': copy.deepcopy(coords), 'tags': copy.deepcopy(tags),
                          'footprint': footprint, 'floors': levels, 'heightM': levels * 3.2,
                          'sourceHeightM': None, 'displayShiftM': 0,
                          'sourceUrl': plan['buildingSource']['url']})
    park = expansion.get('park', {})
    if (expansion.get('frame') != roads['frame'] or park.get('sourceId') != 'relation/21601065'
            or park.get('sha256') != plan['parkSourceSha256'] or not valid_footprint(park.get('footprint', []))):
        raise ValueError('Missing verified-context park exclusion')
    for r in roads['approaches']:
        r['sourceUrl'] = roads['source']['url']
    return {'schemaVersion': 1, 'id': plan['id'], 'frame': roads['frame'],
            'mapPlacement': False, 'navigationReady': False, 'collision': False,
            'policy': plan['policy'], 'roadSource': roads['source'],
            'buildingSource': {**copy.deepcopy(plan['buildingSource']),
                               'timestampOsmBase': source['osm3s']['timestamp_osm_base'],
                               'attribution': '© OpenStreetMap contributors', 'dataLicense': 'ODbL-1.0'},
            'roads': roads['approaches'], 'buildings': buildings,
            'park': {'sourceId': park['sourceId'], 'sha256': park['sha256'],
                     'footprint': copy.deepcopy(park['footprint']), 'sourceUrl': park['sourceUrl']},
            'limitations': ['Partial historical simplified roads; no Langata main alignment',
                            'Only two high-rise-biased apartment plans, not an area building census',
                            'Road extraction date unknown; building cache Overpass-base timestamp retained; occupancy not freshly verified',
                            'Widths, heights, appearance and all fictional ensembles are estimates']}


def main():
    plan = json.loads((ROOT / 'data/sources/southern_ecosystem.json').read_text())
    major = json.loads((ROOT / 'data/sources/kenya_major_roads_mirror.json').read_text())
    result = compile_southern(plan, (ROOT / 'data/raw/major_roads/roads_major.geojson').read_bytes(),
                              (ROOT / 'data/raw/nairobi-landmarks' / plan['buildingSource']['filename']).read_bytes(),
                              major, json.loads((ROOT / 'data/generated/nairobi-landscape-expansion.json').read_text()))
    output = ROOT / 'data/generated/nairobi-southern-ecosystem.json'
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n')
    print('Southern context: 8 retained road pieces / 2 complete source plans / whole-park exclusion:', output)


if __name__ == '__main__':
    main()
