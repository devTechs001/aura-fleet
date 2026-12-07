"""Offline synthetic source-preservation contracts, not real geographic evidence."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build_southern_ecosystem import compile_southern, ROAD_IDS, BUILDING_IDS

ROOT = Path(__file__).resolve().parents[1]


class SouthernEcosystemTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((ROOT / 'data/sources/southern_ecosystem.json').read_text())
        self.major = json.loads((ROOT / 'data/sources/kenya_major_roads_mirror.json').read_text())
        self.roads = {'type': 'FeatureCollection', 'features': []}
        for index, ident in enumerate(ROAD_IDS):
            name = next(r['roadName'] for r in self.plan['regions'] if 'way/' + str(ident) in r['contextRoadIds'])
            # Two explicit tiny source fragments are never extended by compilation.
            delta = .00003 if name == 'Langata Road' else .001
            self.roads['features'].append({'type': 'Feature', 'properties': {
                'osm_id': 'way/' + str(ident), 'highway': 'primary', 'name': name},
                'geometry': {'type': 'LineString', 'coordinates': [[36.76, -1.34], [36.76 + delta, -1.34]]}})
        self.buildings = {'osm3s': {'timestamp_osm_base': '2026-10-25T00:00:00Z'}, 'elements': []}
        for index, ident in enumerate(BUILDING_IDS):
            lon = 36.798 + index * .007
            coords = [{'lat': y, 'lon': x} for x, y in [
                [lon, -1.322], [lon + .0002, -1.322], [lon + .0002, -1.3218],
                [lon, -1.3218], [lon, -1.322]]]
            n = 100 + index * 10
            self.buildings['elements'].append({'type': 'way', 'id': ident,
                'nodes': [n, n + 1, n + 2, n + 3, n], 'geometry': coords,
                'tags': {'building': 'apartments', 'building:levels': str([11, 13][index]), 'name': 'SYNTHETIC TEST'}})
        self.expansion = {'frame': {'referenceLat': -1.3064, 'referenceLon': 36.8255,
            'axes': 'metres east/north; renderer x/up/-north'}, 'park': {
                'sourceId': 'relation/21601065', 'sha256': self.plan['parkSourceSha256'],
                'sourceUrl': 'https://example.invalid/synthetic',
                'footprint': [[1000, 1000], [1500, 1000], [1500, 1500], [1000, 1500]]}}

    def raw(self):
        road_raw, building_raw = [json.dumps(d).encode() for d in (self.roads, self.buildings)]
        self.plan['roadSourceSha256'] = hashlib.sha256(road_raw).hexdigest()
        self.major['files']['roads_major.geojson']['sha256'] = self.plan['roadSourceSha256']
        self.plan['buildingSource']['sha256'] = hashlib.sha256(building_raw).hexdigest()
        return road_raw, building_raw

    def compile(self):
        return compile_southern(self.plan, *self.raw(), self.major, self.expansion)

    def test_source_preservation_and_no_input_mutation(self):
        self.raw()
        before = copy.deepcopy([self.plan, self.roads, self.buildings, self.expansion])
        out = self.compile()
        self.assertEqual([self.plan, self.roads, self.buildings, self.expansion], before)
        self.assertEqual([r['sourceId'] for r in out['roads']], ['way/' + str(n) for n in ROAD_IDS])
        for b, original in zip(out['buildings'], self.buildings['elements']):
            self.assertEqual(b['sourceNodes'], original['nodes'])
            self.assertEqual(b['sourceGeometry'], original['geometry'])
            self.assertEqual(b['tags'], original['tags'])
            self.assertEqual(b['heightM'], int(original['tags']['building:levels']) * 3.2)
            self.assertEqual(b['displayShiftM'], 0)
        self.assertEqual(out['buildingSource']['timestampOsmBase'], '2026-10-25T00:00:00Z')
        self.assertEqual(out['park']['footprint'], self.expansion['park']['footprint'])
        self.assertFalse(out['navigationReady'])
        self.assertFalse(out['collision'])

    def test_tiny_langata_fragments_remain_tiny_separate_lines(self):
        result = self.compile()
        roads = [r for r in result['roads'] if r['name'] == 'Langata Road']
        self.assertEqual(len(roads), 2)
        self.assertTrue(all(len(r['points']) == 2 and r['lengthM'] < 4 for r in roads))
        self.assertTrue(all(r['sourceNodeIds'] is None for r in roads))

    def test_source_digest_mismatch_fails(self):
        road_raw, building_raw = self.raw()
        for a, b in [(road_raw + b' ', building_raw), (road_raw, building_raw + b' ')]:
            with self.assertRaises(ValueError):
                compile_southern(self.plan, a, b, self.major, self.expansion)

    def test_missing_repeated_or_incomplete_building_fails(self):
        original = copy.deepcopy(self.buildings)
        for change in [lambda d: d['elements'].pop(),
                       lambda d: d['elements'].append(copy.deepcopy(d['elements'][0])),
                       lambda d: d['elements'][0]['nodes'].pop(),
                       lambda d: d['elements'][0]['geometry'].pop(),
                       lambda d: d['elements'][0]['nodes'].__setitem__(1, True),
                       lambda d: d['elements'][0]['geometry'][0].__setitem__('lat', 99)]:
            self.buildings = copy.deepcopy(original)
            change(self.buildings)
            with self.assertRaises(ValueError):
                self.compile()

    def test_missing_or_changed_park_fails(self):
        original = copy.deepcopy(self.expansion)
        for change in [lambda e: e.pop('park'),
                       lambda e: e['park'].__setitem__('sha256', 'bad'),
                       lambda e: e['park'].__setitem__('footprint', []),
                       lambda e: e['frame'].__setitem__('referenceLat', 0)]:
            self.expansion = copy.deepcopy(original)
            change(self.expansion)
            with self.assertRaises(ValueError):
                self.compile()

    def test_missing_road_or_changed_selection_fails(self):
        self.roads['features'].pop()
        with self.assertRaises(ValueError):
            self.compile()
        self.plan['regions'][0]['contextRoadIds'][0] = 'way/123'
        with self.assertRaises(ValueError):
            self.compile()


if __name__ == '__main__':
    unittest.main()
