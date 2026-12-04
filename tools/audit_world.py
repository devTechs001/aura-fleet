#!/usr/bin/env python3
"""Offline, deterministic PLAN-VIEW engineering audit. Never a legal-road certifier.

Checks authored next-link continuity, source crossings, building/road overlaps
and unmodeled source controls. Never repairs geometry or invents permissions.
Output is bound to a fingerprint of the audited input, not to a moving filename.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import hashlib
import json
import math
from pathlib import Path
import sys

SCHEMA_VERSION = 1
CELL_M = 64.0
EPS = 1e-7
MAX_PAIR_TESTS = 2_000_000


def canonical_payload(world):
    """All input except the audit itself; includes source-quality caveats."""
    result = dict(world)
    result['geo'] = dict(world.get('geo', {}))
    result['geo'].pop('audit', None)
    return result


def fingerprint(world):
    encoded = json.dumps(canonical_payload(world), sort_keys=True, ensure_ascii=False,
                         allow_nan=False, separators=(',', ':')).encode('utf-8')
    return hashlib.sha256(encoded).hexdigest()


def finite_number(value):
    return isinstance(value, (float, int)) and not isinstance(value, bool) and math.isfinite(value)


def valid_point(p):
    return isinstance(p, (list, tuple)) and len(p) == 2 and all(finite_number(n) and abs(n) <= 1e7 for n in p)


def bounds(points):
    return min(p[0] for p in points), min(p[1] for p in points), max(p[0] for p in points), max(p[1] for p in points)


def cells(box):
    x0, y0, x1, y1 = (math.floor(n/CELL_M) for n in box)
    if (x1-x0+1)*(y1-y0+1) > 4096:
        raise ValueError('audit spatial budget exceeded by a long segment/large footprint; clip the cell')
    for x in range(x0, x1+1):
        for y in range(y0, y1+1):
            yield x, y


def cross(a, b):
    return a[0]*b[1]-a[1]*b[0]


def sub(a, b):
    return a[0]-b[0], a[1]-b[1]


def intersection(a, b, c, d):
    """Intersection point or positive collinear-overlap midpoint; deterministic."""
    r, s, ca = sub(b, a), sub(d, c), sub(c, a)
    denominator = cross(r, s)
    if abs(denominator) > EPS:
        t, u = cross(ca, s)/denominator, cross(ca, r)/denominator
        if -EPS <= t <= 1+EPS and -EPS <= u <= 1+EPS:
            return [a[0]+t*r[0], a[1]+t*r[1]], False
        return None
    if abs(cross(ca, r)) > EPS:
        return None
    rr = r[0]*r[0]+r[1]*r[1]
    if rr < EPS*EPS:
        return None
    t0 = (ca[0]*r[0]+ca[1]*r[1])/rr
    da = sub(d, a)
    t1 = (da[0]*r[0]+da[1]*r[1])/rr
    lo, hi = max(0, min(t0, t1)), min(1, max(t0, t1))
    if hi < lo-EPS:
        return None
    t = (lo+hi)*0.5
    return [a[0]+t*r[0], a[1]+t*r[1]], (hi-lo)*math.sqrt(rr) > 0.001


def in_ring(p, ring):
    inside = False
    for a, b in zip(ring, ring[1:]+ring[:1]):
        if (a[1]>p[1]) != (b[1]>p[1]) and p[0] < (b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]:
            inside = not inside
    return inside


def segment_ring(a, b, ring):
    if in_ring(a, ring):
        return list(a)
    if in_ring(b, ring):
        return list(b)
    for c, d in zip(ring, ring[1:]+ring[:1]):
        hit = intersection(a, b, c, d)
        if hit:
            return hit[0]
    return None


def grade_tagged(tags):
    return any(tags.get(k, 'no') not in {'no', '0', 'false', ''} for k in ('bridge', 'tunnel'))


def audit_world(world, *, endpoint_tolerance_m=0.02):
    if not finite_number(endpoint_tolerance_m) or not 0 <= endpoint_tolerance_m <= 10:
        raise ValueError('endpoint tolerance must be finite and in 0..10 metres')
    lanes = world.get('lanes')
    if not isinstance(lanes, list) or not 1 <= len(lanes) <= 50000:
        raise ValueError('audit requires 1..50000 lanes')
    geo = world.get('geo', {})
    if not isinstance(geo, dict):
        raise ValueError('geo must be an object')
    issues = {}

    def add(code, severity, message, lane_indices=(), source_ids=(), position=None, **details):
        pos = [round(float(n), 3) for n in position] if position is not None else None
        body = {'code': code, 'severity': severity, 'message': message,
                'laneIndices': sorted(set(lane_indices)), 'sourceIds': sorted(set(map(str, source_ids))),
                'position': pos, 'details': details}
        key = json.dumps(body, sort_keys=True, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
        ident = hashlib.sha256(key.encode()).hexdigest()[:20]
        issues[ident] = dict(id=ident, **body)

    valid = set()
    total_points = 0
    for i, lane in enumerate(lanes):
        if not isinstance(lane, dict):
            add('invalid-lane', 'error', 'Lane must be an object', [i]); continue
        pts = lane.get('points')
        if not isinstance(pts, list) or len(pts)<2 or not all(valid_point(p) for p in pts):
            add('invalid-road-geometry', 'error', 'Road needs at least two finite XY points in the supported local extent', [i]); continue
        total_points += len(pts)
        if total_points > 500000:
            raise ValueError('audit point budget exceeded; clip into smaller cells')
        if sum(math.dist(a, b) for a, b in zip(pts, pts[1:])) <= 0.001:
            add('collapsed-road', 'error', 'Road collapses at compiler resolution', [i], position=pts[0]); continue
        if not finite_number(lane.get('width')) or not 2.5 <= lane['width'] <= 30:
            add('invalid-width', 'error', 'Runtime carriageway width must be finite and in 2.5..30 m', [i], position=pts[0])
        if not finite_number(lane.get('speedLimit')) or lane['speedLimit'] < 0:
            add('invalid-speed', 'error', 'Speed must be finite and nonnegative', [i], position=pts[0])
        if lane.get('closed') and math.dist(pts[0], pts[-1]) > endpoint_tolerance_m:
            add('open-closed-ring', 'error', 'Closed road endpoints do not meet within audit tolerance', [i], position=pts[-1])
        valid.add(i)

    # Link values are runtime VECTOR indices, not arbitrary authored lane IDs.
    for i in sorted(valid):
        lane = lanes[i]
        targets = lane.get('next', [])
        if not isinstance(targets, list):
            add('invalid-next-list', 'error', 'next must be an array of runtime lane indices', [i]); continue
        if not targets and not lane.get('closed'):
            add('directed-dead-end', 'info', 'Directed path ends here; may be a valid cul-de-sac or extraction boundary', [i], position=lane['points'][-1])
        for n in targets:
            if not isinstance(n, int) or isinstance(n, bool) or not 0 <= n < len(lanes):
                add('dangling-next', 'error', 'next references a missing runtime lane index', [i], target=repr(n)); continue
            if n not in valid:
                add('invalid-target-geometry', 'error', 'next points to a lane with invalid geometry', [i, n]); continue
            a, b = lane['points'][-1], lanes[n]['points'][0]
            gap = math.dist(a, b)
            if gap > endpoint_tolerance_m:
                add('endpoint-gap', 'error', 'Connected path endpoints do not meet; traffic would jump', [i, n], position=a,
                    targetPosition=b, gapM=round(gap, 6))
            source, target = lane.get('source', {}), lanes[n].get('source', {})
            na, nb = source.get('nodeIds', []), target.get('nodeIds', [])
            if na and nb and na[-1] != nb[0]:
                add('source-node-mismatch', 'error', 'Link joins different source node identities', [i, n], position=a)
            ta, tb = source.get('tags', {}), target.get('tags', {})
            if str(ta.get('layer', '0')) != str(tb.get('layer', '0')):
                add('layer-transition-review', 'review', 'Shared junction changes layer tags; ramp/deck heights need review', [i, n], position=a)

    # Associate controls by source node identity, NEVER just proximity.
    by_node = defaultdict(list)
    physical = {}
    missing_provenance = []
    for i in sorted(valid):
        lane = lanes[i]; source = lane.get('source', {}); refs = source.get('nodeIds', [])
        for n in refs:
            by_node[str(n)].append(i)
        pts = lane['points']
        if len(refs) != len(pts):
            missing_provenance.append(i)
            continue
        canonical = min(tuple(map(tuple, pts)), tuple(map(tuple, reversed(pts))))
        key = (str(source.get('wayId')), str(source.get('segment')), canonical)
        if key not in physical:
            physical[key] = {'lanes': [], 'points': pts, 'refs': refs, 'tags': source.get('tags', {})}
        physical[key]['lanes'].append(i)
    if missing_provenance:
        add('source-node-provenance-missing', 'review',
            'Paths lack complete source node references and are excluded from crossing/building audits', missing_provenance)
    for feature in geo.get('features', []):
        if feature.get('kind') != 'point' or not str(feature.get('id', '')).startswith('node/'):
            continue
        indices = by_node.get(feature['id'].split('/', 1)[1], [])
        if not indices:
            continue
        tags = feature.get('tags', {}); pos = feature['points'][0]
        if 'barrier' in tags and tags['barrier'] != 'no':
            add('source-barrier-unmodeled', 'review', 'Source barrier needs reviewed access and physical mechanics; not enforced by imported lanes', indices, [feature['id']], pos, barrier=tags['barrier'])
        if tags.get('highway') in {'traffic_signals', 'stop', 'give_way', 'crossing'} or 'traffic_calming' in tags:
            add('source-control-unmodeled', 'review', 'Source traffic control requires authored behavior/placement; a tag is not a signal program', indices, [feature['id']], pos, tags=tags)
        access = next((tags[k] for k in ('motorcar', 'motor_vehicle', 'vehicle', 'access') if k in tags), None)
        if access in {'no', 'private', 'agricultural', 'forestry'}:
            add('source-node-access-restricted', 'review', 'Source NODE access is restrictive; way-level filtering alone does not enforce it', indices, [feature['id']], pos, access=access)

    segments, grid = [], defaultdict(list)
    for group in physical.values():
        pts, refs = group['points'], group['refs']
        for j, (a, b) in enumerate(zip(pts, pts[1:])):
            if math.dist(a, b) < EPS:
                continue
            segment = {'a': a, 'b': b, 'refs': (str(refs[j]), str(refs[j+1])), 'group': group}
            idx = len(segments); segments.append(segment)
            for cell in cells(bounds([a, b])):
                grid[cell].append(idx)
    comparisons = 0
    # Deduplicate physical forward/reverse paths; report each path-pair/location once.
    for i, seg in enumerate(segments):
        candidates = {j for cell in cells(bounds([seg['a'], seg['b']])) for j in grid[cell] if j>i}
        for j in sorted(candidates):
            other = segments[j]
            comparisons += 1
            if comparisons > MAX_PAIR_TESTS:
                raise ValueError('audit pair budget exceeded; no partial report produced')
            hit = intersection(seg['a'], seg['b'], other['a'], other['b'])
            if not hit:
                continue
            position, overlap = hit
            shared = set(seg['refs']) & set(other['refs'])
            if shared and not overlap:
                continue
            a, b = seg['group'], other['group']
            tagged = grade_tagged(a['tags']) or grade_tagged(b['tags']) or str(a['tags'].get('layer', '0')) != str(b['tags'].get('layer', '0'))
            code = 'overlapping-source-centerlines' if overlap else 'tagged-grade-separated-crossing' if tagged else 'unconnected-source-crossing'
            add(code, 'info' if tagged and not overlap else 'review',
                'Source centerlines overlap in plan; inspect duplicate geometry and vertical context' if overlap else
                'Crossing has grade-separation tags, not an at-grade junction; clearance remains unknown' if tagged else
                'Centerlines meet in plan without shared source nodes; may need a junction, barrier or missing grade data (not auto-repaired)',
                a['lanes']+b['lanes'], position=position)

    buildings = world.get('environment', {}).get('sourceBuildings', [])
    if len(buildings)>10000:
        raise ValueError('audit building budget exceeded')
    for building in buildings:
        ring = building.get('footprint', [])
        if len(ring)<3 or not all(valid_point(p) for p in ring):
            add('invalid-building-geometry', 'error', 'Source footprint has invalid XY geometry', source_ids=[building.get('sourceId', '?')]); continue
        candidates = {j for cell in cells(bounds(ring)) for j in grid.get(cell, [])}
        seen = set()
        for j in sorted(candidates):
            seg = segments[j]; group = seg['group']
            group_id = tuple(group['lanes'])
            if group_id in seen:
                continue
            comparisons += 1
            if comparisons > MAX_PAIR_TESTS:
                raise ValueError('audit pair budget exceeded; no partial report produced')
            hit = segment_ring(seg['a'], seg['b'], ring)
            if hit:
                seen.add(group_id)
                add('road-building-plan-overlap', 'review',
                    'Road centerline intersects a source building solid in plan; review footprint/overhang/deck heights before driving',
                    group['lanes'], [building.get('sourceId', '?')], hit,
                    roadGradeTagged=grade_tagged(group['tags']), scope='centerline only, NOT full-width vehicle clearance')

    source = geo.get('source', {})
    if not source.get('date'):
        add('snapshot-date-unknown', 'review', 'Original source snapshot date is unknown; retrieval date is not a map date')
    if geo.get('sourceCompleteness', {}).get('restrictionRelations') is False:
        add('restriction-relations-missing', 'review', 'Input explicitly lacks restriction relations; legal turn completeness is unknown')
    result = sorted(issues.values(), key=lambda item: ({'error': 0, 'review': 1, 'info': 2}[item['severity']], item['code'], item['id']))
    counts = Counter(item['severity'] for item in result)
    return {'schemaVersion': SCHEMA_VERSION, 'inputFingerprint': fingerprint(world),
            'fingerprintAlgorithm': 'sha256 of sorted compact UTF-8 JSON of entire world excluding geo.audit',
            'navigationReady': False, 'scope': 'plan-view engineering diagnostics, NOT legal routing or field verification',
            'endpointToleranceM': endpoint_tolerance_m,
            'summary': {'errorCount': counts['error'], 'reviewCount': counts['review'], 'infoCount': counts['info'],
                        'byCode': dict(sorted(Counter(item['code'] for item in result).items())),
                        'physicalSourcePathCount': len(physical), 'segmentCount': len(segments), 'pairTests': comparisons},
            'issues': result,
            'limitations': ['No automatic repairs or inferred permissions',
                            'Source centerlines only: no swept/full-width vehicle-clearance certification',
                            'No measured vertical geometry: grade/overhang/deck context needs human review',
                            'Missing source relations/holes cannot be reconstructed by this audit',
                            'No findings is NOT proof of safe or legal driving']}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('--report', type=Path, help='write standalone audit JSON')
    parser.add_argument('--annotated-world', type=Path, help='write a world copy with geo.audit attached')
    parser.add_argument('--check-report', type=Path, help='verify an earlier report fingerprint against this input')
    parser.add_argument('--fail-on-errors', action='store_true', help='exit 1 for structural errors; review items do not fail')
    args = parser.parse_args(argv)
    try:
        if args.input.stat().st_size>32*1024*1024:
            raise ValueError('world exceeds 32 MiB; clip first')
        world = json.loads(args.input.read_text())
        if args.check_report:
            report = json.loads(args.check_report.read_text())
            if report.get('inputFingerprint') != fingerprint(world):
                parser.exit(1, 'audit fingerprint mismatch: input changed; re-audit before relying on the report\n')
            print('Audit fingerprint matches input (NOT a safety certification)')
            return 0
        report = audit_world(world)
        if args.report:
            args.report.parent.mkdir(parents=True, exist_ok=True)
            args.report.write_text(json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False)+'\n')
        if args.annotated_world:
            world.setdefault('geo', {})['audit'] = report
            args.annotated_world.parent.mkdir(parents=True, exist_ok=True)
            args.annotated_world.write_text(json.dumps(world, indent=2, ensure_ascii=False, allow_nan=False)+'\n')
        print(json.dumps(report['summary'], indent=2))
        return 1 if args.fail_on_errors and report['summary']['errorCount'] else 0
    except (OSError, ValueError, TypeError, KeyError, IndexError, AttributeError) as exc:
        parser.exit(2, f'audit failed: {exc}\n')


if __name__ == '__main__':
    sys.exit(main())
