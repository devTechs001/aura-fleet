#!/usr/bin/env python3
"""Pinned, hash-checked acquisition of a single Kenya city OSM mirror (generalized).

Offline by default. Driven by a city id and its manifest at
``data/sources/<id>_mirror.json``. Mirrors ``acquire_mombasa_draft.py`` /
``acquire_nairobi_draft.py`` but is parameterized so Nairobi/Mombasa-style mirrors
for any catalog city can be acquired without a bespoke script.

This supports the OSM **elements** JSON schema (node/way/relation arrays) used by
the Mombasa-style mirrors. A manifest in ``awaiting-licensed-source`` state (null
``url`` / ``sha256``) is **refused**: the tool fails closed rather than inventing a
source. No upstream code or assets are executed.

Reproduce once a licensed extract is pinned into the manifest:

    python3 tools/acquire_city_draft.py --city nakuru --fetch
    python3 tools/acquire_city_draft.py --city nakuru
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import sys
import urllib.request
import xml.etree.ElementTree as ET

from import_osm_world import compile_world

ROOT = Path(__file__).resolve().parents[1]


def manifest_for(city):
    return ROOT / f'data/sources/{city}_mirror.json'


def convert_mirror(raw, output):
    """Convert a pinned mirror's elements array into OSM XML (Mombasa-schema)."""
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
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    ET.ElementTree(root).write(output, encoding='utf-8', xml_declaration=True)
    from collections import Counter
    return Counter(item['type'] for item in elements)


def build(input_path, output_path, manifest):
    spec = json.loads(Path(manifest).read_text())
    if spec.get('status') == 'awaiting-licensed-source' or not spec.get('sha256') or not spec.get('url'):
        raise ValueError('manifest is awaiting a licensed source; pin url/sha256/expectedCounts first')
    raw = Path(input_path).read_bytes()
    if hashlib.sha256(raw).hexdigest() != spec['sha256']:
        raise ValueError('mirror SHA-256 mismatch')
    xml = Path(input_path).with_suffix('.osm')
    counts = convert_mirror(raw, xml)
    if dict(counts) != spec['expectedCounts']:
        raise ValueError('source element counts differ from manifest')
    world = compile_world(xml, spec['originLatLon'], source_url=spec['url'], source_date=None)
    city = Path(manifest).stem.replace('_mirror', '')
    world['name'] = f'{city}_source_draft'
    world['geo']['source'].update(mirrorSha256=hashlib.sha256(raw).hexdigest(),
                                  snapshotDateKnown=False, retrievedDate=spec.get('retrievedDate'))
    world['geo']['validation']['warnings'] = sorted(
        set(world['geo']['validation'].get('warnings', [])) | set(spec.get('limitations', [])))
    world['daylight'] = {'model': 'geographic', 'latitudeDeg': spec['originLatLon'][0],
                         'longitudeDeg': spec['originLatLon'][1], 'utcOffsetHours': 3,
                         'date': '2026-12-04', 'dayLengthS': 600,
                         'dateStatus': 'authored-scenario-not-map-snapshot'}
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(world, ensure_ascii=False, allow_nan=False, indent=2) + '\n')
    return world


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--city', required=True, help='catalog city id, e.g. nakuru')
    p.add_argument('--fetch', action='store_true', help='download the pinned mirror first')
    p.add_argument('--input', type=Path, default=None)
    p.add_argument('--output', type=Path, default=None)
    a = p.parse_args()
    try:
        manifest = manifest_for(a.city)
        if not manifest.exists():
            p.exit(2, f'no manifest at {manifest}; add data/sources/{a.city}_mirror.json\n')
        spec = json.loads(manifest.read_text())
        # Default I/O paths (overridable).
        default_input = ROOT / f'data/raw/{a.city}-mirror.json'
        default_output = ROOT / f'data/generated/{a.city}_source_draft.json'
        a.input = a.input or default_input
        a.output = a.output or default_output
        if spec.get('status') == 'awaiting-licensed-source' or not spec.get('sha256'):
            p.exit(2, f'{a.city} mirror is awaiting a licensed source; pin url/sha256/expectedCounts in {manifest}\n')
        if a.fetch:
            req = urllib.request.Request(spec['apiUrl'], headers={'Accept': 'application/vnd.github.raw+json', 'User-Agent': 'AuraFleet-world-tools'})
            with urllib.request.urlopen(req, timeout=60) as response:
                raw = response.read(64 * 1024 * 1024 + 1)
            if hashlib.sha256(raw).hexdigest() != spec['sha256']:
                raise ValueError('download SHA-256 mismatch; input not replaced')
            a.input.parent.mkdir(parents=True, exist_ok=True)
            a.input.write_bytes(raw)
        world = build(a.input, a.output, manifest)
        print(json.dumps(world['geo']['validation'], indent=2))
        print(f'Wrote {a.output}')
    except (OSError, ValueError, KeyError, TypeError, ET.ParseError) as exc:
        p.exit(2, f'City acquisition failed: {exc}\n')


if __name__ == '__main__':
    sys.exit(main())
