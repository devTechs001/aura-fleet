"""Synthetic closed-source contracts; not evidence of actual roundabout access."""
import copy
import hashlib
import json
import math
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_mombasa_loops import compile_loops
import test_mombasa_neighborhoods as fixtures


class MombasaLoopTests(unittest.TestCase):
    def setUp(self):
        fixture = fixtures.MombasaNeighborhoodTests()
        fixture.setUp()
        self.elements, self.local, self.connections = fixture.elements, fixture.local, fixture.connections
        self.neighborhoods, self.source = fixture.plan, fixture.source
        self.plan = json.loads((ROOT / 'data/sources/mombasa_loops.json').read_text())
        for i, ident in enumerate(self.plan['roadIds']):
            r = next(e for e in self.elements if e['type'] == 'way' and e['id'] == ident)
            first = next(e for e in self.elements if e['type'] == 'node' and e['id'] == r['nodes'][0])
            ns = [60000 + i * 100 + j for j in range(19)]
            for j, n in enumerate(ns):
                a = j * math.pi * 2 / 19
                self.elements.append({'type': 'node', 'id': n,
                                      'lat': first['lat'] + math.sin(a) * .00015,
                                      'lon': first['lon'] + math.cos(a) * .00015})
            r['nodes'] = ns + [ns[0]]

    def raw(self):
        raw = json.dumps({'elements': self.elements}).encode()
        sha = hashlib.sha256(raw).hexdigest()
        for p in [self.plan, self.local, self.connections, self.neighborhoods]:
            p['sourceSha256'] = sha
        self.source['sha256'] = sha
        return raw

    def compile(self):
        return compile_loops(self.raw(), self.plan, self.source, self.local, self.connections, self.neighborhoods)

    def test_exact_canonical_closed_ways_and_no_mutation(self):
        raw = self.raw()
        before = copy.deepcopy([self.elements, self.plan, self.local, self.connections, self.neighborhoods, self.source])
        p = compile_loops(raw, self.plan, self.source, self.local, self.connections, self.neighborhoods)
        self.assertEqual(len(p['roads']), 2)
        self.assertFalse(p['navigationReady'])
        for r in p['roads']:
            e = next(e for e in self.elements if e['type'] == 'way' and r['sourceId'] == 'way/' + str(e['id']))
            self.assertEqual(r['nodeIds'], e['nodes'])
            self.assertEqual(r['tags'], e['tags'])
            self.assertEqual(len(r['points']), 20)
            self.assertEqual(r['nodeIds'][0], r['nodeIds'][-1])
            self.assertEqual(r['displayShiftM'], 0)
        self.assertEqual([self.elements, self.plan, self.local, self.connections, self.neighborhoods, self.source], before)

    def test_open_loop_never_closed_by_compiler(self):
        next(e for e in self.elements if e['type'] == 'way' and e['id'] == self.plan['roadIds'][0])['nodes'].pop()
        with self.assertRaises(ValueError):
            self.compile()

    def test_nonsimple_loop_rejected(self):
        r = next(e for e in self.elements if e['type'] == 'way' and e['id'] == self.plan['roadIds'][0])
        r['nodes'][2], r['nodes'][10] = r['nodes'][10], r['nodes'][2]
        with self.assertRaises(ValueError):
            self.compile()

    def test_digest_missing_nodes_wrong_selection_and_views(self):
        raw = self.raw()
        with self.assertRaises(ValueError):
            compile_loops(raw + b' ', self.plan, self.source, self.local, self.connections, self.neighborhoods)
        for change in [lambda: self.plan['roadIds'].reverse(),
                       lambda: self.plan['views'][0].update(roadId=99999),
                       lambda: self.plan['views'][0].update(distanceM=1e9),
                       lambda: self.plan.update(originLatLon=[-1.3, 36.8]),
                       lambda: self.plan.update(collision=True),
                       lambda: self.elements.pop(next(i for i, e in enumerate(self.elements) if e['type'] == 'node' and e['id'] == 60000))]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()

    def test_optional_pinned_raw(self):
        raw = ROOT / 'data/raw/mombasa-mirror.json'
        if not raw.exists():
            self.skipTest('Raw acquired separately; prepared JS verifies raw equality')
        def read(name):
            return json.loads((ROOT / 'data/sources' / name).read_text())
        p = compile_loops(raw.read_bytes(), read('mombasa_loops.json'), read('mombasa_mirror.json'),
                          read('mombasa_local.json'), read('mombasa_connections.json'), read('mombasa_neighborhoods.json'))
        self.assertEqual([len(r['points']) - 1 for r in p['roads']], [19, 19])


if __name__ == '__main__':
    unittest.main()
