"""Disk county compilation conserves whole rings and every eligible road edge."""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from osm_disk_catalog import build_catalog
import build_county_models as county
from partition_osm_cells import file_digest
from test_osm_disk_catalog import XML


class CountyModelTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
        xml=XML.replace(b'</osm>',b'<way id="12"><nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="4"/><nd ref="1"/><tag k="building" v="yes"/></way></osm>')
        p=self.root/'map.gz';p.write_bytes(gzip.compress(xml))
        self.receipt={'id':'kakamega-bbbike-xml','format':'osm-xml-gzip','compressedSha256':hashlib.sha256(p.read_bytes()).hexdigest(),'inputBytes':p.stat().st_size,'originLatLon':[0,36]}
        self.catalog=self.root/'source.sqlite';report=build_catalog(p,self.catalog,self.receipt)
        self.receipt.update(xmlSha256=report['source']['sha256'],expectedCounts=report['source']['counts'],validation={'diskCatalog':{'catalogFile':report['catalogFile']}})
        self.vendor=self.root/'vendor';self.vendor.mkdir()
        (self.vendor/'package.json').write_text('{"name":"three","version":"0.180.0"}')
        for name in ('build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js','LICENSE'):
            path=self.vendor/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_text('synthetic test vendor')

    def build(self):return county.build(self.catalog,self.root/'models',self.receipt,self.vendor)

    def test_whole_source_models_deferrals_and_serialized_verification(self):
        manifest,verified=self.build()
        self.assertEqual(manifest['buildingModels'],1)
        self.assertEqual(manifest['buildingOmissions'],{'relation-member-needs-polygon-assembly':1})
        self.assertEqual(manifest['renderedRoadEdges'],1)
        self.assertTrue(verified['allSerializedModelsChecked'])
        self.assertEqual(manifest['cellSizeM'],2000)
        self.assertEqual(manifest['sourceFrameOriginLatLon'],[0,36])
        self.assertFalse(manifest['navigationReady'])
        self.assertTrue((self.root/'models/verification.json').exists())
        self.assertFalse((self.root/'models/scratch.sqlite').exists())
        with self.assertRaisesRegex(ValueError,'output exists'):self.build()

    def test_nairobi_receipt_is_explicit_and_other_identities_rejected(self):
        self.receipt['id']='nairobi-upload-xml'
        manifest,verified=self.build()
        self.assertEqual(manifest['city']['id'],'nairobi')
        self.assertEqual(manifest['sourceReceipt']['id'],'nairobi-upload-xml')
        self.assertIn('sourceDetails',manifest)
        self.assertEqual(verified['sourceDetails'],{})
        self.receipt['id']='nairobi-bbbike-xml'
        with self.assertRaisesRegex(ValueError,'unsupported source receipt identity'):
            county.verify_models(self.root/'models',self.catalog,self.receipt)

    def test_nakuru_source_profile_has_full_detail_and_tag_conservation(self):
        self.receipt['id']='nakuru-bbbike-xml'
        self.receipt['coverageSummary']='Pinned city-area extract, not a county boundary'
        manifest,verified=self.build()
        self.assertEqual(manifest['city']['id'],'nakuru')
        self.assertEqual(manifest['sourceReceipt']['coverageSummary'],self.receipt['coverageSummary'])
        self.assertIn('sourceDetails',manifest)
        self.assertIn('buildingIndex',manifest)
        self.assertTrue(verified['mappedPlaceIndexChecked'])
        summary=next(t for t in manifest['tiles'] if t['buildings'])
        tile=json.loads((self.root/'models'/summary['file']).read_text())
        self.assertEqual(tile['buildings'][0]['tags'],{'building':'yes'})
        del manifest['sourceDetails']
        (self.root/'models/index.json').write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError,'source details missing'):
            county.verify_models(self.root/'models',self.catalog,self.receipt)

    def test_kisumu_source_profile_has_full_detail_and_tag_conservation(self):
        self.receipt['id']='kisumu-bbbike-xml'
        self.receipt['coverageSummary']='Whole supplied Kisumu city-area extract, not all Kisumu County'
        manifest,verified=self.build()
        self.assertEqual(manifest['city']['id'],'kisumu')
        self.assertEqual(manifest['sourceReceipt']['id'],'kisumu-bbbike-xml')
        self.assertIn('sourceDetails',manifest)
        self.assertIn('buildingIndex',manifest)
        self.assertTrue(verified['mappedPlaceIndexChecked'])

    def test_kakamega_source_profile_has_full_detail_and_tag_conservation(self):
        self.receipt['id']='kakamega-bbbike-xml'
        self.receipt['coverageSummary']='Whole supplied Kakamega bounding-box extract, not a surveyed county administrative boundary'
        manifest,verified=self.build()
        self.assertEqual(manifest['city']['id'],'kakamega')
        self.assertEqual(manifest['city']['name'],'Kakamega County')
        self.assertEqual(manifest['sourceReceipt']['id'],'kakamega-bbbike-xml')
        self.assertIn('sourceDetails',manifest)
        self.assertIn('buildingIndex',manifest)
        self.assertTrue(verified['mappedPlaceIndexChecked'])

    def test_rehashed_building_camera_index_cannot_shift_source_building(self):
        self.receipt['id']='nairobi-upload-xml'
        manifest,_=self.build()
        # Fixture has no name/height tag: it must not acquire a fabricated identity.
        self.assertEqual(manifest['buildingIndex'],[])
        manifest['buildingIndex']=[{'sourceId':'way/12','name':'Invented landmark'}]
        (self.root/'models/index.json').write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError,'source building focus index mismatch'):
            county.verify_models(self.root/'models',self.catalog,self.receipt)

    def test_nairobi_source_building_tags_cannot_be_silently_dropped(self):
        self.receipt['id']='nairobi-upload-xml'
        manifest,_=self.build()
        summary=next(t for t in manifest['tiles'] if t['buildings'])
        path=self.root/'models'/summary['file'];data=json.loads(path.read_text())
        del data['buildings'][0]['tags'];path.write_text(json.dumps(data));summary.update(file_digest(path))
        (self.root/'models/index.json').write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError,'whole source footprint'):
            county.verify_models(self.root/'models',self.catalog,self.receipt)

    def test_rehashed_geometry_corruption_rejected(self):
        manifest,_=self.build()
        summary=next(t for t in manifest['tiles'] if t['buildings'])
        path=self.root/'models'/summary['file'];data=json.loads(path.read_text())
        data['buildings'][0]['footprint'][0][0]+=.1;path.write_text(json.dumps(data));summary.update(file_digest(path))
        (self.root/'models/index.json').write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError,'whole source footprint'):
            county.verify_models(self.root/'models',self.catalog,self.receipt)

    def test_failure_cleans_staging_and_catalog_tampering_refused(self):
        before=file_digest(self.catalog)
        with patch.object(county,'verify_models',side_effect=ValueError('injected serialized failure')):
            with self.assertRaisesRegex(ValueError,'injected'):self.build()
        self.assertFalse((self.root/'models').exists())
        self.assertEqual(list(self.root.glob('.models.*')),[])
        self.assertEqual(file_digest(self.catalog),before)
        self.receipt['validation']['diskCatalog']['catalogFile']['sha256']='bad'
        with self.assertRaisesRegex(ValueError,'checksum mismatch'):self.build()


if __name__=='__main__':unittest.main()
