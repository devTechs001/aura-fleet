"""DEM sampling helpers; no GDAL or downloaded tile required."""
import importlib.util
import math
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("sample_dem", ROOT / "tools/sample_dem.py")
dem = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(dem)

LAT0, LON0 = -1.286389, 36.817223


class DemSamplingTests(unittest.TestCase):
    def test_local_frame_origin_and_axes(self):
        self.assertEqual(dem.local_to_latlon(0, 0, LAT0, LON0, 6371008.8), (LAT0, LON0))
        lat, lon = dem.local_to_latlon(1000.0, 0.0, LAT0, LON0, 6371008.8)
        self.assertAlmostEqual(lat, LAT0, places=12)
        expected = LON0 + math.degrees(1000.0 / (6371008.8 * math.cos(math.radians(LAT0))))
        self.assertAlmostEqual(lon, expected, places=12)
        lat, lon = dem.local_to_latlon(0.0, 1000.0, LAT0, LON0, 6371008.8)
        self.assertAlmostEqual(lon, LON0, places=12)
        self.assertAlmostEqual(lat, LAT0 + math.degrees(1000.0 / 6371008.8), places=12)

    def test_low_percentile_picks_low_sample(self):
        values = [1.0, 2.0, 3.0, 4.0, 5.0]
        self.assertEqual(dem.percentile_sorted(values, 0), 1.0)
        self.assertEqual(dem.percentile_sorted(values, 100), 5.0)
        self.assertEqual(dem.percentile_sorted(values, 50), 3.0)
        self.assertEqual(dem.percentile_sorted(values, 25), 2.0)

    def test_weighted_percentile_respects_weights(self):
        pairs = [(1.0, 100.0), (10.0, 1.0)]
        self.assertAlmostEqual(dem.weighted_percentile(pairs, 50), 1.0)
        self.assertAlmostEqual(dem.weighted_percentile(pairs, 100), 10.0)

    def test_uniform_profile_interpolates_and_keeps_ends(self):
        grid, values = dem.uniform_profile([0.0, 10.0, 30.0], [100.0, 110.0, 130.0], 10.0)
        self.assertEqual(len(grid), 4)
        self.assertEqual(grid[0], 0.0)
        self.assertEqual(grid[-1], 30.0)
        self.assertAlmostEqual(values[0], 100.0)
        self.assertAlmostEqual(values[1], 110.0)
        self.assertAlmostEqual(values[2], 120.0)
        self.assertAlmostEqual(values[3], 130.0)

    def test_uniform_profile_handles_lane_shorter_than_step(self):
        grid, values = dem.uniform_profile([0.0, 5.0], [10.0, 12.0], 10.0)
        self.assertEqual(grid, [0.0, 5.0])
        self.assertEqual(values, [10.0, 12.0])

    def test_smooth_grid_spreads_a_step(self):
        grid = [0.0, 10.0, 20.0, 30.0, 40.0]
        out = dem.smooth_grid(grid, [0.0, 0.0, 10.0, 0.0, 0.0], 10.0, 10.0)
        self.assertAlmostEqual(out[0], 0.0)
        self.assertAlmostEqual(out[1], 10.0 / 3.0)
        self.assertAlmostEqual(out[2], 10.0 / 3.0)
        self.assertAlmostEqual(out[3], 10.0 / 3.0)
        self.assertAlmostEqual(out[4], 0.0)

    def test_value_at_clamps_and_interpolates(self):
        grid = [0.0, 10.0, 20.0]
        values = [100.0, 110.0, 130.0]
        self.assertEqual(dem.value_at(grid, values, -5.0), 100.0)
        self.assertEqual(dem.value_at(grid, values, 25.0), 130.0)
        self.assertAlmostEqual(dem.value_at(grid, values, 5.0), 105.0)
        self.assertAlmostEqual(dem.value_at(grid, values, 15.0), 120.0)


if __name__ == "__main__":
    unittest.main()
