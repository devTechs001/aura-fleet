#!/usr/bin/env python3
"""Offline source-edge binding and unjoined city/corridor seam evidence. No repairs."""
import argparse
from collections import defaultdict
import copy
import hashlib
import json
from pathlib import Path
import re

from audit_road_readiness import (check_report, digest, finite_number, nearest_on_segment,
                                  project, MAX_FEATURES, MAX_SEGMENTS)
from build_city_network import atomic_json
from city_context_sources import load_corridors, load_verified, MANIFEST
from extract_corridors import haversine_m

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'data/generated/city_links/review.json'
MAX_CORRIDORS = 20
MAX_SELECTED_EDGES = 20000


def point(p):
    if (not isinstance(p, list) or len(p) != 2 or not all(finite_number(v) for v in p)
            or abs(p[0]) > 180 or abs(p[1]) > 85):
        raise ValueError('Invalid source coordinate')
    return tuple(p)


def edge_key(a, b):
    return tuple(sorted((tuple(a), tuple(b))))


def source_index(roads):
    if roads.get('type') != 'FeatureCollection':
        raise ValueError('Expected major-road FeatureCollection')
    features = roads.get('features')
    if not isinstance(features, list) or not 0 < len(features) <= MAX_FEATURES:
        raise ValueError('Source feature budget/array invalid')
    index, records, count = defaultdict(list), [], 0
    for row, f in enumerate(features):
        g, tags = f.get('geometry', {}), f.get('properties', {})
        sid = tags.get('osm_id')
        if not isinstance(sid, str) or not re.fullmatch(r'way/[1-9][0-9]*', sid):
            raise ValueError('Invalid source way identity')
        coords = g.get('coordinates')
        if g.get('type') != 'LineString' or not isinstance(coords, list) or len(coords) < 2:
            raise ValueError('Expected complete source LineString')
        coords = [point(p) for p in coords]
        count += len(coords) - 1
        if count > MAX_SEGMENTS:
            raise ValueError('Source segment budget exceeded')
        records.append({'row': row, 'sourceId': sid, 'tags': copy.deepcopy(tags)})
        for segment, (a, b) in enumerate(zip(coords, coords[1:])):
            if a == b:
                continue  # zero-length source rows cannot bind retained edges
            index[edge_key(a, b)].append({'row': row, 'segment': segment, 'sourceId': sid,
                                         'from': a, 'to': b})
    return index, records


def city_roads(raw, world, ident, source):
    """Use canonical lane node/way IDs, but read original lon/lat, never inverse XY."""
    if world.get('geo', {}).get('source', {}).get('mirrorSha256') != source['sha256']:
        raise ValueError('Canonical city/source binding mismatch')
    if not isinstance(world.get('lanes'), list) or not 0 < len(world['lanes']) <= 20000:
        raise ValueError('Invalid canonical city lane budget')
    nodes = raw['nodes']
    ways = {int(w['id']): w for w in raw['ways']}
    if len(ways) != len(raw['ways']):
        raise ValueError('Duplicate city source way')
    used_nodes, used_edges, used_ways = {}, {}, set()
    for lane in world['lanes']:
        src = lane['source']
        way_id, ids = src['wayId'], src['nodeIds']
        if way_id not in ways or src['tags'] != ways[way_id].get('tags', {}):
            raise ValueError('Canonical/source city way mismatch')
        way_nodes = [int(n) for n in ways[way_id]['nodes']]
        pairs = {tuple(p) for p in zip(way_nodes, way_nodes[1:])}
        if len(ids) < 2 or len(ids) != len(lane['points']):
            raise ValueError('Invalid canonical source node sequence')
        for a, b in zip(ids, ids[1:]):
            if (a, b) not in pairs and (b, a) not in pairs:
                raise ValueError('Canonical city edge absent from original way')
            for n in (a, b):
                v = nodes[str(n)]
                used_nodes[n] = list(point([v['lon'], v['lat']]))
            # Opposite directed lanes do not duplicate source edges.
            used_edges[(way_id, min(a, b), max(a, b))] = {
                'sourceId': 'way/' + str(way_id), 'nodeIds': [a, b],
                'coordinates': [used_nodes[a], used_nodes[b]]}
        used_ways.add('way/' + str(way_id))
    if len(used_edges) > MAX_SEGMENTS:
        raise ValueError('City segment budget exceeded')
    return {'id': ident, 'source': source, 'canonicalSha256': digest(world),
            'nodes': used_nodes, 'edges': [used_edges[k] for k in sorted(used_edges)],
            'wayIds': sorted(used_ways)}


def seam(endpoint, owner_ids, city, city_id):
    result = {'city': city_id, 'endpoint': endpoint, 'joined': False,
              'sourceNodeSeamVerified': False, 'status': 'awaiting-city-source'}
    if city is None:
        return result
    result['status'] = 'unverified-coordinate-and-way-evidence-only'
    result['exactCoordinateNodeIds'] = sorted(n for n, p in city['nodes'].items() if p == endpoint)
    result['endpointOwnerWayIdsInCity'] = sorted(set(owner_ids).intersection(city['wayIds']))
    # Full canonical source edges searched, not just the nearest vertex. Local
    # equirectangular search is approximate, NOT a geodesic or snapped connector.
    origin = [endpoint[1], endpoint[0]]
    candidates = []
    for e in city['edges']:
        a, b = e['coordinates']
        distance, q = nearest_on_segment([0, 0], project(a, origin), project(b, origin))
        candidates.append((distance, e['sourceId'], tuple(e['nodeIds']), q, e))
    if not candidates:
        raise ValueError('Acquired city has no canonical source edges')
    distance, _, _, q, e = min(candidates, key=lambda c: c[:3])
    result['nearestCanonicalEdge'] = {**e, 'distanceM': distance,
                                      'nearestOffsetEastNorthM': q,
                                      'method': 'local-equirectangular-point-to-segment-at-endpoint',
                                      'joined': False}
    return result


def build_report(roads, skeleton, catalog, cities, source):
    index, records = source_index(roads)
    studies = skeleton.get('corridors')
    if (skeleton.get('schemaVersion') != 2 or skeleton.get('type') != 'kenya-corridor-skeleton'
            or not isinstance(studies, list) or not 0 < len(studies) <= MAX_CORRIDORS):
        raise ValueError('Gap-preserving schema2 corridor skeleton required')
    definitions = {c['id']: c for c in catalog['corridors']}
    if len(definitions) != len(studies) or {c['id'] for c in studies} != set(definitions):
        raise ValueError('Corridor catalog membership mismatch')
    known_cities = {c['id'] for c in catalog['cities']}
    if set(cities) - known_cities:
        raise ValueError('Unknown city source')
    used_rows, unique_edges, reports = set(), set(), []
    total = 0
    for c in studies:
        definition = definitions[c['id']]
        if c.get('cities') != definition['cities'] or len(c['cities']) != 2:
            raise ValueError('Corridor city binding mismatch')
        parts = c.get('geometryParts')
        if not isinstance(parts, list) or not parts or len(parts) > MAX_SELECTED_EDGES:
            raise ValueError('Empty/invalid corridor parts or part budget exceeded')
        bound, local_edges, length, ambiguous = [], set(), 0., 0
        for pi, coords in enumerate(parts):
            if not isinstance(coords, list) or len(coords) < 2:
                raise ValueError('Invalid retained part')
            total += len(coords) - 1
            if total > MAX_SELECTED_EDGES:
                raise ValueError('Selected edge budget exceeded')
            coords = [list(point(p)) for p in coords]
            edges = []
            for si, (a, b) in enumerate(zip(coords, coords[1:])):
                key = edge_key(a, b)
                owners = index.get(key)
                if a == b or not owners:
                    raise ValueError('Retained edge absent from original source')
                binding = []
                for owner in owners:
                    used_rows.add(owner['row'])
                    binding.append({k: owner[k] for k in ('row', 'segment', 'sourceId')} |
                                   {'orientation': 1 if tuple(a) == owner['from'] else -1})
                edges.append({'segment': si, 'owners': binding})
                ambiguous += len(binding) > 1
                local_edges.add(key)
            length += haversine_m(coords)
            bound.append({'part': pi, 'coordinates': coords, 'edges': edges})
        unique_edges.update(local_edges)
        gaps = []
        for i, (a, b) in enumerate(zip(bound, bound[1:])):
            p, q = a['coordinates'][-1], b['coordinates'][0]
            gaps.append({'id': f'gap-{i}', 'fromPart': i, 'toPart': i + 1,
                         'fromCoordinate': p, 'toCoordinate': q, 'separationM': haversine_m([p, q]),
                         'coordinateEqual': p == q, 'joined': False,
                         'status': 'ordered-part-boundary-not-a-surveyed-missing-road'})
        seams = []
        for city_id, part, seg, endpoint in ((c['cities'][0], bound[0], 0, bound[0]['coordinates'][0]),
                                            (c['cities'][1], bound[-1], -1, bound[-1]['coordinates'][-1])):
            owners = [e['sourceId'] for e in part['edges'][seg]['owners']]
            s = seam(endpoint, owners, cities.get(city_id), city_id)
            s['part'] = part['part']
            seams.append(s)
        reports.append({'id': c['id'], 'name': definition['name'], 'cities': c['cities'],
                        'parts': bound, 'gaps': gaps, 'seams': seams,
                        'summary': {'partCount': len(bound), 'orderedBoundaryCount': len(gaps),
                                    'edgeOccurrences': sum(len(p['edges']) for p in bound),
                                    'uniqueCoordinateEdges': len(local_edges), 'ambiguousEdgeOccurrences': ambiguous,
                                    'retainedGeometryLengthM': length,
                                    'uniqueCoordinateEdgeLengthM': sum(haversine_m(k) for k in sorted(local_edges))},
                        'upstreamApproximateReaches': c.get('reaches'),
                        'upstreamSegmentFailures': c.get('segmentFailures', []),
                        'constructionReady': False, 'navigationReady': False})
    inputs = {'roads': roads, 'skeleton': skeleton, 'catalog': catalog, 'cities': cities,
              'source': source, 'algorithmVersion': 1}
    result = {'schemaVersion': 1, 'type': 'city-link-source-audit',
              'inputSha256': digest(inputs), 'corridorContentSha256': skeleton.get('sha256'),
              'source': copy.deepcopy(source), 'sourceRecords': [records[r] for r in sorted(used_rows)],
              'citySources': {k: {'source': v['source'], 'canonicalSha256': v['canonicalSha256'],
                                  'wayCount': len(v['wayIds']), 'edgeCount': len(v['edges'])}
                              for k, v in sorted(cities.items())},
              'policy': 'Exact source edges only. Coordinate contacts/way IDs/proximity are NOT source-node topology. No snapping, joins, road repairs or grade assumptions.',
              'constructionReady': False, 'navigationReady': False, 'geometryModified': False,
              'gates': catalog['releaseGates'], 'corridors': reports,
              'summary': {'corridorCount': len(reports), 'uniqueCoordinateEdges': len(unique_edges),
                          'orderedBoundaryCount': sum(len(c['gaps']) for c in reports),
                          'sourceRowCount': len(used_rows), 'newGraphConnections': 0,
                          'newRoadSurfaces': 0, 'newDecks': 0, 'newDrainGeometry': 0}}
    result['contentSha256'] = digest(result)
    return result


def verified_json(path, spec):
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != spec['sha256']:
        raise ValueError('Pinned city raw SHA mismatch')
    return json.loads(raw)


def load_cities():
    from nairobi_east_sources import expand_mirror
    cities = {}
    for ident, world_file in [('nairobi', 'nairobi_cbd_source_draft.json'), ('mombasa', 'mombasa_source_draft.json')]:
        source = json.loads((ROOT / f'data/sources/{ident}_mirror.json').read_text())
        raw_path = ROOT / ('data/raw/nairobi-cbd-mirror.json' if ident == 'nairobi' else 'data/raw/mombasa-mirror.json')
        raw = verified_json(raw_path, source)
        if ident == 'nairobi':
            raw, supplements, updates = expand_mirror(raw)
            source = {**source, 'supplements': supplements, 'sharedNodeCoordinateUpdates': updates}
        else:
            elements = raw['elements']
            raw = {'nodes': {str(e['id']): e for e in elements if e['type'] == 'node'},
                   'ways': [e for e in elements if e['type'] == 'way']}
        world = json.loads((ROOT / 'data/generated' / world_file).read_text())
        cities[ident] = city_roads(raw, world, ident, source)
    return cities


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--output', type=Path, default=OUTPUT)
    ap.add_argument('--check-report', action='store_true')
    ap.add_argument('--require-ready', action='store_true')
    args = ap.parse_args()
    try:
        report = build_report(load_verified(ROOT / 'data/raw/major_roads/roads_major.geojson'),
                              load_corridors(ROOT / 'data/generated/corridor_geometry.json'),
                              json.loads((ROOT / 'data/worlds/kenya_city_network.json').read_text()),
                              load_cities(), json.loads(MANIFEST.read_text()))
        if args.check_report:
            check_report(json.loads(args.output.read_text()), report)
            print('City-link audit matches pinned inputs and current configuration')
        else:
            from render_city_links import write_review
            atomic_json(args.output, report)
            write_review(report, args.output.with_suffix('.html'))
        print(json.dumps(report['summary'], indent=2))
        for c in report['corridors']:
            print(c['id'], json.dumps(c['summary']))
        if args.require_ready:
            ap.exit(2, 'City links BLOCKED: continuous source-node topology, access and terrain/deck review required\n')
    except (OSError, ValueError, KeyError, TypeError, IndexError) as exc:
        ap.exit(2, f'City-link audit failed: {exc}\n')


if __name__ == '__main__':
    main()
