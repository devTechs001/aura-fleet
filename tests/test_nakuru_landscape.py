"""Synthetic source fixtures only; no geographic inventions are shipped as city data."""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from osm_disk_catalog import build_catalog
from build_county_models import build
from build_nakuru_landscape import build_index, stage_features


class NakuruLandscapeTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
        nodes=[];ways=[]
        # Independent straight roads: one eligible bump, unsupported type, bridge,
        # ambiguous membership, endpoint, and a tight bend respectively.
        types=['bump','rumble_strip','hump','table','bump','bump','no']
        for i,kind in enumerate(types):
            start=i*3+1;lat=i*.001
            for j in range(3):
                tags=f'<tag k="traffic_calming" v="{kind}"/>' if j==1 else ''
                if i==4 and j==0: tags='<tag k="traffic_calming" v="bump"/>'
                y=lat+(.0005 if i==5 and j==2 else 0)
                x=36+j*.0005 if not(i==5 and j==2) else 36.0005
                nodes.append(f'<node id="{start+j}" lat="{y}" lon="{x}">{tags}</node>')
            grade='<tag k="bridge" v="yes"/>' if i==2 else ''
            ways.append(f'<way id="{100+i}"><nd ref="{start}"/><nd ref="{start+1}"/><nd ref="{start+2}"/><tag k="highway" v="residential"/>{grade}</way>')
        ways.append('<way id="199"><nd ref="10"/><nd ref="11"/><nd ref="12"/><tag k="highway" v="service"/></way>')
        ways.append('<way id="200"><nd ref="1"/><nd ref="2"/><tag k="traffic_calming" v="table"/></way>')
        nodes.extend(['<node id="90" lat=".008" lon="36"><tag k="traffic_calming" v="yes"/></node>',
                      '<node id="91" lat=".008" lon="36.0001"><tag k="highway" v="street_lamp"/><tag k="height" v="1"/></node>',
                      '<node id="92" lat=".008" lon="36.0002"><tag k="natural" v="tree"/></node>'])
        ways.append('<way id="201"><nd ref="1"/><nd ref="2"/><nd ref="5"/><nd ref="4"/><nd ref="1"/><tag k="landuse" v="forest"/></way>')
        raw=('<osm version="0.6">'+''.join(nodes+ways)+'</osm>').encode()
        source=self.root/'map.gz';source.write_bytes(gzip.compress(raw))
        self.receipt={'id':'nakuru-bbbike-xml','commit':'synthetic-test-pin','format':'osm-xml-gzip','originLatLon':[0,36],
                      'compressedSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'inputBytes':source.stat().st_size}
        self.catalog=self.root/'catalog.sqlite';report=build_catalog(source,self.catalog,self.receipt)
        self.receipt.update(xmlSha256=report['source']['sha256'],expectedCounts=report['source']['counts'],validation={'diskCatalog':{'catalogFile':report['catalogFile']}})
        vendor=self.root/'vendor';vendor.mkdir();(vendor/'package.json').write_text('{"name":"three","version":"0.180.0"}')
        for name in ('build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js','LICENSE'):
            path=vendor/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_text('synthetic vendor')
        self.output=self.root/'models';build(self.catalog,self.output,self.receipt,vendor)

    def test_exact_coverage_conservative_forms_and_immutable_pack(self):
        before={p.name:p.read_bytes() for p in [self.output/'index.json',self.output/'verification.json']}
        data=build_index(self.catalog,self.receipt,self.output)
        records={r['sourceId']:r for r in data['records']}
        self.assertEqual(data['counts']['calming'],9)
        self.assertEqual(data['counts']['raisedCalming'],2) # independent eligible midpoints only
        self.assertEqual(data['counts']['forest'],1)
        self.assertEqual(data['counts']['lamp'],1)
        self.assertEqual(data['counts']['tree'],1)
        good=records['node/2'];self.assertEqual(good['latLon'],[0,36.0005]);self.assertEqual(good['form']['parentSourceId'],'way/100')
        self.assertEqual(good['form']['alignmentNodeIds'],[1,3]);self.assertEqual(good['form']['headingRad'],0)
        self.assertEqual(good['form']['dimensionStatus'],'illustrative-not-surveyed');self.assertFalse(good['form']['collision'])
        for ident in [5,8,11,13,17,90]:self.assertIsNone(records[f'node/{ident}']['form'])
        self.assertIsNone(records['way/200']['form']);self.assertEqual(records['way/200']['nodeIds'],[1,2])
        self.assertNotIn('node/20',records) # traffic_calming=no
        self.assertEqual(records['node/91']['tags']['height'],'1')
        self.assertEqual(records['way/201']['nodeIds'],[1,2,5,4,1])
        self.assertFalse(data['navigationReady']);self.assertFalse(data['constructionReady'])
        stage_features(self.catalog,self.receipt,self.output);first=(self.output/'landscape_features.json').read_bytes()
        stage_features(self.catalog,self.receipt,self.output);self.assertEqual(first,(self.output/'landscape_features.json').read_bytes())
        for name,raw in before.items():self.assertEqual((self.output/name).read_bytes(),raw)

    def test_wrong_identity_tile_bytes_and_catalog_rejected(self):
        with self.assertRaisesRegex(ValueError,'identity'):build_index(self.catalog,{**self.receipt,'id':'mombasa-mirror-json'},self.output)
        with self.assertRaisesRegex(ValueError,'identity'):build_index(self.catalog,{**self.receipt,'id':'nairobi-upload-xml'},self.output)
        bad_pin={**self.receipt,'sourcePreview':{'index.json':{'sha256':'wrong','bytes':0}}}
        with self.assertRaisesRegex(ValueError,'pinned manifest checksum'):build_index(self.catalog,bad_pin,self.output)
        bad_manifest_file={**self.receipt,'sourcePreview':{'manifestFile':{'sha256':'wrong','bytes':0}}}
        with self.assertRaisesRegex(ValueError,'pinned manifest checksum'):build_index(self.catalog,bad_manifest_file,self.output)
        manifest=json.loads((self.output/'index.json').read_text());path=self.output/manifest['tiles'][0]['file'];original=path.read_bytes();path.write_bytes(original+b' ')
        with self.assertRaisesRegex(ValueError,'tile checksum'):build_index(self.catalog,self.receipt,self.output)
        path.write_bytes(original)
        with self.catalog.open('ab') as stream:stream.write(b'tamper')
        with self.assertRaisesRegex(ValueError,'catalog checksum'):build_index(self.catalog,self.receipt,self.output)


if __name__=='__main__':unittest.main()
