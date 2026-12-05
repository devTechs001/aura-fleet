"""Offline synthetic contracts for the ordered scenery compiler."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from build_ordered_roads import compile_ordered, node_cycle

ROOT=Path(__file__).resolve().parents[1]

class OrderedTests(unittest.TestCase):
    def setUp(self):
        self.plan=json.loads((ROOT/'data/sources/nairobi_ordered_roads.json').read_text())
        self.major=json.loads((ROOT/'data/sources/kenya_major_roads_mirror.json').read_text())
        self.roads={'type':'FeatureCollection','features':[]}
        for i,phase in enumerate(self.plan['phases'],1):
            phase['wayIds']=[i];phase['bounds']=[36.65,37.14,-1.43,-1.0]
            self.roads['features'].append({'type':'Feature','properties':{'osm_id':'way/'+str(i),'highway':'primary','name':'Test road'},'geometry':{'type':'LineString','coordinates':[[36.82,-1.31],[36.821,-1.31]]}})
        for i,r in enumerate(self.plan['reviewRoundabouts'],10):
            self.roads['features'].append({'properties':{'osm_id':'way/'+str(i),'name':r['sourceName']},'geometry':{'type':'LineString','coordinates':[[36.82,-1.31],[36.821,-1.31]]}})
        self.detailed={'osm3s':{'timestamp_osm_base':'2026-10-25T00:00:00Z'},'elements':[]}
        for i,spec in enumerate(self.plan['roundabouts'],100):
            spec['wayIds']=[i]
            self.detailed['elements'].append({'type':'way','id':i,'nodes':[i*10,i*10+1,i*10+2,i*10+3,i*10],'tags':{'junction':'roundabout'},'geometry':[{'lon':x,'lat':y}for x,y in [[36.82,-1.31],[36.821,-1.31],[36.821,-1.309],[36.82,-1.309],[36.82,-1.31]]]})
        self.places={'features':[{'properties':{'osm_id':v['sourceId'],'name':v['name'],'place':'town'},'geometry':{'type':'Point','coordinates':[36.9,-1.2]}}for v in self.plan['places']]}

    def raw(self):
        a,b,c=[json.dumps(x).encode()for x in [self.roads,self.detailed,self.places]]
        self.major['files']['roads_major.geojson']['sha256']=hashlib.sha256(a).hexdigest()
        self.plan['detailedSource']['sha256']=hashlib.sha256(b).hexdigest()
        self.major['files']['settlements.geojson']['sha256']=hashlib.sha256(c).hexdigest()
        return a,b,c

    def compile(self,**kwargs):
        return compile_ordered(self.plan,*self.raw(),self.major,**kwargs)

    def test_order_provenance_geometry_and_no_mutation(self):
        before=copy.deepcopy([self.plan,self.roads,self.detailed,self.places])
        # raw() only updates checksum fields on the plan.
        self.raw();before[0]=copy.deepcopy(self.plan)
        r=self.compile()
        self.assertEqual([self.plan,self.roads,self.detailed,self.places],before)
        self.assertEqual([p['id']for p in r['phases']],[p['id']for p in self.plan['phases']])
        self.assertEqual(r['phases'][0]['roads'][0]['sourceGeometry'],self.roads['features'][0]['geometry']['coordinates'])
        self.assertEqual(r['roundabouts'][0]['sourceWays'],self.detailed['elements'][:1])
        for v in r['roundabouts']:
            self.assertIsNone(v['islandFootprint']);self.assertIsNone(v['legalTurns'])
        for k in ['mapPlacement','navigationReady','collision']:self.assertIs(r[k],False)

    def test_all_three_checksums(self):
        raw=self.raw()
        for i in range(3):
            broken=list(raw);broken[i]+=b' '
            with self.assertRaisesRegex(ValueError,'SHA-256'):compile_ordered(self.plan,*broken,self.major)

    def test_phase_order_duplicate_and_existing_ids(self):
        original=copy.deepcopy(self.plan)
        self.plan['phases'].reverse()
        with self.assertRaises(ValueError):self.compile()
        self.plan=copy.deepcopy(original);self.plan['phases'][1]['wayIds']=[1]
        with self.assertRaises(ValueError):self.compile()
        self.plan=original
        with self.assertRaises(ValueError):self.compile(excluded_roads=['way/1'])

    def test_road_geometry_not_repaired(self):
        for p in [[True,-1.31],[40,-1.31],[36.82,float('nan')]]:
            self.roads['features'][0]['geometry']['coordinates'][0]=p
            with self.assertRaises(ValueError):self.compile()

    def test_roundabout_open_and_elevated_rejected(self):
        e=self.detailed['elements'][0];e['nodes'][-1]=999
        with self.assertRaises(ValueError):self.compile()
        e['nodes'][-1]=e['nodes'][0];e['tags']['bridge']='yes'
        with self.assertRaises(ValueError):self.compile()

    def test_wrong_homonym_and_duplicate_town_rejected(self):
        self.places['features'][0]['properties']['place']='village'
        with self.assertRaises(ValueError):self.compile()
        self.places['features'][0]['properties']['place']='town'
        self.places['features'].append(copy.deepcopy(self.places['features'][0]))
        with self.assertRaises(ValueError):self.compile()

    def test_node_cycle_reverses_only_by_exact_ids(self):
        point=lambda n:{'lon':n,'lat':n+1}
        ways=[{'nodes':[1,2],'geometry':[point(1),point(2)]},{'nodes':[3,2],'geometry':[point(3),point(2)]},{'nodes':[3,1],'geometry':[point(3),point(1)]}]
        before=copy.deepcopy(ways)
        self.assertEqual(node_cycle(ways)[0],[1,2,3,1]);self.assertEqual(ways,before)
        ways[1]['nodes'][-1]=22
        with self.assertRaises(ValueError):node_cycle(ways)
        ways=before;ways[1]['geometry'][-1]['lon']+=.00001
        with self.assertRaises(ValueError):node_cycle(ways)

if __name__=='__main__':unittest.main()
