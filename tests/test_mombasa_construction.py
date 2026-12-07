"""Synthetic source-preservation contracts; fixtures are not geographic evidence."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_mombasa_construction import compile_construction


class MombasaConstructionTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((ROOT / 'data/sources/mombasa_construction.json').read_text())
        self.source = json.loads((ROOT / 'data/sources/mombasa_mirror.json').read_text())
        self.elements = []
        for i, ident in enumerate(self.plan['roadIds']):
            nodes = [10000 + i * 2, 10001 + i * 2]
            for j, n in enumerate(nodes):
                self.elements.append({'type': 'node', 'id': n, 'lat': -4.055 + i * .00001,
                                      'lon': 39.66 + j * .0001})
            tags = {'highway': 'trunk', 'name': 'SYNTHETIC fixture', 'oneway': 'yes'}
            if ident in self.plan['bridgeIds']:
                tags.update(bridge='yes', layer='1')
            self.elements.append({'type': 'way', 'id': ident, 'nodes': nodes, 'tags': tags})
        for i, coords in enumerate([(39.65, -4.04), (39.651, -4.04), (39.651, -4.039), (39.65, -4.039)]):
            self.elements.append({'type': 'node', 'id': 20000 + i, 'lon': coords[0], 'lat': coords[1]})
        self.elements.append({'type': 'way', 'id': self.plan['footprintId'],
                              'nodes': [20000, 20001, 20002, 20003, 20000],
                              'tags': {'man_made': 'bridge', 'name': 'SYNTHETIC footprint'}})
        self.elements.append({'type': 'relation', 'id': self.plan['relationId'],
                              'tags': {'type': 'bridge', 'name': 'SYNTHETIC relation'},
                              'members': [{'type': 'way', 'role': 'across', 'ref': i}
                                          for i in self.plan['bridgeIds'][:2]]})
        for ident in self.plan['landmarkNodeIds']:
            self.elements.append({'type': 'node', 'id': ident, 'lat': -4.06, 'lon': 39.67,
                                  'tags': {'name': 'SYNTHETIC landmark point'}})

    def raw(self):
        raw = json.dumps({'elements': self.elements}).encode()
        self.plan['sourceSha256'] = self.source['sha256'] = hashlib.sha256(raw).hexdigest()
        return raw

    def compile(self):
        return compile_construction(self.raw(), self.plan, self.source)

    def test_complete_source_nodes_geometry_tags_and_no_mutation(self):
        raw = self.raw()
        before = copy.deepcopy([self.plan, self.source, self.elements])
        result = compile_construction(raw, self.plan, self.source)
        self.assertEqual(len(result['roads']), 125)
        for r, ident in zip(result['roads'], self.plan['roadIds']):
            way = next(e for e in self.elements if e['type'] == 'way' and e['id'] == ident)
            self.assertEqual(r['nodeIds'], way['nodes'])
            self.assertEqual(r['tags'], way['tags'])
            self.assertEqual(r['displayShiftM'], 0)
            self.assertEqual(len(r['points']), len(way['nodes']))
        self.assertEqual([self.plan, self.source, self.elements], before)
        self.assertFalse(result['navigationReady'])
        self.assertFalse(result['collision'])
        self.assertEqual(result['frame']['referenceLat'], -4.055)

    def test_corruption_is_not_replaced(self):
        raw = self.raw()
        with self.assertRaises(ValueError):
            compile_construction(raw + b' ', self.plan, self.source)

    def test_missing_node_and_duplicate_source_rejected(self):
        self.elements.pop(0)
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        self.elements.append(copy.deepcopy(self.elements[0]))
        with self.assertRaises(ValueError):
            self.compile()

    def test_open_footprint_not_closed_speculatively(self):
        next(e for e in self.elements if e['type'] == 'way' and e['id'] == self.plan['footprintId'])['nodes'].pop()
        with self.assertRaises(ValueError):
            self.compile()

    def test_nonlocal_or_degenerate_coordinates_rejected(self):
        self.elements[0]['lon'] = 36.8
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        self.elements[1]['lon'] = self.elements[0]['lon']
        with self.assertRaises(ValueError):
            self.compile()

    def test_bridge_relation_members_and_view_coverage_required(self):
        next(e for e in self.elements if e['type'] == 'relation')['members'].pop()
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        self.plan['views'][0]['roadIds'] = [9999999]
        with self.assertRaises(ValueError):
            self.compile()

    def test_invalid_selection_and_frame(self):
        self.plan['roadIds'][0] = self.plan['roadIds'][1]
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        self.plan['originLatLon'] = [-1.3064, 36.8255]
        with self.assertRaises(ValueError):
            self.compile()

    def test_optional_real_source_reproduction(self):
        raw = ROOT / 'data/raw/mombasa-mirror.json'
        if not raw.exists():
            self.skipTest('Acquired inputs absent; prepared JS regression verifies actual source data')
        result = compile_construction(raw.read_bytes(), self.plan, self.source)
        self.assertEqual(len(result['roads']), 125)
        self.assertEqual(result['bridgeFootprint']['sourceId'], 'way/1451340418')
        self.assertEqual(len(result['landmarks']), 4)


if __name__ == '__main__':
    unittest.main()
