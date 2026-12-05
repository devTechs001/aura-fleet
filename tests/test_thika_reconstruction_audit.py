"""Synthetic, offline evidence audit contracts. Never imply current geometry."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from audit_thika_reconstruction import audit


class ThikaReconstructionAuditTests(unittest.TestCase):
    def setUp(self):
        self.manifest = {'files': {'roads_major.geojson': {}}, 'repository': 'fixture/roads',
                         'commit': 'fixture', 'originalOsmSnapshotDate': None,
                         'dataLicense': 'ODbL-1.0', 'attribution': 'OpenStreetMap contributors'}
        self.neighborhoods = {'regions': [{'id': 'thika-side', 'roadWayIds': [1, 2]}]}
        self.ordered = {'phases': [{'id': 'thika-highway-pass', 'wayIds': [3]}]}
        self.data = {'type': 'FeatureCollection', 'features': [
            {'type': 'Feature', 'properties': {'osm_id': 'way/' + str(i),
             'name': 'Outer Ring Road' if i == 2 else 'Thika Road', 'highway': 'trunk'},
             'geometry': {'type': 'LineString', 'coordinates': [[36.85, -1.25], [36.851, -1.25]]}}
            for i in [1, 2, 3]]}

    def raw(self):
        raw = json.dumps(self.data).encode()
        self.manifest['files']['roads_major.geojson']['sha256'] = hashlib.sha256(raw).hexdigest()
        return raw

    def run_audit(self):
        return audit(self.raw(), self.manifest, self.neighborhoods, self.ordered)

    def test_named_subset_unknowns_and_no_mutation(self):
        self.raw()
        before = copy.deepcopy([self.data, self.manifest, self.neighborhoods, self.ordered])
        r = self.run_audit()
        self.assertEqual(r['featureCount'], 2)
        self.assertEqual(r['countsBySelection'], {'neighborhood': 1, 'ordered': 1})
        self.assertEqual(r['countsByName'], {'Thika Road': 2})
        self.assertTrue(all(v == 0 for v in r['retainedTagCounts'].values()))
        self.assertIsNone(r['originalOsmSnapshotDate'])
        for k in ['currentExactReconstructionVerified', 'navigationReady', 'collision']:
            self.assertIs(r[k], False)
        self.assertIn('NOT corridor distance', r['lengthWarning'])
        self.assertEqual([self.data, self.manifest, self.neighborhoods, self.ordered], before)

    def test_checksum_failure_not_repaired(self):
        raw = self.raw()
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            audit(raw + b' ', self.manifest, self.neighborhoods, self.ordered)

    def test_duplicate_selected_id_rejected(self):
        self.ordered['phases'][0]['wayIds'] = [1]
        with self.assertRaisesRegex(ValueError, 'Repeated selected'):
            self.run_audit()

    def test_source_missing_or_repeated(self):
        original = copy.deepcopy(self.data['features'])
        self.data['features'].pop()
        with self.assertRaisesRegex(ValueError, 'Missing selected'):
            self.run_audit()
        self.data['features'] = original + [copy.deepcopy(original[0])]
        with self.assertRaisesRegex(ValueError, 'Repeated source'):
            self.run_audit()

    def test_geometry_and_bounds_rejected(self):
        g = self.data['features'][0]['geometry']
        for point in [[True, -1.25], [36.85, float('nan')], [40, -1.25], [36.851, -1.25]]:
            g['coordinates'][0] = point
            with self.assertRaises(ValueError):
                self.run_audit()

    def test_source_tags_remain_source_not_permissions_or_certification(self):
        self.data['features'][0]['properties'].update({'lanes': '4', 'width': '14', 'oneway': 'yes'})
        r = self.run_audit()
        self.assertEqual(r['retainedTagCounts']['lanes'], 1)
        self.assertEqual(r['features'][0]['retainedTagValues']['width'], '14')
        self.assertIs(r['currentExactReconstructionVerified'], False)

    def test_empty_or_ambiguous_selection_rejected(self):
        self.ordered['phases'].append(copy.deepcopy(self.ordered['phases'][0]))
        with self.assertRaises(ValueError):
            self.run_audit()
        self.ordered['phases'].pop()
        for f in self.data['features']:
            f['properties']['name'] = 'Other road'
        with self.assertRaisesRegex(ValueError, 'No named Thika'):
            self.run_audit()


if __name__ == '__main__':
    unittest.main()
