#!/usr/bin/env python3
"""Build or verify the canonical full-upload Nairobi source view without altering pinned geometry receipts."""
import argparse
import json
from pathlib import Path

from build_county_models import build, verify_models
from build_nakuru_landscape import stage_features
from build_nakuru_models import stage_viewer_assets
from build_nakuru_road_review import build_review
from build_source_furnishings import stage_furnishings
from build_source_road_construction import build_index as build_construction_index
from build_source_road_works import stage_road_works
from build_source_road_furniture import stage_road_furniture
from build_source_city_polish import stage_polish
from osm_disk_catalog import build_catalog
from partition_osm_cells import file_digest

ROOT = Path(__file__).resolve().parents[1]


def verify_sidecar_reviews(catalog, receipt):
    road_review = ROOT / 'data/sources/nairobi_road_review.json'
    if not road_review.is_file() or json.loads(road_review.read_text()) != build_review(catalog, receipt, city='nairobi'):
        raise ValueError('Nairobi road review missing or differs from pinned source catalog')
    construction = ROOT / 'data/sources/nairobi_road_construction_index.json'
    if not construction.is_file() or json.loads(construction.read_text()) != build_construction_index(catalog, receipt, city='nairobi'):
        raise ValueError('Nairobi construction review missing or differs from pinned source catalog')


def verify_preview_digests(output, receipt):
    preview = receipt['sourcePreview']
    for name, key in [('index.json', 'manifestFile'), ('verification.json', 'verificationFile')]:
        if file_digest(output / name) != preview[key]:
            raise ValueError('Nairobi preview receipt mismatch: ' + name)


def run(source, output, catalog, receipt_path, three_dir, *, check=False):
    source, output, catalog, receipt_path = map(Path, (source, output, catalog, receipt_path))
    receipt = json.loads(receipt_path.read_text())
    if receipt.get('id') != 'nairobi-upload-xml':
        raise ValueError('Nairobi upload source identity required')
    if check:
        verified = verify_models(output, catalog, receipt)
        verify_preview_digests(output, receipt)
        verify_sidecar_reviews(catalog, receipt)
        landscape = stage_features(catalog, receipt, output)
        furnishings = stage_furnishings(catalog, receipt, output)
        road_works = stage_road_works(catalog, receipt, output)
        stage_road_furniture(catalog, receipt, output)
        stage_polish(catalog, receipt, output)
        stage_viewer_assets(output)
        return {**verified, 'landscape': landscape, 'furnishings': furnishings, 'roadWorks': road_works}
    if file_digest(source) != {'sha256': receipt['compressedSha256'], 'bytes': receipt['inputBytes']}:
        raise ValueError('Nairobi source archive checksum mismatch')
    if output.exists():
        raise ValueError('output exists; use --check, never overwrite source builds')
    if catalog.exists():
        if file_digest(catalog) != receipt['validation']['diskCatalog']['catalogFile']:
            raise ValueError('Nairobi disk catalog digest differs from pinned receipt')
    else:
        report = build_catalog(source, catalog, receipt)
        if report['catalogFile'] != receipt['validation']['diskCatalog']['catalogFile']:
            raise ValueError('Nairobi reproduced disk catalog digest differs from pinned receipt')
    manifest, verified = build(catalog, output, receipt, three_dir)
    verify_preview_digests(output, receipt)
    verify_sidecar_reviews(catalog, receipt)
    landscape = stage_features(catalog, receipt, output)
    furnishings = stage_furnishings(catalog, receipt, output)
    road_works = stage_road_works(catalog, receipt, output)
    stage_road_furniture(catalog, receipt, output)
    stage_polish(catalog, receipt, output)
    stage_viewer_assets(output)
    return {
        'buildingModels': manifest['buildingModels'],
        'tiles': len(manifest['tiles']),
        'heightStatuses': manifest['heightStatuses'],
        'roadRendering': manifest['roadRendering'],
        'landscape': landscape,
        'furnishings': furnishings,
        'roadWorks': road_works,
        'verification': verified,
    }


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--input', type=Path, default=ROOT / 'data/raw/nairobi-upload/nairobi.osm.gz')
    p.add_argument('--output', type=Path, default=ROOT / 'data/generated/nairobi_upload_models_v1')
    p.add_argument('--catalog', type=Path, default=ROOT / 'data/generated/nairobi_upload_source.sqlite')
    p.add_argument('--receipt', type=Path, default=ROOT / 'data/sources/nairobi_upload.json')
    p.add_argument('--three-dir', type=Path, default=ROOT / '.cache/natural-view/node_modules/three')
    p.add_argument('--check', action='store_true')
    a = p.parse_args()
    print(json.dumps(run(a.input, a.output, a.catalog, a.receipt, a.three_dir, check=a.check), indent=2))


if __name__ == '__main__':
    main()
