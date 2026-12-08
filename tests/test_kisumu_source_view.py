import json
from pathlib import Path
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from build_kisumu_source_view import run, verify_road_review, view_receipt

ROOT=Path(__file__).resolve().parents[1]


class KisumuSourceViewTests(unittest.TestCase):
    def test_pinned_source_identity_scope_and_nonmutation(self):
        upstream=json.loads((ROOT/'data/sources/kisumu_bbbike.json').read_text())
        before=json.dumps(upstream,sort_keys=True)
        receipt=view_receipt(upstream)
        for key in ('id','compressedSha256','xmlSha256','expectedCounts','originLatLon'):
            self.assertEqual(receipt[key],upstream[key])
        self.assertIn('not all Kisumu County',receipt['coverageSummary'])
        self.assertIn('no Winam Gulf / Lake Victoria shoreline inferred',receipt['coverageSummary'])
        self.assertFalse(receipt['navigationReady'])
        self.assertFalse(receipt['constructionReady'])
        receipt['expectedCounts']['node']=0
        self.assertEqual(json.dumps(upstream,sort_keys=True),before)
        with self.assertRaisesRegex(ValueError,'identity'):
            view_receipt({'id':'eldoret-bbbike-xml'})

    def test_corrupt_source_refused_before_any_outputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);source=root/'map.gz';source.write_bytes(b'not the pinned extract')
            with self.assertRaisesRegex(ValueError,'archive checksum'):
                run(source,root/'models',root/'catalog.sqlite',root/'receipt.json',root/'three')
            self.assertEqual([p.name for p in root.iterdir()],['map.gz'])


if __name__=='__main__':unittest.main()
