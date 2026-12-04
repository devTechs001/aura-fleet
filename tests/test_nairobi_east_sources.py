"""Offline synthetic geometry only; no external map payload is committed/fetched."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from acquire_nairobi_draft import convert_mirror
from import_osm_world import compile_world
from nairobi_east_sources import expand_mirror, annotate_roads


class EasternSourcesTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.lat, self.lon = -1.286389, 36.817223
        self.base = {'nodes': {
            '1': {'lat': self.lat, 'lon': self.lon, 'tags': {}},
            '2': {'lat': self.lat, 'lon': self.lon+.001, 'tags': {'highway': 'crossing'}}},
            'ways': [{'id': '100', 'nodes': ['1', '2'], 'tags': {'highway': 'residential'}}]}
        # The two new ways share node 2/3. Node 4 is geometrically identical
        # to node 3 but has a different identity: it MUST NOT connect to it.
        self.data = {'osm3s': {'timestamp_osm_base': '2026-10-26T03:13:20Z'}, 'elements': [
            {'type': 'way', 'id': 200, 'nodes': [2, 3], 'tags': {'highway': 'residential', 'oneway': 'yes'},
             'geometry': [{'lat': self.lat, 'lon': self.lon+.001}, {'lat': self.lat, 'lon': self.lon+.002}]},
            {'type': 'way', 'id': 201, 'nodes': [4, 5], 'tags': {'highway': 'residential', 'oneway': 'yes'},
             'geometry': [{'lat': self.lat, 'lon': self.lon+.002}, {'lat': self.lat, 'lon': self.lon+.003}]}]}
        self.spec = {'filename': 'roads.json', 'url': 'https://example.invalid/pinned-synthetic',
                     'roadWayIds': [200, 201], 'reviewedCoordinateNodeIds': []}
        self.save()

    def save(self):
        raw = json.dumps(self.data).encode()
        (self.root/'roads.json').write_bytes(raw)
        self.spec['sha256'] = hashlib.sha256(raw).hexdigest()
        self.manifest = self.root/'manifest.json'
        self.manifest.write_text(json.dumps({'files': [self.spec], 'attribution': 'Synthetic fixture', 'dataLicense': 'synthetic-test'}))

    def expand(self):
        return expand_mirror(self.base, self.manifest, self.root)

    def test_complete_geometry_identity_only_and_per_lane_provenance(self):
        before = copy.deepcopy(self.base)
        merged, sources, updates = self.expand()
        self.assertEqual(self.base, before)
        self.assertEqual(updates, [])
        self.assertEqual(merged['ways'][0], before['ways'][0])
        self.assertEqual(merged['nodes']['2']['tags'], {'highway': 'crossing'})
        xml = self.root/'synthetic.osm'
        convert_mirror(merged, xml)
        world = compile_world(xml, [self.lat, self.lon], source_url='synthetic-fixture', source_date=None, synthetic=True)
        annotate_roads(world, sources)
        incoming = next(l for l in world['lanes'] if l['source']['wayId'] == 100 and l['source']['direction'] == 1)
        added = next(l for l in world['lanes'] if l['source']['wayId'] == 200)
        separate = next(l for l in world['lanes'] if l['source']['wayId'] == 201)
        self.assertIn(added['id'], incoming['next'])
        self.assertNotIn(separate['id'], added['next'])
        self.assertEqual(added['next'], [])
        self.assertNotIn('acquisition', incoming['source'])
        self.assertEqual(added['source']['acquisition']['sha256'], self.spec['sha256'])
        self.assertEqual(added['source']['acquisition']['snapshotDate'], self.data['osm3s']['timestamp_osm_base'])
        world['geo']['features'].append({'id': 'way/200'})
        annotate_roads(world, sources)
        self.assertEqual(world['geo']['features'][-1]['acquisition']['sha256'], self.spec['sha256'])

    def test_reviewed_node_refresh_is_small_source_exact_and_audited(self):
        self.data['elements'][0]['geometry'][0]['lat'] += .00001
        self.save()
        with self.assertRaisesRegex(ValueError, 'Unreviewed'):
            self.expand()
        self.spec['reviewedCoordinateNodeIds'] = [2]
        self.save()
        merged, _, updates = self.expand()
        self.assertEqual(merged['nodes']['2']['lat'], self.data['elements'][0]['geometry'][0]['lat'])
        self.assertEqual(updates[0]['nodeId'], 2)
        self.assertEqual(updates[0]['previousLatLon'], [self.lat, self.lon+.001])
        self.assertLess(updates[0]['distanceM'], 3)
        self.data['elements'][0]['geometry'][0]['lat'] += .001
        self.save()
        with self.assertRaisesRegex(ValueError, 'Unreviewed'):
            self.expand()

    def test_duplicate_existing_or_missing_way_fails_closed(self):
        for ids in [[200, 200], [999]]:
            self.spec['roadWayIds'] = ids
            self.save()
            with self.assertRaisesRegex(ValueError, 'Missing/duplicate'):
                self.expand()
        self.spec['roadWayIds'] = [200, 201]
        self.base['ways'][0]['id'] = '200'
        self.save()
        with self.assertRaisesRegex(ValueError, 'replace existing'):
            self.expand()

    def test_no_chords_nonfinite_far_or_elevated_import(self):
        original = copy.deepcopy(self.data)
        for mutate in [lambda e: e['geometry'].pop(),
                       lambda e: e['geometry'][0].__setitem__('lat', float('nan')),
                       lambda e: e['geometry'][0].__setitem__('lon', 37.5),
                       lambda e: e['tags'].__setitem__('bridge', 'yes'),
                       lambda e: e['tags'].__setitem__('layer', '1')]:
            self.data = copy.deepcopy(original)
            mutate(self.data['elements'][0])
            self.save()
            with self.assertRaises(ValueError):
                self.expand()

    def test_inconsistent_shared_coordinates_and_tampering_rejected(self):
        self.data['elements'][1]['nodes'][0] = 3
        self.data['elements'][1]['geometry'][0]['lon'] += .00001
        self.save()
        with self.assertRaisesRegex(ValueError, 'Conflicting'):
            self.expand()
        (self.root/'roads.json').write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            self.expand()


if __name__ == '__main__':
    unittest.main()
