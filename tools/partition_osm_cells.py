#!/usr/bin/env python3
"""Offline, source-preserving OSM construction cells; NOT runtime/routing worlds.

All original records survive in normalized catalogs. Every original way edge
belongs to exactly one fragment; cell boundaries never invent source nodes.
"""
from __future__ import annotations

import argparse
from collections import defaultdict
import hashlib
import json
import math
import os
import re
from pathlib import Path
import shutil
import tempfile

from import_osm_world import LocalFrame, read_osm

RADIUS_M = 30000
MAX_CELLS = 4096


def _dump(value, stream):
    json.dump(value, stream, ensure_ascii=False, allow_nan=False, separators=(',', ':'))


def file_digest(path):
    digest = hashlib.sha256()
    with Path(path).open('rb') as stream:
        while block := stream.read(65536):
            digest.update(block)
    return {'sha256': digest.hexdigest(), 'bytes': Path(path).stat().st_size}


def _json_lines(path, values):
    count = 0
    with path.open('w', encoding='utf8') as stream:
        for value in values:
            _dump(value, stream)
            stream.write('\n')
            count += 1
    return count


def _array(stream, values):
    stream.write('[')
    for i, value in enumerate(values):
        if i:
            stream.write(',')
        _dump(value, stream)
    stream.write(']')


def _pinned_source(provenance, expected):
    for key, actual in (('compressedSha256', provenance['inputSha256']),
                        ('xmlSha256', provenance['sha256']),
                        ('inputBytes', provenance['inputBytes']),
                        ('expectedCounts', provenance['counts'])):
        if key not in expected or expected[key] != actual:
            raise ValueError(f'source receipt mismatch: {key}; pack not published')
    if provenance['compression'] != 'gzip' or expected.get('format') != 'osm-xml-gzip':
        raise ValueError('pinned source receipt requires OSM XML gzip')


def build_pack(input_path, output, origin, *, cell_size_m=20000, expected=None):
    """Write a new pack directory only; never replace a previous pack.

    Normalized catalogs retain the existing XML reader's semantic records, not
    XML formatting or ignored edit attributes. Keep the original pinned archive.
    Memory scales with source dictionaries/partition indexes, not a full XML DOM.
    """
    if (isinstance(cell_size_m, bool) or not isinstance(cell_size_m, (int, float))
            or not math.isfinite(cell_size_m) or not 100 <= cell_size_m <= 30000):
        raise ValueError('cell size must be finite and within 100..30000 metres')
    output = Path(output)
    if output.exists() or output.is_symlink():
        raise ValueError('output already exists; choose a new pack directory (existing data retained)')
    frame = LocalFrame(*origin)
    provenance, nodes, ways, relations = read_osm(input_path)
    if expected is not None:
        _pinned_source(provenance, expected)

    def owner(x, y):
        return math.floor(x / cell_size_m), math.floor(y / cell_size_m)

    cells = {}
    def cell(key):
        if key not in cells:
            if len(cells) >= MAX_CELLS:
                raise ValueError('cell-count budget exceeded; no source records dropped')
            x, y = key
            local_origin = frame.inverse((x+.5)*cell_size_m, (y+.5)*cell_size_m)
            cells[key] = {'id': f'x{x}_y{y}', 'originLatLon': list(local_origin),
                          'frame': LocalFrame(*local_origin), 'nodes': [], 'fragments': [],
                          'maxRadiusM': 0.0}
        return cells[key]

    def position(c, ident):
        n = nodes[ident]
        p = c['frame'].project(n['lat'], n['lon'])
        radius = math.hypot(*p)
        if radius > RADIUS_M:
            raise ValueError(f'cell {c["id"]}, node {ident}: exceeds 30 km radius; '
                             'an existing source edge cannot fit; no node inserted')
        c['maxRadiusM'] = max(c['maxRadiusM'], radius)
        return list(p)

    for ident, node in sorted(nodes.items()):
        c = cell(owner(*frame.project(node['lat'], node['lon'])))
        position(c, ident)
        c['nodes'].append(ident)

    edges = fragments = ways_without_edges = 0
    first_cell, shared = {}, {}
    for ident, way in sorted(ways.items()):
        refs = way['refs']
        if any(n not in nodes for n in refs):
            raise ValueError(f'way {ident}: missing source nodes; no shortcut created')
        if len(refs) < 2:
            ways_without_edges += 1
            continue
        points = [frame.project(nodes[n]['lat'], nodes[n]['lon']) for n in refs]
        keys = [owner((a[0]+b[0])/2, (a[1]+b[1])/2) for a, b in zip(points, points[1:])]
        start = 0
        while start < len(keys):
            end = start+1
            while end < len(keys) and keys[end] == keys[start]:
                end += 1
            key = keys[start]
            c = cell(key)
            c['fragments'].append((ident, start, end))
            for n in refs[start:end+1]:
                position(c, n)
                if n not in first_cell:
                    first_cell[n] = key
                elif first_cell[n] != key:
                    shared.setdefault(n, {first_cell[n]}).add(key)
            fragments += 1
            edges += end-start
            start = end

    # Independent interval reconstruction: exact source-edge coverage, no clipping
    # or duplication, even when one way exits and re-enters the same cell.
    coverage = defaultdict(list)
    for c in cells.values():
        for ident, start, end in c['fragments']:
            coverage[ident].append((start, end))
    for ident, way in ways.items():
        cursor = 0
        for start, end in sorted(coverage.get(ident, [])):
            if start != cursor or end <= start or end >= len(way['refs']):
                raise ValueError(f'edge coverage invariant failed for way {ident}')
            cursor = end
        if cursor != max(0, len(way['refs'])-1):
            raise ValueError(f'incomplete edge coverage for way {ident}')
    if edges != sum(max(0, len(w['refs'])-1) for w in ways.values()):
        raise ValueError('source-edge count invariant failed')

    relation_ids = {r['id'] for r in relations}
    unresolved = []
    for relation in relations:
        for index, member in enumerate(relation['members']):
            kind = member.get('type')
            if kind not in {'node', 'way', 'relation'}:
                raise ValueError(f'relation {relation["id"]}: invalid member type')
            ref = int(member['ref'])
            present = ref in (nodes if kind == 'node' else ways if kind == 'way' else relation_ids)
            if not present:
                unresolved.append({'relationId': relation['id'], 'memberIndex': index, 'member': member})

    output.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(tempfile.mkdtemp(prefix=f'.{output.name}.', dir=output.parent))
    try:
        files = {}
        def record(name):
            files[name] = file_digest(stage/name)
        for name, values in (
                ('source-nodes.jsonl', ({'id': n, **v} for n, v in sorted(nodes.items()))),
                ('source-ways.jsonl', (v for _, v in sorted(ways.items()))),
                ('source-relations.jsonl', iter(relations)),
                ('unresolved-relation-members.jsonl', iter(unresolved)),
                ('shared-geometry-nodes.jsonl', ({'nodeId': n, 'cells': [cell(k)['id'] for k in sorted(keys)]}
                                                for n, keys in sorted(shared.items())))):
            count = _json_lines(stage/name, values)
            record(name)
            files[name]['records'] = count
        summaries = []
        (stage/'cells').mkdir()
        for key, c in sorted(cells.items()):
            name = f'cells/{c["id"]}.json'
            def fragment_values():
                for ident, start, end in c['fragments']:
                    refs = ways[ident]['refs']
                    ids = refs[start:end+1]
                    yield {'wayId': ident, 'startNodeIndex': start, 'endNodeIndex': end,
                           'wholeWay': start == 0 and end == len(refs)-1,
                           'nodeIds': ids, 'pointsM': [position(c, n) for n in ids]}
            with (stage/name).open('w', encoding='utf8') as stream:
                header = {'schemaVersion': 1, 'id': c['id'], 'originLatLon': c['originLatLon'],
                          'projection': 'local-equirectangular-sphere', 'units': 'metres',
                          'axis': '+x east, +y north', 'sourceFrameGridIndex': list(key)}
                stream.write(json.dumps(header, separators=(',', ':'))[:-1]+',"nodes":')
                _array(stream, ({'id': n, 'pointM': position(c, n)} for n in c['nodes']))
                stream.write(',"wayFragments":')
                _array(stream, fragment_values())
                stream.write('}\n')
            record(name)
            summaries.append({'id': c['id'], 'file': name, 'originLatLon': c['originLatLon'],
                              'ownedNodes': len(c['nodes']), 'wayFragments': len(c['fragments']),
                              'maxRadiusM': c['maxRadiusM']})
        manifest = {'schemaVersion': 1, 'kind': 'source-preserving-osm-construction-cells',
                    'source': provenance, 'sourceReceipt': ({k: expected[k] for k in (
                        'id', 'format', 'repository', 'commit', 'path', 'url', 'compressedSha256',
                        'xmlSha256', 'inputBytes', 'uncompressedBytes', 'expectedCounts', 'originLatLon',
                        'dataLicense', 'attribution', 'licenseUrl', 'snapshotDate') if k in expected}
                        if expected is not None else None),
                    'sourceFrameOriginLatLon': list(origin), 'cellSizeM': cell_size_m,
                    'localRadiusLimitM': RADIUS_M, 'cells': summaries, 'files': files,
                    'coverage': {'sourceNodes': len(nodes), 'ownedNodes': sum(len(c['nodes']) for c in cells.values()),
                                 'sourceWays': len(ways), 'sourceRelations': len(relations),
                                 'sourceEdges': edges, 'fragmentEdges': edges, 'wayFragments': fragments,
                                 'waysWithoutEdgesRetainedInCatalog': ways_without_edges,
                                 'sharedGeometryNodes': len(shared), 'unresolvedRelationMembers': len(unresolved),
                                 'allSourceEdgesReconstructed': True},
                    'navigationReady': False, 'constructionReady': False,
                    'limits': ['Construction input, not runtime worlds or verified routing.',
                               'Nominal cells own edges by midpoint; geometry is not clipped to grid borders.',
                               'Fragments of rings are not standalone buildings/landcover polygons.',
                               'Shared geometry IDs are not routing links or turn permissions.',
                               'All relations retained; restrictions/elevations/clearances not compiled.',
                               'Original archive retains XML formatting and editing metadata absent from catalogs.']}
        with (stage/'index.json').open('w', encoding='utf8') as stream:
            json.dump(manifest, stream, indent=2, ensure_ascii=False, allow_nan=False)
            stream.write('\n')
        # Verify serialized bytes before publication; no partial directory is used.
        for name, info in files.items():
            if file_digest(stage/name) != {k: info[k] for k in ('sha256', 'bytes')}:
                raise ValueError(f'pack file checksum failed: {name}')
        if output.exists() or output.is_symlink():
            raise ValueError('output appeared during build; previous pack retained')
        os.rename(stage, output)
        return manifest
    finally:
        if stage.exists():
            shutil.rmtree(stage)


def verify_pack(directory):
    """Independently reconstruct serialized coverage/coordinates and file hashes."""
    directory = Path(directory)
    manifest = json.loads((directory/'index.json').read_text())
    if (manifest.get('kind') != 'source-preserving-osm-construction-cells' or
            manifest.get('schemaVersion') != 1 or manifest.get('navigationReady') is not False or
            manifest.get('constructionReady') is not False):
        raise ValueError('invalid/unreviewed pack schema or readiness flags')
    if not 0 < len(manifest['cells']) <= MAX_CELLS:
        raise ValueError('invalid cell count')
    if manifest.get('sourceReceipt') is not None:
        _pinned_source(manifest['source'], manifest['sourceReceipt'])
    fixed = {'source-nodes.jsonl', 'source-ways.jsonl', 'source-relations.jsonl',
             'unresolved-relation-members.jsonl', 'shared-geometry-nodes.jsonl'}
    cell_ids = [c['id'] for c in manifest['cells']]
    if len(set(cell_ids)) != len(cell_ids) or any(not re.fullmatch(r'x-?\d+_y-?\d+', c) for c in cell_ids):
        raise ValueError('invalid/duplicate cell identities')
    allowed = fixed | {f'cells/{ident}.json' for ident in cell_ids}
    if set(manifest['files']) != allowed:
        raise ValueError('unexpected pack file inventory')
    for name, info in manifest['files'].items():
        path = directory/name
        if path.is_symlink() or file_digest(path) != {k: info[k] for k in ('sha256', 'bytes')}:
            raise ValueError(f'pack file checksum failed: {name}')

    def records(name):
        with (directory/name).open(encoding='utf8') as stream:
            for line in stream:
                yield json.loads(line)
    def catalog(name):
        result = {}
        for entry in records(name):
            ident = entry['id']
            if type(ident) is not int or ident in result:
                raise ValueError('invalid/duplicate source record')
            result[ident] = entry
        if len(result) != manifest['files'][name]['records']:
            raise ValueError('catalog record count mismatch')
        return result
    nodes = catalog('source-nodes.jsonl')
    ways = catalog('source-ways.jsonl')
    relations = catalog('source-relations.jsonl')
    counts = manifest['source']['counts']
    if [len(nodes), len(ways), len(relations)] != [counts.get(k, 0) for k in ('node', 'way', 'relation')]:
        raise ValueError('source count mismatch')
    for way in ways.values():
        if any(n not in nodes for n in way['refs']):
            raise ValueError('catalog missing a way node')
    coverage, owned, shared, first = defaultdict(list), set(), {}, {}
    max_radius = 0.0
    fragment_count = 0
    source_frame = LocalFrame(*manifest['sourceFrameOriginLatLon'])
    size = manifest['cellSizeM']
    if not isinstance(size, (int, float)) or isinstance(size, bool) or not math.isfinite(size) or not 100 <= size <= 30000:
        raise ValueError('invalid grid size')
    if manifest['localRadiusLimitM'] != RADIUS_M:
        raise ValueError('local radius bound must not change')
    for summary in manifest['cells']:
        name = f'cells/{summary["id"]}.json'
        if summary['file'] != name:
            raise ValueError('invalid cell file path')
        data = json.loads((directory/name).read_text())
        key = tuple(data['sourceFrameGridIndex'])
        if len(key) != 2 or any(type(v) is not int for v in key) or data['id'] != f'x{key[0]}_y{key[1]}' or data['id'] != summary['id']:
            raise ValueError('cell grid identity mismatch')
        expected_origin = source_frame.inverse((key[0]+.5)*size, (key[1]+.5)*size)
        if list(expected_origin) != data['originLatLon'] or data['originLatLon'] != summary['originLatLon']:
            raise ValueError('cell origin mismatch')
        local = LocalFrame(*data['originLatLon'])
        local_radius = [0.0]
        def check_point(n, point):
            node = nodes[n]
            expected = local.project(node['lat'], node['lon'])
            if len(point) != 2 or not all(math.isfinite(v) for v in point) or math.dist(point, expected) > 1e-6:
                raise ValueError('source coordinate mismatch')
            radius = math.hypot(*point)
            if radius > RADIUS_M:
                raise ValueError('cell geometry exceeds 30 km')
            local_radius[0] = max(local_radius[0], radius)
        for n in data['nodes']:
            ident = n['id']
            if ident in owned:
                raise ValueError('duplicate node ownership')
            owned.add(ident)
            check_point(ident, n['pointM'])
            node = nodes[ident]
            if tuple(math.floor(v/size) for v in source_frame.project(node['lat'], node['lon'])) != key:
                raise ValueError('incorrect node owner')
        for f in data['wayFragments']:
            ident, a, b = f['wayId'], f['startNodeIndex'], f['endNodeIndex']
            refs = ways[ident]['refs']
            if not 0 <= a < b < len(refs) or f['nodeIds'] != refs[a:b+1] or len(f['pointsM']) != b-a+1:
                raise ValueError('fragment does not preserve exact source node range')
            if f['wholeWay'] != (a == 0 and b == len(refs)-1):
                raise ValueError('incorrect whole-way flag')
            for start_id, end_id in zip(f['nodeIds'], f['nodeIds'][1:]):
                p, q = nodes[start_id], nodes[end_id]
                pa = source_frame.project(p['lat'], p['lon'])
                pb = source_frame.project(q['lat'], q['lon'])
                if tuple(math.floor((a+b)/2/size) for a, b in zip(pa, pb)) != key:
                    raise ValueError('incorrect source-edge owner')
            coverage[ident].append((a, b))
            fragment_count += 1
            for n, point in zip(f['nodeIds'], f['pointsM']):
                check_point(n, point)
                if n in first and first[n] != data['id']:
                    shared.setdefault(n, {first[n]}).add(data['id'])
                else:
                    first.setdefault(n, data['id'])
        if len(data['nodes']) != summary['ownedNodes'] or len(data['wayFragments']) != summary['wayFragments']:
            raise ValueError('cell inventory mismatch')
        radius = local_radius[0]
        if abs(radius-summary['maxRadiusM']) > 1e-6:
            raise ValueError('cell radius summary mismatch')
        max_radius = max(max_radius, radius)
    if owned != set(nodes):
        raise ValueError('missing source-node ownership')
    for ident, way in ways.items():
        cursor = 0
        for a, b in sorted(coverage.get(ident, [])):
            if a != cursor:
                raise ValueError('duplicated/missing source edges')
            cursor = b
        if cursor != max(0, len(way['refs'])-1):
            raise ValueError('incomplete source edges')
    seam_records = list(records('shared-geometry-nodes.jsonl'))
    if len(seam_records) != len(shared) or {s['nodeId']: set(s['cells']) for s in seam_records} != shared:
        raise ValueError('shared geometry node mismatch')
    unresolved = []
    for relation in relations.values():
        for i, m in enumerate(relation['members']):
            targets = {'node': nodes, 'way': ways, 'relation': relations}
            if m.get('type') not in targets:
                raise ValueError('invalid relation member type')
            if int(m['ref']) not in targets[m['type']]:
                unresolved.append({'relationId': relation['id'], 'memberIndex': i, 'member': m})
    if list(records('unresolved-relation-members.jsonl')) != unresolved:
        raise ValueError('unresolved source relation member mismatch')
    edge_count = sum(max(0, len(w['refs'])-1) for w in ways.values())
    expected_coverage = {'sourceNodes': len(nodes), 'ownedNodes': len(owned),
                         'sourceWays': len(ways), 'sourceRelations': len(relations),
                         'sourceEdges': edge_count, 'fragmentEdges': edge_count,
                         'wayFragments': fragment_count,
                         'waysWithoutEdgesRetainedInCatalog': sum(len(w['refs'])<2 for w in ways.values()),
                         'sharedGeometryNodes': len(shared), 'unresolvedRelationMembers': len(unresolved),
                         'allSourceEdgesReconstructed': True}
    if (len(unresolved) != manifest['files']['unresolved-relation-members.jsonl']['records'] or
            len(seam_records) != manifest['files']['shared-geometry-nodes.jsonl']['records']):
        raise ValueError('relation/seam record count mismatch')
    if manifest['coverage'] != expected_coverage:
        raise ValueError('coverage summary mismatch')
    return {'cells': len(manifest['cells']), 'coverage': expected_coverage,
            'maxRadiusM': max_radius, 'navigationReady': False, 'verified': True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path, nargs='?')
    parser.add_argument('--output', type=Path, required=True, help='new directory; never overwrites existing pack')
    parser.add_argument('--source-manifest', type=Path, help='pinned XML/gzip receipt (required for build)')
    parser.add_argument('--check', action='store_true', help='independently verify an existing --output pack')
    parser.add_argument('--cell-size-m', type=float, default=20000)
    args = parser.parse_args()
    try:
        if args.check:
            print(json.dumps(verify_pack(args.output), indent=2))
            return
        if args.input is None or args.source_manifest is None:
            raise ValueError('build requires input and --source-manifest')
        expected = json.loads(args.source_manifest.read_text())
        result = build_pack(args.input, args.output, expected['originLatLon'],
                            cell_size_m=args.cell_size_m, expected=expected)
        print(json.dumps({'cells': len(result['cells']), 'coverage': result['coverage'],
                          'maxRadiusM': max((c['maxRadiusM'] for c in result['cells']), default=0),
                          'navigationReady': False}, indent=2))
    except (OSError, ValueError, KeyError, TypeError, IndexError) as exc:
        parser.exit(2, f'cell partition failed: {exc}\n')


if __name__ == '__main__':
    main()
