"""Unit tests for tools/build_city_context.py and tools/render_city_map.py.

Synthetic GeoJSON fixtures only; no network, no real data files.
"""
import importlib.util
import json
import math
import tempfile
import hashlib
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


ctx = load_module('build_city_context', ROOT / 'tools/build_city_context.py')
rmap = load_module('render_city_map', ROOT / 'tools/render_city_map.py')


def point(lon, lat, **props):
    return {'type': 'Feature',
            'geometry': {'type': 'Point', 'coordinates': [lon, lat]},
            'properties': props}


def line(coords, **props):
    return {'type': 'Feature',
            'geometry': {'type': 'LineString', 'coordinates': coords},
            'properties': props}


def polygon(rings, **props):
    return {'type': 'Feature',
            'geometry': {'type': 'Polygon', 'coordinates': rings},
            'properties': props}


class TestHaversine(unittest.TestCase):
    def test_zero_distance(self):
        self.assertAlmostEqual(ctx.haversine_km(-0.3, 36.08, -0.3, 36.08), 0.0)

    def test_one_degree_latitude(self):
        # 1 degree of latitude ~ 111.19 km
        self.assertAlmostEqual(ctx.haversine_km(0.0, 36.0, 1.0, 36.0), 111.19, delta=0.5)


class TestFeatureAnchor(unittest.TestCase):
    def test_point_anchor(self):
        self.assertEqual(ctx.feature_anchor(point(36.5, -0.5)), (36.5, -0.5))

    def test_line_anchor_is_vertex_centroid(self):
        lon, lat = ctx.feature_anchor(line([[36.0, 0.0], [38.0, 2.0]]))
        self.assertAlmostEqual(lon, 37.0)
        self.assertAlmostEqual(lat, 1.0)

    def test_polygon_anchor(self):
        lon, lat = ctx.feature_anchor(polygon([[[36.0, 0.0], [38.0, 0.0],
                                                [38.0, 2.0], [36.0, 2.0], [36.0, 0.0]]]))
        # vertex centroid; closing vertex counted twice -> (36.8, 0.8)
        self.assertAlmostEqual(lon, 36.8, delta=0.05)
        self.assertAlmostEqual(lat, 0.8, delta=0.05)

    def test_empty_geometry_skipped(self):
        feat = {'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': []},
                'properties': {}}
        self.assertIsNone(ctx.feature_anchor(feat))


class TestNearest(unittest.TestCase):
    def test_sorted_and_radius_filtered(self):
        feats = [
            {'name': 'far', 'kind': 'water', 'osmId': 'way/1', 'lon': 36.0, 'lat': 0.3},
            {'name': 'near', 'kind': 'water', 'osmId': 'way/2', 'lon': 36.0, 'lat': 0.05},
            {'name': 'outside', 'kind': 'water', 'osmId': 'way/3', 'lon': 36.0, 'lat': 1.0},
        ]
        out = ctx.nearest(0.0, 36.0, feats)
        self.assertEqual([f['name'] for f in out], ['near', 'far'])
        self.assertLess(out[0]['distanceKm'], out[1]['distanceKm'])

    def test_limit_respected(self):
        feats = [{'name': f'f{i}', 'kind': 'water', 'osmId': f'way/{i}',
                  'lon': 36.0, 'lat': 0.01 * (i + 1)} for i in range(10)]
        out = ctx.nearest(0.0, 36.0, feats, limit=3)
        self.assertEqual(len(out), 3)


class TestBuildContext(unittest.TestCase):
    def test_city_entry_shape(self):
        catalog = {'cities': [{'id': 'nakuru', 'name': 'Nakuru',
                               'originLatLon': [-0.3031, 36.08]}]}
        layers = {'water': [{'name': 'Lake Nakuru', 'kind': 'water', 'osmId': 'way/9',
                             'lon': 36.08, 'lat': -0.35}],
                  'railways': [], 'protectedAreas': [], 'dams': [], 'airports': []}
        corridors_doc = {'corridors': [{'id': 'rift', 'name': 'Nairobi–Nakuru',
                                        'cities': ['nairobi', 'nakuru'],
                                        'lengthKm': 134.1, 'reaches': True}]}
        cities = ctx.build_context(catalog, layers, corridors_doc)
        self.assertEqual(len(cities), 1)
        c = cities[0]
        self.assertEqual(c['id'], 'nakuru')
        self.assertEqual(c['originLatLon'], [-0.3031, 36.08])
        self.assertEqual(len(c['corridors']), 1)
        self.assertEqual(c['corridors'][0]['id'], 'rift')
        self.assertFalse(c['corridors'][0]['drivable'])
        self.assertEqual(c['context']['water'][0]['name'], 'Lake Nakuru')
        self.assertEqual(c['context']['railways'], [])


class TestLoadLayer(unittest.TestCase):
    def test_missing_file_fails_closed(self):
        with tempfile.TemporaryDirectory() as td:
            with self.assertRaises(SystemExit):
                ctx.load_layer(Path(td), 'nope.geojson')

    def test_loads_and_anchors(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / 'water_bodies.geojson'
            p.write_text(json.dumps({'type': 'FeatureCollection', 'features': [
                point(36.1, -0.4, name='Lake X', natural='water', osm_id='way/5'),
                line([[36.0, 0.0], [36.2, 0.2]], name='River Y', osm_id='way/6'),
            ]}))
            manifest = Path(td) / 'manifest.json'
            manifest.write_text(json.dumps({'files': {'water_bodies.geojson': {
                'sha256': hashlib.sha256(p.read_bytes()).hexdigest()}}}))
            feats = ctx.load_layer(Path(td), 'water_bodies.geojson', manifest)
            self.assertEqual(len(feats), 2)
            self.assertEqual(feats[0]['name'], 'Lake X')
            self.assertEqual(feats[0]['kind'], 'water')
            self.assertEqual(feats[1]['name'], 'River Y')


class TestProvenanceAndDistance(unittest.TestCase):
    def test_tampered_layer_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / 'water_bodies.geojson'
            path.write_text('{"features": []}')
            manifest = Path(td) / 'manifest.json'
            manifest.write_text(json.dumps({'files': {path.name: {
                'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}}}))
            path.write_text('{"features": ["changed"]}')
            with self.assertRaisesRegex(ValueError, 'SHA-256 mismatch'):
                ctx.load_layer(Path(td), path.name, manifest)

    def test_corridor_content_and_source_pins_are_verified(self):
        from city_context_sources import load_corridors
        doc = {'schemaVersion': 2, 'type': 'kenya-corridor-skeleton',
               'source': {'commit': 'test-pin', 'roadsSha256': 'road-pin',
                          'settlementsSha256': 'settlement-pin'}, 'corridors': []}
        manifest_data = {'commit': 'test-pin', 'files': {
            'roads_major.geojson': {'sha256': 'road-pin'},
            'settlements.geojson': {'sha256': 'settlement-pin'}}}
        def sign(payload):
            body = {k: v for k, v in payload.items() if k != 'sha256'}
            payload['sha256'] = hashlib.sha256(json.dumps(
                body, ensure_ascii=False, allow_nan=False).encode()).hexdigest()[:20]
        with tempfile.TemporaryDirectory() as td:
            path, manifest = Path(td) / 'corridors.json', Path(td) / 'manifest.json'
            manifest.write_text(json.dumps(manifest_data))
            sign(doc)
            path.write_text(json.dumps(doc))
            self.assertEqual(load_corridors(path, manifest)['schemaVersion'], 2)
            doc['corridors'] = ['tampered']
            path.write_text(json.dumps(doc))
            with self.assertRaisesRegex(ValueError, 'hash/type mismatch'):
                load_corridors(path, manifest)
            sign(doc)
            doc['source']['commit'] = 'wrong-pin'
            sign(doc)
            path.write_text(json.dumps(doc))
            with self.assertRaisesRegex(ValueError, 'source pins mismatch'):
                load_corridors(path, manifest)
            doc['source']['commit'] = 'test-pin'
            doc['schemaVersion'] = 1
            sign(doc)
            path.write_text(json.dumps(doc))
            with self.assertRaisesRegex(ValueError, 'schema 2'):
                load_corridors(path, manifest)

    def test_large_water_polygon_is_near_its_shore(self):
        geom = polygon([[[34, -2], [35, -2], [35, 1], [34, 1], [34, -2]]])['geometry']
        self.assertLess(ctx.geometry_distance_km(geom, 0, 35.01), 1.2)
        self.assertEqual(ctx.geometry_distance_km(geom, 0, 34.9), 0)

    def test_polygon_hole_is_not_water(self):
        geom = polygon([[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]],
                        [[0.5, 0.5], [1.5, 0.5], [1.5, 1.5], [0.5, 1.5], [0.5, 0.5]]])['geometry']
        self.assertGreater(ctx.geometry_distance_km(geom, 1, 1), 50)
        parts = list(rmap.geometry_paths(geom, 1, 1, 0.001))
        self.assertEqual(len(parts), 1)
        self.assertEqual(parts[0][1].count('M'), 2)
        self.assertEqual(parts[0][1].count('Z'), 2)

    def test_crossing_line_and_enclosing_polygon_are_selected(self):
        self.assertTrue(rmap.feature_in_window(line([[-1, 0], [1, 0]]), 0, 0))
        self.assertTrue(rmap.feature_in_window(polygon([
            [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]]), 0, 0))
        self.assertFalse(rmap.feature_in_window(point(10, 10), 0, 0))

    def test_corridor_parts_have_separate_move_commands(self):
        city = {'id': 'x', 'name': 'City <X>', 'originLatLon': [0, 0]}
        layers = {'water': [], 'railways': [], 'protectedAreas': [], 'dams': [], 'airports': []}
        corridors = [{'cities': ['x'], 'geometry': [],
                      'geometryParts': [[[0, 0], [0.1, 0]], [[0.2, 0], [0.3, 0]]]}]
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / 'x.svg'
            rmap.render_city(city, layers, corridors, out)
            import xml.etree.ElementTree as ET
            root = ET.fromstring(out.read_text())
            paths = [p for p in root.iter('{http://www.w3.org/2000/svg}path')
                     if p.get('stroke') == '#c0392b']
            self.assertEqual(len(paths), 1)
            self.assertEqual(paths[0].get('d').count('M'), 2)
            self.assertIn('City &lt;X&gt;', out.read_text())


class TestProjection(unittest.TestCase):
    def test_origin_maps_to_center(self):
        x, y = rmap.project(36.08, -0.3031, -0.3031, 36.08, 0.001)
        self.assertAlmostEqual(x, rmap.WIDTH / 2)
        self.assertAlmostEqual(y, rmap.HEIGHT / 2)

    def test_north_is_up(self):
        _, y_north = rmap.project(36.08, -0.2, -0.3031, 36.08, 0.001)
        _, y_south = rmap.project(36.08, -0.4, -0.3031, 36.08, 0.001)
        self.assertLess(y_north, rmap.HEIGHT / 2)
        self.assertGreater(y_south, rmap.HEIGHT / 2)

    def test_east_is_right(self):
        x_east, _ = rmap.project(36.2, -0.3031, -0.3031, 36.08, 0.001)
        x_west, _ = rmap.project(35.9, -0.3031, -0.3031, 36.08, 0.001)
        self.assertGreater(x_east, rmap.WIDTH / 2)
        self.assertLess(x_west, rmap.WIDTH / 2)


class TestGeometryPaths(unittest.TestCase):
    def test_linestring(self):
        out = list(rmap.geometry_paths(
            {'type': 'LineString', 'coordinates': [[36.0, 0.0], [36.1, 0.1]]},
            0.0, 36.0, 0.001))
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0][0], 'line')
        self.assertTrue(out[0][1].startswith('M'))

    def test_polygon_rings(self):
        out = list(rmap.geometry_paths(
            {'type': 'Polygon', 'coordinates': [[[36.0, 0.0], [36.1, 0.0],
                                                 [36.1, 0.1], [36.0, 0.0]]]},
            0.0, 36.0, 0.001))
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0][0], 'poly')

    def test_point_yields_nothing(self):
        out = list(rmap.geometry_paths(
            {'type': 'Point', 'coordinates': [36.0, 0.0]}, 0.0, 36.0, 0.001))
        self.assertEqual(out, [])


class TestRenderCity(unittest.TestCase):
    def test_renders_svg_with_corridor_and_labels(self):
        city = {'id': 'nakuru', 'name': 'Nakuru', 'originLatLon': [-0.3031, 36.08]}
        layers = {
            'water': [polygon([[[36.05, -0.33], [36.11, -0.33],
                                [36.11, -0.27], [36.05, -0.27], [36.05, -0.33]]],
                               name='Lake Nakuru', natural='water')],
            'railways': [line([[36.0, -0.30], [36.2, -0.31]], osm_id='way/1')],
            'protectedAreas': [],
            'dams': [point(36.09, -0.29, name='Test Dam', waterway='dam')],
            'airports': [point(36.10, -0.28, name='Test Airport', aeroway='aerodrome')],
        }
        corridors = [{'id': 'rift', 'cities': ['nairobi', 'nakuru'],
                      'geometry': [[36.08, -0.3031], [36.3, -0.5], [36.6, -0.8]]}]
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / 'nakuru.svg'
            counts = rmap.render_city(city, layers, corridors, out)
            svg = out.read_text()
            self.assertTrue(svg.startswith('<svg'))
            self.assertIn('Nakuru', svg)
            self.assertIn('Test Airport', svg)
            self.assertIn('Test Dam', svg)
            self.assertIn('Context map only', svg)
            self.assertEqual(counts['corridor'], 1)
            self.assertGreaterEqual(counts['water'], 1)
            self.assertGreaterEqual(counts['airports'], 1)

    def test_gallery_is_self_contained_and_escapes_names(self):
        city = {'id': 'nakuru', 'name': 'Nakuru <test>', 'originLatLon': [0, 0]}
        layers = {'water': [], 'railways': [], 'protectedAreas': [], 'dams': [], 'airports': []}
        with tempfile.TemporaryDirectory() as td:
            outdir = Path(td)
            rmap.render_city(city, layers, [], outdir / 'nakuru.svg')
            html = rmap.write_gallery([city], [], outdir).read_text()
            self.assertIn('<svg', html)
            self.assertIn('Nakuru &lt;test&gt;', html)
            self.assertNotIn('<script', html)
            self.assertNotIn('<iframe', html)
            self.assertNotIn('src="https://', html)

    def test_corridor_for_other_city_not_drawn(self):
        city = {'id': 'kisumu', 'name': 'Kisumu', 'originLatLon': [-0.0917, 34.768]}
        layers = {'water': [], 'railways': [], 'protectedAreas': [],
                  'dams': [], 'airports': []}
        corridors = [{'id': 'coast', 'cities': ['nairobi', 'mombasa'],
                      'geometry': [[36.8, -1.3], [39.6, -4.0]]}]
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / 'kisumu.svg'
            counts = rmap.render_city(city, layers, corridors, out)
            self.assertEqual(counts['corridor'], 0)


if __name__ == '__main__':
    unittest.main()
