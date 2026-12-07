"""Synthetic partition/reader contracts, not real-world road/access evidence."""
import copy
import hashlib
import json
import math
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_mombasa_neighborhoods import compile_neighborhoods, sector
import test_mombasa_local as fixtures


class MombasaNeighborhoodTests(unittest.TestCase):
    def setUp(self):
        fixture = fixtures.MombasaLocalTests()
        fixture.setUp()
        self.elements, self.local, self.source = fixture.elements, fixture.plan, fixture.source
        self.plan = json.loads((ROOT / 'data/sources/mombasa_neighborhoods.json').read_text())
        self.connections = json.loads((ROOT / 'data/sources/mombasa_connections.json').read_text())
        old_roads = [e for e in self.elements if e['type'] == 'way' and e.get('tags', {}).get('highway')]
        for e in old_roads[-4:]:
            e['tags']['highway'] = 'living_street'
        self.sectors = {}
        for i, ident in enumerate(self.plan['roadIds'] + self.connections['roadIds']):
            x = [-1500, -500, 500][i % 3]
            y = [1700, 300, -1000][i // 3 % 3]
            ns = [30000 + i * 2, 30001 + i * 2]
            points = [[x, y], [x + 15, y + 5]]
            for n, (east, north) in zip(ns, points):
                self.elements.append({'type': 'node', 'id': n,
                                      'lat': -4.055 + north / 6371008.8 * 180 / math.pi,
                                      'lon': 39.668 + east / (6371008.8 * math.cos(-4.055 * math.pi / 180)) * 180 / math.pi})
            self.elements.append({'type': 'way', 'id': ident, 'nodes': ns, 'tags': {'highway': 'residential'}})
            self.sectors[ident] = sector(points)
        for v in self.plan['views']:
            v['roadIds'] = [i for i in self.plan['roadIds'] if self.sectors[i] == v['id']]

    def raw(self):
        raw = json.dumps({'elements': self.elements}).encode()
        sha = hashlib.sha256(raw).hexdigest()
        for p in [self.plan, self.local, self.connections]:
            p['sourceSha256'] = sha
        self.source['sha256'] = sha
        return raw

    def compile(self):
        return compile_neighborhoods(self.raw(), self.plan, self.source, self.local, self.connections)

    def test_exact_partition_reuses_canonical_reader_without_mutation(self):
        raw = self.raw()
        before = copy.deepcopy([self.elements, self.plan, self.local, self.connections, self.source])
        p = compile_neighborhoods(raw, self.plan, self.source, self.local, self.connections)
        self.assertEqual(len(p['roads']), 350)
        self.assertEqual(len(p['excludedRoadIds']), 269)
        self.assertFalse(set(self.plan['roadIds']) & set(p['excludedRoadIds']))
        self.assertEqual(p['inventory']['residential'], 615)
        self.assertFalse(p['navigationReady'])
        for r in p['roads']:
            e = next(e for e in self.elements if e['type'] == 'way' and r['sourceId'] == 'way/' + str(e['id']))
            self.assertEqual(r['tags'], e['tags'])
            self.assertEqual(r['nodeIds'], e['nodes'])
            self.assertEqual(r['displayShiftM'], 0)
        self.assertEqual([self.elements, self.plan, self.local, self.connections, self.source], before)

    def test_exact_node_grade_context_not_proximity(self):
        first = next(e for e in self.elements if e['type'] == 'way' and e['id'] == self.plan['roadIds'][0])
        self.elements.append({'type': 'way', 'id': 999999999, 'nodes': first['nodes'][:],
                              'tags': {'highway': 'footway', 'bridge': 'yes'}})
        p = self.compile()
        self.assertEqual(p['roads'][0]['gradeContextSourceIds'], ['way/999999999'])
        self.assertEqual(p['roads'][9]['gradeContextSourceIds'], [])  # coincident coordinates, different node IDs

    def test_digest_corruption_and_reader_rejects_missing_nonlocal_duplicate(self):
        raw = self.raw()
        with self.assertRaises(ValueError):
            compile_neighborhoods(raw + b' ', self.plan, self.source, self.local, self.connections)
        for change in [lambda: self.elements.pop(0), lambda: self.elements[0].update(lat=-1.3064),
                       lambda: self.elements.append(copy.deepcopy(self.elements[0]))]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()

    def test_incomplete_extra_repeated_and_earlier_selection_rejected(self):
        for change in [lambda: self.plan['roadIds'].pop(),
                       lambda: self.plan['roadIds'].append(self.plan['roadIds'][0]),
                       lambda: self.plan['roadIds'].append(self.connections['roadIds'][0]),
                       lambda: self.connections['roadIds'].pop()]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()

    def test_road_class_name_and_prior_source_mismatch_rejected(self):
        for tags in [{'highway': 'service'}, {'highway': 'residential', 'name': 'Not unnamed'}]:
            self.setUp()
            next(e for e in self.elements if e['type'] == 'way' and e['id'] == self.plan['roadIds'][0])['tags'] = tags
            with self.assertRaises(ValueError):
                self.compile()
        self.setUp()
        raw = self.raw()
        self.connections['sourceSha256'] = 'bad'
        with self.assertRaises(ValueError):
            compile_neighborhoods(raw, self.plan, self.source, self.local, self.connections)

    def test_sector_partition_not_clipping_frame_or_cuts(self):
        for change in [lambda: self.plan['views'][0]['roadIds'].pop(),
                       lambda: self.plan['views'][0].update(distanceM=1e9),
                       lambda: self.plan['sectorCuts'].update(eastM=[-500, 0]),
                       lambda: self.plan.update(originLatLon=[-1.3, 36.8]),
                       lambda: self.plan.update(collision=True)]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()

    def test_optional_pinned_raw(self):
        raw = ROOT / 'data/raw/mombasa-mirror.json'
        if not raw.exists():
            self.skipTest('Raw acquired separately; prepared JS checks reproduction')
        def read(name):
            return json.loads((ROOT / 'data/sources' / name).read_text())
        p = compile_neighborhoods(raw.read_bytes(), read('mombasa_neighborhoods.json'), read('mombasa_mirror.json'),
                                  read('mombasa_local.json'), read('mombasa_connections.json'))
        self.assertEqual(len(p['roads']), 350)
        self.assertEqual([len(v['roadIds']) for v in p['views']], [57, 53, 4, 44, 96, 41, 8, 30, 17])


if __name__ == '__main__':
    unittest.main()
