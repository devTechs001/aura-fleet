"""Disk ingestion retains source semantics without weakening runtime budgets."""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from import_osm_world import read_osm
from osm_disk_catalog import build_catalog, connect_readonly

XML = b'''<osm version="0.6"><bounds minlat="0" minlon="36" maxlat=".5" maxlon="36.5"/>
<node id="1" lat="0" lon="36"><tag k="name" v="caf&#233; &amp; source"/></node>
<node id="2" lat="0" lon="36.01"/><node id="3" lat=".01" lon="36.01"/>
<node id="4" lat=".01" lon="36"/><node id="5" lat=".7" lon="36"/>
<way id="10"><nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="4"/><nd ref="1"/><tag k="building" v="yes"/></way>
<way id="11"><nd ref="2"/><nd ref="3"/><tag k="highway" v="service"/></way>
<relation id="20"><member type="way" ref="10" role="outer"/><member type="way" ref="999" role="inner"/><tag k="type" v="multipolygon"/></relation>
</osm>'''


class DiskCatalogTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)

    def source(self,xml=XML):
        p=self.root/'source.osm.gz';p.write_bytes(gzip.compress(xml))
        receipt={'id':'synthetic-bbbike-xml','format':'osm-xml-gzip','compressedSha256':hashlib.sha256(p.read_bytes()).hexdigest(),
                 'inputBytes':p.stat().st_size,'originLatLon':[0,36]}
        return p,receipt

    def test_semantic_parity_and_independent_sql_counts(self):
        p,r=self.source();provenance,nodes,ways,relations=read_osm(p)
        r.update(xmlSha256=provenance['sha256'],expectedCounts=provenance['counts'])
        result=build_catalog(p,self.root/'source.sqlite',r)
        self.assertEqual(result['source'],provenance)
        self.assertEqual(result['stats']['missingWayNodeReferences'],0)
        self.assertEqual(result['stats']['sourceEdges'],5)
        self.assertEqual(result['stats']['nodesBeyond30km'],1)
        self.assertEqual(result['stats']['unresolvedMembersByRelationType'],{'multipolygon':1})
        self.assertFalse(result['navigationReady'])
        conn=connect_readonly(self.root/'source.sqlite')
        try:
            actual={ident:{'lat':lat,'lon':lon,'tags':json.loads(tags)} for ident,lat,lon,tags in conn.execute('SELECT id,lat,lon,tags FROM nodes')}
            self.assertEqual(actual,nodes)
            self.assertEqual({ident:{'id':ident,'refs':json.loads(refs),'tags':json.loads(tags)} for ident,refs,tags in conn.execute('SELECT id,refs,tags FROM ways')},ways)
            self.assertEqual([{'id':i,'members':json.loads(m),'tags':json.loads(t)} for i,m,t in conn.execute('SELECT id,members,tags FROM relations')],relations)
        finally:conn.close()
        with self.assertRaisesRegex(ValueError,'output exists'):
            build_catalog(p,self.root/'source.sqlite',r)
        # Concatenated gzip members must retain the same full XML semantics.
        joined=self.root/'joined.gz';joined.write_bytes(gzip.compress(XML[:200])+gzip.compress(XML[200:]))
        joined_receipt={**r,'compressedSha256':hashlib.sha256(joined.read_bytes()).hexdigest(),'inputBytes':joined.stat().st_size}
        other=build_catalog(joined,self.root/'joined.sqlite',joined_receipt)
        self.assertEqual(other['source']['sha256'],result['source']['sha256'])
        with patch('osm_disk_catalog.os.rename',side_effect=OSError('injected publish failure')):
            with self.assertRaisesRegex(OSError,'injected'):build_catalog(p,self.root/'unpublished.sqlite',r)
        self.assertFalse((self.root/'unpublished.sqlite').exists())
        self.assertEqual(list(self.root.glob('.unpublished.sqlite.*')),[])


    def test_security_budgets_duplicates_and_missing_nodes_reject_atomically(self):
        cases=[(XML.replace(b'<node id="2"',b'<node id="1"'),'duplicate'),
               (XML.replace(b'<nd ref="2"/>',b'<nd ref="999"/>'),'missing nodes'),
               (b'<!DOCTYPE osm [<!ENTITY x "oops">]>'+XML,'DTDs'),
               (('<?xml version="1.0" encoding="UTF-16"?><!DOCTYPE osm [<!ENTITY x "oops">]>'+XML.decode()).encode('utf-16'),'DTDs'),
               (b'<osm>'+b'<x>'*65+b'</x>'*65+b'</osm>','depth'),
               (XML.replace(b'<tag k="building" v="yes"/>',b'<tag k="b" v="x"/>'*1025),'tag budget'),
               (XML.replace(b'lat="0"',b'lat="NaN"',1),'finite')]
        for data,message in cases:
            with self.subTest(message=message):
                p,r=self.source(data)
                with self.assertRaisesRegex(ValueError,message):build_catalog(p,self.root/'bad.sqlite',r)
                self.assertFalse((self.root/'bad.sqlite').exists())
                self.assertEqual(list(self.root.glob('.bad.sqlite.*')),[])
        p,r=self.source()
        for budget in ({'xmlBytes':100},{'records':2},{'references':1},{'elements':5}):
            with self.subTest(budget=budget):
                with self.assertRaisesRegex(ValueError,'budget'):build_catalog(p,self.root/'bad.sqlite',r,limits=budget)
                self.assertFalse((self.root/'bad.sqlite').exists())
        with self.assertRaisesRegex(ValueError,'only lower'):
            build_catalog(p,self.root/'bad.sqlite',r,limits={'records':99_000_000})

    def test_pins_and_truncated_gzip_never_publish(self):
        p,r=self.source();r['xmlSha256']='bad'
        with self.assertRaisesRegex(ValueError,'receipt mismatch'):build_catalog(p,self.root/'bad.sqlite',r)
        p,r=self.source();p.write_bytes(p.read_bytes()[:-6]);r.update(inputBytes=p.stat().st_size,compressedSha256=hashlib.sha256(p.read_bytes()).hexdigest())
        with self.assertRaisesRegex(ValueError,'invalid gzip'):build_catalog(p,self.root/'bad.sqlite',r)
        self.assertFalse((self.root/'bad.sqlite').exists())
        self.assertEqual(list(self.root.glob('.bad.sqlite.*')),[])


if __name__=='__main__':unittest.main()
