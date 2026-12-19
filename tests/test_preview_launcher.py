"""Offline launcher contracts. Mock commands; do not fetch or launch a server in CI."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from run_preview import prepare, prepare_cities, needs_nairobi, main


class PreviewLauncherTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
        (self.root/'data/sources').mkdir(parents=True)
        (self.root/'data/sources/nairobi_landmarks.json').write_text(json.dumps({'files':[{'filename':'fixture.json'}]}))
        self.calls=[]
    def runner(self,args,**kwargs):self.calls.append(args)
    def inputs(self):
        (self.root/'data/raw/nairobi-landmarks').mkdir(parents=True)
        (self.root/'data/raw/nairobi-cbd-mirror.json').write_text('{}');(self.root/'data/raw/nairobi-landmarks/fixture.json').write_text('{}')
    @patch('run_preview.shutil.which',side_effect=lambda x,**k:'/usr/bin/cmake' if x=='cmake' else None)
    def test_prepare_is_map_independent_and_incremental_without_cbd_draft(self,_):
        prepare(self.root,offline=True,env={},run=self.runner)
        self.assertEqual(len(self.calls),2)
        self.assertFalse(any('acquire_nairobi_draft.py' in ' '.join(c) for c in self.calls))
        self.assertIn('--build',self.calls[-1]);self.assertIn('aura_web_preview',self.calls[-1])
        prepare(self.root,offline=True,env={},run=self.runner);self.assertEqual(len(self.calls),4,'always incremental, not HTML mtime only')
    @patch('run_preview.shutil.which',return_value=None)
    def test_cached_toolchain_is_reused_offline_with_local_module_path(self,_):
        binary=self.root/'.cache/preview-tools/bin/cmake';binary.parent.mkdir(parents=True);binary.write_text('fixture')
        env=prepare(self.root,offline=True,env={},run=self.runner)
        self.assertEqual(len(self.calls),2);self.assertEqual(self.calls[0][0],str(binary))
        self.assertIn(str(self.root/'.cache/preview-tools'),env['PYTHONPATH'])

    @patch('run_preview.prepare_source_baseline')
    @patch('run_preview.prepare', side_effect=lambda **kwargs: kwargs['env'])
    def test_terminal_is_an_explicit_map_independent_start(self, prepare_mock, baseline):
        self.assertEqual(main(['--terminal', '--prepare-only', '--offline']), 0)
        baseline.assert_not_called()
        self.assertEqual(prepare_mock.call_args.kwargs['env']['AURA_START_VIEW'], 'bus-station')

    def test_historical_city_restore_missing_nairobi_inputs_offline_fails_without_network(self):
        with self.assertRaisesRegex(ValueError,'offline'):
            prepare_cities(self.root,offline=True,env={},run=self.runner,nairobi_prepared=False)
        self.assertEqual(self.calls,[])
    @patch('run_preview.shutil.which',return_value='/usr/bin/cmake')
    def test_failed_build_is_not_suppressed(self,_):
        def fail(args,**kwargs):raise subprocess.CalledProcessError(2,args)
        with self.assertRaises(subprocess.CalledProcessError):prepare(self.root,env={},run=fail)
    @patch('run_preview.shutil.which',return_value=None)
    def test_offline_does_not_install_missing_toolchain(self,_):
        with self.assertRaisesRegex(ValueError,'CMake missing'):prepare(self.root,offline=True,env={},run=self.runner)
        self.assertEqual(self.calls,[])
    def test_city_index_restoration_fetches_missing_mombasa(self):
        self.inputs()
        prepare_cities(self.root, env={}, run=self.runner, nairobi_prepared=True)
        self.assertEqual(len(self.calls),15)
        self.assertIn('tools/build_nairobi_approaches.py',self.calls[-10])
        self.assertIn('--fetch',self.calls[-10])
        self.assertIn('tools/acquire_mombasa_draft.py',self.calls[0])
        self.assertIn('--fetch',self.calls[0])
        self.assertIn('tools/build_city_network.py',self.calls[1])
        self.assertIn('tools/build_nairobi_roadwork.py',self.calls[2])
        self.assertIn('tools/build_nairobi_public_realm.py',self.calls[3])
        self.assertIn('tools/build_ordered_roads.py',self.calls[-5])
        self.assertIn('tools/build_southern_ecosystem.py',self.calls[-4])
        self.assertIn('tools/extract_corridors.py',self.calls[-3])
        self.assertIn('--check',self.calls[-3])
        self.assertIn('tools/audit_city_links.py',self.calls[-2])
        self.assertIn('tools/build_mombasa_utilities.py',self.calls[-1])

    def test_city_restore_offline_requires_inputs(self):
        self.inputs()
        with self.assertRaisesRegex(ValueError,'Mombasa'):
            prepare_cities(self.root,offline=True,env={},run=self.runner,nairobi_prepared=True)
        self.assertEqual(self.calls,[])
        (self.root/'data/raw/mombasa-mirror.json').write_text('{}')
        (self.root/'data/raw/major_roads').mkdir();(self.root/'data/raw/major_roads/roads_major.geojson').write_text('{}');(self.root/'data/raw/major_roads/protected_areas.geojson').write_text('{}');(self.root/'data/raw/major_roads/settlements.geojson').write_text('{}')
        (self.root/'data/raw/nairobi-expansion').mkdir();(self.root/'data/raw/nairobi-expansion/runways.csv').write_text('fixture')
        (self.root/'data/raw/thika').mkdir();(self.root/'data/raw/thika/waterways.geojson').write_text('{}')
        prepare_cities(self.root,offline=True,env={},run=self.runner,nairobi_prepared=True)
        self.assertEqual(len(self.calls),15)
        self.assertIn('tools/build_nairobi_south_study.py',self.calls[-11])
        self.assertNotIn('--fetch',self.calls[-9])
        self.assertIn('tools/build_nairobi_corridor.py',self.calls[-9])
        self.assertNotIn('--fetch',self.calls[0])

    def test_city_offline_requires_approach_input(self):
        self.inputs();(self.root/'data/raw/mombasa-mirror.json').write_text('{}')
        with self.assertRaisesRegex(ValueError,'approach context'):
            prepare_cities(self.root,offline=True,env={},run=self.runner,nairobi_prepared=True)
        self.assertFalse(any('--fetch' in call for call in self.calls))

    def test_city_offline_requires_runway_and_never_fetches_it(self):
        self.inputs();(self.root/'data/raw/mombasa-mirror.json').write_text('{}')
        (self.root/'data/raw/major_roads').mkdir()
        for name in ('roads_major.geojson','protected_areas.geojson','settlements.geojson'):
            (self.root/'data/raw/major_roads'/name).write_text('{}')
        with self.assertRaisesRegex(ValueError,'JKIA runway'):
            prepare_cities(self.root,offline=True,env={},run=self.runner,nairobi_prepared=True)
        self.assertFalse(any('--fetch' in call for call in self.calls))

    def test_city_offline_requires_thika_and_never_fetches_it(self):
        self.inputs();(self.root/'data/raw/mombasa-mirror.json').write_text('{}')
        (self.root/'data/raw/major_roads').mkdir()
        for name in ('roads_major.geojson','protected_areas.geojson','settlements.geojson'):
            (self.root/'data/raw/major_roads'/name).write_text('{}')
        (self.root/'data/raw/nairobi-expansion').mkdir();(self.root/'data/raw/nairobi-expansion/runways.csv').write_text('fixture')
        with self.assertRaisesRegex(ValueError,'Thika waterway'):
            prepare_cities(self.root,offline=True,env={},run=self.runner,nairobi_prepared=True)
        self.assertFalse(any('--fetch' in call for call in self.calls))

    @patch('run_preview.shutil.which',side_effect=lambda x,**k:'/usr/bin/cmake' if x=='cmake' else None)
    def test_explicit_world_and_retired_world_selectors(self,_):
        for env in [{}, {'AURA_WORLD':'nairobi'}, {'AURA_WORLD':'none'}, {'AURA_WORLD_FILE':'local/custom.json'}]:
            self.calls=[];prepare(self.root,offline=True,env=env,run=self.runner);self.assertEqual(len(self.calls),2)
        with self.assertRaisesRegex(ValueError,'Retired world'):
            prepare(self.root,offline=True,env={'AURA_WORLD':'legacy'},run=self.runner)
        self.assertFalse(needs_nairobi({}))
        self.assertFalse(needs_nairobi({'AURA_WORLD':'nairobi'}))
        self.assertFalse(needs_nairobi({'AURA_WORLD':'none'}))
        with self.assertRaisesRegex(ValueError,'Retired world'):
            needs_nairobi({'AURA_WORLD':'kenya'})

if __name__=='__main__':unittest.main()
