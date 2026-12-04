"""Join approved complete eastern CBD ways by OSM node ID, never by proximity.

This is an explicitly mixed-date engineering draft, not a legal routing map.
Existing ways are not replaced. The manifest lists the only shared nodes whose
coordinates may be refreshed from the dated source; every change is audited.
"""
import copy
import json
import math
from pathlib import Path

from acquire_nairobi_landmarks import MANIFEST, RAW, verified
from import_osm_world import LocalFrame


def expand_mirror(raw, manifest=MANIFEST, directory=RAW):
    plan = json.loads(Path(manifest).read_text())
    result = copy.deepcopy(raw)
    existing = {str(w['id']) for w in result['ways']}
    frame = LocalFrame(-1.286389, 36.817223)
    sources, updates = [], []
    for spec in plan['files']:
        ids = spec.get('roadWayIds', [])
        if not ids:
            continue
        data = verified((Path(directory)/spec['filename']).read_bytes(), spec)
        ways = {e['id']: e for e in data['elements'] if e.get('type') == 'way' and e['id'] in ids}
        if len(ids) != len(set(ids)) or len(ways) != len(ids):
            raise ValueError('Missing/duplicate allowlisted eastern road way')
        node_tags = {e['id']: e.get('tags', {}) for e in data['elements'] if e.get('type') == 'node'}
        approved = set(spec.get('reviewedCoordinateNodeIds', []))
        coordinates = {}
        for ident in ids:
            e = ways[ident]
            refs, geometry, tags = e.get('nodes', []), e.get('geometry', []), e.get('tags', {})
            if str(ident) in existing:
                raise ValueError('Eastern road would replace existing way '+str(ident))
            if len(refs) < 2 or len(refs) != len(geometry) or not tags.get('highway'):
                raise ValueError('Incomplete eastern road geometry '+str(ident))
            if tags.get('bridge', 'no') != 'no' or tags.get('tunnel', 'no') != 'no' or tags.get('layer', '0') != '0':
                raise ValueError('Eastern road needs a reviewed vertical profile '+str(ident))
            for ref, point in zip(refs, geometry):
                if not isinstance(point, dict) or not all(isinstance(point.get(k), (int, float)) and math.isfinite(point[k]) for k in ('lat', 'lon')):
                    raise ValueError('Non-finite/incomplete eastern road coordinates')
                xy = frame.project(point['lat'], point['lon'])
                if math.hypot(*xy) > 5000:
                    raise ValueError('Eastern road outside approved local radius')
                position = (point['lat'], point['lon'])
                if ref in coordinates and coordinates[ref] != position:
                    raise ValueError('Conflicting eastern source coordinates for node '+str(ref))
                coordinates[ref] = position
                old = result['nodes'].get(str(ref))
                if old and (old['lat'], old['lon']) != position:
                    distance = math.dist(frame.project(old['lat'], old['lon']), xy)
                    if ref not in approved or distance > 3:
                        raise ValueError('Unreviewed shared-node coordinate change '+str(ref))
                    updates.append({'nodeId': ref, 'previousLatLon': [old['lat'], old['lon']],
                                    'sourceLatLon': list(position), 'distanceM': round(distance, 4),
                                    'sourceUrl': spec['url']})
                # Keep base control tags where the new cache contains geometry only;
                # dated explicit tags take precedence, never manufacture controls.
                result['nodes'][str(ref)] = {'lat': point['lat'], 'lon': point['lon'],
                                            'tags': {**(old or {}).get('tags', {}), **node_tags.get(ref, {})}}
            result['ways'].append({'id': str(ident), 'nodes': [str(n) for n in refs], 'tags': copy.deepcopy(tags)})
            existing.add(str(ident))
        sources.append({**spec, 'snapshotDate': data['osm3s']['timestamp_osm_base'],
                        'attribution': plan['attribution'], 'dataLicense': plan['dataLicense'],
                        'scope': 'allowlisted-complete-eastern-ways-shared-node-identity-only'})
    return result, sources, updates


def annotate_roads(world, sources):
    """Keep each new lane/feature's date and licence distinct from the base source."""
    by_way = {ident: s for s in sources for ident in s['roadWayIds']}
    for lane in world['lanes']:
        spec = by_way.get(lane['source']['wayId'])
        if spec:
            lane['source']['acquisition'] = {k: spec[k] for k in ('url', 'sha256', 'snapshotDate', 'attribution', 'dataLicense')}
    for feature in world.get('geo', {}).get('features', []):
        ident = feature.get('id', '')
        if ident.startswith('way/') and ident[4:].isdigit() and int(ident[4:]) in by_way:
            spec = by_way[int(ident[4:])]
            feature['acquisition'] = {k: spec[k] for k in ('url', 'sha256', 'snapshotDate', 'attribution', 'dataLicense')}
