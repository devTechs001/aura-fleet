import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from build_nakuru_road_review import build_review
from osm_disk_catalog import build_catalog
from partition_osm_cells import file_digest
from test_osm_disk_catalog import XML


class EldoretRoadReviewTests(unittest.TestCase):
    def test_exact_source_anchors_tags_and_fail_closed_identity(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            extra=b'''<way id="1001"><nd ref="1"/><nd ref="2"/><tag k="highway" v="primary"/><tag k="bridge" v="yes"/><tag k="name" v="Source name"/></way>
<way id="1002"><nd ref="2"/><nd ref="3"/><tag k="highway" v="construction"/><tag k="construction" v="residential"/></way>'''
            path=root/'map.gz';path.write_bytes(gzip.compress(XML.replace(b'</osm>',extra+b'</osm>')))
            receipt={'id':'eldoret-bbbike-xml','format':'osm-xml-gzip','commit':'synthetic-fixture','compressedSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'inputBytes':path.stat().st_size,'originLatLon':[0,36]}
            catalog=root/'source.sqlite';report=build_catalog(path,catalog,receipt)
            receipt.update(xmlSha256=report['source']['sha256'],expectedCounts=report['source']['counts'],validation={'diskCatalog':{'catalogFile':report['catalogFile']}})
            before=file_digest(catalog)
            result=build_review(catalog,receipt,city='eldoret')
            self.assertEqual(result['kind'],'eldoret-source-road-grade-review')
            self.assertEqual(result['counts'],{'deferredRoadWays':1,'constructionTaggedRoadWays':1})
            record=result['records'][0]
            self.assertEqual(record['sourceId'],'way/1001')
            self.assertEqual(record['nodeIds'],[1,2]);self.assertEqual(record['anchorNodeId'],2)
            self.assertEqual(record['name'],'Source name')
            self.assertEqual(record['renderStatus'],'grade-deferred-camera-only')
            self.assertEqual(file_digest(catalog),before)
            for key in ('geometryAdded','constructionReady','navigationReady'):self.assertFalse(result[key])
            with self.assertRaisesRegex(ValueError,'Nakuru source identity'):build_review(catalog,receipt)
            with self.assertRaisesRegex(ValueError,'Eldoret source identity'):build_review(catalog,{**receipt,'id':'nakuru-bbbike-xml'},city='eldoret')
            bad=json.loads(json.dumps(receipt));bad['validation']['diskCatalog']['catalogFile']['sha256']='0'*64
            with self.assertRaisesRegex(ValueError,'checksum'):build_review(catalog,bad,city='eldoret')


if __name__=='__main__':unittest.main()
