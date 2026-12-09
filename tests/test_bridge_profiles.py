"""Bridge-profile helper tests; no generated world or C++ build required."""
import importlib.util
from pathlib import Path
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


if __name__ == "__main__":
    unittest.main()
