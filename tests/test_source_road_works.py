import hashlib
import json
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))

from build_nakuru_models import LocalFrame, stage_viewer_assets
from build_source_road_works import build_index, stage_road_works
from partition_osm_cells import file_digest


def _create_synthetic_catalog_and_models(tmp: Path, city: str = 'nairobi'):
    origin = [-1.286, 36.817]
    frame = LocalFrame(*origin)
    catalog = tmp / f'{city}_source.sqlite'
    conn = sqlite3.connect(catalog)
    conn.executescript(
        """
        CREATE TABLE nodes (
            id INTEGER PRIMARY KEY,
            lat REAL NOT NULL,
            lon REAL NOT NULL,
            tags TEXT NOT NULL,
            x REAL NOT NULL,
            y REAL NOT NULL,
            cx INTEGER NOT NULL,
            cy INTEGER NOT NULL
        );
        CREATE TABLE ways (
            id INTEGER PRIMARY KEY,
            refs TEXT NOT NULL,
            tags TEXT NOT NULL
        );
        CREATE TABLE relations (
            id INTEGER PRIMARY KEY,
            members TEXT NOT NULL,
            tags TEXT NOT NULL
        );
        CREATE TABLE metadata (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        """
    )

    # Helper to convert local (x, y) in metres back to (lat, lon) around origin.
    import math
    earth = 6371008.8
    cos_lat = math.cos(math.radians(origin[0]))

    def add_node(nid: int, x: float, y: float):
        lat = origin[0] + math.degrees(y / earth)
        lon = origin[1] + math.degrees(x / (earth * cos_lat))
        px, py = frame.project(lat, lon)
        conn.execute(
            'INSERT INTO nodes VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            (nid, lat, lon, '{}', px, py, math.floor(px / 1000), math.floor(py / 1000)),
        )

    # Flat under-road running North-South at x=100, y=20..220
    add_node(1, 100.0, 20.0)
    add_node(2, 100.0, 220.0)
    # 2-span connected bridge chain running East-West at y=120:
    # span A: x=10 -> x=100 (shared node 11 right above the under-road)
    # span B: x=100 -> x=210
    add_node(10, 10.0, 120.0)
    add_node(11, 100.0, 120.0)
    add_node(12, 210.0, 120.0)
    # Construction bridge (Kangawa Road invariant: bridge=yes + construction=yes) -> MUST stay deferred
    add_node(20, 300.0, 80.0)
    add_node(21, 380.0, 80.0)
    # Tunnel way -> MUST stay deferred
    add_node(30, 300.0, 150.0)
    add_node(31, 380.0, 150.0)
    # Bare layer=1 way without bridge=* -> MUST stay deferred
    add_node(40, 300.0, 220.0)
    add_node(41, 380.0, 220.0)

    ways = [
        # Flat 4-lane oneway arterial (under-road)
        (100, [1, 2], {'highway': 'primary', 'name': 'Uhuru Highway', 'lanes': '4', 'oneway': 'yes', 'surface': 'asphalt'}),
        # Connected bridge span 1 (2-node bridge way joining span 2 at node 11)
        (200, [10, 11], {'highway': 'trunk', 'name': 'Nyayo Flyover West', 'bridge': 'yes', 'layer': '1', 'lanes': '2', 'oneway': 'yes', 'surface': 'asphalt'}),
        # Connected bridge span 2
        (201, [11, 12], {'highway': 'trunk', 'name': 'Nyayo Flyover East', 'bridge': 'viaduct', 'layer': '1', 'lanes': '2', 'oneway': 'yes', 'surface': 'asphalt'}),
        # Construction-tagged bridge (must NEVER become an active bridge deck)
        (881142923, [20, 21], {'highway': 'residential', 'name': 'Kangawa Road', 'bridge': 'yes', 'construction': 'yes'}),
        # Tunnel way (must NEVER become an active bridge deck)
        (300, [30, 31], {'highway': 'primary', 'tunnel': 'yes', 'layer': '-1'}),
        # Bare layer=1 without bridge=* (must NEVER become an active bridge deck)
        (400, [40, 41], {'highway': 'secondary', 'layer': '1'}),
        # Untagged-lanes residential road (must NOT appear in laneTags)
        (500, [1, 10], {'highway': 'residential', 'name': 'Side Street'}),
    ]
    for wid, refs, tags in ways:
        conn.execute('INSERT INTO ways VALUES (?, ?, ?)', (wid, json.dumps(refs), json.dumps(tags)))
    relations = [
        (
            900,
            [
                {'type': 'way', 'ref': '500', 'role': 'from'},
                {'type': 'node', 'ref': '1', 'role': 'via'},
                {'type': 'way', 'ref': '100', 'role': 'to'},
            ],
            {'type': 'restriction', 'restriction': 'no_right_turn'},
        ),
        (
            901,
            [
                {'type': 'way', 'ref': '500', 'role': 'from'},
                {'type': 'node', 'ref': '1', 'role': 'via'},
            ],
            {'type': 'restriction', 'restriction': 'no_left_turn'},
        ),
    ]
    for rid, members, tags in relations:
        conn.execute('INSERT INTO relations VALUES (?, ?, ?)', (rid, json.dumps(members), json.dumps(tags)))
    receipt_id = 'nairobi-upload-xml' if city == 'nairobi' else 'mombasa-mirror-xml' if city == 'mombasa' else f'{city}-bbbike-xml'
    catalog_meta = {
        'schemaVersion': 1,
        'kind': 'source-preserving-osm-disk-catalog',
        'navigationReady': False,
        'constructionReady': False,
        'cellSizeM': 1000,
        'sourceFrameOriginLatLon': origin,
        'source': {
            'id': receipt_id,
            'commit': 'deadbeef',
            'compression': 'gzip',
            'inputSha256': 'a' * 64,
            'inputBytes': 1024,
            'sha256': 'b' * 64,
            'counts': {'node': 11, 'way': 7, 'relation': 2},
        },
    }
    conn.execute("INSERT INTO metadata VALUES ('catalog', ?)", (json.dumps(catalog_meta),))
    conn.commit()
    conn.close()

    cat_digest = file_digest(catalog)
    receipt = {
        'id': receipt_id,
        'format': 'osm-xml-gzip',
        'commit': 'deadbeef',
        'compressedSha256': 'a' * 64,
        'inputBytes': 1024,
        'xmlSha256': 'b' * 64,
        'originLatLon': origin,
        'expectedCounts': {'node': 11, 'way': 7, 'relation': 2},
        'validation': {'diskCatalog': {'catalogFile': cat_digest}},
    }

    model_dir = tmp / f'{city}_models_v1'
    (model_dir / 'tiles').mkdir(parents=True)
    tile_data = {
        'id': 'x0_y0',
        'originLatLon': origin,
        'grid': [0, 0],
        'buildings': [],
        'roads': [
            {
                'sourceId': 'way/100',
                'startNodeIndex': 0,
                'endNodeIndex': 1,
                'nodeIds': [1, 2],
                'points': [[100.0, 20.0], [100.0, 220.0]],
                'highway': 'primary',
                'name': 'Uhuru Highway',
                'surface': 'asphalt',
                'surfaceStatus': 'source-surface-tag-unverified',
                'widthM': 14.0,
                'widthStatus': 'inferred-visual-width',
            }
        ],
        'details': [],
    }
    tile_path = model_dir / 'tiles/x0_y0.json'
    tile_path.write_text(json.dumps(tile_data, separators=(',', ':')), encoding='utf-8')
    tile_digest = file_digest(tile_path)

    manifest = {
        'schemaVersion': 1,
        'kind': 'source-city-3d-massing-study',
        'city': {
            'id': city,
            'name': city.title(),
            'views': [{'label': 'CBD view', 'latLon': origin}, {'label': 'South view', 'latLon': origin}],
        },
        'cellSizeM': 1000,
        'sourceFrameOriginLatLon': origin,
        'sourceReceipt': {
            'id': receipt['id'],
            'commit': receipt['commit'],
            'compressedSha256': receipt['compressedSha256'],
            'xmlSha256': receipt['xmlSha256'],
            'originLatLon': origin,
        },
        'tiles': [
            {
                'id': 'x0_y0',
                'file': 'tiles/x0_y0.json',
                'grid': [0, 0],
                'originLatLon': origin,
                'buildings': 0,
                'roadFragments': 1,
                **tile_digest,
            }
        ],
        'buildingModels': 0,
        'navigationReady': False,
        'constructionReady': False,
    }
    (model_dir / 'index.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    return catalog, receipt, model_dir


class SourceRoadWorksTest(unittest.TestCase):
    def test_compiles_lane_tags_and_connected_elevated_bridges_without_touching_receipts(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            catalog, receipt, model_dir = _create_synthetic_catalog_and_models(tmp, 'nairobi')
            manifest_before = file_digest(model_dir / 'index.json')
            tile_before = file_digest(model_dir / 'tiles/x0_y0.json')

            summary = stage_road_works(catalog, receipt, model_dir)
            self.assertEqual(summary['laneTaggedWays'], 1)
            self.assertEqual(summary['elevatedBridgeWays'], 2)
            self.assertEqual(summary['motorBridgeWays'], 2)
            self.assertEqual(summary['chainJoinedEndpoints'], 2)
            self.assertEqual(summary['outerRampEndpoints'], 2)
            self.assertEqual(summary['constructionDeferredWays'], 1)
            self.assertEqual(summary['tunnelDeferredWays'], 1)
            self.assertEqual(summary['layerOnlyDeferredWays'], 1)
            self.assertEqual(summary['turnRestrictions'], 1)
            self.assertEqual(summary['turnRestrictionDeferred'], 1)

            assets = stage_viewer_assets(model_dir)
            self.assertIn('source_road_works', assets)
            self.assertIn('roadWorks', assets)

            # Verify pinned index.json and tile digests are 100% untouched.
            self.assertEqual(file_digest(model_dir / 'index.json'), manifest_before)
            self.assertEqual(file_digest(model_dir / 'tiles/x0_y0.json'), tile_before)

            # Verify staged source_road_works.<hash>.mjs rewrote sub-imports to versioned modules.
            rw_mjs = (model_dir / assets['source_road_works']).read_text(encoding='utf-8')
            self.assertNotIn("'./source_city_materials.mjs'", rw_mjs)
            self.assertIn('source_city_materials.', rw_mjs)

            data = json.loads((model_dir / 'source_road_works.json').read_text(encoding='utf-8'))
            self.assertEqual(data['laneTags'], {'way/100': [4, 1]})
            self.assertEqual(
                data['turnRestrictions'],
                [
                    {
                        'sourceId': 'relation/900',
                        'fromWayId': 'way/500',
                        'viaNodeId': 1,
                        'toWayId': 'way/100',
                        'restriction': 'no_right_turn',
                    }
                ],
            )
            by_id = {b['sourceId']: b for b in data['elevatedBridges']}
            self.assertEqual(set(by_id), {'way/200', 'way/201'})
            self.assertNotIn('way/881142923', by_id)
            self.assertNotIn('way/300', by_id)
            self.assertNotIn('way/400', by_id)

            b0, b1 = by_id['way/200'], by_id['way/201']
            # Both spans cross Uhuru Highway (primary) -> clearance-checked road method, medium confidence
            self.assertEqual(b0['crossedFeature'], 'primary')
            self.assertEqual(b0['method'], 'crossed-road-clearance-plus-deck-chain-relaxed')
            self.assertEqual(b0['confidence'], 0.52)
            self.assertGreaterEqual(b0['deckHeightM'], 5.5)
            self.assertEqual(b0['heightStatus'], 'estimate')
            self.assertFalse(b0['collision'])
            self.assertAlmostEqual(b0['hEndM'], b1['hStartM'], places=3)

            # Span 0 ramps up from z=0 at outer node 10 to elevated join z>0 at shared node 11;
            # Span 1 starts at the EXACT same elevated join z>0 at shared node 11 and ramps down to z=0 at node 12!
            self.assertTrue(b0['rampIn'])
            self.assertFalse(b0['rampOut'])
            self.assertFalse(b1['rampIn'])
            self.assertTrue(b1['rampOut'])
            self.assertEqual(b0['localPoints'][0][2], 0.03)
            self.assertEqual(b1['localPoints'][-1][2], 0.03)
            self.assertGreater(b0['localPoints'][-1][2], 3.5)
            self.assertAlmostEqual(b0['localPoints'][-1][2], b1['localPoints'][0][2], places=3)
            # Subdivided cosine stations produce smooth multi-station profiles even on 2-node ways.
            self.assertGreaterEqual(len(b0['localPoints']), 6)

    def test_fails_closed_on_mismatched_catalog_or_manifest(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            catalog, receipt, model_dir = _create_synthetic_catalog_and_models(tmp, 'mombasa')
            summary = stage_road_works(catalog, receipt, model_dir)
            self.assertEqual(summary['elevatedBridgeWays'], 2)

            bad_receipt = json.loads(json.dumps(receipt))
            bad_receipt['xmlSha256'] = 'c' * 64
            with self.assertRaises(ValueError):
                build_index(catalog, bad_receipt, model_dir)


if __name__ == '__main__':
    unittest.main()
