# Geographic sunlight: research and implementation contract

Research continuation: 3 December 2026. This advances the documented sunlight
construction gate, not the source map's geographic or legal verification.

## Evidence and chosen model

The earlier Kenya construction research identified NOAA's published fractional-
year approximation: equation of time, solar declination, true solar time and
hour angle, followed by geometric solar zenith/azimuth. References:

- https://gml.noaa.gov/grad/solcalc/solareqns.PDF
- https://gml.noaa.gov/grad/solcalc/calcdetails.html

Implement those published equations independently in C++; no runtime web API,
clock lookup or external astronomy dependency. Normalize the input to UTC before
computing fractional year (365 or 366 days), so equivalent UTC instants expressed
with different fixed offsets give identical directions. Longitude is positive
east; UTC offset is local minus UTC. Output is a unit **east/north/up** vector,
geometric altitude, and azimuth clockwise from north. No refraction, terrain
horizon, altitude/parallax correction, eclipse or lunar ephemeris is claimed.
This low-cost approximation is for simulation lighting, not surveying/navigation.

For an independent numerical cross-check, inspected these pinned pvlib tests and
fixtures (public reference data only, no downloaded code executed):

- https://github.com/pvlib/pvlib-python/blob/35f601ff86eb0ccb102e06e38600c5e6c6a8678d/tests/test_solarposition.py
- https://github.com/pvlib/pvlib-python/blob/35f601ff86eb0ccb102e06e38600c5e6c6a8678d/tests/conftest.py

They exercise the NREL SPA reference at Golden, Colorado: latitude 39.742476,
longitude −105.1786, 17 October 2003 12:30:30 fixed MST (UTC−7); geometric
altitude 39.872046 degrees, azimuth 194.340241 degrees. The fixture's generic
index is relabeled with the actual localized test timestamps by its test; do
not interpret that index as the example's UTC instant. Compare our approximation
to the **geometric**, not apparent/refracted altitude with deliberately loose
0.5-degree tolerances. This one reference is not a global accuracy guarantee.
Also test Kenya seasonal north/south solar direction, timezone equivalence,
leap/year and midnight continuity, cardinal axes and polar finiteness.

## Contract before construction

- Opt-in `daylight.model = geographic` world settings require a valid explicit
  calendar date, latitude/longitude and fixed UTC offset. Missing settings leave
  existing worlds' lighting behavior unchanged; malformed settings fail load.
- The date is an **authored scenario start date**, not the OSM snapshot date,
  retrieval date or real wall clock. Elapsed game days advance its Gregorian
  calendar. Fixed offsets do not imply automatic DST/timezone rule support.
- Nairobi acquisition uses its declared local origin, UTC+3, and an explicit
  fixed 2026-12-03 scenario date. Original map date stays null. Re-audit the world
  because these settings change its input fingerprint.
- Sun altitude drives darkness/twilight and the existing AI/visibility/cockpit
  paths. Artistic color/intensity/twilight ramps remain labeled approximations.
- Browser consumes the same core direction, mapped from ENU to Three.js
  `(east, up, -north)`. Directional-light target must follow the player; a light
  aimed at the world origin would otherwise change direction as the player moves.
- Keep the legacy moon model visibly identified as stylized. Do not derive a
  supposedly astronomical moon by negating the new geographic sun.
- This change is not a shadow-map/terrain-horizon/photometric renderer upgrade.
  A shared direction is necessary but not sufficient for realistic shadows.
- Godot continues to use its existing shell lighting until it consumes the
  geographic direction; do not claim all presentation shells are upgraded.
