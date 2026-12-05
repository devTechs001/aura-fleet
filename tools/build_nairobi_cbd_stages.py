#!/usr/bin/env python3
"""Pinned source streets/buildings for all three CBD approach junctions and BS/Commercial/Odeon."""
import copy
import hashlib
import json
import math
from collections import Counter
from pathlib import Path
from acquire_nairobi_landmarks import verified
from build_nairobi_south_study import source_geometry,measure_ring
from build_nairobi_approaches import compile_approaches
from import_osm_world import LocalFrame,valid_footprint

ROOT=Path(__file__).resolve().parents[1]
PLAN=ROOT/'data/sources/nairobi_cbd_stages.json'
OUTPUT=ROOT/'data/generated/nairobi-cbd-stages.json'
FRAME={'referenceLat':-1.3064,'referenceLon':36.8255,'axes':'metres east/north; renderer x/up/-north'}


def unique_ids(ids,limit):
    if not ids or len(ids)>limit or any(type(i) is not int or i<=0 for i in ids) or len(set(ids))!=len(ids):raise ValueError('Invalid bounded unique allowlist')


def closed_source_cycle(roads):
    """Audit only: shared original endpoint node IDs, never proximity or invented edges."""
    if len(roads)<3:return False
    degree=Counter();edges={}
    for r in roads:
        a,b=r['nodeIds'][0],r['nodeIds'][-1];degree.update([a,b]);edges.setdefault(a,set()).add(b);edges.setdefault(b,set()).add(a)
    visited=set();pending=[next(iter(degree))]
    while pending:
        a=pending.pop()
        if a in visited:continue
        visited.add(a);pending.extend(edges[a]-visited)
    return len(visited)==len(degree) and all(n==2 for n in degree.values())


def compile_stages(plan,road_raw,cbd_raw,cbd_source,extras,simplified_raw,simplified_source):
    assumptions=plan['displayAssumptions']
    for key,expected in [('roadWidthM',9),('untaggedBuildingHeightM',12),('storeyM',3.2)]:
        if type(assumptions.get(key)) not in (float,int) or assumptions[key]!=expected:raise ValueError('Unsupported display assumption')
    source=verified(road_raw,plan['roadSource']);frame=LocalFrame(FRAME['referenceLat'],FRAME['referenceLon'])
    if hashlib.sha256(cbd_raw).hexdigest()!=cbd_source['sha256']:raise ValueError('CBD source SHA-256 mismatch')
    cbd=json.loads(cbd_raw);roads=[];buildings=[];seen_buildings=set()
    bridge_ids=plan.get('detailedBridgeWayIds',[])
    ids=plan['roadWayIds']+bridge_ids;unique_ids(ids,202)
    for ident in ids:
        ways=[w for w in source['elements'] if w.get('type')=='way' and w.get('id')==ident]
        if len(ways)!=1:raise ValueError('Missing/duplicate detailed source road')
        e=ways[0];tags=e.get('tags',{})
        if ident in bridge_ids:
            if tags.get('name')!='Nairobi Expressway' or tags.get('bridge')!='yes' or tags.get('layer')!='1':raise ValueError('Not retained Expressway bridge alignment')
        elif tags.get('highway') not in ['trunk','primary','secondary','tertiary','unclassified','residential','living_street'] or tags.get('bridge','no')!='no' or tags.get('layer','0')!='0' or tags.get('tunnel','no')!='no':raise ValueError('Not approved ground street')
        g=source_geometry(e);points=[list(frame.project(p['lat'],p['lon'])) for p in g];stations=[0.0]
        for a,b in zip(points,points[1:]):
            d=math.dist(a,b)
            if not .01<d<2000:raise ValueError('Invalid detailed road segment')
            stations.append(stations[-1]+d)
        roads.append({'sourceId':'way/'+str(ident),'name':tags.get('name','Unnamed source street'),'points':points,'stationsM':stations,'lengthM':stations[-1],
                      'nodeIds':e['nodes'][:],'sourceGeometry':copy.deepcopy(g),'tags':copy.deepcopy(tags),
                      'sourceUrl':plan['roadSource']['url'],'sha256':plan['roadSource']['sha256'],'snapshotDate':source['osm3s']['timestamp_osm_base'],
                      'geometryStatus':'Complete retained horizontal street geometry; road width is artistic'})
    def building(e,spec,timestamp):
        if e['id'] in seen_buildings:raise ValueError('Repeated source building')
        seen_buildings.add(e['id']);g=source_geometry(e,True);tags=e.get('tags',{})
        if tags.get('building','no')=='no' or tags.get('layer','0')!='0':raise ValueError('Not source ground building')
        ring=[list(frame.project(p['lat'],p['lon'])) for p in g[:-1]]
        if not valid_footprint(ring):raise ValueError('Invalid source building polygon '+str(e['id']))
        floors=int(tags['building:levels']) if 'building:levels' in tags else None
        if floors is not None and not 1<=floors<=60:raise ValueError('Invalid floor tag')
        height=float(tags['height']) if 'height' in tags else floors*3.2 if floors else 12
        if not math.isfinite(height) or not .5<=height<=250:raise ValueError('Invalid height tag')
        return {'sourceId':'way/'+str(e['id']),'name':tags.get('name','Unnamed source building · way/'+str(e['id'])),
                'footprint':ring,'sourceGeometry':copy.deepcopy(g),'nodeIds':e['nodes'][:],'tags':copy.deepcopy(tags),
                'dimensions':measure_ring(ring),'heightM':height,'floors':floors,
                'heightStatus':'Source-tagged height, not independently surveyed' if 'height' in tags else 'Artistic 3.2 m per source level' if floors else 'ARTISTIC 12 m display default; no source height or floor count',
                'sourceUrl':spec['url'],'sha256':spec['sha256'],'snapshotDate':timestamp}
    unique_ids(plan['cbdBuildingWayIds'],160)
    for ident in plan['cbdBuildingWayIds']:
        ways=[e for e in cbd['ways'] if str(e['id'])==str(ident)]
        if len(ways)!=1:raise ValueError('Missing/duplicate CBD building')
        e=copy.deepcopy(ways[0]);e['id']=ident
        try:e['geometry']=[copy.deepcopy(cbd['nodes'][str(i)]) for i in e['nodes']]
        except KeyError as exc:raise ValueError('Missing building node') from exc
        buildings.append(building(e,cbd_source,cbd_source['originalOsmSnapshotDate']))
    if len(extras)!=len(plan['extraBuildingSources']):raise ValueError('Missing extra sources')
    for spec,raw in zip(plan['extraBuildingSources'],extras):
        d=verified(raw,spec['source']);unique_ids(spec['wayIds'],32)
        for ident in spec['wayIds']:
            ways=[e for e in d['elements'] if e.get('type')=='way' and e.get('id')==ident]
            if len(ways)!=1:raise ValueError('Missing/duplicate extra building')
            buildings.append(building(ways[0],spec['source'],d['osm3s']['timestamp_osm_base']))
    if len(plan['stages'])!=3 or {s['id'] for s in plan['stages']}!={'bs','commercial','odeon'}:raise ValueError('Expected three distinct stages')
    stages=[]
    for s in plan['stages']:
        matches=[(e,i) for e in source['elements'] if e.get('type')=='way' for i,n in enumerate(e.get('nodes',[])) if n==s['referenceNodeId']]
        street_names={e.get('tags',{}).get('name') for e,i in matches}
        if not matches or not set(s['referenceStreets']).issubset(street_names):raise ValueError('Stage reference not on stated source streets')
        coords=[e['geometry'][i] for e,i in matches]
        if any(p!=coords[0] for p in coords):raise ValueError('Conflicting source node coordinates')
        p=coords[0];stages.append({**copy.deepcopy(s),'point':list(frame.project(p['lat'],p['lon'])),'sourceCoordinate':copy.deepcopy(p),'sourceUrl':plan['roadSource']['url'],'terminalFootprint':None,'boardingBays':None})
    simple=json.loads(simplified_raw);names=[j['sourceName'] for j in plan['junctions'] if j['id']!='haile']
    ids=[int(f['properties']['osm_id'].split('/')[1]) for f in simple['features'] if f.get('properties',{}).get('name') in names]
    simple_plan={'filename':'roads_major.geojson','sha256':simplified_source['files']['roads_major.geojson']['sha256'],'wayIds':ids,'policy':plan['purpose'],'missingCoverage':['Exact Bunyala and Nyayo junction geometry']}
    pieces=compile_approaches(simplified_raw,simple_plan,simplified_source)['approaches'];junctions=[]
    if len(plan['junctions'])!=3 or {j['id'] for j in plan['junctions']}!={'haile','bunyala','nyayo-junction'}:raise ValueError('Expected three junctions')
    for j in plan['junctions']:
        features=[r for r in (roads if j['id']=='haile' else pieces) if r['name']==j['sourceName']]
        if not features:raise ValueError('Missing junction evidence')
        pts=[p for r in features for p in r['points']];center=[sum(p[i] for p in pts)/len(pts) for i in range(2)]
        junctions.append({**copy.deepcopy(j),'point':center,'sourceIds':[r['sourceId'] for r in features],
                          'sourceNodeCycleClosed':closed_source_cycle(features) if j['id']=='haile' else None,'islandFootprint':None,'legalTurns':None})
    return {'schemaVersion':1,'sources':{'roads':copy.deepcopy(plan['roadSource']),'cbd':copy.deepcopy(cbd_source),'extra':[copy.deepcopy(s['source']) for s in plan['extraBuildingSources']]},'frame':copy.deepcopy(FRAME),'mapPlacement':False,'navigationReady':False,'collision':False,'roads':[r for r in roads if r['tags'].get('bridge')!='yes'],'alignments':[r for r in roads if r['tags'].get('bridge')=='yes'],'buildings':buildings,'stages':stages,'junctions':junctions,
            'displayAssumptions':copy.deepcopy(plan['displayAssumptions']),'policy':plan['purpose'],'attribution':'© OpenStreetMap contributors · ODbL 1.0'}


def main():
    plan=json.loads(PLAN.read_text());cbd_source=json.loads((PLAN.parent/plan['cbdSourceManifest']).read_text());simple_source=json.loads((PLAN.parent/'kenya_major_roads_mirror.json').read_text());land=ROOT/'data/raw/nairobi-landmarks'
    result=compile_stages(plan,(land/plan['roadSource']['filename']).read_bytes(),(ROOT/'data/raw/nairobi-cbd-mirror.json').read_bytes(),cbd_source,
                          [(land/s['source']['filename']).read_bytes() for s in plan['extraBuildingSources']],(ROOT/'data/raw/major_roads/roads_major.geojson').read_bytes(),simple_source)
    OUTPUT.parent.mkdir(parents=True,exist_ok=True);tmp=OUTPUT.with_suffix('.tmp');tmp.write_text(json.dumps(result,indent=2)+'\n');tmp.replace(OUTPUT)
    print('CBD visual extension:',len(result['roads']),'detailed street pieces,',len(result['buildings']),'source buildings, 3 stages and 3 junction cameras;',OUTPUT)
    print('Haile source endpoint cycle closed:',result['junctions'][0]['sourceNodeCycleClosed'])


if __name__=='__main__':main()
