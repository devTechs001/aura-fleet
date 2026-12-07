"""Synthetic contracts: no fixture is evidence of real streets or shorelines."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_mombasa_island import compile_island


class MombasaIslandTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((ROOT / 'data/sources/mombasa_island.json').read_text())
        self.source = json.loads((ROOT / 'data/sources/mombasa_mirror.json').read_text())
        self.elements = []
        for i, ident in enumerate(self.plan['roadIds']):
            ns = [10000 + 2 * i, 10001 + 2 * i]
            self.elements.extend([{'type': 'node', 'id': n, 'lat': -4.055 + i * .00001,
                                   'lon': 39.66 + j * .0001} for j, n in enumerate(ns)])
            self.elements.append({'type': 'way', 'id': ident, 'nodes': ns,
                                  'tags': {'highway': 'tertiary', 'name': 'SYNTHETIC street'}})
        for i, ident in enumerate(self.plan['marketIds'] + self.plan['waterIds']):
            ns = [20000 + 10 * i + j for j in range(4)]
            for n, (lon, lat) in zip(ns, [(39.65, -4.04), (39.651, -4.04), (39.651, -4.039), (39.65, -4.039)]):
                self.elements.append({'type': 'node', 'id': n, 'lat': lat, 'lon': lon})
            tags = {'building': 'yes', 'amenity': 'marketplace'} if i < 2 else {'natural': 'water'}
            self.elements.append({'type': 'way', 'id': ident, 'nodes': ns + [ns[0]],
                                  'tags': {**tags, 'name': 'SYNTHETIC plan'}})
        for i, ident in enumerate(self.plan['incompleteRelationIds']):
            self.elements.append({'type': 'relation', 'id': ident,
                                  'tags': {'type': 'multipolygon', 'natural': 'water', 'name': 'SYNTHETIC incomplete'},
                                  'members': [{'type': 'way', 'role': 'outer', 'ref': 999000 + i}]})

    def raw(self):
        raw = json.dumps({'elements': self.elements}).encode()
        self.plan['sourceSha256'] = self.source['sha256'] = hashlib.sha256(raw).hexdigest()
        return raw

    def compile(self):
        return compile_island(self.raw(), self.plan, self.source)

    def test_exact_geometry_tags_nodes_and_no_mutation(self):
        raw = self.raw()
        before = copy.deepcopy([self.plan, self.elements, self.source])
        result = compile_island(raw, self.plan, self.source)
        for r in result['roads'] + result['markets'] + result['water']:
            e = next(e for e in self.elements if e['type'] == 'way' and r['sourceId'] == 'way/' + str(e['id']))
            self.assertEqual(r['nodeIds'], e['nodes'])
            self.assertEqual(r['tags'], e['tags'])
            self.assertEqual(r['displayShiftM'], 0)
        self.assertEqual([self.plan, self.elements, self.source], before)
        self.assertFalse(result['navigationReady'])
        self.assertFalse(result['collision'])
        self.assertEqual(len(result['roads']), 71)
        self.assertEqual(result['incompleteWaterRelations'][0]['missingWayIds'], [999000])

    def test_digest_corruption_and_duplicate_elements(self):
        raw = self.raw()
        with self.assertRaises(ValueError):
            compile_island(raw + b' ', self.plan, self.source)
        self.elements.append(copy.deepcopy(self.elements[0]))
        with self.assertRaises(ValueError):
            self.compile()

    def test_missing_node_and_nonlocal_frame(self):
        self.elements.pop(0)
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        self.plan['originLatLon'] = [-1.3064, 36.8255]
        with self.assertRaises(ValueError):
            self.compile()

    def test_open_water_not_closed_and_wrong_class_rejected(self):
        next(e for e in self.elements if e['type'] == 'way' and e['id'] == self.plan['waterIds'][0])['nodes'].pop()
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        next(e for e in self.elements if e['type'] == 'way')['tags']['highway'] = 'trunk'
        with self.assertRaises(ValueError):
            self.compile()

    def test_relation_dependent_water_needs_separate_hole_review(self):
        relation = next(e for e in self.elements if e['type'] == 'relation')
        relation['members'].append({'type': 'way', 'role': 'inner', 'ref': self.plan['waterIds'][0]})
        with self.assertRaises(ValueError):
            self.compile()

    def test_invalid_and_degenerate_selection_or_view(self):
        self.plan['roadIds'].append(self.plan['roadIds'][0])
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        self.plan['views'][0]['roadIds'] = [999999]
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        self.elements[1]['lon'] = self.elements[0]['lon']
        with self.assertRaises(ValueError):
            self.compile()

    def test_optional_pinned_raw_reproduction(self):
        path = ROOT / 'data/raw/mombasa-mirror.json'
        if not path.exists():
            self.skipTest('Acquired raw absent; prepared JS regression verifies raw equality')
        result = compile_island(path.read_bytes(), self.plan, self.source)
        self.assertEqual([len(w['points']) - 1 for w in result['water']], [483, 26])
        self.assertEqual([len(r['missingWayIds']) for r in result['incompleteWaterRelations']], [27, 3])


if __name__ == '__main__':
    unittest.main()
