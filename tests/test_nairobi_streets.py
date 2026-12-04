"""Synthetic source fixtures; no downloads, real-world coordinates or current-condition claims."""
import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from import_osm_world import LocalFrame
from nairobi_streets import compile_streets


class StreetPresentationTests(unittest.TestCase):
    def inputs(self):
        world={'lanes':[{'width':7,'points':[[0,0],[150,0]],'source':{'wayId':123,'tags':{'lit':'yes','surface':'asphalt'}}}],
               'environment':{'sourceBuildings':[]}}
        raw={'nodes':{},'ways':[]}
        paths=[{'sourceId':'synthetic:footway','points':[[0,7],[150,7]],'area':False}]
        return world,raw,paths

    def test_artistic_positions_bound_to_source_paths_and_lit_streets(self):
        w,r,p=self.inputs();before=copy.deepcopy((w,r,p))
        a=compile_streets(w,r,p,LocalFrame(0,0))
        self.assertEqual((w,r,p),before)
        self.assertEqual(a,compile_streets(w,r,p,LocalFrame(0,0)))
        self.assertGreater(len(a['fixtures']),2)
        for f in a['fixtures']:
            self.assertIsNone(f['sourceId'])
            self.assertEqual(f['position'][1],7)
            self.assertEqual(f['footwaySourceId'],'synthetic:footway')
            self.assertEqual(f['litRoadWayId'],123)
            self.assertEqual(f['positionStatus'],'artistic-on-source-footway')

    def test_absent_lit_tag_or_unverified_elevation_never_generates_poles(self):
        for tag,value in [('lit','no'),('lit','unknown'),('layer','1'),('bridge','yes'),('tunnel','yes'),('access','private')]:
            w,r,p=self.inputs();w['lanes'][0]['source']['tags'][tag]=value
            self.assertEqual(compile_streets(w,r,p,LocalFrame(0,0))['fixtures'],[])

    def test_no_pole_in_building_or_carriageway(self):
        w,r,p=self.inputs();w['environment']['sourceBuildings']=[{'sourceId':'way/12','footprint':[[-1,5],[160,5],[160,9],[-1,9]]}]
        self.assertEqual(compile_streets(w,r,p,LocalFrame(0,0))['fixtures'],[])
        w,r,p=self.inputs();p[0]['points']=[[0,2],[150,2]]
        self.assertEqual(compile_streets(w,r,p,LocalFrame(0,0))['fixtures'],[])

    def test_mapped_node_position_preserved_not_shifted_to_footway(self):
        w,r,p=self.inputs();r['nodes']={'4':{'lat':0.0001,'lon':0,'tags':{'highway':'street_lamp','height':'8'}}}
        a=compile_streets(w,r,p,LocalFrame(0,0));f=a['fixtures'][0]
        self.assertEqual(f['sourceId'],'node/4')
        self.assertEqual(f['position'],list(LocalFrame(0,0).project(0.0001,0)))
        self.assertEqual(f['heightM'],8)
        self.assertEqual(f['positionStatus'],'source-node-unverified')
        r['nodes']['4']['tags']['layer']='1'
        self.assertTrue(all(f['sourceId'] is None for f in compile_streets(w,r,p,LocalFrame(0,0))['fixtures']))
