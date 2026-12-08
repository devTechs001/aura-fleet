#!/usr/bin/env python3
"""Audit a full OSM XML/gzip source without compiling or promoting a city."""
import argparse
from collections import Counter
import gzip
import json
import math
from pathlib import Path
import re

from import_osm_world import DRIVABLE, LocalFrame, access_allowed, read_osm


def audit(path, origin):
    provenance, nodes, ways, relations = read_osm(path)
    if not nodes:
        raise ValueError('source contains no nodes')
    frame = LocalFrame(*origin)
    outliers = set()
    max_radius = 0.0
    for ident, n in nodes.items():
        radius = math.hypot(*frame.project(n['lat'], n['lon']))
        max_radius = max(max_radius, radius)
        if radius > 30000:
            outliers.add(ident)
    missing_way_refs = sum(n not in nodes for w in ways.values() for n in w['refs'])
    relation_ids = {r['id'] for r in relations}
    missing_types, affected, missing_object_types = Counter(), {}, Counter()
    for r in relations:
        kind = r['tags'].get('type', 'untagged')
        for m in r['members']:
            target = {'node': nodes, 'way': ways, 'relation': relation_ids}.get(m['type'])
            if target is None:
                raise ValueError('unknown relation member type')
            if int(m['ref']) not in target:
                missing_types[kind] += 1
                missing_object_types[m['type']] += 1
                affected.setdefault(kind, set()).add(r['id'])
    with (gzip.open(path, 'rb') if provenance['compression'] == 'gzip' else Path(path).open('rb')) as stream:
        header = stream.read(8192).decode('utf-8', errors='replace')
    bounds = re.search(r'<bounds\b([^>]*)>', header)
    declared = None
    if bounds:
        attrs = dict(re.findall(r'(minlat|minlon|maxlat|maxlon)\s*=\s*[\"\']([^\"\']+)[\"\']', bounds[1]))
        if set(attrs) == {'minlat', 'minlon', 'maxlat', 'maxlon'}:
            declared = [float(attrs[k]) for k in ('minlon', 'minlat', 'maxlon', 'maxlat')]
    return {'schemaVersion': 1, 'provenance': provenance, 'originLatLon': list(origin),
            'declaredBboxWsen': declared,
            'observedNodeBboxWsen': [min(n['lon'] for n in nodes.values()),
                                     min(n['lat'] for n in nodes.values()),
                                     max(n['lon'] for n in nodes.values()),
                                     max(n['lat'] for n in nodes.values())],
            'sourceEdges': sum(max(0, len(w['refs'])-1) for w in ways.values()),
            'missingWayNodeReferences': missing_way_refs,
            'supportedMotorRoadWays': sum(w['tags'].get('highway') in DRIVABLE and access_allowed(w['tags']) for w in ways.values()),
            'buildingTaggedWays': sum(w['tags'].get('building', 'no') != 'no' for w in ways.values()),
            'nodesBeyond30km': len(outliers), 'maxRadiusM': max_radius,
            'waysWithOutlyingNodes': sum(any(n in outliers for n in w['refs']) for w in ways.values()),
            'relationTypes': dict(Counter(r['tags'].get('type', 'untagged') for r in relations)),
            'restrictionRelations': sum(r['tags'].get('type') == 'restriction' for r in relations),
            'unresolvedRelationMembers': sum(missing_types.values()),
            'unresolvedMembersByRelationType': dict(missing_types),
            'unresolvedMembersByObjectType': dict(missing_object_types),
            'affectedRelationsByType': {k: len(v) for k, v in affected.items()},
            'snapshotDate': None, 'navigationReady': False, 'constructionReady': False,
            'limitations': ['Source inventory only, not world compilation or validated routing.',
                           'Zero restriction relations or missing members does not prove complete coverage.',
                           'Declared header bounds are source metadata, not verified requested coverage.',
                           'Snapshot date unknown; no date inferred from file or element timestamps.']}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('--origin', type=float, nargs=2, required=True, metavar=('LAT', 'LON'))
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    result = audit(args.input, args.origin)
    if args.output.resolve() == args.input.resolve():
        parser.error('output must not replace source')
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2, allow_nan=False)+'\n')
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
