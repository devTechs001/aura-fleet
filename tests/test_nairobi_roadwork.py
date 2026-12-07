"""Synthetic compiler contracts; fixtures are not Kenyan infrastructure evidence."""
import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_nairobi_roadwork import compile_roadwork, build
from import_osm_world import LocalFrame


class NairobiRoadworkTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((ROOT / 'data/sources/nairobi_roadwork.json').read_text())
        self.source = {'sha256': self.plan['sourceSha256']}
        self.raw = {'nodes': {str(i): {'lat': -1.286389 + i * .0001, 'lon': 36.817223, 'tags': {}} for i in range(1, 9)},
                    'ways': [{'id': '11', 'nodes': ['1', '2', '3'], 'tags': {'highway': 'residential'}},
                             {'id': '12', 'nodes': ['3', '4'], 'tags': {'highway': 'footway'}},
                             {'id': '13', 'nodes': ['4', '5', '6', '4'], 'tags': {'natural': 'water'}},
                             {'id': '14', 'nodes': ['7', '8'], 'tags': {'waterway': 'drain'}}]}
        self.raw['nodes']['1']['tags'] = {'highway': 'street_lamp'}
        frame = LocalFrame(-1.286389, 36.817223)
        pts = [[round(v, 3) for v in frame.project(self.raw['nodes'][str(n)]['lat'], 36.817223)] for n in (1, 2, 3)]
        self.city = {'id': 'nairobi', 'source': {'mirrorSha256': self.source['sha256']},
                     'geo': {'referenceLat': -1.286389, 'referenceLon': 36.817223},
                     'lanes': [{'source': {'wayId': 11, 'nodeIds': [1, 2, 3], 'tags': {'highway': 'residential'}}, 'points': pts}]}

    def compile(self):
        return compile_roadwork(self.raw, self.city, self.plan, self.source, [])

    def test_exact_original_source_identity_partition_and_no_mutation(self):
        before = copy.deepcopy([self.raw, self.city, self.plan, self.source])
        r = self.compile()
        self.assertEqual([len(r[k]) for k in ('roads', 'paths', 'lamps', 'waterGuards', 'waterReferences', 'drainageReferences')], [1, 1, 1, 1, 0, 1])
        self.assertEqual(r['roads'][0]['nodeIds'], [1, 2, 3])
        self.assertEqual(r['roads'][0]['sourceGeometry'][0], [36.817223, -1.286289])
        self.assertEqual(len(r['evidenceSha256']), 64)
        self.assertFalse(r['newDrainGeometry'])
        self.assertFalse(r['newFlyoverDecks'])
        self.assertEqual([self.raw, self.city, self.plan, self.source], before)
        self.assertEqual(r, self.compile())

    def test_bad_policy_frame_views_and_canonical_binding_rejected(self):
        for change in [lambda: self.plan.update(collision=True), lambda: self.plan.update(publicAccessVerified=True),
                       lambda: self.plan.update(sourceSha256='bad'), lambda: self.plan['views'].reverse(),
                       lambda: self.plan['views'][0].update(distanceM=float('inf')),
                       lambda: self.city['geo'].update(referenceLat=-4.055), lambda: self.city.update(id='mombasa'),
                       lambda: self.city['lanes'][0]['source']['tags'].update(name='invented'),
                       lambda: self.city['lanes'][0]['points'][0].__setitem__(0, 50)]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()

    def test_missing_duplicate_nonfinite_and_open_water_not_repaired(self):
        self.raw['ways'][2]['nodes'].pop()
        r = self.compile()
        self.assertEqual(len(r['waterGuards']), 0)
        self.assertEqual(len(r['waterReferences']), 1)
        for change in [lambda: self.raw['nodes'].pop('2'), lambda: self.raw['ways'].append(self.raw['ways'][0]),
                       lambda: self.raw['nodes']['2'].update(lat=float('nan'))]:
            self.setUp()
            change()
            with self.assertRaises((ValueError, KeyError)):
                self.compile()

    def test_shared_grade_node_holds_not_flattened(self):
        self.raw['ways'][1]['tags']['bridge'] = 'yes'
        r = self.compile()
        self.assertEqual(r['roads'][0]['gradeContextSourceIds'], ['way/12'])
        self.assertEqual(r['paths'][0]['tags']['bridge'], 'yes')

    @unittest.skipUnless((ROOT / 'data/raw/nairobi-cbd-mirror.json').exists(), 'pinned local input not acquired')
    def test_optional_pinned_reproduction(self):
        r = build()
        self.assertEqual([len(r[k]) for k in ('roads', 'paths', 'lamps', 'trees', 'waterGuards', 'waterReferences', 'drainageReferences')], [773, 162, 3, 268, 20, 1, 0])
        self.assertEqual(len(r['supplementalSources']), 3)


if __name__ == '__main__':
    unittest.main()
