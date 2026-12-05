#!/usr/bin/env python3
"""Ordered source-preserving south / roundabouts / Thika Highway scenery pass."""
import copy
import hashlib
import json
import math
from pathlib import Path
from acquire_nairobi_landmarks import verified
from build_nairobi_approaches import compile_approaches
from build_nairobi_south_study import source_geometry
from import_osm_world import LocalFrame, valid_footprint

ROOT=Path(__file__).resolve().parents[1]
FRAME={'referenceLat':-1.3064,'referenceLon':36.8255,'axes':'metres east/north; renderer x/up/-north'}
PHASES=['southern-pass','roundabout-pass','thika-highway-pass']


def node_cycle(ways):
    """Strict endpoint-node cycle, never a geometric proximity join."""
    if not ways or len(ways)>16:
        raise ValueError('Invalid bounded roundabout cycle')
    pending=list(ways);first=pending.pop(0);nodes=first['nodes'][:];geometry=copy.deepcopy(first['geometry'])
    if nodes[0]==nodes[-1] and pending:
        raise ValueError('Disconnected roundabout cycle')
    while pending:
        candidates=[w for w in pending if nodes[-1] in (w['nodes'][0],w['nodes'][-1])]
        if len(candidates)!=1:
            raise ValueError('Open/branched roundabout source-node cycle')
        w=candidates[0];pending.remove(w)
        reverse=w['nodes'][-1]==nodes[-1]
        refs=w['nodes'][::-1] if reverse else w['nodes']
        g=w['geometry'][::-1] if reverse else w['geometry']
        if geometry[-1]!=g[0]:
            raise ValueError('Shared roundabout node has inconsistent source coordinates')
        nodes.extend(refs[1:]);geometry.extend(copy.deepcopy(g[1:]))
    if nodes[0]!=nodes[-1] or geometry[0]!=geometry[-1] or len(set(nodes[:-1]))!=len(nodes)-1:
        raise ValueError('Invalid closed roundabout cycle')
    return nodes,geometry


def compile_ordered(plan,road_raw,detailed_raw,places_raw,major,*,excluded_roads=()):
    if type(plan.get('schemaVersion')) is not int or plan['schemaVersion']!=1 or [p.get('id')for p in plan.get('phases',[])]!=PHASES:
        raise ValueError('Expected ordered south / roundabouts / highway phases')
    frame=LocalFrame(-1.3064,36.8255);seen=set(excluded_roads);phases=[]
    for i,spec in enumerate(plan['phases']):
        ids=spec['wayIds']
        if any('way/'+str(v)in seen for v in ids):raise ValueError('Duplicate existing road in ordered pass')
        result=compile_approaches(road_raw,{'filename':'roads_major.geojson','sha256':major['files']['roads_major.geojson']['sha256'],'wayIds':ids,'policy':plan['policy'],'missingCoverage':plan['pending']},major,max_features=160,bounds=tuple(spec['bounds']))
        seen.update(r['sourceId']for r in result['approaches'])
        for r in result['approaches']:r['sourceUrl']=result['source']['url']
        phases.append({'id':spec['id'],'name':spec['name'],'roads':result['approaches']})
    detailed=verified(detailed_raw,plan['detailedSource']);roundabouts=[]
    if len(plan['roundabouts'])!=2 or len({r['id']for r in plan['roundabouts']})!=2:raise ValueError('Invalid bounded roundabout selection')
    for spec in plan['roundabouts']:
        ids=spec['wayIds']
        if not ids or len(ids)>16 or any(type(i)is not int or i<=0 for i in ids)or len(set(ids))!=len(ids):raise ValueError('Invalid roundabout allowlist')
        ways=[]
        for ident in ids:
            matches=[e for e in detailed['elements']if e.get('type')=='way'and e.get('id')==ident]
            if len(matches)!=1:raise ValueError('Missing/duplicate roundabout piece')
            e=matches[0];t=e.get('tags',{})
            if t.get('junction')!='roundabout' or t.get('layer','0')!='0' or t.get('bridge','no')!='no' or t.get('tunnel','no')!='no':raise ValueError('Not a ground roundabout source piece')
            source_geometry(e,e['nodes'][0]==e['nodes'][-1]);ways.append(e)
        nodes,g=node_cycle(ways);ring=[list(frame.project(p['lat'],p['lon']))for p in g[:-1]]
        if not valid_footprint(ring):raise ValueError('Invalid roundabout cycle polygon')
        roundabouts.append({'id':spec['id'],'name':spec['name'],'sourceIds':['way/'+str(i)for i in ids],
                            'sourceWays':copy.deepcopy(ways),'nodeCycle':nodes,'sourceCycleGeometry':g,'cycle':ring,
                            'sourceUrl':plan['detailedSource']['url'],'sha256':plan['detailedSource']['sha256'],
                            'snapshotDate':detailed['osm3s']['timestamp_osm_base'],'islandFootprint':None,'legalTurns':None,
                            'status':'Source-node closed road centreline only. Central landscape patch and kerbs are artistic safe inset references, NOT an acquired island boundary or traffic layout.'})
    source_roads=json.loads(road_raw)['features'];reviews=[]
    if len(plan['reviewRoundabouts'])!=4:raise ValueError('Invalid roundabout review cameras')
    for v in plan['reviewRoundabouts']:
        selected=[f for f in source_roads if f.get('properties',{}).get('name')==v['sourceName']and f.get('geometry',{}).get('type')=='LineString']
        if not selected:raise ValueError('Unbound roundabout review')
        coords=[p for f in selected for p in f['geometry']['coordinates']]
        point=list(frame.project(sum(p[1]for p in coords)/len(coords),sum(p[0]for p in coords)/len(coords)))
        reviews.append({**copy.deepcopy(v),'point':point,'sourceIds':[f['properties']['osm_id']for f in selected],'islandFootprint':None,'status':'Retained supplied road pieces only; no source-node closed cycle acquired in this pass. No guessed central island, decoration or turn layout is placed.'})
    if hashlib.sha256(places_raw).hexdigest()!=major['files']['settlements.geojson']['sha256']:raise ValueError('Settlement SHA-256 mismatch')
    places=json.loads(places_raw);views=[]
    if len(plan['places'])!=4 or len({v['id']for v in plan['places']})!=4:raise ValueError('Invalid bounded place cameras')
    for v in plan['places']:
        fs=[f for f in places['features']if f.get('properties',{}).get('osm_id')==v['sourceId']]
        if len(fs)!=1:raise ValueError('Missing/duplicate source place')
        f=fs[0];g=f['geometry'];p=f['properties']
        if g.get('type')!='Point' or p.get('name')!=v['name'] or p.get('place')!='town':raise ValueError('Wrong settlement identity/type')
        lon,lat=g['coordinates']
        if not all(type(x)in (int,float)and math.isfinite(x)for x in (lat,lon))or not 36.65<lon<37.14 or not -1.43<lat<-1.0:raise ValueError('Place outside bounded corridor')
        views.append({**copy.deepcopy(v),'point':list(frame.project(lat,lon)),'sourceGeometry':copy.deepcopy(g),
                      'status':'Published town reference point / approach camera, not town construction, a road join or an entrance.'})
    return {'schemaVersion':1,'frame':FRAME.copy(),'mapPlacement':False,'navigationReady':False,'collision':False,
            'connectionPolicy':'none-no-inferred-joins','policy':plan['policy'],'source':result['source'],'phases':phases,
            'roundabouts':roundabouts,'reviewRoundabouts':reviews,'places':views,'pending':copy.deepcopy(plan['pending'])}


def main():
    plan=json.loads((ROOT/'data/sources/nairobi_ordered_roads.json').read_text());major=json.loads((ROOT/'data/sources/kenya_major_roads_mirror.json').read_text())
    south=json.loads((ROOT/'data/generated/nairobi-south-corridor.json').read_text());cbd=json.loads((ROOT/'data/generated/nairobi-cbd-stages.json').read_text());extra=json.loads((ROOT/'data/generated/nairobi-landscape-expansion.json').read_text())
    old=south['roads']+cbd['roads']+cbd['alignments']+south['bulk']['approaches']+south['airtelRoutes']['approaches']+[r for p in south['neighborhoods']['regions']for r in p['approaches']]+extra['cbdRoads']+extra['airportRoads']
    result=compile_ordered(plan,(ROOT/'data/raw/major_roads/roads_major.geojson').read_bytes(),(ROOT/'data/raw/nairobi-landmarks'/plan['detailedSource']['filename']).read_bytes(),(ROOT/'data/raw/major_roads/settlements.geojson').read_bytes(),major,excluded_roads=[r['sourceId']for r in old])
    output=ROOT/'data/generated/nairobi-ordered-roads.json';tmp=output.with_suffix('.tmp');tmp.write_text(json.dumps(result,indent=2)+'\n');tmp.replace(output)
    print('Ordered construction:',[(p['id'],len(p['roads']))for p in result['phases']],'; two source-node cycles / four review-only roundabouts:',output)


if __name__=='__main__':main()
