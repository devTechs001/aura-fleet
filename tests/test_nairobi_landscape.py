"""Network-free batch-12 compiler fixtures. No real geometry is committed here."""
import copy
import csv
import hashlib
import io
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from build_nairobi_landscape import compile_landscape


class LandscapeTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((Path(__file__).resolve().parents[1]/'data/sources/nairobi_landscape_expansion.json').read_text())
        self.plan['cbdRoadWayIds'] = [1, 2, 3]
        self.plan['airportRoadWayIds'] = [4]
        self.major = {'repository': 'fixture/map', 'commit': 'pinned', 'attribution': 'OSM', 'dataLicense': 'ODbL', 'originalOsmSnapshotDate': None, 'generationNote': 'simplified', 'limitations': [], 'files': {}}
        self.park = {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {'osm_id': 'relation/21601065', 'name': 'Nairobi National Park'}, 'geometry': {'type': 'Polygon', 'coordinates': [[[36.8, -1.34], [36.9, -1.34], [36.9, -1.4], [36.8, -1.4], [36.8, -1.34]]]}}]}
        self.roads = {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {'osm_id': 'way/4', 'name': 'Airport South Road', 'highway': 'primary'}, 'geometry': {'type': 'LineString', 'coordinates': [[36.91, -1.32], [36.92, -1.32]]}}]}
        self.cbd = {'osm3s': {'timestamp_osm_base': '2026-10-25T00:00:00Z'}, 'elements': []}
        for i, name in enumerate(['Parliament Road', 'City Hall Way', 'River Road'], 1):
            self.cbd['elements'].append({'type': 'way', 'id': i, 'nodes': [i*10, i*10+1], 'geometry': [{'lat': -1.29+i*.001, 'lon': 36.82}, {'lat': -1.29+i*.001, 'lon': 36.821}], 'tags': {'highway': 'tertiary', 'name': name}})
        self.runway = {'id': '237261', 'airport_ident': 'HKJK', 'closed': '0', 'surface': 'ASP', 'le_ident': '06', 'he_ident': '24', 'width_ft': '148', 'le_longitude_deg': '36.9164', 'le_latitude_deg': '-1.32759', 'he_longitude_deg': '36.9463', 'he_latitude_deg': '-1.30571'}

    def raw(self):
        p, r, c = [json.dumps(v).encode() for v in (self.park, self.roads, self.cbd)]
        b = io.StringIO()
        writer = csv.DictWriter(b, fieldnames=list(self.runway))
        writer.writeheader()
        writer.writerow(self.runway)
        runway = b.getvalue().encode()
        self.major['files'] = {n: {'sha256': hashlib.sha256(v).hexdigest()} for n, v in [('protected_areas.geojson', p), ('roads_major.geojson', r)]}
        self.plan['cbdRoadSource']['sha256'] = hashlib.sha256(c).hexdigest()
        self.plan['runwaySource']['sha256'] = hashlib.sha256(runway).hexdigest()
        return p, r, c, runway

    def compile(self, **kwargs):
        raw = self.raw()
        return compile_landscape(self.plan, *raw, self.major, **kwargs)

    def test_complete_source_provenance_no_mutation_or_topology(self):
        raw = self.raw()
        before = copy.deepcopy((self.plan, self.major))
        result = compile_landscape(self.plan, *raw, self.major)
        self.assertEqual(before, (self.plan, self.major))
        self.assertEqual(result['park']['sourceGeometry'], self.park['features'][0]['geometry'])
        self.assertEqual(result['cbdRoads'][0]['sourceGeometry'], self.cbd['elements'][0]['geometry'])
        self.assertEqual(result['cbdRoads'][0]['nodeIds'], [10, 11])
        self.assertEqual(result['runway']['sourceRow'], self.runway)
        self.assertAlmostEqual(result['runway']['widthM'], 45.1104)
        self.assertEqual(len(result['references']), 5)
        self.assertTrue(all(r['userIdentityConfirmed'] is (r['kind'] == 'terminal') for r in result['references']))
        for k in ['mapPlacement', 'collision', 'navigationReady']:
            self.assertIs(result[k], False)
        self.assertEqual(result['connectionPolicy'], 'none-no-inferred-joins')
        self.assertIs(result['kit']['mapPlacement'], False)
        self.assertIn('not a legal survey', result['park']['status'])

    def test_every_source_checksum_is_enforced(self):
        for index in range(4):
            with self.subTest(index=index):
                raw = list(self.raw())
                raw[index] += b' '
                with self.assertRaisesRegex(ValueError, 'SHA-256'):
                    compile_landscape(self.plan, *raw, self.major)

    def test_duplicate_missing_existing_or_excessive_roads_rejected(self):
        for values in ([1, 1], [999], list(range(1, 302)), [True], []):
            with self.subTest(values=values[:3]):
                self.plan['cbdRoadWayIds'] = values
                with self.assertRaises(ValueError):
                    self.compile()
        self.plan['cbdRoadWayIds'] = [1, 2, 3]
        with self.assertRaisesRegex(ValueError, 'Repeated existing'):
            self.compile(excluded_roads=['way/1'])

    def test_park_no_unclosed_ring_nonfinite_vertices_or_dropped_holes(self):
        original = copy.deepcopy(self.park)
        for mutate in [lambda g: g['coordinates'][0].pop(), lambda g: g['coordinates'].append(g['coordinates'][0][:]), lambda g: g['coordinates'][0][1].__setitem__(0, float('nan')), lambda g: g.__setitem__('type', 'MultiPolygon')]:
            self.park = copy.deepcopy(original)
            mutate(self.park['features'][0]['geometry'])
            with self.assertRaises(ValueError):
                self.compile()

    def test_elevated_tunnel_incomplete_and_repeated_node_roads_not_flattened(self):
        original = copy.deepcopy(self.cbd)
        for mutate in [lambda w: w['tags'].__setitem__('bridge', 'yes'), lambda w: w['tags'].__setitem__('tunnel', 'yes'), lambda w: w['tags'].__setitem__('layer', '1'), lambda w: w['nodes'].pop(), lambda w: w['nodes'].__setitem__(1, 10), lambda w: w['geometry'][0].__setitem__('lon', 40)]:
            self.cbd = copy.deepcopy(original)
            mutate(self.cbd['elements'][0])
            with self.assertRaises(ValueError):
                self.compile()

    def test_closed_source_road_is_retained_not_opened(self):
        w = self.cbd['elements'][0]
        w['geometry'] += [{'lat': -1.288, 'lon': 36.82}, w['geometry'][0].copy()]
        w['nodes'] += [12, 10]
        result = self.compile()['cbdRoads'][0]
        self.assertEqual(result['points'][0], result['points'][-1])
        self.assertEqual(result['nodeIds'], w['nodes'])

    def test_wrong_airport_closed_runway_invalid_width_coordinates_rejected(self):
        original = self.runway.copy()
        for key, value in [('airport_ident', 'HKNW'), ('closed', '1'), ('width_ft', 'nan'), ('le_longitude_deg', '37.1')]:
            self.runway = original.copy()
            self.runway[key] = value
            with self.assertRaises(ValueError):
                self.compile()

    def test_candidates_not_promoted_and_detached_kit_not_mapped(self):
        self.plan['references'][1]['userIdentityConfirmed'] = True
        with self.assertRaises(ValueError):
            self.compile()
        self.plan['references'][1]['userIdentityConfirmed'] = False
        self.plan['kit']['mapPlacement'] = True
        with self.assertRaisesRegex(ValueError, 'detached'):
            self.compile()


if __name__ == '__main__':
    unittest.main()
