"""Synthetic candidate checks: data inspection must not certify or mutate roads."""
import csv
import hashlib
import io
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import inspect_road_candidate as candidate


def sample(rows, columns=('osmid', 'geometry', 'oneway', 'lanes')):
    stream = io.StringIO(newline='')
    writer = csv.writer(stream)
    writer.writerow(columns)
    writer.writerows(rows)
    return stream.getvalue().encode()


def inspect(raw):
    return candidate.inspect_csv(raw, hashlib.sha256(raw).hexdigest())


class CandidateTests(unittest.TestCase):
    def test_reverse_rows_counted_not_joined(self):
        raw = sample([['way-a', 'LINESTRING (36 0, 36.01 0)', 'False', '2'],
                      ['way-a', 'LINESTRING (36.01 0, 36 0)', 'False', '2']])
        original = bytes(raw)
        report = inspect(raw)
        self.assertEqual(report['rowCount'], 2)
        self.assertEqual(report['uniqueUndirectedCoordinateSequenceCount'], 1)
        self.assertEqual(report['duplicateOrReverseRowCount'], 1)
        self.assertEqual(report['uniqueOsmidCellCount'], 1)
        self.assertFalse(report['sourceNodeColumnPresence']['u'])
        self.assertFalse(report['constructionReady'])
        self.assertFalse(report['navigationReady'])
        self.assertFalse(report['geometryModified'])
        self.assertEqual(raw, original)

    def test_tags_missing_remain_unknown(self):
        report = inspect(sample([['[123, 456]', 'LINESTRING (36 0, 36.01 0)', '', '']]))
        self.assertEqual(report['populatedTagRowCounts']['bridge'], 0)
        self.assertEqual(report['populatedTagRowCounts']['lanes'], 0)
        self.assertEqual(report['uniqueOsmidCellCount'], 1)
        self.assertEqual(report['onewayCellCounts'], {'(missing)': 1})
        self.assertEqual(report['boundsWsen'], [36, 0, 36.01, 0])

    def test_node_columns_do_not_certify(self):
        raw = sample([['LINESTRING (36 0, 36.01 0)', 'n1', 'n2', '0']],
                     columns=('geometry', 'u', 'v', 'key'))
        report = inspect(raw)
        self.assertTrue(all(report['sourceNodeColumnPresence'].values()))
        self.assertFalse(report['constructionReady'])

    def test_near_coordinates_not_rounded(self):
        raw = sample([['1', 'LINESTRING (36 0, 36.01 0)', 'True', '1'],
                      ['1', 'LINESTRING (36 0, 36.010000001 0)', 'True', '1']])
        self.assertEqual(inspect(raw)['uniqueUndirectedCoordinateSequenceCount'], 2)

    def test_invalid_wkt(self):
        for text in ['POINT (36 0)', 'LINESTRING Z (36 0 1, 37 0 1)',
                     'LINESTRING (nan 0, 36 0)', 'LINESTRING (1e999 0, 36 0)',
                     'LINESTRING (181 0, 36 0)', 'LINESTRING (36 91, 36 0)',
                     'LINESTRING (36 0)', 'LINESTRING (36 0, 36 0)',
                     '__import__("os").system("false")', 'LINESTRING EMPTY']:
            with self.subTest(text=text), self.assertRaises(ValueError):
                candidate.parse_linestring(text)

    def test_exponent_coordinates(self):
        self.assertEqual(candidate.parse_linestring('LINESTRING (+3.6e1 -.3, 36.1 -0.3)'),
                         ((36.0, -0.3), (36.1, -0.3)))

    def test_hash_mismatch_and_invalid_hash(self):
        raw = sample([['1', 'LINESTRING (36 0, 37 0)', 'True', '']])
        for digest in ['0' * 64, 'not-a-hash']:
            with self.assertRaises(ValueError):
                candidate.inspect_csv(raw, digest)

    def test_invalid_csv(self):
        for raw in [b'geometry,geometry\nx,y\n', b'osmid\n1\n', b'geometry\n',
                    b'geometry,osmid\n"LINESTRING (36 0, 37 0)"\n',
                    b'geometry\n"LINESTRING (36 0, 37 0)",extra\n']:
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                inspect(raw)

    def test_budgets(self):
        raw = sample([['1', 'LINESTRING (36 0, 37 0)', 'True', '']])
        for name, limit in [('MAX_BYTES', 1), ('MAX_ROWS', 0), ('MAX_POINTS', 1)]:
            with self.subTest(name=name), patch.object(candidate, name, limit), self.assertRaises(ValueError):
                inspect(raw)

    def test_cli_rejects_output_outside_generated(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / 'report.json'
            result = subprocess.run([sys.executable, str(ROOT / 'tools/inspect_road_candidate.py'),
                                     'absent.csv', '--sha256', '0' * 64, '--output', str(output)],
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('under data/generated/', result.stderr)
            self.assertFalse(output.exists())


if __name__ == '__main__':
    unittest.main()
