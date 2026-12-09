"""Keep pre-Nairobi fictional products out of the runtime; preserve mechanics."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class LegacyWorldRemovalTests(unittest.TestCase):
    def test_fictional_world_products_and_launchers_are_removed(self):
        for relative in (
            'data/worlds/kenya_cities.json',
            'data/worlds/four_biome_loop.json',
            'data/worlds/kenya_training_loop.json',
            'tools/gen_kenya_cities.py',
            'scripts/build_demo.sh',
            'demo/main.gd', 'demo/project.godot',
            'demo/data/worlds/four_biome_loop.json',
            'tests/kenya_cities_tests.cpp',
        ):
            with self.subTest(path=relative):
                self.assertFalse((ROOT / relative).exists())

    def test_runtime_entrypoints_do_not_load_test_maps(self):
        for relative in ('tools/web_preview.cpp', 'tools/web_preview3d.html',
                         'apps/aura_sim_cli/main.cpp', 'engine/godot/aura_extension.cpp'):
            source = (ROOT / relative).read_text()
            for retired in ('four_biome_loop', 'kenya_training_loop',
                            'kenya_cities.json', 'tests/fixtures/worlds', 'worldFixture('):
                with self.subTest(path=relative, retired=retired):
                    self.assertNotIn(retired, source)

    def test_fixture_isolation_does_not_delete_shared_physics_coverage(self):
        for name in ('physics_loop', 'alignment_loop'):
            fixture = json.loads((ROOT / f'tests/fixtures/worlds/{name}.json').read_text())
            self.assertIn('TEST ONLY', fixture['description'])
            self.assertTrue(fixture['name'].endswith('_test_fixture'))
            self.assertGreater(len(fixture['lanes']), 4)
        cmake = (ROOT / 'CMakeLists.txt').read_text()
        self.assertIn('AURA_TEST_WORLD_FIXTURES="${CMAKE_CURRENT_SOURCE_DIR}/tests/fixtures/worlds"', cmake)
        self.assertNotIn('tests/kenya_cities_tests.cpp', cmake)
        for suite in ('traffic', 'terrain', 'surface', 'road_hump', 'environment',
                      'godot_bridge', 'building', 'job', 'mercedes_automation'):
            self.assertIn('test::worldFixture(', (ROOT / f'tests/{suite}_tests.cpp').read_text())

    def test_old_viewpoint_coordinates_and_synthetic_dressing_are_removed(self):
        html = (ROOT / 'tools/web_preview3d.html').read_text()
        for retired in ('id="viewpoints"', 'data-viewpoint=', 'Highway Flyover',
                        'Forest Road', 'River Bridge', 'Village Speed Hump',
                        'forestFloor', 'grassCandidates', 'rebuildNatureGrass',
                        'function ensureTerrain', '!sourceDraft', 'syntheticGround'):
            self.assertNotIn(retired, html)
        self.assertIn('const scenicViews = [];', html)
        self.assertIn('scenicViews[scenicIndex] && !rmbDown', html)
        self.assertIn("cam('free360')", html)
        self.assertIn("if(!w.sourceDraft)throw new Error", html)

    def test_godot_adapter_requires_an_explicit_world(self):
        source = (ROOT / 'engine/godot/aura_extension.cpp').read_text()
        self.assertIn('String worldPath;', source)
        self.assertIn('if (worldPath.is_empty())', source)
        self.assertIn('int agentCount = 0;', source)
        self.assertIn('vehicles/mercedes_tourismo.json', source)

    def test_newer_source_city_data_and_shared_helpers_are_preserved(self):
        for city in ('nairobi', 'mombasa', 'nakuru', 'kisumu', 'eldoret'):
            self.assertTrue((ROOT / f'data/sources/{city}_mirror.json').is_file())
        for city in ('nakuru', 'kisumu', 'eldoret', 'kakamega'):
            self.assertTrue((ROOT / f'data/sources/{city}_bbbike.json').is_file())
        for tool in ('nairobi_roadwork.js', 'nairobi_public_realm.js', 'asphalt_wear.js',
                     'mombasa_links.js', 'mombasa_roadwork.js', 'mombasa_local.js',
                     'build_city_models.py', 'import_osm_world.py'):
            self.assertTrue((ROOT / 'tools' / tool).is_file())

    def test_cli_no_longer_depends_on_fictional_worlds(self):
        cli = ROOT / 'build/aura_sim_cli'
        if not cli.is_file():
            self.skipTest('Build aura_sim_cli to exercise executable entrypoints')
        with tempfile.TemporaryDirectory() as tmp:
            env = {**os.environ, 'AURA_DATA_DIR': tmp}
            def run(*args):
                return subprocess.run([str(cli), *args], cwd=tmp, env=env,
                                      capture_output=True, text=True, timeout=30)
            result = run('--help')
            self.assertEqual(result.returncode, 0)
            self.assertIn('6% climb', result.stdout)
            self.assertNotIn('four-biome loop', result.stdout)
            for old in ('traffic', 'kenya_cities', 'four_biome_loop'):
                result = run(old, '--quiet')
                self.assertEqual(result.returncode, 2)
                self.assertIn('Unknown or retired scenario: ' + old, result.stderr)
            result = run('boarding', '--quiet')
            self.assertEqual(result.returncode, 0, result.stderr)
            result = run('tyres', '--quiet')
            self.assertEqual(result.returncode, 1)
            self.assertIn('cannot load current vehicle bench', result.stderr)
            self.assertNotIn('nairobi_cbd_source_draft', result.stderr)
            self.assertNotIn('four_biome', result.stderr)

            vehicles_only = Path(tmp) / 'vehicles_only'
            (vehicles_only / 'vehicles').mkdir(parents=True)
            (vehicles_only / 'vehicles/mercedes_tourismo.json').write_bytes(
                (ROOT / 'data/vehicles/mercedes_tourismo.json').read_bytes())
            bench_env = {**os.environ, 'AURA_DATA_DIR': str(vehicles_only)}
            bench = subprocess.run([str(cli), 'tyres', '--quiet'], cwd=tmp,
                                   env=bench_env, capture_output=True, text=True, timeout=30)
            self.assertEqual(bench.returncode, 0, bench.stderr)


if __name__ == '__main__':
    unittest.main()
