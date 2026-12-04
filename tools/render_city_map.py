#!/usr/bin/env python3
"""Render an SVG context map for each Kenya city from pinned sources only.

Offline. For every city in ``data/worlds/kenya_city_network.json`` this draws
the extracted corridor skeleton (trunk/primary centre-lines) and the pinned
major-feature context layers (water, railways, protected areas, dams,
airports) in a window around the city origin, using a local equirectangular
projection. The result is a CONTEXT map: it shows how the city sits in its
sourced geographic setting and where corridor fragments lie. It is NOT a city
street map — no residential streets or building footprints exist in the
pinned sources, and none are drawn.

Reproduce:
    python3 tools/acquire_major_roads.py
    python3 tools/extract_corridors.py
    python3 tools/render_city_map.py             # writes data/generated/maps/<city>.svg
    python3 tools/render_city_map.py --check     # assert every city renders non-empty
"""
import argparse
import json
import math
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from city_context_sources import load_verified, load_corridors, vertices

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_RAW = ROOT / 'data/raw/major_roads'
DEFAULT_CATALOG = ROOT / 'data/worlds/kenya_city_network.json'
DEFAULT_CORRIDORS = ROOT / 'data/generated/corridor_geometry.json'
DEFAULT_OUTDIR = ROOT / 'data/generated/maps'

HALF_DEG = 0.35          # map window half-width in degrees (~39 km)
WIDTH, HEIGHT = 960, 720
EARTH_R = 6371008.8

# layer -> (stroke, fill, stroke-width, opacity)
STYLES = {
    'water': ('#2f6fb2', '#bcd6f2', 1.2, 0.9),
    'railways': ('#8a8f98', None, 1.0, 0.8),
    'protectedAreas': ('#3f8f4f', '#cfe8d2', 1.0, 0.55),
    'corridor': ('#c0392b', None, 2.6, 0.95),
}


def load_geojson(path):
    if not path.exists():
        raise SystemExit(f'missing pinned layer: {path} (run tools/acquire_major_roads.py)')
    return load_verified(path).get('features', [])


def project(lon, lat, origin_lat, origin_lon, scale):
    """Equirectangular projection about the city origin; returns (x, y) pixels."""
    x = math.radians(lon - origin_lon) * math.cos(math.radians(origin_lat)) * EARTH_R * scale
    y = -math.radians(lat - origin_lat) * EARTH_R * scale
    return WIDTH / 2 + x, HEIGHT / 2 + y


def path_for_coords(coords, origin_lat, origin_lon, scale):
    pts = [project(lon, lat, origin_lat, origin_lon, scale) for lon, lat in coords]
    if not pts:
        return ''
    d = f'M{pts[0][0]:.1f},{pts[0][1]:.1f}'
    d += ''.join(f'L{x:.1f},{y:.1f}' for x, y in pts[1:])
    return d


def geometry_paths(geom, origin_lat, origin_lon, scale):
    """Yield (kind, path_d) for each drawable part of a GeoJSON geometry."""
    gtype = geom.get('type')
    coords = geom.get('coordinates') or []
    if gtype == 'LineString':
        yield 'line', path_for_coords(coords, origin_lat, origin_lon, scale)
    elif gtype == 'MultiLineString':
        for line in coords:
            yield 'line', path_for_coords(line, origin_lat, origin_lon, scale)
    elif gtype == 'Polygon':
        yield 'poly', ' '.join(path_for_coords(r, origin_lat, origin_lon, scale) + 'Z'
                               for r in coords if r)
    elif gtype == 'MultiPolygon':
        for poly in coords:
            yield 'poly', ' '.join(path_for_coords(r, origin_lat, origin_lon, scale) + 'Z'
                                   for r in poly if r)


def in_window(lon, lat, origin_lon, origin_lat):
    return abs(lon - origin_lon) <= HALF_DEG and abs(lat - origin_lat) <= HALF_DEG


def feature_in_window(feat, origin_lon, origin_lat):
    pts = list(vertices(feat.get('geometry') or {}))
    if not pts:
        return False
    # Bounding-box intersection retains crossing lines and enclosing polygons,
    # even when none of their vertices lies inside the city window.
    return (min(p[0] for p in pts) <= origin_lon + HALF_DEG and
            max(p[0] for p in pts) >= origin_lon - HALF_DEG and
            min(p[1] for p in pts) <= origin_lat + HALF_DEG and
            max(p[1] for p in pts) >= origin_lat - HALF_DEG)


def esc(text):
    return (str(text).replace('&', '&amp;').replace('<', '&lt;')
            .replace('>', '&gt;').replace('"', '&quot;'))


def render_city(city, layers, corridors, out_path):
    origin_lat, origin_lon = city['originLatLon']
    scale = (WIDTH / 2) / (math.radians(HALF_DEG) * math.cos(math.radians(origin_lat)) * EARTH_R)

    parts = []
    parts.append(f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{HEIGHT}" '
                 f'viewBox="0 0 {WIDTH} {HEIGHT}" font-family="sans-serif">')
    parts.append(f'<rect width="{WIDTH}" height="{HEIGHT}" fill="#f4f1e8"/>')
    parts.append(f'<title>{esc(city["name"])} — corridor + context map (pinned OSM-derived sources)</title>')

    counts = {}

    parts.append('<g>')
    # context layers first (under corridors); dams/airports are point-only
    for layer in ('protectedAreas', 'water', 'railways'):
        feats = layers[layer]
        stroke, fill, width, opacity = STYLES[layer]
        n = 0
        for feat in feats:
            if not feature_in_window(feat, origin_lon, origin_lat):
                continue
            for kind, d in geometry_paths(feat['geometry'], origin_lat, origin_lon, scale):
                if not d:
                    continue
                if kind == 'poly' and fill:
                    parts.append(f'<path d="{d}" fill="{fill}" fill-rule="evenodd" stroke="{stroke}" '
                                 f'stroke-width="{width}" fill-opacity="{opacity}" stroke-opacity="{opacity}"/>')
                else:
                    parts.append(f'<path d="{d}" fill="none" stroke="{stroke}" '
                                 f'stroke-width="{width}" stroke-opacity="{opacity}"/>')
                n += 1
        counts[layer] = n

    # point features: dams + airports
    for layer in ('dams', 'airports'):
        n = 0
        for feat in layers[layer]:
            geom = feat['geometry']
            if geom['type'] != 'Point':
                continue
            lon, lat = geom['coordinates']
            if not in_window(lon, lat, origin_lon, origin_lat):
                continue
            x, y = project(lon, lat, origin_lat, origin_lon, scale)
            props = feat.get('properties') or {}
            name = props.get('name')
            color = '#7a4fa3' if layer == 'dams' else '#333333'
            title = esc(name or props.get('osm_id') or layer)
            parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3.5" fill="{color}"><title>{title}</title></circle>')
            if name:
                parts.append(f'<text x="{x + 6:.1f}" y="{y + 15:.1f}" font-size="10" fill="{color}">{esc(name)}</text>')
            n += 1
        counts[layer] = n

    # corridor skeleton
    n_corr = 0
    for corr in corridors:
        if city['id'] not in corr.get('cities', []):
            continue
        segments = corr.get('geometryParts', [corr.get('geometry') or []])
        d = ' '.join(path_for_coords(part, origin_lat, origin_lon, scale)
                     for part in segments if part)
        if not d:
            continue
        stroke, _, width, opacity = STYLES['corridor']
        parts.append(f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{width}" '
                     f'stroke-opacity="{opacity}" stroke-linejoin="round" stroke-linecap="round"/>')
        n_corr += 1
    counts['corridor'] = n_corr

    # city origin marker
    ox, oy = project(origin_lon, origin_lat, origin_lat, origin_lon, scale)
    parts.append(f'<circle cx="{ox:.1f}" cy="{oy:.1f}" r="6" fill="#c0392b" stroke="#ffffff" stroke-width="2"/>')
    parts.append(f'<text x="{ox + 10:.1f}" y="{oy - 8:.1f}" font-size="15" font-weight="bold" '
                 f'fill="#222222">{esc(city["name"])}</text>')

    parts.append('</g>')
    # North and metric scale are projection-derived, not invented geometry.
    parts.append('<text x="928" y="38" text-anchor="middle" font-size="17">↑ N</text>')
    bar = 10000 * scale
    parts.append(f'<path d="M{WIDTH - 30 - bar:.1f},665h{bar:.1f}" stroke="#222" stroke-width="3"/>')
    parts.append(f'<text x="{WIDTH - 30 - bar / 2:.1f}" y="655" text-anchor="middle" font-size="12">10 km</text>')
    # legend + provenance note
    legend = [
        ('#c0392b', 'Corridor fragments (gaps retained; not drivable)'),
        ('#2f6fb2', 'Water body'),
        ('#8a8f98', 'Railway'),
        ('#3f8f4f', 'Protected area'),
        ('#7a4fa3', 'Dam'),
        ('#333333', 'Airport'),
    ]
    lx, ly = 12, HEIGHT - 12 - len(legend) * 16
    parts.append(f'<rect x="6" y="{ly - 16}" width="345" height="{len(legend)*16+8}" fill="white" opacity="0.94"/>')
    parts.append(f'<g font-size="11" fill="#333333">')
    for i, (color, label) in enumerate(legend):
        y = ly + i * 16
        parts.append(f'<rect x="{lx}" y="{y - 9}" width="12" height="4" fill="{color}"/>')
        parts.append(f'<text x="{lx + 18}" y="{y}">{esc(label)}</text>')
    parts.append('</g>')
    parts.append(f'<text x="{WIDTH - 12}" y="{HEIGHT - 12}" font-size="10" fill="#666666" text-anchor="end">'
                 f'© OpenStreetMap contributors · Angani layers (ODbL-1.0), pinned commit 81414c26. '
                 f'Context map only — no street grid or buildings.</text>')
    parts.append('</svg>')

    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = out_path.with_suffix('.svg.tmp')
    tmp.write_text('\n'.join(parts) + '\n')
    tmp.replace(out_path)
    return counts


def write_gallery(cities, corridors, outdir):
    """Self-contained, offline HTML review artifact; embeds generated SVGs."""
    parts = ['<!doctype html><html lang="en"><meta charset="utf-8">',
             '<meta name="viewport" content="width=device-width,initial-scale=1">',
             '<title>Kenya · source context maps</title>',
             '<style>body{margin:0;background:#eef0eb;color:#23352e;font:16px system-ui}',
             'main{max-width:1100px;margin:auto;padding:28px}h1{font-size:38px;margin:8px 0}',
             'nav{display:flex;gap:10px;flex-wrap:wrap;margin:22px 0}a{color:#175347}',
             'nav a{padding:9px 16px;background:white;border-radius:20px;text-decoration:none}',
             'section{background:white;border-radius:14px;padding:20px;margin:24px 0}',
             'svg{width:100%;height:auto;border-radius:8px}.warning{border-left:4px solid #b95439;padding:12px 20px;background:#fff6ee}',
             'p{line-height:1.6}li{margin:8px 0}footer{font-size:13px;line-height:1.7}</style>',
             '<main><small>KENYA / SOURCE REVIEW / 04 DEC 2026</small>',
             '<h1>City context maps</h1><p>Sourced geography around Kenya’s city origins.</p>',
             '<p class="warning"><b>Context only — not a completed city map.</b> Red lines are selected major-road fragments; '
             'source gaps remain separate. No street grids, buildings, terrain or continuous intercity driving have been added.</p>',
             '<nav aria-label="Cities">']
    order = sorted(cities, key=lambda c: (c['id'] not in ('nakuru', 'kisumu', 'eldoret'),
                                         next((i for i, name in enumerate(('nakuru', 'kisumu', 'eldoret'))
                                               if c['id'] == name), 3)))
    for c in order:
        parts.append(f'<a href="#{esc(c["id"])}">{esc(c["name"])}</a>')
    parts.append('</nav>')
    for c in order:
        parts.append(f'<section id="{esc(c["id"])}"><h2>{esc(c["name"])}</h2>')
        parts.append('<p>Major-feature source context · approximate city origin · no inferred road links</p>')
        parts.append((outdir / f'{c["id"]}.svg').read_text())
        parts.append('<h3>Corridor studies</h3><ul>')
        for corr in corridors:
            if c['id'] in corr['cities']:
                parts.append(f'<li>{esc(corr["name"])} — {corr["lengthKm"]} km selected source length; '
                             f'{corr.get("gapCount", "unknown")} part boundaries/gaps; <b>not source-continuous</b>.</li>')
        parts.append('</ul></section>')
    parts.append('<footer>© OpenStreetMap contributors · ODbL-1.0 · Angani-Labs-Geo-Data · '
                 'pinned commit 81414c26b31af76fad4c96c917c9355c3beb0af5.<br>'
                 'SHA-256 checked local inputs. Original OSM snapshot date unknown; simplified, not independently surveyed. '
                 'Water/rail/protected-area/dam/airport names reflect source tags, not verified operating status. '
                 'City origins are authored frame anchors. Source lengths exclude gaps and are not journey distances.<br>'
                 'Raw and derived geometry are local evaluation artifacts, not a release approval. '
                 'See docs/CITY_CONTEXT_MAPS.md for limitations and reproduction.</footer></main></html>')
    target = outdir / 'index.html'
    tmp = target.with_suffix('.html.tmp')
    tmp.write_text('\n'.join(parts) + '\n')
    tmp.replace(target)
    return target


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--raw', type=Path, default=DEFAULT_RAW)
    ap.add_argument('--catalog', type=Path, default=DEFAULT_CATALOG)
    ap.add_argument('--corridors', type=Path, default=DEFAULT_CORRIDORS)
    ap.add_argument('--outdir', type=Path, default=DEFAULT_OUTDIR)
    ap.add_argument('--check', action='store_true',
                    help='render and assert every city map is non-empty')
    args = ap.parse_args()

    catalog = json.loads(args.catalog.read_text())
    corridors_doc = load_corridors(args.corridors)
    corridors = corridors_doc.get('corridors', [])

    layers = {
        'water': load_geojson(args.raw / 'water_bodies.geojson'),
        'railways': load_geojson(args.raw / 'railways.geojson'),
        'protectedAreas': load_geojson(args.raw / 'protected_areas.geojson'),
        'dams': load_geojson(args.raw / 'dams.geojson'),
        'airports': load_geojson(args.raw / 'airports.geojson'),
    }

    failures = []
    for city in catalog['cities']:
        out_path = args.outdir / f"{city['id']}.svg"
        counts = render_city(city, layers, corridors, out_path)
        print(f"{city['id']:10s} {out_path}  " +
              ' '.join(f'{k}={v}' for k, v in counts.items()))
        if args.check and (counts.get('corridor', 0) == 0 or out_path.stat().st_size < 2000):
            failures.append(city['id'])

    gallery = write_gallery(catalog['cities'], corridors, args.outdir)
    print(f'Gallery: {gallery}')

    if args.check:
        if failures:
            print(f'map check FAILED for: {failures}')
            return 1
        print(f'map check OK: {len(catalog["cities"])} city maps rendered')
    return 0


if __name__ == '__main__':
    sys.exit(main())
