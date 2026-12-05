#!/usr/bin/env python3
"""Batch source measurement, never a driving-world/parcel import. All dimensions approximate."""
import argparse
import copy
import json
import math
from pathlib import Path
from acquire_nairobi_landmarks import verified, fetch_sources
from import_osm_world import LocalFrame, valid_footprint

ROOT=Path(__file__).resolve().parents[1]
MANIFEST=ROOT/'data/sources/nairobi_south_construction.json'
RAW=ROOT/'data/raw/nairobi-landmarks'
OUTPUT=ROOT/'data/generated/nairobi-south-construction.json'


def hull(points):
    pts=sorted(set(map(tuple,points)))
    def cross(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    chains=[]
    for seq in (pts,pts[::-1]):
        chain=[]
        for p in seq:
            while len(chain)>1 and cross(chain[-2],chain[-1],p)<=0:chain.pop()
            chain.append(p)
        chains.append(chain[:-1])
    return chains[0]+chains[1]


def measure_ring(points):
    """Minimum-area oriented enclosing rectangle, polygon area/perimeter; metre input."""
    if len(points)<3 or any(len(p)!=2 or not all(math.isfinite(x) for x in p) for p in points):
        raise ValueError('Invalid measurement ring')
    polygon=points[:-1] if points[0]==points[-1] else points
    shell=hull(polygon)
    if len(shell)<3:raise ValueError('Degenerate measurement ring')
    candidates=[]
    for a,b in zip(shell,shell[1:]+shell[:1]):
        angle=math.atan2(b[1]-a[1],b[0]-a[0]);c=math.cos(angle);s=math.sin(angle)
        xs=[p[0]*c+p[1]*s for p in polygon];ys=[-p[0]*s+p[1]*c for p in polygon]
        w=max(xs)-min(xs);d=max(ys)-min(ys);candidates.append((w*d,w,d,angle))
    _,w,d,angle=min(candidates)
    area=abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(polygon,polygon[1:]+polygon[:1])))/2
    edges=[math.dist(a,b) for a,b in zip(polygon,polygon[1:]+polygon[:1])]
    return {'areaM2':round(area,3),'perimeterM':round(sum(edges),3),
            'enclosingLengthM':round(max(w,d),3),'enclosingWidthM':round(min(w,d),3),
            'enclosingAngleDeg':round(math.degrees(angle)+(90 if d>w else 0),3),
            'edgeLengthsM':[round(e,3) for e in edges],
            'status':'approximate-source-projection-not-survey'}


def source_geometry(e,closed=False,*,bounds=(-1.34,-1.25,36.78,36.86)):
    south,north,west,east=bounds
    g=e.get('geometry',[]);refs=e.get('nodes',[])
    if len(g)!=len(refs) or len(g)<(4 if closed else 2):raise ValueError('Incomplete source geometry')
    if len(set(refs[:-1] if closed else refs))!=len(refs)-(1 if closed else 0):raise ValueError('Repeated source nodes')
    if closed and (refs[0]!=refs[-1] or g[0]!=g[-1]):raise ValueError('Unclosed source ring')
    for p in g:
        if not all(isinstance(p.get(k),(int,float)) and math.isfinite(p[k]) for k in ('lat','lon')):raise ValueError('Nonfinite source geometry')
        if not (south<p['lat']<north and west<p['lon']<east):raise ValueError('Source outside approved study area')
    return g


def compile_study(plan,directory=RAW):
    frame=LocalFrame(-1.3064,36.8255)
    result={'schemaVersion':1,'mapPlacement':False,'navigationReady':False,'collision':False,
            'frame':{'referenceLat':-1.3064,'referenceLon':36.8255,'axes':'metres east/north; renderer x/up/-north'},
            'attribution':plan['attribution'],'dataLicense':plan['dataLicense'],'policy':plan['policy'],
            'buildings':[],'contextBuildings':[],'alignments':[],'sources':[]}
    seen=set()
    for spec in plan['files']:
        data=verified((Path(directory)/spec['filename']).read_bytes(),spec)
        ids=spec.get('buildingWayIds',[])+spec.get('contextBuildingWayIds',[])+spec.get('alignmentWayIds',[])
        if len(spec.get('contextBuildingWayIds',[]))>24 or len(ids)>64 or seen.intersection(ids):raise ValueError('Duplicate or excessive study allowlist')
        seen.update(ids)
        ways=[e for e in data['elements'] if e.get('type')=='way' and e['id'] in ids]
        if len(ways)!=len(ids) or len(set(ids))!=len(ids):raise ValueError('Missing/duplicate allowlisted ways')
        result['sources'].append({**copy.deepcopy(spec),'snapshotDate':data['osm3s']['timestamp_osm_base']})
        for ident in ids:
            e=next(w for w in ways if w['id']==ident);context=ident in spec.get('contextBuildingWayIds',[])
            building=context or ident in spec.get('buildingWayIds',[])
            g=source_geometry(e,building);pts=[list(frame.project(p['lat'],p['lon'])) for p in g]
            common={'sourceId':'way/'+str(ident),'nodeIds':e['nodes'][:], 'sourceGeometry':copy.deepcopy(g),
                    'tags':copy.deepcopy(e.get('tags',{})),'sourceUrl':spec['url'],'sha256':spec['sha256'],
                    'snapshotDate':data['osm3s']['timestamp_osm_base']}
            if building:
                ring=pts[:-1]
                if not valid_footprint(ring):raise ValueError('Invalid simple building ring')
                if e.get('tags',{}).get('building','no')=='no' or e['tags'].get('layer','0')!='0':raise ValueError('Not a ground-level source building')
                levels=int(e['tags']['building:levels'])
                if not 1<=levels<=60:raise ValueError('Invalid levels')
                result['contextBuildings' if context else 'buildings'].append({**common,'footprint':ring,'dimensions':measure_ring(ring),
                    'floors':levels,'heightM':round(levels*3.2,6),'heightStatus':'artistic-3.2m-per-source-level-not-measured',
                    'identityStatus':('source-named-not-independently-verified' if e['tags'].get('name') else 'unnamed-source-context') if context else 'hospital-area-candidate-not-confirmed',
                    'name':e['tags'].get('name','Unnamed source building · way/'+str(ident)) if context else 'Gandhi Avenue area tower · identity unresolved'})
            else:
                if e['tags'].get('bridge')!='yes':raise ValueError('Alignment is not source bridge')
                stations=[0.0]
                for a,b in zip(pts,pts[1:]):
                    length=math.dist(a,b)
                    if length<.01 or length>1000:raise ValueError('Invalid alignment segment')
                    stations.append(stations[-1]+length)
                result['alignments'].append({**common,'points':pts,'stationsM':stations,'lengthM':round(stations[-1],3),
                    'verticalProfile':None,'deckWidthM':None,'clearanceM':None,'piers':None,
                    'geometryStatus':'source-horizontal-centreline-only-no-deck-or-ramp-inference'})
    return result


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--fetch',action='store_true');args=ap.parse_args()
    if args.fetch:fetch_sources(MANIFEST,RAW)
    data=compile_study(json.loads(MANIFEST.read_text()))
    OUTPUT.parent.mkdir(parents=True,exist_ok=True);tmp=OUTPUT.with_suffix('.tmp');tmp.write_text(json.dumps(data,indent=2)+'\n');tmp.replace(OUTPUT)
    print('Isolated source construction study:',OUTPUT)
    for b in data['buildings']+data['contextBuildings']:print(b['sourceId'],json.dumps(b['dimensions']))
    for a in data['alignments']:print(a['sourceId'],'horizontal length',a['lengthM'],'m; deck/clearance unknown')


if __name__=='__main__':main()
