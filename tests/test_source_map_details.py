"""Explicitly synthetic disk-map details: no city geometry is fabricated."""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from osm_disk_catalog import build_catalog
from build_county_models import build,verify_models
from partition_osm_cells import file_digest
from test_osm_disk_catalog import XML


class SourceMapDetailsTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
        extra=b'''<node id="6" lat=".001" lon="36.001"><tag k="natural" v="tree"/></node>
<node id="7" lat=".002" lon="36.002"><tag k="barrier" v="gate"/></node>
<node id="8" lat=".003" lon="36.003"><tag k="place" v="suburb"/><tag k="name" v="Synthetic source place"/></node>
<way id="30"><nd ref="1"/><nd ref="2"/><tag k="barrier" v="fence"/></way>
<way id="31"><nd ref="2"/><nd ref="3"/><tag k="waterway" v="drain"/></way>
<way id="32"><nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="4"/><nd ref="1"/><tag k="leisure" v="park"/></way>
<way id="33"><nd ref="1"/><nd ref="2"/><tag k="natural" v="water"/></way>
<way id="34"><nd ref="1"/><nd ref="2"/><tag k="waterway" v="stream"/><tag k="tunnel" v="yes"/></way>'''
        p=self.root/'map.gz';p.write_bytes(gzip.compress(XML.replace(b'</osm>',extra+b'</osm>')))
        self.receipt={'id':'nairobi-upload-xml','format':'osm-xml-gzip','compressedSha256':hashlib.sha256(p.read_bytes()).hexdigest(),'inputBytes':p.stat().st_size,'originLatLon':[0,36]}
        self.catalog=self.root/'source.sqlite';report=build_catalog(p,self.catalog,self.receipt)
        self.receipt.update(xmlSha256=report['source']['sha256'],expectedCounts=report['source']['counts'],validation={'diskCatalog':{'catalogFile':report['catalogFile']}})
        vendor=self.root/'vendor';vendor.mkdir();(vendor/'package.json').write_text('{"name":"three","version":"0.180.0"}')
        for name in ('build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js','LICENSE'):
            path=vendor/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_text('synthetic vendor')
        self.output=self.root/'models';self.manifest,self.verification=build(self.catalog,self.output,self.receipt,vendor)

    def test_exact_details_whole_coverage_and_explicit_deferrals(self):
        self.assertEqual(self.manifest['sourceDetails']['rendered'],{'tree':1,'opening':1,'place':1,'boundary':1,'waterway':1,'green':1})
        self.assertEqual(self.manifest['sourceDetails']['deferred'],{'detail-polygon-not-simple-closed-ring':1,'detail-grade-unresolved':1})
        self.assertEqual(self.manifest['places'][0]['sourceId'],'node/8')
        self.assertEqual(self.verification['sourceDetails'],self.manifest['sourceDetails']['rendered'])
        self.assertTrue(self.verification['mappedPlaceIndexChecked'])
        self.assertTrue(self.verification['buildingFocusIndexChecked'])
        self.assertFalse(self.manifest['navigationReady'])

    def test_rehashed_source_detail_modification_is_rejected(self):
        summary=next(t for t in self.manifest['tiles'] if t['details'])
        path=self.output/summary['file'];tile=json.loads(path.read_text());tile['details'][0]['points'][0][0]+=.25
        path.write_text(json.dumps(tile));summary.update(file_digest(path));(self.output/'index.json').write_text(json.dumps(self.manifest))
        with self.assertRaisesRegex(ValueError,'exact source detail'):
            verify_models(self.output,self.catalog,self.receipt)

    def test_source_detail_and_place_indexes_cannot_be_deleted_or_shifted(self):
        self.manifest['places'][0]['latLon'][0]+=.01
        (self.output/'index.json').write_text(json.dumps(self.manifest))
        with self.assertRaisesRegex(ValueError,'mapped place identity/position'):
            verify_models(self.output,self.catalog,self.receipt)
        del self.manifest['sourceDetails']
        (self.output/'index.json').write_text(json.dumps(self.manifest))
        with self.assertRaisesRegex(ValueError,'Nairobi source details missing'):
            verify_models(self.output,self.catalog,self.receipt)

    def test_relabeled_pack_is_rejected(self):
        self.manifest['city']['id']='kakamega';(self.output/'index.json').write_text(json.dumps(self.manifest))
        with self.assertRaisesRegex(ValueError,'identity/frame/readiness'):
            verify_models(self.output,self.catalog,self.receipt)


if __name__=='__main__':unittest.main()
