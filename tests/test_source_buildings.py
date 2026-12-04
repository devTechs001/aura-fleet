"""Source-prism compiler and pinned mirror adapter tests; no network required."""
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import import_osm_world as osm
import acquire_nairobi_draft as mirror


class SourceBuildingTests(unittest.TestCase):
    def feature(self, tags=None, points=None):
        return {"id": "way/12", "tags": tags or {}, "points": points or
                [[0,0],[10,0],[10,4],[4,4],[4,10],[0,10],[0,0]]}

    def test_simple_concave_ring_and_invalid_shapes(self):
        ring=self.feature()["points"][:-1]
        self.assertTrue(osm.valid_footprint(ring))
        self.assertTrue(osm.valid_footprint(list(reversed(ring))))
        for bad in [[[0,0],[10,10],[0,10],[10,0]],
                    [[0,0],[10,0],[5,0],[5,10],[0,10]],
                    [[0,0],[1,0],[1,0],[0,1]],
                    [[0,0],[1,0],[2,0]]]:
            self.assertFalse(osm.valid_footprint(bad))

    def test_tagged_inferred_and_default_height_provenance(self):
        tagged=osm.building_from_feature(self.feature({"height":"42.5 m", "building:levels":"12"}))
        self.assertEqual(tagged["heightM"],42.5)
        self.assertEqual(tagged["heightStatus"],"source-height-tag-unverified")
        levels=osm.building_from_feature(self.feature({"building:levels":"6"}))
        self.assertAlmostEqual(levels["heightM"],19.2)
        self.assertEqual(levels["heightStatus"],"inferred-3.2m-per-source-level")
        default=osm.building_from_feature(self.feature({"height":"unknown"}))
        self.assertEqual(default["heightM"],9.6)
        self.assertEqual(default["heightStatus"],"inferred-default-9.6m")
        self.assertEqual(default["footprint"],self.feature()["points"][:-1])

    def test_skip_open_elevated_and_invalid_without_box_replacement(self):
        self.assertIsNone(osm.building_from_feature(self.feature(points=[[0,0],[10,0],[10,10],[0,10]])))
        self.assertIsNone(osm.building_from_feature(self.feature({"min_height":"3"})))
        self.assertIsNone(osm.building_from_feature(self.feature({"building:min_level":"1"})))
        self.assertIsNone(osm.building_from_feature(self.feature(points=[[0,0],[10,10],[0,10],[10,0],[0,0]])))

    def test_multipolygon_members_remain_metadata_not_solid_filled_courtyards(self):
        text=(ROOT/"tests/fixtures/osm_local.osm").read_text()
        text=text.replace('</osm>','<relation id="400"><member type="way" ref="200" role="outer"/><tag k="type" v="multipolygon"/><tag k="building" v="yes"/></relation></osm>')
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'sample.osm';path.write_text(text)
            world=osm.compile_world(path,(-1.286389,36.817223),source_url='synthetic:test',source_date='2026-12-03',synthetic=True)
        self.assertEqual(world['environment']['sourceBuildings'],[])
        self.assertTrue(any(f['id']=='way/200' for f in world['geo']['features']))
        self.assertEqual(world['geo']['validation']['rejectedBuildingCount'],1)

    def test_mirror_adapter_preserves_unknown_date_and_missing_relations(self):
        data={'nodes':{'1':{'lat':-1.286,'lon':36.817},'2':{'lat':-1.285,'lon':36.817},
                       '3':{'lat':-1.285,'lon':36.818}},
              'ways':[{'id':'10','nodes':['1','2'],'tags':{'highway':'residential'}},
                      {'id':'12','nodes':['1','2','3','1'],'tags':{'building':'yes'}}]}
        raw=json.dumps(data).encode()
        spec={'sha256':hashlib.sha256(raw).hexdigest(),'originLatLon':[-1.286389,36.817223],
              'url':'synthetic:mirror','commit':'test-commit-not-geographic-data','retrievedDate':'2026-12-03',
              'limitations':['Synthetic mirror test: restriction relations absent']}
        with tempfile.TemporaryDirectory() as tmp:
            folder=Path(tmp);input_path=folder/'mirror.json';manifest=folder/'manifest.json';output=folder/'compiled.json'
            input_path.write_bytes(raw);manifest.write_text(json.dumps(spec))
            with patch.object(mirror.urllib.request,'urlopen',side_effect=AssertionError('offline build must not fetch')):
                world=mirror.build(input_path,output,manifest)
            self.assertTrue(output.exists())
            self.assertIsNone(world['geo']['source']['date'])
            self.assertFalse(world['geo']['source']['snapshotDateKnown'])
            self.assertFalse(world['geo']['sourceCompleteness']['restrictionRelations'])
            self.assertFalse(world['geo']['validation']['navigationReady'])
            self.assertEqual(world['environment']['sourceBuildings'][0]['sourceId'],'way/12')
            self.assertEqual(world['geo']['source']['mirrorSha256'],spec['sha256'])
            self.assertEqual(world['daylight']['model'], 'geographic')
            self.assertEqual(world['daylight']['date'], '2026-12-03')
            self.assertEqual(world['daylight']['utcOffsetHours'], 3)
            self.assertEqual(world['daylight']['latitudeDeg'], spec['originLatLon'][0])
            self.assertEqual(world['daylight']['longitudeDeg'], spec['originLatLon'][1])
            self.assertEqual(world['daylight']['dateStatus'], 'authored-scenario-not-map-snapshot')
            from audit_world import fingerprint
            self.assertEqual(world['geo']['audit']['inputFingerprint'], fingerprint(world))
            changed = json.loads(json.dumps(world))
            changed['daylight']['date'] = '2026-12-04'
            self.assertNotEqual(changed['geo']['audit']['inputFingerprint'], fingerprint(changed))
            before=output.read_bytes()
            input_path.write_bytes(raw+b' ')
            with self.assertRaisesRegex(ValueError,'SHA-256'):
                mirror.build(input_path,output,manifest)
            self.assertEqual(output.read_bytes(),before)

    def test_tiny_but_nonzero_control_segment_is_not_deleted(self):
        text=(ROOT/'tests/fixtures/osm_local.osm').read_text().replace('lat="-1.284000"','lat="-1.286388"')
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'short.osm';path.write_text(text)
            world=osm.compile_world(path,(-1.286389,36.817223),source_url='synthetic:test',source_date='2026-12-03',synthetic=True)
        self.assertTrue(any(l['source']['wayId']==101 for l in world['lanes']))
        self.assertTrue(any('Sub-25cm' in w for w in world['geo']['validation']['warnings']))


if __name__ == '__main__':
    unittest.main()
