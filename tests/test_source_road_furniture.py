"""Synthetic catalog regression: no fabricated source-city geometry."""
import hashlib
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
sys.path.insert(0, str(ROOT / 'tests'))
from test_source_road_works import _create_synthetic_catalog_and_models
from build_source_road_furniture import build_index, stage_road_furniture
from build_nakuru_models import stage_viewer_assets
from partition_osm_cells import file_digest


class SourceRoadFurnitureTests(unittest.TestCase):
    def fixture(self, tmp, city='nairobi'):
        catalog, receipt, directory = _create_synthetic_catalog_and_models(tmp, city)
        conn = sqlite3.connect(catalog)
        for ident, tags in [
            (1, {'traffic_sign': 'maxspeed', 'name': 'Synthetic sign'}),
            (2, {'highway': 'stop'}),
            (10, {'highway': 'traffic_signals', 'bridge': 'yes'}),
            (11, {'traffic_sign': 'no'}),
            (12, {'traffic_sign': 'yes', 'layer': '1'}),
            (20, {'highway': 'give_way'}),
        ]:
            conn.execute('UPDATE nodes SET tags=? WHERE id=?', (json.dumps(tags), ident))
        conn.commit()
        conn.close()
        receipt['validation']['diskCatalog']['catalogFile'] = file_digest(catalog)
        receipt['sourcePreview'] = {'manifestFile': file_digest(directory / 'index.json')}
        return catalog, receipt, directory

    def test_all_six_cities_and_content_addressed_assets_preserve_geometry(self):
        for city in ('nairobi', 'nakuru', 'eldoret', 'kisumu', 'kakamega', 'mombasa'):
            with self.subTest(city=city), tempfile.TemporaryDirectory() as td:
                catalog, receipt, directory = self.fixture(Path(td), city)
                before = {p: file_digest(p) for p in [catalog, directory / 'index.json', directory / 'tiles/x0_y0.json']}
                counts = stage_road_furniture(catalog, receipt, directory)
                self.assertEqual(counts, {'traffic_sign': 2, 'stop': 1, 'traffic_signals': 1, 'give_way': 1})
                data = json.loads((directory / 'source_road_furniture.json').read_text())
                self.assertEqual(data['city'], city)
                self.assertNotIn('node/11', {r['sourceId'] for r in data['records']})
                self.assertEqual(data['manifestSha256'], hashlib.sha256((directory / 'index.json').read_bytes()).hexdigest())
                self.assertTrue(all(r['collision'] is False for r in data['records']))
                # Grade/control anchors retain their exact tags, not a fabricated physical sign renderStatus.
                graded = next(r for r in data['records'] if r['sourceId'] == 'node/12')
                self.assertEqual(graded['tags']['layer'], '1')
                self.assertNotIn('renderStatus', graded)
                assets = stage_viewer_assets(directory)
                self.assertIn('source_road_furniture', assets)
                self.assertIn('roadFurniture', assets)
                details = (directory / assets['details']).read_text()
                self.assertIn(assets['source_road_furniture'], details)
                self.assertNotIn("'./source_road_furniture.mjs'", details)
                viewer = (directory / assets['script']).read_text()
                self.assertIn(assets['roadFurniture'], viewer)
                self.assertIn(assets['source_road_furniture'], viewer)
                self.assertEqual({p: file_digest(p) for p in before}, before)

    def test_fail_closed_for_catalog_manifest_and_city_drift(self):
        with tempfile.TemporaryDirectory() as td:
            catalog, receipt, directory = self.fixture(Path(td))
            wrong = json.loads(json.dumps(receipt))
            wrong['compressedSha256'] = 'bad'
            with self.assertRaises(ValueError):
                build_index(catalog, wrong, directory)
            manifest = json.loads((directory / 'index.json').read_text())
            manifest['city']['id'] = 'mombasa'
            (directory / 'index.json').write_text(json.dumps(manifest))
            with self.assertRaises(ValueError):
                build_index(catalog, receipt, directory)
            receipt.pop('sourcePreview')
            with self.assertRaises(ValueError):
                build_index(catalog, receipt, directory)


if __name__ == '__main__':
    unittest.main()
