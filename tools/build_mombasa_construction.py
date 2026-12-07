#!/usr/bin/env python3
"""Exact-source Mombasa arterial evidence; never edits the city driving graph."""
import copy
import hashlib
import json
import math
from pathlib import Path
from import_osm_world import LocalFrame, valid_footprint

ROOT = Path(__file__).resolve().parents[1]


def compile_construction(raw, plan, source):
    if hashlib.sha256(raw).hexdigest() != source['sha256'] or source['sha256'] != plan['sourceSha256']:
        raise ValueError('Mombasa construction source SHA mismatch')
    if (plan.get('schemaVersion') != 1 or plan.get('id') != 'mombasa-construction-26'
            or plan.get('originLatLon') != [-4.055, 39.668]
            or any(plan.get(k) is not False for k in ('mapPlacement', 'navigationReady', 'collision'))):
        raise ValueError('Invalid isolated Mombasa construction plan')
    ids = plan.get('roadIds', [])
    if (not 1 <= len(ids) <= 160 or len(set(ids)) != len(ids)
            or any(type(i) is not int or i <= 0 for i in ids)):
        raise ValueError('Invalid bounded Mombasa road selection')
    elements = json.loads(raw).get('elements', [])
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
        if (e.get('visible') is False or type(lat) not in (float, int) or type(lon) not in (float, int)
                or not math.isfinite(lat) or not math.isfinite(lon)
                or not -4.09 < lat < -3.99 or not 39.61 < lon < 39.70):
            raise ValueError('Missing/nonlocal source node; no shortcut substituted')
        return {'sourceId': 'node/' + str(ident), 'lat': lat, 'lon': lon,
                'point': list(frame.project(lat, lon)), 'tags': copy.deepcopy(e.get('tags', {}))}

    def way(ident, closed=False):
        e = records.get(('way', ident), {})
        ns = e.get('nodes', [])
        if (e.get('visible') is False or not 2 <= len(ns) <= 512 or any(type(n) is not int for n in ns)
                or any(a == b for a, b in zip(ns, ns[1:]))):
            raise ValueError('Invalid complete source way')
        nodes = [node(n) for n in ns]
        points = [n['point'] for n in nodes]
        if any(math.dist(a, b) < .01 for a, b in zip(points, points[1:])):
            raise ValueError('Degenerate source way')
        if closed and (ns[0] != ns[-1] or not valid_footprint(points[:-1])):
            raise ValueError('Open/invalid bridge footprint; no fabricated closing edge')
        return {'sourceId': 'way/' + str(ident), 'nodeIds': ns[:],
                'sourceGeometry': [[n['lon'], n['lat']] for n in nodes],
                'points': points, 'tags': copy.deepcopy(e.get('tags', {})),
                'displayShiftM': 0}

    roads = [way(i) for i in ids]
    if any(r['tags'].get('highway') not in ('trunk', 'primary', 'secondary') for r in roads):
        raise ValueError('Unexpected arterial class')
    for i in plan['bridgeIds']:
        r = next((r for r in roads if r['sourceId'] == 'way/' + str(i)), None)
        if not r or r['tags'].get('bridge') != 'yes':
            raise ValueError('Missing bridge evidence')
    footprint = way(plan['footprintId'], closed=True)
    if footprint['tags'].get('man_made') != 'bridge':
        raise ValueError('Not a bridge footprint')
    relation = records.get(('relation', plan['relationId']), {})
    if (relation.get('tags', {}).get('type') != 'bridge'
            or relation.get('members') != [{'type': 'way', 'role': 'across', 'ref': i}
                                           for i in plan['bridgeIds'][:2]]):
        raise ValueError('Incomplete Nyali bridge relation')
    landmarks = [node(i) for i in plan['landmarkNodeIds']]
    view_ids = set()
    for v in plan.get('views', []):
        if v['id'] in view_ids or not 100 <= v['distanceM'] <= 2000:
            raise ValueError('Invalid construction view')
        view_ids.add(v['id'])
        if (not v.get('roadIds') and not v.get('nodeIds')
                or set(v.get('roadIds', [])) - set(ids)
                or set(v.get('nodeIds', [])) - set(plan['landmarkNodeIds'])):
            raise ValueError('Unacquired view anchor')
    if len(view_ids) != 9:
        raise ValueError('Expected nine bounded construction views')
    return {**copy.deepcopy(plan), 'frame': {'referenceLat': frame.lat, 'referenceLon': frame.lon,
            'earthRadiusM': 6371008.8, 'axis': '+x east, +y north', 'scale': 1, 'units': 'metres'},
            'source': copy.deepcopy(source), 'roads': roads, 'landmarks': landmarks,
            'bridgeFootprint': footprint,
            'bridgeRelation': {k: copy.deepcopy(relation[k]) for k in ('id', 'tags', 'members')}}


def build(raw=None):
    raw = raw if raw is not None else (ROOT / 'data/raw/mombasa-mirror.json').read_bytes()
    plan = json.loads((ROOT / 'data/sources/mombasa_construction.json').read_text())
    source = json.loads((ROOT / 'data/sources/mombasa_mirror.json').read_text())
    result = compile_construction(raw, plan, source)
    path = ROOT / 'data/generated/mombasa-construction.json'
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(result, ensure_ascii=False, allow_nan=False) + '\n')
    return result


if __name__ == '__main__':
    result = build()
    print('Mombasa construction:', len(result['roads']), 'retained arterial ways / 9 views / plan-only bridge evidence')
