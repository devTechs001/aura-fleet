"""Bounded source-only bulk context plus explicitly authored landmark references."""
import copy
import math
import re
from urllib.parse import urlparse
from acquire_nairobi_landmarks import verified
from build_nairobi_approaches import compile_approaches
from build_nairobi_south_study import source_geometry, measure_ring
from import_osm_world import LocalFrame, valid_footprint


def compile_bulk(plan, building_raw, road_raw, road_source, *, excluded_buildings=(), excluded_roads=()):
    if type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1:
        raise ValueError('Invalid bulk schema')
    lines = compile_approaches(road_raw, plan, road_source, max_features=160,
                              bounds=(36.825, 36.925, -1.36, -1.305))
    if set(plan['wayIds']).intersection(excluded_roads):
        raise ValueError('Repeated existing road in bulk context')
    ids = plan.get('buildingWayIds', [])
    if not 1 <= len(ids) <= 64 or any(type(i) is not int or i <= 0 for i in ids) or len(set(ids)) != len(ids) or set(ids).intersection(excluded_buildings):
        raise ValueError('Invalid bulk building allowlist')
    source = verified(building_raw, plan['buildingSource'])
    frame = LocalFrame(-1.3064, 36.8255)
    buildings = []
    for ident in ids:
        matches = [e for e in source['elements'] if e.get('type') == 'way' and e.get('id') == ident]
        if len(matches) != 1:
            raise ValueError('Missing/duplicate bulk building')
        e = matches[0]
        g = source_geometry(e, True, bounds=(-1.36, -1.305, 36.825, 36.925))
        tags = e.get('tags', {})
        if tags.get('building', 'no') == 'no' or tags.get('layer', '0') != '0':
            raise ValueError('Not ground building')
        # No guessed floors or silhouette scaling: reuse the existing source-level convention.
        levels = tags.get('building:levels', '')
        if not isinstance(levels, str) or not levels.isdecimal() or not 1 <= int(levels) <= 60:
            raise ValueError('Invalid bulk building levels')
        ring = [list(frame.project(p['lat'], p['lon'])) for p in g[:-1]]
        if not valid_footprint(ring):
            raise ValueError('Invalid bulk building polygon')
        buildings.append({'sourceId': 'way/'+str(ident), 'name': tags.get('name', 'Unnamed source building · way/'+str(ident)),
                          'footprint': ring, 'sourceGeometry': copy.deepcopy(g), 'nodeIds': e['nodes'][:],
                          'tags': copy.deepcopy(tags), 'dimensions': measure_ring(ring), 'floors': int(levels),
                          'heightM': int(levels)*3.2, 'heightStatus': 'Artistic 3.2 m per source-tagged level',
                          'identityStatus': 'source-tag-only-not-independently-confirmed',
                          'sourceUrl': plan['buildingSource']['url'], 'sha256': plan['buildingSource']['sha256'],
                          'snapshotDate': source['osm3s']['timestamp_osm_base']})
    refs, areas = copy.deepcopy(plan.get('references', [])), copy.deepcopy(plan.get('areas', []))
    if not 1 <= len(refs) <= 8 or not 1 <= len(areas) <= 4:
        raise ValueError('Invalid bounded bulk research register')
    seen = set()
    for r in refs + areas:
        ident = r.get('id')
        if not isinstance(ident, str) or not re.fullmatch(r'[a-z][a-z0-9-]{0,63}', ident) or ident in seen or ident in {'sameer', 'airtel', 'gm', 'nyayo', 'roads', 'overview', 'nextgen', 'lab-allied', 'im-panari', 'sameer-gate', 'toll-airtel', 'toll-nextgen', 'toll-assembly', 'mombasa-bulk', 'nairobi-west', 'south-residential', 'airtel-routes', 'haile', 'bunyala', 'nyayo-junction', 'bs', 'commercial', 'odeon'}:
            raise ValueError('Invalid unique bulk research identity')
        seen.add(ident)
        lat, lon = r.get('lat'), r.get('lon')
        if any(type(v) not in (float, int) or not math.isfinite(v) for v in [lat, lon]) or not -1.36 < lat < -1.305 or not 36.825 < lon < 36.925:
            raise ValueError('Invalid bounded bulk reference position')
        for key in ['positionUrl', 'identityUrl']:
            u = urlparse(r.get(key, ''))
            if u.scheme != 'https' or not u.netloc:
                raise ValueError('Missing bulk research evidence URL')
        for key in ['name', 'positionStatus', 'modelStatus'] if r in refs else ['name', 'status']:
            if not isinstance(r.get(key), str) or not r[key].strip():
                raise ValueError('Missing explicit bulk reference status')
        r.update(point=list(frame.project(lat, lon)), footprint=None, heightM=None)
    for r in refs:
        if r.get('kind') not in ['retail', 'eka', 'ole', 'panari', 'boma', 'southfield']:
            raise ValueError('Unknown bulk reference type')
        for key in ['widthM', 'depthM']:
            v = r.get(key)
            if type(v) not in (int, float) or not math.isfinite(v) or not 30 <= v <= 120:
                raise ValueError('Invalid authored bulk envelope')
    return {**lines, 'connectionPolicy': 'none-no-inferred-joins', 'rendering': 'source-alignments-with-artistic-road-surfaces',
            'buildings': buildings, 'references': refs, 'areas': areas, 'nextPasses': copy.deepcopy(plan.get('nextPasses', [])),
            'displayAssumptions': {'groundWidthM': 9, 'primaryWidthM': 6, 'expresswayWidthM': 8, 'expresswayTopM': 8, 'groundTopM': .12, 'shoulderM': .5, 'edgePaintM': .10,
                                   'status': 'Artistic pavement cross-sections, shoulders, edge paint and default elevations on retained source alignments; no measured lane counts, inferred joins or verified grade profiles'}}
