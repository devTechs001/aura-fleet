#!/usr/bin/env python3
"""Inspect exact source road grades (Nakuru CLI, Nairobi/Eldoret/Kisumu/Kakamega opt-in); never build bridges."""
import argparse
import json
from pathlib import Path

from build_county_models import source_check, source_nodes
from build_source_road_construction import construction_tagged
from osm_disk_catalog import connect_readonly

ROOT = Path(__file__).resolve().parents[1]


def expected_receipt_id(city):
    if city == 'nairobi':
        return 'nairobi-upload-xml'
    if city == 'mombasa':
        return 'mombasa-mirror-xml'
    return city+'-bbbike-xml'


def build_review(catalog, receipt, *, city='nakuru'):
    expected_id = expected_receipt_id(city)
    if city not in {'nakuru', 'eldoret', 'kisumu', 'kakamega', 'nairobi', 'mombasa'} or receipt.get('id') != expected_id:
        raise ValueError(city.title()+' source identity required; no cross-city relabeling')
    source_check(catalog, receipt)
    conn = connect_readonly(catalog)
    records, construction_count = [], 0
    try:
        for ident, raw_refs, raw_tags in conn.execute("SELECT id,refs,tags FROM ways WHERE json_extract(tags,'$.highway') IS NOT NULL ORDER BY id"):
            tags, refs = json.loads(raw_tags), json.loads(raw_refs)
            construction_count += construction_tagged(tags)
            graded = tags.get('bridge', 'no') != 'no' or tags.get('tunnel', 'no') != 'no' or tags.get('layer', '0') not in {'0', ''}
            if not graded or len(refs) < 2:
                continue
            nodes = source_nodes(conn, refs)
            anchor_id = refs[len(refs)//2]
            anchor = nodes[anchor_id]
            records.append({'sourceId': f'way/{ident}', 'name': tags.get('name', ''), 'tags': tags,
                            'nodeIds': refs, 'anchorNodeId': anchor_id, 'latLon': [anchor['lat'], anchor['lon']],
                            'anchorStatus': 'retained-middle-source-node-camera-only',
                            'renderStatus': 'grade-deferred-camera-only'})
    finally:
        conn.close()
    return {'schemaVersion': 1, 'kind': city+'-source-road-grade-review',
            'sourceReceipt': {k: receipt[k] for k in ('id', 'commit', 'compressedSha256', 'xmlSha256')},
            'counts': {'deferredRoadWays': len(records), 'constructionTaggedRoadWays': construction_count},
            'geometryAdded': False, 'navigationReady': False, 'constructionReady': False,
            'snapshotDate': receipt.get('snapshotDate'), 'records': records,
            'limitations': ['Source tags are unverified map evidence, not a structural survey, active-site inventory or live closures.',
                            'Camera destinations use retained source nodes. No deck, ramp, support, abutment, road join or water crossing is inferred.',
                            'Zero construction-tagged highway ways does not establish that no construction currently exists.']}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, default=ROOT/'data/generated/nakuru_source.sqlite')
    parser.add_argument('--receipt', type=Path, default=ROOT/'data/sources/nakuru_source_view.json')
    parser.add_argument('--output', type=Path, default=ROOT/'data/sources/nakuru_road_review.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = build_review(args.catalog, json.loads(args.receipt.read_text()))
    if args.check:
        if json.loads(args.output.read_text()) != data:
            raise ValueError('Nakuru road review differs from pinned source catalog')
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')
    print(json.dumps({'verified': True, **data['counts'], 'geometryAdded': False}))


if __name__ == '__main__':
    main()
