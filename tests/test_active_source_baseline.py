"""Active startup must fail closed, never rebuild retired city products."""
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import run_preview


class ActiveSourceBaselineTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name);(self.root/'data/sources').mkdir(parents=True)
        self.out=self.root/'data/generated/nairobi_upload_models_v1';self.out.mkdir(parents=True)
        self.receipt={'id':'nairobi-upload-xml','commit':'fixture','compressedSha256':'fixture-gzip','xmlSha256':'fixture-xml'}
        (self.out/'index.json').write_text(json.dumps({'city':{'id':'nairobi'},'sourceReceipt':dict(self.receipt)}))
        (self.out/'verification.json').write_text('{"verified":true}')
        self.receipt['sourcePreview']={}
        for name,key in [('index.json','manifestFile'),('verification.json','verificationFile')]:
            b=(self.out/name).read_bytes();self.receipt['sourcePreview'][key]={'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b)}
        (self.root/'data/sources/nairobi_upload.json').write_text(json.dumps(self.receipt))

    def test_canonical_start_restages_only_application_assets(self):
        with patch('build_nakuru_models.stage_viewer_assets') as stage:
            env=run_preview.prepare_source_baseline(self.root,{})
        self.assertEqual(env['AURA_START_VIEW'],'nairobi-full')
        stage.assert_called_once_with(self.out)

    def test_missing_or_modified_source_view_has_no_old_city_fallback(self):
        (self.out/'index.json').write_text('{}')
        with self.assertRaisesRegex(ValueError,'receipt mismatch'):
            run_preview.prepare_source_baseline(self.root,{})
        (self.out/'index.json').unlink()
        with self.assertRaisesRegex(ValueError,'No old-city fallback'):
            run_preview.prepare_source_baseline(self.root,{})

    def test_main_never_calls_retired_city_study_preparation(self):
        with patch('run_preview.prepare_source_baseline',return_value={}),patch('run_preview.prepare',return_value={}),patch('run_preview.prepare_cities') as old:
            self.assertEqual(run_preview.main(['--prepare-only']),0)
        old.assert_not_called()


if __name__=='__main__':unittest.main()
