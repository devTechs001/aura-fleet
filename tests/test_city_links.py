"""Synthetic, offline city-link source binding; no geographic downloads in unit tests."""
import copy
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from audit_city_links import build_report, check_report, city_roads, seam, source_index, verified_json
from render_city_links import write_review


def feature(coords, ident='way/1'):
    return {'type': 'Feature', 'properties': {'osm_id': ident, 'name': '<script>NOT EXECUTABLE</script>'},
            'geometry': {'type': 'LineString', 'coordinates': coords}}


def inputs():
    roads = {'type': 'FeatureCollection', 'features': [feature([[36, -1], [36.01, -1]]),
              feature([[36.01000001, -1], [36.02, -1]], 'way/2')]}
    definition = {'id': 'coast', 'name': 'Synthetic <town>', 'cities': ['a', 'b']}
    skeleton = {'schemaVersion': 2, 'type': 'kenya-corridor-skeleton', 'sha256': 'fixture',
                'corridors': [{**definition, 'reaches': True, 'segmentFailures': [],
                               'geometryParts': [copy.deepcopy(f['geometry']['coordinates']) for f in roads['features']]}]}
    catalog = {'cities': [{'id': 'a'}, {'id': 'b'}], 'corridors': [definition],
               'releaseGates': ['Source-node identity', 'Terrain/deck/access review']}
    source = {'repository': 'synthetic/offline', 'commit': 'fixture', 'attribution': 'Synthetic',
              'dataLicense': 'test-only', 'files': {'roads_major.geojson': {'sha256': 'fixture'}}}
    return roads, skeleton, catalog, {}, source


class CityLinkTests(unittest.TestCase):
    def build(self, values=None):
        return build_report(*(values or inputs()))

    def test_tiny_boundary_preserved_and_inputs_immutable(self):
        values = inputs(); original = copy.deepcopy(values)
        report = self.build(values); c = report['corridors'][0]
        self.assertEqual(values, original)
        self.assertEqual(c['parts'][0]['coordinates'], values[0]['features'][0]['geometry']['coordinates'])
        self.assertGreater(c['gaps'][0]['separationM'], 0)
        self.assertLess(c['gaps'][0]['separationM'], .002)
        self.assertFalse(c['gaps'][0]['joined'])
        self.assertEqual(c['parts'][0]['edges'][0]['owners'], [
            {'row': 0, 'segment': 0, 'sourceId': 'way/1', 'orientation': 1}])
        self.assertTrue(c['upstreamApproximateReaches'])
        for obj in [report, c]:
            self.assertFalse(obj['navigationReady']); self.assertFalse(obj['constructionReady'])
        self.assertFalse(report['geometryModified'])
        self.assertEqual(report['summary']['newGraphConnections'], 0)
        self.assertEqual(c['seams'][0]['status'], 'awaiting-city-source')

    def test_reverse_and_duplicate_owners_not_arbitrarily_collapsed(self):
        values = inputs()
        values[0]['features'].append(feature([[36.01, -1], [36, -1]], 'way/3'))
        values[1]['corridors'][0]['geometryParts'][0].reverse()
        c = self.build(values)['corridors'][0]
        self.assertEqual([o['orientation'] for o in c['parts'][0]['edges'][0]['owners']], [-1, 1])
        self.assertEqual(c['summary']['ambiguousEdgeOccurrences'], 1)
        self.assertEqual(c['summary']['uniqueCoordinateEdges'], 2)

    def test_repeated_edges_are_occurrences_not_new_source_roads(self):
        values = inputs(); parts = values[1]['corridors'][0]['geometryParts']
        parts.append(list(reversed(parts[0])))
        c = self.build(values)['corridors'][0]
        self.assertEqual(c['summary']['edgeOccurrences'], 3)
        self.assertEqual(c['summary']['uniqueCoordinateEdges'], 2)
        self.assertGreater(c['summary']['retainedGeometryLengthM'], c['summary']['uniqueCoordinateEdgeLengthM'])

    def test_coordinate_equal_boundary_still_not_a_source_node_seam(self):
        values = inputs()
        values[0]['features'][1]['geometry']['coordinates'][0] = [36.01, -1]
        values[1]['corridors'][0]['geometryParts'][1][0] = [36.01, -1]
        c = self.build(values)['corridors'][0]
        self.assertTrue(c['gaps'][0]['coordinateEqual']); self.assertEqual(c['gaps'][0]['separationM'], 0)
        self.assertFalse(c['gaps'][0]['joined']); self.assertFalse(c['constructionReady'])

    def test_invented_and_zero_length_edges_rejected(self):
        for coords in ([[36, -1], [36.02, -1]], [[36, -1], [36, -1]]):
            values = inputs(); values[1]['corridors'][0]['geometryParts'][0] = coords
            with self.assertRaisesRegex(ValueError, 'absent from original'):
                self.build(values)

    def test_invalid_coordinate_identity_geometry_and_budgets(self):
        for mutate in [lambda v: v[0]['features'][0]['geometry'].update(type='MultiLineString'),
                       lambda v: v[0]['features'][0]['properties'].update(osm_id='invented'),
                       lambda v: v[0]['features'][0]['geometry']['coordinates'][0].__setitem__(0, float('nan')),
                       lambda v: v[0]['features'][0]['geometry']['coordinates'][0].__setitem__(0, True),
                       lambda v: v[1].update(schemaVersion=1),
                       lambda v: v[1]['corridors'][0].update(geometryParts=[]),
                       lambda v: v[1]['corridors'][0].update(cities=['a', 'absent'])]:
            values = inputs(); mutate(values)
            with self.assertRaises(ValueError): self.build(values)
        with patch('audit_city_links.MAX_SELECTED_EDGES', 1):
            with self.assertRaisesRegex(ValueError, 'budget'): self.build()
        with patch('audit_city_links.MAX_FEATURES', 1):
            with self.assertRaisesRegex(ValueError, 'budget'): self.build()
        with patch('audit_city_links.MAX_SEGMENTS', 1):
            with self.assertRaisesRegex(ValueError, 'budget'): self.build()

    def test_common_way_and_coordinate_are_not_a_verified_join(self):
        city = {'nodes': {7: [36, -1]}, 'wayIds': ['way/1'], 'edges': [
            {'sourceId': 'way/1', 'nodeIds': [7, 8], 'coordinates': [[36, -1], [36.01, -1]]}]}
        evidence = seam([36, -1], ['way/1'], city, 'a')
        self.assertEqual(evidence['exactCoordinateNodeIds'], [7])
        self.assertEqual(evidence['endpointOwnerWayIdsInCity'], ['way/1'])
        self.assertEqual(evidence['nearestCanonicalEdge']['distanceM'], 0)
        self.assertFalse(evidence['joined']); self.assertFalse(evidence['sourceNodeSeamVerified'])

    def test_nearest_segment_interior_not_nearest_vertex_and_no_rounding(self):
        city = {'nodes': {1: [36, -1], 2: [36.02, -1]}, 'wayIds': ['way/9'], 'edges': [
            {'sourceId': 'way/9', 'nodeIds': [1, 2], 'coordinates': [[36, -1], [36.02, -1]]}]}
        evidence = seam([36.01, -.999999999], ['way/9'], city, 'a')
        self.assertEqual(evidence['exactCoordinateNodeIds'], [])
        self.assertGreater(evidence['nearestCanonicalEdge']['distanceM'], 0)
        self.assertLess(evidence['nearestCanonicalEdge']['distanceM'], .001)
        self.assertFalse(evidence['joined'])

    def test_city_canonical_sequence_and_provenance_binding(self):
        raw = {'nodes': {'1': {'lon': 36, 'lat': -1}, '2': {'lon': 36.01, 'lat': -1}},
               'ways': [{'id': 1, 'nodes': [1, 2], 'tags': {'highway': 'trunk'}}]}
        lane = {'source': {'wayId': 1, 'nodeIds': [1, 2], 'tags': {'highway': 'trunk'}},
                'points': [[999, 999], [1000, 1000]]}
        world = {'geo': {'source': {'mirrorSha256': 'fixture'}}, 'lanes': [lane]}
        source = {'sha256': 'fixture'}
        city = city_roads(raw, world, 'a', source)
        self.assertEqual(city['edges'][0]['coordinates'], [[36, -1], [36.01, -1]])
        world['lanes'].append(copy.deepcopy(lane)); world['lanes'][-1]['source']['nodeIds'].reverse()
        self.assertEqual(len(city_roads(raw, world, 'a', source)['edges']), 1)
        source['sha256'] = 'changed'
        with self.assertRaisesRegex(ValueError, 'binding'): city_roads(raw, world, 'a', source)
        source['sha256'] = 'fixture'; world['lanes'][0]['source']['nodeIds'] = [1, 1]
        with self.assertRaisesRegex(ValueError, 'absent'): city_roads(raw, world, 'a', source)

    def test_hash_staleness_and_html_text_safety(self):
        report = self.build(); check_report(report, self.build())
        changed = copy.deepcopy(report); changed['summary']['newGraphConnections'] = 1
        with self.assertRaisesRegex(ValueError, 'hash'): check_report(changed, report)
        values = inputs(); values[2]['releaseGates'].append('New gate')
        with self.assertRaisesRegex(ValueError, 'stale'): check_report(report, self.build(values))
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'review.html'; write_review(report, path); html = path.read_text()
            self.assertNotIn('<script>NOT EXECUTABLE', html)
            self.assertIn('\\u003cscript\\u003e', html)
            self.assertNotIn('AUDIT_PAYLOAD', html)
            self.assertNotIn('<line', html)
            raw = Path(tmp) / 'raw.json'; raw.write_text('{}')
            with self.assertRaisesRegex(ValueError, 'SHA'): verified_json(raw, {'sha256': 'wrong'})


if __name__ == '__main__': unittest.main()
