# Environment mechanics and rendering research

This pass uses the references below as design guidance, not as calibration data
or a claim of photorealism, full hydrodynamics, or engineering approval.

## Road humps and suspension

- [FHWA traffic calming ePrimer](https://highways.dot.gov/safety/speed-management/traffic-calming-eprimer/module-3-part-2):
  a typical speed hump is about 12 ft long and 3–4 in high, and generally suits
  low-speed streets rather than major roads, transit or emergency routes. The
  two village humps are 3.66 m by 0.076 m and use a smooth cosine profile.
  Overlaps with bridge and flyover profiles are rejected by the loader.
  The preview adds visual warning signs on each approach; their placement is
  fictional and has not been professionally surveyed.
- In a [half-car model](https://github.com/Krish1520204/Vehicle-Suspension-Simulator),
  front and rear axle road inputs arrive separately, with a wheelbase/speed
  delay. The playable bridge samples the shared height profile at four tire
  locations, averages per axle, and integrates a damped heave/pitch spring
  response at 1 kHz. Approximate normal-load deltas feed the existing planar
  tire model; the weighted road grade also affects longitudinal gravity.
- This is **not** the separate Jolt 6-DOF chassis: the playable wheels follow
  the sampled surface kinematically, without unsprung mass, tire hop, individual
  left/right force transfer, or physical terrain mesh/raycast. Spring tuning and
  load caps are provisional; traffic AI and the Godot shell do not yet share
  this dynamic visualization. The truck's many physical axles are approximated
  by two effective axles. Potholes now supply radial negative road-height inputs;
  see the [living environment pass](living_environment_and_infrastructure.md).

## River flow and water

- [USGS river hydraulics](https://pubs.usgs.gov/ja/70193968/70193968.pdf)
  describes the dependency of flow on channel geometry, roughness and slope;
  discharge is mean velocity times wetted area. The four authored speeds here
  are artistic placeholders rather than measured discharges or flood forecasts.
- [Shallow-water rendering research](https://www.tandfonline.com/doi/full/10.1080/19475683.2015.1050064)
  and [GPU Gems water](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models)
  discuss flow-directed, animated surface detail. This preview scrolls a
  procedural normal pattern in each polyline's point order. Current direction
  comes from the closest segment tangent. Submerged planar vehicle velocity is
  relaxed toward that current with a simple linear drag; tire grip and rolling
  resistance now reach the next physics step. Bridge decks remain dry.
- There is **no** flow solver, riverbed depth, buoyancy, flood propagation,
  erosion, wake, shallow-water equations, or validated fluid forces. Scenery
  water is still a flat overlay, with no carved riverbed or physical shoreline.
  Segment seams and channel-uniform velocity are visual/physical approximations.
  Grade/flood scaling, nearest-bank sound and m/s surface animation are described
  in the [living environment pass](living_environment_and_infrastructure.md).

## Trees, grass and clouds

- [FAO riparian buffers](https://openknowledge.fao.org/server/api/core/bitstreams/aae3a349-0b36-4115-bfe4-c228313379af/content)
  describes bank-side grasses, shrubs and trees. Optional seeded riparian trees
  are generated with road, building and water clearance; their trunks use the
  existing actual collision system. This is not an ecosystem simulation or a
  regional species inventory.
- [GPU Gems tree wind](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-6-gpu-generated-procedural-wind-animations-trees)
  describes branch hierarchy and different motions. This implementation adds
  independently swaying branch clusters, leaf-patterned crowns, and GPU-swayed
  grass without moving collision trunks; it is not a physical wind field.
- [NOAA cloud classification](https://www.noaa.gov/jetstream/clouds/ten-basic-clouds)
  describes domed, flat-based cumulus and patchy, layered stratocumulus.
  The shared [terrain/sky presentation](terrain_grass_and_sky.md) now uses six
  procedural sky-dome modes with weather/day-night lighting, not physical
  volumetric clouds.

## Further work

Connect the playable world to shared terrain geometry and Jolt wheel raycasts;
validate suspension parameters for each vehicle. Add surveyed riverbed and flow
metadata, proper shallow-water and buoyancy interaction, biome-specific scanned
vegetation assets and LODs, physically based cloud lighting, and performance
budgets across devices. Validate warnings and hump placement for the road context.
