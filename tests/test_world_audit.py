"""Synthetic audit regressions. Geometry here is not Nairobi source evidence."""
import copy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import audit_world as audit


def lane(points, refs, way=1, tags=None, next_=()):
    return {'id': 900 + way, 'points': points, 'width': 7, 'speedLimit': 10,
            'next': list(next_), 'source': {'wayId': way, 'segment': 0,
            'nodeIds': refs, 'tags': tags or {}}}


def world(*lanes):
    return {'lanes': list(lanes), 'geo': {'source': {'date': 'synthetic'}, 'features': []}}


def codes(w):
    return audit.audit_world(w)['summary']['byCode']


class AuditTests(unittest.TestCase):
    def test_runtime_indices_not_authored_ids_and_endpoint_identity(self):
        w = world(lane([[0, 0], [10, 0]], [1, 2], next_=[1]),
                  lane([[10, 0], [20, 0]], [2, 3], way=2))
        self.assertEqual(audit.audit_world(w)['summary']['errorCount'], 0)
        w['lanes'][1]['points'][0] = [11, 0]
        w['lanes'][1]['source']['nodeIds'][0] = 99
        self.assertIn('endpoint-gap', codes(w))
        self.assertIn('source-node-mismatch', codes(w))
        w['lanes'][0]['next'] = [902, -1, True]
        self.assertEqual(codes(w)['dangling-next'], 3)

    def test_shared_node_and_reverse_are_not_false_crossings(self):
        a = lane([[0, 0], [10, 0]], [1, 2])
        b = copy.deepcopy(a)
        b['points'].reverse(); b['source']['nodeIds'].reverse()
        w = world(a, b, lane([[10, 0], [10, 10]], [2, 3], way=2))
        report = audit.audit_world(w)
        self.assertEqual(report['summary']['physicalSourcePathCount'], 2)
        self.assertNotIn('unconnected-source-crossing', report['summary']['byCode'])
        self.assertNotIn('overlapping-source-centerlines', report['summary']['byCode'])

    def test_crossing_grade_and_overlap(self):
        w = world(lane([[0, 0], [10, 0]], [1, 2]),
                  lane([[5, -5], [5, 5]], [3, 4], way=2))
        self.assertEqual(codes(w)['unconnected-source-crossing'], 1)
        w['lanes'][1]['source']['tags'] = {'bridge': 'yes', 'layer': '1'}
        self.assertIn('tagged-grade-separated-crossing', codes(w))
        self.assertNotIn('unconnected-source-crossing', codes(w))
        w['lanes'][1]['points'] = [[2, 0], [8, 0]]
        self.assertIn('overlapping-source-centerlines', codes(w))

    def test_self_crossing_not_skipped(self):
        w = world(lane([[0, 0], [10, 10], [0, 10], [10, 0]], [1, 2, 3, 4]))
        self.assertEqual(codes(w)['unconnected-source-crossing'], 1)

    def test_building_overlap_and_concave_empty_region(self):
        # L-shaped solid, not its enclosing rectangle.
        ring = [[0, 0], [10, 0], [10, 2], [2, 2], [2, 10], [0, 10]]
        w = world(lane([[5, 5], [9, 5]], [1, 2]))
        w['environment'] = {'sourceBuildings': [{'sourceId': 'way/9', 'footprint': ring}]}
        self.assertNotIn('road-building-plan-overlap', codes(w))
        w['lanes'][0]['points'] = [[-1, 1], [11, 1]]
        self.assertEqual(codes(w)['road-building-plan-overlap'], 1)
        w['lanes'][0]['points'] = [[0.5, 0.5], [1, 1]]
        self.assertEqual(codes(w)['road-building-plan-overlap'], 1)

    def test_controls_by_identity_not_proximity(self):
        w = world(lane([[0, 0], [10, 0]], [1, 2]))
        w['geo']['features'] = [
            {'kind': 'point', 'id': 'node/2', 'points': [[10, 0]],
             'tags': {'barrier': 'gate', 'access': 'private', 'highway': 'traffic_signals'}},
            {'kind': 'point', 'id': 'node/99', 'points': [[10, 0]], 'tags': {'barrier': 'bollard'}}]
        c = codes(w)
        self.assertEqual(c['source-barrier-unmodeled'], 1)
        self.assertEqual(c['source-control-unmodeled'], 1)
        self.assertEqual(c['source-node-access-restricted'], 1)

    def test_fingerprint_determinism_and_no_input_mutation(self):
        w = world(lane([[0, 0], [10, 0]], [1, 2]))
        before = copy.deepcopy(w)
        report = audit.audit_world(w)
        self.assertEqual(w, before)
        self.assertEqual(report, audit.audit_world(w))
        w['geo']['audit'] = report
        self.assertEqual(report['inputFingerprint'], audit.fingerprint(w))
        w['lanes'][0]['width'] = 8
        self.assertNotEqual(report['inputFingerprint'], audit.fingerprint(w))
        self.assertFalse(report['navigationReady'])

    def test_malformed_geometry_and_bounds(self):
        for points in ([[0, 0], [0, 0]], [[0, 0], [1]], [[0, 0], [1e8, 0]]):
            with self.subTest(points=points):
                w = world(lane(points, [1, 2]))
                self.assertGreater(audit.audit_world(w)['summary']['errorCount'], 0)
        with self.assertRaisesRegex(ValueError, 'spatial budget'):
            audit.audit_world(world(lane([[0, 0], [1e6, 1e6]], [1, 2])))
        w = world(lane([[0, 0], [10, 0]], [1, 2]), lane([[5, -5], [5, 5]], [3, 4], way=2))
        with patch.object(audit, 'MAX_PAIR_TESTS', 0), self.assertRaisesRegex(ValueError, 'pair budget'):
            audit.audit_world(w)

    def test_missing_provenance_is_explicit(self):
        w = world(lane([[0, 0], [10, 0]], []))
        w['geo']['source']['date'] = None
        w['geo']['sourceCompleteness'] = {'restrictionRelations': False}
        c = codes(w)
        self.assertIn('source-node-provenance-missing', c)
        self.assertIn('snapshot-date-unknown', c)
        self.assertIn('restriction-relations-missing', c)

    def test_cli_roundtrip_stale_report_and_error_exit(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp); source = folder/'input.json'; report = folder/'report.json'; annotated = folder/'world.json'
            source.write_text(json.dumps(world(lane([[0, 0], [10, 0]], [1, 2]))))
            def run(*args):
                return subprocess.run([sys.executable, str(ROOT/'tools/audit_world.py'), *map(str, args)],
                                      capture_output=True, text=True, timeout=20)
            result = run(source, '--report', report, '--annotated-world', annotated, '--fail-on-errors')
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(run(annotated, '--check-report', report).returncode, 0)
            w = json.loads(source.read_text()); w['lanes'][0]['next'] = [99]; source.write_text(json.dumps(w))
            self.assertEqual(run(source, '--check-report', report).returncode, 1)
            self.assertEqual(run(source, '--fail-on-errors').returncode, 1)

    def test_compiler_fixture_has_no_structural_audit_errors(self):
        w = json.loads((ROOT/'tests/fixtures/osm_local.json').read_text())
        self.assertEqual(audit.audit_world(w)['summary']['errorCount'], 0)


if __name__ == '__main__':
    unittest.main()
