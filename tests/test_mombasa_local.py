"""Synthetic compiler contracts; synthetic shapes are not real-world evidence."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_mombasa_local import compile_local


class MombasaLocalTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((ROOT / 'data/sources/mombasa_local.json').read_text())
        self.source = json.loads((ROOT / 'data/sources/mombasa_mirror.json').read_text())
        self.elements = []
        for i, ident in enumerate(self.plan['roadIds']):
            ns = [10000 + 2 * i, 10001 + 2 * i]
            self.elements.extend([{'type': 'node', 'id': n, 'lat': -4.055 + i * .00001,
                                   'lon': 39.66 + j * .0001} for j, n in enumerate(ns)])
            self.elements.append({'type': 'way', 'id': ident, 'nodes': ns,
                                  'tags': {'highway': 'residential', 'name': 'SYNTHETIC local street'}})
        for i, ident in enumerate(self.plan['greenIds'] + [215553805, 215553810]):
            ns = [20000 + 10 * i + j for j in range(4)]
            for n, (lon, lat) in zip(ns, [(39.65, -4.04), (39.651, -4.04), (39.651, -4.039), (39.65, -4.039)]):
                self.elements.append({'type': 'node', 'id': n, 'lat': lat, 'lon': lon})
            self.elements.append({'type': 'way', 'id': ident, 'nodes': ns + [ns[0]],
                                  'tags': {'natural': 'water'} if i >= 24 else {'leisure': 'park'}})
        for ident in [1131445602, 8280330717, 11521427810]:
            self.elements.append({'type': 'node', 'id': ident, 'lat': -4.056, 'lon': 39.665,
                                  'tags': {'tourism': 'artwork', 'name': 'SYNTHETIC point guard'}})

    def raw(self):
        raw = json.dumps({'elements': self.elements}).encode()
        self.plan['sourceSha256'] = self.source['sha256'] = hashlib.sha256(raw).hexdigest()
        return raw

    def compile(self):
        return compile_local(self.raw(), self.plan, self.source)

    def test_exact_geometry_tags_guards_and_no_mutation(self):
        raw = self.raw()
        before = copy.deepcopy([self.elements, self.plan, self.source])
        result = compile_local(raw, self.plan, self.source)
        for r in result['roads'] + result['green'] + result['roadGuards'] + result['waterGuards']:
            e = next(e for e in self.elements if e['type'] == 'way' and r['sourceId'] == 'way/' + str(e['id']))
            self.assertEqual(r['nodeIds'], e['nodes'])
            self.assertEqual(r['tags'], e['tags'])
            self.assertEqual(r['displayShiftM'], 0)
        self.assertEqual(len(result['roads']), 222)
        self.assertEqual(len(result['green']), 24)
        self.assertEqual(len(result['protectedPoints']), 3)
        self.assertFalse(result['navigationReady'])
        self.assertEqual([self.elements, self.plan, self.source], before)

    def test_digest_and_duplicate_source_rejected(self):
        raw = self.raw()
        with self.assertRaises(ValueError):
            compile_local(raw + b' ', self.plan, self.source)
        self.elements.append(copy.deepcopy(self.elements[0]))
        with self.assertRaises(ValueError):
            self.compile()

    def test_missing_or_nonlocal_nodes_no_shortcut(self):
        self.elements.pop(0)
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        self.elements[0]['lat'] = -1.3064
        with self.assertRaises(ValueError):
            self.compile()

    def test_open_and_relation_dependent_green_rejected(self):
        next(e for e in self.elements if e['type'] == 'way' and e['id'] == self.plan['greenIds'][0])['nodes'].pop()
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        self.elements.append({'type': 'relation', 'id': 99999,
                              'members': [{'type': 'way', 'role': 'inner', 'ref': self.plan['greenIds'][0]}]})
        with self.assertRaises(ValueError):
            self.compile()

    def test_bounded_plan_frame_selection_views_and_planting(self):
        for change in [lambda: self.plan.update(originLatLon=[-1.3, 36.8]),
                       lambda: self.plan['roadIds'].append(self.plan['roadIds'][0]),
                       lambda: self.plan['views'][0].update(roadIds=[99999]),
                       lambda: self.plan.update(collision=True),
                       lambda: self.plan.update(palmCount=100000)]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()

    def test_wrong_road_green_water_classes(self):
        for ident, tags in [(self.plan['roadIds'][0], {'highway': 'service'}),
                            (self.plan['greenIds'][0], {'building': 'yes'}),
                            (215553805, {'natural': 'wood'})]:
            self.setUp()
            next(e for e in self.elements if e['type'] == 'way' and e['id'] == ident)['tags'] = tags
            with self.assertRaises(ValueError):
                self.compile()

    def test_optional_raw_reproduction(self):
        raw = ROOT / 'data/raw/mombasa-mirror.json'
        if not raw.exists():
            self.skipTest('Raw acquired separately; prepared JS tests verify full raw equality')
        p = compile_local(raw.read_bytes(), self.plan, self.source)
        self.assertEqual(len(p['roadGuards']), 1171)
        self.assertEqual(sum(g['tags'].get('leisure') == 'park' for g in p['green']), 5)


if __name__ == '__main__':
    unittest.main()
