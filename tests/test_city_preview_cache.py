"""City changes must not combine old application modules with new source data."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import sys
import json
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
            (stage/'index.json').write_text(json.dumps({'tiles': [], 'sourceReceipt': {'id': 'fixture', 'commit': 'pin'}}))
            (root/'data/sources').mkdir(parents=True)
            (root/'data/sources/nairobi_authority_evidence.json').write_text('{}')
            (root/'data/sources/nairobi_road_construction_index.json').write_text('{}')
            (root/'data/sources/nakuru_road_review.json').write_text('{}')
            for name in ('source_city_surface', 'source_thika_landmarks', 'source_corridor_landmarks', 'source_cbd_landmarks', 'source_city_polish', 'source_atmosphere', 'source_waterways', 'source_road_construction', 'source_landscape', 'source_city_views'):
                (tools/(name+'.mjs')).write_text('export const version=1;')
            (tools/'source_city_polish.mjs').write_text("import './source_city_surface.mjs';import './source_thika_landmarks.mjs';import './source_corridor_landmarks.mjs';import './source_cbd_landmarks.mjs';export const version=1;")
            extra = "\nimport './source_city_polish.mjs';\nimport './source_city_views.mjs';\nfetch('./source_furnishings.json');\nimport './source_landscape.mjs';\nfetch('./landscape_features.json');\nimport './source_atmosphere.mjs';\nimport './source_waterways.mjs';\nimport './source_road_construction.mjs';\nfetch('./nairobi_road_construction_index.json');\nfetch('./nairobi_authority_evidence.json');\nfetch('./source_road_index.json');\nfetch('./nakuru_road_review.json');"
            (tools/'nakuru_models.html').write_text('<script type="module" src="./nakuru_models.js"></script>')
            (tools/'nakuru_models.js').write_text("import './city_appearance.js';\nimport './source_map_details.mjs';\nimport {x} from './source_city_materials.mjs';\nconsole.log(x);"+extra)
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
                (tools/'nakuru_models.js').write_text("import './city_appearance.js';\nimport './source_map_details.mjs';\nimport {x} from './source_city_materials.mjs';\nconsole.log(x+1);"+extra)
                final = models.stage_viewer_assets(stage)
                self.assertNotEqual(changed['script'], final['script'])
                self.assertEqual(changed['materials'], final['materials'])
                for key in ('source_city_polish', 'source_atmosphere', 'source_waterways', 'source_road_construction', 'constructionReview', 'authorityEvidence', 'roadIndex', 'nakuruRoadReview', 'source_landscape'):
                    self.assertIn(final[key], (stage/final['script']).read_text())
                (tools/'source_atmosphere.mjs').write_text('export const version=2;')
                sky_changed = models.stage_viewer_assets(stage)
                self.assertNotEqual(final['script'], sky_changed['script'])
                self.assertNotEqual(final['source_atmosphere'], sky_changed['source_atmosphere'])
                self.assertEqual(final['details'], sky_changed['details'])
                (root/'data/sources/nairobi_authority_evidence.json').write_text('{"version":2}')
                evidence_changed = models.stage_viewer_assets(stage)
                self.assertNotEqual(sky_changed['authorityEvidence'], evidence_changed['authorityEvidence'])
                self.assertNotEqual(sky_changed['script'], evidence_changed['script'])
                (root/'data/sources/nairobi_road_construction_index.json').write_text('{"version":2}')
                review_changed = models.stage_viewer_assets(stage)
                self.assertNotEqual(evidence_changed['constructionReview'], review_changed['constructionReview'])
                self.assertNotEqual(evidence_changed['script'], review_changed['script'])
                self.assertEqual(evidence_changed['source_atmosphere'], review_changed['source_atmosphere'])
                (stage/'index.json').write_text(json.dumps({'tiles': [], 'sourceReceipt': {'id': 'fixture', 'commit': 'changed'}}))
                road_changed = models.stage_viewer_assets(stage)
                self.assertNotEqual(review_changed['roadIndex'], road_changed['roadIndex'])
                self.assertNotEqual(review_changed['script'], road_changed['script'])
                self.assertEqual(review_changed['materials'], road_changed['materials'])
                self.assertNotIn("'./source_road_index.json'", (stage/road_changed['script']).read_text())
                (root/'data/sources/nakuru_road_review.json').write_text('{"changed":true}')
                grade_changed = models.stage_viewer_assets(stage)
                self.assertNotEqual(road_changed['nakuruRoadReview'], grade_changed['nakuruRoadReview'])
                self.assertNotEqual(road_changed['script'], grade_changed['script'])
                self.assertEqual(road_changed['roadIndex'], grade_changed['roadIndex'])
                self.assertIn(grade_changed['source_cbd_landmarks'], (stage/grade_changed['source_city_polish']).read_text())
                (tools/'source_cbd_landmarks.mjs').write_text('export const version=2;')
                cbd_changed = models.stage_viewer_assets(stage)
                self.assertNotEqual(grade_changed['source_cbd_landmarks'], cbd_changed['source_cbd_landmarks'])
                self.assertNotEqual(grade_changed['source_city_polish'], cbd_changed['source_city_polish'])
                self.assertNotEqual(grade_changed['script'], cbd_changed['script'])
                self.assertEqual(grade_changed['materials'], cbd_changed['materials'])
                self.assertIn(cbd_changed['source_corridor_landmarks'], (stage/cbd_changed['source_city_polish']).read_text())
                (tools/'source_corridor_landmarks.mjs').write_text('export const version=2;')
                corridor_changed = models.stage_viewer_assets(stage)
                self.assertNotEqual(cbd_changed['source_corridor_landmarks'], corridor_changed['source_corridor_landmarks'])
                self.assertNotEqual(cbd_changed['source_city_polish'], corridor_changed['source_city_polish'])
                self.assertNotEqual(cbd_changed['script'], corridor_changed['script'])
                self.assertEqual(cbd_changed['materials'], corridor_changed['materials'])
                self.assertIn(corridor_changed['source_thika_landmarks'], (stage/corridor_changed['source_city_polish']).read_text())
                (tools/'source_thika_landmarks.mjs').write_text('export const version=2;')
                thika_changed = models.stage_viewer_assets(stage)
                for key in ('source_thika_landmarks','source_city_polish','script'):
                    self.assertNotEqual(corridor_changed[key],thika_changed[key])
                self.assertEqual(corridor_changed['materials'],thika_changed['materials'])
                self.assertIn(thika_changed['source_city_surface'], (stage/thika_changed['source_city_polish']).read_text())
                (tools/'source_city_surface.mjs').write_text('export const version=2;')
                surface_changed=models.stage_viewer_assets(stage)
                for key in ('source_city_surface','source_city_polish','script'):
                    self.assertNotEqual(thika_changed[key],surface_changed[key])
                self.assertEqual(thika_changed['materials'],surface_changed['materials'])

                (stage/'landscape_features.json').write_text('{"fixture":1}')
                landscape = models.stage_viewer_assets(stage)
                self.assertIn(landscape['landscape'], (stage/landscape['script']).read_text())
                (stage/'landscape_features.json').write_text('{"fixture":2}')
                changed_landscape = models.stage_viewer_assets(stage)
                self.assertNotEqual(landscape['landscape'], changed_landscape['landscape'])
                self.assertNotEqual(landscape['script'], changed_landscape['script'])

                (stage/'source_furnishings.json').write_text('{"fixture":1}')
                furniture = models.stage_viewer_assets(stage)
                self.assertIn(furniture['furnishings'], (stage/furniture['script']).read_text())
                (stage/'source_furnishings.json').write_text('{"fixture":2}')
                changed_furniture = models.stage_viewer_assets(stage)
                self.assertNotEqual(furniture['furnishings'], changed_furniture['furnishings'])
                self.assertNotEqual(furniture['script'], changed_furniture['script'])

    def test_environment_textures_use_exact_repository_allowlist(self):
        handler = object.__new__(CityPreviewHandler)
        handler.directory = '/synthetic-city-pack'
        root = Path(__file__).resolve().parents[1]
        self.assertEqual(handler.translate_path('/environment/grass01_c.jpg'), str(root/'assets/environment/grass01_c.jpg'))
        self.assertEqual(handler.translate_path('/environment/not-allowed.jpg'), '/synthetic-city-pack/environment/not-allowed.jpg')
        self.assertFalse(handler.translate_path('/environment/../grass01_c.jpg').startswith(str(root/'assets')))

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
