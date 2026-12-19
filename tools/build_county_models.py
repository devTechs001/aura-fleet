#!/usr/bin/env python3
"""Whole-county source massing from a pinned SQLite catalog; no runtime routing."""
import argparse
from collections import Counter
from copy import deepcopy
import json
import math
import os
from pathlib import Path
import re
import shutil
import sqlite3
import tempfile

from import_osm_world import LocalFrame, building_from_feature
from osm_disk_catalog import check_pin, compact, connect_readonly
from partition_osm_cells import _array, file_digest
from build_nakuru_models import road_style, stage_viewer_assets, ROOT
from source_map_details import records as detail_records

PROFILE = {'id':'kakamega','name':'Kakamega County',
           'views':[{'label':'Town view','latLon':[.2827,34.7519]},
                    {'label':'South view','latLon':[.2627,34.7519]}]}


DETAIL_RECEIPTS = {'nairobi-upload-xml', 'nakuru-bbbike-xml', 'eldoret-bbbike-xml', 'kisumu-bbbike-xml', 'kakamega-bbbike-xml', 'mombasa-mirror-xml'}

PROFILES = {
    'mombasa-mirror-xml': {'id':'mombasa','name':'Mombasa · source extract',
        'views':[{'label':'Mombasa Island','latLon':[-4.0608,39.6682]},
                 {'label':'Makupa · frame origin','latLon':[-4.055,39.668]}]},
    'kisumu-bbbike-xml': {'id':'kisumu','name':'Kisumu · source extract',
        'views':[{'label':'Kisumu centre','latLon':[-.1022,34.7617]},
                 {'label':'Frame origin · camera view','latLon':[-.0917,34.768]}]},
    'eldoret-bbbike-xml': {'id':'eldoret','name':'Eldoret · source extract',
        'views':[{'label':'Eldoret centre','latLon':[.5143,35.2698]},
                 {'label':'South Eldoret · camera view','latLon':[.4943,35.2698]}]},
    'nakuru-bbbike-xml': {'id':'nakuru','name':'Nakuru · source extract',
        'views':[{'label':'Nakuru CBD','latLon':[-.2831,36.0699]},
                 {'label':'South Nakuru · camera view','latLon':[-.3031,36.08]}]},
    'kakamega-bbbike-xml': PROFILE,
    'nairobi-upload-xml': {'id':'nairobi','name':'Nairobi · full uploaded extract',
                         'views':[{'label':'Nairobi CBD','latLon':[-1.286389,36.817223]},
                                  {'label':'South Nairobi · camera view','latLon':[-1.326,36.866]}]},
}


def source_profile(receipt):
    profile = PROFILES.get(receipt.get('id'))
    if profile is None:
        raise ValueError('unsupported source receipt identity; no relabeling')
    return deepcopy(profile)


def building_focus_record(building, tile):
    """Navigation within this source view only; no named-landmark substitution."""
    if not building.get('name') and building['heightStatus']!='source-height-tag-unverified':
        return None
    points=building['footprint'];x=sum(p[0] for p in points)/len(points);y=sum(p[1] for p in points)/len(points)
    lat,lon=LocalFrame(*tile['originLatLon']).inverse(x,y)
    return {'sourceId':building['sourceId'],'name':building.get('name',''),
            'tileId':tile['id'],'latLon':[lat,lon],
            'heightM':building['heightM'],'heightStatus':building['heightStatus'],
            'spanM':max(max(p[0] for p in points)-min(p[0] for p in points),max(p[1] for p in points)-min(p[1] for p in points)),
            'anchorStatus':'mean-of-retained-footprint-vertices-camera-only'}


def source_nodes(conn, refs):
    result = {}
    ids = list(dict.fromkeys(refs))
    for start in range(0,len(ids),450):
        chunk = ids[start:start+450]
        for ident,lat,lon,x,y,cx,cy in conn.execute('SELECT id,lat,lon,x,y,cx,cy FROM nodes WHERE id IN ('+','.join('?' for _ in chunk)+')',chunk):
            result[ident] = {'lat':lat,'lon':lon,'x':x,'y':y,'cx':cx,'cy':cy}
    if len(result) != len(ids):
        raise ValueError('missing source nodes; no shortcut created')
    return result


def source_check(catalog, receipt):
    source_profile(receipt)
    if not receipt.get('xmlSha256'):
        raise ValueError('completed pinned source receipt required')
    if file_digest(catalog) != receipt['validation']['diskCatalog']['catalogFile']:
        raise ValueError('disk catalog checksum mismatch')
    conn = connect_readonly(catalog)
    try:
        meta = json.loads(conn.execute("SELECT value FROM metadata WHERE key='catalog'").fetchone()[0])
        if (meta['kind']!='source-preserving-osm-disk-catalog' or meta['schemaVersion']!=1
                or meta['navigationReady'] is not False or meta['constructionReady'] is not False):
            raise ValueError('invalid county catalog schema/readiness')
        check_pin(meta['source'],receipt)
        if meta['sourceFrameOriginLatLon'] != receipt['originLatLon']:
            raise ValueError('county source frame mismatch')
        for kind,table in [('node','nodes'),('way','ways'),('relation','relations')]:
            if conn.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0] != meta['source']['counts'][kind]:
                raise ValueError('serialized catalog record count mismatch')
        if meta['cellSizeM'] not in (1000,2000,4000):
            raise ValueError('invalid reviewed county cell size')
        return meta
    finally: conn.close()


def verify_models(directory, catalog, receipt):
    """Re-read every serialized model against disk source identities/coordinates.

    The source DB checksum is pinned separately; this is conservation/internal
    integrity checking, not independent survey or provenance authentication.
    """
    directory = Path(directory)
    meta = source_check(catalog,receipt)
    manifest = json.loads((directory/'index.json').read_text())
    if (manifest.get('schemaVersion')!=1 or manifest['kind']!='source-city-3d-massing-study' or manifest['city']!=source_profile(receipt)
            or manifest['navigationReady'] is not False or manifest['constructionReady'] is not False
            or manifest['cellSizeM']!=meta['cellSizeM']
            or manifest['sourceFrameOriginLatLon']!=meta['sourceFrameOriginLatLon']):
        raise ValueError('invalid county model identity/frame/readiness')
    check_pin(meta['source'],manifest['sourceReceipt'])
    if (manifest['sourceReceipt']['id']!=receipt['id'] or manifest['sourceCounts']!=meta['source']['counts']
            or manifest['sourceCatalog']!=receipt['validation']['diskCatalog']['catalogFile']):
        raise ValueError('model source provenance mismatch')
    if not 0<len(manifest['tiles'])<=4096:
        raise ValueError('county model tile budget exceeded')
    conn=connect_readonly(catalog)
    source_frame=LocalFrame(*meta['sourceFrameOriginLatLon']);size=meta['cellSizeM']
    counts=Counter();heights=Counter();tile_ids=set();detail_counts=Counter();expected_building_index=[]
    with tempfile.TemporaryDirectory(prefix='county-model-check-') as tmp:
        seen=sqlite3.connect(Path(tmp)/'seen.sqlite')
        seen.execute('PRAGMA cache_size=-8192')
        seen.executescript('CREATE TABLE buildings(id INTEGER PRIMARY KEY); CREATE TABLE polygons(id INTEGER PRIMARY KEY); CREATE TABLE edges(way INTEGER,a INTEGER,b INTEGER,PRIMARY KEY(way,a)); CREATE TABLE details(id TEXT PRIMARY KEY,grid TEXT,data TEXT);')
        try:
            for tags,members in conn.execute('SELECT tags,members FROM relations'):
                if json.loads(tags).get('type') in {'multipolygon','building'}:
                    seen.executemany('INSERT OR IGNORE INTO polygons VALUES(?)',((int(m['ref']),) for m in json.loads(members) if m['type']=='way'))
            for number,summary in enumerate(manifest['tiles'],1):
                if number%250==0:print(f'County serialized tiles verified: {number}',flush=True)
                ident=summary['id'];name=summary['file']
                if (ident in tile_ids or not re.fullmatch(r'x-?\d+_y-?\d+',ident)
                        or name!=f'tiles/{ident}.json' or (directory/name).is_symlink()
                        or file_digest(directory/name)!={k:summary[k] for k in ('sha256','bytes')}):
                    raise ValueError('invalid tile inventory/checksum')
                tile_ids.add(ident)
                data=json.loads((directory/name).read_text())
                key=data['grid'];origin=list(source_frame.inverse((key[0]+.5)*size,(key[1]+.5)*size))
                if data['id']!=ident or ident!=f'x{key[0]}_y{key[1]}' or data['originLatLon']!=origin or summary['originLatLon']!=origin or summary['grid']!=key:
                    raise ValueError('tile frame/grid mismatch')
                frame=LocalFrame(*origin)
                for b in data['buildings']:
                    match=re.fullmatch(r'way/(\d+)',b['sourceId'])
                    if not match:raise ValueError('invalid building source ID')
                    way=int(match[1]);row=conn.execute('SELECT refs,tags FROM ways WHERE id=?',(way,)).fetchone()
                    if row is None:raise ValueError('missing whole building way')
                    refs,tags=json.loads(row[0]),json.loads(row[1])
                    if tags.get('building','no')=='no' or seen.execute('SELECT 1 FROM polygons WHERE id=?',(way,)).fetchone():
                        raise ValueError('unsupported/non-building ring rendered')
                    nodes=source_nodes(conn,refs)
                    owner=source_frame.project(nodes[refs[0]]['lat'],nodes[refs[0]]['lon'])
                    if [math.floor(v/size) for v in owner]!=key:raise ValueError('wrong whole-building owner')
                    expected=building_from_feature({'id':b['sourceId'],'tags':tags,'points':[list(frame.project(nodes[n]['lat'],nodes[n]['lon'])) for n in refs]})
                    if (receipt['id'] in DETAIL_RECEIPTS or 'tags' in b) and expected is not None: expected['tags']=tags
                    if expected!=b or any(math.hypot(*p)>30000 for p in b['footprint']):
                        raise ValueError('building does not preserve whole source footprint/height status')
                    seen.execute('INSERT INTO buildings VALUES(?)',(way,))
                    counts['buildings']+=1;heights[b['heightStatus']]+=1
                    if 'buildingIndex' in manifest:
                        focus=building_focus_record(b,data)
                        if focus:expected_building_index.append(focus)
                for road in data['roads']:
                    way=int(road['sourceId'].split('/')[1]);row=conn.execute('SELECT refs,tags FROM ways WHERE id=?',(way,)).fetchone()
                    if row is None:raise ValueError('missing source road')
                    refs,tags=json.loads(row[0]),json.loads(row[1]);a,b=road['startNodeIndex'],road['endNodeIndex']
                    if not tags.get('highway') or tags.get('bridge','no')!='no' or tags.get('tunnel','no')!='no' or tags.get('layer','0') not in {'0',''}:
                        raise ValueError('unsupported road grade/type rendered')
                    if not 0<=a<b<len(refs) or refs[a:b+1]!=road['nodeIds']:
                        raise ValueError('road source-edge range mismatch')
                    if any(road[k]!=v for k,v in road_style(tags).items()):raise ValueError('road style/provenance mismatch')
                    nodes=source_nodes(conn,road['nodeIds'])
                    points=[list(frame.project(nodes[n]['lat'],nodes[n]['lon'])) for n in road['nodeIds']]
                    if points!=road['points'] or any(math.hypot(*p)>30000 for p in points):raise ValueError('road coordinates/radius mismatch')
                    for n,m in zip(road['nodeIds'],road['nodeIds'][1:]):
                        p,q=nodes[n],nodes[m]
                        x,y=source_frame.project(p['lat'],p['lon']),source_frame.project(q['lat'],q['lon'])
                        if [math.floor((u+v)/2/size) for u,v in zip(x,y)]!=key:raise ValueError('road edge in wrong cell')
                    seen.execute('INSERT INTO edges VALUES(?,?,?)',(way,a,b))
                    counts['fragments']+=1;counts['edges']+=b-a
                for feature in data.get('details',[]):
                    seen.execute('INSERT INTO details VALUES(?,?,?)',(feature['sourceId'],compact(key),compact(feature)))
                    detail_counts[feature['kind']]+=1
                if len(data.get('details',[]))!=summary.get('details',0):raise ValueError('tile detail count mismatch')
                if len(data['buildings'])!=summary['buildings'] or len(data['roads'])!=summary['roadFragments']:
                    raise ValueError('tile record counts mismatch')
            if 'buildingIndex' in manifest and manifest['buildingIndex']!=sorted(expected_building_index,key=lambda b:int(b['sourceId'].split('/')[1])):raise ValueError('source building focus index mismatch')
            if 'sourceDetails' in manifest:
                detail_omissions=Counter();expected_details=0;expected_places=[]
                for key,feature in detail_records(conn,meta['sourceFrameOriginLatLon'],size,source_nodes,lambda r:detail_omissions.update([r['reason']])):
                    row=seen.execute('SELECT grid,data FROM details WHERE id=?',(feature['sourceId'],)).fetchone()
                    if row!=(compact(list(key)),compact(feature)):raise ValueError('missing/modified/misplaced exact source detail')
                    expected_details+=1
                    if feature['kind']=='place' and feature['tags'].get('name'):
                        local=LocalFrame(*source_frame.inverse((key[0]+.5)*size,(key[1]+.5)*size))
                        lat,lon=local.inverse(*feature['points'][0])
                        expected_places.append({'sourceId':feature['sourceId'],'name':feature['tags']['name'],'latLon':[lat,lon]})
                if expected_details!=sum(detail_counts.values()) or manifest['sourceDetails']!={'rendered':dict(detail_counts),'deferred':dict(detail_omissions)}:raise ValueError('source detail coverage mismatch')
                if manifest.get('places')!=expected_places:raise ValueError('mapped place identity/position mismatch')
            elif receipt['id'] in DETAIL_RECEIPTS:raise ValueError(source_profile(receipt)['id'].capitalize()+' source details missing')
            omitted=Counter()
            with (directory/'omissions.jsonl').open() as stream:
                for line in stream:
                    record=json.loads(line);reason=record['reason']
                    if reason not in {'empty-ring','relation-member-needs-polygon-assembly','whole-ring-exceeds-local-radius','open-invalid-or-elevated-ring'}:continue
                    way=int(record['sourceId'].split('/')[1]);row=conn.execute('SELECT tags FROM ways WHERE id=?',(way,)).fetchone()
                    if row is None or json.loads(row[0]).get('building','no')=='no':raise ValueError('invalid omitted building ID')
                    seen.execute('INSERT INTO buildings VALUES(?)',(way,));omitted[reason]+=1
            if dict(omitted)!=manifest['buildingOmissions'] or seen.execute('SELECT COUNT(*) FROM buildings').fetchone()[0]!=meta['stats']['buildingTaggedWays']:
                raise ValueError('missing/duplicated source building accounting')
            for way,refs_text,tags_text in conn.execute("SELECT id,refs,tags FROM ways WHERE json_extract(tags,'$.highway') IS NOT NULL"):
                refs,tags=json.loads(refs_text),json.loads(tags_text)
                if not tags.get('highway') or len(refs)<2 or tags.get('bridge','no')!='no' or tags.get('tunnel','no')!='no' or tags.get('layer','0') not in {'0',''}:continue
                edges=seen.execute('SELECT COALESCE(SUM(b-a),0) FROM edges WHERE way=?',(way,)).fetchone()[0]
                if edges!=len(refs)-1:raise ValueError('whole eligible road omitted or clipped')
            last=None;cursor=0
            for way,a,b in seen.execute('SELECT way,a,b FROM edges ORDER BY way,a'):
                if way!=last:
                    if last is not None:
                        total=json.loads(conn.execute('SELECT refs FROM ways WHERE id=?',(last,)).fetchone()[0])
                        if cursor!=len(total)-1:raise ValueError('incomplete rendered source edges')
                    last=way;cursor=0
                if a!=cursor:raise ValueError('duplicated/missing source-edge interval')
                cursor=b
            if last is not None and cursor!=len(json.loads(conn.execute('SELECT refs FROM ways WHERE id=?',(last,)).fetchone()[0]))-1:
                raise ValueError('incomplete rendered source edges')
            if (counts['buildings']!=manifest['buildingModels'] or dict(heights)!=manifest['heightStatuses']
                    or counts['fragments']!=manifest['roadRendering'].get('rendered-fragments',0)
                    or counts['edges']!=manifest['renderedRoadEdges']):raise ValueError('model reconstruction counts mismatch')
            return {'verified':True,**dict(counts),'allSerializedModelsChecked':True,'sourceDetails':dict(detail_counts),'navigationReady':False,'mappedPlaceIndexChecked':'sourceDetails' in manifest,'buildingFocusIndexChecked':'buildingIndex' in manifest}
        except sqlite3.IntegrityError as exc:
            raise ValueError('duplicate serialized source model/edge') from exc
        finally:seen.close();conn.close()


def build(catalog,output,receipt,three_dir):
    output=Path(output);three_dir=Path(three_dir)
    if output.exists() or output.is_symlink():raise ValueError('output exists; choose a new directory')
    meta=source_check(catalog,receipt)
    package=json.loads((three_dir/'package.json').read_text())
    if package.get('name')!='three' or package.get('version')!='0.180.0':raise ValueError('Three.js 0.180.0 required')
    source_frame=LocalFrame(*meta['sourceFrameOriginLatLon']);size=meta['cellSizeM']
    conn=connect_readonly(catalog)
    output.parent.mkdir(parents=True,exist_ok=True)
    stage=Path(tempfile.mkdtemp(prefix=f'.{output.name}.',dir=output.parent))
    scratch=sqlite3.connect(stage/'scratch.sqlite')
    scratch.execute('PRAGMA cache_size=-16384');scratch.execute('PRAGMA temp_store=FILE')
    scratch.executescript('CREATE TABLE objects(tile TEXT,kind TEXT,data TEXT); CREATE TABLE polygonMembers(id INTEGER PRIMARY KEY);')
    places=[];building_index=[];tiles={};detail_counts=Counter();detail_omissions=Counter();heights=Counter();rejected=Counter();roads=Counter();relations=Counter();rendered_edges=0
    def tile(key):
        ident=f'x{key[0]}_y{key[1]}'
        if ident not in tiles:
            if len(tiles)>=4096:raise ValueError('model tile budget exceeded; no source clipped')
            tiles[ident]={'id':ident,'grid':list(key),'originLatLon':list(source_frame.inverse((key[0]+.5)*size,(key[1]+.5)*size)),
                          'buildings':0,'roadFragments':0,'details':0}
        return tiles[ident]
    def put(t,kind,data):
        scratch.execute('INSERT INTO objects VALUES(?,?,?)',(t['id'],kind,compact(data)))
        t[{'building':'buildings','road':'roadFragments','detail':'details'}[kind]]+=1
    try:
        with (stage/'omissions.jsonl').open('w') as omissions:
            def omit(value):omissions.write(compact(value)+'\n')
            for ident,tags,members in conn.execute('SELECT id,tags,members FROM relations ORDER BY id'):
                tags,members=json.loads(tags),json.loads(members)
                kind=tags.get('type')
                if kind not in {'multipolygon','building'}:continue
                relations[kind]+=1;missing=0
                for m in members:
                    if m['type']=='way':scratch.execute('INSERT OR IGNORE INTO polygonMembers VALUES(?)',(int(m['ref']),))
                    table={'node':'nodes','way':'ways','relation':'relations'}[m['type']]
                    missing+=conn.execute(f'SELECT 1 FROM {table} WHERE id=?',(int(m['ref']),)).fetchone() is None
                omit({'sourceId':f'relation/{ident}','reason':'relation-polygon-assembly-not-implemented','missingMemberOccurrences':missing})
            for number,(ident,refs_text,tags_text) in enumerate(conn.execute('SELECT id,refs,tags FROM ways ORDER BY id'),1):
                if number%100000==0:print(f'County source ways processed: {number}',flush=True)
                refs,tags=json.loads(refs_text),json.loads(tags_text)
                is_building=tags.get('building','no')!='no';is_road=bool(tags.get('highway'))
                if not is_building and not is_road:continue
                if not refs:
                    if is_building:rejected['empty-ring']+=1;omit({'sourceId':f'way/{ident}','reason':'empty-ring'})
                    continue
                nodes=source_nodes(conn,refs)
                if is_building:
                    reason=None
                    if scratch.execute('SELECT 1 FROM polygonMembers WHERE id=?',(ident,)).fetchone():reason='relation-member-needs-polygon-assembly'
                    first=nodes[refs[0]];key=(first['cx'],first['cy'])
                    origin=source_frame.inverse((key[0]+.5)*size,(key[1]+.5)*size);frame=LocalFrame(*origin)
                    points=[list(frame.project(nodes[n]['lat'],nodes[n]['lon'])) for n in refs]
                    if any(math.hypot(*p)>30000 for p in points):reason='whole-ring-exceeds-local-radius'
                    model=None if reason else building_from_feature({'id':f'way/{ident}','tags':tags,'points':points})
                    if model is None:
                        reason=reason or 'open-invalid-or-elevated-ring';rejected[reason]+=1
                        omit({'sourceId':f'way/{ident}','reason':reason})
                    else:
                        if receipt['id'] in DETAIL_RECEIPTS:model['tags']=tags
                        t=tile(key);put(t,'building',model);heights[model['heightStatus']]+=1
                        if receipt['id'] in DETAIL_RECEIPTS:
                            focus=building_focus_record(model,t)
                            if focus:building_index.append(focus)
                if not is_road or len(refs)<2:continue
                if tags.get('bridge','no')!='no' or tags.get('tunnel','no')!='no' or tags.get('layer','0') not in {'0',''}:
                    roads['grade-separated-ways-not-rendered']+=1
                    omit({'sourceId':f'way/{ident}','reason':'road-grade-separation-unresolved'})
                    continue
                keys=[(math.floor((nodes[a]['x']+nodes[b]['x'])/2/size),math.floor((nodes[a]['y']+nodes[b]['y'])/2/size)) for a,b in zip(refs,refs[1:])]
                a=0
                while a<len(keys):
                    b=a+1
                    while b<len(keys) and keys[b]==keys[a]:b+=1
                    t=tile(keys[a]);frame=LocalFrame(*t['originLatLon']);ids=refs[a:b+1]
                    points=[list(frame.project(nodes[n]['lat'],nodes[n]['lon'])) for n in ids]
                    if any(math.hypot(*p)>30000 for p in points):raise ValueError('road source edge cannot fit 30 km; none split or clipped')
                    put(t,'road',{'sourceId':f'way/{ident}','startNodeIndex':a,'endNodeIndex':b,'nodeIds':ids,'points':points,**road_style(tags)})
                    roads['rendered-fragments']+=1;rendered_edges+=b-a;a=b
            if receipt['id'] in DETAIL_RECEIPTS:
                def omit_detail(r):
                    detail_omissions[r['reason']]+=1;omit(r)
                for key,feature in detail_records(conn,meta['sourceFrameOriginLatLon'],size,source_nodes,omit_detail):
                    put(tile(key),'detail',feature);detail_counts[feature['kind']]+=1
                    if feature['kind']=='place' and feature['tags'].get('name'):
                        lat,lon=LocalFrame(*tile(key)['originLatLon']).inverse(*feature['points'][0])
                        places.append({'sourceId':feature['sourceId'],'name':feature['tags']['name'],'latLon':[lat,lon]})
        scratch.execute('CREATE INDEX by_tile ON objects(tile,kind)');scratch.commit()
        (stage/'tiles').mkdir()
        summaries=[]
        for ident,t in sorted(tiles.items()):
            name=f'tiles/{ident}.json'
            with (stage/name).open('w') as stream:
                header={k:t[k] for k in ('id','grid','originLatLon')}
                stream.write(compact(header)[:-1]+',"buildings":')
                _array(stream,(json.loads(row[0]) for row in scratch.execute("SELECT data FROM objects WHERE tile=? AND kind='building' ORDER BY rowid",(ident,))))
                stream.write(',"roads":')
                _array(stream,(json.loads(row[0]) for row in scratch.execute("SELECT data FROM objects WHERE tile=? AND kind='road' ORDER BY rowid",(ident,))))
                stream.write(',"details":')
                _array(stream,(json.loads(row[0]) for row in scratch.execute("SELECT data FROM objects WHERE tile=? AND kind='detail' ORDER BY rowid",(ident,))))
                stream.write('}\n')
            summaries.append({**t,'file':name,**file_digest(stage/name)})
        if sum(heights.values())+sum(rejected.values())!=meta['stats']['buildingTaggedWays']:raise ValueError('unaccounted building ways')
        manifest={'schemaVersion':1,'kind':'source-city-3d-massing-study','city':source_profile(receipt),
                  'sourceFrameOriginLatLon':meta['sourceFrameOriginLatLon'],'cellSizeM':size,
                  'sourceReceipt':{k:receipt[k] for k in ('id','format','repository','commit','path','url','compressedSha256','xmlSha256','inputBytes','uncompressedBytes','expectedCounts','originLatLon','dataLicense','attribution','licenseUrl','snapshotDate','coverageSummary','sourceDerivation') if k in receipt},
                  'sourceCatalog':receipt['validation']['diskCatalog']['catalogFile'],'sourceCounts':meta['source']['counts'],
                  'tiles':summaries,'buildingModels':sum(heights.values()),'heightStatuses':dict(heights),
                  'buildingOmissions':dict(rejected),'relationDeferrals':dict(relations),'roadRendering':dict(roads),'renderedRoadEdges':rendered_edges,
                  'navigationReady':False,'constructionReady':False,
                  'limitations':receipt.get('limitations',[])+['Whole normalized source retained in pinned disk catalog; archive remains metadata authority.',
                                 'Whole simple building rings only; unsupported relation polygons logged, not invented.',
                                 'Flat visual support, generic roofs/facades and mostly estimated heights, no terrain or surveyed materials.',
                                 'Road ribbons are not legal lanes/turns; unknown grades deferred; restrictions uncompiled.']}
        if receipt['id'] in DETAIL_RECEIPTS:
            manifest['sourceDetails']={'rendered':dict(detail_counts),'deferred':dict(detail_omissions)}
            manifest['places']=places
            manifest['buildingIndex']=building_index
        (stage/'index.json').write_text(json.dumps(manifest,indent=2)+'\n')
        # Re-read all serialized model data from disk, never promote a partial pack.
        verification=verify_models(stage,catalog,receipt)
        (stage/'verification.json').write_text(json.dumps(verification,indent=2)+'\n')
        stage_viewer_assets(stage)
        (stage/'vendor').mkdir()
        for src,dest in [('build/three.module.js','three.module.js'),('build/three.core.js','three.core.js'),('examples/jsm/controls/OrbitControls.js','OrbitControls.js'),('LICENSE','THREE-LICENSE.txt')]:
            shutil.copyfile(three_dir/src,stage/'vendor'/dest)
        scratch.close();scratch=None
        (stage/'scratch.sqlite').unlink()
        if output.exists() or output.is_symlink():raise ValueError('output appeared during build; existing data retained')
        os.rename(stage,output)
        return manifest,verification
    finally:
        conn.close()
        if scratch is not None:scratch.close()
        if stage.exists():shutil.rmtree(stage)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--catalog',type=Path,default=ROOT/'data/generated/kakamega_source.sqlite')
    p.add_argument('--source-manifest',type=Path,default=ROOT/'data/sources/kakamega_bbbike.json')
    p.add_argument('--output',type=Path,default=ROOT/'data/generated/kakamega_models_v1')
    p.add_argument('--three-dir',type=Path,default=ROOT/'.cache/nakuru-3d/node_modules/three')
    p.add_argument('--check',action='store_true')
    args=p.parse_args();receipt=json.loads(args.source_manifest.read_text())
    if args.check:result=verify_models(args.output,args.catalog,receipt)
    else:
        m,v=build(args.catalog,args.output,receipt,args.three_dir)
        result={k:m[k] for k in ('buildingModels','heightStatuses','buildingOmissions','roadRendering','renderedRoadEdges')};result['verification']=v
    print(json.dumps(result,indent=2))


if __name__=='__main__':main()
