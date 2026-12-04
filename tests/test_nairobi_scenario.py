"""Offline scenario invariants; no external city input committed or fetched in CI."""
import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from nairobi_scenario import setup


class NairobiScenarioTests(unittest.TestCase):
    def world(self):
        names = ["Kenyatta Avenue", "City Hall Way", "Harambee Avenue", "Moi Avenue"]
        lanes = []
        for i, name in enumerate(names):
            lanes.append({"id": i, "points": [[i*100, 0], [(i+1)*100, 0]],
                          "next": [i+1] if i < 3 else [],
                          "source": {"wayId": 4741911 if i == 0 else i,
                                     "nodeIds": [280120799, 1] if i == 0 else [i, i+1],
                                     "direction": 1, "tags": {"name": name}}})
        return {"lanes": lanes}

    def test_start_and_routes_do_not_change_roads(self):
        world = self.world()
        original = copy.deepcopy(world["lanes"])
        setup(world)
        self.assertEqual(world["lanes"], original)
        self.assertEqual(world["spawn"], {"lane": 0, "s": 40.0})
        self.assertEqual(len(world["scenario"]["routes"]), 3)
        for route in world["scenario"]["routes"]:
            for a, b in zip(route["lanes"], route["lanes"][1:]):
                self.assertIn(b, original[a]["next"])
                self.assertEqual(original[a]["source"]["nodeIds"][-1], original[b]["source"]["nodeIds"][0])
        self.assertIn("Factory site not selected", world["scenario"]["notice"])

    def test_no_invented_connector_to_unreachable_target(self):
        world = self.world()
        world["lanes"][0]["next"] = []
        with self.assertRaisesRegex(ValueError, "No source-connected"):
            setup(world)

    def test_changed_source_start_requires_review(self):
        world = self.world()
        world["lanes"][0]["source"]["wayId"] = 99
        with self.assertRaisesRegex(ValueError, "start source segment changed"):
            setup(world)

    def test_east_opt_in_does_not_invent_approach_if_source_missing(self):
        world = self.world()
        world['geo'] = {'supplementalSources': [{'roadWayIds': [999]}]}
        before = copy.deepcopy(world['lanes'])
        with self.assertRaisesRegex(ValueError, 'No source-connected eastern approach'):
            setup(world)
        self.assertEqual(world['lanes'], before)
