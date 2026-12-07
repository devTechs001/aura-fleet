#!/usr/bin/env python3
"""Pinned, hash-checked Mombasa OSM JSON -> existing local-world compiler.

Offline by default. Relations are retained, never flattening ferries or missing
nodes into new road links. No upstream application code/assets are executed.
"""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import sys
import urllib.request
import xml.etree.ElementTree as ET

from import_osm_world import compile_world

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'data/sources/mombasa_mirror.json'


def convert_mirror(raw, output):
    data = json.loads(raw)
    elements = data.get('elements')
    if not isinstance(elements, list):
        raise ValueError('expected OSM elements array')
    seen = set()
    root = ET.Element('osm', version='0.6', generator='AuraFleet OSM JSON adapter')
    for item in elements:
        kind = item.get('type')
        if kind not in {'node', 'way', 'relation'}:
            raise ValueError('unsupported OSM element type')
        ident = item.get('id')
        if type(ident) is not int or ident <= 0 or (kind, ident) in seen:
            raise ValueError('invalid or duplicate OSM identifier')
        seen.add((kind, ident))
        attrs = {'id': str(ident)}
        if item.get('visible') is False:
            raise ValueError('deleted elements are not accepted')
        if kind == 'node':
            lat, lon = item.get('lat'), item.get('lon')
            if (type(lat) not in (int, float) or type(lon) not in (int, float)
                    or not math.isfinite(lat) or not math.isfinite(lon)
                    or not -90 <= lat <= 90 or not -180 <= lon <= 180):
                raise ValueError('invalid node coordinates')
            attrs.update(lat=str(lat), lon=str(lon))
        el = ET.SubElement(root, kind, attrs)
        if kind == 'way':
            for ref in item.get('nodes', []):
                if type(ref) is not int:
                    raise ValueError('invalid node reference')
                ET.SubElement(el, 'nd', ref=str(ref))
        if kind == 'relation':
            for member in item.get('members', []):
                if member.get('type') not in {'node', 'way', 'relation'} or type(member.get('ref')) is not int:
                    raise ValueError('invalid relation member')
                ET.SubElement(el, 'member', type=member['type'], ref=str(member['ref']), role=member.get('role', ''))
        for key, value in sorted(item.get('tags', {}).items()):
            if not isinstance(key, str) or not isinstance(value, str):
                raise ValueError('invalid OSM tags')
            ET.SubElement(el, 'tag', k=key, v=value)
    for item in elements:
        if item['type'] == 'way' and any(('node', ref) not in seen for ref in item.get('nodes', [])):
            raise ValueError('incomplete way: missing source node; refusing a shortcut')
    # Missing relation members remain source metadata: the compiler excludes
    # unsupported relation buildings instead of filling holes speculatively.
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    ET.ElementTree(root).write(output, encoding='utf-8', xml_declaration=True)
    return Counter(item['type'] for item in elements)


def build(input_path, output_path, manifest=MANIFEST):
    spec = json.loads(Path(manifest).read_text())
    raw = Path(input_path).read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != spec['sha256']:
        raise ValueError('mirror SHA-256 mismatch')
    xml = Path(input_path).with_suffix('.osm')
    counts = convert_mirror(raw, xml)
    if dict(counts) != spec['expectedCounts']:
        raise ValueError('source element counts differ from manifest')
    world = compile_world(xml, spec['originLatLon'], source_url=spec['url'], source_date=None)
    world['name'] = 'mombasa_source_draft'
    world['geo']['sourceRelations'] = [
        {key: item[key] for key in ('id', 'tags', 'members') if key in item}
        for item in json.loads(raw)['elements'] if item['type'] == 'relation']
    world['geo']['source'].update(mirrorCommit=spec['commit'], mirrorSha256=digest,
                                  snapshotDateKnown=False, retrievedDate=spec['retrievedDate'])
    world['geo']['validation']['warnings'] = sorted(set(world['geo']['validation']['warnings'] + spec['limitations']))
    world['geo']['sourceCompleteness'] = {'originalSnapshotDate': None, 'restrictionRelations': False,
                                         'polygonRelations': 'partial source relations retained, not all rendered'}
    world['daylight'] = {'model': 'geographic', 'latitudeDeg': spec['originLatLon'][0],
                        'longitudeDeg': spec['originLatLon'][1], 'utcOffsetHours': 3,
                        'date': '2026-12-03', 'dayLengthS': 600,
                        'dateStatus': 'authored-scenario-not-map-snapshot'}
    output = Path(output_path)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(world, ensure_ascii=False, allow_nan=False) + '\n')
    return world


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--fetch', action='store_true')
    p.add_argument('--input', type=Path, default=ROOT / 'data/raw/mombasa-mirror.json')
    p.add_argument('--output', type=Path, default=ROOT / 'data/generated/mombasa_source_draft.json')
    a = p.parse_args()
    try:
        spec = json.loads(MANIFEST.read_text())
        if a.fetch:
            req = urllib.request.Request(spec['apiUrl'], headers={'Accept': 'application/vnd.github.raw+json', 'User-Agent': 'AuraFleet-world-tools'})
            with urllib.request.urlopen(req, timeout=60) as response:
                raw = response.read(16 * 1024 * 1024 + 1)
            if hashlib.sha256(raw).hexdigest() != spec['sha256']:
                raise ValueError('download SHA-256 mismatch; input not replaced')
            a.input.parent.mkdir(parents=True, exist_ok=True)
            a.input.write_bytes(raw)
        world = build(a.input, a.output)
        from build_mombasa_construction import build as build_construction
        build_construction(a.input.read_bytes())
        from build_mombasa_island import build as build_island
        build_island(a.input.read_bytes())
        from build_mombasa_local import build as build_local
        build_local(a.input.read_bytes())
        from build_mombasa_connections import build as build_connections
        build_connections(a.input.read_bytes())
        from build_mombasa_neighborhoods import build as build_neighborhoods
        build_neighborhoods(a.input.read_bytes())
        from build_mombasa_loops import build as build_loops
        build_loops(a.input.read_bytes())
        from build_mombasa_remaining import build as build_remaining
        build_remaining(a.input.read_bytes())
        from build_mombasa_links import build as build_links
        build_links(a.input.read_bytes())
        from build_mombasa_roadwork import build as build_roadwork
        build_roadwork(a.input.read_bytes())
        print(json.dumps(world['geo']['validation'], indent=2))
    except (OSError, ValueError, KeyError, TypeError) as exc:
        p.exit(2, f'Mombasa acquisition failed: {exc}\n')


if __name__ == '__main__':
    main()
