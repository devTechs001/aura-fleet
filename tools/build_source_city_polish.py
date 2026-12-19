#!/usr/bin/env python3
"""Optional Nairobi render sidecar. Never writes canonical manifest/tiles/receipts."""
import argparse
import hashlib
import json
import math
from pathlib import Path

from build_county_models import source_check
from build_nakuru_models import road_style
from import_osm_world import LocalFrame, valid_footprint
from osm_disk_catalog import connect_readonly

ROOT = Path(__file__).resolve().parents[1]


def point_in_ring(p, points):
    """Inclusive source-plan test; this is not a parcel ownership assertion."""
    inside = False
    for a, b in zip(points, points[1:] + points[:1]):
        dx, dy = b[0]-a[0], b[1]-a[1]
        length = dx*dx+dy*dy
        t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)) if length else 0
        if math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy) < .001:
            return True
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < a[0]+dx*(p[1]-a[1])/dy:
            inside = not inside
    return inside


def ring_inside(inner, outer):
    # Check every segment at <= 0.5 m intervals; used only for these bounded
    # reviewed footprints, never for unbounded parcel/route reconstruction.
    for a, b in zip(inner, inner[1:]+inner[:1]):
        steps = max(1, math.ceil(math.hypot(b[0]-a[0], b[1]-a[1])/.5))
        if steps > 3000:
            return False
        if not all(point_in_ring([a[0]+(b[0]-a[0])*i/steps, a[1]+(b[1]-a[1])*i/steps], outer) for i in range(steps+1)):
            return False
    return True


def surface_kind(tags):
    """Context != physical ground cover; only source surface tags choose paving."""
    t = tags
    if (t.get('building') or t.get('building:part') or t.get('bridge','no')!='no'
            or t.get('tunnel','no')!='no' or t.get('layer','0')!='0'
            or t.get('location')=='underground' or t.get('parking','surface')!='surface'):
        return None
    if t.get('amenity')=='parking' or t.get('highway')=='pedestrian' and t.get('area')=='yes':
        for kind, values in [('asphalt',['asphalt']),('concrete',['concrete','concrete:plates','concrete:lanes']),
                             ('pavers',['paving_stones','sett','cobblestone']),('gravel',['gravel','fine_gravel','compacted','pebblestone']),
                             ('dirt',['ground','earth','dirt','unpaved','mud','sand'])]:
            if t.get('surface') in values:
                return kind
        if t.get('surface') not in (None,'paved'):
            return None
        return 'parking-unknown' if t.get('amenity')=='parking' else 'pedestrian-unknown'
    return t.get('landuse') if t.get('landuse') in ['residential','commercial','retail','industrial'] else None


def source_surface_areas(conn, frame):
    from collections import Counter
    excluded = {int(m['ref']) for members, in conn.execute('SELECT members FROM relations')
                for m in json.loads(members) if m['type']=='way'}
    areas, skipped, vertices = [], Counter(), 0
    query = """SELECT id,refs,tags FROM ways WHERE json_extract(tags,'$.landuse') IN ('residential','commercial','retail','industrial')
               OR json_extract(tags,'$.amenity')='parking'
               OR (json_extract(tags,'$.highway')='pedestrian' AND json_extract(tags,'$.area')='yes') ORDER BY id"""
    for ident, raw_refs, raw_tags in conn.execute(query):
        t, refs = json.loads(raw_tags), json.loads(raw_refs)
        kind = surface_kind(t)
        if ident in excluded:
            skipped['relation-member-needs-hole-assembly'] += 1
            continue
        if kind is None or t.get('covered')=='yes' or t.get('min_height','0') not in ['0','0.0','0 m']:
            skipped['unsupported-or-elevated-surface'] += 1
            continue
        if len(refs)<4 or len(refs)>513 or refs[0]!=refs[-1]:
            skipped['not-bounded-closed-way'] += 1
            continue
        nodes = [conn.execute('SELECT lat,lon FROM nodes WHERE id=?',(n,)).fetchone() for n in refs[:-1]]
        if not all(nodes):
            skipped['missing-nodes'] += 1
            continue
        points = [list(frame.project(*p)) for p in nodes]
        if any(abs(v)>150000 for p in points for v in p) or not valid_footprint(points):
            skipped['invalid-or-out-of-range-ring'] += 1
            continue
        vertices += len(points)
        if len(areas)>=2000 or vertices>200000:
            raise ValueError('source surface area budget exceeded')
        areas.append({'sourceId':f'way/{ident}','tags':t,'surfaceKind':kind,'points':points,
                      'boundaryStatus':'whole-simple-source-way-no-relation-members'})
    return areas, dict(skipped)


def build_index(catalog, receipt, directory):
    meta = source_check(catalog, receipt)
    raw = (Path(directory) / 'index.json').read_bytes()
    manifest = json.loads(raw)
    keys = ('id', 'commit', 'compressedSha256', 'xmlSha256')
    if (manifest['city']['id'] != 'nairobi' or receipt['id'] != 'nairobi-upload-xml'
            or any(manifest['sourceReceipt'].get(k) != receipt.get(k) for k in keys)
            or manifest['sourceFrameOriginLatLon'] != meta['sourceFrameOriginLatLon']
            or manifest['cellSizeM'] != meta['cellSizeM']):
        raise ValueError('city polish source/city/frame mismatch')
    digest = hashlib.sha256(raw).hexdigest()
    pin = receipt.get('sourcePreview', {}).get('manifestFile')
    if pin and pin != {'sha256': digest, 'bytes': len(raw)}:
        raise ValueError('city polish pinned manifest mismatch')
    source_frame = LocalFrame(*manifest['sourceFrameOriginLatLon'])
    tiles = {tuple(t['grid']): t for t in manifest['tiles']}
    conn = connect_readonly(catalog)

    def way(ident):
        row = conn.execute('SELECT refs,tags FROM ways WHERE id=?', (ident,)).fetchone()
        if not row:
            raise ValueError(f'missing source way/{ident}')
        refs, tags = json.loads(row[0]), json.loads(row[1])
        if len(refs) < 4 or refs[0] != refs[-1]:
            raise ValueError(f'not a closed source way/{ident}')
        nodes = [conn.execute('SELECT lat,lon FROM nodes WHERE id=?', (n,)).fetchone() for n in refs]
        if not all(nodes):
            raise ValueError('source ring missing nodes')
        return refs, tags, nodes

    def location(nodes):
        x, y = source_frame.project(*nodes[0])
        grid = (math.floor(x / manifest['cellSizeM']), math.floor(y / manifest['cellSizeM']))
        tile = tiles.get(grid)
        if not tile:
            raise ValueError('source object has no owner tile')
        frame = LocalFrame(*tile['originLatLon'])
        return {'grid': list(grid), 'tileId': tile['id'], 'originLatLon': tile['originLatLon'], 'ownerBounds': [list(frame.project(*source_frame.inverse((grid[0]+dx)*manifest['cellSizeM'], (grid[1]+dy)*manifest['cellSizeM']))) for dx,dy in [(0,0),(1,0),(1,1),(0,1)]]}, frame

    landmarks, roundabouts, views, building_views = [], [], [], []
    try:
        row = conn.execute('SELECT members,tags FROM relations WHERE id=21279654').fetchone()
        if row:
            members, tags = row
            members, tags = json.loads(members), json.loads(tags)
            profiles = {123414928: 'kicc', 1553682723: 'stone', 123414930: 'amphitheatre', 1396270912: 'roof'}
            if tags.get('wikidata') != 'Q3272625' or {(m['role'], int(m['ref'])) for m in members} != {('outline', 1577485374), *(('part', i) for i in profiles)}:
                raise ValueError('KICC identity/member mismatch')
            for ident, profile in profiles.items():
                refs, t, nodes = way(ident)
                loc, frame = location(nodes)
                top, bottom = float(t['height']), float(t.get('min_height', 0))
                landmarks.append({**loc, 'type': 'landmark', 'sourceId': f'way/{ident}', 'parentSourceId': 'relation/21279654',
                                  'profile': profile, 'name': t.get('name', tags['name']), 'tags': t,
                                  'footprint': [list(frame.project(*p)) for p in nodes[:-1]], 'holes': [],
                                  'heightM': top, 'minHeightM': bottom, 'heightStatus': 'source-height-tag-unverified'})
        row = conn.execute('SELECT members,tags FROM relations WHERE id=3224460').fetchone()
        if row:
            members, tags = row
            members, tags = json.loads(members), json.loads(tags)
            if tags.get('wikidata') != 'Q110579137' or {(m['role'], int(m['ref'])) for m in members} != {('outer', 77397161), ('inner', 239073971)}:
                raise ValueError('Parliament identity/member mismatch')
            _, _, nodes = way(77397161)
            _, _, hole = way(239073971)
            loc, frame = location(nodes)
            landmarks.append({**loc, 'type': 'landmark', 'sourceId': 'relation/3224460', 'profile': 'parliament',
                              'name': tags['name'], 'tags': tags, 'footprint': [list(frame.project(*p)) for p in nodes[:-1]],
                              'holes': [[list(frame.project(*p)) for p in hole[:-1]]], 'heightM': float(tags['building:levels']) * 3.2,
                              'minHeightM': 0, 'heightStatus': 'inferred-3.2m-per-source-level'})
        # Corridor parts belong to explicit source relations. Do not extrude
        # Parkside's outline as another tower or a hotel's land/property area.
        for relation_id, expected_name, relation_type, roles, parts in [
            (21209370, 'Parkside Towers', 'building',
             {('outline', 1589749372), ('part', 1548466202), ('part', 1548466192)},
             {1548466202: ('parkside-podium', '3'), 1548466192: ('parkside-tower', '11')}),
            (19000643, 'Emara Ole-Sereni', 'multipolygon',
             {('outer', i) for i in [1549028609,1378264234,1378264232,150473477,1228202050]},
             {1549028609: ('hotel-annex', None),1378264234: ('hotel-annex', None),
              1378264232: ('hotel-annex', None),150473477: ('ole-sereni', '5'),1228202050: ('emara', '12')}),
        ]:
            row = conn.execute('SELECT members,tags FROM relations WHERE id=?', (relation_id,)).fetchone()
            if not row:
                continue
            members, parent_tags = map(json.loads, row)
            if (parent_tags.get('name') != expected_name or parent_tags.get('type') != relation_type
                    or len(members) != len(roles)
                    or {(m['role'], int(m['ref'])) for m in members if m['type']=='way'} != roles):
                raise ValueError('corridor relation identity/member mismatch')
            records = []
            for ident, (profile, levels) in parts.items():
                refs, tags, nodes = way(ident)
                if levels:
                    if tags.get('building:part') != 'yes' or tags.get('building:levels') != levels:
                        raise ValueError('corridor part level/tag mismatch')
                    height, status = float(levels)*3.2, 'inferred-3.2m-per-source-level'
                else:
                    if tags.get('building') != ('hotel' if ident==1549028609 else 'yes'):
                        raise ValueError('corridor annex is not a source building')
                    height, status = 9.6, 'inferred-default-9.6m'
                if 'height' in tags:
                    height, status = float(tags['height']), 'source-height-tag-unverified'
                loc, frame = location(nodes)
                records.append({**loc, 'type':'landmark', 'sourceId':f'way/{ident}',
                                'parentSourceId':f'relation/{relation_id}', 'name':parent_tags['name'],
                                'profile':profile, 'tags':tags, 'footprint':[list(frame.project(*p)) for p in nodes[:-1]],
                                'holes':[], 'heightM':height, 'minHeightM':float(tags.get('min_height',0)), 'heightStatus':status})
            if relation_id == 21209370:
                podium = next(r for r in records if r['profile']=='parkside-podium')
                tower = next(r for r in records if r['profile']=='parkside-tower')
                if tower['originLatLon'] == podium['originLatLon'] and ring_inside(tower['footprint'],podium['footprint']):
                    tower['occludedBelowM'] = podium['heightM']
            landmarks.extend(records)
        # Contextual facade studies for five actual source buildings inside the
        # named commercial parcel. The parcel is a camera destination, NOT mass.
        if conn.execute('SELECT 1 FROM ways WHERE id=895826899').fetchone():
            _, tags, nodes = way(895826899)
            if tags.get('name') != 'Sameer Business Park' or tags.get('landuse') != 'commercial':
                raise ValueError('Sameer source parcel identity mismatch')
            frame = LocalFrame(*manifest['sourceFrameOriginLatLon'])
            boundary = [list(frame.project(*p)) for p in nodes[:-1]]
            members = [895824926,895824927,895826183,895826184,895826185]
            for ident in members:
                _, t, n = way(ident)
                if any(t.get(k)!=v for k,v in {'building':'yes','height':'12','building:levels':'4'}.items()) or not ring_inside([list(frame.project(*p)) for p in n[:-1]],boundary):
                    raise ValueError('Sameer building tags/parcel containment mismatch')
            center = [sum(p[i] for p in nodes[:-1])/len(nodes[:-1]) for i in [0,1]]
            xs, ys = zip(*boundary)
            views.append({'type':'source-compound-view','sourceId':'way/895826899','name':tags['name'],
                          'latLon':center,'spanM':max(max(xs)-min(xs),max(ys)-min(ys)), 'heightM':12,
                          'positionStatus':'mean-of-source-boundary-vertices-camera-only',
                          'membershipStatus':'reviewed-footprint-containment-not-explicit-source-relation',
                          'memberSourceIds':[f'way/{i}' for i in members]})
        # Thika Road: the stadium is an actual building multipolygon, not
        # the much larger sports-centre parcel. Keep its mapped opening clear.
        row = conn.execute('SELECT members,tags FROM relations WHERE id=2353087').fetchone()
        if row:
            members, tags = map(json.loads, row)
            if tags != {'building':'stadium','type':'multipolygon'} or len(members)!=2 or {(m['type'],m['role'],int(m['ref'])) for m in members}!={('way','outer',24709575),('way','inner',176241786)}:
                raise ValueError('Kasarani building relation identity/member mismatch')
            _, outer_tags, outer_nodes = way(24709575)
            _, _, inner_nodes = way(176241786)
            if outer_tags.get('name')!='Kasarani Stadium' or outer_tags.get('leisure')!='stadium':
                raise ValueError('Kasarani outer identity mismatch')
            loc, frame = location(outer_nodes)
            outer = [list(frame.project(*p)) for p in outer_nodes[:-1]]
            inner = [list(frame.project(*p)) for p in inner_nodes[:-1]]
            if not ring_inside(inner,outer):
                raise ValueError('Kasarani inner ring escapes outer plan')
            landmarks.append({**loc,'type':'landmark','sourceId':'relation/2353087','profile':'kasarani',
                              'name':outer_tags['name'],'tags':tags,'outerSourceId':'way/24709575','innerSourceId':'way/176241786',
                              'footprint':outer,'holes':[inner],'heightM':9.6,'minHeightM':0,'heightStatus':'inferred-default-9.6m'})
        # Mountain Mall's exact source POI must be inside its reviewed canonical
        # building; the raw unnamed building is not renamed or copied as mass.
        row = conn.execute('SELECT lat,lon,tags FROM nodes WHERE id=3336751358').fetchone()
        if row:
            lat, lon, raw_tags = row
            if json.loads(raw_tags).get('name')!='Mountain Mall' or json.loads(raw_tags).get('shop')!='mall':
                raise ValueError('Mountain Mall POI identity mismatch')
            _, tags, nodes = way(1075984950)
            loc, frame = location(nodes)
            plan = [list(frame.project(*p)) for p in nodes[:-1]]
            if tags!={'building':'yes'} or not point_in_ring(frame.project(lat,lon),plan):
                raise ValueError('Mountain Mall POI/building containment mismatch')
            tile = json.loads((Path(directory)/tiles[tuple(loc['grid'])]['file']).read_text())
            matches = [b for b in tile['buildings'] if point_in_ring(frame.project(lat,lon),b['footprint'])]
            if len(matches)!=1 or matches[0]['sourceId']!='way/1075984950' or matches[0]['footprint']!=plan or matches[0]['tags']!=tags or matches[0]['heightM']!=9.6:
                raise ValueError('Mountain Mall canonical building mismatch')
            xs, ys = zip(*plan)
            building_views.append({'sourceId':'way/1075984950','name':'Mountain Mall','type':'source-building-view',
                                   'evidenceNodeSourceId':'node/3336751358','identityStatus':'source-poi-contained-in-canonical-plan',
                                   'tags':tags,'tileId':loc['tileId'],'heightM':9.6,'heightStatus':'inferred-default-9.6m',
                                   'spanM':max(max(xs)-min(xs),max(ys)-min(ys)),
                                   'latLon':[sum(p[i] for p in nodes[:-1])/len(nodes[:-1]) for i in [0,1]]})
        row = conn.execute('SELECT refs,tags FROM ways WHERE id=1212822215').fetchone()
        if row:
            _, tags, nodes = way(1212822215)
            if tags.get('name')!='Garden City Mall' or tags.get('shop')!='mall' or tags.get('wikidata')!='Q121113882' or tags.get('building'):
                raise ValueError('Garden City source-area identity mismatch')
            views.append({'sourceId':'way/1212822215','name':'Garden City Mall','type':'source-area-reference',
                          'latLon':[sum(p[i] for p in nodes[:-1])/len(nodes[:-1]) for i in [0,1]],'spanM':360,'heightM':0,'cameraOnly':True,
                          'description':'Named source mall area, not a verified building footprint. Camera reference only; no mall shell, solar carports, central park or apartments are invented.'})
        row = conn.execute('SELECT lat,lon,tags FROM nodes WHERE id=473447881').fetchone()
        if row:
            lat, lon, tags = row
            tags = json.loads(tags)
            if tags.get('name')!='Safari Park Hotel' or tags.get('tourism')!='hotel':
                raise ValueError('Safari Park hotel POI identity mismatch')
            views.append({'sourceId':'node/473447881','name':tags['name'],'type':'source-poi-reference','latLon':[lat,lon],
                          'spanM':600,'heightM':0,'cameraOnly':True,
                          'description':'Retained source hotel POI, not an entrance or verified resort boundary. Camera reference only; no hotel wings, gardens or pools are invented. Camera span is illustrative.'})
        # Deliberately don't join multi-way loops: a missing link must stay missing.
        # Only modest closed, flat, single-way cycles get an inscribed visual island.
        for ident, raw_refs, raw_tags in conn.execute("SELECT id,refs,tags FROM ways WHERE json_extract(tags,'$.junction')='roundabout' ORDER BY id"):
            refs, t = json.loads(raw_refs), json.loads(raw_tags)
            if len(refs) < 4 or len(refs) > 300 or refs[0] != refs[-1] or t.get('bridge', 'no') != 'no' or t.get('tunnel', 'no') != 'no' or t.get('layer', '0') != '0' or t.get('highway') in (None, 'construction', 'proposed'):
                continue
            refs, t, nodes = way(ident)
            loc, frame = location(nodes)
            pts = [list(frame.project(*p)) for p in nodes]
            span = max(max(p[i] for p in pts) - min(p[i] for p in pts) for i in (0, 1))
            if not 8 <= span <= 180:
                continue
            roundabouts.append({**loc, 'type': 'roundabout', 'sourceId': f'way/{ident}', 'name': t.get('name', ''),
                                'points': pts, 'nodeIds': refs, **road_style(t), 'tags': t,
                                'islandStatus': 'inscribed-visual-estimate-not-source-boundary'})
        surface_areas, surface_deferrals = source_surface_areas(conn,source_frame)
    finally:
        conn.close()
    return {'schemaVersion': 1, 'kind': 'source-city-visual-polish', 'city': 'nairobi', 'manifestSha256': digest,
            'sourceReceipt': {k: receipt[k] for k in keys}, 'navigationReady': False, 'collision': False,
            'surfaceAreas':surface_areas,'surfaceFrameOriginLatLon':manifest['sourceFrameOriginLatLon'],'surfaceDeferrals':surface_deferrals,
            'landmarks': landmarks, 'roundabouts': roundabouts, 'views':views, 'buildingViews':building_views,
            'deferred': ['OTC / Wholesale Mall source footprint unresolved; user area camera reference only', 'Multi-way roundabout cycles', 'Parliament clock-tower position/height not resolved',
                         'Canonical tiles/manifest unchanged; relational parts are a separate render layer']}


def stage_polish(catalog, receipt, directory):
    data = build_index(catalog, receipt, directory)
    (Path(directory) / 'source_city_polish.json').write_text(json.dumps(data, sort_keys=True, separators=(',', ':'), allow_nan=False) + '\n')
    return data


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--catalog', type=Path, default=ROOT / 'data/generated/nairobi_upload_source.sqlite')
    p.add_argument('--receipt', type=Path, default=ROOT / 'data/sources/nairobi_upload.json')
    p.add_argument('--output', type=Path, default=ROOT / 'data/generated/nairobi_upload_models_v1')
    a = p.parse_args()
    result = stage_polish(a.catalog, json.loads(a.receipt.read_text()), a.output)
    print(json.dumps({k: len(result[k]) for k in ('landmarks', 'roundabouts')}))
