import copy
import json
import math
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build_corridor_district import compile_district
from import_osm_world import LocalFrame


class DistrictResearchTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((Path(__file__).resolve().parents[1] / 'data/sources/nairobi_corridor_district.json').read_text())

    def test_identity_precision_and_unplaced_sites(self):
        before = copy.deepcopy(self.plan)
        result = compile_district(self.plan)
        self.assertEqual(self.plan, before)
        self.assertIs(result['mapPlacement'], False)
        self.assertIs(result['navigationReady'], False)
        self.assertIs(result['collision'], False)
        for r in result['references']:
            self.assertIsNone(r['footprint'])
            self.assertTrue(all(math.isfinite(v) for v in r['point']))
            self.assertEqual(r['geometryStatus'], 'authored-reference-not-source-plan')
        for r in result['pending']:
            self.assertIsNone(r['point'])
            self.assertIsNone(r['footprint'])
        result['references'][0]['name'] = 'mutated'
        self.assertEqual(self.plan, before)

    def test_lab_relative_position_is_not_a_claimed_footprint(self):
        result = compile_district(self.plan)
        lab = next(r for r in result['references'] if r['id'] == 'lab-allied')
        x, n = LocalFrame(-1.3064, 36.8255).project(-1.3316, 36.86649)
        self.assertAlmostEqual(lab['point'][0], x - 150)
        self.assertAlmostEqual(lab['point'][1], n)
        self.assertIn('not independently geolocated', lab['positionStatus'])

    def test_reject_invalid_schema_missing_or_duplicate_identity(self):
        for mutate in [lambda p: p.update(schemaVersion=2), lambda p: p['references'].pop(), lambda p: p['references'][1].update(id='nextgen'), lambda p: p['references'][0].update(kind='factory')]:
            p = copy.deepcopy(self.plan)
            mutate(p)
            with self.assertRaises(ValueError):
                compile_district(p)

    def test_reject_outside_nonfinite_and_excessive_offsets(self):
        for field, value in [('lat', float('nan')), ('lat', True), ('lon', 37), ('lat', None)]:
            p = copy.deepcopy(self.plan)
            p['references'][0][field] = value
            with self.assertRaises(ValueError):
                compile_district(p)
        for value in [float('inf'), 201, None, True]:
            p = copy.deepcopy(self.plan)
            p['references'][1]['relativePosition']['offsetEastM'] = value
            with self.assertRaises(ValueError):
                compile_district(p)

    def test_pending_sites_must_not_acquire_guessed_geometry(self):
        for field, value in [('point', [0, 0]), ('footprint', [[0, 0], [1, 0], [0, 1]])]:
            p = copy.deepcopy(self.plan)
            p['pending'][0][field] = value
            with self.assertRaises(ValueError):
                compile_district(p)

    def test_require_precision_labels_urls_and_explicit_gate_assumption(self):
        for mutate in [lambda p: p['references'][0].update(positionStatus=''), lambda p: p['references'][0].update(identityUrl='javascript:alert(1)'), lambda p: p['pending'][0].update(url='javascript:alert(1)'), lambda p: p['tollResearch'].update(url=''), lambda p: p['sameerGate'].update(clearOpeningM=20)]:
            p = copy.deepcopy(self.plan)
            mutate(p)
            with self.assertRaises(ValueError):
                compile_district(p)


if __name__ == '__main__':
    unittest.main()
