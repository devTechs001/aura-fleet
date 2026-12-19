#!/usr/bin/env python3
"""Source-bound landscape/lamp search and conservative traffic-calming display sidecar."""
from collections import Counter, defaultdict
import argparse
import hashlib
import json
import math
from pathlib import Path

from build_county_models import source_check, source_nodes
from build_nakuru_models import road_style
from import_osm_world import LocalFrame
from osm_disk_catalog import connect_readonly

ROAD_CLASSES = {'motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','residential','unclassified','service','living_street'}
SUPPORTED_FORMS = {'bump': .8, 'hump': 2.0, 'table': 3.0}
ROOT = Path(__file__).resolve().parents[1]


def cover_class(tags):
    if tags.get('landuse') == 'forest' or tags.get('natural') == 'wood': return 'forest'
    if tags.get('natural') == 'scrub': return 'scrub'
    if tags.get('landuse') == 'farmland': return 'farmland'
    if tags.get('leisure') in {'park','garden'}: return 'park'
    return 'grass'


def graded(tags):
    return tags.get('bridge','no') != 'no' or tags.get('tunnel','no') != 'no' or tags.get('layer','0') not in {'0',''}


def build_index(catalog, receipt, directory):
    city = {'nairobi-upload-xml':'nairobi','nakuru-bbbike-xml':'nakuru','eldoret-bbbike-xml':'eldoret','kisumu-bbbike-xml':'kisumu','kakamega-bbbike-xml':'kakamega','mombasa-mirror-xml':'mombasa'}.get(receipt.get('id'))
    if city is None: raise ValueError('Supported landscape source identity required')
    source_check(catalog, receipt)
    directory = Path(directory)
    raw_manifest = (directory/'index.json').read_bytes()
    preview = receipt.get('sourcePreview',{})
    pinned = preview.get('index.json') or preview.get('manifestFile')
    if pinned is not None and pinned != {'sha256':hashlib.sha256(raw_manifest).hexdigest(), 'bytes':len(raw_manifest)}:
        raise ValueError('landscape pinned manifest checksum mismatch')
    manifest = json.loads(raw_manifest)
    if manifest['city']['id'] != city or any(manifest['sourceReceipt'].get(k) != receipt.get(k) for k in ('id','commit','compressedSha256','xmlSha256')): raise ValueError('landscape manifest source identity mismatch')
    records = []
    tiles = {t['id']: t for t in manifest['tiles']}
    for t in manifest['tiles']:
        path = (directory/t['file']).resolve()
        if not path.is_relative_to(directory.resolve()): raise ValueError('invalid landscape tile path')
        raw = path.read_bytes()
        if len(raw) != t['bytes'] or hashlib.sha256(raw).hexdigest() != t['sha256']: raise ValueError('landscape tile checksum mismatch')
        tile = json.loads(raw); frame = LocalFrame(*tile['originLatLon'])
        for f in tile.get('details',[]):
            if f['kind'] not in {'green','tree','lamp'}: continue
            kind = 'cover' if f['kind'] == 'green' else f['kind']
            records.append({'key':kind+':'+f['sourceId'], 'sourceId':f['sourceId'], 'kind':kind,
                            'type':cover_class(f['tags']) if kind == 'cover' else kind,
                            'name':f['tags'].get('name',''), 'tags':f['tags'], 'nodeIds':f['nodeIds'],
                            'anchorNodeId':f['nodeIds'][0], 'latLon':list(frame.inverse(*f['points'][0])),
                            'tileId':t['id'], 'renderStatus':'existing-source-detail', 'form':None,
                            'cameraBoundsLatLon':[list(frame.inverse(min(p[0] for p in f['points']),min(p[1] for p in f['points']))),list(frame.inverse(max(p[0] for p in f['points']),max(p[1] for p in f['points'])))] if kind=='cover' else None,
                            'cameraSpanM':max(max(p[0] for p in f['points'])-min(p[0] for p in f['points']), max(p[1] for p in f['points'])-min(p[1] for p in f['points'])) if kind=='cover' else 0,
                            'cameraLatLon':list(frame.inverse((max(p[0] for p in f['points'])+min(p[0] for p in f['points']))/2,(max(p[1] for p in f['points'])+min(p[1] for p in f['points']))/2)) if kind=='cover' else None})
    conn = connect_readonly(catalog)
    try:
        anchors = source_nodes(conn,[r['anchorNodeId'] for r in records])
        for r in records:
            n = anchors[r['anchorNodeId']]
            r['latLon'] = [n['lat'],n['lon']]
        raw_nodes = list(conn.execute("SELECT id,lat,lon,tags,cx,cy FROM nodes WHERE json_extract(tags,'$.traffic_calming') IS NOT NULL ORDER BY id"))
        nodes = {i:(lat,lon,json.loads(tags),cx,cy) for i,lat,lon,tags,cx,cy in raw_nodes if str(json.loads(tags)['traffic_calming']).lower() not in {'','no','none','false','0'}}
        parents = defaultdict(list)
        if nodes:
            ids = ','.join(map(str,nodes))
            for i, raw_refs, raw_tags in conn.execute("SELECT DISTINCT w.id,w.refs,w.tags FROM ways w,json_each(w.refs) n WHERE json_extract(w.tags,'$.highway') IS NOT NULL AND CAST(n.value AS INTEGER) IN ("+ids+") ORDER BY w.id"):
                refs,tags = json.loads(raw_refs),json.loads(raw_tags)
                for node in set(refs).intersection(nodes): parents[node].append((i,refs,tags))
        for i,(lat,lon,tags,cx,cy) in nodes.items():
            tile_id = f'x{cx}_y{cy}'; form = None; reason = 'unsupported-type-or-ambiguous-parent'
            candidates = parents[i]
            if tags['traffic_calming'] in SUPPORTED_FORMS and len(candidates) == 1 and not graded(tags) and tile_id in tiles:
                parent,refs,parent_tags = candidates[0]
                if not graded(parent_tags) and parent_tags.get('highway') in ROAD_CLASSES and len(refs)>1 and refs.count(i)==1:
                    at = refs.index(i); left,right = refs[max(0,at-1)],refs[min(len(refs)-1,at+1)]
                    neighbours = source_nodes(conn,[left,right]); frame = LocalFrame(*tiles[tile_id]['originLatLon'])
                    a,b = [frame.project(neighbours[n]['lat'],neighbours[n]['lon']) for n in (left,right)]
                    center = frame.project(lat,lon)
                    u,v = (center[0]-a[0],center[1]-a[1]),(b[0]-center[0],b[1]-center[1])
                    lu,lv = math.hypot(*u),math.hypot(*v)
                    if min(lu,lv) > SUPPORTED_FORMS[tags['traffic_calming']]/2+.25 and (u[0]*v[0]+u[1]*v[1])/(lu*lv) > .94:
                        style = road_style(parent_tags)
                        form = {'parentSourceId':f'way/{parent}', 'parentNodeIds':refs, 'alignmentNodeIds':[left,right],
                                'headingRad':math.atan2(b[1]-a[1],b[0]-a[0]),
                                'parentWidthM':style['widthM'], 'parentWidthStatus':style['widthStatus'],
                                'widthM':min(20,style['widthM']*.85), 'lengthM':SUPPORTED_FORMS[tags['traffic_calming']],
                                'heightM':.10, 'dimensionStatus':'illustrative-not-surveyed', 'collision':False}
            if form is None and candidates and any(graded(t) for _,_,t in candidates): reason = 'grade-unresolved'
            records.append({'key':f'calming:node/{i}', 'sourceId':f'node/{i}', 'kind':'calming', 'type':tags['traffic_calming'],
                            'name':tags.get('name',''), 'tags':tags, 'nodeIds':[i], 'anchorNodeId':i,
                            'latLon':[lat,lon], 'tileId':tile_id if tile_id in tiles else None,
                            'renderStatus':'source-aligned-visual-estimate' if form else 'camera-reference-only',
                            'reason':None if form else reason, 'form':form})
        for i,raw_refs,raw_tags in conn.execute("SELECT id,refs,tags FROM ways WHERE json_extract(tags,'$.traffic_calming') IS NOT NULL ORDER BY id"):
            refs,tags = json.loads(raw_refs),json.loads(raw_tags)
            if not refs or str(tags['traffic_calming']).lower() in {'','no','none','false','0'}: continue
            anchor_id = refs[len(refs)//2]; anchor = source_nodes(conn,[anchor_id])[anchor_id]
            tile_id = f"x{anchor['cx']}_y{anchor['cy']}"
            records.append({'key':f'calming:way/{i}', 'sourceId':f'way/{i}', 'kind':'calming', 'type':tags['traffic_calming'],
                            'name':tags.get('name',''), 'tags':tags, 'nodeIds':refs, 'anchorNodeId':anchor_id,
                            'latLon':[anchor['lat'],anchor['lon']], 'tileId':tile_id if tile_id in tiles else None,
                            'renderStatus':'camera-reference-only', 'reason':'way-shape-and-cross-road-extent-unresolved', 'form':None})
    finally: conn.close()
    records.sort(key=lambda r:(r['kind'],r['type'],r['name'].casefold(),r['sourceId']))
    counts = Counter(r['kind'] for r in records)
    for kind in ('calming','cover','lamp','tree'): counts[kind] += 0
    counts['forest'] = sum(r['kind']=='cover' and r['type']=='forest' for r in records)
    counts['raisedCalming'] = sum(r['kind']=='calming' and r['form'] is not None for r in records)
    counts['referenceCalming'] = counts['calming']-counts['raisedCalming']
    return {'schemaVersion':1, 'kind':'nakuru-source-landscape-index' if city=='nakuru' else 'source-city-landscape-index', 'manifestSha256':hashlib.sha256(raw_manifest).hexdigest(),
            'sourceReceipt':{k:receipt[k] for k in ('id','commit','compressedSha256','xmlSha256')},
            'snapshotDate':receipt.get('snapshotDate'), 'navigationReady':False, 'constructionReady':False,
            'counts':dict(counts), 'records':records,
            'limitations':['Mapped coverage is incomplete; absence of a tag is not absence on the ground.',
                           'Canopy/pole/bump forms and untagged dimensions are illustrative, not engineering or operating-status claims.',
                           'Traffic-calming forms have no collision/vehicle effect. Uncertain parent roads/types/grades remain source references.']}


def stage_features(catalog, receipt, directory):
    data = build_index(catalog,receipt,directory)
    raw = (json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    directory = Path(directory)
    (directory/'landscape_features.json').write_bytes(raw)
    return data['counts']


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog',type=Path,default=ROOT/'data/generated/nakuru_source.sqlite')
    parser.add_argument('--receipt',type=Path,default=ROOT/'data/sources/nakuru_source_view.json')
    parser.add_argument('--directory',type=Path,default=ROOT/'data/generated/nakuru_source_models_v1')
    args=parser.parse_args();print(json.dumps(stage_features(args.catalog,json.loads(args.receipt.read_text()),args.directory)))


if __name__=='__main__':main()
