"""Bounded all-pairs studies must never become invented driving connections."""
import copy
from html.parser import HTMLParser
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build_intercity_network import (CATALOG, RAW, build_network, enumerate_pairs,
                                     source_segments, validate_catalog)
from build_intercity_review import render_review
from city_context_sources import load_verified


def fixture():
    catalog = {'schemaVersion': 1, 'kind': 'kenya-intercity-route-research', 'scope': 'Test finite graph',
               'cities': [{'id': i, 'name': i.upper(), 'originLatLon': [-1, 36 + n * .1]} for n, i in enumerate('abc')],
               'evidence': [{'id': 'e', 'title': 'Test evidence', 'url': 'https://example.com', 'type': 'synthetic', 'scope': 'test only'}],
               'corridors': [{'id': 'ab', 'name': 'A-B', 'cities': ['a', 'b'], 'reviewAreas': [], 'evidenceIds': ['e']}]}
    roads = {'features': [{'properties': {'osm_id': 'way/1'}, 'geometry': {'coordinates': [[36, -1], [36.1, -1]]}}]}
    settlements = {'features': [{'properties': {'name': c['name'], 'place': 'city', 'osm_id': 'node/' + c['id']},
                                'geometry': {'coordinates': [c['originLatLon'][1], c['originLatLon'][0]]}} for c in catalog['cities']]}
    return catalog, roads, settlements


def leg(ident, a, b, parts=None, admitted=True):
    parts = parts or [[[36, -1], [36.1, -1]]]
    return {'id': ident, 'cities': [a, b], 'geometryParts': parts, 'gapCount': len(parts) - 1,
            'admittedToStudyGraph': admitted, 'selectedSourceLengthKm': 2}


class NetworkTests(unittest.TestCase):
    def test_all_pairs_parallel_legs_and_cycles(self):
        legs = [leg('ab', 'a', 'b'), leg('ab-alt', 'a', 'b'), leg('bc', 'b', 'c'), leg('ca', 'c', 'a')]
        pairs = enumerate_pairs(dict.fromkeys('abc'), legs)
        self.assertEqual(len(pairs), 3)
        self.assertEqual([p['chainCount'] for p in pairs], [3, 3, 3])
        for pair in pairs:
            self.assertFalse(pair['drivable'])
            for chain in pair['chains']:
                self.assertEqual(len(chain['cities']), len(set(chain['cities'])))
                self.assertFalse(chain['directionAccessVerified'])
                self.assertFalse(chain['navigationReady'])

    def test_withheld_legs_do_not_hide_uncovered_pairs(self):
        pairs = enumerate_pairs(dict.fromkeys('abc'), [leg('ab', 'a', 'b', admitted=False)])
        self.assertEqual(len(pairs), 3)
        self.assertTrue(all(p['chainCount'] == 0 and p['status'] == 'awaiting-source-study' for p in pairs))

    def test_reverse_view_join_uses_actual_oriented_endpoints(self):
        legs = [leg('ba', 'b', 'a', [[[36, -1], [36.1, -1]]]),
                leg('bc', 'b', 'c', [[[36.01, -1], [36.2, -1]]])]
        pair = next(p for p in enumerate_pairs(dict.fromkeys('abc'), legs) if p['cities'] == ['a', 'c'])
        chain = pair['chains'][0]
        self.assertTrue(chain['legs'][0]['reversed'])
        join = chain['cityJoins'][0]
        self.assertEqual(join['fromLonLat'], [36, -1])
        self.assertEqual(join['toLonLat'], [36.01, -1])
        self.assertAlmostEqual(join['endpointSeparationM'], 1111.78, delta=1)
        self.assertEqual(join['atCity'], 'b')
        self.assertFalse(join['connectorAdded'])
        self.assertEqual(chain['unmatchedCityJoinCount'], 1)

    def test_exact_city_join_not_promoted_to_drivable(self):
        pairs = enumerate_pairs(dict.fromkeys('abc'), [leg('ab', 'a', 'b'), leg('cb', 'c', 'b')])
        chain = next(p for p in pairs if p['cities'] == ['a', 'c'])['chains'][0]
        self.assertEqual(chain['unmatchedCityJoinCount'], 0)
        self.assertFalse(chain['drivable'])

    def test_catalog_validation(self):
        for mutate in [lambda c: c['corridors'].append(copy.deepcopy(c['corridors'][0])),
                       lambda c: c['corridors'][0].update(evidenceIds=['unknown']),
                       lambda c: c['corridors'][0].update(cities=['a', 'a']),
                       lambda c: c['cities'].append(copy.deepcopy(c['cities'][0])),
                       lambda c: c['evidence'][0].update(url='javascript:bad')]:
            catalog, _, _ = fixture()
            mutate(catalog)
            with self.assertRaises(ValueError):
                validate_catalog(catalog)

    def test_required_missing_anchor_is_withheld_not_dropped(self):
        catalog, roads, settlements = fixture()
        catalog['corridors'][0]['reviewAreas'] = ['Missing']
        with patch('build_intercity_network.extract_corridor', side_effect=AssertionError('must not extract')):
            report, document = build_network(catalog, roads, settlements)
        c = report['corridors'][0]
        self.assertFalse(c['admittedToStudyGraph'])
        self.assertEqual(c['geometryParts'], [])
        self.assertEqual(c['droppedWaypoints'], ['Missing'])
        self.assertEqual(c['reviewAnchors'][1]['status'], 'missing')
        self.assertEqual(report['network']['coveredPairCount'], 0)

    def test_restricted_corridor_is_withheld_even_with_anchors(self):
        catalog, roads, settlements = fixture()
        catalog['corridors'][0]['withheldReason'] = 'Park permission not verified'
        report, _ = build_network(catalog, roads, settlements)
        self.assertEqual(report['corridors'][0]['sourceError'], 'Park permission not verified')
        self.assertFalse(report['corridors'][0]['admittedToStudyGraph'])

    def test_provenance_and_input_immutability(self):
        catalog, roads, settlements = fixture()
        before = copy.deepcopy((catalog, roads, settlements))
        report, _ = build_network(catalog, roads, settlements)
        c = report['corridors'][0]
        self.assertEqual(c['sourceWayIds'], ['way/1'])
        self.assertEqual(c['reviewAnchors'][0]['sourceIds'], ['node/a'])
        self.assertEqual((catalog, roads, settlements), before)
        c['geometryParts'][0][0][0] = 0
        self.assertEqual(roads, before[1])

    def test_invented_geometry_is_rejected(self):
        catalog, roads, settlements = fixture()
        fake = {'id': 'ab', 'cities': ['a', 'b'], 'geometryParts': [[[36, -1], [37, -1]]],
                'gapCount': 0, 'reaches': True}
        with patch('build_intercity_network.extract_corridor', return_value=fake):
            with self.assertRaisesRegex(ValueError, 'absent from pinned source'):
                build_network(catalog, roads, settlements)

    def test_page_escapes_expanded_research_content(self):
        catalog, roads, settlements = fixture()
        catalog['cities'][0]['name'] = '<script>bad</script>'
        catalog['corridors'][0]['researchNote'] = '<img src=x onerror=bad>'
        catalog['evidence'][0]['title'] = '<script>bad</script>'
        catalog['corridors'][0]['withheldReason'] = '<script>bad</script>'
        report, _ = build_network(catalog, roads, settlements)
        page = render_review(report)
        self.assertNotIn('<script>', page)
        self.assertNotIn('<img', page)
        self.assertIn('&lt;script&gt;', page)
        self.assertIn('All city pairs', page)
        self.assertIn('Withheld:', page)
        self.assertIn('No connector is drawn', page)

    def test_source_identity_required(self):
        _, roads, _ = fixture()
        roads['features'][0]['properties'] = {}
        with self.assertRaises(ValueError):
            source_segments(roads)

    def test_checked_in_catalog_has_seven_cities_and_evidence_for_every_study(self):
        catalog = json.loads(CATALOG.read_text())
        cities = validate_catalog(catalog)
        self.assertEqual(set(cities), {'nairobi', 'nakuru', 'mombasa', 'malindi', 'kisumu', 'eldoret', 'kakamega'})
        self.assertEqual(len(catalog['corridors']), 15)
        self.assertTrue(all(c['drivable'] is False for c in catalog['corridors']))

    @unittest.skipUnless((RAW / 'roads_major.geojson').exists(), 'pinned raw source not acquired')
    def test_real_pinned_sources_cover_every_pair_without_connectors(self):
        report, _ = build_network(json.loads(CATALOG.read_text()), load_verified(RAW / 'roads_major.geojson'), load_verified(RAW / 'settlements.geojson'))
        net = report['network']
        self.assertEqual(net['pairCount'], 21)
        self.assertEqual(net['coveredPairCount'], 21)
        self.assertEqual(net['chainCount'], 201)
        self.assertEqual(report['connectorsAdded'], 0)
        blocked = {c['id']: c for c in report['corridors'] if not c['admittedToStudyGraph']}
        self.assertIn('malindi-tsavo', blocked)
        self.assertEqual(blocked['malindi-garissa']['droppedWaypoints'], ['Bura'])
        for pair in net['pairs']:
            for chain in pair['chains']:
                self.assertFalse(chain['drivable'])
                self.assertFalse(any(l['corridorId'] in blocked for l in chain['legs']))
        # One SVG polyline per original part, never across source or city gaps.
        class Lines(HTMLParser):
            count = 0
            def handle_starttag(self, tag, attrs):
                if tag == 'polyline':
                    self.count += 1
                if tag in ('line', 'path'):
                    raise AssertionError('Unexpected connector-capable element')
        parser = Lines()
        parser.feed(render_review(report))
        self.assertEqual(parser.count, sum(c['partCount'] for c in report['corridors']))


if __name__ == '__main__':
    unittest.main()
