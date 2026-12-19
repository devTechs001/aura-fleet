"""Integration contracts for regional route views in city 3D/maps and servers."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import sys
import tempfile
from threading import Thread
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_nakuru_models import stage_viewer_assets
from run_preview import main, prepare_intercity
from serve_city_models import CityPreviewHandler, INTERCITY_ASSETS


class IntercityViewTests(unittest.TestCase):
    def test_city_3d_and_map_templates_have_the_shared_region_control(self):
        for name in ('nakuru_models.html', 'source_map_preview.html', 'city_network.html',
                     'kenya_atlas.html', 'regional_explorer.html', 'web_preview3d.html', 'cbd_terminal.html'):
            page = (ROOT / 'tools' / name).read_text()
            self.assertEqual(page.count('src="/intercity-panel.js"'), 1, name)
        script = (ROOT / 'tools/intercity_panel.js').read_text()
        self.assertIn('dialog.showModal()', script)
        self.assertIn("frame.src='about:blank'", script)
        self.assertIn("button.focus()", script)
        self.assertNotIn("fetch('/control", script)

    def test_city_asset_restaging_adds_control_without_rewriting_source_index(self):
        with tempfile.TemporaryDirectory() as temp:
            stage = Path(temp)
            data = b'{"synthetic-test-only":"source geometry must remain untouched","tiles":[]}\n'
            (stage / 'index.json').write_bytes(data)
            stage_viewer_assets(stage)
            self.assertEqual((stage / 'index.json').read_bytes(), data)
            self.assertIn('src="/intercity-panel.js"', (stage / 'index.html').read_text())
            self.assertTrue(list(stage.glob('source_city_models.*.js')))

    def test_existing_corridor_cards_and_source_audit_link_to_expansion(self):
        script = (ROOT / 'tools/city_network.js').read_text()
        self.assertIn('/intercity?view=3d&corridor=', script)
        page = (ROOT / 'tools/city_links.html').read_text()
        self.assertIn('/intercity?view=2d', page)
        self.assertIn('/intercity?view=3d', page)

    def test_native_host_exposes_same_exact_assets_as_city_server(self):
        source = (ROOT / 'tools/web_preview.cpp').read_text()
        for route, asset in INTERCITY_ASSETS.items():
            self.assertIn('"' + route + '"', source)
            # Three.js uses the existing cached repository asset.
            self.assertIn('"' + asset + '"', source)
        self.assertIn('std::string(selectedStart) == "intercity"', source)

    def test_standalone_city_server_serves_same_origin_query_assets_with_mime_and_no_store(self):
        class Quiet(CityPreviewHandler):
            def log_message(self, *args):
                pass
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / 'data/generated/intercity_review').mkdir(parents=True)
            (root / 'data/generated/intercity_review/review.json').write_text('{"drivable":false}')
            (root / 'tools').mkdir()
            (root / 'tools/intercity_view.html').write_text('<h1>Test-only regional shell</h1>')
            pack = root / 'pack'
            pack.mkdir()
            original = '<html><body><h1>Test-only city shell</h1></body></html>'
            (pack / 'index.html').write_text(original)
            with patch('serve_city_models.ROOT', root):
                server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(pack)))
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    base = f'http://127.0.0.1:{server.server_port}'
                    with urlopen(base + '/intercity.json?view=2d') as response:
                        self.assertEqual(json.load(response), {'drivable': False})
                        self.assertIn('application/json', response.headers['Content-Type'])
                        self.assertIn('no-store', response.headers['Cache-Control'])
                    self.assertIn(b'Test-only regional', urlopen(base + '/intercity?city=kakamega').read())
                    with urlopen(base + '/') as response:
                        page = response.read()
                    self.assertIn(b'Test-only city', page)
                    self.assertEqual(page.count(b'/intercity-panel.js'), 1)
                    self.assertEqual((pack / 'index.html').read_text(), original)
                    with self.assertRaises(HTTPError) as error:
                        urlopen(base + '/intercity.js')
                    self.assertEqual(error.exception.code, 404, 'missing app assets fail visibly')
                finally:
                    server.shutdown()
                    server.server_close()
                    thread.join()

    def test_offline_preparation_requires_sources_and_never_fetches(self):
        with tempfile.TemporaryDirectory() as temp:
            calls = []
            with self.assertRaisesRegex(ValueError, 'intercity source missing'):
                prepare_intercity(temp, offline=True, env={}, run=lambda *a, **k: calls.append(a))
            self.assertFalse(calls)
            raw = Path(temp) / 'data/raw/major_roads'
            raw.mkdir(parents=True)
            for name in ('roads_major.geojson', 'settlements.geojson'):
                (raw / name).write_text('test fixture, builder must verify content')
            prepare_intercity(temp, offline=True, env={}, run=lambda *a, **k: calls.append(a))
            self.assertEqual(len(calls), 1)
            self.assertIn('tools/build_intercity_network.py', calls[0][0])
            self.assertNotIn('--fetch', calls[0][0])

    def test_explicit_acquisition_precedes_builder_when_sources_absent(self):
        with tempfile.TemporaryDirectory() as temp:
            calls = []
            prepare_intercity(temp, env={}, run=lambda *a, **k: calls.append(a))
            self.assertEqual(len(calls), 2)
            self.assertIn('--fetch', calls[0][0])
            self.assertIn('tools/build_intercity_network.py', calls[1][0])

    @patch('run_preview.prepare_intercity')
    @patch('run_preview.prepare_source_baseline')
    @patch('run_preview.prepare', side_effect=lambda **kw: kw['env'])
    def test_explicit_regional_start_never_substitutes_a_local_city(self, prepare, baseline, regional):
        self.assertEqual(main(['--intercity', '--offline', '--prepare-only']), 0)
        baseline.assert_not_called()
        self.assertEqual(prepare.call_args.kwargs['env']['AURA_START_VIEW'], 'intercity')
        regional.assert_called_once()
        self.assertTrue(regional.call_args.kwargs['offline'])

    @patch('run_preview.prepare_intercity', side_effect=ValueError('bad source pin'))
    @patch('run_preview.prepare_source_baseline')
    @patch('run_preview.prepare')
    def test_bad_regional_source_prevents_a_misleading_launch(self, prepare, baseline, regional):
        self.assertEqual(main(['--intercity', '--prepare-only']), 1)
        baseline.assert_not_called()
        prepare.assert_not_called()


if __name__ == '__main__':
    unittest.main()
