"""Synthetic offline checks for pinned Airtel-area trace extraction."""
import copy
import hashlib
import json
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build_airtel_routes import compile_airtel_routes


class AirtelRouteTests(unittest.TestCase):
    def setUp(self):
        self.features = [
            {'type': 'Feature', 'properties': {'osm_id': 'way/1', 'highway': 'trunk', 'name': 'Southern Bypass'}, 'geometry': {'type': 'LineString', 'coordinates': [[36.845, -1.325], [36.846, -1.326]]}},
            {'type': 'Feature', 'properties': {'osm_id': 'way/2', 'highway': 'primary'}, 'geometry': {'type': 'LineString', 'coordinates': [[36.85, -1.329], [36.851, -1.33]]}}
        ]
        self.plan = {'schemaVersion': 1, 'filename': 'fixture.json', 'wayIds': [1, 2], 'policy': 'No inferred joins', 'missingCoverage': ['Internal Parkside roads'], 'research': [{'id': 'archive', 'url': 'https://github.com/fixture/evidence', 'status': 'Historical context only; not current turn instructions'}]}
        self.source = {'files': {}, 'repository': 'fixture/source', 'commit': 'fixture', 'originalOsmSnapshotDate': None, 'attribution': 'OSM', 'dataLicense': 'ODbL', 'generationNote': 'Simplified', 'limitations': ['No layers']}

    def prepare(self):
        raw = json.dumps({'type': 'FeatureCollection', 'features': self.features}).encode()
        sha = hashlib.sha256(raw).hexdigest()
        self.plan['sha256'] = sha
        self.source['files']['fixture.json'] = {'sha256': sha}
        return raw

    def test_retains_separate_exact_lines_and_unnamed_identity(self):
        before = copy.deepcopy(self.features)
        result = compile_airtel_routes(self.plan, self.prepare(), self.source)
        self.assertEqual(len(result['approaches']), 2)
        self.assertEqual(result['connectionPolicy'], 'none-no-inferred-joins')
        self.assertEqual(result['rendering'], 'source-alignments-with-artistic-road-surfaces')
        self.assertIsNone(result['internalCompoundRoads'])
        self.assertEqual(result['displayAssumptions']['primaryWidthM'], 6)
        self.assertEqual(result['displayAssumptions']['southernBypassWidthM'], 7)
        for i, r in enumerate(result['approaches']):
            self.assertEqual(r['sourceGeometry'], self.features[i]['geometry']['coordinates'])
            for key in ['sourceNodeIds', 'widthM', 'elevationM', 'layer', 'access']:
                self.assertIsNone(r[key])
        self.assertEqual(result['approaches'][1]['name'], 'Unnamed source corridor')
        self.assertEqual(self.features, before)
        result['research'][0]['status'] = 'mutated'
        self.assertNotEqual(result['research'][0]['status'], self.plan['research'][0]['status'])
        for k in ['mapPlacement', 'navigationReady', 'collision']:
            self.assertIs(result[k], False)

    def test_requires_matching_pinned_hash(self):
        raw = self.prepare()
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            compile_airtel_routes(self.plan, raw + b' ', self.source)
        self.source['files']['fixture.json']['sha256'] = '0' * 64
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            compile_airtel_routes(self.plan, raw, self.source)

    def test_missing_duplicate_and_excessive_allowlists_rejected(self):
        raw = self.prepare()
        for ids in [[], [1, 1], [99], list(range(1, 26))]:
            plan = copy.deepcopy(self.plan)
            plan['wayIds'] = ids
            with self.assertRaises(ValueError):
                compile_airtel_routes(plan, raw, self.source)

    def test_invalid_source_coordinates_and_classes_rejected(self):
        for mutate in [lambda: self.features[0]['geometry']['coordinates'][0].__setitem__(0, float('nan')), lambda: self.features[0]['geometry']['coordinates'][0].__setitem__(0, 37), lambda: self.features[0]['properties'].update(highway='service')]:
            saved = copy.deepcopy(self.features)
            mutate()
            raw = self.prepare()
            with self.assertRaises(ValueError):
                compile_airtel_routes(self.plan, raw, self.source)
            self.features = saved

    def test_research_register_must_be_bounded_unique_and_linked(self):
        raw = self.prepare()
        for register in [[], self.plan['research'] * 2, [{'id': 'bad', 'url': 'javascript:alert(1)', 'status': 'Historical context, not geometry or current turn rules'}]]:
            plan = copy.deepcopy(self.plan)
            plan['research'] = register
            with self.assertRaises(ValueError):
                compile_airtel_routes(plan, raw, self.source)
        self.plan['schemaVersion'] = 9
        with self.assertRaises(ValueError):
            compile_airtel_routes(self.plan, raw, self.source)


if __name__ == '__main__':
    unittest.main()
