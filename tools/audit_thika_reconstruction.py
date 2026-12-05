#!/usr/bin/env python3
"""Offline evidence-gap audit, not a lane/mesh generator or a route validator."""
import copy
import hashlib
import json
import math
from collections import Counter
from pathlib import Path
from import_osm_world import LocalFrame

ROOT = Path(__file__).resolve().parents[1]
NAMES = {'Thika Road', 'Thika Rd', 'Meru-Nairobi Highway', 'Ruiru Entry Off Thika Road'}
FIELDS = ('lanes', 'lanes:forward', 'lanes:backward', 'width', 'oneway', 'bridge',
          'tunnel', 'layer', 'ele', 'maxspeed', 'access')


def audit(raw, manifest, neighborhoods, ordered):
    """Inspect explicit plan-selected named lines without modifying any input.

    Length is an independent-feature sum in the existing local projection. It
    cannot establish corridor length, geographic completeness or legal topology.
    """
    expected = manifest['files']['roads_major.geojson']['sha256']
    if hashlib.sha256(raw).hexdigest() != expected:
        raise ValueError('Road source SHA-256 mismatch')
    regions = [r for r in neighborhoods['regions'] if r['id'] == 'thika-side']
    phases = [p for p in ordered['phases'] if p['id'] == 'thika-highway-pass']
    if len(regions) != 1 or len(phases) != 1:
        raise ValueError('Missing or repeated Thika selection')
    groups = {'neighborhood': regions[0]['roadWayIds'], 'ordered': phases[0]['wayIds']}
    origins = {}
    for group, ids in groups.items():
        if not ids or any(type(i) is not int or i <= 0 for i in ids):
            raise ValueError('Invalid Thika source IDs')
        for ident in ids:
            key = 'way/' + str(ident)
            if key in origins:
                raise ValueError('Repeated selected Thika road')
            origins[key] = group
    data = json.loads(raw)
    if data.get('type') != 'FeatureCollection' or not isinstance(data.get('features'), list):
        raise ValueError('Expected road FeatureCollection')
    matches = {}
    for f in data['features']:
        ident = f.get('properties', {}).get('osm_id')
        if ident not in origins:
            continue
        if ident in matches:
            raise ValueError('Repeated source feature')
        matches[ident] = f
    if set(matches) != set(origins):
        raise ValueError('Missing selected source feature')
    frame = LocalFrame(-1.3064, 36.8255)
    rows, coordinates = [], []
    for ident, group in origins.items():
        f = matches[ident]
        p = f['properties']
        if p.get('name') not in NAMES:
            continue
        g = f.get('geometry', {})
        coords = g.get('coordinates', [])
        if g.get('type') != 'LineString' or not isinstance(coords, list) or not 2 <= len(coords) <= 512:
            raise ValueError('Invalid named road geometry')
        for point in coords:
            if not isinstance(point, list) or len(point) != 2 or not all(type(v) in (int, float) and math.isfinite(v) for v in point):
                raise ValueError('Invalid road coordinate')
            if not 36.65 < point[0] < 37.14 or not -1.43 < point[1] < -1.0:
                raise ValueError('Road outside bounded study')
        ps = [frame.project(lat, lon) for lon, lat in coords]
        lengths = [math.dist(a, b) for a, b in zip(ps, ps[1:])]
        if any(v < .01 or v > 5000 for v in lengths):
            raise ValueError('Invalid source segment')
        coordinates.extend(coords)
        # Report source tags, including absence, never derive permissions/dimensions.
        rows.append({'sourceId': ident, 'selection': group, 'name': p['name'],
                     'properties': copy.deepcopy(p), 'pointCount': len(coords),
                     'independentLineLengthM': round(sum(lengths), 3),
                     'retainedTagValues': {k: copy.deepcopy(p.get(k)) for k in FIELDS}})
    if not rows:
        raise ValueError('No named Thika evidence')
    return {'schemaVersion': 1, 'auditKind': 'selected-named-source-evidence-only',
            'currentExactReconstructionVerified': False,
            'navigationReady': False, 'collision': False,
            'originalOsmSnapshotDate': manifest['originalOsmSnapshotDate'],
            'source': {'repository': manifest['repository'], 'commit': manifest['commit'],
                       'sha256': expected, 'dataLicense': manifest['dataLicense'],
                       'attribution': manifest['attribution']},
            'featureCount': len(rows),
            'countsBySelection': dict(Counter(r['selection'] for r in rows)),
            'countsByName': dict(Counter(r['name'] for r in rows)),
            'countsByHighway': dict(Counter(r['properties'].get('highway', 'unknown') for r in rows)),
            'retainedTagCounts': {k: sum(r['retainedTagValues'][k] is not None for r in rows) for k in FIELDS},
            'lonLatBounds': [min(c[0] for c in coordinates), min(c[1] for c in coordinates),
                             max(c[0] for c in coordinates), max(c[1] for c in coordinates)],
            'independentFeatureLengthSumM': round(sum(r['independentLineLengthM'] for r in rows), 3),
            'lengthWarning': 'Independent supplied feature sum, NOT corridor distance, lane-kilometres, completeness or continuity.',
            'missingEvidence': ['Full-resolution alignments including service/local roads and ramps',
                                'Original OSM node IDs and turn/access relations',
                                'Measured lane cross-sections, tapers and direction-specific lane use',
                                'Surveyed terrain, structure profiles and clearances',
                                'Dated current signs, crossings, works and transit operation'],
            'features': rows}


def main():
    read = lambda name: json.loads((ROOT / 'data/sources' / name).read_text())
    result = audit((ROOT / 'data/raw/major_roads/roads_major.geojson').read_bytes(),
                   read('kenya_major_roads_mirror.json'), read('nairobi_neighborhoods.json'),
                   read('nairobi_ordered_roads.json'))
    output = ROOT / 'data/generated/thika-reconstruction-audit.json'
    output.parent.mkdir(parents=True, exist_ok=True)
    tmp = output.with_suffix('.tmp')
    tmp.write_text(json.dumps(result, indent=2) + '\n')
    tmp.replace(output)
    print(json.dumps({k: v for k, v in result.items() if k != 'features'}, indent=2))
    print('Evidence audit only; no geometry changed:', output)


if __name__ == '__main__':
    main()
