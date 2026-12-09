"""Synthetic source furniture: never ship invented locations in a city pack."""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from build_source_furnishings import build_index,stage_furnishings
from build_county_models import build
from osm_disk_catalog import build_catalog
from partition_osm_cells import file_digest


class SourceFurnishingsTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);root=Path(self.tmp.name)
        kinds=[('amenity','bench'),('amenity','waste_basket'),('highway','bus_stop'),('highway','crossing'),('amenity','drinking_water'),('amenity','bench')]
        nodes=''.join(f'<node id="{i}" lat="{i*.0001}" lon="36"><tag k="{key}" v="{kind}"/>'+('<tag k="bridge" v="yes"/>' if i==6 else '')+'</node>' for i,(key,kind) in enumerate(kinds,1))
        raw=('<osm version="0.6">'+nodes+'<way id="100"><nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="4"/><nd ref="5"/><nd ref="6"/><tag k="highway" v="footway"/></way></osm>').encode()
        source=root/'map.gz';source.write_bytes(gzip.compress(raw));self.catalog=root/'source.sqlite'
        self.receipt={'id':'eldoret-bbbike-xml','format':'osm-xml-gzip','commit':'synthetic-pin','compressedSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'inputBytes':source.stat().st_size,'originLatLon':[0,36]}
        report=build_catalog(source,self.catalog,self.receipt);self.receipt.update(xmlSha256=report['source']['sha256'],expectedCounts=report['source']['counts'],validation={'diskCatalog':{'catalogFile':report['catalogFile']}})
        vendor=root/'vendor';vendor.mkdir();(vendor/'package.json').write_text('{"name":"three","version":"0.180.0"}')
        for name in ('build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js','LICENSE'):
            path=vendor/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_text('synthetic vendor')
        self.output=root/'models';self.manifest,_=build(self.catalog,self.output,self.receipt,vendor)
        self.receipt['sourcePreview']={'index.json':file_digest(self.output/'index.json')}

    def test_exact_source_positions_tags_and_nonphysical_forms(self):
        original=(self.output/'index.json').read_bytes();data=build_index(self.catalog,self.receipt,self.output)
        self.assertEqual(data['counts'],{'bench':2,'waste_basket':1,'bus_stop':1,'crossing':1,'drinking_water':1})
        self.assertEqual(data['manifestSha256'],hashlib.sha256(original).hexdigest())
        for i,r in enumerate(data['records'],1):
            self.assertEqual(r['sourceId'],f'node/{i}');self.assertEqual(r['anchorNodeId'],i)
            self.assertAlmostEqual(r['latLon'][0],i*.0001);self.assertEqual(r['latLon'][1],36)
            self.assertEqual(r['renderStatus'],'illustrative-form' if i<=2 else 'reference-symbol')
            self.assertEqual(r['orientationStatus'],'illustrative-not-source-bearing');self.assertFalse(r['collision'])
        self.assertFalse(data['navigationReady']);self.assertFalse(data['constructionReady'])
        stage_furnishings(self.catalog,self.receipt,self.output);first=(self.output/'source_furnishings.json').read_bytes();stage_furnishings(self.catalog,self.receipt,self.output)
        self.assertEqual(first,(self.output/'source_furnishings.json').read_bytes());self.assertEqual(original,(self.output/'index.json').read_bytes())

    def test_manifest_and_catalog_changes_are_rejected(self):
        original=(self.output/'index.json').read_bytes();(self.output/'index.json').write_bytes(original+b' ')
        with self.assertRaisesRegex(ValueError,'pinned manifest'):build_index(self.catalog,self.receipt,self.output)
        (self.output/'index.json').write_bytes(original)
        nairobi_style_pin={**self.receipt,'sourcePreview':{'manifestFile':file_digest(self.output/'index.json')}}
        self.assertEqual(build_index(self.catalog,nairobi_style_pin,self.output)['counts']['bench'],2)
        bad_manifest_file={**self.receipt,'sourcePreview':{'manifestFile':{'sha256':'wrong','bytes':0}}}
        with self.assertRaisesRegex(ValueError,'pinned manifest'):build_index(self.catalog,bad_manifest_file,self.output)
        with self.catalog.open('ab') as stream:stream.write(b'tamper')
        with self.assertRaisesRegex(ValueError,'catalog checksum'):build_index(self.catalog,self.receipt,self.output)


if __name__=='__main__':unittest.main()
