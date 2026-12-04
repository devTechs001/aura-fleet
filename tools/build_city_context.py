#!/usr/bin/env python3
"""Build per-city geographic context from the pinned Angani major-feature layers.

Offline. Reads the hash-verified context layers in ``data/raw/major_roads/``
(water bodies, railways, protected areas, dams, airports) plus the extracted
corridor skeleton, and for every city in ``data/worlds/kenya_city_network.json``
records the nearest features within a search radius and the corridors
that connect the city to the network.

This is CONTEXT only: it places each city in its sourced geographic setting
(lakes, rail lines, protected areas, airports). It does NOT provide a city
street grid or building footprints; those still require a pinned per-city OSM
extract. See ``data/sources/kenya_major_roads_mirror.json``.

Reproduce:
    python3 tools/acquire_major_roads.py
    python3 tools/extract_corridors.py
    python3 tools/build_city_context.py            # writes data/generated/city_context.json
    python3 tools/build_city_context.py --check    # assert every city has context
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from city_context_sources import load_verified, load_corridors, geometry_distance_km

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'data/sources/kenya_major_roads_mirror.json'
DEFAULT_RAW = ROOT / 'data/raw/major_roads'
DEFAULT_CATALOG = ROOT / 'data/worlds/kenya_city_network.json'
DEFAULT_CORRIDORS = ROOT / 'data/generated/corridor_geometry.json'
DEFAULT_OUTPUT = ROOT / 'data/generated/city_context.json'

EARTH_R = 6371008.8
SEARCH_KM = 40.0        # nearest-feature search radius around each city origin
NEAREST_PER_LAYER = 5   # keep at most this many features per layer

LAYERS = {
    'water': 'water_bodies.geojson',
    'railways': 'railways.geojson',
    'protectedAreas': 'protected_areas.geojson',
    'dams': 'dams.geojson',
    'airports': 'airports.geojson',
}


def haversine_km(lat1, lon1, lat2, lon2):
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_R * math.asin(math.sqrt(a)) / 1000.0


def iter_coords(geom):
    """Yield every (lon, lat) vertex of a GeoJSON geometry."""
    gtype = geom.get('type')
    coords = geom.get('coordinates') or []
    if gtype == 'Point':
        if coords:
            yield coords
    elif gtype in ('LineString', 'MultiPoint'):
        yield from coords
    elif gtype in ('Polygon', 'MultiLineString'):
        for ring in coords:
            yield from ring
    elif gtype == 'MultiPolygon':
        for poly in coords:
            for ring in poly:
                yield from ring


def feature_anchor(feat):
    """Representative (lon, lat) for a feature: centroid of its vertices."""
    pts = list(iter_coords(feat.get('geometry') or {}))
    if not pts:
        return None
    lon = sum(p[0] for p in pts) / len(pts)
    lat = sum(p[1] for p in pts) / len(pts)
    return lon, lat


def load_layer(raw_dir, filename, manifest=MANIFEST):
    path = raw_dir / filename
    if not path.exists():
        raise SystemExit(f'missing pinned layer: {path} (run tools/acquire_major_roads.py)')
    data = load_verified(path, manifest)
    out = []
    for feat in data.get('features', []):
        anchor = feature_anchor(feat)
        if anchor is None:
            continue
        props = feat.get('properties') or {}
        out.append({
            'name': props.get('name') or props.get('ref') or props.get('osm_id'),
            'kind': props.get('natural') or props.get('aeroway')
                    or props.get('waterway') or props.get('railway')
                    or props.get('leisure') or feat['geometry']['type'],
            'osmId': props.get('osm_id'),
            'lon': round(anchor[0], 6),
            'lat': round(anchor[1], 6),
            '_geometry': feat['geometry'],
        })
    return out


def nearest(city_lat, city_lon, features, limit=NEAREST_PER_LAYER, radius_km=SEARCH_KM):
    scored = []
    for f in features:
        d = (geometry_distance_km(f['_geometry'], city_lat, city_lon)
             if '_geometry' in f else haversine_km(city_lat, city_lon, f['lat'], f['lon']))
        if d <= radius_km:
            scored.append((d, f))
    scored.sort(key=lambda t: t[0])
    return [{**{k: v for k, v in f.items() if k not in ('_geometry', 'lon', 'lat')},
             'distanceKm': round(d, 2)} for d, f in scored[:limit]]


def build_context(catalog, layers, corridors_doc):
    corridor_by_city = {}
    for corr in corridors_doc.get('corridors', []):
        for city_id in corr.get('cities', []):
            corridor_by_city.setdefault(city_id, []).append({
                'id': corr['id'],
                'name': corr['name'],
                'lengthKm': corr.get('lengthKm'),
                'reaches': corr.get('reaches'),
                'sourceContinuous': corr.get('sourceContinuous', False),
                'drivable': False,
            })
    cities = []
    for city in catalog['cities']:
        lat, lon = city['originLatLon']
        entry = {
            'id': city['id'],
            'name': city['name'],
            'originLatLon': [lat, lon],
            'corridors': corridor_by_city.get(city['id'], []),
            'context': {layer: nearest(lat, lon, feats)
                        for layer, feats in layers.items()},
        }
        cities.append(entry)
    return cities


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--raw', type=Path, default=DEFAULT_RAW)
    ap.add_argument('--catalog', type=Path, default=DEFAULT_CATALOG)
    ap.add_argument('--corridors', type=Path, default=DEFAULT_CORRIDORS)
    ap.add_argument('--output', type=Path, default=DEFAULT_OUTPUT)
    ap.add_argument('--check', action='store_true',
                    help='assert every city has at least one corridor study and one context feature')
    args = ap.parse_args()

    catalog = json.loads(args.catalog.read_text())
    corridors_doc = load_corridors(args.corridors)
    layers = {layer: load_layer(args.raw, fn) for layer, fn in LAYERS.items()}

    cities = build_context(catalog, layers, corridors_doc)

    if args.check:
        problems = []
        for c in cities:
            if not c['corridors']:
                problems.append(f"{c['id']}: no corridor study")
            if not any(c['context'].values()):
                problems.append(f"{c['id']}: no context features within {SEARCH_KM} km")
        if problems:
            print('city context check FAILED:')
            for p in problems:
                print(f'  [FAIL] {p}')
            return 1
        print(f'city context check OK: {len(cities)} cities have corridor + context')
        return 0

    doc = {
        'schemaVersion': 1,
        'type': 'kenya-city-context',
        'drivable': False,
        'generated': '2026-12-04',
        'status': 'context-from-pinned-major-feature-layers',
        'note': ('Nearest water/railway/protected-area/dam/airport features (unnamed use OSM IDs) '
                 'around each city origin, from the pinned ODbL Angani layers, plus '
                 'the corridor-skeleton connections. Context only: no city street '
                 'grid or building footprints.'),
        'source': {
            'manifest': 'data/sources/kenya_major_roads_mirror.json',
            'repository': 'gflexx/Angani-Labs-Geo-Data',
            'commit': '81414c26b31af76fad4c96c917c9355c3beb0af5',
            'attribution': '© OpenStreetMap contributors',
            'license': 'ODbL-1.0',
            'searchRadiusKm': SEARCH_KM,
            'distanceMethod': 'local-equirectangular-to-geometry; approximate km',
            'layerSha256': {fn: json.loads(MANIFEST.read_text())['files'][fn]['sha256']
                            for fn in LAYERS.values()},
        },
        'cities': cities,
    }
    body = json.dumps(doc, indent=1, sort_keys=True)
    doc['sha256'] = hashlib.sha256(body.encode()).hexdigest()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    tmp = args.output.with_suffix(args.output.suffix + '.tmp')
    tmp.write_text(json.dumps(doc, indent=1, sort_keys=True) + '\n')
    tmp.replace(args.output)
    print(f'Wrote {args.output} (sha256:{doc["sha256"][:16]})')
    return 0


if __name__ == '__main__':
    sys.exit(main())
