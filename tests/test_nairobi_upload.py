"""Compact receipt guards; full raw/archive/catalog files stay optional and ignored."""
import hashlib
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from osm_disk_catalog import check_pin


class NairobiUploadReceiptTests(unittest.TestCase):
    def setUp(self):
        self.receipt = json.loads((ROOT / 'data/sources/nairobi_upload.json').read_text())

    def test_new_upload_is_independently_pinned_not_the_old_cbd(self):
        r = self.receipt
        self.assertEqual(r['repository'], 'devTechs001/maps-data')
        self.assertEqual(r['commit'], '3f0f87677e6a195b5035346560db4a4c9519d989')
        self.assertEqual(r['path'], 'nairobi.osm.gz')
        self.assertEqual(r['gitBlobSha1'], '5878fc574d6d4fdc5274d37e33bb3de994872bae')
        self.assertIn('/' + r['commit'] + '/', r['url'])
        for key in ('compressedSha256', 'xmlSha256'):
            self.assertRegex(r[key], r'^[0-9a-f]{64}$')
        old = json.loads((ROOT / 'data/sources/nairobi_mirror.json').read_text())
        self.assertNotEqual(r['compressedSha256'], old['sha256'])
        self.assertEqual(old['sha256'], '7343dd971f147d5380f63da0125e396c6a6dc4ccd75bdc05a34b8c2cbbc6a0b3')

    def test_full_counts_closure_and_incomplete_relations_are_explicit(self):
        r = self.receipt
        self.assertEqual(r['inputBytes'], 74810553)
        self.assertEqual(r['uncompressedBytes'], 916549536)
        self.assertEqual(r['expectedCounts'], {'node': 4056275, 'way': 708219, 'relation': 1859})
        stats = r['validation']['sourceStats']
        self.assertEqual(stats['counts'], r['expectedCounts'])
        self.assertEqual(stats['missingWayNodeReferences'], 0)
        self.assertEqual(stats['unresolvedRelationMembers'], 5572)
        self.assertEqual(sum(stats['unresolvedMembersByRelationType'].values()), 5572)
        self.assertEqual(stats['unresolvedMembersByRelationType']['multipolygon'], 9)
        self.assertEqual(stats['restrictionRelations'], 218)
        self.assertEqual(stats['sourceEdges'], 4086499)
        # The existing generic backend must recognize the completed receipt.
        check_pin({'inputSha256': r['compressedSha256'], 'sha256': r['xmlSha256'],
                   'inputBytes': r['inputBytes'], 'counts': r['expectedCounts'],
                   'compression': 'gzip'}, r)

    def test_full_extent_is_recorded_without_driving_promotion(self):
        r = self.receipt
        self.assertIs(r['navigationReady'], False)
        self.assertIs(r['constructionReady'], False)
        self.assertIsNone(r['snapshotDate'])
        self.assertIn('integration-pending', r['status'])
        declared, observed = r['declaredBboxWsen'], r['observedNodeBboxWsen']
        self.assertLess(observed[0], declared[0])
        self.assertLess(observed[1], declared[1])
        self.assertGreater(observed[2], declared[2])
        self.assertGreater(observed[3], declared[3])
        self.assertEqual(r['validation']['diskCatalog']['nodeOwnerCells'], 834)
        self.assertGreater(r['validation']['sourceStats']['nodesBeyond30km'], 0)

    def test_full_upload_source_preview_is_not_a_driving_readiness_claim(self):
        preview=self.receipt['sourcePreview']
        self.assertEqual(preview['route'],'/nairobi-map/')
        self.assertEqual(preview['buildingModels']+sum(preview['buildingOmissions'].values()),616311)
        self.assertEqual(sum(preview['sourceDetails']['rendered'].values()),11000)
        self.assertEqual(preview['tileCount'],698)
        self.assertEqual(preview['renderedRoadEdges'],493418)
        self.assertFalse(preview['navigationReady'])
        self.assertFalse(preview['constructionReady'])
        self.assertTrue(preview['allSerializedModelsChecked'])
        self.assertRegex(preview['manifestFile']['sha256'],r'^[0-9a-f]{64}$')

    def test_new_public_realm_evidence_is_an_inventory_not_accepted_meshes(self):
        inv = self.receipt['publicRealmInventory']
        for key, count in {'wall': 655, 'fence': 215, 'hedge': 212, 'guard_rail': 1}.items():
            self.assertEqual(inv['barrierWaysByTag'][key], count)
        self.assertEqual(inv['drainageWaysByTag'], {'drain': 258, 'ditch': 17})
        self.assertEqual(sum(inv['openingNodesByTag'].values()), 1774)
        self.assertIn('no spatial/grade/clearance acceptance', inv['status'])

    def test_optional_download_matches_pinned_blob_and_hash(self):
        path = ROOT / 'data/raw/nairobi-upload/nairobi.osm.gz'
        if not path.is_file():
            self.skipTest('Full upload deliberately excluded from Git; receipt-only tests remain offline')
        r = self.receipt
        self.assertEqual(path.stat().st_size, r['inputBytes'])
        blob = hashlib.sha1(b'blob ' + str(path.stat().st_size).encode() + b'\0')
        digest = hashlib.sha256()
        with path.open('rb') as stream:
            while chunk := stream.read(1024 * 1024):
                blob.update(chunk)
                digest.update(chunk)
        self.assertEqual(blob.hexdigest(), r['gitBlobSha1'])
        self.assertEqual(digest.hexdigest(), r['compressedSha256'])


if __name__ == '__main__':
    unittest.main()
