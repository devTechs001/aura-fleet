#!/usr/bin/env python3
"""Restore/verify the complete pinned Nakuru extract in the shared source viewer.

This is the whole supplied city-area extract, not a complete county or driving world.
Existing source/catalog/model files and committed receipts are never overwritten.
"""
import argparse
from copy import deepcopy
import json
from pathlib import Path

from build_county_models import build, verify_models
from build_nakuru_models import stage_viewer_assets
from build_nakuru_landscape import stage_features
from build_source_furnishings import stage_furnishings
from build_source_road_works import stage_road_works
from build_source_road_furniture import stage_road_furniture
from osm_disk_catalog import build_catalog
from partition_osm_cells import file_digest

ROOT = Path(__file__).resolve().parents[1]
COVERAGE = 'Pinned Nakuru city-area extract, not all Nakuru County. Whole supplied source retained, including outlying references; source snapshot date unknown.'


def view_receipt(upstream):
    keys = ('schemaVersion', 'id', 'format', 'repository', 'commit', 'path', 'url', 'gitBlobSha1',
            'compressedSha256', 'xmlSha256', 'inputBytes', 'uncompressedBytes', 'expectedCounts',
            'originLatLon', 'requestedBboxWsen', 'observedNodeBboxWsen', 'snapshotDate',
            'snapshotDateStatus', 'dataLicense', 'attribution', 'licenseUrl', 'mirrorLicenseNote')
    receipt = {key: deepcopy(upstream[key]) for key in keys if key in upstream}
    if receipt.get('id') != 'nakuru-bbbike-xml':
        raise ValueError('Nakuru source identity required')
    receipt.update(coverageSummary=COVERAGE, navigationReady=False, constructionReady=False,
                   status='pinned-source-extract-3d-study-not-routing',
                   sourceDerivation={'upstreamReceipt': 'data/sources/nakuru_bbbike.json',
                                     'method': 'Original pinned gzip/XML into verified disk catalog and tiled source models; no source clipping or invented geography.'},
                   limitations=[COVERAGE, 'Requested core bbox is not an administrative boundary or a guarantee of geographic completeness.',
                                'Unsupported relation polygons and unresolved road grades stay deferred. No inferred bridges, junctions or connections.',
                                'Ground, roof/facade patterns and untagged heights/widths are visual estimates. No terrain, collision or routing readiness.'])
    return receipt


def verify_road_review(catalog, receipt):
    path = ROOT/'data/sources/nakuru_road_review.json'
    if path.is_file():
        from build_nakuru_road_review import build_review
        if json.loads(path.read_text()) != build_review(catalog, receipt):
            raise ValueError('Nakuru road review differs from pinned source catalog')


def run(source, output, catalog, receipt_path, three_dir, *, check=False):
    source, output, catalog, receipt_path = map(Path, (source, output, catalog, receipt_path))
    upstream = json.loads((ROOT/'data/sources/nakuru_bbbike.json').read_text())
    expected = view_receipt(upstream)
    if file_digest(source) != {'sha256': expected['compressedSha256'], 'bytes': expected['inputBytes']}:
        raise ValueError('Nakuru source archive checksum mismatch')
    stored = json.loads(receipt_path.read_text()) if receipt_path.exists() else None
    if stored is not None:
        for key, value in expected.items():
            if stored.get(key) != value:
                raise ValueError('Nakuru view receipt mismatch: '+key)
    if check:
        if stored is None:
            raise ValueError('Nakuru source-view receipt missing')
        verified = verify_models(output, catalog, stored)
        for name, digest in stored['sourcePreview'].items():
            if file_digest(output/name) != digest:
                raise ValueError('Nakuru source preview receipt mismatch: '+name)
        verify_road_review(catalog, stored)
        stage_furnishings(catalog, stored, output)
        stage_features(catalog, stored, output)
        stage_road_works(catalog, stored, output)
        stage_road_furniture(catalog, stored, output)
        stage_viewer_assets(output)
        return verified
    if output.exists() or catalog.exists():
        raise ValueError('output/catalog exists; use --check, never overwrite source builds')
    report = build_catalog(source, catalog, expected)
    expected['validation'] = {'diskCatalog': {'catalogFile': report['catalogFile']}}
    verify_road_review(catalog, expected)
    manifest, verified = build(catalog, output, expected, three_dir)
    expected['sourcePreview'] = {name: file_digest(output/name) for name in ('index.json', 'verification.json')}
    if stored is not None:
        if stored != expected:
            raise ValueError('Nakuru reproduced source view differs from pinned receipt; receipt not overwritten')
    else:
        receipt_path.parent.mkdir(parents=True, exist_ok=True)
        receipt_path.write_text(json.dumps(expected, ensure_ascii=False, indent=2)+'\n')
    stage_furnishings(catalog, expected, output)
    stage_features(catalog, expected, output)
    stage_road_works(catalog, expected, output)
    stage_road_furniture(catalog, expected, output)
    stage_viewer_assets(output)
    return {'buildingModels': manifest['buildingModels'], 'tiles': len(manifest['tiles']),
            'heightStatuses': manifest['heightStatuses'], 'roadRendering': manifest['roadRendering'], 'verification': verified}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=ROOT/'data/raw/nakuru/nakuru.osm.gz')
    parser.add_argument('--output', type=Path, default=ROOT/'data/generated/nakuru_source_models_v1')
    parser.add_argument('--catalog', type=Path, default=ROOT/'data/generated/nakuru_source.sqlite')
    parser.add_argument('--receipt', type=Path, default=ROOT/'data/sources/nakuru_source_view.json')
    parser.add_argument('--three-dir', type=Path, default=ROOT/'.cache/natural-view/node_modules/three')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    print(json.dumps(run(args.input, args.output, args.catalog, args.receipt, args.three_dir, check=args.check), indent=2))


if __name__ == '__main__':
    main()
