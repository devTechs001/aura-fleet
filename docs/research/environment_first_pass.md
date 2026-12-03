# Environmental fidelity: research and first-pass implementation

This is an incremental foundation, not a claim of photorealism or a complete
terrain simulator. It preserves the existing planar road graph and the existing
bridge/flyover elevation model. The following references informed the choices:

- [FHWA LTPP Distress Identification Manual](https://www.fhwa.dot.gov/publications/research/infrastructure/pavements/ltpp/13092/001.cfm):
  distinguishes wheel-path fatigue cracking, edge cracking, patches, potholes,
  and ruts. This pass uses photographic pavement and subtle *visual* wheel-path
  cracks; pre-existing authored pothole windows are the only corresponding
  suspension events. The crack visuals are not a pavement-damage simulation.
- [Idaho Gravel Roads Manual](https://lhtac.org/wordpress/wp-content/uploads/2021/04/Gravel-Roads-Manual-Final_Web-2021.pdf):
  crown and drainage are fundamental; corrugations run across loose roads and
  ruts form under traffic on weak/wet foundations. Future work needs continuous
  surface profiles, camber, ruts, drainage and weather-dependent mechanical
  state rather than applying 3D-looking overlays to a flat tyre contact plane.
- [NASA grassland overview](https://earthobservatory.nasa.gov/biome/biograssland.php)
  and [FAO grassland descriptions](https://www.fao.org/agriculture/crops/thematic-sitemap/theme/spi/scpi-home/managing-ecosystems/management-of-grasslands-and-rangelands/grasslands-what/en/):
  grass length and tree density vary with water, grazing and local conditions.
  The initial verge generator uses short and taller clumps and the forest has
  two deeper, deterministic tree clusters. These are illustrative biome
  patterns, not a claim to reproduce a specific species or surveyed ecosystem.
- [WMO cloud identification guide](https://cloudatlas.wmo.int/en/cloud-identification-guide.html)
  and [WMO precipitation associations](https://cloudatlas.wmo.int/en/Associated-cloud-forms-table.html):
  cumulus is detached, stratocumulus is a patchy layer, and nimbostratus is a
  rain-bearing layer. Rain selects a stylized cloud regime; it is not a
  forecasting model. Rain already changes friction in the driving sim. The
  added exponentially accumulated/drying surface wetness controls appearance
  and puddles only: it does not yet change tyre friction or hydroplaning.
- [FHWA roadway geometry](https://highways.dot.gov/safety/other/older-road-user/handbook-designing-roadways-aging-population/chapter-4-roadway):
  horizontal and vertical curves, sight lines and stopping distances are coupled.
  Existing authored planar curves and flyover ramps are retained. The new distant
  ridges are **visual scenery only**, not collidable hills, valleys, or a
  physically drivable heightfield. Viewpoint cameras do not move the vehicle.
- [Calinou seamless-textures](https://github.com/Calinou/seamless-textures)
  provides the locally bundled, CC0, photo-derived albedo and normal maps. See
  `assets/environment/README.md` for the pinned revision and transformations.
  The sand material temporarily uses a tinted aggregate photo; its friction and
  rolling resistance values, like rock, are provisional, not field calibrated.

## Engineering priorities for the next stages

1. Create an authored or surveyed heightfield shared by road geometry, terrain
   mesh, vehicle contact/raycast, props, traffic, water and bridges; test seams,
   grade forces, slopes, camera occlusion, and ground/bridge separation.
2. Add biome and moisture maps, real sand/mud/soil PBR sets, surface blending,
   instanced vegetation with distance LOD, tree species and stem/branch collision
   only where the physics backend supports it.
3. Add validated road design metadata (surface, crown, shoulders, cracks and
   wear severity, drainage, markings) and geometry-aware corners/vertical
   curves; avoid mismatched visual and physical road surfaces.
4. Extend weather to persistent water depth, drainage, wind and visibility;
   validate aquaplaning and braking against measured data before coupling these
   approximations to grip.
5. Add region-specific building assets with consistent footprints, entrances,
   road frontage and terrain foundations, plus higher-quality scenic points and
   reproducible performance budgets for desktop and mobile.
