"""Synthetic source fixtures; no downloads or real-map dependency in CI."""
import copy
import hashlib
import json
import math
from pathlib import Path
import sys
import tempfile
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from build_nairobi_south_study import measure_ring, compile_study


class SouthStudyTests(unittest.TestCase):
    def fixture(self):
        g=[{'lat':-1.3064,'lon':36.8255},{'lat':-1.3064,'lon':36.8256},{'lat':-1.3063,'lon':36.8256},{'lat':-1.3063,'lon':36.8255}]
        return {'osm3s':{'timestamp_osm_base':'2026-10-25T00:00:00Z'},'elements':[
            {'type':'way','id':1,'nodes':[1,2,3,4,1],'geometry':g+[g[0]],'tags':{'building':'yes','building:levels':'13'}},
            {'type':'way','id':2,'nodes':[1,2,3],'geometry':g[:3],'tags':{'bridge':'yes','name':'Test bridge'}}]}
    def compile(self,data,context_ids=None):
        raw=json.dumps(data).encode();spec={'filename':'fixture.json','sha256':hashlib.sha256(raw).hexdigest(),'url':'https://example.invalid/reference','buildingWayIds':[1],'alignmentWayIds':[2],'contextBuildingWayIds':context_ids or []}
        with tempfile.TemporaryDirectory() as tmp:
            Path(tmp,'fixture.json').write_bytes(raw)
            return compile_study({'files':[spec],'attribution':'fixture','dataLicense':'fixture','policy':'isolated'},tmp)
    def test_measurement_rotated_rectangle(self):
        for a in [0,.3,1.4]:
            p=[[x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a)] for x,y in [[0,0],[10,0],[10,4],[0,4]]]
            m=measure_ring(p);self.assertAlmostEqual(m['areaM2'],40);self.assertAlmostEqual(m['perimeterM'],28)
            self.assertAlmostEqual(m['enclosingLengthM'],10);self.assertAlmostEqual(m['enclosingWidthM'],4)
        self.assertEqual(measure_ring(p),measure_ring(p+[p[0]]))
        for p in [[],[[0,0],[1,0],[2,0]],[[0,0],[1,0],[2,float('nan')]]]:
            with self.assertRaises(ValueError):measure_ring(p)
    def test_complete_source_preserved_and_no_graph_claim(self):
        data=self.fixture();before=copy.deepcopy(data);result=self.compile(data)
        self.assertEqual(data,before);self.assertEqual(result,self.compile(data));self.assertFalse(result['mapPlacement']);self.assertFalse(result['navigationReady']);self.assertFalse(result['collision'])
        b=result['buildings'][0];self.assertEqual(b['sourceGeometry'],data['elements'][0]['geometry']);self.assertEqual(b['nodeIds'],[1,2,3,4,1]);self.assertEqual(len(b['footprint']),4)
        self.assertEqual(b['floors'],13);self.assertEqual(b['heightM'],41.6);self.assertIn('not-measured',b['heightStatus']);self.assertIn('not-confirmed',b['identityStatus'])
        a=result['alignments'][0];self.assertEqual(len(a['points']),3);self.assertEqual(a['stationsM'][0],0);self.assertAlmostEqual(a['stationsM'][-1],a['lengthM'],places=3)
        for k in ['verticalProfile','deckWidthM','clearanceM','piers']:self.assertIsNone(a[k])
        self.assertEqual(a['sourceGeometry'],data['elements'][1]['geometry'])
    def test_missing_open_outside_degenerate_or_nonfinite_fails(self):
        fixtures=[]
        d=self.fixture();d['elements'].pop();fixtures.append(d)
        d=self.fixture();d['elements'][0]['nodes'][-1]=8;fixtures.append(d)
        d=self.fixture();d['elements'][0]['geometry'].pop();fixtures.append(d)
        d=self.fixture();d['elements'][0]['geometry'][1]['lat']=0;fixtures.append(d)
        d=self.fixture();d['elements'][1]['geometry'][1]['lon']=float('inf');fixtures.append(d)
        d=self.fixture();d['elements'][1]['tags']['bridge']='no';fixtures.append(d)
        d=self.fixture();d['elements'][0]['tags']['building:levels']='-1';fixtures.append(d)
        for data in fixtures:
            with self.assertRaises(ValueError):self.compile(data)
    def test_context_keeps_names_geometry_and_inference_separate(self):
        data=self.fixture();other=copy.deepcopy(data['elements'][0]);other['id']=3;other['tags']['name']='Fixture Court'
        other['nodes']=[11,12,13,14,11]
        for p in other['geometry'][:-1]:p['lon']+=.001
        data['elements'].append(other);before=copy.deepcopy(data)
        result=self.compile(data,[3]);self.assertEqual(data,before)
        self.assertEqual(len(result['buildings']),1);self.assertEqual(len(result['contextBuildings']),1)
        context=result['contextBuildings'][0];self.assertEqual(context['name'],'Fixture Court')
        self.assertEqual(context['identityStatus'],'source-named-not-independently-verified')
        self.assertEqual(context['sourceGeometry'],other['geometry']);self.assertEqual(context['nodeIds'],other['nodes'])
        self.assertNotEqual(context['footprint'],result['buildings'][0]['footprint']);self.assertIn('not-measured',context['heightStatus'])
        other['tags'].pop('name');self.assertEqual(self.compile(data,[3])['contextBuildings'][0]['identityStatus'],'unnamed-source-context')
    def test_context_rejects_missing_duplicate_nonbuilding_or_elevated_rings(self):
        data=self.fixture()
        for ids in [[3],[1],list(range(10,36))]:
            with self.assertRaises(ValueError):self.compile(data,ids)
        other=copy.deepcopy(data['elements'][0]);other['id']=3;data['elements'].append(other)
        other['tags']['building']='no'
        with self.assertRaises(ValueError):self.compile(data,[3])
        other['tags']['building']='yes';other['tags']['layer']='1'
        with self.assertRaises(ValueError):self.compile(data,[3])
    def test_sha_mismatch_does_not_get_parsed(self):
        with tempfile.TemporaryDirectory() as tmp:
            Path(tmp,'fixture.json').write_text('not trusted JSON')
            plan={'files':[{'filename':'fixture.json','sha256':'bad'}],'attribution':'fixture','dataLicense':'fixture','policy':'isolated'}
            with self.assertRaisesRegex(ValueError,'SHA-256'):compile_study(plan,tmp)

if __name__=='__main__':unittest.main()
