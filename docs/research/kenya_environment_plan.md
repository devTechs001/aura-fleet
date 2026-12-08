> Historical research: the fictional training/legacy worlds and Godot demo
> described below are removed. The preview now uses source-derived Nairobi;
> `AURA_WORLD=legacy` is rejected, not a supported launch option. Small mechanics
> fixtures live only in `tests/fixtures/worlds/`. [Removal audit](../LEGACY_WORLD_REMOVAL.md).

# Kenya-first environment: research and engineering plan

Research and first implementation, December 2026. This is a design and validation plan, not a claim that the current prototype is a surveyed Kenyan road network or a photorealistic simulation. Existing fictional `four_biome_loop.json` is a systems test bed; do not label it Nairobi or treat its buildings, surfaces, junctions or water levels as surveyed data.

## Evidence and implications

| Subject | Evidence | Design implication |
|---|---|---|
| Roads | Kenya's [Road Design Manual, Part I](https://transport.go.ke/sites/default/files/2023-07/Part%201%20-%20Geometric%20Design,%20Road%20Safety%20Audits%20and%20Traffic%20Surveys.pdf) distinguishes urban and rural functions, alignment, junctions and road classes; [Part III](https://transport.go.ke/sites/default/files/2023-07/Part%203%20-%20Materials%20and%20Pavement%20Design%20for%20New%20Roads.pdf) covers flexible, concrete and gravel roads and the wear of gravel. | Separate network function from physical surface, width, grade, drainage and condition; don't assume every city road is pristine asphalt or every rural road is mud. Record provenance for measured values; tune unmeasured grip as provisional. |
| Driving | The [NTSA Highway Code](https://pdfcoffee.com/highway-codepdf-pdf-free.html) describes keeping left, with exceptions, and overtaking on the right. | Kenya content needs left-hand traffic, correct opposing-direction lanes, junction priority, markings and right-hand-drive vehicles. The training loop supports a configurable traffic-side target, but opposing flows, junction priority and the LHD cockpit still need work before claiming Kenya fidelity. |
| Climate | [Kenya Meteorological Department climate report](https://meteo.go.ke/documents/105/SoC_Kenya_2023_final.pdf) describes long rains in March–May and short rains in October–December, with regional and year-to-year variation. [WMO Nairobi climate normals](https://worldweather.wmo.int/en/city.html?cityId=251) show a cooler June–August period. | Author regional weather, not a universal four-season cycle. Use seasonal probabilities, not prescribed daily weather. Fog, cloud, rain, dry spells and drainage vary by elevation and region. Snow belongs at high elevations, not ordinary Nairobi streets; a manual snow test mode is still useful. |
| Day/night | Nairobi's near-equatorial setting is a useful first approximation, but solar direction, declination and changing daylight need a location/date model. | Use latitude, longitude, date, time zone and time scale to derive sun and moon directions and phase; shadows and streetlights follow those values. The current fixed 6–18 sun arc is a stylized placeholder, not astronomical. |
| Rivers | [USGS streamgaging](https://www.usgs.gov/mission-areas/water-resources/science/streamgaging-basics) explains that discharge depends on cross-sectional area and velocity, and stage–discharge relationships are site-specific. | Track direction, bed, width, depth and roughness, with surveyed/estimated provenance. A moving water texture or drag toward a tangent is not a flow solver; avoid claiming flood prediction. |
| Vegetation | The [Mount Kenya protected-area description](https://web.archive.org/web/20080311111851/http://www.unep-wcmc.org/sites/wh/mt_kenya.html) illustrates altitude-dependent vegetation and high-altitude snow. | Build locally reviewed species palettes by biome and altitude. Place clusters with terrain, water and road setbacks; trunks need stable collisions even when leaves sway. Avoid one generic tree across Kenya. |
| Sound | Godot's [AudioStreamPlayer3D documentation](https://docs.godotengine.org/en/stable/classes/class_audiostreamplayer3d.html) describes positional attenuation, directionality and Doppler. | Separate global rain/wind ambience from localized rivers, crossings, markets and traffic. Add distance/occlusion and interiors, and test listener movement and mix budgets. Record or license authentic local material; the existing synthesized audio is not field recording. |

## Existing foundation and this change

The engine-independent C++ core has surface categories, tire and rolling resistance paths, AI traffic, a clock, polyline rivers, trees, road obstacles and a Godot bridge. Jolt is vendored for the separate chassis/terrain work. The web shell presents a procedural fictional world. See [environment mechanics](environment_mechanics.md) for what these models do and explicitly do not do.

This pass connects existing global `surfaceWetness01` to the playable vehicle, off-road mud, AI tire grip and road-water hiss. Precipitation still directly controls visibility, wipers and AI visibility/speed; water on the road now builds and dries gradually rather than vanishing with the rain. The 18 s wetting and 150 s drying time constants are **gameplay tuning in real simulation seconds**, not measured Kenyan drainage. Dirt still flips abruptly to the existing mud preset at a threshold. One global scalar cannot represent a sheltered tunnel, standing water, different soil permeability, road temperature, spatially varying storms or track grooves. Weather exposure is stepped once per bridge frame; deterministic replay across different frame schedules is not yet guaranteed. Any other caller of the traffic system must advance `stepWeatherExposure` itself or initialize wetness explicitly for a pre-wet scenario.

## Independent fog and manual precipitation

The web training loop now has independent fog controls. Fog reduces the
normalized visibility value and AI target speed, enables automatic headlights
at high intensity, and drives the preview's distance fog. It does not itself
produce rainfall or wet the road. Manual rain selection takes precedence over
the scripted delivery rain until **Scenario Rain** is selected again; wetness
continues to accumulate or dry gradually in either mode. Restoring scenario
control does not forcibly clear fog or already-fallen rain.

These are global, instantaneous controls with gameplay-tuned values: no
localized valley fog, transition model, physical visibility in metres,
condensation, measured AI reaction distance, or calibrated scattering. There
is no seasonal weather generator or snow system yet. Godot's demo does not
provide these new menu controls. The fictional world is not a real forecast.

## Left-hand training loop

`data/worlds/kenya_training_loop.json` is a **fictional copy** of the existing loop with `"trafficSide": "left"`; it is not Nairobi or a real route. Neither fictional loop is selectable in the current preview. A missing `trafficSide` defaults to `"right"`; invalid values fail loading. The bridge spawns and targets AI in the chosen outer lane, moves the player spawn and web autopilot target to the left for the training loop, and keeps terminal pedestrians and passenger boarding at the traffic-side curb. Single-lane roads use the center. Lane offsets assume equal-width sub-lanes across the full authored carriageway.

This is **not** a complete two-way Kenya road system: all existing graph paths are authored in one forward direction, no oncoming traffic or general overtaking/junction rules are implemented, lane markings are generic, and the existing vehicle rig/cockpit assets are not converted to right-hand drive. Local surveying, authentic streetscapes and weather remain future work. The sample duplicates the fictional world to avoid changing the existing regression world; changes to that world do not automatically propagate to the training copy.

## World-building pipeline and tools

1. **Choose one small, verifiable slice**, e.g. a Nairobi urban junction to peri-urban road, including one actual bridge and a short unpaved spur. Confirm the precise area, scale (1:1 versus compressed), target hardware and reference-date with the project owner before sourcing. Initial acceptance should be about a few kilometres, not an entire continent.
2. **Sources and rights:** gather field photographs, measurements and audio with permission, date, GPS/coordinate system and release details. Consider [OpenStreetMap](https://www.openstreetmap.org/copyright) for road and building topology: attribution is required, and ODbL implications for derived databases must be reviewed before release. Verify terms, vertical datum, resolution and attribution individually for any DEM, imagery, sounds and assets; don't use unlicensed map imagery. Maintain a source manifest and notices; missing data must be marked inferred, not silently presented as surveyed.
3. **GIS and DCC:** use QGIS/GDAL for inspecting, clipping and reprojecting data; Python for repeatable import/validation; Blender for authored meshes, LODs and glTF export. These are proposed tools, not newly installed dependencies. Use metres in a documented local projected coordinate system, store the geodetic origin, vertical datum and tile transforms, and keep origin rebasing in mind for long routes. Bridge decks and river channels require explicit elevation/grade separation; a surface DEM may include buildings and tree canopy.
4. **Compile a versioned world:** lanes with directed connections and legal turns, speed, lane direction, road class, materials and condition; terrain/river elevations; sidewalks, signal phases, crossings and street furniture; asset IDs, source/rights metadata and stable seeds. Validate missing references, disconnected routes, gradients, clearances, water/deck overlap, collisions and placement before runtime. Keep raw large datasets out of Git under an agreed storage policy.
5. **Runtime:** stream cells around the player with deterministic object IDs, spatial indexes and LODs; one authoritative geometry/material query must serve collision, tires, traffic and rendering. Run simulation on a fixed time base with recorded weather/traffic seeds; presentation interpolates independently. Budget memory, draw calls, physics and audio voices against target hardware.

## Implementation sequence and acceptance gates

1. **Network and terrain:** left-hand directed lanes, junctions/roundabouts, correct intersection elevations, connected routes and a terrain-backed road mesh. Verify route reachability, centerline/grade continuity, collision clearance and a heavy vehicle's swept path around corners and under flyovers. Preserve the current fictional loop as a regression scene.
2. **Pavement/off-road:** authored asphalt, seal, concrete, gravel, dirt, sand and rock with PBR material sets, wear masks, puddles, ruts and localized potholes. Sample at each wheel from the same surface mesh. Test wet/dry braking, rolling resistance, roughness and visual/physics alignment at seams; calibrate from defensible data rather than inventing universal friction coefficients.
3. **Atmosphere and time:** regional rainfall schedules with independently seeded events, spatial wetness/drainage, fog/visibility, a date/location solar and lunar model, shadows and streetlight response. Test dry–rain–dry, sunrise/sunset, storm transitions and replay at fixed ticks. Snow and frost should be elevation/temperature gated.
4. **Water and ecology:** carve a bed and render a connected water surface; start with directional flows and depth-dependent vehicle forces before evaluating a shallow-water solver. Test bridges remain dry, fords interact with water, currents follow bends and sounds are audible by distance. Add native vegetation layers, wind and collision, seasonal variation and LOD, reviewed against local references.
5. **Living places:** authored city blocks and landmarks, markets, stations, toll areas, signals, crossings and pedestrians. Validate real-world inspiration locally rather than relying on stereotypes; test pedestrian clearance, signal compliance and heavy-vehicle access. Assets and ambient recordings need explicit rights and attribution.
6. **Africa expansion:** only after a playable Kenya slice meets performance, geographic and simulation gates, add other corridors with local traffic rules, climate and datasets, not a single Africa-wide palette.

## Open decisions and risks

Target platform, slice location and world scale are not yet specified. Realism requires local survey/recording, artist and engineering time, material calibration and rights review; no automatic tool makes a real city from this prototype. Prioritize reproducibility and credible approximations over unsupported claims of photorealism, real hydrology or validated vehicle safety behavior.
