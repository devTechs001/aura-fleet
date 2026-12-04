#!/usr/bin/env python3
"""Publish bounded local city construction views; never draw missing corridors.

Run acquisitions first, then this offline tool. --world CITY=FILE can register
additional reviewed compiler outputs from the catalog. Missing cities remain
explicit acquisition targets. Content-addressed files precede atomic index
publication, so a failed run cannot publish a half-built network.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import tempfile

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / 'data/worlds/kenya_city_network.json'
DEFAULTS = {'mombasa': ROOT / 'data/generated/mombasa_source_draft.json',
            'nairobi': ROOT / 'data/generated/nairobi_cbd_source_draft.json'}


def encode_json(value):
    return (json.dumps(value, ensure_ascii=False, allow_nan=False, sort_keys=True, separators=(',', ':')) + '\n').encode()


def atomic_json(path, value):
    raw = encode_json(value)
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        temp = f.name
        f.write(raw)
    try:
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def city_payload(world, ident):
    g = world.get('geo', {})
    if (g.get('projection') != 'local-equirectangular-sphere' or g.get('scale') != 1
            or g.get('axis') != '+x east, +y north' or g.get('units') != 'metres'):
        raise ValueError('city requires a declared 1:1 local east/north metre frame')
    for key in ('referenceLat', 'referenceLon', 'earthRadiusM'):
        if type(g.get(key)) not in (int, float) or not math.isfinite(g[key]):
            raise ValueError('invalid local frame')
    if abs(g['referenceLat']) > 85 or abs(g['referenceLon']) > 180 or g['earthRadiusM'] <= 0:
        raise ValueError('invalid local frame extent')
    source = g.get('source', {})
    if not source.get('attribution') or not source.get('url') or not source.get('sha256'):
        raise ValueError('missing source provenance')
    lanes = world.get('lanes')
    buildings = world.get('environment', {}).get('sourceBuildings', [])
    if not isinstance(lanes, list) or not 0 < len(lanes) <= 20000 or len(buildings) > 10000:
        raise ValueError('city lane/building budget exceeded or empty road geometry')
    ids, points, output = set(), [], []
    for lane in lanes:
        lid, shape, src = lane.get('id'), lane.get('points'), lane.get('source', {})
        if type(lid) is not int or lid in ids or not src.get('nodeIds') or not src.get('wayId'):
            raise ValueError('duplicate/invalid source lane identity')
        ids.add(lid)
        if not isinstance(shape, list) or len(shape) < 2:
            raise ValueError('invalid lane shape')
        if len(src['nodeIds']) != len(shape) or any(type(n) is not int for n in src['nodeIds']):
            raise ValueError('source-node sequence does not match geometry')
        points.extend(shape)
        output.append({'id': lid, 'points': shape, 'next': lane.get('next', []),
                       'source': {'wayId': src['wayId'], 'nodeIds': src['nodeIds'],
                                  'tags': src.get('tags', {}), 'direction': src.get('direction')}})
    for building in buildings:
        footprint = building.get('footprint')
        height = building.get('heightM')
        if (not isinstance(footprint, list) or len(footprint) < 3 or len(footprint) > 4096
                or type(height) not in (int, float) or not math.isfinite(height)
                or not .5 <= height <= 1000 or not isinstance(building.get('heightStatus'), str)):
            raise ValueError('invalid source building prism')
        points.extend(footprint)
    if len(points) > 500000:
        raise ValueError('city point budget exceeded')
    if any(not isinstance(p, list) or len(p) != 2 or any(type(n) not in (int, float)
           or not math.isfinite(n) or abs(n) > 30000 for n in p) for p in points):
        raise ValueError('invalid or nonlocal city coordinates')
    if any(type(n) is not int or n not in ids for lane in output for n in lane['next']):
        raise ValueError('dangling source lane connection')
    bounds = [min(p[0] for p in points), min(p[1] for p in points),
              max(p[0] for p in points), max(p[1] for p in points)]
    return {'schemaVersion': 1, 'type': 'source-city-construction-view', 'id': ident,
            'bounds': bounds, 'geo': {k: g[k] for k in ('projection', 'scale', 'axis', 'units',
                'referenceLat', 'referenceLon', 'earthRadiusM')},
            'source': source, 'validation': g['validation'],
            'sourceRelationCount': len(g.get('sourceRelations', [])),
            'lanes': output, 'buildings': buildings, 'navigationReady': False}


def build(worlds, output, catalog=CATALOG):
    spec = json.loads(Path(catalog).read_text())
    known = {c['id'] for c in spec['cities']}
    if set(worlds) - known:
        raise ValueError('city not present in construction catalog')
    index = {'schemaVersion': 1, 'type': 'source-city-network', 'cities': [],
             'corridors': [], 'releaseGates': spec['releaseGates'],
             'navigationReady': False,
             'connectionPolicy': 'Local source graphs only. No intercity road geometry or through-route has been acquired; no straight-line links are constructed.'}
    payloads = []
    for entry in spec['cities']:
        city = dict(entry)
        path = worlds.get(city['id'])
        if path is None:
            city.update(status='awaiting-source', file=None)
        else:
            path = Path(path)
            # An explicitly supplied file must exist: typos must not silently
            # turn an acquired city into an acquisition target.
            raw = path.read_bytes()
            payload = city_payload(json.loads(raw), city['id'])
            g = payload['geo']
            lat, lon = city['originLatLon']
            north = math.radians(g['referenceLat'] - lat) * g['earthRadiusM']
            east = math.radians(g['referenceLon'] - lon) * g['earthRadiusM'] * math.cos(math.radians(lat))
            if math.hypot(north, east) > 30000:
                raise ValueError('source frame does not belong to catalog city')
            digest = hashlib.sha256(encode_json(payload)).hexdigest()[:20]
            name = city['id'] + '-' + digest + '.json'
            payloads.append((name, payload))
            v = payload['validation']
            city.update(status='source-draft-unreviewed', file=name, inputSha256=hashlib.sha256(raw).hexdigest(),
                        laneCount=len(payload['lanes']), buildingCount=len(payload['buildings']),
                        componentSizes=v.get('weakComponentSizes', []),
                        roadWayCount=v.get('roadWayCount'), bounds=payload['bounds'],
                        mapDate=payload['source'].get('date'))
        index['cities'].append(city)
    for entry in spec['corridors']:
        index['corridors'].append(dict(entry, status='missing-continuous-source-geometry',
                                      drivable=False, geometry=None))
    # All validation happens before any publication. Existing generations are
    # retained so open clients remain usable after a new index is published.
    output = Path(output)
    for name, payload in payloads:
        atomic_json(output / name, payload)
    atomic_json(output / 'index.json', index)
    return index


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--world', action='append', default=[], metavar='CITY=FILE')
    p.add_argument('--output', type=Path, default=ROOT / 'data/generated/city_network')
    a = p.parse_args()
    try:
        worlds = {city: path for city, path in DEFAULTS.items() if path.exists()}
        for item in a.world:
            city, path = item.split('=', 1)
            worlds[city] = Path(path)
        index = build(worlds, a.output)
        print(json.dumps(index, indent=2))
    except (OSError, ValueError, KeyError, TypeError) as exc:
        p.exit(2, f'City network failed: {exc}\n')


if __name__ == '__main__':
    main()
