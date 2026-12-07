"""Synthetic batch33 selection contracts; fixtures are not actual road evidence."""
import copy
import json
import math
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_mombasa_links import compile_links
import test_mombasa_remaining as fixtures


def read(name):
    return json.loads((ROOT / 'data/sources' / ('mombasa_' + name + '.json')).read_text())


class MombasaLinkTests(unittest.TestCase):
    def setUp(self):
        self.fixture = fixtures.MombasaRemainingTests()
        self.fixture.setUp()
        f = self.fixture
        self.plan = read('links')
        selected = set(self.plan['roadIds'])
        sectors = {ident: v['id'] for v in self.plan['views'] for ident in v['roadIds']}
        nodes = {e['id']: e for e in f.elements if e['type'] == 'node'}
        for e in f.elements:
            if e['type'] != 'way' or e['id'] not in f.plan['roadIds']:
                continue
            e['tags']['highway'] = 'trunk_link' if e['id'] in selected else 'service'
            if e['id'] not in selected:
                continue
            north, east = sectors[e['id']].split('-')
            x = {'west': -1500, 'central': -500, 'east': 500}[east]
            y = {'north': 1600, 'middle': 300, 'south': -1000}[north]
            for j, n in enumerate(e['nodes']):
                nodes[n].update(lat=-4.055 + (y + j * 5) / 6371008.8 * 180 / math.pi,
                                lon=39.668 + (x + j * 20) / (6371008.8 * math.cos(-4.055 * math.pi / 180)) * 180 / math.pi)

    def raw(self):
        raw = self.fixture.raw()
        self.plan['sourceSha256'] = self.fixture.source['sha256']
        return raw

    def compile(self):
        f = self.fixture
        return compile_links(self.raw(), self.plan, f.source, f.plan, f.local, f.previous)

    def test_exact_subset_views_canonical_nodes_tags_and_no_mutation(self):
        raw = self.raw()
        f = self.fixture
        before = copy.deepcopy([f.elements, self.plan, f.plan, f.local, f.previous, f.source])
        p = compile_links(raw, self.plan, f.source, f.plan, f.local, f.previous)
        self.assertEqual(len(p['roads']), 44)
        self.assertEqual(p['priorInventory']['remainingWays'], 320)
        self.assertEqual(p['priorInventory']['remainingClasses']['service'], 276)
        self.assertEqual(sum(len(v['roadIds']) for v in p['views']), 44)
        for r in p['roads']:
            e = next(e for e in f.elements if e['type'] == 'way' and r['sourceId'] == 'way/' + str(e['id']))
            self.assertEqual(r['nodeIds'], e['nodes'])
            self.assertEqual(r['tags'], e['tags'])
            self.assertEqual(r['displayShiftM'], 0)
            self.assertIs(r['publicAccessVerified'], False)
            self.assertEqual(r['status'], 'reference-only-source-audit')
        self.assertEqual([f.elements, self.plan, f.plan, f.local, f.previous, f.source], before)

    def test_partition_policy_frame_and_views_fail_closed(self):
        for change in [lambda: self.plan['roadIds'].pop(), lambda: self.plan['roadIds'].reverse(),
                       lambda: self.plan['roadIds'].append(self.plan['roadIds'][0]),
                       lambda: self.plan.update(collision=True), lambda: self.plan.update(publicAccessVerified=True),
                       lambda: self.plan.update(originLatLon=[-1.3, 36.8]),
                       lambda: self.plan['views'].reverse(), lambda: self.plan['views'][0]['roadIds'].pop(),
                       lambda: self.plan['views'][0].update(distanceM=float('nan')),
                       lambda: self.plan['views'][0].update(distanceM=1e9)]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()

    def test_open_subset_no_service_or_guessed_closure(self):
        for closed in [True, False]:
            self.setUp()
            e = next(e for e in self.fixture.elements if e['type'] == 'way' and e['id'] == self.plan['roadIds'][0])
            if closed:
                e['nodes'].append(e['nodes'][0])
            else:
                e['tags']['highway'] = 'service'
            with self.assertRaises(ValueError):
                self.compile()

    def test_corrupt_raw_missing_node_and_prior_mismatch(self):
        f = self.fixture
        raw = self.raw()
        with self.assertRaises(ValueError):
            compile_links(raw + b' ', self.plan, f.source, f.plan, f.local, f.previous)
        f.previous[0]['sourceSha256'] = 'not-the-source'
        with self.assertRaises(ValueError):
            compile_links(raw, self.plan, f.source, f.plan, f.local, f.previous)
        self.setUp()
        self.fixture.elements.pop(0)
        with self.assertRaises(ValueError):
            self.compile()

    def test_optional_pinned_raw(self):
        path = ROOT / 'data/raw/mombasa-mirror.json'
        if not path.exists():
            self.skipTest('Pinned raw acquired separately; synthetic contracts still run')
        previous = [read(n) for n in ('construction', 'island', 'local', 'connections', 'neighborhoods')]
        p = compile_links(path.read_bytes(), read('links'), read('mirror'), read('remaining'), read('local'), previous)
        self.assertEqual(len(p['roads']), 44)
        self.assertAlmostEqual(sum(r['lengthM'] for r in p['roads']), 845.7299754319108, places=7)
        self.assertEqual(sum(len(r['points']) == 2 for r in p['roads']), 38)


if __name__ == '__main__':
    unittest.main()
