"""Offline synthetic tests: road diagnostics must never promote topology."""
import copy
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import audit_road_readiness as audit
from render_road_readiness import write_review


def road(ident, coords, **tags):
    return {'type': 'Feature', 'properties': {'osm_id': ident, **tags},
            'geometry': {'type': 'LineString', 'coordinates': coords}}


def collection(*features):
    return {'type': 'FeatureCollection', 'features': list(features)}


CITY = {'id': 'test', 'name': 'Synthetic city', 'originLatLon': [0, 36]}
SOURCE = {'repository': 'test/source', 'commit': 'synthetic', 'files': {},
          'attribution': 'Synthetic test data', 'dataLicense': 'test'}


def report(roads, rails=None, **kwargs):
    return audit.build_report(roads, rails or collection(), CITY,
                              {'status': 'awaiting-licensed-source'}, SOURCE, **kwargs)


class RoadReadinessTests(unittest.TestCase):
    def test_exact_shared_vertex_contacts_but_does_not_certify(self):
        d = report(collection(road('way/1', [[36, 0], [36.01, 0]]),
                              road('way/2', [[36.01, 0], [36.02, 0]])))
        self.assertEqual(d['summary']['coordinateContactComponentCount'], 1)
        self.assertFalse(d['navigationReady'])
        self.assertFalse(d['constructionReady'])
        self.assertFalse(d['geometryModified'])
        self.assertTrue(all(g['status'] == 'blocked' for g in d['gates']))

    def test_close_endpoints_never_snap_or_round(self):
        d = report(collection(road('way/1', [[36, 0], [36.01, 0]]),
                              road('way/2', [[36.01000001, 0], [36.02, 0]])))
        self.assertEqual(d['summary']['coordinateContactComponentCount'], 2)
        self.assertTrue(d['nearMisses'])
        self.assertTrue(all(not finding['joined'] for finding in d['nearMisses']))
        self.assertNotEqual(d['roads'][0]['coordinates'][-1], d['roads'][1]['coordinates'][0])

    def test_plan_crossing_without_shared_vertex_is_not_junction(self):
        d = report(collection(road('way/1', [[35.99, 0], [36.01, 0]]),
                              road('way/2', [[36, -.01], [36, .01]])))
        self.assertEqual(d['summary']['coordinateContactComponentCount'], 2)
        self.assertEqual(d['summary']['roadSegmentCount'], 2)

    def test_road_rail_crossing_does_not_join_graph(self):
        d = report(collection(road('way/1', [[35.99, 0], [36.01, 0]])),
                   collection(road('way/rail', [[36, -.01], [36, .01]])))
        self.assertEqual(d['summary']['roadSegmentCount'], 1)
        self.assertEqual(d['summary']['coordinateContactComponentCount'], 1)
        self.assertEqual(len(d['railCrossings']), 1)
        self.assertFalse(d['railCrossings'][0]['joined'])
        self.assertEqual(d['railCrossings'][0]['point'], [0, 0])

    def test_crossing_long_line_selected_even_without_vertex_inside(self):
        d = report(collection(road('way/1', [[35, 0], [37, 0]])), radius_m=1000)
        self.assertEqual(d['summary']['roadFeatureCount'], 1)
        self.assertEqual(d['summary']['inWindowDegreeOneCount'], 0)
        self.assertEqual(d['roads'][0]['coordinates'], [[35, 0], [37, 0]])

    def test_source_features_preserved_without_mutation(self):
        roads = collection(road('way/1', [[36, 0], [36.01, .001], [36.02, 0]], name='Test'))
        before = copy.deepcopy(roads)
        d = report(roads)
        self.assertEqual(roads, before)
        self.assertEqual(d['roads'][0]['coordinates'], before['features'][0]['geometry']['coordinates'])

    def test_outside_features_and_crop_endpoints_not_invented(self):
        d = report(collection(road('way/1', [[36, 0], [37, 0]]),
                              road('way/2', [[38, 0], [39, 0]])), radius_m=1000)
        self.assertEqual(len(d['roads']), 1)
        self.assertEqual(len(d['endpoints']), 1)
        self.assertEqual(d['endpoints'][0]['coordinate'], [36, 0])

    def test_tag_absence_is_not_a_default(self):
        d = report(collection(road('way/1', [[36, 0], [36.01, 0]])))
        self.assertTrue(all(value == 0 for value in d['tagPresenceCounts'].values()))
        self.assertNotIn('widthM', d['roads'][0])
        self.assertNotIn('lanes', d['roads'][0]['tags'])

    def test_duplicate_line_does_not_create_artificial_branch_degree(self):
        d = report(collection(road('way/1', [[36, 0], [36.01, 0]]),
                              road('way/2', [[36.01, 0], [36, 0]])))
        self.assertEqual(d['summary']['inWindowDegreeOneCount'], 2)

    def test_source_station_points_do_not_become_track(self):
        point = {'type': 'Feature', 'properties': {'osm_id': 'node/1'},
                 'geometry': {'type': 'Point', 'coordinates': [36, 0]}}
        d = report(collection(), collection(point))
        self.assertEqual(d['railways'], [])

    def test_empty_study_remains_blocked(self):
        d = report(collection())
        self.assertEqual(d['summary']['coordinateContactComponentCount'], 0)
        self.assertFalse(d['constructionReady'])

    def test_bad_coordinates_and_identity_fail_closed(self):
        for bad in ([[36, 0]], [[36, 0], [float('nan'), 0]], [[36, 0], [181, 0]],
                    [[36, 0], [36.01, True]]):
            with self.subTest(coords=bad), self.assertRaises(ValueError):
                report(collection(road('way/1', bad)))
        f = road('way/1', [[36, 0], [36.01, 0]])
        f['properties'] = {}
        with self.assertRaisesRegex(ValueError, 'identity'):
            report(collection(f))

    def test_limits_and_bad_thresholds_fail_closed(self):
        for kwargs in ({'radius_m': 0}, {'near_m': 0}, {'near_m': float('nan')}, {'radius_m': True}):
            with self.assertRaises(ValueError):
                report(collection(), **kwargs)
        with patch.object(audit, 'MAX_SEGMENTS', 0), self.assertRaises(ValueError):
            report(collection(road('way/1', [[36, 0], [36.01, 0]])))

    def test_analysis_budget_fails_instead_of_silently_truncating(self):
        with patch.object(audit, 'MAX_PAIR_TESTS', 0), self.assertRaisesRegex(ValueError, 'budget'):
            report(collection(road('way/1', [[36, 0], [36.01, 0]]),
                              road('way/2', [[36.01001, 0], [36.02, 0]])))

    def test_reports_are_deterministic_and_source_config_bound(self):
        roads = collection(road('way/1', [[36, 0], [36.01, 0]]))
        a, b = report(roads), report(roads)
        self.assertEqual(a, b)
        audit.check_report(a, b)
        changed = copy.deepcopy(a)
        changed['navigationReady'] = True
        with self.assertRaisesRegex(ValueError, 'content hash'):
            audit.check_report(changed, b)
        with self.assertRaisesRegex(ValueError, 'stale'):
            audit.check_report(a, report(roads, near_m=50))

    def test_corridor_boundaries_are_counted_not_connected(self):
        corridors = {'sha256': 'test-hash', 'corridors': [
            {'id': 'approach', 'name': 'Approach', 'cities': ['test', 'other'],
             'sourceContinuous': False, 'geometryParts': [
                 [[36, 0], [36.01, 0]], [[36.0101, 0], [36.02, 0]]]}]}
        d = report(collection(), corridors=corridors)
        a = d['approaches'][0]
        self.assertEqual(a['localPartBoundaryCount'], 1)
        self.assertEqual(a['localIntersectingPartCount'], 2)
        self.assertFalse(a['partBoundaries'][0]['joined'])
        self.assertAlmostEqual(a['partBoundaries'][0]['separationM'], 11.1195, delta=.001)
        self.assertEqual(d['corridorContentSha256'], 'test-hash')

    def test_review_html_source_text_cannot_inject_markup(self):
        roads = collection(road('way/1', [[36, 0], [36.01, 0]], name='</script><script>alert(1)</script>'))
        d = report(roads)
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / 'review.html'
            write_review(d, path)
            text = path.read_text()
            self.assertNotIn('</script><script>alert(1)', text)
            self.assertIn('\\u003c/script', text)
            self.assertIn('no connector lines', text)
            self.assertIn('coordinate-contact components', text)
            self.assertFalse(path.with_suffix('.html.tmp').exists())
            if shutil.which('node'):
                script = text.split('<script>')[1].split('</script>')[0]
                result = subprocess.run(['node', '--check'], input=script, text=True, capture_output=True)
                self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == '__main__':
    unittest.main()
