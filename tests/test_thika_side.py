"""Network-free synthetic waterway/stadium source fixtures."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from build_thika_side import compile_thika, intersection


class ThikaTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((Path(__file__).resolve().parents[1]/'data/sources/nairobi_thika_side.json').read_text())
        self.plan['waterWayIds'] = [1, 2, 3, 4]
        for i, v in enumerate(self.plan['views'], 1):
            v['waterWayId'] = i
        self.water = {'type': 'FeatureCollection', 'metadata': {'license': 'ODbL 1.0', 'source': 'OpenStreetMap contributors', 'osm_base_timestamp': self.plan['waterSource']['snapshotDate'], 'length_method': 'clipped to rectangle'}, 'features': []}
        for i, name in enumerate(['Mathare River', 'Gitathuru River', 'Ruiruaka River', 'Karura River'], 1):
            self.water['features'].append({'id': i, 'properties': {'osm_id': i, 'name': name, 'waterway': 'river', 'tunnel': 'culvert' if i == 1 else 'unknown'}, 'geometry': {'type': 'MultiLineString', 'coordinates': [[[36.85, -1.25], [36.851, -1.25]]]}})
        g = [{'lat': -1.23, 'lon': 36.89}, {'lat': -1.23, 'lon': 36.891}, {'lat': -1.229, 'lon': 36.891}, {'lat': -1.229, 'lon': 36.89}, {'lat': -1.23, 'lon': 36.89}]
        self.stadium = {'osm3s': {'timestamp_osm_base': '2026-10-25T00:00:00Z'}, 'elements': [{'type': 'way', 'id': 24709575, 'tags': {'name': 'Kasarani Stadium', 'leisure': 'stadium'}, 'geometry': g, 'nodes': [1, 2, 3, 4, 1]}]}

    def raw(self):
        a, b = json.dumps(self.water).encode(), json.dumps(self.stadium).encode()
        self.plan['waterSource']['sha256'] = hashlib.sha256(a).hexdigest()
        self.plan['stadiumSource']['sha256'] = hashlib.sha256(b).hexdigest()
        return a, b

    def compile(self):
        return compile_thika(self.plan, *self.raw(), [])

    def test_exact_parts_tags_nodes_and_no_source_mutation(self):
        self.water['features'][1]['geometry']['coordinates'].append([[36.852, -1.25], [36.853, -1.25]])
        a, b = self.raw()
        before = copy.deepcopy(self.plan)
        r = compile_thika(self.plan, a, b, [])
        self.assertEqual(before, self.plan)
        self.assertEqual(r['waterways'][1]['sourceGeometry'], self.water['features'][1]['geometry'])
        self.assertEqual(len(r['waterways'][1]['parts']), 2)
        self.assertIsNone(r['waterways'][1]['sourceNodeIds'])
        self.assertFalse(r['waterways'][0]['surfaceEligible'])
        self.assertTrue(r['waterways'][1]['surfaceEligible'])
        self.assertEqual(r['stadium']['sourceGeometry'], self.stadium['elements'][0]['geometry'])
        self.assertEqual(r['stadium']['nodeIds'], [1, 2, 3, 4, 1])
        self.assertEqual(r['crossings'], [])
        for k in ['collision', 'mapPlacement', 'navigationReady']:
            self.assertIs(r[k], False)

    def test_checksums(self):
        a, b = self.raw()
        for args in [(a+b' ', b), (a, b+b' ')]:
            with self.assertRaisesRegex(ValueError, 'SHA-256'):
                compile_thika(self.plan, *args, [])

    def test_license_snapshot_and_clipping_not_dropped(self):
        original = copy.deepcopy(self.water)
        for field in ['license', 'source', 'osm_base_timestamp', 'length_method']:
            self.water = copy.deepcopy(original)
            del self.water['metadata'][field]
            with self.assertRaises(ValueError):
                self.compile()

    def test_allowlist_missing_duplicate_bool_and_budget(self):
        for ids in [[], [1, 1], [True], [999], list(range(1, 42))]:
            self.plan['waterWayIds'] = ids
            with self.assertRaises(ValueError):
                self.compile()

    def test_bad_geometry_not_repaired(self):
        original = copy.deepcopy(self.water)
        for mutate in [lambda f: f['geometry'].__setitem__('type', 'LineString'), lambda f: f['geometry']['coordinates'][0].pop(), lambda f: f['geometry']['coordinates'][0][0].__setitem__(0, float('nan')), lambda f: f['geometry']['coordinates'][0][0].__setitem__(1, -2), lambda f: f['geometry']['coordinates'][0].__setitem__(1, f['geometry']['coordinates'][0][0][:]), lambda f: f['properties'].__setitem__('name', 'Invented River')]:
            self.water = copy.deepcopy(original)
            mutate(self.water['features'][0])
            with self.assertRaises(ValueError):
                self.compile()

    def test_stadium_identity_open_ring_and_invalid_nodes(self):
        original = copy.deepcopy(self.stadium)
        for mutate in [lambda w: w['tags'].__setitem__('name', 'Different Stadium'), lambda w: w['nodes'].__setitem__(-1, 5), lambda w: w['geometry'].pop()]:
            self.stadium = copy.deepcopy(original)
            mutate(self.stadium['elements'][0])
            with self.assertRaises(ValueError):
                self.compile()

    def test_crossing_is_planar_only_no_snapping(self):
        self.assertEqual(intersection([0, 0], [10, 0], [5, -2], [5, 2]), [5, 0])
        self.assertIsNone(intersection([0, 0], [10, 0], [5, .01], [5, 2]))
        self.assertIsNone(intersection([0, 0], [10, 0], [0, 1], [10, 1]))
        from import_osm_world import LocalFrame
        f = LocalFrame(-1.3064, 36.8255)
        road = {'sourceId': 'way/100', 'name': "Murang'a Road", 'points': [f.project(-1.251, 36.8505), f.project(-1.249, 36.8505)]}
        r = compile_thika(self.plan, *self.raw(), [road])
        self.assertEqual(len(r['crossings']), 4)
        self.assertTrue(all('no verified bridge' in c['status'] for c in r['crossings']))


if __name__ == '__main__':
    unittest.main()
