"""Parse every inline browser script with Node when available (no npm deps)."""
from pathlib import Path
import shutil
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless(shutil.which("node"), "Node.js is optional for inline JS syntax checks")
class WebSyntaxTests(unittest.TestCase):
    def test_actual_three_source_prism_geometry(self):
        result = subprocess.run(["node", "tests/source_mesh_tests.js"], cwd=ROOT,
                                capture_output=True, text=True, timeout=30)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_geographic_sun_direction_and_target(self):
        result = subprocess.run(["node", "tests/solar_lighting_tests.js"], cwd=ROOT,
                                capture_output=True, text=True, timeout=30)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_inspector_audit_interactions(self):
        result = subprocess.run(["node", "tests/world_inspector_tests.js"], cwd=ROOT,
                                capture_output=True, text=True, timeout=30)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_inline_scripts_parse(self):
        script = r"""
const fs = require('node:fs'), vm = require('node:vm');
for (const path of process.argv.slice(1)) {
  let count = 0;
  for (const match of fs.readFileSync(path, 'utf8').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    new vm.Script(match[1], {filename: path});
    count++;
  }
  if (!count) throw Error('No inline scripts found in ' + path);
}
"""
        result = subprocess.run(["node", "-e", script, "tools/world_inspector.html",
                                 "tools/web_preview3d.html", "tools/web_preview.html"],
                                cwd=ROOT, capture_output=True, text=True, timeout=30)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
