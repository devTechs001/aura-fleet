"""Offline reproduction and negative-source checks for the tracked park pack."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_park_finish import compile_park, IDS
from import_osm_world import LocalFrame


class ParkFinishTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.plan = json.loads((ROOT / 'data/sources/nairobi_park_finish.json').read_text())
        cls.raw = json.dumps({'type': 'FeatureCollection', 'features': [
            {'type': 'Feature', 'properties': r['properties'],
             'geometry': {'type': 'LineString', 'coordinates': r['sourceGeometry']}}
            for r in cls.plan['roads']]}).encode()
        cls.major = json.loads((ROOT / 'data/sources/kenya_major_roads_mirror.json').read_text())
        cls.expansion = {'frame': copy.deepcopy(cls.plan['frame']), 'park': copy.deepcopy(cls.plan['park'])}
        cls.plan['roadSourceSha256'] = hashlib.sha256(cls.raw).hexdigest()
        cls.plan['roadSource']['sha256'] = cls.plan['roadSourceSha256']
        cls.major['files']['roads_major.geojson']['sha256'] = cls.plan['roadSourceSha256']

    def test_exact_reproduction(self):
        original = copy.deepcopy(self.plan)
        result = compile_park(self.plan, self.raw, self.major, self.expansion)
        self.assertEqual(result, self.plan)
        self.assertEqual(self.plan, original)
        self.assertEqual([r['sourceId'] for r in result['roads']], ['way/' + str(i) for i in IDS])
        self.assertFalse(result['navigationReady'])
        self.assertFalse(result['collision'])
        self.assertFalse(result['exactReconstruction'])

    def test_raw_park_not_cached_approximation(self):
        path = ROOT / 'data/raw/major_roads/protected_areas.geojson'
        if not path.exists():
            self.skipTest('Optional acquired raw input absent; prepared Node regression verifies source pack')
        raw = path.read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(), self.plan['parkSourceSha256'])
        selected = [f for f in json.loads(raw)['features'] if f['properties']['osm_id'] == 'relation/21601065']
        self.assertEqual(len(selected), 1)
        self.assertEqual(self.plan['park']['properties'], selected[0]['properties'])
        self.assertEqual(self.plan['park']['sourceGeometry'], selected[0]['geometry'])
        frame = LocalFrame(-1.3064, 36.8255)
        ring = selected[0]['geometry']['coordinates'][0][:-1]
        self.assertEqual(self.plan['park']['footprint'], [list(frame.project(lat, lon)) for lon, lat in ring])

    def test_changed_allowlist_or_missing_polygon(self):
        for key in ('roadIds', 'traceOnlyIds'):
            plan = copy.deepcopy(self.plan)
            plan[key].pop()
            with self.assertRaises(ValueError):
                compile_park(plan, self.raw, self.major, self.expansion)
        expansion = copy.deepcopy(self.expansion)
        expansion['park']['footprint'] = []
        with self.assertRaises(ValueError):
            compile_park(self.plan, self.raw, self.major, expansion)

    def test_corrupt_or_repeated_source_rejected(self):
        with self.assertRaises(ValueError):
            compile_park(self.plan, self.raw + b' ', self.major, self.expansion)
        data = json.loads(self.raw)
        selected = next(f for f in data['features'] if f['properties']['osm_id'] == 'way/' + str(IDS[0]))
        data['features'].append(copy.deepcopy(selected))
        raw = json.dumps(data).encode()
        plan, major = copy.deepcopy(self.plan), copy.deepcopy(self.major)
        plan['roadSourceSha256'] = hashlib.sha256(raw).hexdigest()
        major['files']['roads_major.geojson']['sha256'] = plan['roadSourceSha256']
        with self.assertRaises(ValueError):
            compile_park(plan, raw, major, self.expansion)


if __name__ == '__main__':
    unittest.main()
