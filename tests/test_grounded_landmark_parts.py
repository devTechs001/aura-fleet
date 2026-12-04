"""Synthetic, offline source-part admission tests. No real map payload."""
import copy
from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from nairobi_presentation import grounded_landmark_parts

class GroundedLandmarkPartsTests(unittest.TestCase):
    def setUp(self):
        self.world={'geo':{'referenceLat':0,'referenceLon':0,'source':{'url':'https://example.invalid/synthetic','date':None}},'environment':{'sourceBuildings':[]},'lanes':[{'id':0}]}
        self.raw={'nodes':{str(i+1):{'lat':lat,'lon':lon} for i,(lat,lon) in enumerate([(0,0),(0,.0002),(.0002,.0002),(.0002,0)])},'ways':[{'id':'100','nodes':['1','2','3','4','1'],'tags':{'building:part':'yes','height':'80','building:levels':'22'}}]}
        self.brief={'landmarks':[{'sourceId':'way/100','sourceGeometry':'grounded-building-part','name':'Synthetic part'}]}
    def admit(self):return grounded_landmark_parts(self.world,self.raw,self.brief)
    def test_explicit_admission_keeps_geometry_tags_height_and_world_unchanged(self):
        before=copy.deepcopy((self.world,self.raw));a=self.admit();self.assertEqual((self.world,self.raw),before);self.assertEqual(len(a),1);self.assertEqual(a[0]['heightM'],80);self.assertEqual(a[0]['source']['tags'],self.raw['ways'][0]['tags']);self.assertEqual(a[0]['source']['scope'],'allowlisted-grounded-landmark-part');self.assertEqual(len(a[0]['footprint']),4)
        self.brief['landmarks'][0].pop('sourceGeometry');self.assertEqual(self.admit(),[])
    def test_missing_elevated_untagged_height_and_invalid_ring_fail_closed(self):
        original=copy.deepcopy(self.raw)
        for change in [lambda r:r['nodes'].pop('2'),lambda r:r['ways'][0]['tags'].__setitem__('min_height','5'),lambda r:r['ways'][0]['tags'].__setitem__('layer','1'),lambda r:r['ways'][0]['tags'].pop('height'),lambda r:r['ways'][0]['tags'].__setitem__('height','0'),lambda r:r['ways'][0]['nodes'].pop()]:
            self.raw=copy.deepcopy(original);change(self.raw)
            with self.assertRaises(ValueError):self.admit()
    def test_duplicate_and_overlap_fail_closed(self):
        a=self.admit()[0];self.world['environment']['sourceBuildings']=[a]
        with self.assertRaisesRegex(ValueError,'Duplicate'):self.admit()
        self.world['environment']['sourceBuildings']=[{**a,'sourceId':'synthetic:other'}]
        with self.assertRaisesRegex(ValueError,'overlaps'):self.admit()
    def test_crossing_edges_without_contained_vertices_are_rejected(self):
        self.world['environment']['sourceBuildings']=[{'sourceId':'synthetic:cross','footprint':[[-10,8],[35,8],[35,14],[-10,14]]}]
        with self.assertRaisesRegex(ValueError,'overlaps'):self.admit()

if __name__=='__main__':unittest.main()
