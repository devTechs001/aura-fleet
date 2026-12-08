#!/usr/bin/env python3
"""Build a camera/search sidecar from verified rendered roads, never new geometry."""
import argparse
import hashlib
import json
from pathlib import Path

from import_osm_world import LocalFrame


def build_index(directory):
    directory = Path(directory)
    manifest_bytes = (directory/'index.json').read_bytes()
    manifest = json.loads(manifest_bytes)
    receipt = manifest.get('sourceReceipt') or {}
    records = {}
    fragments = 0
    for summary in sorted(manifest['tiles'], key=lambda t: t['id']):
        path = (directory/summary['file']).resolve()
        if not path.is_relative_to(directory.resolve()):
            raise ValueError('road index tile path outside source pack')
        raw = path.read_bytes()
        if len(raw) != summary['bytes'] or hashlib.sha256(raw).hexdigest() != summary['sha256']:
            raise ValueError('road index tile checksum mismatch: '+summary['id'])
        tile = json.loads(raw)
        frame = LocalFrame(*tile['originLatLon'])
        for road in tile['roads']:
            fragments += 1
            source_id = road['sourceId']
            if source_id in records:
                records[source_id]['fragmentCount'] += 1
                continue
            middle = len(road['points'])//2
            lat, lon = frame.inverse(*road['points'][middle])
            records[source_id] = {
                'sourceId': source_id, 'name': road.get('name', ''),
                'highway': road['highway'], 'tileId': summary['id'],
                'startNodeIndex': road['startNodeIndex'],
                'anchorNodeId': road['nodeIds'][middle], 'latLon': [lat, lon],
                'fragmentCount': 1,
            }
    ordered = sorted(records.values(), key=lambda r: (not bool(r['name']), r['name'].casefold(), r['sourceId']))
    return {
        'schemaVersion': 1, 'kind': 'rendered-source-road-search-index',
        'manifestSha256': hashlib.sha256(manifest_bytes).hexdigest(),
        'sourceReceipt': {k: receipt[k] for k in ('id', 'commit', 'compressedSha256', 'xmlSha256') if k in receipt},
        'geometryAdded': False, 'navigationReady': False, 'constructionReady': False,
        'anchorStatus': 'retained-node-in-first-sorted-rendered-fragment-camera-only',
        'scope': 'Rendered source roads only; grade-deferred/unsupported ways are not included. Separate source ways are not joined by name.',
        'roadCount': len(ordered), 'fragmentCount': fragments, 'records': ordered,
    }


def stage_index(directory):
    directory = Path(directory)
    data = (json.dumps(build_index(directory), ensure_ascii=False, separators=(',', ':'))+'\n').encode()
    name = 'source_road_index.'+hashlib.sha256(data).hexdigest()[:20]+'.json'
    (directory/name).write_bytes(data)
    (directory/'source_road_index.json').write_bytes(data)
    return name


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, required=True)
    args = parser.parse_args()
    print(stage_index(args.directory))


if __name__ == '__main__':
    main()
