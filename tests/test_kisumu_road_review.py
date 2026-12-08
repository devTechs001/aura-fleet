import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from build_nakuru_road_review import build_review
from build_source_road_construction import build_index
from osm_disk_catalog import build_catalog
from partition_osm_cells import file_digest
from test_osm_disk_catalog import XML


class KisumuRoadReviewTests(unittest.TestCase):
    def test_exact_source_anchors_construction_index_and_fail_closed_identity(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            extra=b'''<way id="2001"><nd ref="1"/><nd ref="2"/><tag k="highway" v="construction"/><tag k="construction" v="primary"/><tag k="bridge" v="yes"/><tag k="layer" v="1"/><tag k="name" v="Kisumu-Busia Road"/></way>
<way id="2002"><nd ref="2"/><nd ref="3"/><tag k="highway" v="construction"/><tag k="construction" v="primary"/><tag k="name" v="Kisumu-Busia Road"/></way>'''
            path=root/'map.gz';path.write_bytes(gzip.compress(XML.replace(b'</osm>',extra+b'</osm>')))
            receipt={'id':'kisumu-bbbike-xml','format':'osm-xml-gzip','commit':'synthetic-fixture','compressedSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'inputBytes':path.stat().st_size,'originLatLon':[-0.0917,34.768]}
            catalog=root/'source.sqlite';report=build_catalog(path,catalog,receipt)
            receipt.update(xmlSha256=report['source']['sha256'],expectedCounts=report['source']['counts'],validation={'diskCatalog':{'catalogFile':report['catalogFile']}})
            before=file_digest(catalog)
            result=build_review(catalog,receipt,city='kisumu')
            self.assertEqual(result['kind'],'kisumu-source-road-grade-review')
            self.assertEqual(result['counts'],{'deferredRoadWays':1,'constructionTaggedRoadWays':2})
            record=result['records'][0]
            self.assertEqual(record['sourceId'],'way/2001')
            self.assertEqual(record['nodeIds'],[1,2]);self.assertEqual(record['anchorNodeId'],2)
            self.assertEqual(record['name'],'Kisumu-Busia Road')
            self.assertEqual(record['renderStatus'],'grade-deferred-camera-only')
            c_index=build_index(catalog,receipt,city='kisumu')
            self.assertEqual(c_index['counts'],{'sourceTaggedWays':2,'eligibleFlatReviewWays':1,'gradeDeferredWays':1})
            self.assertEqual([r['renderStatus'] for r in c_index['records']],['grade-deferred-camera-only','eligible-source-fragment-review-only'])
            self.assertEqual(file_digest(catalog),before)
            for key in ('geometryAdded','constructionReady','navigationReady'):
                self.assertFalse(result[key])
                self.assertFalse(c_index[key])
            with self.assertRaisesRegex(ValueError,'Nakuru source identity'):build_review(catalog,receipt)
            with self.assertRaisesRegex(ValueError,'Kisumu source identity'):build_review(catalog,{**receipt,'id':'eldoret-bbbike-xml'},city='kisumu')
            with self.assertRaisesRegex(ValueError,'Kisumu source identity'):build_index(catalog,{**receipt,'id':'eldoret-bbbike-xml'},city='kisumu')
            bad=json.loads(json.dumps(receipt));bad['validation']['diskCatalog']['catalogFile']['sha256']='0'*64
            with self.assertRaisesRegex(ValueError,'checksum'):build_review(catalog,bad,city='kisumu')


if __name__=='__main__':unittest.main()
