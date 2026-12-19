import gzip
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from acquire_mombasa_source import deterministic_gzip_bytes, stage_archive
from build_mombasa_source_view import run, view_receipt

ROOT = Path(__file__).resolve().parents[1]


class MombasaSourceViewTests(unittest.TestCase):
    def test_pinned_source_identity_scope_and_nonmutation(self):
        upstream = json.loads((ROOT / 'data/sources/mombasa_mirror_xml.json').read_text())
        before = json.dumps(upstream, sort_keys=True)
        receipt = view_receipt(upstream)
        for key in ('id', 'mirrorSha256', 'compressedSha256', 'xmlSha256', 'expectedCounts', 'originLatLon'):
            self.assertEqual(receipt[key], upstream[key])
        self.assertIn('no Indian Ocean, Tudor Creek or Kilindini Harbour coastline inferred', receipt['coverageSummary'])
        self.assertFalse(receipt['navigationReady'])
        self.assertFalse(receipt['constructionReady'])
        receipt['expectedCounts']['node'] = 0
        self.assertEqual(json.dumps(upstream, sort_keys=True), before)
        with self.assertRaisesRegex(ValueError, 'identity'):
            view_receipt({'id': 'kakamega-bbbike-xml'})

    def test_deterministic_stored_gzip_roundtrip_and_mini_archive_staging(self):
        sample = b'<?xml version="1.0" encoding="utf-8"?><osm version="0.6">' + (b'<node id="1" lat="-4.055" lon="39.668"/>' * 2000) + b'</osm>'
        gz_a = deterministic_gzip_bytes(sample)
        gz_b = deterministic_gzip_bytes(sample)
        self.assertEqual(gz_a, gz_b)
        self.assertEqual(gzip.decompress(gz_a), sample)
        self.assertEqual(deterministic_gzip_bytes(b''), deterministic_gzip_bytes(b''))
        self.assertEqual(gzip.decompress(deterministic_gzip_bytes(b'')), b'')

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            mirror_payload = json.dumps({
                'elements': [
                    {'type': 'node', 'id': 1, 'lat': -4.055, 'lon': 39.668},
                    {'type': 'node', 'id': 2, 'lat': -4.056, 'lon': 39.669},
                    {'type': 'way', 'id': 10, 'nodes': [1, 2], 'tags': {'highway': 'primary', 'name': 'Moi Avenue'}},
                ]
            }).encode('utf-8')
            mirror_file = root / 'mirror.json'
            mirror_file.write_bytes(mirror_payload)
            mirror_manifest = root / 'mirror_manifest.json'
            mirror_manifest.write_text(json.dumps({
                'sha256': hashlib.sha256(mirror_payload).hexdigest(),
                'expectedCounts': {'node': 2, 'way': 1},
            }))
            archive_out = root / 'mombasa.osm.gz'
            staged = stage_archive(
                mirror_file,
                archive_out,
                mirror_manifest=mirror_manifest,
                xml_receipt_path=root / 'absent_receipt.json',
            )
            self.assertEqual(staged['inputBytes'], archive_out.stat().st_size)
            self.assertEqual(staged['compressedSha256'], hashlib.sha256(archive_out.read_bytes()).hexdigest())

            bad_receipt = root / 'bad_receipt.json'
            bad_receipt.write_text(json.dumps({'id': 'mombasa-mirror-xml', 'mirrorSha256': 'wrong'}))
            with self.assertRaisesRegex(ValueError, 'differs from pinned'):
                stage_archive(
                    mirror_file,
                    root / 'other.osm.gz',
                    mirror_manifest=mirror_manifest,
                    xml_receipt_path=bad_receipt,
                )

    def test_corrupt_source_refused_before_any_outputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / 'map.gz'
            source.write_bytes(b'not the pinned extract')
            with self.assertRaisesRegex(ValueError, 'archive checksum'):
                run(source, root / 'models', root / 'catalog.sqlite', root / 'receipt.json', root / 'three')
            self.assertEqual([p.name for p in root.iterdir()], ['map.gz'])


if __name__ == '__main__':
    unittest.main()
