"""Whole-ring source massing must remain distinct from navigation worlds."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from import_osm_world import LocalFrame
from partition_osm_cells import build_pack
from build_nakuru_models import building_model, build, road_style


class NakuruModelTests(unittest.TestCase):
    def setUp(self):
        self.frame = LocalFrame(0, 36)
        self.nodes = {}
        for n, xy in enumerate([(-20, -20), (20, -20), (20, 20), (-20, 20)], 1):
            lat, lon = self.frame.inverse(*xy)
            self.nodes[n] = {'lat': lat, 'lon': lon}
        self.way = {'id': 42, 'refs': [1, 2, 3, 4, 1], 'tags': {'building': 'yes'}}

    def test_source_whole_ring_and_height_provenance(self):
        b, reason = building_model(self.way, self.nodes, set(), self.frame)
        self.assertIsNone(reason)
        self.assertEqual(len(b['footprint']), 4)
        self.assertEqual(b['heightStatus'], 'inferred-default-9.6m')
        self.assertEqual(self.way['refs'], [1, 2, 3, 4, 1])
        self.way['tags']['height'] = '12 m'
        b, _ = building_model(self.way, self.nodes, set(), self.frame)
        self.assertEqual((b['heightM'], b['heightStatus']), (12, 'source-height-tag-unverified'))
        self.way['tags'] = {'building': 'yes', 'building:levels': '2'}
        b, _ = building_model(self.way, self.nodes, set(), self.frame)
        self.assertEqual((b['heightM'], b['heightStatus']), (6.4, 'inferred-3.2m-per-source-level'))

    def test_relations_elevation_open_rings_and_radius_not_guessed(self):
        self.assertEqual(building_model(self.way, self.nodes, {42}, self.frame)[1],
                         'relation-member-needs-polygon-assembly')
        self.way['tags']['min_height'] = '4'
        self.assertIsNone(building_model(self.way, self.nodes, set(), self.frame)[0])
        del self.way['tags']['min_height']
        self.way['refs'] = [1, 2, 3, 4]
        self.assertIsNone(building_model(self.way, self.nodes, set(), self.frame)[0])
        self.assertEqual(building_model(self.way, self.nodes, set(), LocalFrame(1, 36))[1],
                         'whole-ring-exceeds-local-radius')

    def test_visual_width_is_not_legal_lane_width(self):
        self.assertEqual(road_style({'width': '7.2 m'})['widthStatus'], 'source-width-tag-unverified')
        self.assertEqual(road_style({'width': 'nan'})['widthStatus'], 'inferred-visual-width')
        self.assertEqual(road_style({'highway': 'footway'})['widthM'], 1.8)
        self.assertEqual(road_style({})['surface'], 'unknown')

    def test_verified_pack_to_whole_models_with_road_omissions(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            xml = ET.Element('osm', version='0.6')
            for ident, n in self.nodes.items():
                ET.SubElement(xml, 'node', id=str(ident), lat=str(n['lat']), lon=str(n['lon']))
            for ident, refs, tags in [(42, self.way['refs'], self.way['tags']),
                                      (43, [1, 2], {'highway': 'primary'}),
                                      (44, [2, 3], {'highway': 'service', 'bridge': 'yes'}),
                                      (45, self.way['refs'], {'building': 'yes'})]:
                way = ET.SubElement(xml, 'way', id=str(ident))
                for n in refs:
                    ET.SubElement(way, 'nd', ref=str(n))
                for k, v in tags.items():
                    ET.SubElement(way, 'tag', k=k, v=v)
            relation = ET.SubElement(xml, 'relation', id='50')
            ET.SubElement(relation, 'tag', k='type', v='multipolygon')
            ET.SubElement(relation, 'member', type='way', ref='45', role='outer')
            ET.SubElement(relation, 'member', type='way', ref='999', role='inner')
            raw = root/'map.osm'
            raw.write_bytes(ET.tostring(xml))
            build_pack(raw, root/'pack', (0, 36), cell_size_m=1000)
            vendor = root/'three'
            (vendor/'package.json').parent.mkdir()
            (vendor/'package.json').write_text(json.dumps({'name': 'three', 'version': '0.180.0'}))
            for name in ('build/three.module.js', 'build/three.core.js',
                         'examples/jsm/controls/OrbitControls.js', 'LICENSE'):
                p = vendor/name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text('synthetic test vendor file')
            with self.assertRaisesRegex(ValueError, 'source receipt mismatch'):
                build(root/'pack', root/'bad-models', vendor, expected_receipt={'id': 'nakuru-bbbike-xml'})
            self.assertFalse((root/'bad-models').exists())
            result = build(root/'pack', root/'models', vendor)
            self.assertEqual(result['buildingModels'], 1)
            self.assertEqual(result['relationDeferrals'], {'multipolygon': 1})
            omissions = json.loads((root/'models/omissions.json').read_text())
            self.assertEqual(next(o for o in omissions if o['sourceId'] == 'relation/50')['missingMemberOccurrences'], 1)
            self.assertEqual(result['city']['id'], 'nakuru')
            kisumu = build(root/'pack', root/'kisumu-models', vendor, city='kisumu')
            self.assertEqual(kisumu['city']['id'], 'kisumu')
            self.assertEqual(kisumu['city']['name'], 'Kisumu')
            eldoret = build(root/'pack', root/'eldoret-models', vendor, city='eldoret')
            self.assertEqual(eldoret['city']['id'], 'eldoret')
            self.assertEqual(eldoret['buildingModels'], 1)
            self.assertEqual(eldoret['sourceFrameOriginLatLon'], [0, 36])
            self.assertEqual(kisumu['sourceFrameOriginLatLon'], [0, 36])  # actual fixture frame, not Nakuru's
            with self.assertRaisesRegex(ValueError, 'city mismatch'):
                build(root/'pack', root/'wrong-city', vendor, city='kisumu',
                      expected_receipt={'id': 'nakuru-bbbike-xml'})
            self.assertFalse((root/'wrong-city').exists())
            self.assertFalse(result['navigationReady'])
            self.assertFalse(result['constructionReady'])
            self.assertEqual(result['roadRendering']['grade-separated-fragments-not-rendered'], 1)
            tiles = [json.loads((root/'models'/s['file']).read_text()) for s in result['tiles']]
            models = [b for t in tiles for b in t['buildings']]
            self.assertEqual([m['sourceId'] for m in models], ['way/42'])
            self.assertEqual(len(models[0]['footprint']), 4)  # never cell fragments
            self.assertTrue((root/'models/vendor/THREE-LICENSE.txt').exists())
            with self.assertRaisesRegex(ValueError, 'output exists'):
                build(root/'pack', root/'models', vendor)


if __name__ == '__main__':
    unittest.main()
