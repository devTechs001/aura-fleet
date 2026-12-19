"""Intercity gap review stays offline, source-preserving and non-drivable."""
import copy
from html.parser import HTMLParser
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build_intercity_review import compile_review, render_review


def fixture():
    return {'schemaVersion': 2, 'type': 'kenya-corridor-skeleton', 'sha256': 'test-only',
            'source': {'repository': 'test/data', 'commit': 'pin', 'attribution': 'OSM contributors', 'license': 'ODbL-1.0'},
            'corridors': [{'id': 'rift', 'name': 'Nairobi–Nakuru', 'cities': ['nairobi', 'nakuru'],
                           'geometryParts': [[[36, -1], [36.01, -1]], [[36.02, -1], [36.03, -1]]],
                           'sourceContinuous': False, 'reaches': True, 'gapCount': 1,
                           'droppedWaypoints': [], 'segmentFailures': []}]}


class Elements(HTMLParser):
    def __init__(self):
        super().__init__()
        self.elements = []

    def handle_starttag(self, tag, attrs):
        self.elements.append((tag, dict(attrs)))


class IntercityReviewTests(unittest.TestCase):
    def test_gap_distance_and_coordinate_order(self):
        review = compile_review(fixture())
        road = review['corridors'][0]
        gap = road['gaps'][0]
        self.assertEqual(gap['fromLonLat'], [36.01, -1])
        self.assertEqual(gap['toLonLat'], [36.02, -1])
        self.assertAlmostEqual(gap['endpointSeparationM'], 1111.78, delta=1)
        self.assertFalse(gap['connectorAdded'])
        self.assertFalse(road['navigationReady'])
        self.assertFalse(review['drivable'])
        self.assertAlmostEqual(road['selectedSourceLengthKm'], 2.224, delta=.002)

    def test_no_mutation_or_shared_geometry(self):
        source = fixture()
        before = json.dumps(source)
        report = compile_review(source)
        report['corridors'][0]['geometryParts'][0][0][0] = 50
        self.assertEqual(json.dumps(source), before)

    def test_svg_never_joins_gaps(self):
        report = compile_review(fixture())
        parser = Elements()
        text = render_review(report)
        parser.feed(text)
        paths = [attrs['points'] for tag, attrs in parser.elements if tag == 'polyline']
        self.assertEqual(len(paths), 2)
        self.assertEqual([len(p.split()) for p in paths], [2, 2])
        self.assertFalse(any(tag in ('line', 'path') for tag, _ in parser.elements))
        self.assertEqual(sum(tag == 'circle' for tag, _ in parser.elements), 2)
        self.assertIn('not trip distance', text)
        self.assertIn('not completed connections', text)

    def test_rejects_stale_schema_counts_and_continuity(self):
        for mutate in [lambda d: d.update(schemaVersion=1),
                       lambda d: d['corridors'][0].update(gapCount=0),
                       lambda d: d['corridors'][0].update(sourceContinuous=True),
                       lambda d: d['corridors'].append(copy.deepcopy(d['corridors'][0]))]:
            d = fixture()
            mutate(d)
            with self.assertRaises(ValueError):
                compile_review(d)

    def test_invalid_geometry(self):
        for point in [[36, float('nan')], [36, True], [36, 90], [36], [200, -1]]:
            d = fixture()
            d['corridors'][0]['geometryParts'][0][0] = point
            with self.assertRaises(ValueError):
                compile_review(d)

    def test_missing_geometry_is_not_connected(self):
        d = fixture()
        d['corridors'][0] = {'id': 'missing', 'error': 'missing endpoint anchor', 'reaches': False}
        report = compile_review(d)
        road = report['corridors'][0]
        self.assertFalse(road['sourceContinuous'])
        self.assertFalse(road['drivable'])
        self.assertEqual(road['sourceError'], 'missing endpoint anchor')
        self.assertIn('No selected source geometry', render_review(report))

    def test_escape_source_text(self):
        d = fixture()
        d['corridors'][0]['name'] = '<script>alert(1)</script>'
        d['corridors'][0]['id'] = '\" onclick=\"bad'
        page = render_review(compile_review(d))
        parser = Elements()
        parser.feed(page)
        self.assertFalse(any(tag == 'script' or 'onclick' in attrs for tag, attrs in parser.elements))
        self.assertIn('&lt;script&gt;', page)


if __name__ == '__main__':
    unittest.main()
