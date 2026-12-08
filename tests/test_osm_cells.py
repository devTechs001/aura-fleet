"""Synthetic source-conservation contracts for local OSM construction cells."""
import gzip
import json
import math
from pathlib import Path
import sys
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'tools'))
import partition_osm_cells as cells
import import_osm_world as osm

ORIGIN = (0, 36)


def fixture():
    frame = osm.LocalFrame(*ORIGIN)
    root = ET.Element('osm', version='0.6')
    # Closed ring exits/re-enters cells, coincident distinct IDs, isolated context.
    for ident, point in enumerate([(-1200, 100), (100, 100), (1200, 100),
                                   (1200, 1200), (100, 1200), (100, 100), (70000, 0)], 1):
        lat, lon = frame.inverse(*point)
        el = ET.SubElement(root, 'node', id=str(ident), lat=str(lat), lon=str(lon))
        if ident == 7:
            ET.SubElement(el, 'tag', k='name', v='Synthetic isolated café')
    for ident, refs in [(100, [1, 2, 3, 4, 5, 2, 1]), (200, [2, 6]), (300, []), (301, [7])]:
        el = ET.SubElement(root, 'way', id=str(ident))
        for n in refs:
            ET.SubElement(el, 'nd', ref=str(n))
        ET.SubElement(el, 'tag', k='building' if ident == 100 else 'highway',
                      v='yes' if ident == 100 else 'service')
    rel = ET.SubElement(root, 'relation', id='400')
    ET.SubElement(rel, 'tag', k='type', v='multipolygon')
    ET.SubElement(rel, 'member', type='way', ref='100', role='outer')
    ET.SubElement(rel, 'member', type='way', ref='999', role='inner')
    rel = ET.SubElement(root, 'relation', id='401')
    ET.SubElement(rel, 'tag', k='type', v='restriction')
    ET.SubElement(rel, 'tag', k='restriction', v='no_left_turn')
    for ref, role in [(100, 'from'), (100, 'via'), (200, 'to')]:
        ET.SubElement(rel, 'member', type='way', ref=str(ref), role=role)
    return ET.tostring(root, encoding='utf-8', xml_declaration=True)


def lines(path):
    return [json.loads(line) for line in path.read_text().splitlines()]


class OSMCellTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.raw = self.root/'synthetic.osm'
        self.raw.write_bytes(fixture())

    def build(self, name='pack', **kwargs):
        return cells.build_pack(self.raw, self.root/name, ORIGIN, cell_size_m=1000, **kwargs)

    def test_exact_record_edge_and_coordinate_reconstruction(self):
        manifest = self.build()
        self.assertTrue(cells.verify_pack(self.root/'pack')['verified'])
        pack = self.root/'pack'
        _, nodes, ways, relations = osm.read_osm(self.raw)
        self.assertEqual(lines(pack/'source-nodes.jsonl'), [{'id': n, **v} for n, v in sorted(nodes.items())])
        self.assertEqual(lines(pack/'source-ways.jsonl'), [v for _, v in sorted(ways.items())])
        self.assertEqual(lines(pack/'source-relations.jsonl'), relations)
        owned, seen_edges = [], set()
        fragments = []
        appearances = {}
        for c in manifest['cells']:
            data = json.loads((pack/c['file']).read_text())
            frame = osm.LocalFrame(*data['originLatLon'])
            self.assertLessEqual(c['maxRadiusM'], 30000)
            for n in data['nodes']:
                owned.append(n['id'])
                lat, lon = frame.inverse(*n['pointM'])
                self.assertAlmostEqual(lat, nodes[n['id']]['lat'], places=10)
                self.assertAlmostEqual(lon, nodes[n['id']]['lon'], places=10)
            for fragment in data['wayFragments']:
                fragments.append(fragment)
                ident, a, b = fragment['wayId'], fragment['startNodeIndex'], fragment['endNodeIndex']
                self.assertEqual(fragment['nodeIds'], ways[ident]['refs'][a:b+1])
                for i in range(a, b):
                    self.assertNotIn((ident, i), seen_edges)
                    seen_edges.add((ident, i))
                for n, point in zip(fragment['nodeIds'], fragment['pointsM']):
                    appearances.setdefault(n, set()).add(c['id'])
                    self.assertLessEqual(math.hypot(*point), 30000)
                    lat, lon = frame.inverse(*point)
                    self.assertAlmostEqual(lat, nodes[n]['lat'], places=10)
                    self.assertAlmostEqual(lon, nodes[n]['lon'], places=10)
        self.assertEqual(sorted(owned), sorted(nodes))
        self.assertEqual(len(owned), len(set(owned)))
        expected_edges = {(w, i) for w, v in ways.items() for i in range(max(0, len(v['refs'])-1))}
        self.assertEqual(seen_edges, expected_edges)
        self.assertTrue(any(f['wayId'] == 100 and not f['wholeWay'] for f in fragments))
        self.assertEqual(ways[100]['refs'][0], ways[100]['refs'][-1], 'original ring remains closed in catalog')
        seams = lines(pack/'shared-geometry-nodes.jsonl')
        self.assertEqual({n['nodeId']: set(n['cells']) for n in seams},
                         {n: v for n, v in appearances.items() if len(v)>1})
        self.assertIn(2, owned); self.assertIn(6, owned)  # no proximity welding
        self.assertFalse(manifest['navigationReady']); self.assertFalse(manifest['constructionReady'])
        self.assertEqual(manifest['coverage']['waysWithoutEdgesRetainedInCatalog'], 2)
        self.assertEqual(lines(pack/'unresolved-relation-members.jsonl'),
                         [{'relationId': 400, 'memberIndex': 1,
                           'member': {'type': 'way', 'ref': '999', 'role': 'inner'}}])
        for name, info in manifest['files'].items():
            self.assertEqual(cells.file_digest(pack/name), {k: info[k] for k in ('sha256', 'bytes')})

    def test_deterministic_output_and_raw_gzip_geometry_parity(self):
        a = self.build('a')
        b = self.build('b')
        self.assertEqual(a, b)
        self.assertEqual((self.root/'a/index.json').read_bytes(), (self.root/'b/index.json').read_bytes())
        zipped = self.root/'synthetic.osm.gz'
        zipped.write_bytes(gzip.compress(self.raw.read_bytes(), mtime=0))
        c = cells.build_pack(zipped, self.root/'c', ORIGIN, cell_size_m=1000)
        self.assertEqual(a['files'], c['files'])
        self.assertEqual(a['cells'], c['cells'])
        self.assertEqual(a['source']['sha256'], c['source']['sha256'])

    def test_missing_node_and_overlong_edge_fail_without_partial_pack(self):
        self.raw.write_bytes(fixture().replace(b'<nd ref="6"', b'<nd ref="999"'))
        with self.assertRaisesRegex(ValueError, 'missing source nodes'):
            self.build()
        self.assertFalse((self.root/'pack').exists())
        frame = osm.LocalFrame(*ORIGIN)
        lat, lon = frame.inverse(100000, 0)
        self.raw.write_text(f'<osm><node id="1" lat="0" lon="36"/><node id="2" lat="{lat}" lon="{lon}"/><way id="1"><nd ref="1"/><nd ref="2"/></way></osm>')
        with self.assertRaisesRegex(ValueError, 'exceeds 30 km'):
            self.build()
        self.assertFalse((self.root/'pack').exists())

    def test_existing_pack_and_invalid_grid_are_never_overwritten(self):
        self.build()
        old = (self.root/'pack/index.json').read_bytes()
        with self.assertRaisesRegex(ValueError, 'already exists'):
            self.build()
        self.assertEqual((self.root/'pack/index.json').read_bytes(), old)
        for size in (0, 99, 30001, float('nan'), float('inf'), True):
            with self.assertRaises(ValueError):
                cells.build_pack(self.raw, self.root/'bad', ORIGIN, cell_size_m=size)
        self.assertFalse((self.root/'bad').exists())

    def test_publication_failure_cleans_staging_and_retains_source(self):
        before = self.raw.read_bytes()
        for target in ('_json_lines', 'os.rename'):
            with self.subTest(target=target), patch('partition_osm_cells.'+target, side_effect=OSError('disk error')):
                with self.assertRaises(OSError):
                    self.build()
            self.assertEqual(self.raw.read_bytes(), before)
            self.assertEqual(sorted(p.name for p in self.root.iterdir()), ['synthetic.osm'])

    def test_verifier_detects_corruption_and_rehashed_duplicate_edges(self):
        manifest = self.build()
        output = self.root/'pack'
        entry = next(c for c in manifest['cells'] if c['wayFragments'])
        path = output/entry['file']
        before = path.read_bytes()
        path.write_bytes(before+b' ')
        with self.assertRaisesRegex(ValueError, 'checksum'):
            cells.verify_pack(output)
        data = json.loads(before)
        data['wayFragments'].append(data['wayFragments'][0])
        path.write_text(json.dumps(data))
        entry['wayFragments'] += 1
        manifest['coverage']['wayFragments'] += 1
        manifest['files'][entry['file']] = cells.file_digest(path)
        (output/'index.json').write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError, 'duplicated/missing source edges'):
            cells.verify_pack(output)

    def test_verifier_refuses_path_traversal_and_false_readiness(self):
        manifest = self.build()
        output = self.root/'pack'
        manifest['files']['../outside'] = {'sha256': '0'*64, 'bytes': 0}
        (output/'index.json').write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError, 'inventory'):
            cells.verify_pack(output)
        del manifest['files']['../outside']
        manifest['navigationReady'] = True
        (output/'index.json').write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError, 'readiness'):
            cells.verify_pack(output)

    def test_cell_budget_and_standalone_cli_check(self):
        with patch.object(cells, 'MAX_CELLS', 1):
            with self.assertRaisesRegex(ValueError, 'cell-count budget'):
                self.build()
        self.assertFalse((self.root/'pack').exists())
        self.build()
        result = subprocess.run([sys.executable, str(ROOT/'tools/partition_osm_cells.py'),
                                 '--check', '--output', str(self.root/'pack')],
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue(json.loads(result.stdout)['verified'])

    def test_pinned_receipt_mismatch_rejected(self):
        with self.assertRaisesRegex(ValueError, 'receipt mismatch'):
            self.build(expected={'compressedSha256': '0'*64})
        self.assertFalse((self.root/'pack').exists())
        zipped = self.root/'synthetic.osm.gz'
        zipped.write_bytes(gzip.compress(self.raw.read_bytes()))
        provenance, *_ = osm.read_osm(zipped)
        expected = {'format': 'osm-xml-gzip', 'compressedSha256': provenance['inputSha256'],
                    'xmlSha256': provenance['sha256'], 'inputBytes': provenance['inputBytes'],
                    'expectedCounts': provenance['counts']}
        result = cells.build_pack(zipped, self.root/'good', ORIGIN, expected=expected)
        self.assertEqual(result['sourceReceipt'], expected)


if __name__ == '__main__':
    unittest.main()
