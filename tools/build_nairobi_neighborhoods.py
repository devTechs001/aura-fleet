"""Bounded cached building construction and independent Thika-side road pieces.

Retain complete source polygons; never complete gaps, relocate source plans or
promote inferred heights/crossings to surveyed geometry or driving topology.
"""
import copy
import re
from urllib.parse import urlparse
from acquire_nairobi_landmarks import verified
from build_nairobi_approaches import compile_approaches
from build_nairobi_south_study import source_geometry, measure_ring
from import_osm_world import LocalFrame, valid_footprint

BOUNDS = {'upper-hill': (-1.32, -1.285, 36.80, 36.835),
          'thika-side': (-1.29, -1.19, 36.83, 36.91)}


def compile_neighborhoods(plan, building_raw, road_raw, road_source, *, excluded_buildings=(), excluded_roads=()):
    if type(plan.get('schemaVersion')) is not int or plan['schemaVersion'] != 1 or {r.get('id') for r in plan.get('regions', [])} != set(BOUNDS) or len(plan['regions']) != 2:
        raise ValueError('Invalid bounded neighborhood regions')
    source = verified(building_raw, plan['buildingSource'])
    frame = LocalFrame(-1.3064, 36.8255)
    seen_buildings, seen_roads = set(excluded_buildings), set(excluded_roads)
    regions = []
    for spec in plan['regions']:
        ident = spec['id']
        ids, roads = spec.get('buildingWayIds', []), spec.get('roadWayIds', [])
        for values, maximum, seen in [(ids, 400, seen_buildings), (roads, 160, seen_roads)]:
            if not isinstance(values, list) or not values or len(values) > maximum or any(type(v) is not int or v <= 0 for v in values) or len(set(values)) != len(values) or set(values).intersection(seen):
                raise ValueError('Invalid/repeated neighborhood allowlist')
            seen.update(values)
        buildings = []
        for way_id in ids:
            matches = [e for e in source['elements'] if e.get('type') == 'way' and e.get('id') == way_id]
            if len(matches) != 1:
                raise ValueError('Missing/duplicate neighborhood building')
            e = matches[0]
            g = source_geometry(e, True, bounds=BOUNDS[ident])
            if len(g) > 256:
                raise ValueError('Excessive neighborhood polygon')
            tags = e.get('tags', {})
            if tags.get('building', 'no') in ('no', 'construction', 'roof') or tags.get('layer', '0') != '0' or tags.get('building:part', 'no') != 'no':
                raise ValueError('Not a complete ground building')
            levels = tags.get('building:levels', '')
            if not isinstance(levels, str) or not levels.isdecimal() or not 1 <= int(levels) <= 60:
                raise ValueError('Invalid neighborhood source levels')
            points = [list(frame.project(p['lat'], p['lon'])) for p in g[:-1]]
            if not valid_footprint(points):
                raise ValueError('Invalid neighborhood footprint')
            height_tag = tags.get('height', '')
            tagged_height = isinstance(height_tag, str) and re.fullmatch(r'[0-9]+(?:\.[0-9]+)?(?: m)?', height_tag)
            height = float(height_tag.removesuffix(' m')) if tagged_height else None
            if height is not None and not .5 <= height <= 300:
                raise ValueError('Invalid neighborhood tagged height')
            height_status = 'Source-tagged height, not an independently measured height' if height is not None else 'Artistic 3.2 m per source-tagged level; source height absent or not a valid metre value'
            buildings.append({'sourceId': 'way/'+str(way_id), 'name': tags.get('name', 'Unnamed source building · way/'+str(way_id)),
                              'sourceGeometry': copy.deepcopy(g), 'nodeIds': e['nodes'][:], 'tags': copy.deepcopy(tags),
                              'footprint': points, 'dimensions': measure_ring(points), 'floors': int(levels),
                              'heightM': height if height is not None else round(int(levels)*3.2, 6), 'heightStatus': height_status,
                              'identityStatus': 'source-tag-only-not-independent-landmark-identification',
                              'sourceUrl': plan['buildingSource']['url'], 'sha256': plan['buildingSource']['sha256'],
                              'snapshotDate': source['osm3s']['timestamp_osm_base']})
        south, north, west, east = BOUNDS[ident]
        lines = compile_approaches(road_raw, {'schemaVersion': 1, 'filename': 'roads_major.geojson',
                                  'sha256': road_source['files']['roads_major.geojson']['sha256'], 'wayIds': roads,
                                  'policy': plan['policy'], 'missingCoverage': plan['missingCoverage']},
                                  road_source, max_features=160, bounds=(west, east, south, north))
        views = copy.deepcopy(spec.get('views', []))
        if not 1 <= len(views) <= 5:
            raise ValueError('Invalid bounded neighborhood views')
        view_ids = set()
        for view in views:
            key = view.get('id', '')
            if not isinstance(key, str) or not re.fullmatch(ident+r'-[a-z0-9-]{1,40}', key) or key in view_ids:
                raise ValueError('Invalid neighborhood view identity')
            view_ids.add(key)
            if type(view.get('buildingWayId')) is not int or view['buildingWayId'] not in ids or not isinstance(view.get('name'), str) or not view['name'].strip():
                raise ValueError('Unbound neighborhood camera')
            for field in ('url',):
                parsed = urlparse(view.get(field, ''))
                if parsed.scheme != 'https' or not parsed.netloc:
                    raise ValueError('Missing neighborhood view evidence')
            b = next(b for b in buildings if b['sourceId'] == 'way/'+str(view['buildingWayId']))
            view['point'] = [sum(p[i] for p in b['footprint'])/len(b['footprint']) for i in (0, 1)]
            view['status'] = 'Area camera anchored to retained source footprint, not a precinct boundary or exact entrance. '+view.get('status', '')
        regions.append({'id': ident, 'name': spec['name'], 'buildings': buildings, 'approaches': lines['approaches'], 'views': views})
    return {'schemaVersion': 1, 'frame': copy.deepcopy(lines['frame']), 'mapPlacement': False,
            'navigationReady': False, 'collision': False, 'connectionPolicy': 'none-no-inferred-joins',
            'regions': regions, 'policy': plan['policy'], 'buildingSource': copy.deepcopy(plan['buildingSource']),
            'roadSource': copy.deepcopy(lines['source']), 'missingCoverage': copy.deepcopy(plan['missingCoverage']),
            'research': copy.deepcopy(plan.get('research', [])), 'pending': copy.deepcopy(plan.get('pending', []))}
