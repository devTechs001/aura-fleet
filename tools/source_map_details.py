"""Bounded source-detail records for disk-catalog city tiles.

Whole original ways/nodes only. No road joins, surveyed heights or network claims.
Polygon members/unsupported grades remain deferred, never patched into new shapes.
"""
import json
import math

from import_osm_world import LocalFrame, valid_footprint


def kind_for(tags, node=False):
    if node:
        if tags.get('natural') == 'tree': return 'tree'
        if tags.get('highway') == 'street_lamp': return 'lamp'
        if tags.get('power') in {'pole', 'tower'}: return 'utility'
        if tags.get('barrier') in {'gate', 'lift_gate', 'entrance', 'swing_gate', 'bollard'}: return 'opening'
        if tags.get('place') in {'city', 'town', 'suburb', 'quarter', 'neighbourhood', 'village'}: return 'place'
        return None
    if tags.get('barrier') in {'wall', 'fence', 'hedge', 'guard_rail', 'retaining_wall'}: return 'boundary'
    if tags.get('waterway') in {'drain', 'ditch', 'stream', 'river', 'canal'}: return 'waterway'
    if tags.get('natural') == 'water' or tags.get('water'): return 'water'
    if tags.get('landuse') in {'forest', 'grass', 'meadow', 'farmland', 'recreation_ground', 'cemetery'} or tags.get('leisure') in {'park', 'garden'} or tags.get('natural') in {'wood', 'scrub', 'grassland'}: return 'green'
    return None


def records(conn, origin, cell_size, source_nodes, omitted):
    """Yield (owner grid, exact source feature) one record at a time."""
    conn.execute('CREATE TEMP TABLE IF NOT EXISTS detail_polygon_members(id INTEGER PRIMARY KEY)')
    conn.execute("INSERT OR IGNORE INTO detail_polygon_members SELECT CAST(json_extract(m.value,'$.ref') AS INTEGER) FROM relations,json_each(relations.members) AS m WHERE json_extract(relations.tags,'$.type') IN ('multipolygon','building') AND json_extract(m.value,'$.type')='way'")
    frame = LocalFrame(*origin)
    for ident, lat, lon, raw, x, y, cx, cy in conn.execute("SELECT id,lat,lon,tags,x,y,cx,cy FROM nodes WHERE tags!='{}' ORDER BY id"):
        tags = json.loads(raw); kind = kind_for(tags, True)
        if not kind: continue
        local = LocalFrame(*frame.inverse((cx+.5)*cell_size, (cy+.5)*cell_size))
        yield (cx, cy), {'sourceId':f'node/{ident}', 'kind':kind, 'tags':tags,
                         'points':[list(local.project(lat, lon))], 'nodeIds':[ident],
                         'displayStatus':'mapped-location-illustrative-symbol-not-surveyed'}
    for ident, raw_refs, raw_tags in conn.execute('SELECT id,refs,tags FROM ways ORDER BY id'):
        tags = json.loads(raw_tags); kind = kind_for(tags)
        if not kind: continue
        refs = json.loads(raw_refs); reason = None
        if len(refs)<2 or len(refs)>4096: reason='unsupported-detail-way-size'
        elif tags.get('bridge','no')!='no' or tags.get('tunnel','no')!='no' or tags.get('layer','0') not in {'0',''}: reason='detail-grade-unresolved'
        if reason:
            omitted({'sourceId':f'way/{ident}', 'reason':reason}); continue
        nodes = source_nodes(conn, refs); first=nodes[refs[0]]; key=(first['cx'],first['cy'])
        local=LocalFrame(*frame.inverse((key[0]+.5)*cell_size,(key[1]+.5)*cell_size))
        points=[list(local.project(nodes[n]['lat'],nodes[n]['lon'])) for n in refs]
        if any(math.hypot(*p)>30000 for p in points): reason='whole-detail-exceeds-local-radius'
        elif kind in {'water','green'}:
            if conn.execute('SELECT 1 FROM detail_polygon_members WHERE id=?', (ident,)).fetchone(): reason='detail-relation-polygon-needs-assembly'
            elif refs[0]!=refs[-1] or not valid_footprint(points[:-1]): reason='detail-polygon-not-simple-closed-ring'
        if reason:
            omitted({'sourceId':f'way/{ident}', 'reason':reason}); continue
        yield key, {'sourceId':f'way/{ident}', 'kind':kind, 'tags':tags, 'points':points,
                    'nodeIds':refs, 'displayStatus':'source-plan-flat-symbolic-not-surveyed-infrastructure'}
