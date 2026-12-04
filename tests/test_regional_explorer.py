"""Offline regional source-pipeline tests. Synthetic fixtures; no downloads."""
import hashlib
import io
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import acquire_counties as ac
import build_regional_explorer as br
import serve_regions as server


def ring():
    return [[35, 0], [37, 0], [37, 2], [35, 2], [35, 0]]


class RegionalPipelineTests(unittest.TestCase):
    def test_point_in_polygon_with_hole(self):
        geom = {'type': 'Polygon', 'coordinates': [ring(),
                [[35.5, .5], [36.5, .5], [36.5, 1.5], [35.5, 1.5], [35.5, .5]]]}
        self.assertTrue(br.contains([35.25, .25], geom))
        self.assertFalse(br.contains([36, 1], geom))
        self.assertFalse(br.contains([39, 1], geom))

    def test_projection_local_metres(self):
        self.assertEqual(br.projected([36, 0], [0, 36]), [0, 0])
        self.assertAlmostEqual(br.projected([36, 1], [0, 36])[1], 111195, delta=1)

    def test_bbox_intersection_keeps_crossing_features(self):
        self.assertTrue(br.intersects([35, -1, 37, 3], [36, 0, 36.1, .1]))
        self.assertFalse(br.intersects([35, -1, 35.1, 3], [36, 0, 36.1, .1]))

    def test_empty_and_nonfinite_geometry_rejected(self):
        for geom in ({'type': 'Point', 'coordinates': []},
                     {'type': 'Point', 'coordinates': [float('nan'), 1]}):
            with self.assertRaises(ValueError):
                br.bounds(geom)

    def test_missing_feature_identity_rejected(self):
        with self.assertRaises(ValueError):
            br.feature_record({'properties': {}, 'geometry': {'type': 'Point', 'coordinates': [36, 0]}}, 'x')

    def test_acquisition_verifies_every_member_before_promotion(self):
        with tempfile.TemporaryDirectory() as td:
            directory = Path(td)
            raw = directory / 'raw'
            manifest = directory / 'manifest.json'
            a, b = b'{"a":1}', b'{"b":2}'
            spec = {'commit': 'test', 'innerDir': 'root', 'files': {
                'geojson/a.json': {'sha256': hashlib.sha256(a).hexdigest(), 'size': len(a)},
                'geojson/b.json': {'sha256': hashlib.sha256(b).hexdigest(), 'size': len(b)}}}
            manifest.write_text(json.dumps(spec))
            def archive(second):
                stream = io.BytesIO()
                with tarfile.open(fileobj=stream, mode='w:gz') as tar:
                    for name, data in [('geojson/a.json', a), ('geojson/b.json', second)]:
                        info = tarfile.TarInfo('root/' + name)
                        info.size = len(data)
                        tar.addfile(info, io.BytesIO(data))
                return stream.getvalue()
            (raw / 'geojson').mkdir(parents=True)
            old = raw / 'geojson/a.json'
            old.write_bytes(b'previous input')
            with self.assertRaisesRegex(ValueError, 'pin mismatch'):
                ac.promote_archive(archive(b'{"b":3}'), raw, manifest)
            self.assertEqual(old.read_bytes(), b'previous input')
            ac.promote_archive(archive(b), raw, manifest)
            self.assertEqual(old.read_bytes(), a)
            ac.verified(raw, manifest)
            old.write_bytes(b'changed')
            with self.assertRaises(ValueError):
                ac.verified(raw, manifest)

    def test_manifest_paths_fail_closed(self):
        for name in ('../x.json', '/x.json', 'x\\a.json', 'data.py'):
            with self.subTest(name=name), self.assertRaises(ValueError):
                ac.safe_name(name)

    def test_preview_path_allowlist(self):
        self.assertIsNotNone(server.resolve('/regions', Path('unused')))
        self.assertIsNotNone(server.resolve('/region-data/index.json', Path('unused')))
        for name in ('/.git/config', '/region-data/../index.json', '/region-data/%2e%2e/index.json',
                     '/region-data/abc.json', '/raw/settlements.geojson', '/region-data/x.json/../index.json'):
            with self.subTest(name=name):
                self.assertIsNone(server.resolve(name, Path('unused')))

    def test_unknown_city_overlay_rejected(self):
        with self.assertRaisesRegex(ValueError, 'catalog'):
            br.load_city_layers({'../unknown': 'not-read'})

    def test_all_47_county_identities_required(self):
        with tempfile.TemporaryDirectory() as td:
            with self.assertRaisesRegex(ValueError, '47 distinct'):
                br.load_counties(Path(td), {'files': {}})

    def test_unpinned_files_not_discovered(self):
        with tempfile.TemporaryDirectory() as td:
            raw = Path(td)
            (raw / 'counties').mkdir()
            (raw / 'counties/extra.json').write_text('not json, must never be opened')
            with self.assertRaisesRegex(ValueError, '47 distinct'):
                br.load_counties(raw, {'files': {}})

    def test_failed_build_does_not_replace_existing_index(self):
        with tempfile.TemporaryDirectory() as td:
            raw = Path(td)
            out = raw / 'out'
            out.mkdir()
            (out / 'index.json').write_text('previous index')
            with patch.object(br, 'verified', side_effect=ValueError('pin mismatch')):
                with self.assertRaises(ValueError):
                    br.build(raw, raw, out)
            self.assertEqual((out / 'index.json').read_text(), 'previous index')

    def test_cxx_route_is_constrained(self):
        source = (ROOT / 'tools/web_preview.cpp').read_text()
        section = source.split('route.rfind("/region-data/", 0)')[1].split('route == "/cities"')[0]
        self.assertIn('std::all_of', section)
        self.assertIn('name.substr(name.size()-5) == ".json"', section)
        self.assertIn('route.substr(13)', section)

    @unittest.skipUnless(shutil.which('node'), 'Node optional')
    def test_actual_js_geometry_and_syntax(self):
        for cmd in (['node', 'tests/regional_core_tests.js'],
                    ['node', '--check', 'tools/regional_explorer.js']):
            result = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=30)
            self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == '__main__':
    unittest.main()
