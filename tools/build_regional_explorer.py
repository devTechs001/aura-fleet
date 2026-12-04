#!/usr/bin/env python3
"""Build offline, content-addressed county/geofeature review cells.

All 47 counties from pinned OSM-derived records; major-road and context features
are selected by bbox INTERSECTION, not county ownership. No invented joins,
terrain or buildings. Optional existing city worlds provide source-footprint
prisms only, verified against the existing city acquisition manifests.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

from acquire_counties import verified, RAW as COUNTY_RAW, MANIFEST as COUNTY_MANIFEST
from city_context_sources import load_verified, MANIFEST as FEATURE_MANIFEST, vertices
from build_city_network import atomic_json, encode_json, city_payload

ROOT = Path(__file__).resolve().parents[1]
LAYERS = {'roads': 'roads_major.geojson', 'railways': 'railways.geojson',
          'water': 'water_bodies.geojson', 'protected': 'protected_areas.geojson',
          'dams': 'dams.geojson', 'airports': 'airports.geojson'}
EARTH_R = 6371008.8


def bounds(geom):
    pts = list(vertices(geom))
    if not pts or any(len(p) != 2 or any(not math.isfinite(v) for v in p) for p in pts):
        raise ValueError('Empty/nonfinite source geometry')
    return [min(p[0] for p in pts), min(p[1] for p in pts),
            max(p[0] for p in pts), max(p[1] for p in pts)]


def intersects(a, b):
    return a[0] <= b[2] and a[2] >= b[0] and a[1] <= b[3] and a[3] >= b[1]


def in_ring(point, ring):
    x, y = point
    inside = False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a[1] > y) != (b[1] > y) and x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]):
            inside = not inside
    return inside


def contains(point, geom):
    polys = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
    return any(poly and in_ring(point, poly[0]) and not any(in_ring(point, h) for h in poly[1:])
               for poly in polys)


def projected(point, origin):
    lat, lon = origin
    return [(point[0] - lon) * math.pi / 180 * EARTH_R * math.cos(math.radians(lat)),
            (point[1] - lat) * math.pi / 180 * EARTH_R]


def load_counties(raw, spec=None):
    result = []
    spec = spec or json.loads(COUNTY_MANIFEST.read_text())
    for name in sorted(n for n in spec['files'] if n.startswith('counties/')):
        path = raw / name
        record = json.loads(path.read_text())
        if record['osm_type'] != 'R' or record['admin_level'] != 4 or record['country_code'] != 'ke':
            raise ValueError('County identity/type mismatch')
        collection = json.loads((raw / 'geojson' / path.name).read_text())
        geometries = collection['geometries']
        if len(geometries) != 1 or geometries[0]['type'] not in ('Polygon', 'MultiPolygon'):
            raise ValueError('Expected one polygonal county geometry')
        geom = geometries[0]
        bb = bounds(geom)
        point = record['centroid']['coordinates']
        if not (bb[0] <= point[0] <= bb[2] and bb[1] <= point[1] <= bb[3]):
            raise ValueError('County centroid outside source bounding box')
        result.append({'id': path.stem, 'name': record['localname'].removesuffix(' County'),
                       'sourceId': f"relation/{record['osm_id']}",
                       'originLatLon': [point[1], point[0]], 'boundsLonLat': bb,
                       'geometry': geom})
    if len(result) != 47 or len({c['sourceId'] for c in result}) != 47:
        raise ValueError('Expected 47 distinct source counties')
    return result


def feature_record(feature, filename):
    props = feature.get('properties') or {}
    ident = props.get('osm_id')
    if not ident:
        raise ValueError(f'Missing source ID in {filename}')
    geom = feature['geometry']
    return {'sourceId': str(ident), 'sourceFile': filename,
            'name': str(props.get('name') or props.get('ref') or ident),
            'tags': props, 'geometry': geom, 'boundsLonLat': bounds(geom)}


def load_city_layers(worlds):
    """No implicit pickup of arbitrary files; explicit reviewed city worlds only."""
    result, streets = [], []
    known = {c['id'] for c in json.loads((ROOT / 'data/worlds/kenya_city_network.json').read_text())['cities']}
    for ident, path in worlds.items():
        if ident not in known:
            raise ValueError('City not present in source construction catalog')
        world = json.loads(Path(path).read_text())
        payload = city_payload(world, ident)
        manifest = json.loads((ROOT / f'data/sources/{ident}_mirror.json').read_text())
        source = payload['source']
        if (source.get('mirrorSha256') != manifest['sha256'] or
                source.get('mirrorCommit') != manifest['commit'] or source['url'] != manifest['url']):
            raise ValueError('Building source hash differs from acquisition pin')
        geo = payload['geo']
        r = geo['earthRadiusM']
        def lonlat(p):
            return [geo['referenceLon'] + p[0] / (r * math.cos(math.radians(geo['referenceLat']))) * 180 / math.pi,
                    geo['referenceLat'] + p[1] / r * 180 / math.pi]
        seen = set()
        for lane in payload['lanes']:
            nodes = tuple(lane['source']['nodeIds'])
            key = min(nodes, tuple(reversed(nodes)))
            if key in seen:
                continue
            seen.add(key)
            geom = {'type': 'LineString', 'coordinates': [lonlat(p) for p in lane['points']]}
            streets.append({'sourceId': f"way/{lane['source']['wayId']}/segment/{lane['id']}",
                            'sourceFile': f'{ident}_mirror.json', 'name': lane['source']['tags'].get('name') or 'Unnamed source street',
                            'tags': lane['source']['tags'], 'geometry': geom, 'boundsLonLat': bounds(geom)})
        for b in payload['buildings']:
            ring = [lonlat(p) for p in b['footprint']]
            geom = {'type': 'Polygon', 'coordinates': [ring]}
            result.append({'sourceId': b['sourceId'], 'sourceFile': f'{ident}_mirror.json',
                           'name': str(b['sourceId']), 'tags': {}, 'geometry': geom,
                           'boundsLonLat': bounds(geom), 'heightM': b['heightM'],
                           'heightStatus': b['heightStatus']})
    return result, streets


def build(county_raw, raw, output, worlds=None):
    county_spec = verified(county_raw)
    feature_spec = json.loads(FEATURE_MANIFEST.read_text())
    counties = load_counties(county_raw, county_spec)
    layers = {layer: [feature_record(f, filename) for f in load_verified(raw / filename)['features']]
              for layer, filename in LAYERS.items()}
    layers['buildings'], layers['streets'] = load_city_layers(worlds or {})
    settlements = [feature_record(f, 'settlements.geojson') for f in
                   load_verified(raw / 'settlements.geojson')['features']
                   if (f.get('properties') or {}).get('place') in ('city', 'town')]
    index = {'schemaVersion': 1, 'type': 'kenya-regional-explorer', 'counties': [],
             'navigationReady': False, 'terrain': {'status': 'awaiting-dem', 'elevationSampled': False},
             'sources': [{'manifest': str(COUNTY_MANIFEST.relative_to(ROOT)),
                          'commit': county_spec['commit'], 'files': county_spec['files']},
                         {'manifest': str(FEATURE_MANIFEST.relative_to(ROOT)),
                          'commit': feature_spec['commit'], 'files': feature_spec['files']}],
             'attribution': '© OpenStreetMap contributors · ODbL-1.0',
             'buildingInputs': [{'city': ident, 'compiledSha256': hashlib.sha256(Path(path).read_bytes()).hexdigest(),
                                 'manifest': f'data/sources/{ident}_mirror.json'}
                                for ident, path in (worlds or {}).items()],
             'limitations': ['Historical unverified OSM-derived geometry, not legal boundaries or navigation',
                            'Features selected by bounding-box intersection; may cross or lie outside the county',
                            'Flat datum only. No DEM, invented mountains, land cover or terrain collision',
                            'Railways are separate source parts, not connected/traversable track or verified operations',
                            'Buildings only from explicitly supplied city worlds; most counties have no building extract',
                            'Scene lighting/haze are authored preview settings, not measured weather or land cover']}
    for county in counties:
        bb = county['boundsLonLat']
        selected = {layer: [f for f in feats if intersects(bb, f['boundsLonLat'])]
                    for layer, feats in layers.items()}
        places = [f for f in settlements if intersects(bb, f['boundsLonLat']) and
                  contains(f['geometry']['coordinates'], county['geometry'])]
        points = sum(len(list(vertices(f['geometry']))) for feats in selected.values() for f in feats)
        if points > 1000000:
            raise ValueError('County vertex budget exceeded')
        doc = {'schemaVersion': 1, 'type': 'source-county-context', **county,
               'layers': selected, 'settlements': places, 'pointCount': points,
               'navigationReady': False, 'terrainStatus': 'awaiting-dem',
               'buildingStatus': 'partial-source-prisms' if selected['buildings'] else 'awaiting-city-extract'}
        digest = hashlib.sha256(encode_json(doc)).hexdigest()
        filename = county['id'] + '-' + digest[:20] + '.json'
        atomic_json(output / filename, doc)
        index['counties'].append({k: county[k] for k in ('id', 'name', 'sourceId', 'originLatLon', 'boundsLonLat')} |
                                {'file': filename, 'sha256': digest, 'pointCount': points,
                                 'counts': {key: len(feats) for key, feats in selected.items()},
                                 'settlements': [{'name': p['name'], 'sourceId': p['sourceId'],
                                                  'lonLat': p['geometry']['coordinates']} for p in places],
                                 'buildingStatus': doc['buildingStatus']})
    atomic_json(output / 'index.json', index)  # publish after all cells succeeded
    return index


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--raw', type=Path, default=ROOT / 'data/raw/major_roads')
    ap.add_argument('--county-raw', type=Path, default=COUNTY_RAW)
    ap.add_argument('--output', type=Path, default=ROOT / 'data/generated/regions')
    ap.add_argument('--world', action='append', default=[], metavar='CITY=FILE')
    args = ap.parse_args()
    try:
        worlds = dict(item.split('=', 1) for item in args.world)
        doc = build(args.county_raw, args.raw, args.output, worlds)
        print(f"Published {len(doc['counties'])} counties / "
              f"{sum(len(c['settlements']) for c in doc['counties'])} sourced town/city anchors to {args.output}")
    except (OSError, ValueError, KeyError, TypeError) as exc:
        ap.exit(2, f'Regional build failed: {exc}\n')


if __name__ == '__main__':
    main()
