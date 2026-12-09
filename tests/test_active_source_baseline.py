"""Active startup must fail closed, never rebuild retired city products."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch
import urllib.request
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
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

    def test_aura_web_preview_starts_map_independently_without_cbd_draft(self):
        exe=ROOT/'build/aura_web_preview'
        if not exe.is_file():
            self.skipTest('Build aura_web_preview to exercise live HTTP vehicle bench')
        data_dir=self.root/'isolated_data'
        shutil.copytree(ROOT/'data/vehicles',data_dir/'vehicles')
        shutil.copytree(ROOT/'data/manufacturing',data_dir/'manufacturing')
        self.assertFalse((data_dir/'generated/nairobi_cbd_source_draft.json').exists())

        # Invalid explicit AURA_WORLD_FILE must still fail closed.
        bad_env={**os.environ,'AURA_DATA_DIR':str(data_dir),'AURA_WORLD_FILE':'missing.json'}
        bad=subprocess.run([str(exe)],cwd=ROOT,env=bad_env,capture_output=True,text=True,timeout=15)
        self.assertNotEqual(bad.returncode,0)
        self.assertIn('georeferenced source-city build',bad.stderr)

        with socket.socket(socket.AF_INET,socket.SOCK_STREAM) as s:
            s.bind(('127.0.0.1',0))
            port=s.getsockname()[1]
        env={**os.environ,'AURA_DATA_DIR':str(data_dir),'AURA_WEB_PORT':str(port)}
        env.pop('AURA_WORLD_FILE',None)
        env.pop('AURA_WORLD',None)
        proc=subprocess.Popen([str(exe)],cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
        try:
            base=f'http://127.0.0.1:{port}'
            deadline=time.monotonic()+12.0
            state=None
            while time.monotonic()<deadline:
                if proc.poll() is not None:
                    out,err=proc.communicate(timeout=5)
                    self.fail(f'aura_web_preview exited early ({proc.returncode}): {out}\n{err}')
                try:
                    with urllib.request.urlopen(base+'/state',timeout=1.0) as resp:
                        state=json.loads(resp.read().decode())
                        break
                except OSError:
                    time.sleep(0.05)
            self.assertIsNotNone(state,'aura_web_preview did not serve /state in time')
            self.assertEqual(state['vehicle'],'mercedes_tourismo')
            self.assertEqual(state['player']['lane'],-1)
            self.assertGreater(state['player']['tirePressure'][0],100.0)
            self.assertGreater(state['dash']['rpm'],400.0)
            self.assertEqual(state['agents'],[])
            self.assertFalse(state['auto'])

            for route in ('/workshop','/catalogue','/manufacturing.json?vehicle=mercedes_tourismo','/gle','/scania','/man'):
                with urllib.request.urlopen(base+route,timeout=2.0) as resp:
                    self.assertEqual(resp.status,200,route)
            for retired in ('/world','/survey-world'):
                with urllib.request.urlopen(base+retired,timeout=2.0) as resp:
                    payload=json.loads(resp.read().decode())
                self.assertFalse(payload['navigationReady'])
                self.assertIn('Retired city geometry',payload['error'])

            req=urllib.request.Request(base+'/action',data=b'{"name":"autopilot"}',headers={'Content-Type':'application/json'})
            with urllib.request.urlopen(req,timeout=2.0) as resp:
                act=json.loads(resp.read().decode())
            self.assertFalse(act['ok'])
            self.assertIn('map-independent',act['err'])
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait(timeout=5)
            if proc.stdout:
                proc.stdout.close()
            if proc.stderr:
                proc.stderr.close()


if __name__=='__main__':unittest.main()
