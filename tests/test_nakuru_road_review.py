import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from build_nakuru_road_review import build_review
from osm_disk_catalog import build_catalog
from partition_osm_cells import file_digest
from test_osm_disk_catalog import XML


class NakuruRoadReviewTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
        extra=b'''<way id="101"><nd ref="1"/><nd ref="2"/><tag k="highway" v="trunk"/><tag k="bridge" v="yes"/><tag k="layer" v="1"/><tag k="name" v="Exact bridge name"/><tag k="note" v="unverified historic note"/></way>
<way id="102"><nd ref="2"/><nd ref="3"/><tag k="highway" v="residential"/><tag k="tunnel" v="yes"/></way>
<way id="103"><nd ref="2"/><nd ref="3"/><tag k="highway" v="construction"/><tag k="construction" v="residential"/></way>
<way id="104"><nd ref="2"/><nd ref="3"/><tag k="building" v="construction"/><tag k="layer" v="1"/></way>'''
        path=self.root/'map.gz';path.write_bytes(gzip.compress(XML.replace(b'</osm>',extra+b'</osm>')))
        self.receipt={'id':'nakuru-bbbike-xml','format':'osm-xml-gzip','commit':'synthetic-fixture','compressedSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'inputBytes':path.stat().st_size,'originLatLon':[0,36]}
        self.catalog=self.root/'source.sqlite';report=build_catalog(path,self.catalog,self.receipt)
        self.receipt.update(xmlSha256=report['source']['sha256'],expectedCounts=report['source']['counts'],validation={'diskCatalog':{'catalogFile':report['catalogFile']}})

    def test_exact_nodes_tags_grade_counts_and_no_catalog_mutation(self):
        before=file_digest(self.catalog)
        data=build_review(self.catalog,self.receipt)
        self.assertEqual(data['counts'],{'deferredRoadWays':2,'constructionTaggedRoadWays':1})
        self.assertEqual([r['sourceId'] for r in data['records']],['way/101','way/102'])
        first=data['records'][0]
        self.assertEqual(first['nodeIds'],[1,2])
        self.assertEqual(first['anchorNodeId'],2)
        self.assertEqual(first['name'],'Exact bridge name')
        self.assertEqual(first['tags']['note'],'unverified historic note')
        self.assertEqual(first['renderStatus'],'grade-deferred-camera-only')
        self.assertEqual(first['anchorStatus'],'retained-middle-source-node-camera-only')
        self.assertIsNone(data['snapshotDate'])
        self.assertEqual(data['sourceReceipt']['xmlSha256'],self.receipt['xmlSha256'])
        self.assertEqual(file_digest(self.catalog),before)
        for key in ('navigationReady','constructionReady','geometryAdded'):self.assertFalse(data[key])

    def test_other_city_and_corrupt_catalog_pin_fail_closed(self):
        bad={**self.receipt,'id':'nairobi-upload-xml'}
        with self.assertRaisesRegex(ValueError,'Nakuru source identity'):build_review(self.catalog,bad)
        bad=json.loads(json.dumps(self.receipt));bad['validation']['diskCatalog']['catalogFile']['sha256']='0'*64
        with self.assertRaisesRegex(ValueError,'checksum'):build_review(self.catalog,bad)


if __name__=='__main__':unittest.main()
