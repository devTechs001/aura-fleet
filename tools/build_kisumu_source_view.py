#!/usr/bin/env python3
"""Restore the whole pinned Kisumu source extract; no guessed city or shoreline fallback."""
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

ROOT=Path(__file__).resolve().parents[1]
COVERAGE='Whole supplied Kisumu city-area extract, not all Kisumu County. Outlying source references retained; no Winam Gulf / Lake Victoria shoreline inferred; source snapshot date unknown.'


def view_receipt(upstream):
    if upstream.get('id')!='kisumu-bbbike-xml':raise ValueError('Kisumu source identity required')
    keys=('schemaVersion','id','format','repository','commit','path','url','gitBlobSha1','compressedSha256','xmlSha256','inputBytes','uncompressedBytes','expectedCounts','originLatLon','requestedBboxWsen','observedNodeBboxWsen','snapshotDate','snapshotDateStatus','dataLicense','attribution','licenseUrl','mirrorLicenseNote')
    receipt={k:deepcopy(upstream[k]) for k in keys if k in upstream}
    receipt.update(coverageSummary=COVERAGE,navigationReady=False,constructionReady=False,status='pinned-source-extract-3d-study-not-routing',
                   sourceDerivation={'upstreamReceipt':'data/sources/kisumu_bbbike.json','method':'Whole original pinned gzip/XML into verified disk catalog and tiled source models. No clipping, shoreline invention or guessed geography.'},
                   limitations=[COVERAGE,'Source bounds are not an administrative boundary or completeness guarantee.',
                                'Unresolved relation polygons (including incomplete multipolygons) and road grades remain deferred. No inferred shoreline, bridges or network connections.',
                                'Flat ground is not a dry-land mask or lakebed; untagged dimensions and architectural/furnishing forms are labelled visual estimates. No terrain, collision, turn validation or routing readiness.'])
    return receipt


def verify_road_review(catalog, receipt):
    from build_nakuru_road_review import build_review
    from build_source_road_construction import build_index
    path=ROOT/'data/sources/kisumu_road_review.json'
    if not path.is_file() or json.loads(path.read_text())!=build_review(catalog,receipt,city='kisumu'):
        raise ValueError('Kisumu road review missing or differs from pinned source catalog')
    construction_path=ROOT/'data/sources/kisumu_road_construction_index.json'
    if not construction_path.is_file() or json.loads(construction_path.read_text())!=build_index(catalog,receipt,city='kisumu'):
        raise ValueError('Kisumu road construction review missing or differs from pinned source catalog')


def run(source,output,catalog,receipt_path,three_dir,*,check=False):
    source,output,catalog,receipt_path=map(Path,(source,output,catalog,receipt_path))
    expected=view_receipt(json.loads((ROOT/'data/sources/kisumu_bbbike.json').read_text()))
    if file_digest(source)!={'sha256':expected['compressedSha256'],'bytes':expected['inputBytes']}:raise ValueError('Kisumu source archive checksum mismatch')
    stored=json.loads(receipt_path.read_text()) if receipt_path.exists() else None
    if stored is not None:
        for k,v in expected.items():
            if stored.get(k)!=v:raise ValueError('Kisumu source-view receipt mismatch: '+k)
    if check:
        if stored is None:raise ValueError('Kisumu source-view receipt missing')
        verified=verify_models(output,catalog,stored)
        for name,digest in stored['sourcePreview'].items():
            if file_digest(output/name)!=digest:raise ValueError('Kisumu preview receipt mismatch: '+name)
        verify_road_review(catalog,stored)
        stage_features(catalog,stored,output)
        stage_furnishings(catalog,stored,output)
        stage_road_works(catalog,stored,output)
        stage_road_furniture(catalog,stored,output)
        stage_viewer_assets(output)
        return verified
    if output.exists() or catalog.exists():raise ValueError('output/catalog exists; use --check, never overwrite source builds')
    report=build_catalog(source,catalog,expected)
    expected['validation']={'diskCatalog':{'catalogFile':report['catalogFile']}}
    manifest,verified=build(catalog,output,expected,three_dir)
    expected['sourcePreview']={name:file_digest(output/name) for name in ('index.json','verification.json')}
    if stored is not None:
        if stored!=expected:raise ValueError('Kisumu reproduced source view differs; pinned receipt not overwritten')
    else:receipt_path.parent.mkdir(parents=True,exist_ok=True);receipt_path.write_text(json.dumps(expected,ensure_ascii=False,indent=2)+'\n')
    verify_road_review(catalog,expected)
    stage_features(catalog,expected,output)
    stage_furnishings(catalog,expected,output)
    stage_road_works(catalog,expected,output)
    stage_road_furniture(catalog,expected,output)
    stage_viewer_assets(output)
    return {'buildingModels':manifest['buildingModels'],'tiles':len(manifest['tiles']),'heightStatuses':manifest['heightStatuses'],'roadRendering':manifest['roadRendering'],'verification':verified}


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--input',type=Path,default=ROOT/'data/raw/kisumu/kisumu.osm.gz')
    p.add_argument('--output',type=Path,default=ROOT/'data/generated/kisumu_source_models_v1')
    p.add_argument('--catalog',type=Path,default=ROOT/'data/generated/kisumu_source.sqlite')
    p.add_argument('--receipt',type=Path,default=ROOT/'data/sources/kisumu_source_view.json')
    p.add_argument('--three-dir',type=Path,default=ROOT/'.cache/natural-view/node_modules/three')
    p.add_argument('--check',action='store_true');a=p.parse_args()
    print(json.dumps(run(a.input,a.output,a.catalog,a.receipt,a.three_dir,check=a.check),indent=2))


if __name__=='__main__':main()
