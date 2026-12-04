"""Source-bound presentation tests: synthetic data only, never fetch in CI."""
import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from nairobi_presentation import compile_presentation


class NairobiPresentationTests(unittest.TestCase):
    def inputs(self):
        raw = {'nodes': {'1': {'lat': 0, 'lon': 0}, '2': {'lat': 0, 'lon': .0001},
                         '3': {'lat': .0001, 'lon': .0001}, '4': {'lat': .0001, 'lon': 0}},
               'ways': [{'id': '100', 'nodes': ['1','2','3','4','1'],
                         'tags': {'building:part': 'yes', 'building:levels': '4'}},
                        {'id': '101', 'nodes': ['1','2','3'], 'tags': {'highway': 'footway'}},
                        {'id': '102', 'nodes': ['1','2','3','4','1'], 'tags': {'landuse': 'grass'}}]}
        world = {'geo': {'referenceLat': 0, 'referenceLon': 0},
                 'lanes': [{'id': 0, 'lanes': 2, 'source': {'tags': {'highway': 'secondary', 'lanes': '2', 'oneway': 'yes', 'surface': 'asphalt'}}}],
                 'environment': {'sourceBuildings': [{'sourceId': 'way/200',
                    'footprint': [[-1,-1],[20,-1],[20,20],[-1,20]]}]}}
        brief = {'landmarks': [{'sourceId': 'way/200', 'profile': 'source-parts', 'partWayIds': [100]}],
                 'manufacturing': {'parcel': None, 'drivableConnection': False}, 'roadStudies': []}
        return world, raw, brief

    def test_source_paths_parts_and_road_graph_are_preserved(self):
        world, raw, brief = self.inputs()
        original = copy.deepcopy((world,raw,brief))
        p = compile_presentation(world, raw, brief)
        self.assertEqual((world,raw,brief), original)
        self.assertEqual(len(p['footways']),1)
        self.assertEqual(p['footways'][0]['widthStatus'], 'artistic-2m-not-surveyed')
        self.assertEqual(len(p['greens']),1)
        self.assertEqual(p['landmarks'][0]['parts'][0]['heightM'],12.8)
        self.assertEqual(p['laneMarkings'],[0])
        self.assertIsNone(p['manufacturing']['parcel'])

    def test_missing_node_never_becomes_a_chord(self):
        world, raw, brief = self.inputs()
        raw['ways'][1]['nodes'] = ['1','999','3']
        p = compile_presentation(world,raw,brief)
        self.assertEqual(p['footways'],[])
        self.assertEqual(p['skippedInvalidPaths'],['way/101'])

    def test_unknown_lane_count_does_not_generate_paint(self):
        world, raw, brief = self.inputs()
        del world['lanes'][0]['source']['tags']['lanes']
        self.assertEqual(compile_presentation(world,raw,brief)['laneMarkings'],[])

    def test_no_bridge_or_crossing_paving_without_profile(self):
        for tags in [{'bridge':'yes'}, {'layer':'1'}, {'footway':'crossing'}, {'covered':'yes'}, {'access':'private'}]:
            world, raw, brief = self.inputs()
            raw['ways'][1]['tags'].update(tags)
            self.assertEqual(compile_presentation(world,raw,brief)['footways'],[])

    def test_unbound_landmark_is_not_guessed(self):
        world, raw, brief = self.inputs()
        brief['landmarks'][0]['sourceId']='way/missing'
        self.assertEqual(compile_presentation(world,raw,brief)['landmarks'],[])

    def test_candidate_identity_stays_explicit_and_locator_must_be_inside(self):
        world, raw, brief = self.inputs()
        entry = {'sourceId': 'way/200', 'name': 'Synthetic candidate', 'profile': 'otc-mall',
                 'identityStatus': 'candidate-location-match-not-source-named',
                 'locatorLatLon': [.00005, .00005]}
        brief['landmarks'] = [entry]
        output = compile_presentation(world, raw, brief)['landmarks'][0]
        self.assertEqual(output['identityStatus'], entry['identityStatus'])
        self.assertEqual(output['name'], 'Synthetic candidate')
        entry['locatorLatLon'] = [1, 1]
        with self.assertRaisesRegex(ValueError, 'locator no longer inside'):
            compile_presentation(world, raw, brief)

    def test_missing_or_outside_parts_fail_closed(self):
        world, raw, brief = self.inputs()
        raw['ways'][0]['nodes'][1]='999'
        with self.assertRaisesRegex(ValueError,'does not fit'):
            compile_presentation(world,raw,brief)
        world, raw, brief = self.inputs()
        raw['nodes']['2']['lon']=1
        with self.assertRaisesRegex(ValueError,'does not fit'):
            compile_presentation(world,raw,brief)

    def test_part_height_and_min_level_not_silently_invented(self):
        for tags in [{}, {'height':'nan'}, {'height':'500'}, {'height':'20','building:min_level':'3'}]:
            world, raw, brief = self.inputs()
            raw['ways'][0]['tags']=tags
            with self.assertRaises(ValueError):
                compile_presentation(world,raw,brief)

    def test_library_frontage_binds_to_adjacent_source_node_ids(self):
        world, raw, brief = self.inputs()
        raw['ways'].append({**copy.deepcopy(raw['ways'][0]), 'id':'200'})
        brief['landmarks'] = [{'sourceId':'way/200', 'profile':'mcmillan-library', 'frontEdgeNodeIds':['1','2']}]
        self.assertEqual(compile_presentation(world,raw,brief)['landmarks'][0]['frontEdge'],[0,1])
        for nodes in [['1','999'],['1','3']]:
            brief['landmarks'][0]['frontEdgeNodeIds']=nodes
            with self.assertRaisesRegex(ValueError,'frontage'):
                compile_presentation(world,raw,brief)
