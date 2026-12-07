#!/usr/bin/env python3
"""Bounded named local streets and exact simple green plans; no graph edits."""
import copy
import hashlib
import json
import math
from pathlib import Path
from import_osm_world import LocalFrame, valid_footprint

ROOT = Path(__file__).resolve().parents[1]


def compile_local(raw, plan, source):
    if hashlib.sha256(raw).hexdigest() != plan['sourceSha256'] or source['sha256'] != plan['sourceSha256']:
        raise ValueError('Local source SHA mismatch')
    if (type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1
            or plan.get('id') != 'mombasa-local-28' or plan.get('originLatLon') != [-4.055, 39.668]
            or any(plan.get(k) is not False for k in ('mapPlacement', 'navigationReady', 'collision'))):
        raise ValueError('Invalid isolated local-street plan')
    if (plan.get('city') != 'mombasa' or plan.get('palmCount') != 160
            or plan.get('palmRadiusM') != 4.5 or plan.get('maxAttempts') != 8000
            or plan.get('seed') != 281204):
        raise ValueError('Invalid artistic planting budget')
    for key, maximum in [('roadIds', 240), ('greenIds', 32)]:
        ids = plan.get(key, [])
        if (not 1 <= len(ids) <= maximum or len(set(ids)) != len(ids)
                or any(type(i) is not int or i <= 0 for i in ids)):
            raise ValueError('Invalid bounded unique local selection')
    elements = json.loads(raw)['elements']
    records = {}
    for e in elements:
        key = (e.get('type'), e.get('id'))
        if key in records:
            raise ValueError('Repeated source element')
        records[key] = e
    frame = LocalFrame(*plan['originLatLon'])

    def node(ident):
        e = records.get(('node', ident), {})
        lat, lon = e.get('lat'), e.get('lon')
        if (e.get('visible') is False or type(lat) not in (int, float) or type(lon) not in (int, float)
                or not math.isfinite(lat) or not math.isfinite(lon)
                or not -4.09 < lat < -3.99 or not 39.61 < lon < 39.70):
            raise ValueError('Missing/nonlocal source node; no shortcut')
        return [lon, lat]

    def way(ident, closed=False):
        e = records.get(('way', ident), {})
        ns = e.get('nodes', [])
        if e.get('visible') is False or not 2 <= len(ns) <= 512 or any(type(n) is not int or n <= 0 for n in ns):
            raise ValueError('Incomplete source way')
        coords = [node(n) for n in ns]
        points = [list(frame.project(lat, lon)) for lon, lat in coords]
        if any(math.dist(a, b) < .01 for a, b in zip(points, points[1:])):
            raise ValueError('Degenerate source way')
        if closed and (ns[0] != ns[-1] or not valid_footprint(points[:-1])):
            raise ValueError('Open/invalid source polygon; no speculative closure')
        return {'sourceId': 'way/' + str(ident), 'nodeIds': ns[:], 'sourceGeometry': coords,
                'points': points, 'tags': copy.deepcopy(e.get('tags', {})), 'displayShiftM': 0}

    roads = [way(i) for i in plan['roadIds']]
    if any(r['tags'].get('highway') not in ('residential', 'living_street') or not r['tags'].get('name') for r in roads):
        raise ValueError('Not a named local source road')
    green = [way(i, True) for i in plan['greenIds']]
    for g in green:
        t = g['tags']
        if not (t.get('leisure') == 'park' or t.get('landuse') in ('grass', 'recreation_ground') or t.get('natural') == 'wood'):
            raise ValueError('Not a selected green-space class')
        if any(e['type'] == 'relation' and any(m.get('type') == 'way' and m.get('ref') == int(g['sourceId'][4:])
                                              for m in e.get('members', [])) for e in elements):
            raise ValueError('Relation-dependent green area requires separate hole/member review')
    guards = [way(e['id']) for e in elements if e['type'] == 'way' and e.get('tags', {}).get('highway')]
    if not 1 <= len(guards) <= 1400:
        raise ValueError('Road guard budget exceeded')
    water = [way(i, True) for i in (215553805, 215553810)]
    if any(w['tags'].get('natural') != 'water' for w in water):
        raise ValueError('Missing retained water guard')
    points = []
    for ident in (1131445602, 8280330717, 11521427810):
        lon, lat = node(ident)
        points.append({'sourceId': 'node/' + str(ident), 'lon': lon, 'lat': lat,
                       'point': list(frame.project(lat, lon)), 'tags': copy.deepcopy(records[('node', ident)]['tags'])})
    views = plan.get('views', [])
    if len(views) != 10 or len({v['id'] for v in views}) != 10:
        raise ValueError('Expected ten bounded views')
    for v in views:
        if (bool(v.get('roadIds')) == bool(v.get('greenIds')) or not 100 <= v['distanceM'] <= 2000
                or set(v.get('roadIds', [])) - set(plan['roadIds'])
                or set(v.get('greenIds', [])) - set(plan['greenIds'])):
            raise ValueError('Unacquired local view anchor')
    return {**copy.deepcopy(plan), 'source': copy.deepcopy(source),
            'frame': {'referenceLat': frame.lat, 'referenceLon': frame.lon, 'earthRadiusM': 6371008.8,
                      'axis': '+x east, +y north', 'scale': 1, 'units': 'metres'},
            'roads': roads, 'green': green, 'roadGuards': guards, 'waterGuards': water, 'protectedPoints': points}


def build(raw=None):
    p = compile_local(raw if raw is not None else (ROOT / 'data/raw/mombasa-mirror.json').read_bytes(),
                      json.loads((ROOT / 'data/sources/mombasa_local.json').read_text()),
                      json.loads((ROOT / 'data/sources/mombasa_mirror.json').read_text()))
    out = ROOT / 'data/generated/mombasa-local.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(p, ensure_ascii=False, allow_nan=False) + '\n')
    return p


if __name__ == '__main__':
    p = build()
    print('Local evidence:', len(p['roads']), 'named streets /', len(p['green']), 'green polygons /', len(p['roadGuards']), 'road guards')
