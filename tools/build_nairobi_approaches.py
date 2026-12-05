#!/usr/bin/env python3
"""Measured, simplified approach context. No inferred topology, drivable lanes or vertical geometry."""
import argparse
import copy
import hashlib
import json
import math
from pathlib import Path
from import_osm_world import LocalFrame
from acquire_major_roads import build as fetch_bundle

ROOT=Path(__file__).resolve().parents[1]
PLAN=ROOT/'data/sources/nairobi_south_approaches.json'
RAW=ROOT/'data/raw/major_roads'
OUTPUT=ROOT/'data/generated/nairobi-south-approaches.json'


def compile_approaches(raw,plan,source,*,max_features=48,bounds=(36.80,36.85,-1.33,-1.28)):
    if hashlib.sha256(raw).hexdigest()!=plan['sha256'] or source['files'][plan['filename']]['sha256']!=plan['sha256']:
        raise ValueError('Approach source SHA-256 mismatch')
    ids=['way/'+str(i) for i in plan['wayIds']]
    if not ids or len(ids)>max_features or len(set(ids))!=len(ids) or any(type(i) is not int or i<=0 for i in plan['wayIds']):raise ValueError('Invalid approach allowlist')
    data=json.loads(raw)
    if not isinstance(data,dict) or data.get('type')!='FeatureCollection' or not isinstance(data.get('features'),list):raise ValueError('Expected feature collection')
    selected=[f for f in data['features'] if isinstance(f,dict) and isinstance(f.get('properties'),dict) and f['properties'].get('osm_id') in ids]
    if len(selected)!=len(ids):raise ValueError('Missing or repeated approach features')
    west,east,south,north=bounds
    frame=LocalFrame(-1.3064,36.8255);records=[]
    for ident in ids:
        features=[f for f in selected if f['properties']['osm_id']==ident]
        if len(features)!=1:raise ValueError('Repeated approach feature')
        f=features[0];g=f.get('geometry');tags=f['properties']
        if f.get('type')!='Feature' or not isinstance(g,dict):raise ValueError('Malformed approach feature')
        coords=g.get('coordinates',[])
        if g.get('type')!='LineString' or not isinstance(coords,list) or not 2<=len(coords)<=512:raise ValueError('Incomplete approach LineString')
        if tags.get('highway') not in ('trunk','primary','motorway'):raise ValueError('Unexpected corridor class')
        for p in coords:
            if (not isinstance(p,list) or len(p)!=2 or not all(type(v) in (float,int) and math.isfinite(v) for v in p)
                    or not west<p[0]<east or not south<p[1]<north):raise ValueError('Invalid approach coordinate')
        points=[list(frame.project(lat,lon)) for lon,lat in coords];stations=[0.0]
        for a,b in zip(points,points[1:]):
            length=math.dist(a,b)
            if length<.01 or length>5000:raise ValueError('Invalid approach segment')
            stations.append(stations[-1]+length)
        records.append({'sourceId':ident,'name':tags.get('name','Unnamed source corridor'),
                        'properties':copy.deepcopy(tags),'sourceGeometry':copy.deepcopy(coords),
                        'points':points,'stationsM':stations,'lengthM':round(stations[-1],3),
                        'sourceNodeIds':None,'widthM':None,'elevationM':None,'layer':None,'access':None,
                        'geometryStatus':'lossy-simplified-horizontal-corridor-not-lane-accurate'})
    return {'schemaVersion':1,'mapPlacement':False,'navigationReady':False,'collision':False,
            'frame':{'referenceLat':-1.3064,'referenceLon':36.8255,'axes':'metres east/north; renderer x/up/-north'},
            'policy':plan['policy'],'missingCoverage':plan['missingCoverage'],
            'source':{'repository':source['repository'],'commit':source['commit'],
                      'url':'https://github.com/'+source['repository']+'/blob/'+source['commit']+'/'+plan['filename'],
                      'sha256':plan['sha256'],'snapshotDate':source['originalOsmSnapshotDate'],
                      'attribution':source['attribution'],'dataLicense':source['dataLicense'],
                      'generationNote':source['generationNote'],'limitations':source['limitations']},
            'approaches':records}


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--fetch',action='store_true');args=ap.parse_args()
    plan=json.loads(PLAN.read_text());manifest=PLAN.parent/plan['sourceManifest'];source=json.loads(manifest.read_text())
    if args.fetch:fetch_bundle(RAW,manifest)
    result=compile_approaches((RAW/plan['filename']).read_bytes(),plan,source)
    OUTPUT.parent.mkdir(parents=True,exist_ok=True);tmp=OUTPUT.with_suffix('.tmp');tmp.write_text(json.dumps(result,indent=2)+'\n');tmp.replace(OUTPUT)
    print('Isolated simplified approach context:',len(result['approaches']),'separate source features; no graph joins:',OUTPUT)


if __name__=='__main__':main()
