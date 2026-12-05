#!/usr/bin/env python3
"""Source-preserving visual corridor. Display assumptions never become driving topology."""
import copy
import json
import math
from pathlib import Path
from acquire_nairobi_landmarks import verified
from build_nairobi_south_study import source_geometry, measure_ring
from build_nairobi_approaches import compile_approaches
from import_osm_world import LocalFrame, valid_footprint
from build_corridor_district import compile_district
from build_airtel_routes import compile_airtel_routes
from build_mombasa_bulk import compile_bulk
from build_nairobi_neighborhoods import compile_neighborhoods

ROOT=Path(__file__).resolve().parents[1]
PLAN=ROOT/'data/sources/nairobi_south_corridor.json'
OUTPUT=ROOT/'data/generated/nairobi-south-corridor.json'


def compile_corridor(plan,building_raw,road_raw,road_source):
    assumptions=plan['displayAssumptions']
    for key,lo,hi in [('groundCarriagewayWidthM',3,16),('expresswayCarriagewayWidthM',3,16),('expresswayDeckTopM',4,20),('supportPitchM',20,100),('buildingStoreyM',3.2,3.2)]:
        v=assumptions[key]
        if type(v) not in (int,float) or not math.isfinite(v) or not lo<=v<=hi:raise ValueError('Invalid display assumption: '+key)
    spec=plan['buildingSource'];raw=verified(building_raw,spec)
    ids=plan['buildingWayIds'];stadium_id=plan['stadiumWayId'];all_ids=ids+[stadium_id]
    if not ids or len(ids)>128 or len(set(all_ids))!=len(all_ids) or any(type(i) is not int or i<=0 for i in all_ids):
        raise ValueError('Invalid bounded corridor building allowlist')
    frame=LocalFrame(-1.3064,36.8255);records=[];stadium=None
    for ident in all_ids:
        ways=[e for e in raw['elements'] if e.get('type')=='way' and e.get('id')==ident]
        if len(ways)!=1:raise ValueError('Missing or duplicate source way')
        e=ways[0];g=source_geometry(e,True,bounds=(-1.35,-1.28,36.80,36.88));tags=e.get('tags',{})
        points=[list(frame.project(p['lat'],p['lon'])) for p in g[:-1]]
        if not valid_footprint(points):raise ValueError('Invalid source polygon')
        common={'sourceId':'way/'+str(ident),'sourceGeometry':copy.deepcopy(g),'nodeIds':e['nodes'][:],
                'tags':copy.deepcopy(tags),'footprint':points,'dimensions':measure_ring(points),
                'sourceUrl':spec['url'],'sha256':spec['sha256'],'snapshotDate':raw['osm3s']['timestamp_osm_base']}
        if ident==stadium_id:
            if tags.get('leisure')!='stadium' or tags.get('name')!='Nyayo National Stadium':raise ValueError('Wrong stadium identity')
            stadium={**common,'name':tags['name'],'geometryStatus':'Exact retained historical outer stadium outline; all interior geometry and heights artistic'}
        else:
            if tags.get('building','no')=='no' or tags.get('layer','0')!='0':raise ValueError('Not ground-level building')
            levels=int(tags.get('building:levels',0))
            if not 1<=levels<=60:raise ValueError('Invalid source building levels')
            records.append({**common,'name':tags.get('name','Unnamed source building · way/'+str(ident)),
                            'floors':levels,'heightM':levels*3.2,'heightStatus':'Artistic 3.2 m per source-tagged level',
                            'identityStatus':'source-tag-only-not-independently-confirmed'})
    road_plan={'filename':'roads_major.geojson','sha256':road_source['files']['roads_major.geojson']['sha256'],
               'wayIds':plan['roadWayIds'],'policy':plan['purpose'],
               'missingCoverage':['Local streets and actual junction layouts','Road widths, profiles and bridge supports','Landmark building footprints outside retained source']}
    roads=compile_approaches(road_raw,road_plan,road_source,max_features=80,bounds=(36.80,36.88,-1.35,-1.28))
    anchors=copy.deepcopy(plan['anchors'])
    if len(anchors)!=3 or {a['id'] for a in anchors}!={'airtel','sameer','gm'}:raise ValueError('Expected three distinct researched anchors')
    for a in anchors:
        if not (all(type(a[k]) in (float,int) and math.isfinite(a[k]) for k in ['lat','lon']) and -1.35<a['lat']<-1.30 and 36.84<a['lon']<36.88):raise ValueError('Invalid anchor')
        a['point']=list(frame.project(a['lat'],a['lon']));a['footprint']=None;a['heightM']=None
    return {'schemaVersion':1,'mapPlacement':False,'navigationReady':False,'collision':False,
            'frame':roads['frame'],'attribution':'© OpenStreetMap contributors · ODbL 1.0',
            'policy':plan['purpose'],'displayAssumptions':copy.deepcopy(plan['displayAssumptions']),
            'stadium':stadium,'buildings':records,'roads':roads['approaches'],'roadSource':roads['source'],'anchors':anchors}


def main():
    plan=json.loads(PLAN.read_text());source=json.loads((PLAN.parent/plan['roadSourceManifest']).read_text())
    result=compile_corridor(plan,(ROOT/'data/raw/nairobi-landmarks'/plan['buildingSource']['filename']).read_bytes(),
                            (ROOT/'data/raw/major_roads/roads_major.geojson').read_bytes(),source)
    result['airtelRoutes']=compile_airtel_routes(json.loads((ROOT/'data/sources/nairobi_airtel_routes.json').read_text()),(ROOT/'data/raw/major_roads/roads_major.geojson').read_bytes(),source)
    bulk_plan=json.loads((ROOT/'data/sources/nairobi_mombasa_bulk.json').read_text())
    airtel_plan=json.loads((ROOT/'data/sources/nairobi_airtel_routes.json').read_text())
    result['bulk']=compile_bulk(bulk_plan,(ROOT/'data/raw/nairobi-landmarks'/bulk_plan['buildingSource']['filename']).read_bytes(),
                                (ROOT/'data/raw/major_roads/roads_major.geojson').read_bytes(),source,
                                excluded_buildings=plan['buildingWayIds'],excluded_roads=plan['roadWayIds']+airtel_plan['wayIds'])
    neighborhood_plan=json.loads((ROOT/'data/sources/nairobi_neighborhoods.json').read_text())
    cbd_plan=json.loads((ROOT/'data/sources/nairobi_cbd_stages.json').read_text())
    existing_buildings=plan['buildingWayIds']+bulk_plan['buildingWayIds']+cbd_plan['cbdBuildingWayIds']+[i for spec in cbd_plan['extraBuildingSources'] for i in spec['wayIds']]
    existing_roads=plan['roadWayIds']+airtel_plan['wayIds']+bulk_plan['wayIds']+cbd_plan['roadWayIds']+cbd_plan['roadSource']['alignmentWayIds']
    result['neighborhoods']=compile_neighborhoods(neighborhood_plan,(ROOT/'data/raw/nairobi-landmarks'/neighborhood_plan['buildingSource']['filename']).read_bytes(),
                                                (ROOT/'data/raw/major_roads/roads_major.geojson').read_bytes(),source,
                                                excluded_buildings=existing_buildings,excluded_roads=existing_roads)
    result['district']=compile_district(json.loads((ROOT/'data/sources/nairobi_corridor_district.json').read_text()))
    OUTPUT.parent.mkdir(parents=True,exist_ok=True);tmp=OUTPUT.with_suffix('.tmp');tmp.write_text(json.dumps(result,indent=2)+'\n');tmp.replace(OUTPUT)
    print('Visual corridor:',len(result['roads']),'separate source roads,',len(result['buildings']),'source buildings, Nyayo outline and 3 approximate reference anchors;',OUTPUT)
    print('Neighborhood expansion:',[(r['id'],len(r['buildings']),len(r['approaches'])) for r in result['neighborhoods']['regions']])
    print('Bulk extension:',len(result['bulk']['approaches']),'independent source traces,',len(result['bulk']['buildings']),'source plans and',len(result['bulk']['references']),'artistic landmark references')


if __name__=='__main__':main()
