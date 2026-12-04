"""Synthetic atlas compilation/IO tests. No Kenyan source geometry is bundled."""
import copy
import hashlib
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'tools'))
import build_kenya_atlas as atlas
from import_osm_world import LocalFrame


def fixture():
    return {'type': 'FeatureCollection', 'crs': {'properties': {'name': 'test:CRS84'}},
            'features': [
                {'type': 'Feature', 'properties': {'OBJECTID': 1, 'RdName24_1': 'Synthetic Road',
                 'CountyNa_1': 'Nairobi', 'Year': 2023, 'custom': 'keep me'},
                 'geometry': {'type': 'MultiLineString', 'coordinates': [
                     [[36.817223, -1.286389], [36.8175, -1.2862], [36.818, -1.286]],
                     [[36.91, -1.28], [36.92, -1.28]]]}},
                {'type': 'Feature', 'properties': {'OBJECTID': 2, 'RdName24_1': 'Outer Test', 'CountyNa_1': 'Kiambu'},
                 'geometry': {'type': 'MultiLineString', 'coordinates': [[[36.7, -1.1], [36.71, -1.1]]]}}
            ]}


def spec_for(data):
    raw = json.dumps(data).encode()
    spec = {'sha256': hashlib.sha256(raw).hexdigest(), 'declaredCrs': 'test:CRS84',
            'originLatLon': [-1.286389, 36.817223], 'url': 'synthetic:fixture',
            'retrievedDate': '2026-12-03', 'originalSnapshotDate': None,
            'license': 'synthetic test only', 'attribution': 'synthetic', 'limitations': []}
    return raw, spec


def compile_(data=None):
    raw, spec = spec_for(data or fixture())
    return atlas.compile_atlas(raw, spec, {'views': [{'id': 'test', 'name': 'Test target',
        'latLon': [-1.286389, 36.817223], 'distanceM': 3000}], 'countyTargets': []})


class AtlasTests(unittest.TestCase):
    def test_source_positions_identity_properties_and_no_routing(self):
        index, files = compile_()
        roads = [r for t in index['tiles'] for r in files[t['file']]['roads']]
        self.assertEqual(len(roads), 2)
        r = next(r for r in roads if r['id'] == 'inventory/1')
        self.assertEqual(len(r['parts']), 2)  # no synthetic line over 10 km gap
        self.assertEqual(r['properties']['custom'], 'keep me')
        self.assertEqual(r['parts'][0][0], [0, 0])
        expected = LocalFrame(-1.286389, 36.817223).project(-1.2862, 36.8175)
        for actual, exp in zip(r['parts'][0][1], expected):
            self.assertAlmostEqual(actual, exp, delta=0.00051)
        self.assertNotIn('next', r)
        self.assertNotIn('lanes', index)
        self.assertFalse(index['navigationReady'])
        self.assertFalse(index['redistributionApproved'])
        self.assertIsNone(index['source']['originalSnapshotDate'])
        self.assertEqual(index['summary']['yearAttributes']['2023'], 1)
        self.assertEqual(index['views'][0]['target'], [0, 0])

    def test_ownership_is_unique_not_border_clipping(self):
        index, files = compile_()
        ids = [r['id'] for t in index['tiles'] for r in files[t['file']]['roads']]
        self.assertEqual(len(ids), len(set(ids)))
        # First source feature deliberately spans ownership cells; both parts retained.
        detail = next(r for t in index['tiles'] for r in files[t['file']]['roads'] if r['id']=='inventory/1')
        self.assertEqual(sum(map(len, detail['parts'])), 5)
        overview = files[index['overview']]['roads']
        for road in overview:
            self.assertTrue(any(r['id']==road['id'] for r in files[road['detailFile']]['roads']))
        self.assertEqual(index['summary']['detailPointCount'], 7)

    def test_overview_only_simplification_and_endpoint_preservation(self):
        points = [[0, 0], [10, 1], [20, 0], [30, 20], [40, 0]]
        simple = atlas.simplify(points, 5)
        self.assertEqual(simple[0], points[0]); self.assertEqual(simple[-1], points[-1])
        self.assertIn([30, 20], simple)
        self.assertNotIn([10, 1], simple)
        self.assertEqual(len(points), 5)  # never mutate input

    def test_crs_axis_duplicate_and_nonfinite_rejection(self):
        for case in ('crs', 'axis', 'duplicate', 'nan', 'geometry', 'bool', 'extent', 'empty'):
            data = fixture()
            if case == 'crs': data['crs']['properties']['name'] = 'unknown'
            if case == 'axis': data['features'][0]['geometry']['coordinates'][0][0] = [-1.286, 36.817]
            if case == 'duplicate': data['features'][1]['properties']['OBJECTID'] = 1
            if case == 'nan': data['features'][0]['geometry']['coordinates'][0][0] = [float('nan'), -1.28]
            if case == 'geometry': data['features'][0]['geometry']['type'] = 'Polygon'
            if case == 'bool': data['features'][0]['geometry']['coordinates'][0][0] = [True, -1.28]
            if case == 'extent': data['features'][0]['geometry']['coordinates'][0][0] = [41, -1.28]
            if case == 'empty': data['features'][0]['geometry']['coordinates'] = []
            with self.subTest(case=case), self.assertRaises(ValueError): compile_(data)

    def test_collapse_recorded_and_empty_output_rejected(self):
        data = fixture(); data['features'][0]['geometry']['coordinates'].append([[36.8, -1.2], [36.8, -1.2]])
        index, _ = compile_(data)
        self.assertEqual(index['summary']['discardedCollapsedPartCount'], 1)
        data['features'] = data['features'][:1]
        data['features'][0]['geometry']['coordinates'] = [[[36.8, -1.2], [36.8, -1.2]]]
        with self.assertRaisesRegex(ValueError, 'noncollapsed'): compile_(data)

    def test_deterministic_generation_and_changed_source_binding(self):
        a, files_a = compile_(); b, files_b = compile_()
        self.assertEqual(a, b); self.assertEqual(files_a, files_b)
        data = fixture(); data['features'][0]['geometry']['coordinates'][0][0][0] += .0001
        c, _ = compile_(data)
        self.assertNotEqual(a['generation'], c['generation'])
        self.assertEqual(set(a['summary']['byCountyAttribute']), {'Nairobi', 'Kiambu'})
        self.assertNotIn('Kajiado', a['summary']['byCountyAttribute'])

    def test_offline_build_and_failed_validation_preserves_prior_index(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp); raw, spec = spec_for(fixture())
            source, manifest, plan, output = [folder/n for n in ('source.json', 'manifest.json', 'plan.json', 'atlas')]
            source.write_bytes(raw); manifest.write_text(json.dumps(spec)); plan.write_text('{}')
            with patch.object(atlas.urllib.request, 'urlopen', side_effect=AssertionError('offline build fetched')):
                index = atlas.build(source, output, manifest, plan)
            before = (output/'index.json').read_bytes()
            self.assertEqual(json.loads(before)['generation'], index['generation'])
            for entry in index['tiles']:
                self.assertTrue((output/entry['file']).exists())
            source.write_bytes(raw+b' ')
            with self.assertRaisesRegex(ValueError, 'SHA-256'):
                atlas.build(source, output, manifest, plan)
            self.assertEqual((output/'index.json').read_bytes(), before)

    def test_fetch_hash_mismatch_never_replaces_input(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/'raw.json'; path.write_bytes(b'preserve')
            spec = {'apiUrl': 'https://api.github.com/synthetic-not-requested', 'sha256': 'invalid'}
            with patch.object(atlas.urllib.request, 'urlopen', return_value=io.BytesIO(b'wrong')):
                with self.assertRaisesRegex(ValueError, 'checksum'): atlas.fetch_pinned(spec, path)
            self.assertEqual(path.read_bytes(), b'preserve')

    def test_budget_and_missing_geometry_fail_not_silent_drop(self):
        with patch.object(atlas, 'MAX_BYTES', 10), self.assertRaisesRegex(ValueError, 'size'):
            compile_()
        data = fixture(); data['features'][0]['geometry']['coordinates'][0] = [[36.8, -1.2]]
        with self.assertRaisesRegex(ValueError, '2..20000'): compile_(data)


if __name__ == '__main__': unittest.main()
