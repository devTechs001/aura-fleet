#!/usr/bin/env python3
"""Pinned, checksum-verified ODbL acquisition and building supplement. Never execute upstream code.

Road import is separately validated in nairobi_east_sources.py.
"""
import argparse
import copy
import hashlib
import json
import math
from pathlib import Path
import urllib.request
from import_osm_world import LocalFrame, building_from_feature

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT/'data/sources/nairobi_landmarks.json'
RAW = ROOT/'data/raw/nairobi-landmarks'


def verified(raw, spec):
    if hashlib.sha256(raw).hexdigest() != spec['sha256']:
        raise ValueError('Landmark source SHA-256 mismatch: '+spec['filename'])
    data = json.loads(raw)
    if not data.get('osm3s',{}).get('timestamp_osm_base') or not isinstance(data.get('elements'),list):
        raise ValueError('Landmark source needs timestamped Overpass elements')
    return data


def fetch_sources(manifest=MANIFEST, directory=RAW):
    plan=json.loads(Path(manifest).read_text());directory=Path(directory)
    pending=[]
    for spec in plan['files']:
        request=urllib.request.Request(spec['apiUrl'],headers={'Accept':'application/vnd.github.raw+json','User-Agent':'AuraFleet-world-tools'})
        with urllib.request.urlopen(request,timeout=45) as response:
            raw=response.read(2*1024*1024+1)
        verified(raw,spec)  # verify every download before replacing any existing input
        pending.append((spec['filename'],raw))
    directory.mkdir(parents=True,exist_ok=True)
    for name,raw in pending:
        path=directory/name;temporary=path.with_suffix('.tmp');temporary.write_bytes(raw);temporary.replace(path)


def supplement(world, manifest=MANIFEST, directory=RAW):
    """Return new source buildings/provenance, with no mutation of the motor world."""
    plan=json.loads(Path(manifest).read_text());frame=LocalFrame(world['geo']['referenceLat'],world['geo']['referenceLon'])
    existing={b['sourceId'] for b in world['environment']['sourceBuildings']}
    additions=[];sources=[]
    for spec in plan['files']:
        if not spec.get('wayIds'):
            continue  # road-only source has its own geometry validation/provenance
        path=Path(directory)/spec['filename']
        if not path.exists():
            raise ValueError('Landmark input missing; run python3 tools/acquire_nairobi_landmarks.py --fetch')
        data=verified(path.read_bytes(),spec)
        ids=spec['wayIds'];elements={e['id']:e for e in data['elements'] if e.get('type')=='way' and e['id'] in ids}
        if len(elements)!=len(ids):
            raise ValueError('Missing allowlisted landmark footprint')
        for ident in ids:
            e=elements[ident];geometry=e.get('geometry',[]);refs=e.get('nodes',[]);tags=e.get('tags',{})
            if (len(geometry)!=len(refs) or len(refs)<4 or refs[0]!=refs[-1]
                    or tags.get('building','no')=='no' or tags.get('layer','0')!='0'):
                raise ValueError('Incomplete, elevated or unbound landmark footprint '+str(ident))
            if not all(isinstance(p,dict) and all(isinstance(p.get(k),(int,float)) and math.isfinite(p[k]) for k in ('lat','lon')) for p in geometry):
                raise ValueError('Non-finite landmark coordinates')
            points=[[round(v,3) for v in frame.project(p['lat'],p['lon'])] for p in geometry]
            if max(math.hypot(*p) for p in points)>5000:
                raise ValueError('Landmark outside approved local supplement radius')
            b=building_from_feature({'id':'way/'+str(ident),'tags':tags,'points':points})
            if b is None or b['sourceId'] in existing:
                raise ValueError('Invalid/duplicate landmark footprint '+str(ident))
            b['source']={'url':spec['url'],'sha256':spec['sha256'],'snapshotDate':data['osm3s']['timestamp_osm_base'],
                         'attribution':plan['attribution'],'dataLicense':plan['dataLicense'],'tags':copy.deepcopy(tags)}
            additions.append(b);existing.add(b['sourceId'])
        sources.append({**spec,'snapshotDate':data['osm3s']['timestamp_osm_base'],'attribution':plan['attribution'],
                        'dataLicense':plan['dataLicense'],'scope':'allowlisted-buildings-only-no-roads'})
    return additions,sources


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--fetch',action='store_true');args=parser.parse_args()
    if args.fetch:fetch_sources()
    print('Pinned Nairobi supplements ready. Rebuild with python3 tools/acquire_nairobi_draft.py')
