#!/usr/bin/env python3
"""Batch29: bounded unnamed streets, pedestrian source plans and exact-node audit."""
import copy
import hashlib
import json
import math
from pathlib import Path
from import_osm_world import LocalFrame, valid_footprint

ROOT = Path(__file__).resolve().parents[1]
WALKING = ('path', 'footway', 'pedestrian', 'steps')
BOXES = [[500, -1200, 1400, -100], [0, -850, 1000, 100],
         [-550, -1000, 50, -300], [-850, -550, -450, -150]]


def grade(tags):
    return (tags.get('highway') == 'steps' or tags.get('incline') not in (None, 'no', '0', '0%')
            or tags.get('bridge') not in (None, 'no') or tags.get('tunnel') not in (None, 'no')
            or tags.get('layer') not in (None, '0'))


def compile_connections(raw, plan, source):
    if hashlib.sha256(raw).hexdigest() != plan['sourceSha256'] or source['sha256'] != plan['sourceSha256']:
        raise ValueError('Connections source SHA mismatch')
    if (type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1
            or plan.get('id') != 'mombasa-connections-29' or plan.get('city') != 'mombasa'
            or plan.get('originLatLon') != [-4.055, 39.668]
            or any(plan.get(k) is not False for k in ('mapPlacement', 'navigationReady', 'collision'))
            or [b.get('bounds') for b in plan.get('reviewBoxes', [])] != BOXES):
        raise ValueError('Invalid isolated connections plan/frame/review boxes')
    for key, maximum in [('roadIds', 64), ('walkingIds', 40)]:
        ids = plan.get(key, [])
        if (not 1 <= len(ids) <= maximum or len(set(ids)) != len(ids)
                or any(type(i) is not int or i <= 0 for i in ids)):
            raise ValueError('Invalid bounded unique connections selection')
    if set(plan['roadIds']) & set(plan['walkingIds']):
        raise ValueError('Repeated cross-class selection')
    elements = json.loads(raw)['elements']
    records = {}
    for e in elements:
        key = (e.get('type'), e.get('id'))
        if key in records:
            raise ValueError('Repeated source element')
        records[key] = e
    frame = LocalFrame(*plan['originLatLon'])

    def way(ident):
        e = records.get(('way', ident), {})
        ns = e.get('nodes', [])
        if e.get('visible') is False or not 2 <= len(ns) <= 512 or any(type(n) is not int or n <= 0 for n in ns):
            raise ValueError('Incomplete source way')
        coords, points = [], []
        for n in ns:
            node = records.get(('node', n), {})
            lat, lon = node.get('lat'), node.get('lon')
            if (node.get('visible') is False or type(lat) not in (int, float) or type(lon) not in (int, float)
                    or not math.isfinite(lat) or not math.isfinite(lon)
                    or not -4.09 < lat < -3.99 or not 39.61 < lon < 39.70):
                raise ValueError('Missing/nonlocal node; no shortcut')
            coords.append([lon, lat])
            points.append(list(frame.project(lat, lon)))
        if any(math.dist(a, b) < .01 for a, b in zip(points, points[1:])):
            raise ValueError('Degenerate source line')
        return {'sourceId': 'way/' + str(ident), 'nodeIds': ns[:], 'sourceGeometry': coords,
                'points': points, 'tags': copy.deepcopy(e.get('tags', {})), 'displayShiftM': 0}

    roads, walking = [way(i) for i in plan['roadIds']], [way(i) for i in plan['walkingIds']]
    for r in roads:
        if (r['tags'].get('highway') != 'residential' or r['tags'].get('name')
                or not any(all(b[0] <= x <= b[2] and b[1] <= y <= b[3] for x, y in r['points']) for b in BOXES)):
            raise ValueError('Not an unnamed whole local road in a review box')
    for r in walking:
        if r['tags'].get('highway') not in WALKING:
            raise ValueError('Not a walking source class')
        if r['tags'].get('area') == 'yes':
            if r['nodeIds'][0] != r['nodeIds'][-1] or not valid_footprint(r['points'][:-1]):
                raise ValueError('Invalid/open pedestrian area; no speculative closure')
            if any(e['type'] == 'relation' and any(m.get('type') == 'way' and m.get('ref') == int(r['sourceId'][4:])
                                                  for m in e.get('members', [])) for e in elements):
                raise ValueError('Relation-dependent area requires separate member/hole review')
    raw_roads = [e for e in elements if e['type'] == 'way' and e.get('tags', {}).get('highway')]
    memberships, grade_ways = {}, set()
    for e in raw_roads:
        ident = 'way/' + str(e['id'])
        if grade(e['tags']):
            grade_ways.add(ident)
        for n in set(e['nodes']):
            memberships.setdefault(n, set()).add(ident)
    for r in roads + walking:
        junctions, context = [], set()
        for n in dict.fromkeys(r['nodeIds']):
            others = memberships.get(n, set()) - {r['sourceId']}
            if others:
                junctions.append({'nodeId': n, 'otherSourceIds': sorted(others)})
                context.update(others & grade_ways)
        r['sharedSourceNodes'] = junctions
        r['gradeContextSourceIds'] = sorted(context)
    water = [way(i) for i in (215553805, 215553810)]
    if any(w['tags'].get('natural') != 'water' or w['nodeIds'][0] != w['nodeIds'][-1]
           or not valid_footprint(w['points'][:-1]) for w in water):
        raise ValueError('Invalid retained bounded water guard')
    views = plan.get('views', [])
    selected = set(plan['roadIds'] + plan['walkingIds'])
    if (len(views) != 10 or len({v['id'] for v in views}) != 10
            or any(not v.get('wayIds') or len(set(v['wayIds'])) != len(v['wayIds'])
                   or set(v['wayIds']) - selected or type(v.get('distanceM')) not in (int, float)
                   or not 100 <= v['distanceM'] <= 3500 for v in views)):
        raise ValueError('Invalid/unacquired connections views')
    return {**copy.deepcopy(plan), 'source': copy.deepcopy(source),
            'frame': {'referenceLat': frame.lat, 'referenceLon': frame.lon, 'earthRadiusM': 6371008.8,
                      'axis': '+x east, +y north', 'scale': 1, 'units': 'metres'},
            'roads': roads, 'walking': walking, 'waterGuards': water}


def build(raw=None):
    p = compile_connections(raw if raw is not None else (ROOT / 'data/raw/mombasa-mirror.json').read_bytes(),
                            json.loads((ROOT / 'data/sources/mombasa_connections.json').read_text()),
                            json.loads((ROOT / 'data/sources/mombasa_mirror.json').read_text()))
    out = ROOT / 'data/generated/mombasa-connections.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(p, ensure_ascii=False, allow_nan=False) + '\n')
    return p


if __name__ == '__main__':
    p = build()
    print('Connections evidence:', len(p['roads']), 'unnamed streets /', len(p['walking']), 'walking ways')
