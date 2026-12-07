#!/usr/bin/env python3
"""Whole tertiary ways, existing market plans and two closed water plans only."""
import copy
import hashlib
import json
import math
from pathlib import Path
from import_osm_world import LocalFrame, valid_footprint

ROOT = Path(__file__).resolve().parents[1]


def compile_island(raw, plan, source):
    if hashlib.sha256(raw).hexdigest() != plan['sourceSha256'] or source['sha256'] != plan['sourceSha256']:
        raise ValueError('Island source SHA mismatch')
    if (type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1
            or plan.get('id') != 'mombasa-island-27' or plan.get('originLatLon') != [-4.055, 39.668]
            or any(plan.get(k) is not False for k in ('mapPlacement', 'navigationReady', 'collision'))):
        raise ValueError('Invalid isolated island plan')
    ids = plan.get('roadIds', [])
    if (not 1 <= len(ids) <= 80 or len(set(ids)) != len(ids)
            or any(type(i) is not int or i <= 0 for i in ids)
            or plan.get('marketIds') != [114199185, 549557327]
            or plan.get('waterIds') != [215553805, 215553810]
            or plan.get('incompleteRelationIds') != [13410119, 14248642]):
        raise ValueError('Invalid bounded source selection')
    elements = json.loads(raw)['elements']
    records = {}
    for e in elements:
        key = (e.get('type'), e.get('id'))
        if key in records:
            raise ValueError('Repeated source element')
        records[key] = e
    frame = LocalFrame(*plan['originLatLon'])

    def way(ident, closed=False):
        e = records.get(('way', ident), {})
        ns = e.get('nodes', [])
        if (e.get('visible') is False or not 2 <= len(ns) <= 512
                or any(type(n) is not int or n <= 0 for n in ns)):
            raise ValueError('Incomplete source way')
        coords = []
        for n in ns:
            node = records.get(('node', n), {})
            lat, lon = node.get('lat'), node.get('lon')
            if (node.get('visible') is False or type(lat) not in (int, float) or type(lon) not in (int, float)
                    or not math.isfinite(lat) or not math.isfinite(lon)
                    or not -4.09 < lat < -3.99 or not 39.61 < lon < 39.70):
                raise ValueError('Missing/nonlocal source node; no interpolation')
            coords.append([lon, lat])
        points = [list(frame.project(lat, lon)) for lon, lat in coords]
        if any(math.dist(a, b) < .01 for a, b in zip(points, points[1:])):
            raise ValueError('Degenerate source way')
        if closed and (ns[0] != ns[-1] or not valid_footprint(points[:-1])):
            raise ValueError('Open/invalid polygon; no speculative closure')
        return {'sourceId': 'way/' + str(ident), 'nodeIds': ns[:], 'sourceGeometry': coords,
                'points': points, 'tags': copy.deepcopy(e.get('tags', {})), 'displayShiftM': 0}

    roads = [way(i) for i in ids]
    if any(r['tags'].get('highway') != 'tertiary' for r in roads):
        raise ValueError('Not an additional tertiary source piece')
    markets = [way(i, True) for i in plan['marketIds']]
    if any(r['tags'].get('amenity') != 'marketplace' or not r['tags'].get('building') for r in markets):
        raise ValueError('Not a source market building')
    water = [way(i, True) for i in plan['waterIds']]
    if any(r['tags'].get('natural') != 'water' for r in water):
        raise ValueError('Not a complete water plan')
    for e in elements:
        if e.get('type') == 'relation' and any(m.get('type') == 'way' and m.get('ref') in plan['waterIds']
                                             for m in e.get('members', [])):
            raise ValueError('Water is relation-dependent; holes/members must be reviewed first')
    incomplete = []
    for ident in plan['incompleteRelationIds']:
        e = records.get(('relation', ident), {})
        if e.get('tags', {}).get('natural') != 'water' or e['tags'].get('type') != 'multipolygon':
            raise ValueError('Missing unresolved water evidence')
        missing = [m['ref'] for m in e['members'] if m['type'] == 'way' and ('way', m['ref']) not in records]
        incomplete.append({'id': ident, 'tags': copy.deepcopy(e['tags']),
                           'members': copy.deepcopy(e['members']), 'missingWayIds': missing,
                           'status': 'unrendered-requires-separate-complete-relation-review'})
    views = plan.get('views', [])
    if len(views) != 9 or len({v['id'] for v in views}) != 9:
        raise ValueError('Invalid bounded inspection views')
    for v in views:
        choices = [bool(v.get('roadIds')), 'marketId' in v, 'waterId' in v]
        if (sum(choices) != 1 or not 100 <= v['distanceM'] <= 3500
                or set(v.get('roadIds', [])) - set(ids)
                or 'marketId' in v and v['marketId'] not in plan['marketIds']
                or 'waterId' in v and v['waterId'] not in plan['waterIds']):
            raise ValueError('Unacquired view anchor')
    return {**copy.deepcopy(plan), 'source': copy.deepcopy(source),
            'frame': {'referenceLat': frame.lat, 'referenceLon': frame.lon, 'earthRadiusM': 6371008.8,
                      'axis': '+x east, +y north', 'scale': 1, 'units': 'metres'},
            'roads': roads, 'markets': markets, 'water': water, 'incompleteWaterRelations': incomplete}


def build(raw=None):
    result = compile_island(raw if raw is not None else (ROOT / 'data/raw/mombasa-mirror.json').read_bytes(),
                            json.loads((ROOT / 'data/sources/mombasa_island.json').read_text()),
                            json.loads((ROOT / 'data/sources/mombasa_mirror.json').read_text()))
    path = ROOT / 'data/generated/mombasa-island.json'
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(result, ensure_ascii=False, allow_nan=False) + '\n')
    return result


if __name__ == '__main__':
    p = build()
    print('Island evidence:', len(p['roads']), 'whole tertiary ways / 2 market plans / 2 bounded water polygons')
