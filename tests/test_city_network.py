"""Offline synthetic tests: Mombasa adapter, publication and city coverage gates."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import acquire_mombasa_draft as acquire
import build_city_network as network
from import_osm_world import compile_world


def synthetic():
    return {'elements': [
        {'type': 'node', 'id': 1, 'lat': -4.055, 'lon': 39.668},
        {'type': 'node', 'id': 2, 'lat': -4.055, 'lon': 39.669},
        {'type': 'way', 'id': 10, 'nodes': [1, 2], 'tags': {'highway': 'residential', 'name': 'Synthetic <street>'}},
        {'type': 'relation', 'id': 20, 'tags': {'type': 'multipolygon'},
         'members': [{'type': 'way', 'ref': 999, 'role': 'inner'}]}]}


class CityNetworkTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.xml = self.root / 'synthetic.osm'

    def convert(self, source=None):
        return acquire.convert_mirror(json.dumps(source or synthetic()).encode(), self.xml)

    def world(self):
        return compile_world(ROOT / 'tests/fixtures/osm_local.osm', [-1.286389, 36.817223],
                             source_url='synthetic:test', source_date='2026-12-03', synthetic=True)

    def test_adapter_preserves_order_tags_and_relation_roles(self):
        counts = self.convert()
        self.assertEqual(dict(counts), {'node': 2, 'way': 1, 'relation': 1})
        root = ET.parse(self.xml).getroot()
        self.assertEqual([x.get('ref') for x in root.find('way').findall('nd')], ['1', '2'])
        self.assertEqual(root.find("way/tag[@k='name']").get('v'), 'Synthetic <street>')
        self.assertEqual(root.find('relation/member').attrib, {'type': 'way', 'ref': '999', 'role': 'inner'})
        self.assertEqual(len(root.findall('way')), 1)  # no fake relation outlines

    def test_missing_node_is_not_a_straight_shortcut(self):
        s = synthetic()
        s['elements'][2]['nodes'] = [1, 999, 2]
        with self.assertRaisesRegex(ValueError, 'missing source node'):
            self.convert(s)

    def test_duplicate_invalid_deleted_and_nonfinite_elements(self):
        sources = []
        s = synthetic(); s['elements'].append(s['elements'][0]); sources.append(s)
        s = synthetic(); s['elements'][0]['lat'] = float('nan'); sources.append(s)
        s = synthetic(); s['elements'][0]['lon'] = 181; sources.append(s)
        s = synthetic(); s['elements'][0]['visible'] = False; sources.append(s)
        s = synthetic(); s['elements'][0]['id'] = True; sources.append(s)
        s = synthetic(); s['elements'][0]['type'] = 'bogus'; sources.append(s)
        for source in sources:
            with self.subTest(source=source), self.assertRaises(ValueError):
                self.convert(source)

    def test_hash_failure_never_publishes_world(self):
        source = self.root / 'raw.json'; source.write_text(json.dumps(synthetic()))
        output = self.root / 'world.json'; output.write_text('previous world')
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            acquire.build(source, output)
        self.assertEqual(output.read_text(), 'previous world')
        self.assertFalse(source.with_suffix('.osm').exists())

    def test_build_retains_relations_and_unknown_snapshot(self):
        source = self.root / 'raw.json'; source.write_text(json.dumps(synthetic()))
        spec = json.loads(acquire.MANIFEST.read_text())
        spec.update(sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
                    expectedCounts={'node': 2, 'way': 1, 'relation': 1})
        manifest = self.root / 'manifest.json'; manifest.write_text(json.dumps(spec))
        world = acquire.build(source, self.root / 'world.json', manifest)
        self.assertIsNone(world['geo']['source']['date'])
        self.assertFalse(world['geo']['source']['snapshotDateKnown'])
        self.assertEqual(world['geo']['sourceRelations'][0]['members'][0]['role'], 'inner')
        self.assertFalse(world['geo']['validation']['navigationReady'])
        self.assertEqual(world['daylight']['latitudeDeg'], -4.055)
        self.assertEqual(len(world['lanes']), 2)

    def test_bad_counts_rejected(self):
        source = self.root / 'raw.json'; source.write_text(json.dumps(synthetic()))
        spec = json.loads(acquire.MANIFEST.read_text())
        spec['sha256'] = hashlib.sha256(source.read_bytes()).hexdigest()
        manifest = self.root / 'manifest.json'; manifest.write_text(json.dumps(spec))
        with self.assertRaisesRegex(ValueError, 'counts'):
            acquire.build(source, self.root / 'world.json', manifest)

    def test_payload_preserves_real_compiler_topology_and_heights(self):
        world = self.world()
        payload = network.city_payload(world, 'nairobi')
        self.assertEqual([l['points'] for l in payload['lanes']], [l['points'] for l in world['lanes']])
        self.assertEqual([l['next'] for l in payload['lanes']], [l['next'] for l in world['lanes']])
        self.assertEqual(payload['buildings'], world['environment']['sourceBuildings'])
        self.assertFalse(payload['navigationReady'])

    def test_invalid_frames_geometry_and_connections_fail_closed(self):
        base = self.world()
        cases = []
        w = copy.deepcopy(base); w['geo']['scale'] = .1; cases.append(w)
        w = copy.deepcopy(base); w['geo']['referenceLon'] = float('nan'); cases.append(w)
        w = copy.deepcopy(base); w['lanes'][0]['points'][0][0] = 30001; cases.append(w)
        w = copy.deepcopy(base); w['lanes'][0]['next'] = [99999999]; cases.append(w)
        w = copy.deepcopy(base); w['lanes'].append(w['lanes'][0]); cases.append(w)
        w = copy.deepcopy(base); w['lanes'][0]['source']['nodeIds'] = [1]; cases.append(w)
        w = copy.deepcopy(base); w['geo']['source'].pop('attribution'); cases.append(w)
        w = copy.deepcopy(base); w['environment']['sourceBuildings'][0]['heightM'] = float('inf'); cases.append(w)
        for world in cases:
            with self.subTest(case=len(cases)), self.assertRaises(ValueError):
                network.city_payload(world, 'nairobi')

    def test_atomic_index_and_missing_city_states(self):
        world = self.root / 'world.json'; world.write_text(json.dumps(self.world()))
        out = self.root / 'published'
        index = network.build({'nairobi': world}, out)
        available = next(c for c in index['cities'] if c['id'] == 'nairobi')
        self.assertTrue((out / available['file']).exists())
        self.assertIsNone(next(c for c in index['cities'] if c['id'] == 'mombasa')['file'])
        for corridor in index['corridors']:
            self.assertFalse(corridor['drivable'])
            self.assertIsNone(corridor['geometry'])
        previous = (out / 'index.json').read_bytes()
        self.assertEqual(index, network.build({'nairobi': world}, out))
        world.write_text('{}')
        with self.assertRaises(ValueError):
            network.build({'nairobi': world}, out)
        self.assertEqual(previous, (out / 'index.json').read_bytes())
        self.assertEqual(len(list(out.glob('nairobi-*.json'))), 1)

    def test_city_frame_cannot_be_mislabeled(self):
        world = self.root / 'nairobi.json'; world.write_text(json.dumps(self.world()))
        with self.assertRaisesRegex(ValueError, 'catalog city'):
            network.build({'mombasa': world}, self.root / 'out')
        self.assertFalse((self.root / 'out/index.json').exists())

    def test_explicit_unknown_or_missing_file_rejected(self):
        with self.assertRaisesRegex(ValueError, 'catalog'):
            network.build({'invented-city': self.root / 'absent'}, self.root / 'out')
        with self.assertRaises(FileNotFoundError):
            network.build({'nairobi': self.root / 'absent'}, self.root / 'out')


if __name__ == '__main__':
    unittest.main()
