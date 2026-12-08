"""City changes must not combine old application modules with new source data."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
import build_nakuru_models as models
from serve_city_models import CityPreviewHandler


class QuietHandler(CityPreviewHandler):
    def log_message(self, *args):
        pass


class CityPreviewCacheTests(unittest.TestCase):
    def test_staged_asset_names_track_script_and_dependency_content(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            tools, stage = root/'tools', root/'stage'
            tools.mkdir(); stage.mkdir()
            (tools/'nakuru_models.html').write_text('<script type="module" src="./nakuru_models.js"></script>')
            (tools/'nakuru_models.js').write_text("import './city_appearance.js';\nimport './source_map_details.mjs';\nimport {x} from './source_city_materials.mjs';\nconsole.log(x);")
            appearance = tools/'city_appearance.js'
            appearance.write_text('globalThis.AuraCityAppearance={};')
            details = tools/'source_map_details.mjs'
            details.write_text("import {x} from './source_city_materials.mjs';\nexport const details=x;")
            material = tools/'source_city_materials.mjs'
            material.write_text('export const x=1;')
            with patch.object(models, 'ROOT', root):
                first = models.stage_viewer_assets(stage)
                self.assertEqual(first, models.stage_viewer_assets(stage))
                self.assertIn(first['script'], (stage/'index.html').read_text())
                self.assertNotIn('src="./nakuru_models.js"', (stage/'index.html').read_text())
                self.assertIn(first['materials'], (stage/first['script']).read_text())
                self.assertIn(first['details'], (stage/first['script']).read_text())
                self.assertIn(first['appearance'], (stage/first['script']).read_text())
                appearance.write_text('globalThis.AuraCityAppearance={version:2};')
                appearance_changed = models.stage_viewer_assets(stage)
                self.assertNotEqual(first['appearance'], appearance_changed['appearance'])
                self.assertNotEqual(first['script'], appearance_changed['script'])
                self.assertEqual(first['materials'], appearance_changed['materials'])
                material.write_text('export const x=2;')
                changed = models.stage_viewer_assets(stage)
                self.assertNotEqual(first['materials'], changed['materials'])
                self.assertNotEqual(first['details'], changed['details'])
                self.assertIn(changed['materials'], (stage/changed['details']).read_text())
                self.assertNotIn("'./source_city_materials.mjs'", (stage/changed['details']).read_text())
                self.assertNotEqual(first['script'], changed['script'])
                (tools/'nakuru_models.js').write_text("import './city_appearance.js';\nimport './source_map_details.mjs';\nimport {x} from './source_city_materials.mjs';\nconsole.log(x+1);")
                final = models.stage_viewer_assets(stage)
                self.assertNotEqual(changed['script'], final['script'])
                self.assertEqual(changed['materials'], final['materials'])

    def test_server_sends_no_store_and_never_reuses_modified_since(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, body in [('index.html', '<h1>Eldoret</h1>'), ('index.json', '{"city":"eldoret"}'),
                               ('material.mjs', 'export const x=1;')]:
                (root/name).write_text(body)
            server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                base = f'http://127.0.0.1:{server.server_port}'
                for name in ('index.html', 'index.json', 'material.mjs'):
                    request = Request(base+'/'+name, headers={'If-Modified-Since': 'Wed, 31 Dec 2099 23:59:59 GMT',
                                                             'If-None-Match': 'old-city'})
                    with urlopen(request) as response:
                        self.assertEqual(response.status, 200)
                        self.assertIn('no-store', response.headers['Cache-Control'])
                        self.assertEqual(response.headers['X-Content-Type-Options'], 'nosniff')
                        self.assertEqual(response.read().decode(), (root/name).read_text())
                        if name.endswith('.mjs'):
                            self.assertIn('javascript', response.headers['Content-Type'])
            finally:
                server.shutdown(); server.server_close(); worker.join()


if __name__ == '__main__':
    unittest.main()
