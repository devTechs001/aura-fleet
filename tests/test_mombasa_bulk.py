"""Offline synthetic fixtures for the bulk pipeline: no map downloads in CI."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from build_mombasa_bulk import compile_bulk


class BulkTests(unittest.TestCase):
    def setUp(self):
        self.ring = [{'lat': -1.328, 'lon': 36.88}, {'lat': -1.328, 'lon': 36.881},
                     {'lat': -1.329, 'lon': 36.881}, {'lat': -1.329, 'lon': 36.88}, {'lat': -1.328, 'lon': 36.88}]
        self.b = {'type': 'way', 'id': 1, 'nodes': [1, 2, 3, 4, 1], 'geometry': self.ring,
                  'tags': {'building': 'apartments', 'building:levels': '11'}}
        self.raw = {'osm3s': {'timestamp_osm_base': '2026-10-25T00:00:00Z'}, 'elements': [self.b]}
        self.road = {'type': 'FeatureCollection', 'features': [
            {'type': 'Feature', 'properties': {'osm_id': 'way/2', 'highway': 'primary'},
             'geometry': {'type': 'LineString', 'coordinates': [[36.88, -1.33], [36.89, -1.335]]}}]}
        self.plan = {'schemaVersion': 1, 'filename': 'roads_major.geojson', 'wayIds': [2], 'policy': 'No joins', 'missingCoverage': ['Unknown grade'],
                     'buildingSource': {'filename': 'fixture.json', 'url': 'https://github.com/fixture/data'}, 'buildingWayIds': [1],
                     'references': [{'id': 'fixture', 'name': 'Fixture reference', 'kind': 'eka', 'lat': -1.328, 'lon': 36.88,
                                     'positionUrl': 'https://github.com/fixture/point', 'identityUrl': 'https://github.com/fixture/identity',
                                     'positionStatus': 'Representative point only', 'modelStatus': 'Artistic reference', 'widthM': 84, 'depthM': 68}],
                     'areas': [{'id': 'area', 'name': 'Fixture area', 'lat': -1.33, 'lon': 36.89, 'positionUrl': 'https://github.com/fixture/point',
                                'identityUrl': 'https://github.com/fixture/identity', 'status': 'Area only; no tracks or roads inferred'}]}
        self.source = {'files': {}, 'repository': 'fixture/data', 'commit': 'pinned', 'originalOsmSnapshotDate': None,
                       'attribution': 'OSM', 'dataLicense': 'ODbL', 'generationNote': 'Simplified', 'limitations': ['No nodes']}

    def compile(self, **kwargs):
        b, r = json.dumps(self.raw).encode(), json.dumps(self.road).encode()
        self.plan['buildingSource']['sha256'] = hashlib.sha256(b).hexdigest()
        self.plan['sha256'] = hashlib.sha256(r).hexdigest()
        self.source['files']['roads_major.geojson'] = {'sha256': self.plan['sha256']}
        return compile_bulk(self.plan, b, r, self.source, **kwargs)

    def test_exact_geometry_names_and_identity_separation(self):
        before = copy.deepcopy((self.raw, self.road))
        out = self.compile()
        self.assertEqual((self.raw, self.road), before)
        b, r = out['buildings'][0], out['approaches'][0]
        self.assertEqual(b['sourceGeometry'], self.ring)
        self.assertEqual(b['nodeIds'], self.b['nodes'])
        self.assertEqual(b['tags'], self.b['tags'])
        self.assertEqual(b['heightM'], 35.2)
        self.assertEqual(r['sourceGeometry'], self.road['features'][0]['geometry']['coordinates'])
        self.assertEqual(r['name'], 'Unnamed source corridor')
        self.assertIsNone(r['sourceNodeIds'])
        self.assertIsNone(r['widthM'])
        self.assertIsNone(r['elevationM'])
        for k in ['mapPlacement', 'navigationReady', 'collision']:
            self.assertIs(out[k], False)
        self.assertEqual(out['connectionPolicy'], 'none-no-inferred-joins')
        self.assertEqual(out['rendering'], 'source-alignments-with-artistic-road-surfaces')
        self.assertEqual(out['displayAssumptions']['primaryWidthM'], 6)
        self.assertEqual(out['displayAssumptions']['shoulderM'], .5)
        for ref in out['references'] + out['areas']:
            self.assertIsNone(ref['footprint'])
            self.assertIsNone(ref['heightM'])
        b['sourceGeometry'][0]['lat'] = 0
        out['references'][0]['name'] = 'Changed'
        self.assertEqual((self.raw, self.road), before)
        self.assertEqual(self.plan['references'][0]['name'], 'Fixture reference')

    def test_sha_before_replacement(self):
        self.compile()
        b, r = json.dumps(self.raw).encode(), json.dumps(self.road).encode()
        for bb, rr in [(b+b' ', r), (b, r+b' ')]:
            with self.assertRaisesRegex(ValueError, 'SHA-256'):
                compile_bulk(self.plan, bb, rr, self.source)

    def test_existing_sources_cannot_be_repeated(self):
        for kwargs in [{'excluded_buildings': [1]}, {'excluded_roads': [2]}]:
            with self.assertRaisesRegex(ValueError, 'allowlist|Repeated'):
                self.compile(**kwargs)

    def test_bounded_unique_building_ids(self):
        for ids in [[], [True], [1, 1], [99], list(range(1, 67))]:
            with self.subTest(ids=ids):
                self.plan['buildingWayIds'] = ids
                with self.assertRaises(ValueError):
                    self.compile()

    def test_building_geometry_and_levels_are_not_filled(self):
        original = copy.deepcopy(self.b)
        for mutate in [lambda e: e['nodes'].pop(), lambda e: e['geometry'].pop(),
                       lambda e: e['geometry'][1].update(lat=float('nan')),
                       lambda e: e['geometry'][1].update(lon=37),
                       lambda e: e['tags'].pop('building:levels'), lambda e: e['tags'].update({'building:levels': '0'}),
                       lambda e: e['tags'].update({'building:levels': '61'}), lambda e: e['tags'].update(layer='1'),
                       lambda e: e['tags'].update(building='no')]:
            self.raw['elements'][0] = copy.deepcopy(original)
            mutate(self.raw['elements'][0])
            with self.assertRaises(ValueError):
                self.compile()

    def test_reference_bounds_status_type_and_urls(self):
        original = copy.deepcopy(self.plan['references'][0])
        for key, value in [('lat', True), ('lat', float('nan')), ('lon', 37), ('kind', 'made-up'),
                           ('widthM', 200), ('depthM', float('inf')), ('widthM', True),
                           ('positionUrl', 'file:///tmp/local'), ('identityUrl', ''), ('modelStatus', ''), ('id', '')]:
            self.plan['references'][0] = {**original, key: value}
            with self.subTest(key=key, value=value):
                with self.assertRaises(ValueError):
                    self.compile()

    def test_bounded_unique_research(self):
        self.plan['areas'][0]['id'] = 'fixture'
        with self.assertRaisesRegex(ValueError, 'identity'):
            self.compile()
        self.plan['areas'][0]['id'] = 'area'
        self.plan['references'] *= 9
        with self.assertRaisesRegex(ValueError, 'bounded'):
            self.compile()

    def test_source_class_and_coordinate_validation(self):
        self.road['features'][0]['properties']['highway'] = 'service'
        with self.assertRaisesRegex(ValueError, 'class'):
            self.compile()
        self.road['features'][0]['properties']['highway'] = 'primary'
        self.road['features'][0]['geometry']['coordinates'][0][0] = 37
        with self.assertRaisesRegex(ValueError, 'coordinate'):
            self.compile()


if __name__ == '__main__':
    unittest.main()
