#!/usr/bin/env python3
"""Offline city road-construction readiness audit. NEVER repairs or certifies roads.

Pinned major-road/rail source only. Coordinate-contact components are diagnostics,
NOT OSM node topology. Near misses and plan crossings never add graph edges.
Complete intersecting source features retained: no clipped/artificial endpoints.
"""
import argparse
from collections import defaultdict
import hashlib
import json
import math
from pathlib import Path

from city_context_sources import load_verified, load_corridors, MANIFEST
from build_city_network import atomic_json
from audit_world import intersection

ROOT = Path(__file__).resolve().parents[1]
R = 6371008.8
MAX_FEATURES = 20000
MAX_SEGMENTS = 100000
MAX_PAIR_TESTS = 2000000


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False,
                                     allow_nan=False, separators=(',', ':')).encode()).hexdigest()


def project(point, origin):
    return [(point[0] - origin[1]) * math.pi / 180 * R * math.cos(math.radians(origin[0])),
            (point[1] - origin[0]) * math.pi / 180 * R]


def nearest_on_segment(point, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    denominator = dx * dx + dy * dy
    t = max(0, min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / denominator)) if denominator else 0
    q = [a[0] + t * dx, a[1] + t * dy]
    return math.hypot(point[0] - q[0], point[1] - q[1]), q


def finite_number(value):
    return type(value) in (int, float) and math.isfinite(value)


def select_features(collection, origin, radius_m, layer):
    """Select complete LineStrings intersecting the circular study window."""
    if collection.get('type') != 'FeatureCollection':
        raise ValueError('Expected a GeoJSON FeatureCollection')
    rows = collection.get('features')
    if not isinstance(rows, list) or len(rows) > MAX_FEATURES:
        raise ValueError('Feature budget/array invalid')
    selected = []
    total = 0
    for i, feature in enumerate(rows):
        geom = feature.get('geometry') or {}
        if layer == 'railways' and geom.get('type') == 'Point':
            continue  # source stations/points do not become track geometry
        if geom.get('type') != 'LineString':
            raise ValueError(f'Unsupported {layer} geometry')
        coords = geom.get('coordinates')
        if not isinstance(coords, list) or len(coords) < 2:
            raise ValueError('Invalid source LineString')
        total += len(coords) - 1
        if total > MAX_SEGMENTS:
            raise ValueError('Source segment budget exceeded')
        for p in coords:
            if (not isinstance(p, list) or len(p) != 2 or not all(finite_number(v) for v in p)
                    or abs(p[0]) > 180 or abs(p[1]) > 90):
                raise ValueError('Invalid source coordinate')
        props = feature.get('properties') or {}
        source_id = props.get('osm_id')
        if not isinstance(source_id, str) or not source_id:
            raise ValueError('Missing source identity')
        points = [project(p, origin) for p in coords]
        if not any(nearest_on_segment([0, 0], a, b)[0] <= radius_m for a, b in zip(points, points[1:])):
            continue
        selected.append({'id': f'{layer}:{i}', 'sourceId': source_id, 'sourceIndex': i,
                         'name': props.get('name') or props.get('ref') or source_id,
                         'tags': props, 'coordinates': coords, 'points': points})
    return selected


def contact_graph(roads):
    """Exact shared source coordinate tuples only; no rounding/snap/intersections."""
    adjacency, owners = defaultdict(set), defaultdict(set)
    segments = []
    for feature in roads:
        coords, points = feature['coordinates'], feature['points']
        for i, coordinate in enumerate(coords):
            owners[tuple(coordinate)].add(feature['id'])
        for i, (a, b) in enumerate(zip(coords, coords[1:])):
            a, b = tuple(a), tuple(b)
            adjacency.setdefault(a, set())
            adjacency.setdefault(b, set())
            if a == b:
                continue
            adjacency[a].add(b)
            adjacency[b].add(a)
            segments.append({'featureId': feature['id'], 'segmentIndex': i,
                             'aKey': a, 'bKey': b, 'a': points[i], 'b': points[i + 1]})
    labels, components = {}, []
    for seed in sorted(adjacency):
        if seed in labels:
            continue
        label = len(components)
        labels[seed] = label
        stack, members = [seed], []
        while stack:
            key = stack.pop()
            members.append(key)
            for neighbor in sorted(adjacency[key]):
                if neighbor not in labels:
                    labels[neighbor] = label
                    stack.append(neighbor)
        components.append({'id': label, 'coordinateCount': len(members),
                           'featureIds': sorted({owner for key in members for owner in owners[key]})})
    return adjacency, owners, segments, labels, components


def analyze(roads, rails, origin, radius_m, near_m):
    adjacency, owners, segments, labels, components = contact_graph(roads)
    endpoints, near_misses, crossings = [], [], []
    for key in sorted(adjacency):
        xy = project(key, origin)
        if len(adjacency[key]) == 1 and math.hypot(*xy) <= radius_m:
            endpoints.append({'coordinate': list(key), 'point': xy,
                              'featureIds': sorted(owners[key]), 'component': labels[key]})
    budget = 0
    for endpoint in endpoints:
        nearest = None
        for segment in segments:
            budget += 1
            if budget > MAX_PAIR_TESTS:
                raise ValueError('Audit pair-test budget exceeded')
            if labels[segment['aKey']] == endpoint['component']:
                continue
            # Cheap bounding-box rejection before distance arithmetic.
            a, b, p = segment['a'], segment['b'], endpoint['point']
            if not (min(a[0], b[0])-near_m <= p[0] <= max(a[0], b[0])+near_m and
                    min(a[1], b[1])-near_m <= p[1] <= max(a[1], b[1])+near_m):
                continue
            distance, _ = nearest_on_segment(p, a, b)
            if distance <= near_m and (nearest is None or distance < nearest['distanceM']):
                nearest = {'point': p, 'coordinate': endpoint['coordinate'],
                           'featureIds': endpoint['featureIds'], 'targetFeatureId': segment['featureId'],
                           'targetSegmentIndex': segment['segmentIndex'], 'distanceM': distance,
                           'targetComponent': labels[segment['aKey']],
                           'kind': 'near-disconnected-fragment', 'joined': False}
        if nearest:
            near_misses.append(nearest)
    rail_segments = []
    for feature in rails:
        for i, (a, b) in enumerate(zip(feature['points'], feature['points'][1:])):
            rail_segments.append((feature['id'], i, a, b))
    seen = set()
    for road in segments:
        a, b = road['a'], road['b']
        for rail_id, ri, c, d in rail_segments:
            budget += 1
            if budget > MAX_PAIR_TESTS:
                raise ValueError('Audit pair-test budget exceeded')
            if (max(a[0], b[0]) < min(c[0], d[0]) or min(a[0], b[0]) > max(c[0], d[0]) or
                    max(a[1], b[1]) < min(c[1], d[1]) or min(a[1], b[1]) > max(c[1], d[1])):
                continue
            hit = intersection(a, b, c, d)
            if not hit or math.hypot(*hit[0]) > radius_m:
                continue
            key = (road['featureId'], road['segmentIndex'], rail_id, ri)
            if key in seen:
                continue
            seen.add(key)
            crossings.append({'kind': 'road-rail-plan-intersection', 'point': hit[0],
                              'roadFeatureId': road['featureId'], 'roadSegmentIndex': road['segmentIndex'],
                              'railFeatureId': rail_id, 'railSegmentIndex': ri,
                              'collinearOverlap': hit[1], 'joined': False,
                              'review': 'Unknown crossing/deck separation; not a level-crossing assertion'})
    return {'components': components, 'endpoints': endpoints, 'nearMisses': near_misses,
            'railCrossings': crossings,
            'summary': {'roadFeatureCount': len(roads), 'railFeatureCount': len(rails),
                        'roadSegmentCount': len(segments), 'exactCoordinateCount': len(adjacency),
                        'coordinateContactComponentCount': len(components),
                        'inWindowDegreeOneCount': len(endpoints), 'nearMissCount': len(near_misses),
                        'roadRailPlanIntersectionCount': len(crossings)},
            'pairTests': budget}


def approach_summary(corridors, city_id, origin, radius_m):
    result = []
    for corridor in (corridors or {}).get('corridors', []):
        if city_id not in corridor['cities']:
            continue
        parts = corridor.get('geometryParts', [])
        local_parts = sum(any(nearest_on_segment([0, 0], project(a, origin), project(b, origin))[0] <= radius_m
                              for a, b in zip(part, part[1:])) for part in parts)
        boundaries = []
        for a, b in zip(parts, parts[1:]):
            if not a or not b:
                continue
            p, q = project(a[-1], origin), project(b[0], origin)
            if min(math.hypot(*p), math.hypot(*q)) <= radius_m:
                boundaries.append({'fromCoordinate': a[-1], 'toCoordinate': b[0],
                                   'separationM': math.dist(p, q), 'joined': False})
        result.append({'id': corridor['id'], 'name': corridor.get('name', corridor['id']),
                       'localIntersectingPartCount': local_parts, 'localPartBoundaryCount': len(boundaries),
                       'partBoundaries': boundaries, 'corridorSourceContinuous': corridor.get('sourceContinuous', False),
                       'navigationReady': False})
    return result


def build_report(roads_doc, rail_doc, city, city_manifest, source_manifest, radius_m=20000, near_m=100, corridors=None):
    if (not finite_number(radius_m) or not 100 <= radius_m <= 50000 or
            not finite_number(near_m) or not 0 < near_m <= 500):
        raise ValueError('Invalid study radius/near-miss threshold')
    origin = city['originLatLon']
    if (not isinstance(origin, list) or len(origin) != 2 or not all(finite_number(v) for v in origin)
            or abs(origin[0]) > 85 or abs(origin[1]) > 180):
        raise ValueError('Invalid study origin')
    inputs = {'roads': roads_doc, 'railways': rail_doc, 'city': city, 'cityManifest': city_manifest,
              'sourceManifest': source_manifest, 'radiusM': radius_m, 'nearMissThresholdM': near_m,
              'algorithmVersion': 1, 'corridors': corridors}
    roads = select_features(roads_doc, origin, radius_m, 'roads')
    rails = select_features(rail_doc, origin, radius_m, 'railways')
    audit = analyze(roads, rails, origin, radius_m, near_m)
    coverage = {tag: sum(tag in f['tags'] for f in roads)
                for tag in ('lanes', 'width', 'oneway', 'access', 'surface', 'bridge', 'tunnel', 'layer', 'maxheight')}
    gates = [
        {'id': 'complete-city-extract', 'status': 'blocked',
         'reason': 'This audit uses major-road GeoJSON, not complete node/way/restriction city data',
         'cityManifestStatus': city_manifest.get('status', 'unspecified')},
        {'id': 'source-node-topology', 'status': 'blocked',
         'reason': 'Shared coordinate values are not shared OSM node IDs; every inter-feature contact remains unverified'},
        {'id': 'legal-routing', 'status': 'blocked',
         'reason': 'Directions, restrictions and vehicle/access permissions are not established'},
        {'id': 'road-surface-meshes', 'status': 'blocked',
         'reason': 'No reviewed lane widths, junction meshes or collision surfaces constructed'},
        {'id': 'terrain-and-decks', 'status': 'blocked',
         'reason': 'No licensed DEM sampling or independent bridge/tunnel/rail separation review'},
        {'id': 'independent-geographic-review', 'status': 'blocked',
         'reason': 'Pinned historical source bytes are reproducible, not survey/current-condition verification'},
    ]
    report = {'schemaVersion': 1, 'type': 'city-road-readiness-audit', 'city': city['id'],
              'name': city['name'], 'originLatLon': origin, 'radiusM': radius_m,
              'nearMissThresholdM': near_m, 'inputSha256': digest(inputs),
              'source': {'repository': source_manifest['repository'], 'commit': source_manifest['commit'],
                         'files': source_manifest['files'], 'attribution': source_manifest['attribution'],
                         'license': source_manifest['dataLicense']},
              'navigationReady': False, 'constructionReady': False, 'geometryModified': False,
              'topologyPolicy': 'Exact-coordinate contacts only, NOT source-node topology; no snapping, crossing splits or proximity joins',
              'selectionPolicy': 'Complete source features intersecting study circle; counts include full features outside circle. Degree-one/near-miss/crossing findings restricted to circle. No artificial crop endpoints.',
              'tagPresenceCounts': coverage, 'gates': gates,
              'approaches': approach_summary(corridors, city['id'], origin, radius_m),
              'corridorContentSha256': (corridors or {}).get('sha256'), 'roads': roads, 'railways': rails, **audit}
    report['contentSha256'] = digest(report)
    return report


def check_report(existing, rebuilt):
    unsigned = {k: v for k, v in existing.items() if k != 'contentSha256'}
    if existing.get('contentSha256') != digest(unsigned):
        raise ValueError('Report content hash mismatch')
    if existing.get('inputSha256') != rebuilt['inputSha256'] or existing != rebuilt:
        raise ValueError('Report is stale; rebuild against current pinned inputs/configuration')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--city', default='nakuru')
    ap.add_argument('--raw', type=Path, default=ROOT / 'data/raw/major_roads')
    ap.add_argument('--catalog', type=Path, default=ROOT / 'data/worlds/kenya_city_network.json')
    ap.add_argument('--output', type=Path)
    ap.add_argument('--corridors', type=Path, default=ROOT / 'data/generated/corridor_geometry.json')
    ap.add_argument('--radius-m', type=float, default=20000)
    ap.add_argument('--near-m', type=float, default=100)
    ap.add_argument('--check-report', action='store_true')
    ap.add_argument('--require-ready', action='store_true')
    args = ap.parse_args()
    try:
        catalog = json.loads(args.catalog.read_text())
        city = next((c for c in catalog['cities'] if c['id'] == args.city), None)
        if city is None:
            raise ValueError('City not in construction catalog')
        spec = json.loads(MANIFEST.read_text())
        city_spec = json.loads((ROOT / city['manifest']).read_text())
        roads = load_verified(args.raw / 'roads_major.geojson')
        rails = load_verified(args.raw / 'railways.geojson')
        corridors = load_corridors(args.corridors)
        report = build_report(roads, rails, city, city_spec, spec, args.radius_m, args.near_m, corridors)
        output = args.output or ROOT / f'data/generated/road_readiness/{args.city}.json'
        if args.check_report:
            check_report(json.loads(output.read_text()), report)
            print('Report hashes and current inputs match')
        else:
            atomic_json(output, report)
            from render_road_readiness import write_review
            write_review(report, output.with_suffix('.html'))
            print(f'Wrote {output} and {output.with_suffix(".html")}')
        print(json.dumps(report['summary'], indent=2))
        if args.require_ready and not report['constructionReady']:
            ap.exit(2, 'Road construction gate BLOCKED: source-node topology, complete extract, permissions and terrain/deck review required\n')
    except (OSError, ValueError, KeyError, TypeError) as exc:
        ap.exit(2, f'Road readiness audit failed: {exc}\n')


if __name__ == '__main__':
    main()
