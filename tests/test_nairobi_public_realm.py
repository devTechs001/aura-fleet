"""Synthetic ground/infrastructure retention contracts; not geographic evidence."""
import copy
import json
from pathlib import Path
import sys
import unittest
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_nairobi_public_realm import compile_realm, build, digest, FIELDS


class PublicRealmTests(unittest.TestCase):
    def setUp(self):
        self.city = {'id': 'nairobi', 'geo': {'referenceLat': -1.286389, 'referenceLon': 36.817223},
                     'source': {'mirrorSha256': 'synthetic'}}
        self.raw = {'nodes': {str(i + 1): {'lat': lat, 'lon': lon, 'tags': {}}
                             for i, (lat, lon) in enumerate([(-1.286, 36.817), (-1.286, 36.8171),
                                                            (-1.2859, 36.8171), (-1.2859, 36.817)])},
                    'ways': [{'id': 10, 'nodes': [1, 2, 3, 4, 1], 'tags': {'landuse': 'grass'}}]}

    def compile(self):
        return compile_realm(self.raw, self.city, [])

    def test_exact_source_closed_area_and_no_mutation(self):
        before = copy.deepcopy([self.raw, self.city]);r = self.compile()
        self.assertEqual(r['areas'][0]['nodeIds'], [1, 2, 3, 4, 1])
        self.assertEqual(r['areas'][0]['sourceGeometry'][0], [36.817, -1.286])
        self.assertEqual(r['areas'][0]['tags'], {'landuse': 'grass'})
        self.assertFalse(r['navigationReady']);self.assertFalse(r['collision']);self.assertFalse(r['surveyed'])
        self.assertEqual(r['evidenceSha256'], digest([r[k] for k in FIELDS]))
        self.assertEqual(r, self.compile());self.assertEqual([self.raw, self.city], before)
        for key in ['drains', 'islands', 'poles']:
            self.assertEqual(r[key], [], 'No infrastructure inferred from an empty gap')

    def test_explicit_island_drain_and_pole_evidence_only(self):
        self.raw['ways'][0]['tags'] = {'area:highway': 'traffic_island'}
        self.raw['ways'].append({'id': 11, 'nodes': [2, 3], 'tags': {'waterway': 'drain'}})
        self.raw['nodes']['4']['tags'] = {'power': 'pole'}
        r = self.compile()
        self.assertEqual([len(r[k]) for k in ['areas', 'islands', 'drains', 'poles']], [0, 1, 1, 1])
        self.assertEqual(r['drains'][0]['nodeIds'], [2, 3])
        self.assertEqual(r['poles'][0]['sourceId'], 'node/4')

    def test_open_bowtie_missing_relation_and_grade_are_not_repaired(self):
        for change in [lambda: self.raw['ways'][0]['nodes'].pop(),
                       lambda: self.raw['ways'][0].update(nodes=[1, 3, 2, 4, 1]),
                       lambda: self.raw['nodes'].pop('3'),
                       lambda: self.raw['ways'][0]['tags'].update(layer='1'),
                       lambda: self.raw.update(relations=[{'members': [{'type': 'way', 'ref': 10}]}])]:
            self.setUp();change();r = self.compile()
            self.assertEqual(r['areas'], []);self.assertEqual(len(r['deferred']), 1)

    def test_open_barrier_ways_and_gate_nodes_are_retained_not_closed(self):
        self.raw['ways'][0].update(nodes=[1, 2, 3], tags={'barrier': 'fence', 'fence_type': 'chain_link'})
        self.raw['nodes']['2']['tags'] = {'barrier': 'gate'}
        r = self.compile()
        self.assertEqual(r['barriers'][0]['nodeIds'], [1, 2, 3])
        self.assertEqual(r['barriers'][0]['gateNodeIds'], [2])
        self.assertEqual(r['barriers'][0]['tags']['fence_type'], 'chain_link')
        self.assertEqual(r['openings'][0]['sourceId'], 'node/2')
        self.assertEqual(r['barriers'][0]['points'][0], self.compile()['barriers'][0]['points'][0])
        self.assertNotEqual(r['barriers'][0]['points'][0], r['barriers'][0]['points'][-1])

    def test_elevated_fences_stay_deferred(self):
        self.raw['ways'][0].update(nodes=[1, 2], tags={'barrier': 'fence', 'layer': '1'})
        r = self.compile()
        self.assertEqual(r['barriers'], [])
        self.assertEqual(r['deferred'][0]['reason'], 'relation-grade-or-access-review')

    def test_nonlocal_and_wrong_city_rejected(self):
        self.raw['nodes']['1']['lon'] = 100
        with self.assertRaises(ValueError): self.compile()
        self.setUp();self.city['id'] = 'mombasa'
        with self.assertRaises(ValueError): self.compile()

    def test_tree_species_tag_and_position_retained(self):
        self.raw['nodes']['1']['tags'] = {'natural': 'tree', 'species': 'Croton megalocarpus'}
        tree = {'sourceId': 'node/1', 'position': [0, 0], 'heightM': 4.8}
        r = compile_realm(self.raw, self.city, [tree])
        self.assertEqual(r['trees'][0]['tags']['species'], 'Croton megalocarpus')
        self.assertEqual(r['trees'][0]['position'], [0, 0])
        self.assertNotIn('tags', tree)

    @unittest.skipUnless((ROOT / 'data/generated/nairobi_cbd_source_draft.json').exists(), 'pinned input unavailable')
    def test_pinned_reproduction(self):
        r = build()
        self.assertEqual([len(r[k]) for k in FIELDS], [67, 0, 0, 0, 268, 20, 12, 21, 8])
        self.assertEqual(len(r['supplementalSources']), 3)
        self.assertEqual(r, build())


if __name__ == '__main__': unittest.main()
