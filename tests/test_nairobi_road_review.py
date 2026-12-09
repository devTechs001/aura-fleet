import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_nakuru_models import stage_viewer_assets
from build_nakuru_road_review import build_review
from build_source_road_construction import build_index
from osm_disk_catalog import build_catalog
from partition_osm_cells import file_digest
from test_osm_disk_catalog import XML


class NairobiRoadReviewTests(unittest.TestCase):
    def test_exact_source_anchors_construction_parity_and_fail_closed_identity(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            extra = b'''<way id="3001"><nd ref="1"/><nd ref="2"/><tag k="highway" v="motorway"/><tag k="bridge" v="viaduct"/><tag k="layer" v="1"/><tag k="name" v="Nairobi Expressway"/></way>
<way id="3002"><nd ref="2"/><nd ref="3"/><tag k="highway" v="unclassified"/><tag k="tunnel" v="yes"/><tag k="layer" v="-1"/><tag k="name" v="Mugi Road"/></way>
<way id="3003"><nd ref="1"/><nd ref="2"/><tag k="highway" v="residential"/><tag k="construction" v="yes"/><tag k="bridge" v="yes"/><tag k="layer" v="1"/><tag k="name" v="Kangawa Road"/></way>
<way id="3004"><nd ref="2"/><nd ref="3"/><tag k="highway" v="construction"/><tag k="construction" v="service"/></way>'''
            path = root / 'nairobi.gz'
            path.write_bytes(gzip.compress(XML.replace(b'</osm>', extra + b'</osm>')))
            receipt = {
                'id': 'nairobi-upload-xml',
                'format': 'osm-xml-gzip',
                'commit': 'synthetic-fixture',
                'compressedSha256': hashlib.sha256(path.read_bytes()).hexdigest(),
                'inputBytes': path.stat().st_size,
                'originLatLon': [-1.286389, 36.817223],
            }
            catalog = root / 'source.sqlite'
            report = build_catalog(path, catalog, receipt)
            receipt.update(
                xmlSha256=report['source']['sha256'],
                expectedCounts=report['source']['counts'],
                validation={'diskCatalog': {'catalogFile': report['catalogFile']}},
            )
            before = file_digest(catalog)
            result = build_review(catalog, receipt, city='nairobi')
            self.assertEqual(result['kind'], 'nairobi-source-road-grade-review')
            self.assertEqual(result['counts'], {'deferredRoadWays': 3, 'constructionTaggedRoadWays': 2})
            self.assertEqual([r['sourceId'] for r in result['records']], ['way/3001', 'way/3002', 'way/3003'])
            first = result['records'][0]
            self.assertEqual(first['nodeIds'], [1, 2])
            self.assertEqual(first['anchorNodeId'], 2)
            self.assertEqual(first['name'], 'Nairobi Expressway')
            self.assertEqual(first['renderStatus'], 'grade-deferred-camera-only')
            self.assertEqual(first['anchorStatus'], 'retained-middle-source-node-camera-only')
            c_index = build_index(catalog, receipt, city='nairobi')
            self.assertEqual(c_index['counts'], {'sourceTaggedWays': 2, 'eligibleFlatReviewWays': 1, 'gradeDeferredWays': 1})
            self.assertEqual(file_digest(catalog), before)
            for key in ('geometryAdded', 'constructionReady', 'navigationReady'):
                self.assertFalse(result[key])
                self.assertFalse(c_index[key])
            with self.assertRaisesRegex(ValueError, 'Nakuru source identity'):
                build_review(catalog, receipt)
            with self.assertRaisesRegex(ValueError, 'Nairobi source identity'):
                build_review(catalog, {**receipt, 'id': 'kisumu-bbbike-xml'}, city='nairobi')
            bad = json.loads(json.dumps(receipt))
            bad['validation']['diskCatalog']['catalogFile']['sha256'] = '0' * 64
            with self.assertRaisesRegex(ValueError, 'checksum'):
                build_review(catalog, bad, city='nairobi')

    def test_pinned_nairobi_road_review_matches_upload_receipt_and_stages_versioned_asset(self):
        receipt = json.loads((ROOT / 'data/sources/nairobi_upload.json').read_text())
        review = json.loads((ROOT / 'data/sources/nairobi_road_review.json').read_text())
        construction = json.loads((ROOT / 'data/sources/nairobi_road_construction_index.json').read_text())
        self.assertEqual(review['kind'], 'nairobi-source-road-grade-review')
        self.assertEqual(review['counts']['deferredRoadWays'], receipt['sourcePreview']['gradeSeparatedRoadWaysDeferred'])
        self.assertEqual(review['counts']['deferredRoadWays'], 1011)
        self.assertEqual(review['counts']['constructionTaggedRoadWays'], construction['counts']['sourceTaggedWays'])
        self.assertEqual(review['counts']['constructionTaggedRoadWays'], 5)
        for key in ('id', 'commit', 'compressedSha256', 'xmlSha256'):
            self.assertEqual(review['sourceReceipt'][key], receipt[key])
        with tempfile.TemporaryDirectory() as tmp:
            stage = Path(tmp)
            staged = stage_viewer_assets(stage)
            self.assertIn('nairobiRoadReview', staged)
            self.assertTrue((stage / staged['nairobiRoadReview']).is_file())
            self.assertTrue((stage / 'nairobi_road_review.json').is_file())
            script = (stage / staged['script']).read_text(encoding='utf-8')
            self.assertIn(staged['nairobiRoadReview'], script)
            self.assertNotIn("'./nairobi_road_review.json'", script)


if __name__ == '__main__':
    unittest.main()
