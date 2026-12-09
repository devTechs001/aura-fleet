"""Offline tests for full-upload Nairobi landscape, traffic-calming and furnishings staging."""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))

import build_nairobi_source_view
from build_county_models import build
from build_nakuru_road_review import build_review
from build_source_road_construction import build_index as build_construction_index
from osm_disk_catalog import build_catalog
from partition_osm_cells import file_digest
import run_preview


class NairobiSourceViewLandscapeFurnishingTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        xml = (
            '<osm version="0.6">'
            '<node id="1" lat="-1.286389" lon="36.817223"/>'
            '<node id="2" lat="-1.286389" lon="36.817500"><tag k="traffic_calming" v="bump"/></node>'
            '<node id="3" lat="-1.286389" lon="36.817800"/>'
            '<node id="4" lat="-1.286500" lon="36.817300"><tag k="amenity" v="bench"/><tag k="name" v="Uhuru Bench"/></node>'
            '<node id="5" lat="-1.286600" lon="36.817400"><tag k="highway" v="bus_stop"/><tag k="name" v="Central Stage"/></node>'
            '<node id="6" lat="-1.286700" lon="36.817500"><tag k="natural" v="tree"/></node>'
            '<node id="7" lat="-1.286800" lon="36.817600"><tag k="highway" v="street_lamp"/></node>'
            '<node id="10" lat="-1.287000" lon="36.817200"/>'
            '<node id="11" lat="-1.287000" lon="36.817400"/>'
            '<node id="12" lat="-1.287200" lon="36.817400"/>'
            '<node id="13" lat="-1.287200" lon="36.817200"/>'
            '<way id="100"><nd ref="1"/><nd ref="2"/><nd ref="3"/><tag k="highway" v="residential"/><tag k="name" v="Kenyatta Lane"/></way>'
            '<way id="101"><nd ref="1"/><nd ref="3"/><tag k="highway" v="primary"/><tag k="bridge" v="yes"/><tag k="layer" v="1"/><tag k="name" v="Viaduct"/></way>'
            '<way id="102"><nd ref="10"/><nd ref="11"/><nd ref="12"/><nd ref="13"/><nd ref="10"/><tag k="building" v="yes"/><tag k="name" v="Test House"/></way>'
            '<way id="103"><nd ref="10"/><nd ref="11"/><nd ref="12"/><nd ref="13"/><nd ref="10"/><tag k="natural" v="wood"/><tag k="name" v="City Wood"/></way>'
            '</osm>'
        ).encode()
        self.source = self.root / 'data/raw/nairobi-upload/nairobi.osm.gz'
        self.source.parent.mkdir(parents=True, exist_ok=True)
        self.source.write_bytes(gzip.compress(xml))
        self.catalog = self.root / 'data/generated/nairobi_upload_source.sqlite'
        self.output = self.root / 'data/generated/nairobi_upload_models_v1'
        self.vendor = self.root / '.cache/natural-view/node_modules/three'
        self.vendor.mkdir(parents=True, exist_ok=True)
        (self.vendor / 'package.json').write_text('{"name":"three","version":"0.180.0"}')
        for name in ('build/three.module.js', 'build/three.core.js', 'examples/jsm/controls/OrbitControls.js', 'LICENSE'):
            p = self.vendor / name
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text('export const stub = true;\n')
        receipt = {
            'schemaVersion': 1,
            'id': 'nairobi-upload-xml',
            'format': 'osm-xml-gzip',
            'repository': 'devTechs001/maps-data',
            'commit': '3f0f87677e6a195b5035346560db4a4c9519d989',
            'path': 'nairobi.osm.gz',
            'compressedSha256': hashlib.sha256(self.source.read_bytes()).hexdigest(),
            'inputBytes': self.source.stat().st_size,
            'originLatLon': [-1.286389, 36.817223],
            'navigationReady': False,
            'constructionReady': False,
        }
        report = build_catalog(self.source, self.catalog, receipt)
        receipt['xmlSha256'] = report['source']['sha256']
        receipt['expectedCounts'] = report['source']['counts']
        receipt['validation'] = {'diskCatalog': {'catalogFile': report['catalogFile']}}
        build(self.catalog, self.output, receipt, self.vendor)
        receipt['sourcePreview'] = {
            'route': '/nairobi-map/',
            'manifestFile': file_digest(self.output / 'index.json'),
            'verificationFile': file_digest(self.output / 'verification.json'),
        }
        self.receipt_path = self.root / 'data/sources/nairobi_upload.json'
        self.receipt_path.parent.mkdir(parents=True, exist_ok=True)
        self.receipt_path.write_text(json.dumps(receipt, indent=2) + '\n')
        (self.root / 'data/sources/nairobi_road_review.json').write_text(
            json.dumps(build_review(self.catalog, receipt, city='nairobi')) + '\n'
        )
        (self.root / 'data/sources/nairobi_road_construction_index.json').write_text(
            json.dumps(build_construction_index(self.catalog, receipt, city='nairobi')) + '\n'
        )
        self.receipt = receipt

    def test_check_stages_landscape_and_furnishings_without_touching_pinned_digests(self):
        before_index = (self.output / 'index.json').read_bytes()
        before_verify = (self.output / 'verification.json').read_bytes()
        with patch.object(build_nairobi_source_view, 'ROOT', self.root):
            result = build_nairobi_source_view.run(
                self.source, self.output, self.catalog, self.receipt_path, self.vendor, check=True
            )
        self.assertTrue(result['verified'])
        self.assertEqual(result['landscape'], {'calming': 1, 'cover': 1, 'lamp': 1, 'tree': 1, 'forest': 1, 'raisedCalming': 1, 'referenceCalming': 0})
        self.assertEqual(result['furnishings'], {'bench': 1, 'bus_stop': 1})
        self.assertEqual((self.output / 'index.json').read_bytes(), before_index)
        self.assertEqual((self.output / 'verification.json').read_bytes(), before_verify)

        lf = json.loads((self.output / 'landscape_features.json').read_text())
        sf = json.loads((self.output / 'source_furnishings.json').read_text())
        self.assertEqual(lf['kind'], 'source-city-landscape-index')
        self.assertEqual(lf['manifestSha256'], hashlib.sha256(before_index).hexdigest())
        self.assertEqual(sf['kind'], 'source-city-furnishings')
        self.assertEqual(sf['manifestSha256'], hashlib.sha256(before_index).hexdigest())

        viewer_js = next(self.output.glob('source_city_models.*.js')).read_text()
        self.assertIn('landscape_features.', viewer_js)
        self.assertIn('source_furnishings.', viewer_js)

    def test_prepare_source_baseline_auto_stages_missing_sidecars_when_catalog_present(self):
        self.assertFalse((self.output / 'landscape_features.json').exists())
        self.assertFalse((self.output / 'source_furnishings.json').exists())
        before_index = (self.output / 'index.json').read_bytes()
        env = run_preview.prepare_source_baseline(self.root, {})
        self.assertEqual(env['AURA_START_VIEW'], 'nairobi-full')
        self.assertTrue((self.output / 'landscape_features.json').is_file())
        self.assertTrue((self.output / 'source_furnishings.json').is_file())
        self.assertEqual((self.output / 'index.json').read_bytes(), before_index)

    def test_rejects_wrong_identity_and_drifted_sidecar_reviews(self):
        bad_receipt = self.root / 'bad_receipt.json'
        bad_receipt.write_text(json.dumps({**self.receipt, 'id': 'nakuru-bbbike-xml'}))
        with patch.object(build_nairobi_source_view, 'ROOT', self.root):
            with self.assertRaisesRegex(ValueError, 'Nairobi upload source identity'):
                build_nairobi_source_view.run(self.source, self.output, self.catalog, bad_receipt, self.vendor, check=True)
            (self.root / 'data/sources/nairobi_road_review.json').write_text('{"records":[]}\n')
            with self.assertRaisesRegex(ValueError, 'Nairobi road review'):
                build_nairobi_source_view.run(self.source, self.output, self.catalog, self.receipt_path, self.vendor, check=True)


if __name__ == '__main__':
    unittest.main()
