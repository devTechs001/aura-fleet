"""Offline GIS/compiler regression tests; all geometry is synthetic."""
import importlib.util
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("osm_importer", ROOT / "tools/import_osm_world.py")
osm = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(osm)
FIXTURE = ROOT / "tests/fixtures/osm_local.osm"
ORIGIN = (-1.286389, 36.817223)


def compile_fixture(path=FIXTURE):
    return osm.compile_world(path, ORIGIN, source_url="synthetic:osm_local",
                             source_date="2026-12-03", synthetic=True)


class WorldPipelineTests(unittest.TestCase):
    def setUp(self):
        self.world = compile_fixture()
        self.lanes = self.world["lanes"]

    def altered(self, old, new):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "altered.osm"
            path.write_text(FIXTURE.read_text().replace(old, new))
            return compile_fixture(path)

    def test_projection_metres_and_inverse(self):
        f = osm.LocalFrame(*ORIGIN)
        self.assertEqual(f.project(*ORIGIN), (0.0, 0.0))
        p = f.project(-1.28, 36.83)
        lat, lon = f.inverse(*p)
        self.assertAlmostEqual(lat, -1.28, places=10)
        self.assertAlmostEqual(lon, 36.83, places=10)
        self.assertAlmostEqual(math.dist(f.project(*ORIGIN), f.project(ORIGIN[0] + 0.001, ORIGIN[1])), 111.19508, places=4)
        for lat, lon in [(float("nan"), 36), (86, 36), (0, 181)]:
            with self.assertRaises(ValueError):
                osm.LocalFrame(lat, lon)

    def test_stable_output_and_committed_fixture(self):
        self.assertEqual(self.world, compile_fixture())
        saved = json.loads((ROOT / "tests/fixtures/osm_local.json").read_text())
        self.assertEqual(self.world, saved, "regenerate fixture using documented command")
        self.assertEqual(len(self.world["geo"]["source"]["sha256"]), 64)
        self.assertEqual(self.world["geo"]["validation"]["status"], "synthetic-test-fixture")
        self.assertFalse(self.world["geo"]["validation"]["navigationReady"])
        self.assertEqual(self.world["geo"]["scale"], 1.0)

    def test_split_internal_junction_and_continuous_links(self):
        trunk = [l for l in self.lanes if l["source"]["wayId"] == 100]
        self.assertEqual(len(trunk), 4)
        for lane in self.lanes:
            self.assertEqual(lane["id"], self.lanes.index(lane))
            for nxt in lane["next"]:
                target = self.lanes[nxt]
                self.assertEqual(lane["source"]["nodeIds"][-1], target["source"]["nodeIds"][0])
                self.assertEqual(lane["points"][-1], target["points"][0])
                self.assertNotEqual(lane["points"], list(reversed(target["points"])))

    def test_oneway_reverse_and_access(self):
        north = [l for l in self.lanes if l["source"]["wayId"] == 101]
        south = [l for l in self.lanes if l["source"]["wayId"] == 102]
        self.assertEqual(len(north), 1)
        self.assertEqual(north[0]["source"]["nodeIds"], [2, 4])
        self.assertAlmostEqual(north[0]["speedLimit"], 8.9408)
        self.assertEqual(len(south), 1)
        self.assertEqual(south[0]["source"]["nodeIds"], [2, 5])
        self.assertEqual(south[0]["surface"], "gravel")
        self.assertFalse(any(l["source"]["wayId"] == 104 for l in self.lanes))

    def test_construction_opt_in_and_spawn(self):
        works = ('<way id="105"><nd ref="1"/><nd ref="3"/>'
                 '<tag k="highway" v="construction"/>'
                 '<tag k="construction" v="primary"/>'
                 '<tag k="name" v="Synthetic works"/></way>\n  ')
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "works.osm"
            path.write_text(FIXTURE.read_text().replace(
                '<way id="100">', works + '<way id="100">'))
            default = osm.compile_world(path, ORIGIN, source_url="synthetic:works",
                                        source_date="2026-12-03", synthetic=True)
            self.assertFalse(any(l["source"]["wayId"] == 105 for l in default["lanes"]))
            self.assertNotIn("spawn", default)

            world = osm.compile_world(path, ORIGIN, source_url="synthetic:works",
                                      source_date="2026-12-03", synthetic=True,
                                      include_construction=True, spawn="auto")
        lanes = [l for l in world["lanes"] if l["source"]["wayId"] == 105]
        self.assertEqual(len(lanes), 2)  # bidirectional, like a normal street
        self.assertEqual(lanes[0]["source"]["tags"]["construction"], "primary")
        # Speed falls back to the class being built (primary), flagged inferred.
        self.assertAlmostEqual(lanes[0]["speedLimit"], 50 / 3.6, places=6)
        self.assertTrue(any("construction" in i for i in lanes[0]["source"]["inferred"]))
        self.assertTrue(any("Construction" in w
                            for w in world["geo"]["validation"]["warnings"]))
        longest = max(world["lanes"], key=lambda lane: osm.length(lane["points"]))
        self.assertEqual(world["spawn"]["lane"], longest["id"])
        self.assertGreaterEqual(world["spawn"]["s"], 0)
        self.assertLessEqual(world["spawn"]["s"], osm.length(longest["points"]))

    def test_no_turn_relation(self):
        for l in self.lanes:
            if l["source"]["wayId"] == 100 and l["source"]["nodeIds"][-1] == 2:
                self.assertFalse(any(self.lanes[n]["source"]["wayId"] == 101 for n in l["next"]))
        self.assertEqual(self.world["geo"]["validation"]["appliedRestrictions"], [300])

    def test_only_turn_relation(self):
        w = self.altered('v="no_left_turn"', 'v="only_right_turn"')
        for l in w["lanes"]:
            if l["source"]["wayId"] == 100 and l["source"]["nodeIds"][-1] == 2:
                self.assertTrue(l["next"])
                self.assertTrue(all(w["lanes"][n]["source"]["wayId"] == 101 for n in l["next"]))

    def test_no_false_bridge_intersection(self):
        for l in self.lanes:
            if l["source"]["wayId"] != 103:
                self.assertFalse(any(self.lanes[n]["source"]["wayId"] == 103 for n in l["next"]))
        self.assertEqual(self.world["geo"]["validation"]["weakComponentSizes"], [5, 1, 1, 1])

    def test_preserve_source_geometry_without_inventing_assets(self):
        features = self.world["geo"]["features"]
        building = next(f for f in features if f["kind"] == "building")
        self.assertEqual(building["points"][0], building["points"][-1])
        self.assertEqual(building["tags"]["building:levels"], "6")
        self.assertTrue(any(f["kind"] == "waterway" for f in features))
        self.assertEqual(self.world["lights"], [])
        self.assertEqual(self.world["bridges"], [])
        self.assertEqual(self.world["environment"]["buildings"]["perZone"], 0)
        self.assertTrue(all(l["source"]["inferred"] for l in self.lanes))

    def test_reject_missing_nodes_not_interpolate(self):
        with self.assertRaisesRegex(ValueError, "missing nodes"):
            self.altered('<nd ref="3"/>', '<nd ref="999"/>')

    def test_reject_bad_coordinate_and_country_scale(self):
        for old, new in [('lat="-1.284000"', 'lat="nan"'),
                         ('lat="-1.284000"', 'lat="90.1"'),
                         ('lat="-1.284000"', 'lat="0.0"')]:
            with self.assertRaises(ValueError):
                self.altered(old, new)

    def test_reject_unsupported_restrictions(self):
        with self.assertRaisesRegex(ValueError, "unsupported"):
            self.altered('type="node" ref="2" role="via"', 'type="way" ref="102" role="via"')
        with self.assertRaisesRegex(ValueError, "unsupported"):
            self.altered('<tag k="restriction" v="no_left_turn"/>', '<tag k="restriction:conditional" v="no_left_turn @ (Mo-Fr)"/>')
        with self.assertRaisesRegex(ValueError, "same-way"):
            self.altered('type="way" ref="101" role="to"', 'type="way" ref="100" role="to"')

    def test_reject_reversible_and_degenerate(self):
        with self.assertRaisesRegex(ValueError, "unsupported oneway"):
            self.altered('k="oneway" v="-1"', 'k="oneway" v="reversible"')
        with self.assertRaisesRegex(ValueError, "degenerate"):
            self.altered('<nd ref="6"/><nd ref="7"/>', '<nd ref="6"/><nd ref="6"/>')

    def test_reject_xml_entities(self):
        with self.assertRaisesRegex(ValueError, "DTDs/entities"):
            self.altered('<osm version=', '<!DOCTYPE osm><osm version=')

    def test_cli_failure_does_not_write_world(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "bad.json"
            result = subprocess.run([sys.executable, str(ROOT / "tools/import_osm_world.py"),
                                     str(FIXTURE), "--origin", "0", "0", "--source-url", "synthetic:test",
                                     "--source-date", "2026-12-03", "--output", str(out)], capture_output=True)
            self.assertEqual(result.returncode, 2)
            self.assertFalse(out.exists())

    def test_implicit_roundabout_direction_and_loop_connection(self):
        text = '<way id="105"><nd ref="8"/><nd ref="9"/><nd ref="10"/><nd ref="11"/><nd ref="8"/><tag k="highway" v="residential"/><tag k="junction" v="roundabout"/></way>'
        w = self.altered('</osm>', text + '</osm>')
        loop = [l for l in w['lanes'] if l['source']['wayId'] == 105]
        self.assertEqual(len(loop), 1)
        self.assertEqual(loop[0]['next'], [loop[0]['id']])
        self.assertEqual(loop[0]['source']['direction'], 1)

    def test_reject_incomplete_restriction(self):
        with self.assertRaisesRegex(ValueError, 'missing/non-drivable'):
            self.altered('type="way" ref="101" role="to"', 'type="way" ref="9999" role="to"')

    def test_build_plan_bounds_and_honesty(self):
        plan = json.loads((ROOT / 'data/worlds/kenya_build_plan.json').read_text())
        self.assertEqual(plan['sourceExtractStatus'], 'partial-nairobi-and-mombasa-mirrors-acquired; reviewed-complete-extracts-pending')
        self.assertEqual(plan['trafficSide'], 'left')
        for cell in plan['cells'][:2]:
            west, south, east, north = cell['bboxWsen']
            lat, lon = cell['originLatLon']
            self.assertTrue(west < lon < east)
            self.assertTrue(south < lat < north)
            self.assertIn(cell['stage'], {'awaiting-source-extract','partial-mirror-draft-awaiting-reviewed-complete-extract'})

    def test_speed_parser(self):
        self.assertAlmostEqual(osm.speed_value("50"), 50 / 3.6)
        self.assertAlmostEqual(osm.speed_value("30 mph"), 13.4112)
        for value in ["signals", "none", "-5", "0", "nan", "80;50", "999"]:
            self.assertIsNone(osm.speed_value(value))


if __name__ == "__main__":
    unittest.main()
