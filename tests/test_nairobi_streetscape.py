"""Offline synthetic source-context contracts; never a live-map fixture."""
import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from import_osm_world import LocalFrame
from nairobi_streetscape import compile_streetscape


class StreetscapeTests(unittest.TestCase):
    def inputs(self):
        nodes={str(i):{'lat':a,'lon':b,'tags':{}} for i,a,b in [
            (1,0,0),(2,0,.001),(3,.001,.001),(4,.001,0),
            (5,0,-.001),(6,-.001,0),(20,.003,.003),(21,.003,.004),(22,.003,.005)]}
        nodes['20']['tags']={'natural':'tree'}
        ways=[{'id':str(i+10),'nodes':[str(a),str(b)],'tags':{'highway':'residential','junction':'roundabout','name':'City Hall Way'}} for i,(a,b) in enumerate([(1,2),(2,3),(3,4),(4,1)])]
        ways.extend([{'id':'30','nodes':['5','1','6'],'tags':{'highway':'residential','name':'Parliament Road'}},
                     {'id':'40','nodes':['21','22'],'tags':{'barrier':'fence'}}])
        lanes=[{'source':{'wayId':int(w['id']),'tags':w['tags']},'points':[],'width':7} for w in ways if 'highway' in w['tags']]
        return {'lanes':lanes},{'nodes':nodes,'ways':ways}
    def compile(self,w,r):return compile_streetscape(w,r,LocalFrame(0,0))
    def test_exact_node_circuit_and_no_input_mutation(self):
        w,r=self.inputs();before=copy.deepcopy((w,r));c=self.compile(w,r)
        self.assertEqual(before,(w,r));self.assertEqual(c,self.compile(w,r))
        ring=[s for s in c['studies'] if s['kind']=='roundabout'][0]
        self.assertEqual(ring['nodeIds'],['1','2','3','4','1']);self.assertIsNone(ring['islandGeometry'])
        self.assertEqual(ring['points'][0],ring['points'][-1]);self.assertEqual(len(ring['sourceIds']),4)
        junction=next(s for s in c['studies'] if s['kind']=='junction');self.assertEqual(junction['nodeIds'],['1'])
    def test_missing_arc_never_closes_a_roundabout(self):
        w,r=self.inputs();r['ways'].pop(1)
        self.assertFalse(any(s['kind']=='roundabout' for s in self.compile(w,r)['studies']))
    def test_missing_node_never_becomes_a_boundary_chord(self):
        w,r=self.inputs();r['ways'][-1]['nodes'].insert(1,'999')
        self.assertEqual(self.compile(w,r)['boundaries'],[])
    def test_trees_boundaries_and_gate_gaps(self):
        w,r=self.inputs();c=self.compile(w,r)
        self.assertEqual(c['trees'][0]['sourceId'],'node/20');self.assertEqual(c['trees'][0]['heightStatus'],'artistic-default-not-surveyed')
        self.assertEqual(c['boundaries'][0]['sourceId'],'way/40');self.assertFalse(c['boundaries'][0]['collision'])
        r['nodes']['21']['tags']['barrier']='gate';self.assertEqual(self.compile(w,r)['boundaries'],[])
    def test_private_elevated_and_road_overlap_context_excluded(self):
        for tags in [{'layer':'1'},{'bridge':'yes'},{'access':'private'}]:
            w,r=self.inputs();r['nodes']['20']['tags'].update(tags);r['ways'][-1]['tags'].update(tags)
            c=self.compile(w,r);self.assertEqual(c['trees'],[]);self.assertEqual(c['boundaries'],[])
        w,r=self.inputs();w['lanes'][0]['points']=[[300,333],[600,333]]
        self.assertEqual(self.compile(w,r)['boundaries'],[])
    def test_fence_type_is_metadata_not_an_inferred_mesh(self):
        w,r=self.inputs();self.assertEqual(self.compile(w,r)['boundaries'][0]['fenceType'],'unknown')
        for kind in ['chain_link','metal','Stone']:
            r['ways'][-1]['tags']['fence_type']=kind
            b=self.compile(w,r)['boundaries'][0]
            self.assertEqual(b['fenceType'],kind);self.assertFalse(b['collision'])
    def test_non_fence_boundary_does_not_inherit_fence_type(self):
        w,r=self.inputs();r['ways'][-1]['tags'].update(barrier='hedge',fence_type='chain_link')
        self.assertIsNone(self.compile(w,r)['boundaries'][0]['fenceType'])
    def test_branching_roundabout_component_is_not_forced_into_a_ring(self):
        w,r=self.inputs();r['ways'].append({'id':'50','nodes':['1','5'],'tags':r['ways'][0]['tags'].copy()})
        w['lanes'].append({'source':{'wayId':50,'tags':r['ways'][-1]['tags']},'points':[]})
        self.assertFalse(any(s['kind']=='roundabout' for s in self.compile(w,r)['studies']))

if __name__=='__main__':unittest.main()
