#!/usr/bin/env python3
"""Extract Kenya intercity corridor skeleton from the pinned major-roads source.

Offline. Reads the hash-verified ``roads_major.geojson`` (trunk/primary/motorway
LineStrings) plus ``settlements.geojson`` anchors, and the corridor definitions
in ``data/worlds/kenya_city_network.json``. Each corridor is walked as a sequence
of segments between its documented review towns; every segment solves a
shortest-path (by true length) through the major-road graph inside a buffered
band. Source gaps stay separate; approximate endpoint reach is not continuity.

Output is a CORRIDOR SKELETON only: trunk/primary centre-lines, no lanes, no
access or turn restrictions, no surfaces, no elevation, simplified geometry. It
is explicitly NOT navigation- or driving-ready. See
``docs/research/rift_western_corridors.md``.

Reproduce:
    python3 tools/acquire_major_roads.py --fetch
    python3 tools/extract_corridors.py            # writes data/generated/corridor_geometry.json
    python3 tools/extract_corridors.py --check    # assert every corridor reaches both ends
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import sys
import tempfile
from city_context_sources import load_verified

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'data/sources/kenya_major_roads_mirror.json'
DEFAULT_ROADS = ROOT / 'data/raw/major_roads/roads_major.geojson'
DEFAULT_SETTLEMENTS = ROOT / 'data/raw/major_roads/settlements.geojson'
DEFAULT_CATALOG = ROOT / 'data/worlds/kenya_city_network.json'
DEFAULT_OUTPUT = ROOT / 'data/generated/corridor_geometry.json'

HALF_WIDTH = 0.15       # ~16.5 km band half-width around each segment
SNAP_TOL = 0.012        # ~1.3 km endpoint-snap tolerance for graph stitching
REACH_TOL = 0.05        # a corridor "reaches" if its ends come within ~5.5 km of anchors
EARTH_R = 6371008.8


def haversine_m(coords):
    total = 0.0
    for a, b in zip(coords, coords[1:]):
        la1, lo1, la2, lo2 = map(math.radians, [a[1], a[0], b[1], b[0]])
        dla, dlo = la2 - la1, lo2 - lo1
        h = math.sin(dla / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(dlo / 2) ** 2
        total += 2 * EARTH_R * math.asin(min(1.0, math.sqrt(h)))
    return total


def dist_to_segment(lon, lat, a, b):
    """Equirectangular distance (degrees) from a point to segment a-b."""
    mlat = math.radians((a[1] + b[1]) / 2)
    sx = 1.0 / math.cos(mlat)

    def proj(p):
        return ((p[0] - a[0]) * sx, p[1] - a[1])

    p = proj((lon, lat))
    b2 = proj(b)
    abx, aby = b2[0], b2[1]
    l2 = abx * abx + aby * aby
    if l2 == 0:
        return math.hypot(p[0], p[1])
    t = max(0.0, min(1.0, (p[0] * abx + p[1] * aby) / l2))
    cx, cy = t * abx, t * aby
    return math.hypot(p[0] - cx, p[1] - cy)


def band_features(roads, a, b, half_width):
    out = []
    for f in roads['features']:
        c = f['geometry']['coordinates']
        if any(dist_to_segment(p[0], p[1], a, b) <= half_width for p in c):
            out.append(f)
    return out


def build_graph(features, tol=SNAP_TOL):
    nodes, key2i = [], {}

    def node(pt):
        for k, i in key2i.items():
            if math.hypot(pt[0] - k[0], pt[1] - k[1]) <= tol:
                return i
        i = len(nodes)
        nodes.append(pt)
        key2i[(round(pt[0], 5), round(pt[1], 5))] = i
        return i

    adj, edges = {}, []
    for f in features:
        c = f['geometry']['coordinates']
        u, v = node(c[0]), node(c[-1])
        w = haversine_m(c)
        adj.setdefault(u, []).append((v, w, len(edges)))
        adj.setdefault(v, []).append((u, w, len(edges)))
        edges.append((u, v, w, c))
    return nodes, adj, edges


def dijkstra(nodes, adj, src, dst):
    import heapq
    n = len(nodes)
    dist = [math.inf] * n
    prev = [-1] * n
    dist[src] = 0
    pq = [(0.0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        if u == dst:
            break
        for v, w, _ in adj[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                prev[v] = u
                heapq.heappush(pq, (dist[v], v))
    if dist[dst] == math.inf:
        return None, math.inf
    path, u = [], dst
    while u != -1:
        path.append(u)
        u = prev[u]
    path.reverse()
    return path, dist[dst]


def nearest_node(nodes, pt):
    return min(range(len(nodes)), key=lambda i: math.hypot(nodes[i][0] - pt[0], nodes[i][1] - pt[1]))


def segment_path(a, b, roads, half_width=HALF_WIDTH, tol=SNAP_TOL, return_parts=False):
    """Shortest major-road path between a and b inside a buffered band."""
    feats = band_features(roads, a, b, half_width)
    if not feats:
        return None, 0.0, 0
    nodes, adj, edges = build_graph(feats, tol)
    s, t = nearest_node(nodes, a), nearest_node(nodes, b)
    path, length = dijkstra(nodes, adj, s, t)
    if path is None:
        return None, 0.0, len(feats)
    parts, used = [], 0
    for u, v in zip(path, path[1:]):
        # Retain the actual shortest parallel edge and orient from graph u.
        _, _, ei = min((edge for edge in adj[u] if edge[0] == v), key=lambda e: e[1])
        eu, ev, _, coords = edges[ei]
        c = list(coords if eu == u else reversed(coords))
        append_part(parts, c)
        used += 1
    if return_parts:
        return parts, length, used
    # Never flatten disjoint source parts into invented straight-line joins.
    return (parts[0] if len(parts) == 1 else None), length, used


def append_part(parts, coords):
    """Merge only exact endpoint joins. Snapped graph gaps stay separate."""
    if not coords:
        return
    if parts and parts[-1][-1] == coords[0]:
        parts[-1].extend(coords[1:])
    else:
        parts.append(list(coords))


def anchor_lookup(settlements):
    """name -> [lon, lat], preferring city/town over village."""
    out, rank = {}, {'city': 0, 'town': 1, 'village': 2}
    for f in settlements['features']:
        p = f['properties']
        nm = p.get('name')
        if not nm:
            continue
        c = f['geometry']['coordinates']
        r = rank.get(p.get('place'), 3)
        if nm not in out or r < out[nm][0]:
            out[nm] = (r, c)
    return {k: v[1] for k, v in out.items()}


def extract_corridor(corridor, roads, anchors, id_to_name, id_to_origin, half_width=HALF_WIDTH):
    ids = corridor['cities']
    a_id, b_id = ids[0], ids[-1]
    a_name, b_name = id_to_name.get(a_id, a_id), id_to_name.get(b_id, b_id)
    a = anchors.get(a_name) or id_to_origin.get(a_id)
    b = anchors.get(b_name) or id_to_origin.get(b_id)
    if a is None or b is None:
        return {'id': corridor['id'], 'name': corridor.get('name'), 'cities': ids,
                'error': 'missing endpoint anchor', 'reaches': False, 'drivable': False}
    waypoints = [a_name] + list(corridor.get('reviewAreas', [])) + [b_name]
    resolved, dropped = [], []
    for w in waypoints:
        pt = anchors.get(w) or {a_name: a, b_name: b}.get(w)
        if pt is None:
            dropped.append(w)
            continue
        if not resolved or math.hypot(resolved[-1][0] - pt[0], resolved[-1][1] - pt[1]) > 1e-6:
            resolved.append(pt)
    full, total, used = [], 0.0, 0
    seg_fail = []
    for pa, pb in zip(resolved, resolved[1:]):
        poly, length, fu = segment_path(pa, pb, roads, half_width, return_parts=True)
        if poly is None:
            seg_fail.append((pa, pb))
            continue
        for part in poly:
            append_part(full, part)
        total += length
        used += fu
    d_a = min(math.hypot(p[0] - a[0], p[1] - a[1]) for part in full for p in part) if full else 9
    d_b = min(math.hypot(p[0] - b[0], p[1] - b[1]) for part in full for p in part) if full else 9
    reaches = bool(full) and d_a < REACH_TOL and d_b < REACH_TOL and not seg_fail
    return {
        'id': corridor['id'],
        'name': corridor.get('name'),
        'cities': ids,
        'waypoints': waypoints,
        'droppedWaypoints': dropped,
        'anchors': {a_name: a, b_name: b},
        'lengthKm': round(total / 1000.0, 1),
        'vertexCount': sum(len(part) for part in full),
        'sourceContinuous': len(full) == 1 and not seg_fail,
        'gapCount': max(0, len(full) - 1),
        'featureCount': used,
        'reaches': reaches,
        'segmentFailures': [f'{pa[0]:.3f},{pa[1]:.3f}->{pb[0]:.3f},{pb[1]:.3f}' for pa, pb in seg_fail],
        'drivable': False,
        'geometry': full[0] if len(full) == 1 else [],
        'geometryParts': full,
    }


def extract_all(catalog, roads, settlements, half_width=HALF_WIDTH):
    anchors = anchor_lookup(settlements)
    id_to_name = {c['id']: c['name'] for c in catalog['cities']}
    id_to_origin = {c['id']: [c['originLatLon'][1], c['originLatLon'][0]] for c in catalog['cities']}
    corridors = [extract_corridor(c, roads, anchors, id_to_name, id_to_origin, half_width)
                 for c in catalog['corridors']]
    spec = json.loads(MANIFEST.read_text())
    payload = {
        'schemaVersion': 2,
        'type': 'kenya-corridor-skeleton',
        'generated': '2026-12-04',
        'status': 'corridor-skeleton-from-major-roads',
        'drivable': False,
        'note': ('Trunk/primary/motorway centre-line fragments selected through '
                 'review towns using approximate snapped topology. Source gaps are retained as separate parts; reaches is endpoint proximity, NOT continuity. No lanes, access, turn restrictions, surfaces or '
                 'elevation. NOT navigation- or driving-ready. City street + building extracts '
                 'remain acquisition targets.'),
        'source': {
            'manifest': 'data/sources/kenya_major_roads_mirror.json',
            'repository': spec['repository'],
            'commit': spec['commit'],
            'roadsSha256': spec['files']['roads_major.geojson']['sha256'],
            'settlementsSha256': spec['files']['settlements.geojson']['sha256'],
            'attribution': spec['attribution'],
            'license': spec['dataLicense'],
            'limitations': spec['limitations'],
        },
        'corridors': corridors,
    }
    return payload


def write_geometry(payload, output):
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    raw = json.dumps(payload, ensure_ascii=False, allow_nan=False)
    digest = hashlib.sha256(raw.encode()).hexdigest()[:20]
    payload['sha256'] = digest
    raw = json.dumps(payload, ensure_ascii=False, allow_nan=False, indent=2) + '\n'
    tmp = output.with_suffix(output.suffix + '.tmp')
    tmp.write_text(raw)
    tmp.replace(output)
    return digest


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--roads', type=Path, default=DEFAULT_ROADS)
    p.add_argument('--settlements', type=Path, default=DEFAULT_SETTLEMENTS)
    p.add_argument('--catalog', type=Path, default=DEFAULT_CATALOG)
    p.add_argument('--output', type=Path, default=DEFAULT_OUTPUT)
    p.add_argument('--half-width', type=float, default=HALF_WIDTH)
    p.add_argument('--check', action='store_true', help='check endpoint proximity, NOT source continuity')
    p.add_argument('--require-continuous', action='store_true',
                   help='fail unless all corridors are exact-endpoint continuous and reach both end areas')
    a = p.parse_args()
    try:
        roads = load_verified(a.roads)
        settlements = load_verified(a.settlements)
        catalog = json.loads(Path(a.catalog).read_text())
        payload = extract_all(catalog, roads, settlements, a.half_width)
        digest = write_geometry(payload, a.output)
        for c in payload['corridors']:
            flag = 'OK ' if c['reaches'] else 'FAIL'
            print(f"  [{flag}] {c['id']:13} {c.get('lengthKm','?'):>7} km  verts={c.get('vertexCount',0):5}  feats={c.get('featureCount',0):4}  reaches={c['reaches']} gaps={c.get('gapCount', '?')}")
        print(f"Wrote {a.output} (sha256:{digest})")
        if a.require_continuous and not all(c['reaches'] and c.get('sourceContinuous') for c in payload['corridors']):
            p.exit(2, 'source continuity gate FAILED: disjoint corridor fragments remain\n')
        if a.check and not all(c['reaches'] for c in payload['corridors']):
            p.exit(2, 'one or more corridors did not reach both endpoints\n')
    except (OSError, ValueError, KeyError, TypeError) as exc:
        p.exit(2, f'Corridor extraction failed: {exc}\n')


if __name__ == '__main__':
    sys.exit(main())
