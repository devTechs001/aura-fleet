"""Construction-tag review stays pinned, dated/unverified and grade-conservative."""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from build_source_road_construction import build_index, construction_tagged
from osm_disk_catalog import build_catalog
from test_osm_disk_catalog import XML


class SourceRoadConstructionTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        extra = b'''<way id="101"><nd ref="1"/><nd ref="2"/><tag k="highway" v="construction"/><tag k="check_date" v="2022-02-15"/></way>
<way id="102"><nd ref="1"/><nd ref="2"/><tag k="highway" v="construction"/><tag k="bridge" v="yes"/><tag k="layer" v="1"/><tag k="note" v="finished but not connected"/></way>
<way id="103"><nd ref="2"/><nd ref="3"/><tag k="highway" v="service"/><tag k="construction" v="unclassified"/></way>
<way id="104"><nd ref="2"/><nd ref="3"/><tag k="highway" v="residential"/><tag k="construction" v="no"/></way>
<way id="105"><nd ref="2"/><nd ref="3"/><tag k="building" v="construction"/><tag k="construction" v="apartments"/></way>'''
        path = self.root/'map.gz'
        path.write_bytes(gzip.compress(XML.replace(b'</osm>', extra+b'</osm>')))
        self.receipt = {'id': 'nairobi-upload-xml', 'format': 'osm-xml-gzip',
                        'commit': 'synthetic-fixture', 'compressedSha256': hashlib.sha256(path.read_bytes()).hexdigest(),
                        'inputBytes': path.stat().st_size, 'originLatLon': [0, 36]}
        self.catalog = self.root/'source.sqlite'
        report = build_catalog(path, self.catalog, self.receipt)
        self.receipt.update(xmlSha256=report['source']['sha256'], expectedCounts=report['source']['counts'],
                            validation={'diskCatalog': {'catalogFile': report['catalogFile']}})

    def test_exact_tags_refs_anchor_and_deferred_bridge(self):
        index = build_index(self.catalog, self.receipt)
        self.assertEqual(index['counts'], {'sourceTaggedWays': 3, 'eligibleFlatReviewWays': 2, 'gradeDeferredWays': 1})
        self.assertEqual([r['sourceId'] for r in index['records']], ['way/101', 'way/102', 'way/103'])
        first, bridge, _ = index['records']
        self.assertEqual(first['nodeIds'], [1, 2])
        self.assertEqual(first['anchorNodeId'], 2)
        self.assertEqual(first['tags']['check_date'], '2022-02-15')
        self.assertEqual(bridge['tags']['note'], 'finished but not connected')
        self.assertEqual(bridge['renderStatus'], 'grade-deferred-camera-only')
        self.assertEqual(index['sourceReceipt']['xmlSha256'], self.receipt['xmlSha256'])
        self.assertIsNone(index['snapshotDate'])
        for flag in ('geometryAdded', 'navigationReady', 'constructionReady'):
            self.assertFalse(index[flag])

    def test_no_highway_no_roadwork_and_negative_tags_are_not_sites(self):
        self.assertFalse(construction_tagged({'building': 'construction', 'construction': 'residential'}))
        for value in ('', 'no', 'false', '0', 'none'):
            self.assertFalse(construction_tagged({'highway': 'service', 'construction': value}))
        self.assertTrue(construction_tagged({'highway': 'construction'}))
        self.assertTrue(construction_tagged({'highway': 'service', 'construction': 'unclassified'}))

    def test_bad_catalog_pin_and_cross_city_identity_are_rejected(self):
        bad = json.loads(json.dumps(self.receipt))
        bad['id'] = 'kakamega-bbbike-xml'
        with self.assertRaisesRegex(ValueError, 'Nairobi upload identity'):
            build_index(self.catalog, bad)
        bad = json.loads(json.dumps(self.receipt))
        bad['validation']['diskCatalog']['catalogFile']['sha256'] = '0'*64
        with self.assertRaisesRegex(ValueError, 'checksum mismatch'):
            build_index(self.catalog, bad)


if __name__ == '__main__':
    unittest.main()
