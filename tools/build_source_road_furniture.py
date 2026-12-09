#!/usr/bin/env python3
"""Stage source sign/control anchors; never invent roadside equipment locations."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path

from build_county_models import source_check
from build_source_road_works import CITY_BY_RECEIPT
from osm_disk_catalog import connect_readonly

ROOT = Path(__file__).resolve().parents[1]


def build_index(catalog, receipt, directory):
    meta = source_check(catalog, receipt)
    city = CITY_BY_RECEIPT.get(receipt.get('id'))
    raw = (Path(directory) / 'index.json').read_bytes()
    manifest = json.loads(raw)
    digest = hashlib.sha256(raw).hexdigest()
    pin = receipt.get('sourcePreview', {})
    pinned = pin.get('manifestFile') or pin.get('index.json')
    if pinned is not None and pinned != {'sha256': digest, 'bytes': len(raw)}:
        raise ValueError('road furniture pinned manifest mismatch')
    if not city or manifest['city']['id'] != city or any(
        receipt.get(k) != manifest['sourceReceipt'].get(k)
        for k in ('id', 'commit', 'compressedSha256', 'xmlSha256')
    ) or manifest['cellSizeM'] != meta['cellSizeM'] or manifest['sourceFrameOriginLatLon'] != meta['sourceFrameOriginLatLon']:
        raise ValueError('road furniture source/city/frame mismatch')
    tiles = {t['id'] for t in manifest['tiles']}
    records = []
    conn = connect_readonly(catalog)
    try:
        query = """SELECT id,lat,lon,tags,cx,cy FROM nodes
        WHERE json_extract(tags,'$.traffic_sign') IS NOT NULL
           OR json_extract(tags,'$.highway') IN ('stop','give_way','traffic_signals')
        ORDER BY id"""
        for ident, lat, lon, raw_tags, cx, cy in conn.execute(query):
            tags = json.loads(raw_tags)
            explicit = tags.get('traffic_sign', '') not in ('', 'no', 'none')
            kind = 'traffic_sign' if explicit else tags.get('highway')
            if kind not in {'traffic_sign', 'stop', 'give_way', 'traffic_signals'}:
                continue
            tile = f'x{cx}_y{cy}'
            records.append({
                'sourceId': f'node/{ident}', 'anchorNodeId': ident,
                'kind': kind, 'name': tags.get('name', ''), 'tags': tags,
                'latLon': [lat, lon], 'tileId': tile if tile in tiles else None,
                'positionStatus': 'exact-source-node',
                'dimensionsStatus': 'visual-estimate-not-surveyed',
                'orientationStatus': 'nearby-road-estimate-not-source-bearing',
                'collision': False,
            })
    finally:
        conn.close()
    return {
        'schemaVersion': 1, 'kind': 'source-city-road-furniture', 'city': city,
        'manifestSha256': digest,
        'sourceReceipt': {k: receipt[k] for k in ('id', 'commit', 'compressedSha256', 'xmlSha256')},
        'navigationReady': False, 'constructionReady': False,
        'counts': dict(Counter(r['kind'] for r in records)), 'records': records,
        'limitations': [
            'Only explicit traffic_sign nodes can receive a generic sign form, subject to grade and placement guards.',
            'Stop/give-way/signal control nodes are reference symbols, not surveyed sign or signal locations.',
            'Blank plates have no invented speed, instruction, destination, signal phase or operational authority.',
            'Barriers, drains and lamps are drawn separately from verified loaded-tile source details; no regularly spaced roadside assets are invented.',
        ],
    }


def stage_road_furniture(catalog, receipt, directory):
    data = build_index(catalog, receipt, directory)
    (Path(directory) / 'source_road_furniture.json').write_text(
        json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    return data['counts']


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--catalog', type=Path, default=ROOT / 'data/generated/nairobi_upload_source.sqlite')
    p.add_argument('--receipt', type=Path, default=ROOT / 'data/sources/nairobi_upload.json')
    p.add_argument('--directory', type=Path, default=ROOT / 'data/generated/nairobi_upload_models_v1')
    a = p.parse_args()
    print(json.dumps(stage_road_furniture(a.catalog, json.loads(a.receipt.read_text()), a.directory)))


if __name__ == '__main__':
    main()
