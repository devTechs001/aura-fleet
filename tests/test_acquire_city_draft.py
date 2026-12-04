"""Offline tests for tools/acquire_city_draft.py (generalized city acquisition)."""
import hashlib
import json
import tempfile
import unittest
import xml.etree.ElementTree as ET

import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import acquire_city_draft as acquire


def awaiting_manifest():
    return {
        'schemaVersion': 1, 'id': 'test-city', 'status': 'awaiting-licensed-source',
        'url': None, 'sha256': None, 'originLatLon': [0.0, 0.0],
        'limitations': ['no source pinned yet'],
    }


def synthetic_elements():
    return {'elements': [
        {'type': 'node', 'id': 1, 'lat': -0.1, 'lon': 36.1},
        {'type': 'node', 'id': 2, 'lat': -0.1, 'lon': 36.2},
        {'type': 'way', 'id': 10, 'nodes': [1, 2], 'tags': {'highway': 'residential', 'name': 'Synthetic <street>'}},
        {'type': 'relation', 'id': 20, 'tags': {'type': 'multipolygon'},
         'members': [{'type': 'way', 'ref': 999, 'role': 'inner'}]},
    ]}


class AcquireCityDraftTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def test_awaiting_source_fails_closed(self):
        manifest = self.root / 'test_city_mirror.json'
        manifest.write_text(json.dumps(awaiting_manifest()))
        src = self.root / 'raw.json'
        src.write_text('anything')
        with self.assertRaisesRegex(ValueError, 'awaiting'):
            acquire.build(src, self.root / 'world.json', manifest)

    def test_convert_preserves_order_tags_relations(self):
        counts = acquire.convert_mirror(json.dumps(synthetic_elements()).encode(), self.root / 'x.osm')
        self.assertEqual(dict(counts), {'node': 2, 'way': 1, 'relation': 1})
        root = ET.parse(self.root / 'x.osm').getroot()
        self.assertEqual([n.get('ref') for n in root.find('way').findall('nd')], ['1', '2'])
        self.assertEqual(root.find("way/tag[@k='name']").get('v'), 'Synthetic <street>')
        self.assertEqual(root.find('relation/member').attrib,
                         {'type': 'way', 'ref': '999', 'role': 'inner'})

    def test_missing_node_is_rejected(self):
        s = synthetic_elements()
        s['elements'][2]['nodes'] = [1, 999, 2]
        with self.assertRaisesRegex(ValueError, 'missing source node'):
            acquire.convert_mirror(json.dumps(s).encode(), self.root / 'x.osm')

    def test_build_with_pinned_synthetic_source(self):
        source = synthetic_elements()
        data = json.dumps(source).encode()
        manifest = self.root / 'test_city_mirror.json'
        spec = awaiting_manifest()
        spec.update(status='pinned', url='synthetic://test', sha256=hashlib.sha256(data).hexdigest(),
                    originLatLon=[-0.1, 36.1],
                    expectedCounts={'node': 2, 'way': 1, 'relation': 1})
        manifest.write_text(json.dumps(spec))
        src = self.root / 'raw.json'
        src.write_bytes(data)
        world = acquire.build(src, self.root / 'world.json', manifest)
        self.assertEqual(world['name'], 'test_city_source_draft')
        self.assertIsNone(world['geo']['source']['date'])
        self.assertFalse(world['geo']['source']['snapshotDateKnown'])
        self.assertEqual(world['daylight']['latitudeDeg'], -0.1)
        self.assertFalse(world['geo']['validation']['navigationReady'])


if __name__ == '__main__':
    unittest.main()
