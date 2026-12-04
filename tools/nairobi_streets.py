"""Visual-only street lighting and facade metadata. No graph or collision edits."""
import math
from nairobi_presentation import number


def nearest(p, a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]
    length2 = dx*dx+dy*dy
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length2)) if length2 else 0
    q = [a[0]+t*dx, a[1]+t*dy]
    return math.dist(p, q), q


def compile_streets(world, raw, paths, frame):
    # All motor roads exclude decorative poles; lit=yes alone does not give pole positions.
    roads, lit = [], []
    for lane in world['lanes']:
        t = lane['source']['tags']
        points = lane.get('points', [])
        segments = [(a, b, lane.get('width', 7)/2) for a,b in zip(points, points[1:])]
        roads.extend(segments)
        if (t.get('lit') == 'yes' and t.get('surface') == 'asphalt'
                and t.get('layer','0') == '0' and t.get('bridge','no') == 'no'
                and t.get('tunnel','no') == 'no' and t.get('access') not in {'no','private'}):
            lit.extend((a,b,r,lane['source']['wayId']) for a,b,r in segments)
    buildings = world['environment']['sourceBuildings']
    boxes = [(min(p[0] for p in b['footprint'])-0.6, max(p[0] for p in b['footprint'])+0.6,
              min(p[1] for p in b['footprint'])-0.6, max(p[1] for p in b['footprint'])+0.6) for b in buildings]
    fixtures = []
    for ident,node in sorted(raw['nodes'].items(),key=lambda p:int(p[0])):
        t = node.get('tags',{})
        if (t.get('highway') != 'street_lamp' or t.get('layer','0') != '0'
                or t.get('bridge','no') != 'no' or t.get('tunnel','no') != 'no'):
            continue
        p = list(frame.project(node['lat'],node['lon']))
        q = min((nearest(p,a,b) for a,b,_ in roads), default=(0,[p[0]+1,p[1]]))[1]
        h = number(t.get('height'))
        fixtures.append({'sourceId':'node/'+ident,'position':p,'aim':q,
                         'heightM':h if h is not None and 3 <= h <= 16 else 7,
                         'positionStatus':'source-node-unverified','designStatus':'artistic-fixture-not-surveyed',
                         'heightStatus':'source-tag-unverified' if h is not None and 3 <= h <= 16 else 'artistic-7m',
                         'lampType':t.get('lamp_type','unknown')})
    # Position on acquired footway centreline, not a guessed offset from a road.
    # Exclude private/elevated paths upstream; avoid intersections, roads, buildings and close duplicates.
    for path in paths:
        if path['area']:
            continue
        station = 0.0
        for a,b in zip(path['points'],path['points'][1:]):
            length = math.dist(a,b)
            if length < 1e-6:
                continue
            d = (18-station) % 36
            while d < length:
                p = [a[k]+(b[k]-a[k])*d/length for k in (0,1)]
                candidates = [(distance,q,r,way) for aa,bb,r,way in lit for distance,q in [nearest(p,aa,bb)] if r+0.8 < distance < r+11]
                if (candidates and not any(math.dist(p,f['position']) < 28 for f in fixtures)
                        and not any(nearest(p,aa,bb)[0] < r+0.65 for aa,bb,r in roads)
                        and not any(x0 <= p[0] <= x1 and y0 <= p[1] <= y1 for x0,x1,y0,y1 in boxes)):
                    _,q,_,way = min(candidates)
                    fixtures.append({'sourceId':None,'position':p,'aim':q,'heightM':7,
                                     'positionStatus':'artistic-on-source-footway','footwaySourceId':path['sourceId'],
                                     'litRoadWayId':way,'designStatus':'artistic-fixture-not-surveyed',
                                     'heightStatus':'artistic-7m','lampType':'artistic-led'})
                d += 36
                if len(fixtures) >= 160:
                    break
            station += length
            if len(fixtures) >= 160:
                break
        if len(fixtures) >= 160:
            break
    ways = {'way/'+str(w['id']):w['tags'] for w in raw['ways']}
    palette = ['#b1aaa0','#aaa594','#b9b4aa','#919c9d','#c2b49f','#999387']
    facades = []
    for b in buildings:
        t = ways.get(b['sourceId'],b.get('source',{}).get('tags',{}))
        heritage = b['sourceId'] in {'way/123357801','way/123357803'}
        color = t.get('building:colour')
        facades.append({'sourceId':b['sourceId'],'style':'heritage' if heritage else 'city',
                        'color':color or ('#c4b8a0' if heritage else palette[int(b['sourceId'].split('/')[1])%len(palette)]),
                        'colorStatus':'source-tag-unverified' if color else 'artistic-palette',
                        'lightFlavour':'amber' if heritage else ['amber','ivory','cool','teal'][int(b['sourceId'].split('/')[1])%4],
                        'detailStatus':'artistic-window-layout-not-surveyed'})
    return {'fixtures':fixtures,'facades':facades,'status':'source-nodes-plus-explicitly-artistic-footway-lighting',
            'notice':'Lighting operation, spacing, pole design and window occupancy are game art, not a current utility inventory or a photometric design.'}
