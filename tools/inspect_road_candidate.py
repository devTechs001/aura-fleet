#!/usr/bin/env python3
"""Offline, read-only inspection of OSMnx edge CSV candidates, not ingestion.

No coordinate merging, topology inference, tag imputation or construction output.
A matching digest proves byte identity only, never licence or data authenticity.
"""
import argparse
from collections import Counter
import csv
import hashlib
import io
import math
from pathlib import Path
import re

MAX_BYTES = 8_000_000
MAX_ROWS = 20_000
MAX_POINTS = 200_000
NUMBER = r'[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?'
POINT = re.compile(rf'\s*({NUMBER})\s+({NUMBER})\s*')
TAGS = ('osmid', 'highway', 'name', 'oneway', 'lanes', 'width', 'maxspeed',
        'surface', 'access', 'bridge', 'tunnel', 'layer')


def parse_linestring(text):
    """Accept only finite two-dimensional WGS84 LINESTRING; never eval WKT."""
    match = re.fullmatch(r'\s*LINESTRING\s*\(([^()]*)\)\s*', text)
    if not match:
        raise ValueError('Expected a two-dimensional LINESTRING')
    points = []
    for pair in match[1].split(','):
        m = POINT.fullmatch(pair)
        if not m:
            raise ValueError('Invalid LINESTRING coordinate pair')
        lon, lat = map(float, m.groups())
        if not (math.isfinite(lon) and math.isfinite(lat) and -180 <= lon <= 180 and -90 <= lat <= 90):
            raise ValueError('Nonfinite or out-of-range WGS84 coordinate')
        points.append((lon, lat))
        if len(points) > MAX_POINTS:
            raise ValueError('Coordinate budget exceeded')
    if len(points) < 2 or len(set(points)) < 2:
        raise ValueError('Degenerate LINESTRING')
    return tuple(points)


def inspect_csv(raw, expected_sha256):
    if len(raw) > MAX_BYTES:
        raise ValueError('Byte budget exceeded')
    if not re.fullmatch('[0-9a-f]{64}', expected_sha256):
        raise ValueError('Expected a lowercase SHA-256 digest')
    actual = hashlib.sha256(raw).hexdigest()
    if actual != expected_sha256:
        raise ValueError('Candidate SHA-256 mismatch; no report produced')
    reader = csv.DictReader(io.StringIO(raw.decode('utf-8-sig'), newline=''))
    columns = reader.fieldnames
    if not columns or len(set(columns)) != len(columns) or 'geometry' not in columns:
        raise ValueError('Missing geometry or duplicate CSV columns')
    present = Counter()
    directions = Counter()
    geometries = Counter()
    ids = set()
    row_count = point_count = 0
    west = south = math.inf
    east = north = -math.inf
    for row in reader:
        row_count += 1
        if row_count > MAX_ROWS:
            raise ValueError('Row budget exceeded')
        if None in row or any(v is None for v in row.values()):
            raise ValueError(f'Malformed CSV row {row_count}')
        coords = parse_linestring(row['geometry'])
        point_count += len(coords)
        if point_count > MAX_POINTS:
            raise ValueError('Coordinate budget exceeded')
        for lon, lat in coords:
            west, east = min(west, lon), max(east, lon)
            south, north = min(south, lat), max(north, lat)
        # Geometric equality is a count only, never an edge deduplication step.
        geometries[min(coords, coords[::-1])] += 1
        for tag in TAGS:
            if row.get(tag, '').strip():
                present[tag] += 1
        if row.get('osmid', '').strip():
            ids.add(row['osmid'].strip())
        directions[row.get('oneway', '').strip() or '(missing)'] += 1
    if not row_count:
        raise ValueError('Empty candidate')
    node_columns = {name: name in columns for name in ('u', 'v', 'key')}
    return {
        'schemaVersion': 1, 'algorithm': 'osmnx-csv-candidate-inspection/1',
        'inputSha256': actual, 'inputBytes': len(raw), 'rowCount': row_count,
        'coordinateOccurrenceCount': point_count, 'columns': columns,
        'boundsWsen': [west, south, east, north],
        'uniqueOsmidCellCount': len(ids),
        'uniqueUndirectedCoordinateSequenceCount': len(geometries),
        'duplicateOrReverseRowCount': row_count - len(geometries),
        'populatedTagRowCounts': {tag: present[tag] for tag in TAGS},
        'onewayCellCounts': dict(sorted(directions.items())),
        'sourceNodeColumnPresence': node_columns,
        'disposition': 'research-only-not-ingested',
        'navigationReady': False, 'constructionReady': False,
        'geometryModified': False,
        'unverifiedGates': ['Data licence and upstream attribution evidence',
                            'Complete city and corridor overlap coverage',
                            'Original source nodes, ways and restriction relations',
                            'Access, direction, grade separation and terrain review'],
        'limitations': [
            'CSV column presence does not validate node identity, tag meaning or licence.',
            'osmid cells are opaque way identifiers, not junction-node identities; lists are not expanded.',
            'Equal or reversed coordinates are counted only; no edges are merged or connected.',
            'Rows may be directed OSMnx edges, not unique roads; missing tags remain unknown.',
            'Bounds are observed data extent, not city coverage or survey accuracy.',
            'No road graph, construction mesh or adopted source manifest is produced.'
        ]
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv', type=Path)
    parser.add_argument('--sha256', required=True, help='Previously reviewed candidate byte digest')
    parser.add_argument('--output', type=Path, required=True,
                        help='Research report path; must be under data/generated/')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    try:
        output = args.output.resolve()
        if not output.is_relative_to((root / 'data/generated').resolve()):
            raise ValueError('Report output must be under data/generated/')
        if output == args.csv.resolve():
            raise ValueError('Report cannot overwrite input')
        with args.csv.open('rb') as stream:
            raw = stream.read(MAX_BYTES + 1)
        report = inspect_csv(raw, args.sha256)
        from build_city_network import atomic_json
        atomic_json(output, report)
        print(f"Research only: {report['rowCount']} rows; construction/navigation remain blocked. {output}")
    except (ValueError, OSError, UnicodeError, csv.Error) as exc:
        parser.exit(1, f'Candidate inspection failed: {exc}\n')


if __name__ == '__main__':
    main()
