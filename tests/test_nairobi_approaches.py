"""Offline synthetic approach-source validation. Never download map inputs in CI."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from build_nairobi_approaches import compile_approaches
from import_osm_world import LocalFrame


class ApproachTests(unittest.TestCase):
    def setUp(self):
        self.feature={'type':'Feature','properties':{'osm_id':'way/1','highway':'trunk','name':'Fixture'},
                      'geometry':{'type':'LineString','coordinates':[[36.8255,-1.3064],[36.826,-1.3064],[36.826,-1.306]]}}
        self.data={'type':'FeatureCollection','features':[self.feature]}
        self.plan={'wayIds':[1],'filename':'fixture.json','policy':'No joins','missingCoverage':['Entrances']}
        self.source={'files':{},'repository':'fixture/source','commit':'fixture','originalOsmSnapshotDate':None,
                     'attribution':'OSM','dataLicense':'ODbL','generationNote':'Simplified','limitations':['No layers']}

    def compile(self):
        raw=json.dumps(self.data).encode();sha=hashlib.sha256(raw).hexdigest()
        self.plan['sha256']=sha;self.source['files']['fixture.json']={'sha256':sha}
        return compile_approaches(raw,self.plan,self.source)

    def test_preservation_stationing_frame_and_no_topology(self):
        before=copy.deepcopy(self.data);out=self.compile();a=out['approaches'][0]
        self.assertEqual(a['sourceGeometry'],self.feature['geometry']['coordinates'])
        self.assertEqual(a['properties'],self.feature['properties']);self.assertEqual(self.data,before)
        self.assertEqual(a['points'][0],[0,0]);self.assertEqual(a['stationsM'][0],0)
        self.assertAlmostEqual(a['lengthM'],a['stationsM'][-1],places=3)
        self.assertGreater(a['stationsM'][2],a['stationsM'][1])
        self.assertEqual(a['points'][1],list(LocalFrame(-1.3064,36.8255).project(-1.3064,36.826)))
        for k in ['mapPlacement','navigationReady','collision']:self.assertIs(out[k],False)
        for k in ['widthM','elevationM','layer','access','sourceNodeIds']:self.assertIsNone(a[k])
        a['sourceGeometry'][0][0]=0;self.assertEqual(self.data,before)

    def test_checksum_rejected(self):
        self.compile()
        with self.assertRaisesRegex(ValueError,'SHA-256'):compile_approaches(b'{}',self.plan,self.source)
        self.source['files']['fixture.json']['sha256']='bad'
        with self.assertRaisesRegex(ValueError,'SHA-256'):
            compile_approaches(json.dumps(self.data).encode(),self.plan,self.source)

    def test_missing_and_duplicate(self):
        self.plan['wayIds']=[1,2]
        with self.assertRaises(ValueError):self.compile()
        self.data['features'].append(copy.deepcopy(self.feature))
        with self.assertRaises(ValueError):self.compile()
        self.plan['wayIds']=[1,1]
        with self.assertRaises(ValueError):self.compile()

    def test_allowlist_bounds(self):
        for ids in [[],list(range(1,50)),[-1],[True],['1']]:
            with self.subTest(ids=ids):
                self.plan['wayIds']=ids
                with self.assertRaises(ValueError):self.compile()

    def test_malformed_features(self):
        original=copy.deepcopy(self.feature)
        for patch in [{'geometry':None},{'type':'NotFeature'},{'geometry':{'type':'Polygon','coordinates':[]}},
                      {'geometry':{'type':'LineString','coordinates':None}},
                      {'properties':{'osm_id':'way/1','highway':'footway'}}]:
            with self.subTest(patch=patch):
                self.data['features']=[{**original,**patch}]
                with self.assertRaises(ValueError):self.compile()

    def test_coordinate_rejections(self):
        for point in [None,[],[36.8],['36.82',-1.306],[float('nan'),-1.306],
                      [float('inf'),-1.306],[True,-1.306],[37,-1.306],[36.82,-1.4],[36.82,-1.306,1]]:
            with self.subTest(point=point):
                self.feature['geometry']['coordinates']=[[36.8255,-1.3064],point]
                with self.assertRaises(ValueError):self.compile()
        for points in [[],[[36.82,-1.306]],[[36.82,-1.306]]*2,[[36.82,-1.306]]*513]:
            self.feature['geometry']['coordinates']=points
            with self.assertRaises(ValueError):self.compile()

    def test_keeps_complete_features_in_allowlist_order_never_joins(self):
        other=copy.deepcopy(self.feature);other['properties']['osm_id']='way/2'
        other['geometry']['coordinates']=[[36.826,-1.306],[36.827,-1.306]]
        self.data['features'].append(other);self.plan['wayIds']=[2,1]
        out=self.compile()['approaches']
        self.assertEqual([a['sourceId'] for a in out],['way/2','way/1'])
        self.assertEqual([len(a['points']) for a in out],[2,3])
        self.assertEqual([a['stationsM'][0] for a in out],[0,0])


if __name__=='__main__':unittest.main()
