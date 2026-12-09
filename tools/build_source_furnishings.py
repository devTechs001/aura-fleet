#!/usr/bin/env python3
"""Derive mapped furniture locations without editing pinned source model packs."""
from collections import Counter
import argparse
import hashlib
import json
from pathlib import Path

from build_county_models import source_check
from osm_disk_catalog import connect_readonly

KINDS={'bench','waste_basket','drinking_water'}
ROOT=Path(__file__).resolve().parents[1]


def build_index(catalog,receipt,directory):
    source_check(catalog,receipt)
    directory=Path(directory);raw=(directory/'index.json').read_bytes();manifest=json.loads(raw)
    digest={'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw)}
    preview=receipt.get('sourcePreview',{})
    pinned=preview.get('index.json') or preview.get('manifestFile')
    if pinned is not None and digest!=pinned:raise ValueError('furnishings pinned manifest mismatch')
    for k in ('id','commit','compressedSha256','xmlSha256'):
        if receipt.get(k)!=manifest['sourceReceipt'].get(k):raise ValueError('furnishings source identity mismatch')
    tiles={t['id'] for t in manifest['tiles']};records=[];conn=connect_readonly(catalog)
    try:
        for ident,lat,lon,raw_tags,cx,cy in conn.execute("SELECT id,lat,lon,tags,cx,cy FROM nodes WHERE json_extract(tags,'$.amenity') IN ('bench','waste_basket','drinking_water') OR json_extract(tags,'$.highway') IN ('bus_stop','crossing') ORDER BY id"):
            tags=json.loads(raw_tags);kind=tags.get('amenity') if tags.get('amenity') in KINDS else tags['highway']
            graded=tags.get('bridge','no')!='no' or tags.get('tunnel','no')!='no' or tags.get('layer','0') not in {'0',''}
            tile=f'x{cx}_y{cy}'
            records.append({'sourceId':f'node/{ident}','anchorNodeId':ident,'latLon':[lat,lon],'tileId':tile if tile in tiles else None,
                            'kind':kind,'name':tags.get('name',''),'tags':tags,
                            'renderStatus':'illustrative-form' if kind in {'bench','waste_basket'} and not graded else 'reference-symbol',
                            'dimensionsStatus':'illustrative-not-surveyed','orientationStatus':'illustrative-not-source-bearing','collision':False})
    finally:conn.close()
    return {'schemaVersion':1,'kind':'source-city-furnishings','manifestSha256':digest['sha256'],
            'sourceReceipt':{k:receipt[k] for k in ('id','commit','compressedSha256','xmlSha256')},
            'navigationReady':False,'constructionReady':False,'counts':dict(Counter(r['kind'] for r in records)),
            'records':records,'limitations':['Source locations only; absence is not evidence of no furniture.',
                'Forms, dimensions and orientation are illustrative. Reference symbols are not physical signs, road paint, equipment or operational-status claims.',
                'Flat visualization only; no terrain, pedestrian routing, collision or traffic-control semantics.']}


def stage_furnishings(catalog,receipt,directory):
    data=build_index(catalog,receipt,directory)
    path=Path(directory)/'source_furnishings.json';path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    return data['counts']


def main():
    parser=argparse.ArgumentParser(description='Build source-bound street furnishings and crossing/bus-stop reference index.')
    parser.add_argument('--catalog',type=Path,default=ROOT/'data/generated/nakuru_source.sqlite')
    parser.add_argument('--receipt',type=Path,default=ROOT/'data/sources/nakuru_source_view.json')
    parser.add_argument('--directory',type=Path,default=ROOT/'data/generated/nakuru_source_models_v1')
    args=parser.parse_args();print(json.dumps(stage_furnishings(args.catalog,json.loads(args.receipt.read_text()),args.directory)))


if __name__=='__main__':main()

