"""Synthetic batch34 provenance contracts; fixtures do not establish real exclusions."""
import copy
import json
import math
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_mombasa_roadwork import compile_roadwork
from build_mombasa_neighborhoods import sector
import test_mombasa_neighborhoods as fixtures


def read(name):
    return json.loads((ROOT / 'data/sources' / ('mombasa_' + name + '.json')).read_text())


class MombasaRoadworkTests(unittest.TestCase):
    def setUp(self):
        self.fixture = fixtures.MombasaNeighborhoodTests()
        self.fixture.setUp()
        f = self.fixture
        self.plan = read('roadwork')
        bins = {ident: v['id'] for v in self.plan['views'] for ident in v['roadIds']}
        nodes = {e['id']: e for e in f.elements if e['type'] == 'node'}
        for e in f.elements:
            if e['type'] != 'way' or e['id'] not in bins:
                continue
            north, east = bins[e['id']].split('-')
            x = {'west': -1500, 'central': -500, 'east': 500}[east]
            y = {'north': 1600, 'middle': 300, 'south': -1000}[north]
            for j, n in enumerate(e['nodes']):
                nodes[n].update(lat=-4.055 + (y + j * 5) / 6371008.8 * 180 / math.pi,
                                lon=39.668 + (x + j * 20) / (6371008.8 * math.cos(-4.055 * math.pi / 180)) * 180 / math.pi)
            f.sectors[e['id']] = sector([[x, y], [x + 20, y + 5]])
        for v in f.plan['views']:
            v['roadIds'] = [i for i in f.plan['roadIds'] if f.sectors[i] == v['id']]

    def raw(self):
        raw = self.fixture.raw()
        self.plan['sourceSha256'] = self.fixture.source['sha256']
        return raw

    def compile(self):
        f = self.fixture
        return compile_roadwork(self.raw(), self.plan, f.source, f.local, f.connections, f.plan)

    def test_canonical_parent_geometry_views_and_no_promotion_or_mutation(self):
        f = self.fixture
        raw = self.raw()
        before = copy.deepcopy([f.elements, self.plan, f.plan, f.local, f.connections, f.source])
        result = compile_roadwork(raw, self.plan, f.source, f.local, f.connections, f.plan)
        self.assertEqual(len(result['roads']), 123)
        self.assertEqual(result['priorSelectionId'], 'mombasa-neighborhoods-30')
        self.assertEqual(sum(len(v['roadIds']) for v in result['views']), 123)
        self.assertIs(result['wholeWayPromotion'], False)
        for r in result['roads']:
            e = next(e for e in f.elements if e['type'] == 'way' and r['sourceId'] == 'way/' + str(e['id']))
            self.assertEqual(r['tags'], e['tags'])
            self.assertEqual(r['nodeIds'], e['nodes'])
            self.assertEqual(r['displayShiftM'], 0)
        self.assertEqual([f.elements, self.plan, f.plan, f.local, f.connections, f.source], before)

    def test_selection_policy_frame_and_view_fail_closed(self):
        for change in [lambda: self.plan['roadIds'].pop(), lambda: self.plan['roadIds'].reverse(),
                       lambda: self.plan['roadIds'].append(self.plan['roadIds'][0]),
                       lambda: self.plan.update(collision=True), lambda: self.plan.update(wholeWayPromotion=True),
                       lambda: self.plan.update(publicAccessVerified=True),
                       lambda: self.plan.update(originLatLon=[-1.3, 36.8]),
                       lambda: self.plan['views'][0]['roadIds'].pop(), lambda: self.plan['views'].reverse(),
                       lambda: self.plan['views'][0].update(distanceM=float('nan')),
                       lambda: self.plan['views'][0].update(distanceM=1e9)]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()

    def test_closed_or_non_parent_selection_rejected(self):
        for closed in [True, False]:
            self.setUp()
            if closed:
                e = next(e for e in self.fixture.elements if e['type'] == 'way' and e['id'] == self.plan['roadIds'][0])
                e['nodes'].append(e['nodes'][0])
            else:
                self.plan['roadIds'][0] = self.fixture.local['roadIds'][0]
            with self.assertRaises(ValueError):
                self.compile()

    def test_digest_missing_nodes_and_previous_selection_source(self):
        f = self.fixture
        raw = self.raw()
        with self.assertRaises(ValueError):
            compile_roadwork(raw + b' ', self.plan, f.source, f.local, f.connections, f.plan)
        f.connections['sourceSha256'] = 'not-the-source'
        with self.assertRaises(ValueError):
            compile_roadwork(raw, self.plan, f.source, f.local, f.connections, f.plan)
        self.setUp()
        self.fixture.elements.pop(0)
        with self.assertRaises(ValueError):
            self.compile()

    def test_optional_pinned_raw(self):
        raw = ROOT / 'data/raw/mombasa-mirror.json'
        if not raw.exists():
            self.skipTest('Pinned raw acquired separately; synthetic contracts still run')
        result = compile_roadwork(raw.read_bytes(), read('roadwork'), read('mirror'), read('local'), read('connections'), read('neighborhoods'))
        self.assertEqual(len(result['roads']), 123)
        self.assertEqual(sum(len(r['points']) - 1 for r in result['roads']), 877)


if __name__ == '__main__':
    unittest.main()
