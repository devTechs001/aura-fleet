"""Offline synthetic source fixtures for CBD stages and roundabout evidence."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from build_nairobi_cbd_stages import compile_stages,closed_source_cycle


class CbdStageTests(unittest.TestCase):
    def setUp(self):
        points={100:{'lat':-1.2844,'lon':36.826},101:{'lat':-1.2833,'lon':36.8247},102:{'lat':-1.2863,'lon':36.8296},103:{'lat':-1.286,'lon':36.8297},104:{'lat':-1.2845,'lon':36.8262},105:{'lat':-1.2834,'lon':36.8246},106:{'lat':-1.2864,'lon':36.8294},10:{'lat':-1.292,'lon':36.82},11:{'lat':-1.292,'lon':36.821},12:{'lat':-1.293,'lon':36.821},13:{'lat':-1.293,'lon':36.82}}
        rows=[('Tom Mboya Street',[100,101]),('Kenneth Matiba Road',[100,104]),('Latema Road',[101,105]),('Temple Road',[102,103]),('Uyoma Street',[102,106])]+[('Haile Selassie Roundabout',r) for r in [[10,11],[11,12],[12,13],[13,10]]]
        self.road={'osm3s':{'timestamp_osm_base':'2026-10-25T00:00:00Z'},'elements':[{'type':'way','id':i+1,'nodes':refs,'geometry':[points[n] for n in refs],'tags':{'name':name,'highway':'secondary'}} for i,(name,refs) in enumerate(rows)]}
        self.cbd={'nodes':{str(i+1):p for i,p in enumerate([{'lat':-1.283,'lon':36.824},{'lat':-1.283,'lon':36.8242},{'lat':-1.2832,'lon':36.8242},{'lat':-1.2832,'lon':36.824}])},'ways':[{'id':'200','nodes':['1','2','3','4','1'],'tags':{'name':'Odeon','building':'commercial'}}]}
        self.simple={'type':'FeatureCollection','features':[{'type':'Feature','geometry':{'type':'LineString','coordinates':[[36.824,-1.30],[36.825,-1.30]]},'properties':{'osm_id':'way/'+str(300+i),'name':name,'highway':'trunk'}} for i,name in enumerate(['Bunyala Roundabout','Nyayo Stadium Roundabout'])]}
        self.simple_source={'files':{},'repository':'fixture/data','commit':'fixture','originalOsmSnapshotDate':None,'attribution':'OSM','dataLicense':'ODbL','generationNote':'Lossy','limitations':['No layers']}
        self.cbd_source={'sha256':'','originalOsmSnapshotDate':None,'url':'https://github.com/fixture/cbd'}
        self.plan={'roadSource':{'filename':'fixture.json','url':'https://github.com/fixture/roads'},'roadWayIds':list(range(1,10)),'cbdBuildingWayIds':[200],'extraBuildingSources':[],
                   'stages':[{'id':ident,'referenceNodeId':node,'referenceStreets':names} for ident,node,names in [('bs',102,['Temple Road','Uyoma Street']),('commercial',100,['Tom Mboya Street','Kenneth Matiba Road']),('odeon',101,['Tom Mboya Street','Latema Road'])]],
                   'junctions':[{'id':ident,'sourceName':name} for ident,name in [('haile','Haile Selassie Roundabout'),('bunyala','Bunyala Roundabout'),('nyayo-junction','Nyayo Stadium Roundabout')]],'purpose':'No inferred joins','displayAssumptions':{'roadWidthM':9,'untaggedBuildingHeightM':12,'storeyM':3.2}}

    def compile(self):
        r=json.dumps(self.road).encode();b=json.dumps(self.cbd).encode();s=json.dumps(self.simple).encode()
        self.plan['roadSource']['sha256']=hashlib.sha256(r).hexdigest();self.cbd_source['sha256']=hashlib.sha256(b).hexdigest();self.simple_source['files']['roads_major.geojson']={'sha256':hashlib.sha256(s).hexdigest()}
        return compile_stages(self.plan,r,b,self.cbd_source,[],s,self.simple_source)

    def test_source_preservation_and_explicit_unknowns(self):
        before=copy.deepcopy(self.road);out=self.compile();self.assertEqual(self.road,before)
        self.assertEqual(out['roads'][0]['sourceGeometry'],self.road['elements'][0]['geometry']);self.assertEqual(out['roads'][0]['nodeIds'],[100,101])
        b=out['buildings'][0];self.assertEqual(b['sourceId'],'way/200');self.assertEqual(b['heightM'],12);self.assertIsNone(b['floors']);self.assertIn('ARTISTIC',b['heightStatus']);self.assertIsNone(b['snapshotDate'])
        for stage in out['stages']:self.assertIsNone(stage['terminalFootprint']);self.assertIsNone(stage['boardingBays'])
        self.assertTrue(out['junctions'][0]['sourceNodeCycleClosed']);self.assertIsNone(out['junctions'][1]['sourceNodeCycleClosed'])
        for j in out['junctions']:self.assertIsNone(j['islandFootprint']);self.assertIsNone(j['legalTurns'])
        for k in ['mapPlacement','navigationReady','collision']:self.assertIs(out[k],False)

    def test_all_three_hashes_required(self):
        self.compile();r=json.dumps(self.road).encode();b=json.dumps(self.cbd).encode();s=json.dumps(self.simple).encode()
        for args in [(r+b' ',b,s),(r,b+b' ',s),(r,b,s+b' ')]:
            with self.assertRaisesRegex(ValueError,'SHA-256'):compile_stages(self.plan,args[0],args[1],self.cbd_source,[],args[2],self.simple_source)

    def test_missing_or_duplicate_allowlist_rejected(self):
        for ids in [[1,1],[999],[],list(range(203))]:
            self.plan['roadWayIds']=ids
            with self.assertRaises(ValueError):self.compile()

    def test_missing_building_node_is_not_skipped(self):
        del self.cbd['nodes']['3']
        with self.assertRaisesRegex(ValueError,'Missing building node'):self.compile()

    def test_incorrect_stage_reference_rejected(self):
        self.plan['stages'][0]['referenceNodeId']=100
        with self.assertRaisesRegex(ValueError,'stated source streets'):self.compile()

    def test_non_ground_roads_rejected(self):
        self.road['elements'][0]['tags']['layer']='-1'
        with self.assertRaises(ValueError):self.compile()

    def test_invalid_building_height_rejected(self):
        self.cbd['ways'][0]['tags']['height']='NaN'
        with self.assertRaises(ValueError):self.compile()

    def test_source_cycle_requires_shared_node_ids_and_connectivity(self):
        self.assertTrue(closed_source_cycle([{'nodeIds':[1,2]},{'nodeIds':[2,3]},{'nodeIds':[3,1]}]))
        self.assertFalse(closed_source_cycle([{'nodeIds':[1,2]},{'nodeIds':[3,4]}]));self.assertFalse(closed_source_cycle([]))
        self.assertFalse(closed_source_cycle([{'nodeIds':[1,2]},{'nodeIds':[2,1]},{'nodeIds':[3,4]},{'nodeIds':[4,3]}]))


if __name__=='__main__':unittest.main()
