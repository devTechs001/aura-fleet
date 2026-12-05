"""Source-only street context: mapped trees/boundaries and exact-node inspection views.
No new roads, inferred islands, intersections, legal turns or collision surfaces.
"""
import math
from collections import defaultdict
from import_osm_world import valid_footprint


def ground(tags):
    return (tags.get('layer','0')=='0' and tags.get('bridge','no')=='no'
            and tags.get('tunnel','no')=='no' and tags.get('access') not in {'private','no'})


def compile_streetscape(world, raw, frame):
    nodes=raw['nodes'];ways={str(w['id']):w for w in raw['ways']}
    roads={str(l['source']['wayId']) for l in world['lanes'] if ground(l['source']['tags']) and 'wayId' in l['source']}
    skipped=[]
    def points(refs):
        if any(str(n) not in nodes for n in refs):return None
        pts=[[round(v,3) for v in frame.project(nodes[str(n)]['lat'],nodes[str(n)]['lon'])] for n in refs]
        if any(not all(math.isfinite(v) for v in p) or math.hypot(*p)>5000 for p in pts):return None
        return pts
    segments=[]
    for lane in world['lanes']:
        if not ground(lane['source']['tags']):continue
        segments.extend((a,b,lane.get('width',7)/2) for a,b in zip(lane.get('points',[]),lane.get('points',[])[1:]))
    def clear(p,extra=0.4):
        for a,b,r in segments:
            dx,dy=b[0]-a[0],b[1]-a[1];d=dx*dx+dy*dy
            u=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d)) if d else 0
            if math.hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dy)<r+extra:return False
        return True
    def height(tags,default):
        try:value=float(str(tags.get('height',default)).removesuffix(' m'))
        except (TypeError,ValueError):return default,'artistic-default-not-surveyed'
        if not math.isfinite(value) or not 0.4<=value<=30:return default,'artistic-default-not-surveyed'
        return value,'source-tag-unverified' if 'height' in tags else 'artistic-default-not-surveyed'
    trees=[];boundaries=[]
    for ident,node in sorted(nodes.items(),key=lambda x:int(x[0])):
        t=node.get('tags',{})
        if t.get('natural')!='tree' or not ground(t):continue
        p=points([ident])
        if not p or not clear(p[0],0.5):skipped.append('node/'+str(ident));continue
        h,status=height(t,4.8)
        trees.append({'sourceId':'node/'+str(ident),'position':p[0],'heightM':h,'heightStatus':status,'crownStatus':'artistic-not-species-survey'})
        if len(trees)>=400:break
    for ident,w in sorted(ways.items(),key=lambda x:int(x[0])):
        t=w['tags'];kind=t.get('barrier')
        if kind not in {'wall','fence','hedge'} or not ground(t):continue
        pts=points(w['nodes'])
        if not pts:skipped.append('way/'+ident);continue
        h,status=height(t,0.8 if kind=='hedge' else 1.3)
        h=min(h,3)  # bounded visual abstraction, never a certified wall height
        for i,(a,b) in enumerate(zip(pts,pts[1:])):
            # Never close a known gate/entrance or bridge a missing point.
            if any(nodes[str(n)].get('tags',{}).get('barrier') in {'gate','entrance','lift_gate'} for n in w['nodes'][i:i+2]):continue
            length=math.dist(a,b)
            if not 0.1<=length<=500:continue
            samples=[[a[k]+(b[k]-a[k])*j/max(1,math.ceil(length)) for k in (0,1)] for j in range(math.ceil(length)+1)]
            if not all(clear(p,0.2) for p in samples):continue
            boundaries.append({'sourceId':'way/'+ident,'points':[a,b],'kind':kind,'heightM':h,
                               'heightStatus':status if h<3 else 'artistic-capped-at-3m','collision':False,
                               'fenceType':t.get('fence_type','unknown') if kind=='fence' else None})
            if len(boundaries)>=600:break
        if len(boundaries)>=600:break
    # Closed roundabout circuits: assemble ONLY degree-two exact-endpoint components.
    arcs={ident:w for ident,w in ways.items() if ident in roads and w['tags'].get('junction')=='roundabout' and points(w['nodes'])}
    ends=defaultdict(list)
    for ident,w in arcs.items():
        for n in [w['nodes'][0],w['nodes'][-1]]:ends[str(n)].append(ident)
    unseen=set(arcs);roundabouts=[]
    while unseen:
        first=min(unseen,key=int);todo=[first];component=set()
        while todo:
            ident=todo.pop()
            if ident in component:continue
            component.add(ident);unseen.discard(ident)
            for n in [arcs[ident]['nodes'][0],arcs[ident]['nodes'][-1]]:todo.extend(x for x in ends[str(n)] if x not in component)
        if any(len(ends[str(n)])!=2 for ident in component for n in [arcs[ident]['nodes'][0],arcs[ident]['nodes'][-1]]):
            skipped.extend('way/'+i for i in sorted(component,key=int));continue
        refs=list(arcs[first]['nodes']);used={first}
        while refs[-1]!=refs[0] and len(used)<len(component):
            nxt=[i for i in ends[str(refs[-1])] if i not in used]
            if len(nxt)!=1:break
            ident=nxt[0];part=list(arcs[ident]['nodes'])
            if str(part[0])!=str(refs[-1]):part.reverse()
            refs.extend(part[1:]);used.add(ident)
        pts=points(refs)
        if used!=component or refs[0]!=refs[-1] or not pts or not valid_footprint(pts[:-1]):continue
        names=sorted({arcs[i]['tags']['name'] for i in component if arcs[i]['tags'].get('name')})
        roundabouts.append({'id':'roundabout/'+first,'name':(' / '.join(names) or 'Unnamed source roundabout')+' · historical alignment',
                            'kind':'roundabout','points':pts,'sourceIds':['way/'+i for i in sorted(component,key=int)],
                            'nodeIds':refs,'islandGeometry':None,'status':'source-centreline-not-island-boundary-or-current-layout'})
    neighbours=defaultdict(set);names=defaultdict(set);identities=defaultdict(set)
    for ident in sorted(roads,key=int):
        w=ways.get(ident)
        if not w or not points(w['nodes']):continue
        for a,b in zip(w['nodes'],w['nodes'][1:]):
            for node,other in [(a,b),(b,a)]:
                neighbours[str(node)].add(str(other));identities[str(node)].add('way/'+ident)
                if w['tags'].get('name'):names[str(node)].add(w['tags']['name'])
    junctions=[]
    for ident in sorted(neighbours,key=int):
        if len(neighbours[ident])<3 or len(names[ident])<2:continue
        if not any(n in names[ident] for n in ['Kenyatta Avenue','Moi Avenue','City Hall Way','Harambee Avenue','Banda Street']):continue
        junctions.append({'id':'junction/'+ident,'name':' / '.join(sorted(names[ident])),'kind':'junction','points':points([ident]),
                          'sourceIds':sorted(identities[ident]),'nodeIds':[ident],'status':'exact-shared-source-node-not-turn-permission'})
        if len(junctions)>=24:break
    return {'trees':trees,'boundaries':boundaries,'studies':roundabouts+junctions,'skipped':sorted(set(skipped)),
            'notice':'Mapped positions; artistic tree/rail/wall forms and heights. Visual only, no new collision or navigation. Roundabout centreline is NOT an island boundary. Historical source, not current roadworks.'}
