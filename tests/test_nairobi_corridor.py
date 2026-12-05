"""Synthetic, offline checks: never use network or real map caches in CI."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from build_nairobi_corridor import compile_corridor


class CorridorTests(unittest.TestCase):
    def setUp(self):
        ring=[{'lat':-1.303,'lon':36.824},{'lat':-1.303,'lon':36.825},
              {'lat':-1.304,'lon':36.825},{'lat':-1.304,'lon':36.824},{'lat':-1.303,'lon':36.824}]
        self.building={'type':'way','id':1,'nodes':[1,2,3,4,1],'geometry':ring,'tags':{'building':'yes','building:levels':'10','name':'Fixture'}}
        stadium={**copy.deepcopy(self.building),'id':2,'tags':{'leisure':'stadium','name':'Nyayo National Stadium'}}
        self.raw={'osm3s':{'timestamp_osm_base':'2026-10-25T00:00:00Z'},'elements':[self.building,stadium]}
        self.road={'type':'FeatureCollection','features':[{'type':'Feature','properties':{'osm_id':'way/3','name':'Mombasa Road','highway':'trunk'},'geometry':{'type':'LineString','coordinates':[[36.85,-1.325],[36.86,-1.33]]}}]}
        self.plan={'buildingSource':{'filename':'fixture.json','url':'https://github.com/fixture/data'},'buildingWayIds':[1],'stadiumWayId':2,'roadWayIds':[3],
                   'purpose':'No joins','displayAssumptions':{'groundCarriagewayWidthM':9,'expresswayCarriagewayWidthM':9,'expresswayDeckTopM':8,'supportPitchM':40,'buildingStoreyM':3.2},
                   'anchors':[{'id':key,'lat':-1.325,'lon':36.85,'modelStatus':'Artistic reference'} for key in ['airtel','sameer','gm']]}
        self.source={'files':{},'repository':'fixture/data','commit':'fixture','originalOsmSnapshotDate':None,'attribution':'OSM','dataLicense':'ODbL','generationNote':'Lossy','limitations':['No layers']}

    def compile(self):
        b=json.dumps(self.raw).encode();r=json.dumps(self.road).encode()
        self.plan['buildingSource']['sha256']=hashlib.sha256(b).hexdigest()
        self.source['files']['roads_major.geojson']={'sha256':hashlib.sha256(r).hexdigest()}
        return compile_corridor(self.plan,b,r,self.source)

    def test_preserves_source_geometry_and_identity_separation(self):
        before=copy.deepcopy(self.raw);out=self.compile();b=out['buildings'][0]
        self.assertEqual(b['sourceGeometry'],self.building['geometry']);self.assertEqual(b['nodeIds'],self.building['nodes']);self.assertEqual(b['tags'],self.building['tags'])
        self.assertEqual(b['heightM'],32);self.assertEqual(len(b['footprint']),4)
        self.assertEqual(out['stadium']['sourceId'],'way/2');self.assertEqual(out['stadium']['name'],'Nyayo National Stadium')
        self.assertEqual(out['roads'][0]['sourceGeometry'],self.road['features'][0]['geometry']['coordinates'])
        self.assertEqual(self.raw,before)
        for k in ['mapPlacement','navigationReady','collision']:self.assertIs(out[k],False)
        for a in out['anchors']:self.assertIsNone(a['footprint']);self.assertIsNone(a['heightM'])
        self.assertNotIn('airtel',[b['sourceId'] for b in out['buildings']])
        b['sourceGeometry'][0]['lat']=0;self.assertEqual(self.raw,before)

    def test_both_source_hashes_required(self):
        self.compile();b=json.dumps(self.raw).encode();r=json.dumps(self.road).encode()
        with self.assertRaisesRegex(ValueError,'SHA-256'):compile_corridor(self.plan,b+b' ',r,self.source)
        with self.assertRaisesRegex(ValueError,'SHA-256'):compile_corridor(self.plan,b,r+b' ',self.source)

    def test_missing_duplicate_excessive_buildings(self):
        for ids in [[],[1,1],[1,2],[99],list(range(1,130))]:
            with self.subTest(ids=ids):
                self.plan['buildingWayIds']=ids
                with self.assertRaises(ValueError):self.compile()

    def test_closed_complete_simple_finite_rings_required(self):
        original=copy.deepcopy(self.building)
        for mutate in [lambda e:e['nodes'].pop(),lambda e:e['geometry'].pop(),
                       lambda e:e['geometry'][1].update(lat=float('nan')),
                       lambda e:e['geometry'][1].update(lon=38),
                       lambda e:e['tags'].update({'building:levels':'0'}),
                       lambda e:e['tags'].update(layer='1'),lambda e:e['tags'].update(building='no')]:
            self.raw['elements'][0]=copy.deepcopy(original);mutate(self.raw['elements'][0])
            with self.assertRaises(ValueError):self.compile()

    def test_stadium_identity_not_inferred_from_proximity(self):
        self.raw['elements'][1]['tags']['name']='Some other stadium'
        with self.assertRaisesRegex(ValueError,'stadium identity'):self.compile()

    def test_anchors_remain_approximate_and_bounded(self):
        for value in [float('nan'),True,0,-1.6]:
            self.plan['anchors'][0]['lat']=value
            with self.assertRaises(ValueError):self.compile()
        self.plan['anchors'][0]['lat']=-1.325;self.plan['anchors'][0]['id']='gm'
        with self.assertRaises(ValueError):self.compile()

    def test_display_assumptions_are_finite_and_bounded(self):
        for key in self.plan['displayAssumptions']:
            for value in [0,float('inf'),True,5000]:
                plan=copy.deepcopy(self.plan);self.plan['displayAssumptions'][key]=value
                with self.assertRaises(ValueError):self.compile()
                self.plan=plan


if __name__=='__main__':unittest.main()
