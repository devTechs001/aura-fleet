"""Synthetic offline acquisition/provenance contracts; no real OSM payload in Git."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from acquire_nairobi_landmarks import supplement, verified, fetch_sources

class LandmarkSourcesTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
        self.world={'geo':{'referenceLat':0,'referenceLon':0},'environment':{'sourceBuildings':[]},'lanes':[{'id':0,'next':[]}]}
        self.data={'osm3s':{'timestamp_osm_base':'2026-10-25T14:30:06Z'},'elements':[
            {'type':'way','id':10,'nodes':[1,2,3,4,1],'geometry':[{'lat':a,'lon':b} for a,b in [(0,0),(0,.0001),(.0001,.0001),(.0001,0),(0,0)]],
             'tags':{'building':'yes','name':'Synthetic fixture','building:levels':'21'}}]}
        self.save()
    def save(self):
        raw=json.dumps(self.data).encode();(self.root/'fixture.json').write_bytes(raw)
        self.spec={'filename':'fixture.json','sha256':hashlib.sha256(raw).hexdigest(),'wayIds':[10],'url':'https://example.invalid/pinned-fixture','apiUrl':'https://example.invalid/not-fetched'}
        self.manifest=self.root/'manifest.json';self.manifest.write_text(json.dumps({'files':[self.spec],'attribution':'synthetic fixture','dataLicense':'synthetic-test'}))
    def test_exact_projected_ring_and_provenance_no_graph_mutation(self):
        before=copy.deepcopy(self.world);buildings,sources=supplement(self.world,self.manifest,self.root)
        self.assertEqual(before,self.world);self.assertEqual(len(buildings),1)
        self.assertAlmostEqual(buildings[0]['heightM'],67.2);self.assertEqual(len(buildings[0]['footprint']),4)
        self.assertEqual(buildings[0]['heightStatus'],'inferred-3.2m-per-source-level')
        self.assertEqual(sources[0]['scope'],'allowlisted-buildings-only-no-roads')
        self.assertEqual(buildings[0]['source']['sha256'],self.spec['sha256'])
    def test_checksum_missing_and_duplicate_fail_closed(self):
        with self.assertRaisesRegex(ValueError,'SHA-256'):verified(b'bad',self.spec)
        self.world['environment']['sourceBuildings']=[{'sourceId':'way/10'}]
        with self.assertRaisesRegex(ValueError,'duplicate'):supplement(self.world,self.manifest,self.root)
        (self.root/'fixture.json').unlink()
        with self.assertRaisesRegex(ValueError,'missing'):supplement(self.world,self.manifest,self.root)
    def test_invalid_geometry_never_becomes_a_chord(self):
        for mutate in [lambda e:e['geometry'].pop(),lambda e:e['nodes'].__setitem__(-1,999),lambda e:e['tags'].__setitem__('min_height','5'),lambda e:e['geometry'][0].__setitem__('lon',float('nan'))]:
            original=copy.deepcopy(self.data);mutate(self.data['elements'][0]);self.save()
            with self.assertRaises(ValueError):supplement(self.world,self.manifest,self.root)
            self.data=original
    def test_bad_fetch_leaves_existing_input_unchanged(self):
        before=(self.root/'fixture.json').read_bytes()
        class Response:
            def __enter__(self):return self
            def __exit__(self,*args):pass
            def read(self,*args):return b'tampered'
        with patch('urllib.request.urlopen',return_value=Response()):
            with self.assertRaises(ValueError):fetch_sources(self.manifest,self.root)
        self.assertEqual(before,(self.root/'fixture.json').read_bytes())
    def test_non_allowlisted_content_is_not_imported(self):
        self.data['elements'].append({'type':'way','id':99,'tags':{'highway':'primary','name':'Not a road source'}});self.save()
        buildings,_=supplement(self.world,self.manifest,self.root);self.assertEqual(len(buildings),1)

if __name__=='__main__':unittest.main()
