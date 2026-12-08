"""No source-map repair/inference: audit synthetic geometry only."""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("alignment", ROOT / "tools/audit_world_alignment.py")
ALIGNMENT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ALIGNMENT)


class WorldAlignmentTests(unittest.TestCase):
    def test_reports_gap_without_modifying_geometry(self):
        world = {"lanes": [
            {"id": 50, "points": [[0, 0], [10, 0]], "next": [1]},
            {"id": 99, "points": [[50, 0], [60, 0]], "next": []},
        ]}
        result = ALIGNMENT.audit(world)
        self.assertEqual(result["findings"], [{"kind": "disconnected-next", "lane": 0,
                                               "next": 1, "gapM": 40.0}])
        self.assertEqual(world["lanes"][1]["points"][0], [50, 0])

    def test_crossed_road_vs_empty_flyover(self):
        world = {"lanes": [
            {"points": [[0, 0], [100, 0]]},
            {"points": [[50, -30], [50, 30]]},
        ], "environment": {"flyovers": [{"lane": 0, "s0": 40, "s1": 60}]}}
        self.assertEqual(ALIGNMENT.audit(world)["findings"], [])
        world["environment"]["flyovers"][0].update(s0=70, s1=90)
        self.assertEqual(ALIGNMENT.audit(world)["findings"][0]["kind"],
                         "flyover-without-crossed-road")

    def test_alignment_fixture_has_no_teleport_edges_or_empty_flyovers(self):
        import json
        world = json.loads((ROOT / "tests/fixtures/worlds/alignment_loop.json").read_text())
        self.assertEqual(ALIGNMENT.audit(world)["findings"], [])

    def test_rejects_invalid_reference(self):
        world = {"lanes": [{"points": [[0, 0], [10, 0]], "next": [5]}]}
        self.assertEqual(ALIGNMENT.audit(world)["findings"][0]["kind"], "invalid-next-index")
