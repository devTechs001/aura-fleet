#!/usr/bin/env python3
"""Build an inspect-only 2D Nakuru source map; never a runtime world."""
import argparse
import json
from pathlib import Path
import shutil

from import_osm_world import read_osm
from partition_osm_cells import _pinned_source

ROOT = Path(__file__).resolve().parents[1]


def map_features(nodes, ways):
    features = []
    for ident, way in sorted(ways.items()):
        tags, refs = way['tags'], way['refs']
        if any(n not in nodes for n in refs):
            raise ValueError(f'way {ident}: missing source node')
        if len(refs) < 2:
            continue
        closed = len(refs) >= 4 and refs[0] == refs[-1]
        if tags.get('highway'):
            kind = 'road'
        elif tags.get('building') and tags['building'] != 'no' and closed:
            kind = 'building'
        elif closed and (tags.get('natural') == 'water' or tags.get('water')):
            kind = 'water'
        else:
            continue
        features.append({'id': ident, 'kind': kind, 'name': tags.get('name', ''),
                         'highway': tags.get('highway', ''),
                         'points': [[nodes[n]['lon'], nodes[n]['lat']] for n in refs]})
    return features


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=ROOT/'data/raw/nakuru.osm.gz')
    parser.add_argument('--output', type=Path, default=ROOT/'data/generated/nakuru_source_preview')
    args = parser.parse_args()
    receipt = json.loads((ROOT/'data/sources/nakuru_bbbike.json').read_text())
    provenance, nodes, ways, relations = read_osm(args.input)
    _pinned_source(provenance, receipt)
    features = map_features(nodes, ways)
    data = {'city': 'Nakuru', 'features': features,
            'counts': provenance['counts'], 'requestedBbox': receipt['requestedBboxWsen'],
            'sourceSha256': receipt['compressedSha256'], 'navigationReady': False,
            'relationCount': len(relations)}
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output/'map.json').write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')
    shutil.copyfile(ROOT/'tools/source_map_preview.html', args.output/'index.html')
    print(f'Built {len(features)} inspect-only source features in {args.output}')


if __name__ == '__main__':
    main()
