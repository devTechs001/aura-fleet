"""Bridge-profile helper tests; no generated world or C++ build required."""
import importlib.util
import json
import math
from pathlib import Path
import re
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location(
    "build_bridge_profiles", ROOT / "tools/build_bridge_profiles.py")
bp = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(bp)


def lane(lane_id, points, way=1, direction=1, nxt=None, tags=None, width=7.0):
    return {
        "id": lane_id,
        "width": width,
        "points": points,
        "next": list(nxt or []),
        "source": {
            "wayId": way,
            "direction": direction,
            "tags": tags or {"bridge": "yes"},
        },
    }


class GeometryTests(unittest.TestCase):
    def test_segments_intersect_proper_crossing(self):
        self.assertTrue(bp.segments_intersect(
            (0.0, 1.0), (2.0, 1.0), (1.0, 0.0), (1.0, 2.0)))

    def test_segments_intersect_parallel_apart(self):
        self.assertFalse(bp.segments_intersect(
            (0.0, 0.0), (2.0, 0.0), (0.0, 1.0), (2.0, 1.0)))

    def test_segments_intersect_touch_and_collinear(self):
        self.assertTrue(bp.segments_intersect(
            (0.0, 0.0), (1.0, 1.0), (1.0, 1.0), (2.0, 2.0)))
        self.assertTrue(bp.segments_intersect(
            (0.0, 0.0), (4.0, 0.0), (1.0, 0.0), (3.0, 0.0)))

    def test_bbox_and_overlap(self):
        box = bp.bbox([[0.0, 0.0], [2.0, 3.0]])
        self.assertEqual(box, (0.0, 0.0, 2.0, 3.0))
        self.assertTrue(bp.boxes_overlap(box, (-1.0, -1.0, 0.5, 0.5)))
        self.assertFalse(bp.boxes_overlap(box, (3.0, 4.0, 5.0, 6.0)))


class EstimateTests(unittest.TestCase):
    def test_worst_crossed_class_sets_clearance(self):
        estimate = bp.estimate(["residential", "trunk"], 1, "motorway", "yes")
        self.assertEqual(estimate["clearanceM"], 7.0)
        self.assertEqual(estimate["deckThicknessM"], 2.0)
        self.assertEqual(estimate["deckHeightM"], 9.0)
        self.assertEqual(estimate["confidence"], "medium")
        self.assertEqual(estimate["status"], "estimate")

    def test_layer_default_when_nothing_crosses(self):
        estimate = bp.estimate([], 2, "secondary", "yes")
        self.assertEqual(estimate["clearanceM"], 6.5)
        self.assertEqual(estimate["deckThicknessM"], 1.5)
        self.assertEqual(estimate["deckHeightM"], 8.0)
        self.assertEqual(estimate["confidence"], "low")
        self.assertIn("layer default", estimate["method"])

    def test_deck_height_is_capped(self):
        estimate = bp.estimate(["motorway"], 2, "motorway", "viaduct")
        self.assertLessEqual(estimate["deckHeightM"], bp.MAX_DECK_HEIGHT)

    def test_ramp_uses_five_percent_grade(self):
        estimate = bp.estimate(["residential"], 1, "secondary", "yes")
        self.assertAlmostEqual(
            estimate["rampLenM"], round(6.3 / 0.05, 1), places=1)


class RunFlagTests(unittest.TestCase):
    def test_internal_join_has_no_ramp(self):
        lanes = [lane(0, [[0, 0], [1, 0]], way=1, nxt=[1]),
                 lane(1, [[1, 0], [2, 0]], way=2)]
        flags = bp.run_flags(lanes)
        self.assertEqual(flags[0], (True, False))   # ramps in, not out
        self.assertEqual(flags[1], (False, True))   # no ramp in, ramps out

    def test_isolated_lane_ramps_both_ends(self):
        flags = bp.run_flags([lane(7, [[0, 0], [1, 0]])])
        self.assertEqual(flags[7], (True, True))

    def test_fork_is_not_an_outer_end(self):
        lanes = [lane(0, [[0, 0], [1, 0]], nxt=[1, 2]),
                 lane(1, [[1, 0], [2, 0]]),
                 lane(2, [[1, 0], [2, 1]])]
        flags = bp.run_flags(lanes)
        self.assertEqual(flags[0], (True, False))


class RelaxationTests(unittest.TestCase):
    def _entries(self, heights):
        return [{"deckHeightM": height,
                 "lanes": [{"lane": lane_id}]}
                for lane_id, height in enumerate(heights)]

    def test_chain_endpoints_meet_at_each_join(self):
        lanes = [lane(0, [[0, 0], [1, 0]], nxt=[1]),
                 lane(1, [[1, 0], [2, 0]], nxt=[2]),
                 lane(2, [[2, 0], [3, 0]])]
        endpoints = bp.relax_endpoint_heights(lanes, self._entries([8.5, 9.0, 8.5]))
        self.assertEqual(endpoints[0], (8.5, 8.75))
        self.assertEqual(endpoints[1], (8.75, 8.75))
        self.assertEqual(endpoints[2], (8.75, 8.5))
        self.assertAlmostEqual(endpoints[0][1], endpoints[1][0])
        self.assertAlmostEqual(endpoints[1][1], endpoints[2][0])

    def test_fork_averages_all_branches(self):
        lanes = [lane(0, [[0, 0], [1, 0]], nxt=[1, 2]),
                 lane(1, [[1, 0], [2, 0]]),
                 lane(2, [[1, 0], [2, 1]])]
        endpoints = bp.relax_endpoint_heights(lanes, self._entries([6.0, 8.0, 10.0]))
        self.assertAlmostEqual(endpoints[0][1], 8.0)
        self.assertAlmostEqual(endpoints[1][0], 8.0)
        self.assertAlmostEqual(endpoints[2][0], 8.0)

    def test_isolated_lane_keeps_its_estimate(self):
        endpoints = bp.relax_endpoint_heights(
            [lane(0, [[0, 0], [1, 0]])], self._entries([7.5]))
        self.assertEqual(endpoints[0], (7.5, 7.5))


class ApplyTests(unittest.TestCase):
    def test_apply_writes_heights_and_ramp_flags(self):
        world = {
            "name": "test",
            "lanes": [lane(0, [[0, 0], [10, 0]], width=7.0)],
        }
        sidecar = {"bridges": [{
            "name": "Deck",
            "deckHeightM": 8.0,
            "lanes": [{"lane": 0, "s0": 0.0, "s1": 10.0,
                       "h0": 8.0, "h1": 8.0,
                       "rampIn": True, "rampOut": False}],
        }]}
        applied = bp.apply_profiles(world, sidecar)
        self.assertEqual(len(applied["bridges"]), 1)
        self.assertEqual(applied["bridges"][0]["railOffset"], 3.2)
        flyover = applied["environment"]["flyovers"][0]
        self.assertEqual(flyover["h0"], 8.0)
        self.assertEqual(flyover["h1"], 8.0)
        self.assertFalse(flyover["rampOut"])
        # The input world is not mutated.
        self.assertNotIn("bridges", world)

    def test_tunnels_are_topology_only_and_never_bridged(self):
        world = {
            "name": "tunnel-test",
            "lanes": [
                lane(0, [[0, 0], [50, 0]], way=101,
                     tags={"highway": "primary", "tunnel": "yes",
                           "layer": "-1", "name": "Waiyaki Underpass"}),
                lane(1, [[0, 10], [50, 10]], way=102,
                     tags={"highway": "trunk", "bridge": "viaduct",
                           "layer": "1", "name": "Expressway Deck"}),
            ],
        }
        sidecar = bp.build_profiles(world)
        self.assertEqual(len(sidecar["tunnels"]), 1)
        self.assertEqual(sidecar["tunnels"][0]["status"], "topology-only")
        self.assertEqual(sidecar["tunnels"][0]["lanes"], [0])
        self.assertEqual(sidecar["summary"]["tunnels"], 1)
        self.assertEqual(sidecar["summary"]["lanes"], 1)
        applied = bp.apply_profiles(world, sidecar)
        self.assertEqual(len(applied["environment"]["tunnels"]), 1)
        self.assertEqual(applied["environment"]["tunnels"][0]["status"],
                         "topology-only")
        # Tunnel lane stays at grade (0.0), never turned into a bridge/flyover
        h_tunnel, _ = bp.road_elevation_at(applied, 0, 25.0)
        self.assertEqual(h_tunnel, 0.0)

    def test_provenance_guard_rejects_unverified_measured_claim(self):
        bad = {"bridges": [{
            "name": "Fake Survey Bridge",
            "deckHeightM": 8.0,
            "status": "measured",
            "lanes": [{"lane": 0, "s0": 0.0, "s1": 10.0,
                       "h0": 8.0, "h1": 8.0,
                       "rampIn": True, "rampOut": True}],
        }]}
        with self.assertRaisesRegex(ValueError, "surveySourceSha256"):
            bp.validate_sidecar(bad)
        bad["bridges"][0]["surveySourceSha256"] = "a" * 64
        bp.validate_sidecar(bad)

        bad_tunnel = {"bridges": [], "tunnels": [{
            "wayId": 9, "name": "Fake Tunnel", "status": "excavated"
        }]}
        with self.assertRaisesRegex(ValueError, "topology-only"):
            bp.validate_sidecar(bad_tunnel)

    def test_ground_merge_and_preview_4tuple_export(self):
        world = {
            "name": "dem-merge",
            "lanes": [
                lane(0, [[0, 0], [200, 0], [400, 0]], way=10,
                     tags={"highway": "trunk", "bridge": "viaduct", "layer": "1"}),
                lane(1, [[200, -50], [200, 50]], way=20,
                     tags={"highway": "primary"}),
            ],
        }
        sidecar = bp.build_profiles(world)
        ground = {
            "schemaVersion": 1,
            "lanes": [
                [[0.0, 1660.0], [200.0, 1664.0], [400.0, 1670.0]],
                [[0.0, 1662.0], [100.0, 1662.0]],
            ],
        }
        applied = bp.apply_profiles(world, sidecar, ground_sidecar=ground)
        self.assertEqual(applied["environment"]["groundDatumM"], 1660.0)
        # Mid-span of bridge at s=200: ground=(1664-1660)=4.0 + deck(6.0+2.0)=8.0 => 12.0 m
        z_mid, _ = bp.road_elevation_at(applied, 0, 200.0)
        self.assertAlmostEqual(z_mid, 12.0, places=6)
        # Smooth interior point s=150: slope matches central finite difference within 1e-5
        _, slope_int = bp.road_elevation_at(applied, 0, 150.0)
        z_a, _ = bp.road_elevation_at(applied, 0, 150.0 - 1e-4)
        z_b, _ = bp.road_elevation_at(applied, 0, 150.0 + 1e-4)
        self.assertAlmostEqual(math.tan(slope_int), (z_b - z_a) / 2e-4, places=5)

        preview = bp.export_preview_world(applied)
        self.assertEqual(len(preview["lanes"]), 2)
        self.assertEqual(preview["lanes"][0]["pts"][1], [200.0, 0.0, 200.0, 12.0])
        self.assertEqual(preview["lanes"][0]["ground"], [0.0, 4.0, 10.0])
        self.assertEqual(preview["flyovers"][0][9], "estimate")

    def test_python_and_cpp_road_elevation_agree_within_one_mm(self):
        smoke_bin = ROOT / "build/nairobi_core_world_smoke"
        if not smoke_bin.exists():
            self.skipTest("nairobi_core_world_smoke binary not built")
        world = {
            "name": "cpp-parity",
            "trafficSide": "left",
            "lanes": [
                {
                    "id": 0, "width": 7.5, "lanes": 2,
                    "speedLimit": 22.0, "mu": 0.85,
                    "points": [[0.0, 0.0], [250.0, 0.0], [500.0, 0.0]],
                    "next": [],
                    "source": {"wayId": 77, "direction": 1, "segment": 0,
                               "tags": {"highway": "trunk", "bridge": "viaduct",
                                        "layer": "1", "name": "Parity Viaduct"}},
                },
                {
                    "id": 1, "width": 7.0, "lanes": 2,
                    "speedLimit": 16.0, "mu": 0.85,
                    "points": [[250.0, -60.0], [250.0, 60.0]],
                    "next": [],
                    "source": {"wayId": 78, "direction": 1, "segment": 0,
                               "tags": {"highway": "primary"}},
                },
            ],
            "lights": [], "zones": [], "bridges": [],
        }
        sidecar = bp.build_profiles(world)
        ground = {
            "schemaVersion": 1,
            "lanes": [
                [[0.0, 1650.0], [250.0, 1656.5], [500.0, 1661.0]],
                [[0.0, 1653.0], [120.0, 1653.0]],
            ],
        }
        applied = bp.apply_profiles(world, sidecar, ground_sidecar=ground)
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as tf:
            json.dump(applied, tf)
            tmp_path = Path(tf.name)
        try:
            proc = subprocess.run([str(smoke_bin), str(tmp_path)],
                                  capture_output=True, text=True, check=True)
            samples = re.findall(
                r"s=([+-]?\d+\.\d+)\s+height=([+-]?\d+\.\d+)\s+grade=([+-]?\d+\.\d+)",
                proc.stdout)
            self.assertGreaterEqual(len(samples), 5)
            for s_str, h_str, g_str in samples:
                s_val = float(s_str)
                py_h, py_slope = bp.road_elevation_at(applied, 0, s_val)
                self.assertLess(abs(py_h - float(h_str)), 0.001,
                                f"height mismatch at s={s_val}")
                self.assertLess(abs(math.tan(py_slope) - float(g_str)), 0.001,
                                f"grade mismatch at s={s_val}")
        finally:
            tmp_path.unlink(missing_ok=True)


if __name__ == "__main__":
    unittest.main()
