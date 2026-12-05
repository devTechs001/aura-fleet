"""Offline neighborhood source fixtures, no network or real geometry committed."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from build_nairobi_neighborhoods import compile_neighborhoods


class NeighborhoodTests(unittest.TestCase):
    def setUp(self):
        self.elements, self.features, regions = [], [], []
        for i, (ident, lat, lon) in enumerate([('upper-hill', -1.30, 36.81), ('thika-side', -1.24, 36.87)]):
            ring = [{'lat': lat, 'lon': lon}, {'lat': lat, 'lon': lon+.0002}, {'lat': lat+.0002, 'lon': lon+.0002}, {'lat': lat+.0002, 'lon': lon}, {'lat': lat, 'lon': lon}]
            self.elements.append({'type': 'way', 'id': i+1, 'nodes': [1, 2, 3, 4, 1], 'geometry': ring, 'tags': {'building': 'apartments', 'building:levels': '12'}})
            self.features.append({'type': 'Feature', 'properties': {'osm_id': 'way/'+str(10+i), 'highway': 'primary'}, 'geometry': {'type': 'LineString', 'coordinates': [[lon, lat], [lon+.001, lat+.001]]}})
            regions.append({'id': ident, 'name': ident, 'buildingWayIds': [i+1], 'roadWayIds': [10+i], 'views': [{'id': ident+'-view', 'name': 'Source area', 'buildingWayId': i+1, 'url': 'https://github.com/fixture/map'}]})
        self.plan = {'schemaVersion': 1, 'buildingSource': {'filename': 'fixture.json', 'url': 'https://github.com/fixture/data'}, 'policy': 'No invented plans or joins', 'missingCoverage': ['Local streets unknown'], 'regions': regions}
        self.source = {'repository': 'fixture/data', 'commit': 'pinned', 'originalOsmSnapshotDate': None, 'attribution': 'OSM', 'dataLicense': 'ODbL', 'generationNote': 'Simplified', 'limitations': ['No nodes'], 'files': {}}

    def raw(self):
        b = json.dumps({'osm3s': {'timestamp_osm_base': '2026-10-25T00:00:00Z'}, 'elements': self.elements}).encode()
        r = json.dumps({'type': 'FeatureCollection', 'features': self.features}).encode()
        self.plan['buildingSource']['sha256'] = hashlib.sha256(b).hexdigest()
        self.source['files']['roads_major.geojson'] = {'sha256': hashlib.sha256(r).hexdigest()}
        return b, r

    def compile(self, **kwargs):
        return compile_neighborhoods(self.plan, *self.raw(), self.source, **kwargs)

    def test_exact_source_plans_levels_and_unnamed_identity(self):
        before = copy.deepcopy((self.elements, self.features))
        out = self.compile()
        for i, region in enumerate(out['regions']):
            b, r = region['buildings'][0], region['approaches'][0]
            self.assertEqual(b['sourceGeometry'], self.elements[i]['geometry'])
            self.assertEqual(b['nodeIds'], self.elements[i]['nodes'])
            self.assertEqual(b['tags'], self.elements[i]['tags'])
            self.assertEqual(b['heightM'], 38.4)
            self.assertEqual(b['floors'], 12)
            self.assertIn('Unnamed source building', b['name'])
            self.assertEqual(r['sourceGeometry'], self.features[i]['geometry']['coordinates'])
            for key in ['sourceNodeIds', 'widthM', 'elevationM']:
                self.assertIsNone(r[key])
            self.assertIn('Area camera', region['views'][0]['status'])
        self.assertEqual((self.elements, self.features), before)
        for key in ['mapPlacement', 'navigationReady', 'collision']:
            self.assertIs(out[key], False)
        self.assertEqual(out['connectionPolicy'], 'none-no-inferred-joins')
        out['regions'][0]['buildings'][0]['tags']['name'] = 'mutated'
        self.assertNotIn('name', self.elements[0]['tags'])

    def test_hashes_fail_before_compilation(self):
        b, r = self.raw()
        for bb, rr in [(b+b' ', r), (b, r+b' ')]:
            with self.assertRaisesRegex(ValueError, 'SHA-256'):
                compile_neighborhoods(self.plan, bb, rr, self.source)

    def test_duplicate_existing_and_bounded_ids(self):
        for field, invalid in [('buildingWayIds', []), ('buildingWayIds', [1, 1]), ('buildingWayIds', [True]), ('buildingWayIds', [99]), ('buildingWayIds', list(range(1, 402))), ('roadWayIds', [10, 10]), ('roadWayIds', [])]:
            with self.subTest(field=field, invalid=invalid):
                saved = copy.deepcopy(self.plan)
                self.plan['regions'][0][field] = invalid
                with self.assertRaises(ValueError):
                    self.compile()
                self.plan = saved
        for kw in [{'excluded_buildings': [1]}, {'excluded_roads': [10]}]:
            with self.assertRaisesRegex(ValueError, 'allowlist'):
                self.compile(**kw)

    def test_requires_complete_valid_ground_rings(self):
        for mutate in [lambda e: e['geometry'].pop(), lambda e: e['nodes'].__setitem__(-1, 9), lambda e: e['geometry'][0].__setitem__('lat', -2), lambda e: e['geometry'][1].__setitem__('lon', float('nan')), lambda e: e['tags'].update(layer='1'), lambda e: e['tags'].update(building='construction'), lambda e: e['tags'].update({'building:part': 'yes'})]:
            saved = copy.deepcopy(self.elements)
            mutate(self.elements[0])
            with self.assertRaises(ValueError):
                self.compile()
            self.elements = saved

    def test_levels_and_explicit_height_status(self):
        for levels in ['0', '61', 'nan', '10 floors', 12, None]:
            self.elements[0]['tags']['building:levels'] = levels
            with self.assertRaises(ValueError):
                self.compile()
        self.elements[0]['tags']['building:levels'] = '12'
        for tag, expected in [('53', 53), ('53.2 m', 53.2), ('10 floors', 38.4), ('unknown', 38.4)]:
            self.elements[0]['tags']['height'] = tag
            b = self.compile()['regions'][0]['buildings'][0]
            self.assertEqual(b['heightM'], expected)
            self.assertIn('Source-tagged height' if expected != 38.4 else 'Artistic 3.2', b['heightStatus'])
        self.elements[0]['tags']['height'] = '301'
        with self.assertRaises(ValueError):
            self.compile()

    def test_regions_and_camera_binding(self):
        for mutate in [lambda p: p.update(schemaVersion=2), lambda p: p.update(schemaVersion=True), lambda p: p['regions'].pop(), lambda p: p['regions'][0].update(id='elsewhere'), lambda p: p['regions'][0].update(views=[]), lambda p: p['regions'][0]['views'][0].update(id='sameer'), lambda p: p['regions'][0]['views'][0].update(buildingWayId=99), lambda p: p['regions'][0]['views'][0].update(buildingWayId=True), lambda p: p['regions'][0]['views'][0].update(url='javascript:bad')]:
            saved = copy.deepcopy(self.plan)
            mutate(self.plan)
            with self.assertRaises(ValueError):
                self.compile()
            self.plan = saved


if __name__ == '__main__':
    unittest.main()
