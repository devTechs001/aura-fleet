#!/usr/bin/env python3
"""Batch37: original mapped utility points; no inferred networks or drainage."""
import copy
import hashlib
import json
import math
from pathlib import Path

from build_city_network import atomic_json
from import_osm_world import LocalFrame

ROOT = Path(__file__).resolve().parents[1]
POLES = [9967412187, 9967455054, 9967495842, 9967495843, 9967495844, 9967495845, 9967495846, 9967495847]


def evidence_hash(value):
    # Match ECMAScript JSON number representation for integer-valued floats.
    def clean(v):
        if isinstance(v, float) and v.is_integer():
            return int(v)
        if isinstance(v, list):
            return [clean(a) for a in v]
        if isinstance(v, dict):
            return {k: clean(a) for k, a in v.items()}
        return v
    return hashlib.sha256(json.dumps(clean(value), sort_keys=True, ensure_ascii=False,
                                     separators=(',', ':'), allow_nan=False).encode()).hexdigest()


def compile_utilities(raw, plan, source, local):
    if hashlib.sha256(raw).hexdigest() != source['sha256'] or plan.get('sourceSha256') != source['sha256']:
        raise ValueError('Pinned utility source SHA mismatch')
    if (plan.get('schemaVersion') != 1 or plan.get('id') != 'mombasa-utilities-37'
            or plan.get('city') != 'mombasa' or plan.get('originLatLon') != [-4.055, 39.668]
            or plan.get('poleIds') != POLES or plan.get('heightM') != 6
            or plan.get('guardRadiusM') != .2 or plan.get('clearanceM') != .4
            or plan.get('formStatus') != 'symbolic-unmeasured-not-surveyed'
            or not plan.get('policy', '').startswith('MAPPED UTILITY LOCATIONS ONLY:')
            or any(plan.get(k) is not False for k in ('mapPlacement', 'navigationReady', 'collision',
                   'publicAccessVerified', 'newDrainGeometry', 'newWires', 'newLights'))):
        raise ValueError('Invalid isolated utility policy/selection/form')
    if (local.get('id') != 'mombasa-local-28' or local.get('sourceSha256') != source['sha256']
            or len(local.get('roadGuards', [])) != 1171 or len(local.get('waterGuards', [])) != 2):
        raise ValueError('Missing original road/water guard context')
    elements = json.loads(raw)['elements']
    records = {(e['type'], e['id']): e for e in elements}
    if len(records) != len(elements):
        raise ValueError('Duplicate source element')
    mapped = sorted(e['id'] for e in elements if e['type'] == 'node' and e.get('tags', {}).get('man_made') == 'utility_pole')
    if mapped != POLES:
        raise ValueError('Mapped utility inventory differs from pinned selection')
    private = sorted(int(r['sourceId'][4:]) for r in local['roadGuards']
                     if r['tags'].get('highway') == 'service' and r['tags'].get('access') == 'private')
    if plan.get('privateGuardIds') != private or len(private) != 16:
        raise ValueError('Missing private source-road guards; no permission inferred')
    frame = LocalFrame(*plan['originLatLon'])
    poles = []
    for ident in POLES:
        e = records[('node', ident)]
        lat, lon = e.get('lat'), e.get('lon')
        if (e.get('visible') is False or type(lat) not in (int, float) or type(lon) not in (int, float)
                or not math.isfinite(lat) or not math.isfinite(lon)
                or not -4.09 < lat < -3.99 or not 39.61 < lon < 39.70):
            raise ValueError('Invalid original utility point')
        poles.append({'sourceId': 'node/' + str(ident), 'sourceGeometry': [lon, lat],
                      'point': list(frame.project(lat, lon)), 'tags': copy.deepcopy(e['tags']),
                      'displayShiftM': 0})
    views = plan.get('views', [])
    if ([v.get('id') for v in views] != ['all', 'north', 'south']
            or any(not v.get('poleIds') or len(set(v['poleIds'])) != len(v['poleIds'])
                   or set(v['poleIds']) - set(POLES) or type(v.get('distanceM')) not in (int, float)
                   or not math.isfinite(v['distanceM']) or not 100 <= v['distanceM'] <= 3000 for v in views)):
        raise ValueError('Invalid utility views')
    counts = {'utilityPoleNodes': len(poles),
              'streetLampNodes': sum(e['type'] == 'node' and e.get('tags', {}).get('highway') == 'street_lamp' for e in elements),
              'drainDitchWays': sum(e['type'] == 'way' and e.get('tags', {}).get('waterway') in ('drain', 'ditch') for e in elements),
              'walkingWays': sum(e['type'] == 'way' and e.get('tags', {}).get('highway') in ('path', 'footway', 'pedestrian', 'steps') for e in elements)}
    # Guard records are independently rebuilt by compile_local in the entrypoint.
    # Preserve all original vertices/tags; no ID/coordinate/private editor fields copied.
    result = {**copy.deepcopy(plan), 'source': copy.deepcopy(source), 'poles': poles,
              'sourceInventory': counts, 'frame': copy.deepcopy(local['frame']),
              'roadGuards': copy.deepcopy(local['roadGuards']), 'waterGuards': copy.deepcopy(local['waterGuards'])}
    result['evidenceSha256'] = evidence_hash(result)
    return result


def build():
    from build_mombasa_local import compile_local
    read = lambda name: json.loads((ROOT / f'data/sources/mombasa_{name}.json').read_text())
    raw = (ROOT / 'data/raw/mombasa-mirror.json').read_bytes()
    source = read('mirror')
    local = compile_local(raw, read('local'), source)
    result = compile_utilities(raw, read('utilities'), source, local)
    atomic_json(ROOT / 'data/generated/mombasa-utilities.json', result)
    return result


if __name__ == '__main__':
    print('Mapped utility evidence:', build()['sourceInventory'])
