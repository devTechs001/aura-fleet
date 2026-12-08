"""The source preview must not invent polygons, coordinates or road joins."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from build_source_map_preview import map_features


class SourceMapPreviewTests(unittest.TestCase):
    def test_whole_source_ways_without_fake_closure_or_joins(self):
        nodes = {1: {'lon': 36, 'lat': 0}, 2: {'lon': 36.01, 'lat': 0},
                 3: {'lon': 36.01, 'lat': .01}}
        ways = {
            10: {'tags': {'highway': 'construction'}, 'refs': [1, 2]},
            11: {'tags': {'building': 'yes'}, 'refs': [1, 2, 3]},
            12: {'tags': {'building': 'yes'}, 'refs': [1, 2, 3, 1]},
            13: {'tags': {'building': 'no'}, 'refs': [1, 2, 3, 1]},
            14: {'tags': {'natural': 'water'}, 'refs': [1, 2, 3, 1]}}
        result = map_features(nodes, ways)
        self.assertEqual([f['id'] for f in result], [10, 12, 14])
        self.assertEqual(result[0]['points'], [[36, 0], [36.01, 0]])
        self.assertEqual(result[0]['highway'], 'construction')
        self.assertEqual([f['kind'] for f in result], ['road', 'building', 'water'])
        self.assertEqual(ways[11]['refs'], [1, 2, 3])

    def test_missing_reference_rejected_not_shortcut(self):
        with self.assertRaisesRegex(ValueError, 'missing source node'):
            map_features({}, {1: {'tags': {'highway': 'primary'}, 'refs': [5, 6]}})


if __name__ == '__main__':
    unittest.main()
