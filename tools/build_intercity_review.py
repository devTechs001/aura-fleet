#!/usr/bin/env python3
"""Build an offline, gap-preserving intercity connection research preview.

Requires verified corridor_geometry.json from extract_corridors.py. This tool
never joins endpoints, changes source coordinates or publishes driving routes.
"""
import argparse
import copy
import html
import json
import math
from pathlib import Path

from city_context_sources import load_corridors
from extract_corridors import haversine_m

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_INPUT = ROOT / 'data/generated/corridor_geometry.json'
DEFAULT_OUTPUT = ROOT / 'data/generated/intercity_review'
PRIORITY = ('rift', 'coast', 'western', 'north-rift', 'kisumu-eldoret', 'north-coast')


def compile_review(document):
    """Inspect part boundaries; endpoint distances are NOT proposed connectors."""
    if document.get('schemaVersion') != 2 or document.get('type') != 'kenya-corridor-skeleton':
        raise ValueError('Gap-preserving schema-2 corridor source required')
    corridors, seen = [], set()
    for source in document['corridors']:
        ident = source['id']
        if ident in seen:
            raise ValueError('Duplicate corridor ID')
        seen.add(ident)
        parts = source.get('geometryParts', [])
        for part in parts:
            if not isinstance(part, list) or len(part) < 2:
                raise ValueError('Each source part needs at least two points')
            for p in part:
                if (not isinstance(p, list) or len(p) != 2 or
                        any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) for v in p) or
                        not -180 <= p[0] <= 180 or not -85 <= p[1] <= 85):
                    raise ValueError('Invalid source longitude/latitude')
        gaps = []
        for index, (previous, following) in enumerate(zip(parts, parts[1:]), 1):
            gaps.append({'index': index, 'fromLonLat': previous[-1][:],
                         'toLonLat': following[0][:],
                         'endpointSeparationM': round(haversine_m([previous[-1], following[0]]), 2),
                         'status': 'unresolved-source-part-boundary', 'connectorAdded': False})
        if parts and source.get('gapCount') != len(gaps):
            raise ValueError('Source gap count does not match part boundaries')
        if source.get('sourceContinuous') and (len(parts) != 1 or source.get('segmentFailures')):
            raise ValueError('Source continuity flag contradicts geometry/failures')
        separations = [gap['endpointSeparationM'] for gap in gaps]
        corridors.append({
            'id': ident, 'name': source.get('name') or ident,
            'cities': copy.deepcopy(source.get('cities', [])),
            'geometryParts': copy.deepcopy(parts), 'gaps': gaps,
            'gapCount': len(gaps), 'partCount': len(parts),
            'selectedSourceLengthKm': round(sum(haversine_m(p) for p in parts) / 1000, 3),
            'largestEndpointSeparationM': max(separations, default=0),
            'endpointAreasReached': bool(source.get('reaches')),
            'sourceContinuous': bool(source.get('sourceContinuous')),
            'droppedWaypoints': copy.deepcopy(source.get('droppedWaypoints', [])),
            'segmentFailures': copy.deepcopy(source.get('segmentFailures', [])),
            'sourceError': source.get('error'),
            'drivable': False, 'navigationReady': False,
        })
    corridors.sort(key=lambda c: (PRIORITY.index(c['id']) if c['id'] in PRIORITY else len(PRIORITY), c['id']))
    return {'schemaVersion': 1, 'kind': 'intercity-source-gap-review',
            'source': copy.deepcopy(document['source']), 'corridorContentHash': document.get('sha256'),
            'drivable': False, 'navigationReady': False, 'connectorsAdded': 0,
            'distancePolicy': 'Geodesic endpoint separation only; not missing road length, trip distance or a proposed alignment.',
            'corridors': corridors}


def corridor_svg(corridor):
    parts = corridor['geometryParts']
    points = [p for part in parts for p in part]
    if not points:
        return '<p>No selected source geometry is available.</p>'
    min_lon, max_lon = min(p[0] for p in points), max(p[0] for p in points)
    min_lat, max_lat = min(p[1] for p in points), max(p[1] for p in points)
    cos_lat = math.cos(math.radians((min_lat + max_lat) / 2))
    scale = min(820 / max((max_lon - min_lon) * cos_lat, 1e-6), 360 / max(max_lat - min_lat, 1e-6))
    def xy(p):
        return (40 + (p[0] - min_lon) * cos_lat * scale, 400 - (p[1] - min_lat) * scale)
    elements = ['<svg viewBox="0 0 900 440" role="img" aria-label="Separate source road fragments and unresolved endpoints">',
                '<rect width="900" height="440" fill="#101e29"/>',
                '<text x="860" y="28" fill="#d3e7ee">N ↑</text>']
    for part in parts:
        coordinates = ' '.join(f'{x:.3f},{y:.3f}' for x, y in map(xy, part))
        # A separate polyline per part is essential: NEVER draw across a gap.
        elements.append(f'<polyline points="{coordinates}" fill="none" stroke="#75dcc0" stroke-width="2.4"/>')
    for gap in corridor['gaps']:
        for key, symbol in [('fromLonLat', 'A'), ('toLonLat', 'B')]:
            x, y = xy(gap[key])
            elements.append(f'<circle cx="{x:.3f}" cy="{y:.3f}" r="3.5" fill="#ffb568"><title>Gap {gap["index"]}{symbol}: {gap["endpointSeparationM"]:.2f} m endpoint separation; no connector</title></circle>')
    elements.append('</svg>')
    return ''.join(elements)


def render_review(report):
    esc = html.escape
    nav, cards = [], []
    for corridor in report['corridors']:
        ident = esc(corridor['id'], quote=True)
        nav.append(f'<a href="#{ident}">{esc(corridor["name"])}</a>')
        rows = []
        for gap in sorted(corridor['gaps'], key=lambda g: (-g['endpointSeparationM'], g['index'])):
            a, b = gap['fromLonLat'], gap['toLonLat']
            rows.append(f'<tr><td>{gap["index"]}</td><td>{gap["endpointSeparationM"]:,.2f} m</td><td>{a[1]:.6f}, {a[0]:.6f}</td><td>{b[1]:.6f}, {b[0]:.6f}</td></tr>')
        cards.append(f'''<section id="{ident}"><h2>{esc(corridor['name'])}</h2>
<p class="badge">RESEARCH ONLY · NOT DRIVABLE</p>
<p>{corridor['partCount']} source parts · <strong>{corridor['gapCount']} unresolved part boundaries</strong> · {corridor['selectedSourceLengthKm']:,.1f} km selected geometry (not trip distance)</p>
<p>Endpoint areas reached: {corridor['endpointAreasReached']} · Source-continuous: {corridor['sourceContinuous']} · Dropped review towns: {len(corridor['droppedWaypoints'])} · Failed review segments: {len(corridor['segmentFailures'])}</p>
{corridor_svg(corridor)}
<details><summary>Inspect endpoint separations — largest first</summary><div class="table"><table><thead><tr><th>Gap</th><th>Separation</th><th>A latitude, longitude</th><th>B latitude, longitude</th></tr></thead><tbody>{''.join(rows)}</tbody></table></div></details></section>''')
    source = report['source']
    return f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AuraFleet · Intercity road research</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#0b141c;color:#e0edf2;font:16px/1.6 system-ui,sans-serif}}main{{max-width:1100px;margin:auto;padding:28px}}h1{{line-height:1.15}}a{{color:#75dcc0}}nav{{display:flex;flex-wrap:wrap;gap:10px}}nav a{{padding:8px 12px;background:#20313e;border-radius:8px}}section{{margin:28px 0;padding:24px;background:#14232f;border:1px solid #304957;border-radius:14px;scroll-margin-top:15px}}svg{{width:100%;height:auto}}.badge{{color:#ffca82;font-weight:bold}}.table{{overflow:auto}}table{{border-collapse:collapse;width:100%;white-space:nowrap}}td,th{{text-align:left;padding:8px;border-bottom:1px solid #304957}}summary{{cursor:pointer}}code{{overflow-wrap:anywhere}}@media(max-width:600px){{main{{padding:14px}}section{{padding:14px}}}}
</style><main><p>AURAFLEET / CONNECTING THE FIRST CITIES</p><h1>Intercity roads: research before construction</h1>
<p class="badge">Source fragments, not completed connections. No invented roads.</p>
<p>First review priorities: Nairobi–Nakuru and Nairobi–Mombasa. Green lines are separate selected source parts. Orange circles mark unresolved endpoints; no line bridges them. Source simplification and approximate graph snapping do not establish physical joins or legal access.</p>
<p>{esc(report['distancePolicy'])} Bridges, ferries, direction/access restrictions and terrain require richer source extracts. This preview is a connection-research tool, not the 3D driving client.</p>
<nav>{''.join(nav)}</nav>{''.join(cards)}
<footer><p>{esc(source.get('attribution', ''))} · {esc(source.get('license', ''))}</p><p>Pinned source: <code>{esc(source['repository'])}@{esc(source['commit'])}</code>. Snapshot date unknown; not verified current road conditions.</p><p><a href="review.json">Download the gap review JSON</a></p></footer></main></html>'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=DEFAULT_INPUT)
    parser.add_argument('--output-dir', type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    report = compile_review(load_corridors(args.input))
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / 'review.json').write_text(json.dumps(report, ensure_ascii=False, allow_nan=False, indent=2) + '\n', encoding='utf-8')
    (args.output_dir / 'index.html').write_text(render_review(report), encoding='utf-8')
    for corridor in report['corridors']:
        print(f'{corridor["id"]}: {corridor["gapCount"]} gaps; largest endpoint separation {corridor["largestEndpointSeparationM"]:,.2f} m; drivable=False')
    print(f'Preview: {args.output_dir / "index.html"}')


if __name__ == '__main__':
    main()
