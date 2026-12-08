#!/usr/bin/env python3
"""Bounded XML events into SQLite, retaining a whole county without graph RAM.

Separate reviewed disk backend: the existing runtime importer/budgets are not
changed. Original archive remains the authority for XML/editing metadata.
"""
import argparse
from collections import Counter
import gzip
import hashlib
import json
import math
import os
from pathlib import Path
import sqlite3
import tempfile
from xml.parsers import expat
import zlib

from import_osm_world import (LocalFrame, finite, _InputReader, READ_CHUNK,
                              MAX_TAGS, MAX_RECORD_REFERENCES, MAX_XML_DEPTH,
                              DRIVABLE, access_allowed)
from partition_osm_cells import file_digest

MIB = 1024 * 1024
# Reviewed for the pinned 90 MB Kakamega county source, not country-scale claims.
LIMITS = {'inputBytes': 128*MIB, 'xmlBytes': 2*1024*MIB,
          'records': 8_000_000, 'references': 32_000_000, 'elements': 48_000_000}


def compact(value):
    return json.dumps(value, separators=(',', ':'), ensure_ascii=False, allow_nan=False)


def connect_readonly(path):
    conn = sqlite3.connect(Path(path).resolve().as_uri()+'?mode=ro', uri=True)
    conn.execute('PRAGMA cache_size=-32768')
    conn.execute('PRAGMA temp_store=FILE')
    return conn


def check_pin(provenance, receipt):
    for key, actual in [('compressedSha256', provenance['inputSha256']),
                        ('inputBytes', provenance['inputBytes'])]:
        if receipt.get(key) != actual:
            raise ValueError(f'source receipt mismatch: {key}')
    if receipt.get('format') != 'osm-xml-gzip' or provenance['compression'] != 'gzip':
        raise ValueError('disk county input must be pinned OSM XML gzip')
    for key, actual in [('xmlSha256', provenance['sha256']), ('expectedCounts', provenance['counts'])]:
        if receipt.get(key) is not None and receipt[key] != actual:
            raise ValueError(f'source receipt mismatch: {key}')


def catalog_stats(conn):
    """SQL-backed source closure/count checks, not routing or ring validation."""
    counts = {kind: conn.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]
              for kind, table in [('node', 'nodes'), ('way', 'ways'), ('relation', 'relations')]}
    missing = conn.execute('''SELECT COUNT(*) FROM ways w, json_each(w.refs) r
        LEFT JOIN nodes n ON n.id=CAST(r.value AS INTEGER) WHERE n.id IS NULL''').fetchone()[0]
    row = conn.execute('SELECT MIN(lon),MIN(lat),MAX(lon),MAX(lat),MAX(x*x+y*y),SUM(x*x+y*y>900000000) FROM nodes').fetchone()
    if row[0] is None:
        raise ValueError('source contains no nodes')
    relation_types = Counter()
    missing_types, object_types = Counter(), Counter()
    affected = {}
    for ident, tags, members in conn.execute('SELECT id,tags,members FROM relations ORDER BY id'):
        kind = json.loads(tags).get('type', 'untagged')
        relation_types[kind] += 1
        for m in json.loads(members):
            table = {'node': 'nodes', 'way': 'ways', 'relation': 'relations'}.get(m['type'])
            if table is None:
                raise ValueError('unknown relation member type')
            if conn.execute(f'SELECT 1 FROM {table} WHERE id=?', (int(m['ref']),)).fetchone() is None:
                missing_types[kind] += 1
                object_types[m['type']] += 1
                affected.setdefault(kind, set()).add(ident)
    motor_roads = 0
    for (tags,) in conn.execute("SELECT tags FROM ways WHERE json_extract(tags,'$.highway') IS NOT NULL"):
        t = json.loads(tags)
        motor_roads += t.get('highway') in DRIVABLE and access_allowed(t)
    return {'counts': counts, 'missingWayNodeReferences': missing,
            'observedNodeBboxWsen': list(row[:4]), 'maxRadiusM': math.sqrt(row[4]),
            'nodesBeyond30km': row[5],
            'sourceEdges': conn.execute('SELECT SUM(MAX(0,json_array_length(refs)-1)) FROM ways').fetchone()[0] or 0,
            'nodeOwnerCells': conn.execute('SELECT COUNT(*) FROM (SELECT cx,cy FROM nodes GROUP BY cx,cy)').fetchone()[0],
            'buildingTaggedWays': conn.execute("SELECT COUNT(*) FROM ways WHERE json_extract(tags,'$.building') IS NOT NULL AND json_extract(tags,'$.building')<>'no'").fetchone()[0],
            'supportedMotorRoadWays': motor_roads,
            'relationTypes': dict(relation_types), 'restrictionRelations': relation_types['restriction'],
            'unresolvedRelationMembers': sum(missing_types.values()),
            'unresolvedMembersByRelationType': dict(missing_types),
            'unresolvedMembersByObjectType': dict(object_types),
            'affectedRelationsByType': {k: len(v) for k, v in affected.items()}}


def build_catalog(source, output, receipt, *, cell_size_m=2000, limits=None):
    """Stage a new whole-source DB atomically; never change source/existing DB."""
    source, output = Path(source), Path(output)
    if output.exists() or output.is_symlink():
        raise ValueError('output exists; choose a new catalog')
    budgets = dict(LIMITS)
    if limits is not None:
        for k, value in limits.items():
            if k not in budgets or type(value) is not int or not 0 < value <= LIMITS[k]:
                raise ValueError('test/review budgets may only lower fixed disk limits')
            budgets[k] = value
    if cell_size_m not in (1000, 2000, 4000):
        raise ValueError('reviewed cell size must be 1000, 2000 or 4000 m')
    info = file_digest(source)
    if info != {'sha256': receipt['compressedSha256'], 'bytes': receipt['inputBytes']}:
        raise ValueError('compressed source pin mismatch')
    if info['bytes'] > budgets['inputBytes']:
        raise ValueError('disk input byte budget exceeded; no source clipped')
    frame = LocalFrame(*receipt['originLatLon'])
    output.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix=f'.{output.name}.', dir=output.parent)
    os.close(fd)
    stage = Path(name)
    conn = sqlite3.connect(stage)
    conn.execute('PRAGMA cache_size=-32768')
    conn.execute('PRAGMA temp_store=FILE')
    current = None
    depth = elements = records = references = 0
    counts = Counter()
    declared_bounds = None
    owner_frames = {}
    max_local_radius = 0.0
    try:
        conn.executescript('''CREATE TABLE nodes(id INTEGER PRIMARY KEY,lat REAL,lon REAL,tags TEXT,x REAL,y REAL,cx INTEGER,cy INTEGER);
            CREATE TABLE ways(id INTEGER PRIMARY KEY,refs TEXT,tags TEXT);
            CREATE TABLE relations(id INTEGER PRIMARY KEY,members TEXT,tags TEXT);
            CREATE TABLE metadata(key TEXT PRIMARY KEY,value TEXT);''')
        def forbidden(*args):
            raise ValueError('XML DTDs/entities are not accepted')
        def start(tag, attrs):
            nonlocal depth, elements, records, references, current, declared_bounds
            depth += 1; elements += 1
            if depth > MAX_XML_DEPTH or elements > budgets['elements']:
                raise ValueError('disk XML depth/element budget exceeded')
            if depth == 1 and tag != 'osm':
                raise ValueError('expected OSM XML')
            if depth == 2 and tag == 'bounds':
                declared_bounds = [finite(attrs[k], 'bounds') for k in ('minlon','minlat','maxlon','maxlat')]
            if depth == 2 and tag in {'node', 'way', 'relation'}:
                records += 1
                if records > budgets['records']:
                    raise ValueError('disk record budget exceeded; no source clipped')
                current = {'id': int(attrs['id']), 'kind': tag, 'tags': {}, 'tagCount': 0}
                if tag == 'node':
                    lat, lon = finite(attrs['lat'], 'latitude'), finite(attrs['lon'], 'longitude')
                    if not -90 <= lat <= 90 or not -180 <= lon <= 180:
                        raise ValueError('node coordinate out of range')
                    current.update(lat=lat, lon=lon)
                else:
                    current['refs' if tag == 'way' else 'members'] = []
            elif depth == 3 and current is not None:
                if tag == 'tag':
                    current['tagCount'] += 1
                    if current['tagCount'] > MAX_TAGS:
                        raise ValueError('per-record tag budget exceeded')
                    current['tags'][attrs['k']] = attrs['v']
                elif ((tag == 'nd' and current['kind'] == 'way') or
                      (tag == 'member' and current['kind'] == 'relation')):
                    references += 1
                    values = current['refs' if tag == 'nd' else 'members']
                    if references > budgets['references'] or len(values) >= MAX_RECORD_REFERENCES:
                        raise ValueError('disk reference budget exceeded; no source clipped')
                    if tag == 'member':
                        if attrs.get('type') not in {'node','way','relation'}:
                            raise ValueError('unknown relation member type')
                        int(attrs['ref'])
                        values.append(dict(attrs))
                    else:
                        values.append(int(attrs['ref']))
        def end(tag):
            nonlocal depth, current, max_local_radius
            if depth == 2 and current is not None:
                c = current; kind = c['kind']; ident = c['id']
                try:
                    if kind == 'node':
                        x,y = frame.project(c['lat'], c['lon'])
                        key = math.floor(x/cell_size_m), math.floor(y/cell_size_m)
                        if key not in owner_frames:
                            if len(owner_frames) >= 4096:
                                raise ValueError('disk owner-cell budget exceeded; no source clipped')
                            owner_frames[key] = LocalFrame(*frame.inverse((key[0]+.5)*cell_size_m,(key[1]+.5)*cell_size_m))
                        radius = math.hypot(*owner_frames[key].project(c['lat'], c['lon']))
                        if radius > 30000:
                            raise ValueError('node owner exceeds unchanged 30 km radius')
                        max_local_radius = max(max_local_radius, radius)
                        conn.execute('INSERT INTO nodes VALUES(?,?,?,?,?,?,?,?)',
                                     (ident,c['lat'],c['lon'],compact(c['tags']),x,y,*key))
                    elif kind == 'way':
                        conn.execute('INSERT INTO ways VALUES(?,?,?)', (ident,compact(c['refs']),compact(c['tags'])))
                    else:
                        conn.execute('INSERT INTO relations VALUES(?,?,?)', (ident,compact(c['members']),compact(c['tags'])))
                except sqlite3.IntegrityError as exc:
                    raise ValueError(f'duplicate {kind} {ident}') from exc
                counts[kind] += 1
                current = None
            depth -= 1
        parser = expat.ParserCreate()
        parser.StartElementHandler, parser.EndElementHandler = start, end
        parser.StartDoctypeDeclHandler = forbidden
        parser.EntityDeclHandler = forbidden
        parser.ExternalEntityRefHandler = forbidden
        parser.SetParamEntityParsing(expat.XML_PARAM_ENTITY_PARSING_NEVER)
        xml_hash, xml_bytes = hashlib.sha256(), 0
        with source.open('rb') as stream:
            if stream.read(2) != b'\x1f\x8b':
                raise ValueError('expected real gzip input')
            stream.seek(0)
            raw = _InputReader(stream, budgets['inputBytes'])
            with gzip.GzipFile(fileobj=raw) as gz:
                while chunk := gz.read(min(READ_CHUNK, budgets['xmlBytes']-xml_bytes+1)):
                    xml_bytes += len(chunk)
                    if xml_bytes > budgets['xmlBytes']:
                        raise ValueError('disk decompressed byte budget exceeded; no source clipped')
                    xml_hash.update(chunk); parser.Parse(chunk, False)
                parser.Parse(b'', True)
        provenance = {'inputSha256':raw.digest.hexdigest(),'sha256':xml_hash.hexdigest(),
                      'inputBytes':raw.size,'uncompressedBytes':xml_bytes,'compression':'gzip',
                      'counts':{k:counts[k] for k in ('node','way','relation')}}
        check_pin(provenance, receipt)
        stats = catalog_stats(conn)
        if stats['counts'] != provenance['counts']:
            raise ValueError('serialized source record count mismatch')
        if stats['missingWayNodeReferences']:
            raise ValueError('source ways have missing nodes; no shortcuts created')
        meta = {'schemaVersion':1,'kind':'source-preserving-osm-disk-catalog','source':provenance,
                'sourceFrameOriginLatLon':list(receipt['originLatLon']),'cellSizeM':cell_size_m,
                'declaredBboxWsen':declared_bounds,'stats':stats,'maxOwnedNodeRadiusM':max_local_radius,
                'limits':budgets,'navigationReady':False,'constructionReady':False}
        conn.execute('INSERT INTO metadata VALUES(?,?)', ('catalog',compact(meta)))
        conn.commit()
        if conn.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
            raise ValueError('SQLite integrity check failed')
        conn.close(); conn = None
        if output.exists() or output.is_symlink():
            raise ValueError('output appeared during build; existing catalog retained')
        os.rename(stage, output)
        return {**meta, 'catalogFile':file_digest(output)}
    except (expat.ExpatError, gzip.BadGzipFile, EOFError, zlib.error) as exc:
        raise ValueError(f'invalid gzip/XML source: {exc}') from exc
    finally:
        if conn is not None:
            conn.close()
        for candidate in (stage, Path(str(stage)+'-journal')):
            if candidate.exists():
                candidate.unlink()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('input', type=Path)
    p.add_argument('--source-manifest', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    p.add_argument('--report', type=Path, required=True)
    args = p.parse_args()
    if args.report.resolve() in {args.input.resolve(), args.output.resolve()}:
        p.error('report must not replace archive/catalog')
    report = build_catalog(args.input,args.output,json.loads(args.source_manifest.read_text()))
    args.report.parent.mkdir(parents=True,exist_ok=True)
    args.report.write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))


if __name__ == '__main__':
    main()
