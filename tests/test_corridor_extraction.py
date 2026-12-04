"""Offline tests for tools/extract_corridors.py (corridor skeleton extraction)."""
import json
import math
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0, str(ROOT / 'tools'))
import extract_corridors as ec


def synthetic_roads():
    # A slightly wiggly road A -> B with three segments, plus a decoy spur.
    return {'type': 'FeatureCollection', 'features': [
        {'type': 'Feature', 'properties': {'highway': 'trunk'},
         'geometry': {'type': 'LineString', 'coordinates': [[0.0, 0.0], [0.5, 0.0]]}},
        {'type': 'Feature', 'properties': {'highway': 'trunk'},
         'geometry': {'type': 'LineString', 'coordinates': [[0.5, 0.0], [0.8, 0.05]]}},
        {'type': 'Feature', 'properties': {'highway': 'trunk'},
         'geometry': {'type': 'LineString', 'coordinates': [[0.8, 0.05], [1.0, 0.0]]}},
        # Decoy spur that should NOT be on the path (far from the band).
        {'type': 'Feature', 'properties': {'highway': 'primary'},
         'geometry': {'type': 'LineString',
                      'coordinates': [[0.2, 0.9], [0.4, 0.95], [0.6, 0.9]]}},
    ]}


def synthetic_settlements():
    return {'type': 'FeatureCollection', 'features': [
        {'type': 'Feature', 'properties': {'name': 'A', 'place': 'city'},
         'geometry': {'type': 'Point', 'coordinates': [0.0, 0.0]}},
        {'type': 'Feature', 'properties': {'name': 'B', 'place': 'city'},
         'geometry': {'type': 'Point', 'coordinates': [1.0, 0.0]}},
        {'type': 'Feature', 'properties': {'name': 'Mid', 'place': 'town'},
         'geometry': {'type': 'Point', 'coordinates': [0.5, 0.0]}},
    ]}


def synthetic_catalog():
    return {'schemaVersion': 1, 'type': 'source-city-construction-catalog',
            'cities': [{'id': 'a', 'name': 'A', 'originLatLon': [0.0, 0.0]},
                       {'id': 'b', 'name': 'B', 'originLatLon': [0.0, 1.0]}],
            'corridors': [
                {'id': 't', 'name': 'A-B', 'cities': ['a', 'b'],
                 'reviewAreas': ['Mid']},
                {'id': 'none', 'name': 'No source', 'cities': ['a', 'b'],
                 'reviewAreas': []},
            ]}


class CorridorExtractionTests(unittest.TestCase):
    def test_band_excludes_distant_spur(self):
        roads = synthetic_roads()
        feats = ec.band_features(roads, [0.0, 0.0], [1.0, 0.0], ec.HALF_WIDTH)
        self.assertEqual(len(feats), 3)  # decoy spur excluded

    def test_graph_and_dijkstra_shortest(self):
        roads = synthetic_roads()
        feats = ec.band_features(roads, [0.0, 0.0], [1.0, 0.0], ec.HALF_WIDTH)
        nodes, adj, edges = ec.build_graph(feats)
        s = ec.nearest_node(nodes, [0.0, 0.0])
        t = ec.nearest_node(nodes, [1.0, 0.0])
        path, length = ec.dijkstra(nodes, adj, s, t)
        self.assertIsNotNone(path)
        self.assertGreater(length, 0)

    def test_segment_path_reaches_endpoints(self):
        roads = synthetic_roads()
        poly, length, used = ec.segment_path([0.0, 0.0], [1.0, 0.0], roads)
        self.assertIsNotNone(poly)
        self.assertAlmostEqual(poly[0][0], 0.0, places=3)
        self.assertAlmostEqual(poly[-1][0], 1.0, places=3)

    def test_extract_corridor_through_waypoint(self):
        roads = synthetic_roads()
        settlements = synthetic_settlements()
        catalog = synthetic_catalog()
        out = ec.extract_all(catalog, roads, settlements)
        t = next(c for c in out['corridors'] if c['id'] == 't')
        self.assertTrue(t['reaches'])
        self.assertGreater(t['vertexCount'], 2)
        # Geometry starts at A and ends at B.
        self.assertAlmostEqual(t['geometry'][0][0], 0.0, places=3)
        self.assertAlmostEqual(t['geometry'][-1][0], 1.0, places=3)

    def test_missing_source_yields_non_reaching_corridor(self):
        roads = {'type': 'FeatureCollection', 'features': []}
        settlements = synthetic_settlements()
        catalog = synthetic_catalog()
        out = ec.extract_all(catalog, roads, settlements)
        none = next(c for c in out['corridors'] if c['id'] == 'none')
        self.assertFalse(none['reaches'])
        self.assertEqual(none['vertexCount'], 0)

    def test_write_geometry_atomic_and_addressable(self):
        roads = synthetic_roads()
        settlements = synthetic_settlements()
        catalog = synthetic_catalog()
        out = ec.extract_all(catalog, roads, settlements)
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        path = Path(tmp.name) / 'corridor_geometry.json'
        digest = ec.write_geometry(out, path)
        self.assertTrue(path.exists())
        self.assertEqual(len(digest), 20)
        reread = json.loads(path.read_text())
        self.assertEqual(reread['sha256'], digest)
        self.assertFalse(reread['drivable'])
        self.assertEqual(reread['type'], 'kenya-corridor-skeleton')


if __name__ == '__main__':
    unittest.main()
