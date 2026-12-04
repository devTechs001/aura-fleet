"""Offline verified inputs and simple geometry helpers for context maps."""
import hashlib
import json
import math
from pathlib import Path

MANIFEST = Path(__file__).resolve().parents[1] / 'data/sources/kenya_major_roads_mirror.json'


def load_verified(path, manifest=MANIFEST):
    path = Path(path)
    spec = json.loads(Path(manifest).read_text())
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != spec['files'][path.name]['sha256']:
        raise ValueError(f'SHA-256 mismatch: {path}')
    return json.loads(data)


def load_corridors(path, manifest=MANIFEST):
    doc = json.loads(Path(path).read_text())
    unsigned = {k: v for k, v in doc.items() if k != 'sha256'}
    digest = hashlib.sha256(json.dumps(unsigned, ensure_ascii=False, allow_nan=False).encode()).hexdigest()[:20]
    if doc.get('sha256') != digest or doc.get('type') != 'kenya-corridor-skeleton':
        raise ValueError('Corridor content hash/type mismatch; rebuild with extract_corridors.py')
    spec = json.loads(Path(manifest).read_text())
    source = doc['source']
    if (source['commit'] != spec['commit'] or
            source['roadsSha256'] != spec['files']['roads_major.geojson']['sha256'] or
            source['settlementsSha256'] != spec['files']['settlements.geojson']['sha256']):
        raise ValueError('Corridor source pins mismatch')
    # Only schema 2 preserves source gaps; older flattened paths can invent joins.
    if doc.get('schemaVersion') != 2:
        raise ValueError('Rebuild corridors: schema 2 gap-preserving geometry required')
    return doc


def vertices(geometry):
    coords = geometry.get('coordinates') or []
    def walk(node):
        if node and isinstance(node[0], (int, float)):
            yield node[:2]
        else:
            for child in node:
                yield from walk(child)
    yield from walk(coords)


def geometry_distance_km(geometry, lat, lon):
    """Local equirectangular distance to geometry, not its vertex centroid.

    Polygon interiors count as zero; holes remain outside. This is a context
    search approximation at city scale, not a geodesic/survey distance.
    """
    sx = 111.1950802335 * math.cos(math.radians(lat))
    sy = 111.1950802335
    def xy(p):
        return ((p[0] - lon) * sx, (p[1] - lat) * sy)
    def ring_contains(ring):
        pts = [xy(p) for p in ring]
        inside = False
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            if (ay > 0) != (by > 0) and 0 < ax + (bx - ax) * (-ay) / (by - ay):
                inside = not inside
        return inside
    def polygon_contains(poly):
        return bool(poly) and ring_contains(poly[0]) and not any(ring_contains(r) for r in poly[1:])
    kind, coords = geometry.get('type'), geometry.get('coordinates') or []
    if kind == 'Polygon' and polygon_contains(coords):
        return 0.0
    if kind == 'MultiPolygon' and any(polygon_contains(p) for p in coords):
        return 0.0
    if kind == 'Point':
        return math.hypot(*xy(coords)) if coords else math.inf
    if kind == 'MultiPoint':
        return min((math.hypot(*xy(p)) for p in coords), default=math.inf)
    if kind == 'LineString':
        lines = [coords]
    elif kind in ('Polygon', 'MultiLineString'):
        lines = coords
    elif kind == 'MultiPolygon':
        lines = [ring for poly in coords for ring in poly]
    else:
        return math.inf
    best = math.inf
    for line in lines:
        pts = [xy(p) for p in line]
        for ax, ay in pts:
            best = min(best, math.hypot(ax, ay))
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            dx, dy = bx - ax, by - ay
            length2 = dx * dx + dy * dy
            t = max(0, min(1, -(ax * dx + ay * dy) / length2)) if length2 else 0
            best = min(best, math.hypot(ax + t * dx, ay + t * dy))
    return best
