"""Synthetic contracts, not evidence of real streets or pedestrian access."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_mombasa_connections import compile_connections


class MombasaConnectionsTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((ROOT / 'data/sources/mombasa_connections.json').read_text())
        self.source = json.loads((ROOT / 'data/sources/mombasa_mirror.json').read_text())
        self.elements = []
        for i, ident in enumerate(self.plan['roadIds'] + self.plan['walkingIds']):
            ns = [10000 + 2 * i, 10001 + 2 * i]
            self.elements.extend([{'type': 'node', 'id': n, 'lat': -4.06 + i * .000001,
                                   'lon': 39.674 + j * .0001} for j, n in enumerate(ns)])
            self.elements.append({'type': 'way', 'id': ident, 'nodes': ns,
                                  'tags': {'highway': 'residential' if i < 47 else 'footway'}})
        for i, ident in enumerate([186953201, 215553805, 215553810]):
            self.elements = [e for e in self.elements if not (e['type'] == 'way' and e['id'] == ident)]
            ns = [20000 + 10 * i + j for j in range(4)]
            for n, (lon, lat) in zip(ns, [(39.65, -4.04), (39.651, -4.04), (39.651, -4.039), (39.65, -4.039)]):
                self.elements.append({'type': 'node', 'id': n, 'lat': lat, 'lon': lon})
            self.elements.append({'type': 'way', 'id': ident, 'nodes': ns + [ns[0]],
                                  'tags': {'highway': 'footway', 'area': 'yes'} if i == 0 else {'natural': 'water'}})

    def raw(self):
        raw = json.dumps({'elements': self.elements}).encode()
        self.plan['sourceSha256'] = self.source['sha256'] = hashlib.sha256(raw).hexdigest()
        return raw

    def compile(self):
        return compile_connections(self.raw(), self.plan, self.source)

    def test_exact_source_reproduction_and_no_mutation(self):
        raw = self.raw()
        before = copy.deepcopy([self.elements, self.plan, self.source])
        p = compile_connections(raw, self.plan, self.source)
        for r in p['roads'] + p['walking'] + p['waterGuards']:
            e = next(e for e in self.elements if e['type'] == 'way' and r['sourceId'] == 'way/' + str(e['id']))
            self.assertEqual(r['nodeIds'], e['nodes'])
            self.assertEqual(r['tags'], e['tags'])
            self.assertEqual(r['displayShiftM'], 0)
        self.assertEqual(len(p['roads']), 47)
        self.assertEqual(len(p['walking']), 36)
        self.assertFalse(p['navigationReady'])
        self.assertEqual([self.elements, self.plan, self.source], before)

    def test_only_exact_shared_nodes_create_memberships_and_grade_context(self):
        roads = [e for e in self.elements if e['type'] == 'way' and e.get('tags', {}).get('highway') == 'residential']
        shared = roads[0]['nodes'][-1]
        # A synthetic bridge outside the selection shares one exact node.
        self.elements.append({'type': 'way', 'id': 999999, 'nodes': [shared, roads[1]['nodes'][0]],
                              'tags': {'highway': 'footway', 'bridge': 'yes'}})
        p = self.compile()
        self.assertEqual(p['roads'][0]['gradeContextSourceIds'], ['way/999999'])
        self.assertEqual(p['roads'][0]['sharedSourceNodes'], [{'nodeId': shared, 'otherSourceIds': ['way/999999']}])
        # Other ways can be near/coincident but have distinct IDs: no snapping.
        self.assertEqual(p['roads'][2]['sharedSourceNodes'], [])

    def test_missing_nonlocal_and_degenerate_nodes_rejected(self):
        for change in [lambda: self.elements.pop(0), lambda: self.elements[0].update(lat=-1.3064),
                       lambda: self.elements[1].update(lon=self.elements[0]['lon'])]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()

    def test_digest_and_duplicate_elements_rejected(self):
        raw = self.raw()
        with self.assertRaises(ValueError):
            compile_connections(raw + b' ', self.plan, self.source)
        self.elements.append(copy.deepcopy(self.elements[0]))
        with self.assertRaises(ValueError):
            self.compile()

    def test_open_and_relation_dependent_area_rejected(self):
        next(e for e in self.elements if e['type'] == 'way' and e['id'] == 186953201)['nodes'].pop()
        with self.assertRaises(ValueError):
            self.compile()
        self.setUp()
        self.elements.append({'type': 'relation', 'id': 99999, 'members': [{'type': 'way', 'role': 'inner', 'ref': 186953201}]})
        with self.assertRaises(ValueError):
            self.compile()

    def test_bounded_selection_class_review_box_and_views(self):
        for change in [lambda: self.plan.update(collision=True),
                       lambda: self.plan['roadIds'].append(self.plan['roadIds'][0]),
                       lambda: self.plan['walkingIds'].append(self.plan['roadIds'][0]),
                       lambda: self.plan['reviewBoxes'][0].update(bounds=[-1e5, -1e5, 1e5, 1e5]),
                       lambda: self.plan['views'][0].update(wayIds=[99999]),
                       lambda: self.elements[2]['tags'].update(name='Not unnamed'),
                       lambda: self.elements[0].update(lon=39.69)]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()

    def test_wrong_walking_and_water_class_rejected(self):
        for ident, tags in [(self.plan['walkingIds'][0], {'highway': 'service'}),
                            (215553805, {'natural': 'wood'})]:
            self.setUp()
            next(e for e in self.elements if e['type'] == 'way' and e['id'] == ident)['tags'] = tags
            with self.assertRaises(ValueError):
                self.compile()

    def test_optional_pinned_raw(self):
        raw = ROOT / 'data/raw/mombasa-mirror.json'
        if not raw.exists():
            self.skipTest('Raw acquired separately; prepared JS tests verify equality')
        p = compile_connections(raw.read_bytes(), self.plan, self.source)
        self.assertEqual(sum(r['tags'].get('area') == 'yes' for r in p['walking']), 1)
        self.assertEqual(sum(bool(r['gradeContextSourceIds']) for r in p['walking']), 9)


if __name__ == '__main__':
    unittest.main()
