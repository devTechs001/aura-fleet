"""Validate authored research references; no map footprint or navigation synthesis."""
import copy
import math
from urllib.parse import urlparse
from import_osm_world import LocalFrame


def compile_district(plan):
    if plan.get('schemaVersion') != 1:
        raise ValueError('Invalid district schema')
    items = plan.get('references', [])
    if len(items) != 3 or {r.get('id') for r in items} != {'nextgen', 'lab-allied', 'im-panari'}:
        raise ValueError('Expected three researched district references')
    out = copy.deepcopy(plan)
    frame = LocalFrame(-1.3064, 36.8255)
    for r in out['references']:
        relative = r.get('relativePosition')
        p = relative or r
        lat, lon = p.get('lat'), p.get('lon')
        if any(type(v) not in (int, float) or not math.isfinite(v) for v in [lat, lon]) or not -1.34 < lat < -1.31 or not 36.83 < lon < 36.88:
            raise ValueError('Invalid bounded district position')
        point = list(frame.project(lat, lon))
        if relative:
            for i, key in enumerate(['offsetEastM', 'offsetNorthM']):
                v = relative.get(key)
                if type(v) not in (int, float) or not math.isfinite(v) or abs(v) > 200:
                    raise ValueError('Invalid relative district offset')
                point[i] += v
        if r['kind'] != {'nextgen': 'mall', 'lab-allied': 'factory', 'im-panari': 'area-marker'}[r['id']]:
            raise ValueError('Invalid reference type')
        for key in ['positionUrl', 'identityUrl']:
            u = urlparse(r.get(key, ''))
            if u.scheme != 'https' or not u.netloc:
                raise ValueError('Invalid evidence URL')
        for key in ['positionStatus', 'modelStatus']:
            if not isinstance(r.get(key), str) or not 20 <= len(r[key]) <= 1000:
                raise ValueError('Missing precision label')
        r.update(point=point, footprint=None, geometryStatus='authored-reference-not-source-plan')
    if len(out.get('pending', [])) != 2 or {p.get('id') for p in out['pending']} != {'agl', 'logistics-park'}:
        raise ValueError('Expected two unresolved site records')
    for p in out['pending']:
        if urlparse(p.get('url', '')).scheme != 'https' or not isinstance(p.get('placementStatus'), str) or len(p['placementStatus']) < 20:
            raise ValueError('Missing pending-site evidence')
        if p.get('point', 'missing') is not None or p.get('footprint', 'missing') is not None:
            raise ValueError('Unverified sites must remain unplaced')
    if out.get('sameerGate', {}).get('clearOpeningM') != 14:
        raise ValueError('Unexpected artistic gate dimension')
    if urlparse(out.get('tollResearch', {}).get('url', '')).scheme != 'https':
        raise ValueError('Missing toll-area research')
    out.update(mapPlacement=False, navigationReady=False, collision=False)
    return out
