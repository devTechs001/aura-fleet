import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from build_source_road_index import build_index, stage_index


class RoadIndexTests(unittest.TestCase):
    def fixture(self, root):
        manifest = {'sourceReceipt': {'id': 'test', 'commit': 'pinned'}, 'tiles': []}
        for ident, source in [('a', 'way/1'), ('b', 'way/1'), ('c', 'way/2')]:
            tile = {'originLatLon': [-1.28, 36.82], 'roads': [{'sourceId': source, 'name': 'Exact Name', 'highway': 'residential', 'startNodeIndex': 0, 'nodeIds': [10, 11, 12], 'points': [[0, 0], [5, 10], [10, 20]]}]}
            raw = json.dumps(tile).encode()
            (root/(ident+'.json')).write_bytes(raw)
            manifest['tiles'].append({'id': ident, 'file': ident+'.json', 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
        (root/'index.json').write_text(json.dumps(manifest))
        return manifest

    def test_complete_deterministic_source_only_sidecar(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.fixture(root)
            before = {p.name: p.read_bytes() for p in root.iterdir()}
            index = build_index(root)
            self.assertEqual(index, build_index(root))
            self.assertEqual(index['roadCount'], 2)  # Same names must not merge distinct ways.
            self.assertEqual(index['fragmentCount'], 3)
            first = index['records'][0]
            self.assertEqual(first['fragmentCount'], 2)
            self.assertEqual(first['tileId'], 'a')
            self.assertEqual(first['anchorNodeId'], 11)
            self.assertEqual(first['name'], 'Exact Name')
            self.assertFalse(index['geometryAdded'])
            self.assertFalse(index['navigationReady'])
            name = stage_index(root)
            self.assertEqual(name, stage_index(root))
            self.assertEqual((root/name).read_bytes(), (root/'source_road_index.json').read_bytes())
            for filename, data in before.items():
                self.assertEqual((root/filename).read_bytes(), data)
            manifest = json.loads((root/'index.json').read_bytes())
            manifest['sourceReceipt']['commit'] = 'new'
            (root/'index.json').write_text(json.dumps(manifest))
            self.assertNotEqual(name, stage_index(root))

    def test_reject_corrupt_or_escaping_tile(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            manifest = self.fixture(root)
            (root/'a.json').write_text('corrupt')
            with self.assertRaisesRegex(ValueError, 'checksum'):
                build_index(root)
            manifest['tiles'][0]['file'] = '../outside.json'
            (root/'index.json').write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError, 'outside'):
                build_index(root)


if __name__ == '__main__':
    unittest.main()
