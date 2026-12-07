#!/usr/bin/env python3
"""Batch32: source-only accounting/access audit; never builds pavement or routing."""
import copy
import json
import math
from collections import Counter, defaultdict
from pathlib import Path

from build_mombasa_connections import grade
from build_mombasa_local import compile_local
from build_mombasa_neighborhoods import sector

ROOT = Path(__file__).resolve().parents[1]
CLASSES = ('service', 'trunk_link', 'secondary_link', 'tertiary_link')
EARLIER = (
    ('mombasa-construction-26', ('trunk', 'secondary')),
    ('mombasa-island-27', ('tertiary',)),
    ('mombasa-local-28', ('residential', 'living_street')),
    ('mombasa-connections-29', ('residential', 'path', 'footway', 'pedestrian', 'steps')),
    ('mombasa-neighborhoods-30', ('residential',)),
)
ACCESS_KEYS = frozenset(('access', 'vehicle', 'motor_vehicle', 'motorcar', 'motorcycle',
                         'hgv', 'goods', 'bus', 'psv', 'taxi', 'emergency', 'foot',
                         'bicycle', 'horse', 'hazmat', 'agricultural', 'forestry',
                         '4wd_only', 'disabled'))
RESTRICTIVE = frozenset(('no', 'private', 'permit', 'customers', 'destination', 'delivery',
                         'agricultural', 'forestry', 'use_sidepath', 'dismount', 'discouraged'))


def access_evidence(tags):
    """Keep every mode/directional/conditional tag; no legal precedence resolver."""
    evidence = {k: v for k, v in tags.items() if k.split(':')[0] in ACCESS_KEYS}
    restricted = any(token.strip() in RESTRICTIVE for v in evidence.values() for token in v.split(';'))
    conditional = any('conditional' in k.split(':') for k in evidence)
    if not evidence:
        status = 'no-access-tags'
    elif conditional:
        status = 'conditional-tags-unresolved'
    elif restricted:
        status = 'restrictive-tags-unverified'
    elif all(v in ('yes', 'permissive') for v in evidence.values()):
        status = 'positive-tags-unverified'
    else:
        status = 'other-tags-unresolved'
    return {'tags': copy.deepcopy(evidence), 'status': status,
            'hasRestrictiveValue': restricted, 'hasConditionalTag': conditional,
            'publicAccessVerified': False}


def has_grade(tags):
    return grade(tags) or tags.get('level') not in (None, '0') or tags.get('ford') not in (None, 'no')


def histogram(values):
    return dict(sorted(Counter(values).items()))


def compile_remaining(raw, plan, source, local_plan, earlier_plans):
    """Pure compile: exact partition and unchanged source coordinates, no writes."""
    if (type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1
            or plan.get('id') != 'mombasa-remaining-32' or plan.get('city') != 'mombasa'
            or plan.get('originLatLon') != [-4.055, 39.668]
            or plan.get('sourceSha256') != source['sha256']
            or plan.get('sectorCuts') != {'eastM': [-1000, 0], 'northM': [-500, 1000]}
            or any(plan.get(k) is not False for k in
                   ('mapPlacement', 'navigationReady', 'collision', 'pavement', 'publicAccessVerified'))):
        raise ValueError('Invalid isolated source-only audit policy/frame/source')
    canonical = compile_local(raw, local_plan, source)  # SHA, exact complete geometry, unique records
    all_roads = canonical['roadGuards']
    if any(not isinstance(r['tags'], dict) or any(not isinstance(k, str) or not isinstance(v, str)
               for k, v in r['tags'].items()) for r in all_roads):
        raise ValueError('Expected unchanged string-valued source tags')
    counts = histogram(r['tags']['highway'] for r in all_roads)
    expected = plan.get('expectedHighwayCounts', {})
    if (not expected or any(type(v) is not int or v <= 0 for v in expected.values())
            or expected != counts):
        raise ValueError('Unexpected raw highway inventory')
    by_id = {int(r['sourceId'][4:]): r for r in all_roads}
    ownership = {}
    if len(earlier_plans) != len(EARLIER):
        raise ValueError('Expected all five earlier disjoint source selections')
    for previous, (ident, allowed) in zip(earlier_plans, EARLIER):
        if (type(previous.get('schemaVersion')) is not int or previous['schemaVersion'] != 1
                or previous.get('city') != 'mombasa' or previous.get('id') != ident
                or previous.get('sourceSha256') != plan['sourceSha256']
                or previous.get('originLatLon') != plan['originLatLon']
                or any(previous.get(k) is not False for k in ('mapPlacement', 'navigationReady', 'collision'))):
            raise ValueError('Inconsistent historical selection/frame/source')
        ids = previous.get('roadIds', []) + previous.get('walkingIds', [])
        if not ids:
            raise ValueError('Empty historical selection')
        for i in ids:
            if (type(i) is not int or i not in by_id or i in ownership
                    or by_id[i]['tags']['highway'] not in allowed):
                raise ValueError('Overlapping/missing/incorrect historical source selection')
            ownership[i] = ident
    if (type(plan.get('expectedEarlierWayCount')) is not int
            or len(ownership) != plan['expectedEarlierWayCount']):
        raise ValueError('Unexpected historical selection count')
    # No other category can silently disappear into the remainder.
    remaining = [i for i, r in by_id.items() if r['tags']['highway'] in CLASSES]
    ids = plan.get('roadIds', [])
    if (not ids or any(type(i) is not int for i in ids) or ids != remaining
            or set(ownership) & set(ids) or set(ownership) | set(ids) != set(by_id)):
        raise ValueError('Audit must exactly partition all remaining source highways')
    if next(p for p in earlier_plans if p['id'] == local_plan['id']) != local_plan:
        raise ValueError('Local validation and historical selection disagree')
    memberships = defaultdict(set)
    grade_ids = set()
    for r in all_roads:
        if has_grade(r['tags']):
            grade_ids.add(r['sourceId'])
        for node_id in set(r['nodeIds']):
            memberships[node_id].add(r['sourceId'])
    roads = []
    for ident in ids:
        r = copy.deepcopy(by_id[ident])
        tags = r['tags']
        shared, context = [], set()
        for node_id in dict.fromkeys(r['nodeIds']):
            others = memberships[node_id] - {r['sourceId']}
            if others:
                shared.append({'nodeId': node_id, 'otherSourceIds': sorted(others)})
                context.update(others & grade_ids)
        access = access_evidence(tags)
        flags = [access['status']]
        if has_grade(tags):
            flags.append('source-grade-tags-unresolved')
        if context:
            flags.append('shared-node-grade-context-unresolved')
        railway = {k: v for k, v in tags.items() if 'railway' in k.split(':')}
        if railway:
            flags.append('railway-metadata-not-operation-evidence')
        if 'width' not in tags:
            flags.append('no-source-width-tag')
        if r['nodeIds'][0] == r['nodeIds'][-1]:
            flags.append('source-closed-way-not-an-inferred-island')
        if tags.get('area') == 'yes':
            flags.append('source-area-tag-no-ribbon')
        r.update(status='reference-only-source-audit', sector=sector(r['points']),
                 lengthM=sum(math.dist(a, b) for a, b in zip(r['points'], r['points'][1:])),
                 accessEvidence=access, reviewFlags=flags,
                 railwayEvidence=railway, sharedSourceNodes=shared,
                 gradeContextSourceIds=sorted(context), pavement=False, publicAccessVerified=False,
                 navigationReady=False, collision=False)
        roads.append(r)
    summary = {
        'rawHighwayWays': len(all_roads), 'rawHighwayClasses': counts,
        'earlierSelectedWays': len(ownership), 'remainingWays': len(roads),
        'remainingClasses': histogram(r['tags']['highway'] for r in roads),
        'earlierSelectionCounts': histogram(ownership.values()),
        'lengthM': sum(r['lengthM'] for r in roads),
        'byClass': {},
        'sharedNodeMembershipRecords': sum(len(r['sharedSourceNodes']) for r in roads),
        'distinctSharedSourceNodeIds': len({n['nodeId'] for r in roads for n in r['sharedSourceNodes']}),
        'constructedWays': 0, 'verifiedPublicWays': 0, 'newGraphEdges': 0,
    }
    for kind in CLASSES:
        selected = [r for r in roads if r['tags']['highway'] == kind]
        summary['byClass'][kind] = {
            'count': len(selected), 'lengthM': sum(r['lengthM'] for r in selected),
            'accessStatus': histogram(r['accessEvidence']['status'] for r in selected),
            'sourceAccessTags': histogram(r['tags'].get('access', '(absent)') for r in selected),
            'serviceSubtype': histogram(r['tags'].get('service', '(absent)') for r in selected),
            'reviewFlags': histogram(flag for r in selected for flag in r['reviewFlags']),
            'sectors': histogram(r['sector'] for r in selected),
            'namedWays': sum(bool(r['tags'].get('name')) for r in selected),
            'widthTaggedWays': sum('width' in r['tags'] for r in selected),
        }
    return {**copy.deepcopy(plan), 'source': copy.deepcopy(source), 'frame': canonical['frame'],
            'summary': summary, 'coverage': [
                {'sourceId': r['sourceId'], 'highway': r['tags']['highway'],
                 'selectionId': ownership.get(i, plan['id'])} for i, r in by_id.items()],
            'roads': roads}


def markdown(audit):
    """Readable source inventory; escape raw tags rather than interpreting markup."""
    def cell(value):
        text = str(value).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace(
            '\r', ' ').replace('\n', ' ')
        for char in '|`[]!*_\\':
            text = text.replace(char, '&#' + str(ord(char)) + ';')
        return text
    s = audit['summary']
    lines = ['# Mombasa remaining-source audit — batch 32', '',
             'REFERENCE ONLY. No new surfaces, graph edges, verified access or physical grades.', '',
             f"Source SHA-256: {audit['sourceSha256']}",
             f"{s['rawHighwayWays']} raw highway ways = {s['earlierSelectedWays']} earlier selections + "
             f"{s['remainingWays']} remaining references. Batch31 is an earlier-selection revisit, not additional coverage.", '',
             '© OpenStreetMap contributors / ODbL-1.0. Historical third-party mirror; current operation unknown.', '',
             '| Source | Highway | Name (unverified source tag) | Length m | Sector | Access evidence | Review flags |',
             '| --- | --- | --- | ---: | --- | --- | --- |']
    for r in audit['roads']:
        lines.append('| ' + ' | '.join(map(cell, [r['sourceId'], r['tags']['highway'],
            r['tags'].get('name', ''), f"{r['lengthM']:.3f}", r['sector'],
            json.dumps(r['accessEvidence']['tags'], ensure_ascii=False, sort_keys=True),
            ', '.join(r['reviewFlags'])])) + ' |')
    return '\n'.join(lines) + '\n'


def build(raw=None):
    def read(name):
        return json.loads((ROOT / 'data/sources' / name).read_text())
    local_plan = read('mombasa_local.json')
    previous = [read('mombasa_' + name + '.json') for name in
                ('construction', 'island', 'local', 'connections', 'neighborhoods')]
    p = compile_remaining(raw if raw is not None else (ROOT / 'data/raw/mombasa-mirror.json').read_bytes(),
                          read('mombasa_remaining.json'), read('mombasa_mirror.json'), local_plan, previous)
    output = ROOT / 'data/generated/construction-batch32'
    output.mkdir(parents=True, exist_ok=True)
    (output / 'source-audit.json').write_text(json.dumps(p, ensure_ascii=False, allow_nan=False) + '\n')
    (output / 'source-audit.md').write_text(markdown(p))
    return p


if __name__ == '__main__':
    print(json.dumps(build()['summary'], indent=2))
