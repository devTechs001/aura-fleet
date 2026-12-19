#!/usr/bin/env python3
"""Research all city pairs using a finite catalogue of source-backed corridor studies.

Offline: no source geometry is joined or made drivable. All simple catalogue-city
chains are enumerated, not every path in the physical Kenyan road network.
"""
import argparse
import copy
import hashlib
from itertools import combinations
import json
from pathlib import Path

from build_intercity_review import compile_review, render_review, DEFAULT_OUTPUT
from city_context_sources import load_verified, load_corridors
from extract_corridors import anchor_lookup, extract_all, extract_corridor, haversine_m, write_geometry

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / 'data/worlds/kenya_intercity_routes.json'
RAW = ROOT / 'data/raw/major_roads'


def validate_catalog(catalog):
    if catalog.get('schemaVersion') != 1 or catalog.get('kind') != 'kenya-intercity-route-research':
        raise ValueError('Invalid intercity research catalogue')
    cities = {c['id']: c for c in catalog['cities']}
    evidence = {e['id']: e for e in catalog['evidence']}
    if len(cities) != len(catalog['cities']) or not 2 <= len(cities) <= 8:
        raise ValueError('Require 2..8 unique cities for bounded research enumeration')
    if len(evidence) != len(catalog['evidence']):
        raise ValueError('Duplicate evidence IDs')
    for item in evidence.values():
        if not item['url'].startswith('https://'):
            raise ValueError('Evidence URLs must be HTTPS')
    seen = set()
    for c in catalog['corridors']:
        if c['id'] in seen or len(c['cities']) != 2 or len(set(c['cities'])) != 2 or not set(c['cities']) <= cities.keys():
            raise ValueError('Invalid corridor identity/endpoints')
        seen.add(c['id'])
        if not c.get('evidenceIds') or not set(c['evidenceIds']) <= evidence.keys():
            raise ValueError('Corridor requires valid evidence references')
    return cities


def source_segments(roads):
    owners = {}
    for f in roads['features']:
        ident = f['properties'].get('osm_id')
        if not ident:
            raise ValueError('Source road lacks original identity')
        pts = f['geometry']['coordinates']
        for a, b in zip(pts, pts[1:]):
            key = tuple(sorted((tuple(a), tuple(b))))
            owners.setdefault(key, set()).add(ident)
    return owners


def enumerate_pairs(cities, corridors):
    """Direction reversal is for research display only, never access permission."""
    adjacency = {c: [] for c in cities}
    by_id = {c['id']: c for c in corridors}
    for c in corridors:
        if not c['admittedToStudyGraph']:
            continue
        a, b = c['cities']
        adjacency[a].append((b, c['id'], False))
        adjacency[b].append((a, c['id'], True))
    pairs = []
    for start, end in combinations(sorted(cities), 2):
        chains = []
        def visit(here, visited, legs, itinerary):
            if here == end:
                joins = []
                previous_end = None
                for leg in legs:
                    parts = by_id[leg['corridorId']]['geometryParts']
                    first, last = (parts[-1][-1], parts[0][0]) if leg['reversed'] else (parts[0][0], parts[-1][-1])
                    if previous_end is not None:
                        joins.append({'atCity': itinerary[len(joins) + 1],
                                      'fromLonLat': previous_end[:], 'toLonLat': first[:],
                                      'endpointSeparationM': round(haversine_m([previous_end, first]), 2),
                                      'exactCoordinateMatch': previous_end == first, 'connectorAdded': False})
                    previous_end = last
                chains.append({'cities': itinerary[:], 'legs': copy.deepcopy(legs),
                               'cityJoins': joins,
                               'sourcePartBoundaryCount': sum(by_id[l['corridorId']]['gapCount'] for l in legs),
                               'unmatchedCityJoinCount': sum(not j['exactCoordinateMatch'] for j in joins),
                               'selectedSourceLengthKm': round(sum(by_id[l['corridorId']]['selectedSourceLengthKm'] for l in legs), 3),
                               'directionAccessVerified': False, 'navigationReady': False, 'drivable': False})
                if len(chains) > 10000:
                    raise ValueError('Research graph too dense; split the catalogue instead of silently truncating')
                return
            for following, ident, reverse in sorted(adjacency[here]):
                if following not in visited:
                    visit(following, visited | {following}, legs + [{'corridorId': ident, 'reversed': reverse}], itinerary + [following])
        visit(start, {start}, [], [start])
        chains.sort(key=lambda c: (len(c['legs']), c['selectedSourceLengthKm'], tuple(l['corridorId'] for l in c['legs'])))
        pairs.append({'cities': [start, end], 'chainCount': len(chains), 'chains': chains,
                      'status': 'research-chains-only' if chains else 'awaiting-source-study',
                      'navigationReady': False, 'drivable': False})
    return pairs


def build_network(catalog, roads, settlements):
    cities = validate_catalog(catalog)
    anchors = anchor_lookup(settlements)
    names = {i: c['name'] for i, c in cities.items()}
    origins = {i: [c['originLatLon'][1], c['originLatLon'][0]] for i, c in cities.items()}
    owners = source_segments(roads)
    # Reuse the extractor's source pins but never its silent waypoint dropping:
    # every required review town must be present for a leg to be extracted.
    document = extract_all({'cities': list(cities.values()), 'corridors': []}, roads, settlements)
    definitions = {c['id']: c for c in catalog['corridors']}
    anchor_records = {}
    for definition in catalog['corridors']:
        missing = [name for name in definition['reviewAreas'] if name not in anchors]
        reason = definition.get('withheldReason')
        if missing or reason:
            result = {'id': definition['id'], 'name': definition['name'], 'cities': definition['cities'],
                      'geometryParts': [], 'gapCount': 0, 'reaches': False, 'sourceContinuous': False,
                      'droppedWaypoints': missing, 'segmentFailures': [],
                      'error': reason or 'Required review-town source anchors missing: ' + ', '.join(missing), 'drivable': False}
        else:
            result = extract_corridor(definition, roads, anchors, names, origins)
        document['corridors'].append(result)
        # Retain mapped town identities, not only names (many names are reused).
        required_names = [names[definition['cities'][0]], *definition['reviewAreas'], names[definition['cities'][1]]]
        anchor_records[definition['id']] = []
        for name in required_names:
            point = anchors.get(name)
            matches = [f for f in settlements['features'] if f['properties'].get('name') == name and f['geometry']['coordinates'] == point]
            anchor_records[definition['id']].append({'name': name, 'lonLat': copy.deepcopy(point),
                                                     'sourceIds': sorted(f['properties'].get('osm_id', '') for f in matches),
                                                     'status': 'mapped-anchor' if point else 'missing'})
    report = compile_review(document)
    for c in report['corridors']:
        d = definitions[c['id']]
        used = set()
        for part in c['geometryParts']:
            for a, b in zip(part, part[1:]):
                key = tuple(sorted((tuple(a), tuple(b))))
                if key not in owners:
                    raise ValueError('Extracted segment absent from pinned source; no invented connectors allowed')
                used.update(owners[key])
        c.update({'evidenceIds': d['evidenceIds'][:], 'researchNote': d.get('researchNote', ''),
                  'sourceWayIds': sorted(used), 'reviewAnchors': anchor_records[c['id']],
                  'admittedToStudyGraph': bool(c['geometryParts'] and c['endpointAreasReached'] and not c['segmentFailures'] and not c['droppedWaypoints'] and not c['sourceError'])})
    pairs = enumerate_pairs(cities, report['corridors'])
    report['network'] = {'scope': catalog['scope'], 'cities': copy.deepcopy(catalog['cities']),
                         'evidence': copy.deepcopy(catalog['evidence']), 'pairs': pairs,
                         'pairCount': len(pairs), 'coveredPairCount': sum(bool(p['chains']) for p in pairs),
                         'chainCount': sum(p['chainCount'] for p in pairs),
                         'catalogSha256': hashlib.sha256(json.dumps(catalog, sort_keys=True, ensure_ascii=False).encode()).hexdigest(),
                         'directionPolicy': 'Both orientations are study views, not verified legal driving directions.',
                         'orderingPolicy': 'Fewer study legs first, then selected source length; not fastest, safest or recommended travel.',
                         'drivable': False, 'navigationReady': False}
    return report, document


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, default=CATALOG)
    parser.add_argument('--raw-dir', type=Path, default=RAW)
    parser.add_argument('--output-dir', type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    report, document = build_network(json.loads(args.catalog.read_text()), load_verified(args.raw_dir / 'roads_major.geojson'), load_verified(args.raw_dir / 'settlements.geojson'))
    geometry_file = args.output_dir.parent / 'intercity_corridor_geometry.json'
    write_geometry(document, geometry_file)
    verified = load_corridors(geometry_file)
    report['corridorContentHash'] = verified['sha256']
    args.output_dir.mkdir(parents=True, exist_ok=True)
    for name, text in [('review.json', json.dumps(report, ensure_ascii=False, allow_nan=False, indent=2) + '\n'), ('index.html', render_review(report))]:
        target = args.output_dir / name
        temporary = target.with_suffix(target.suffix + '.tmp')
        temporary.write_text(text, encoding='utf-8')
        temporary.replace(target)
    net = report['network']
    print(f'{len(net["cities"])} cities; {net["coveredPairCount"]}/{net["pairCount"]} pairs; {net["chainCount"]} finite-graph research chains')
    for c in report['corridors']:
        print(f'{c["id"]}: graph={c["admittedToStudyGraph"]} gaps={c["gapCount"]} parts={c["partCount"]} error={c["sourceError"]} failures={len(c["segmentFailures"])}')
    print(f'Preview: {args.output_dir / "index.html"}')


if __name__ == '__main__':
    main()
