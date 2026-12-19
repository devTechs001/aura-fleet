#!/usr/bin/env python3
"""Small, source-checked construction-tag review index, never live works/engineering."""
import argparse
import json
from pathlib import Path

from build_county_models import source_check, source_nodes
from osm_disk_catalog import connect_readonly

ROOT = Path(__file__).resolve().parents[1]


def construction_tagged(tags):
    value = str(tags.get('construction', '')).strip().lower()
    return bool(tags.get('highway')) and (tags['highway'] == 'construction' or value not in {'', 'no', 'false', '0', 'none'})


def build_index(catalog, receipt, *, city='nairobi'):
    expected_id = 'nairobi-upload-xml' if city == 'nairobi' else 'mombasa-mirror-xml' if city == 'mombasa' else f'{city}-bbbike-xml' if city in {'kisumu'} else None
    if expected_id is None or receipt.get('id') != expected_id:
        label = 'Nairobi upload' if city == 'nairobi' else f'{city.title()} source'
        raise ValueError(f'{label} identity required; no cross-city relabeling')
    source_check(catalog, receipt)
    conn = connect_readonly(catalog)
    records = []
    try:
        for ident, refs_raw, tags_raw in conn.execute("SELECT id,refs,tags FROM ways WHERE json_extract(tags,'$.highway') IS NOT NULL ORDER BY id"):
            tags = json.loads(tags_raw)
            if not construction_tagged(tags):
                continue
            refs = json.loads(refs_raw)
            if len(refs) < 2:
                raise ValueError('construction-tagged source way lacks an original edge')
            nodes = source_nodes(conn, refs)
            anchor_id = refs[len(refs)//2]
            anchor = nodes[anchor_id]
            graded = tags.get('bridge', 'no') != 'no' or tags.get('tunnel', 'no') != 'no' or tags.get('layer', '0') not in {'0', ''}
            records.append({
                'sourceId': f'way/{ident}', 'name': tags.get('name', ''), 'tags': tags,
                'nodeIds': refs, 'anchorNodeId': anchor_id, 'latLon': [anchor['lat'], anchor['lon']],
                'anchorStatus': 'retained-middle-source-node-camera-only',
                'renderStatus': 'grade-deferred-camera-only' if graded else 'eligible-source-fragment-review-only',
                'status': 'unverified-map-construction-tag-not-live-works',
            })
    finally:
        conn.close()
    return {
        'schemaVersion': 1, 'kind': 'source-road-construction-review-index',
        'sourceReceipt': {k: receipt[k] for k in ('id', 'commit', 'compressedSha256', 'xmlSha256') if k in receipt},
        'snapshotDate': receipt.get('snapshotDate'), 'geometryAdded': False,
        'constructionReady': False, 'navigationReady': False,
        'records': records,
        'counts': {'sourceTaggedWays': len(records),
                   'eligibleFlatReviewWays': sum(r['renderStatus'] == 'eligible-source-fragment-review-only' for r in records),
                   'gradeDeferredWays': sum(r['renderStatus'] == 'grade-deferred-camera-only' for r in records)},
        'limitations': ['Map tags and notes are historical/unverified; not current closures, site safety or progress.',
                        'Review overlays use only already-rendered source fragments; no cones, barriers, machines, diversions or new roads.',
                        'Bridge/layer/tunnel ways remain camera-only; no inferred deck, ramp, support or connection.'],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, default=ROOT/'data/generated/nairobi_upload_source.sqlite')
    parser.add_argument('--source-manifest', type=Path, default=ROOT/'data/sources/nairobi_upload.json')
    parser.add_argument('--output', type=Path, default=ROOT/'data/sources/nairobi_road_construction_index.json')
    parser.add_argument('--city', choices=('nairobi', 'kisumu', 'mombasa'), default='nairobi')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = build_index(args.catalog, json.loads(args.source_manifest.read_text()), city=args.city)
    if args.check:
        if json.loads(args.output.read_text()) != data:
            raise ValueError('construction review index differs from pinned source catalog')
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(data, indent=2, ensure_ascii=False)+'\n')
    print(json.dumps({'verified': True, **data['counts'], 'geometryAdded': False}))


if __name__ == '__main__':
    main()
