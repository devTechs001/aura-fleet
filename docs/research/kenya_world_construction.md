> Audit update: the compressed `kenya_cities.json` blockout and generator
> discussed as the initial baseline below have now been deleted. The source-map
> city pipelines and shared simulation remain. [Removal audit](../LEGACY_WORLD_REMOVAL.md).

# Kenya-first world construction: evidence, systems and production specification

Research / repository audit: **3 December 2026**. This document is the next-step
construction specification, not a claim that the entire requested country has
been built. It supplements, rather than erases, the earlier environment notes.
The executable workflow is in [WORLD_PIPELINE.md](../WORLD_PIPELINE.md).

**Continuation:** [Nairobi source-geometry construction](../NAIROBI_SOURCE_DRAFT.md)
now uses a pinned third-party OSM-attributed mirror, with unknown original map
date and absent restriction/polygon relations. Simple building rings now drive
browser extrusion and planar polygon contact; complete reviewed sources remain
pending. The following audit describes the initial baseline unless updated below.

**Outer-county continuation:** [Metro 360° atlas](../METRO_360_ATLAS.md) adds
a separately sourced, local-evaluation Nairobi/Kiambu/limited-Machakos road
inventory and city-scale orbit/inspection. Rights/provenance remain unresolved;
it is not expanded drivable topology or complete city construction. See
[actual coverage and accuracy research](metro_expansion_accuracy.md).

## 1. Audit conclusion and scope

The repository already owns useful C++ tire, drivetrain, suspension, surface,
traffic, rain/fog/snow, retained wetness, simplified river, forest, procedural
building, sky/moon and synthesized-audio systems. Godot is an available shell;
the browser preview runs the same simulation bridge. Replacing this foundation
with a disconnected visual mockup would lose working mechanics.

The key missing foundation is **reviewed geographic input and shared 3D world
authority**. `kenya_cities.json` uses approximate city coordinates, straight
interpolation, oval city rings, synthetic terrain, narrow polyline lakes and
illustrative infrastructure. Its earlier “geographically faithful” wording was
incorrect and is corrected in the generator, data and tests. Graph reachability
alone is not evidence that junction endpoints meet or that roads follow reality.
An unsupported “surveyed” label is worse than an explicitly rough blockout.

This implementation therefore builds source acquisition contracts, an offline
OSM-to-world compiler, source geometry inspection, provenance/failure checks,
and regional weather authoring. **Initial pass:** no city source was acquired. **Continuation:** a small
OSM-attributed Nairobi mirror is acquired locally with pinned provenance; its
original snapshot date is unknown. Reviewed complete extracts, surveyed height
profiles, photogrammetry and field recordings are still unavailable. Do not
substitute either the synthetic fixture or the unreviewed mirror for a survey.

## 2. Research findings → engineering decisions

### 2.1 Roads, numbering and accurate mapping

- Kenya's transport ministry publishes separate geometric, drainage, pavement,
  signs, markings and signals manuals. Use the current applicable edition and
  field conditions; road class alone does not determine lane count, pavement,
  grade, speed or surface condition. The ministry's manuals index is the
  acquisition starting point. [3](https://transport.go.ke/egis-manuals)
- OSM maps carriageway centreline geometry with shared-node junctions;
  `lanes` is generally the **total** motorized lane count, directional counts
  require directional tags, and bridge/layer geometry must not become an
  intersection just because two lines cross on a flat map.
  [1](https://wiki.openstreetmap.org/wiki/Highways)
  [2](https://wiki.openstreetmap.org/wiki/Key:lanes)
- Turn arrows and lane markings do not replace legal restriction relations.
  Lane-by-lane routing is a separate engineering task.
  [3](https://wiki.openstreetmap.org/wiki/Key:turn)
- Geofabrik provides a Kenya OSM extract and identifies the source data as
  OpenStreetMap under ODbL. Pin a snapshot/hash; never assume a moving
  `latest` URL is a reproducible input. Review attribution and derivative
  database obligations before distribution, separately from the software
  and artistic-asset licenses. [1](https://download.geofabrik.de/africa/kenya.html)
- Road reference names are inconsistent across sources and dates. The
  Nairobi–Mombasa corridor is described under A8 with historical A109 usage;
  avoid asserting that a legacy label proves the current road's exact
  alignment or administrative status. Preserve `name`, `ref`, source date and
  aliases, then verify against current authority records.
  [2](https://en.wikipedia.org/wiki/Nairobi%E2%80%93Mombasa_Road)
- The Nairobi Expressway operator describes a **27 km toll road from Mlolongo
  to James Gichuru junction**. It is not evidence of toll plazas all along
  the normal Nairobi–Mombasa road or of a continuous completed intercity
  expressway. Model distinct carriageways and their actual ramps, not an
  arbitrary raised segment of every trunk road.
  [1](https://nairobiexpressway.ke/about-nairobi-expressway)

**Decision:** begin with small 1:1 source-derived Nairobi and Mombasa cells.
Store raw geodetic coordinates/provenance, compile local metric paths and keep
all missing/inferred information explicit. Nationwide routes need tiled GIS
compilation, not ten-times-compressed polylines with real-world labels.

### 2.2 Geography, relief and waterways

Copernicus DEM is a **digital surface model**, including buildings,
infrastructure and vegetation, not a ready-to-drive bare-earth road mesh.
GLO-30 / GLO-90 are different resolution products with their own terms;
verify the actual downloaded product and license.
[1](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)

HydroRIVERS provides a global reach network, with inclusion thresholds and
long-term discharge **estimates**. It is useful for basin-scale planning,
not bathymetry, culvert detail, a measured daily current or flood depth on a
particular Kenyan road. [1](https://www.hydrosheds.org/products/hydrorivers)
[2](https://data.hydrosheds.org/file/technical-documentation/HydroRIVERS_TechDoc_v10.pdf)

**Decisions:**

- Import DEM as a dated regional backdrop, distinguish ellipsoidal/orthometric
  height and record vertical datum. Survey/author road longitudinal profile,
  crossfall, bridge deck, ramp and tunnel levels separately.
- Preserve river centreline and bank/lake polygon identities. A lake is not
  a thin moving river ribbon; ocean/creeks need coast polygons and a sea datum.
- Review drainage crossings by actual geometric intersection of road and
  channel plus independent deck/bed elevations. Never place a “Tana bridge”
  at an arbitrary road arclength because a nearby region contains the Tana.
- Rivers use flow-aligned normal maps, advected foam, depth-dependent colour,
  bank wetness and spatial audio. Set current/depth/roughness only from
  observations or clearly labeled authoring defaults.
- Existing river drag/flood scalars remain gameplay approximations. They are
  not mass-conserving Saint-Venant solvers, buoyancy or flood prediction.

### 2.3 Climate and Kenyan seasons

KMD identifies long-rain and short-rain regimes with strong regional and
interannual variability. The 2024 report illustrates why an average seasonal
shape cannot be treated as a forecast. [2](https://meteo.go.ke/publications/state-of-the-climate-report-2024/)
The 2026 long-rains outlook also distinguishes the highlands, lake basin,
southeastern lowlands and coast, with the coastal peak later than many inland
regions. [4](https://meteo.go.ke/news/technical-statement-from-the-twelfth-national-climate-outlook-forum-ncof12/)

**Decisions and implemented authoring model:**

- Do not force Kenya into a European spring/summer/autumn/winter weather loop.
  Use rain season, region, altitude, time of day and scenario seeds.
- Four opt-in profiles: highlands (Nairobi), coast (Mombasa), southeastern
  drylands, Lake Basin. Names identify **authoring presets**, not live GPS
  classification or newly acquired station normals.
- `regional_climate.hpp` provides deterministic targets from absolute game
  time and a seed, smoothed over three-game-hour slots. Monthly probability
  anchors, temperature lapse rate, fog/wind amplitudes and melt conversion
  are **provisional tuning**, not fitted climate measurements.
- Seasonal rain can drive the existing road-moisture/grip/spray, wipers,
  visibility, river-flood approximation, wind/tree-sway and ambience paths.
  Weather state and the existing exposure integrators still advance at bridge
  frame boundaries; the whole simulation is not thereby certified invariant
  to arbitrary rendering-frame partitions.
- No automatic city snowfall. Snow generation is gated to authored alpine
  elevations and sub-freezing model temperatures; manual snow remains a
  conspicuous physics QA override. The game does not claim public drivable
  roads at those alpine elevations.
- Weather generator output is stateless/repeatable; exposure state is not.
  Save current moisture, snow, water levels, seeds and clocks for a complete
  replay/save game. Spatial storm fronts and soil moisture remain future work.

### 2.4 Sun, shadows, moon and time

NOAA publishes fractional-year, solar declination, equation-of-time and solar
position equations. These are a suitable documented basis for a later
location/date-aware lighting model; NOAA also warns about support and accuracy
limitations of its calculators.
[1](https://gml.noaa.gov/grad/solcalc/solareqns.PDF)
[2](https://gml.noaa.gov/grad/solcalc/calcdetails.html)

**Initial decision:** preserve the clock-driven lighting while acknowledging its
fixed stylized sun arc and opposite moon arc. A physically located sky needs
calendar date + timezone (EAT for these cells), longitude/latitude, atmospheric
refraction assumptions and sun direction. A credible moon needs a separate
lunar ephemeris—not simply the sun on the opposite side. Streetlights and AI
headlights should use sun altitude / visibility with hysteresis, not a hard-coded
universal 18:00 cutoff. This pass does **not** implement that astronomy upgrade.

**Implemented continuation:** [Geographic sunlight](../GEOGRAPHIC_SUNLIGHT.md)
now adds an opt-in approximate NOAA geometric sun, explicit authored scenario
date/fixed UTC offset, Gregorian rollover, shared core darkness and browser ENU
light direction. The mirror map date is not inferred from the scenario date.
Moon, radiance, refraction, terrain horizons and full shadow rendering are not
upgraded; existing threshold hysteresis remains future work. See
[research/validation conventions](geographic_sunlight.md).

### 2.5 Rendering, vegetation and sound

Godot's optimization guidance explicitly addresses instancing/MultiMesh,
culling, LOD, tiled worlds and large-coordinate precision. Do not load a full
country's collision bodies and individual trees at once.
[2](https://docs.godotengine.org/en/stable/tutorials/performance/optimizing_3d_performance.html)

**Decisions:** separate authored source geometry from procedural dressing;
render instanced regional vegetation with stable IDs/seeds, distance tiers and
road setbacks. The existing broadleaf/conifer proxies are not a validated Kenya
species library. Local reviewers must approve tree palettes: highland planted
stands, riparian clusters, acacia-type dryland silhouettes and coastal palms
are different authoring needs, not interchangeable forests.

Use Godot spatial players (or equivalent engine facilities), with tested
attenuation, listener/cabin transforms, distance filters and explicit occlusion
logic where needed. The existing synthesized browser/core mix is useful for
feedback but is **not authentic local environmental recording**. Record or
license the required Kenyan ambience; do not use speech synthesis as an engine,
river, crowd or musical sound source.

## 3. World engineering contract

### 3.1 One surface authority

A road station needs `x,y,z`, tangent, curvature, grade, crossfall/banking,
carriageway and lane widths, material, condition, drainage/exposure and source
confidence. That geometry must agree across tire queries, Jolt suspension,
vehicle collision, AI, visual mesh, markings and audio. Decorative hills or
raised bridge visuals without matching wheel/collision height are not physical
terrain. The existing planar road bridge is a stepping stone, not this final
shared 3D authority.

Each material needs independently authored albedo, tangent-space normal,
roughness, ambient-occlusion and appropriate height/displacement at stated
metres-per-texture-repeat. Never bake illumination into colour maps or infer
friction from the texture's darkness. Road marking decals need depth bias,
correct scale and wear separate from pavement.

| Surface / region | Visual authoring | Mechanics / sound / weather response |
|---|---|---|
| New asphalt / expressway | fine aggregate, patch seams, drains, restrained sheen | dry/wet friction, rolling noise, spray; calibrate with vehicles |
| Aged urban asphalt | localized cracks, repaired utility cuts, raveling, faded paint | spatial roughness + isolated physical potholes; no universal city damage |
| Concrete / paving | joint pattern, authored slabs/blocks | separate eventual material response; importer currently approximates presets |
| Lateritic earth | region-specific red/brown soil, tracks, loose edges | wetting/infiltration, mud grip/sinkage, dry dust, tyre throw |
| Gravel / rock | variable aggregate, exposed stones, erosion channels | impact bandwidth, roughness, traction, suspension inputs |
| Coastal sand | sandy verges, dunes only where supported | sinkage/drag, dust suppression under rain; not uniform across Mombasa |

Wear should depend on mapped/observed condition first. Axle load, drainage,
maintenance age, runoff, heat and repeated passage can later drive progression.
Never scatter identical potholes every fixed distance on real roads. Match
collision geometry to visible cavities and model suspension contact per axle.

### 3.2 Road/city systems

- Kenya cells use left-hand travel and need appropriate RHD cockpits; changing
  the traffic-side flag alone is not complete vehicle/city authenticity.
- Junctions need authored movement curves, conflict areas, lane assignment,
  signs/stop lines, give-way priorities, pedestrian refuges and reviewed signal
  programs. An OSM signal node is not permission to guess all green phases.
- Bridges/flyovers need deck thickness, supports, expansion joints, safe
  approach vertical curves, edge rails, underside clearance and stream/road
  separation. Tunnels need lighting and sound transitions, not just a tag.
- Crossings, bumps, speed tables, streetlights, tolls, markets, terminals and
  fuel stations must come from sources or be visibly labeled gameplay sites.
  Toll charging, refueling and passenger operations require usable entry,
  stopping, exit and pedestrian paths, not a decorative box in a road.
- Buildings: exact footprint/holes → mesh → local facade/roof archetype →
  reviewed height → LOD/collision. A skyline tower or mall should not be named
  after a real landmark without the right location, dimensions and references.
- Markets need stall setbacks, goods access, pedestrian flows and permission
  for identifiable recorded voices. Warehouses/port gates need access rules.
- Route continuity needs end-to-start position/heading/height tests, not only
  integer `next` references. Grade-separated structures must remain distinct.

### 3.3 Water mechanics

For steady authoring, discharge `Q = A v` and a Manning-style relationship
`v ≈ R^(2/3) sqrt(S) / n` provide consistency checks **only** when channel
cross-section, roughness and slope are justified. Unknown depth/discharge stays
unknown. Flow direction in metadata does not prove a measured current.

A later local shallow-water solver needs water-volume balance, boundary
conditions, stable time steps, wet/dry treatment and test basins. Use it only
where vehicle interaction warrants the cost. Flood dynamics do not universally
require an offline solver; choose fidelity and computational budgets by scene.
Full water/vehicle interaction needs submerged volume, buoyancy, depth-dependent
drag, engine/wading limits and safe recovery behavior. Present approximation
boundaries rather than promising real flood safety.

### 3.4 Trees and terrain ecology

Cluster vegetation using sourced land-cover polygons, elevation, slope,
moisture/riparian proximity and human land use. Exclude carriageway, sidewalks,
structures and water as appropriate. Keep stable collision trunks independent
of wind-animated leaves. Use species-dependent crown motion and trunk bend;
collision should not move unpredictably with a visual sway animation. Mountains,
hills and forest bands must follow regional terrain rather than country-wide
random noise. Off-road tracks need actual elevation/collision and erosion paths.

### 3.5 Environmental sound asset brief

| Layer | Required acquisition / synthesis | Runtime inputs |
|---|---|---|
| Road / tires | calibrated rolling bands for asphalt, gravel, soil, wet spray, joints | speed, slip, contact load, surface, moisture, cabin seal |
| Rain / weather | light/heavy rain, roof/windscreen hits, gusts, local thunder | intensity, cover, direction, distance; retain dry/wet transition |
| Rivers / coast | slow/fast channel, rapids, bank position, creek/surf if applicable | nearest reach, water speed, bank occlusion, distance |
| Vegetation | wind in leaves/grass, insects/birds appropriate to place/time | biome, season, dawn/night, wind; localized calls not one global loop |
| City / market | approved traffic beds, footsteps, terminal activity, market beds | population/activity zones, time, occlusion, vehicle cabin |
| Structures | bridge joint thumps, tunnel/canopy/city reverberation | actual contact/events and acoustic zones |

Store lossless masters externally; ship licensed, loop-edited runtime files.
Manifest every recording's creator, source URL or recording session, date,
location precision, license/release, edits, loop points, channel layout, sample
rate and loudness target. No audio has been downloaded or licensed in this pass.

## 4. Toolchain / requirements inventory

| Tool / resource | Role | State in this checkout |
|---|---|---|
| C++20, CMake, Jolt, existing tire/drivetrain core | deterministic physics/runtime | existing; built and tested here |
| Godot GDExtension | production presentation candidate | existing integration; not rebuilt/visually certified in this pass |
| Browser + vendored Three.js | immediate simulation and GIS inspector | existing game + new dependency-free inspector |
| Python 3 stdlib | OSM XML compiler, source manifests, validation | implemented; no GIS Python packages required |
| CMake + Ninja Python wheels | sandbox build tooling | installed in ignored `.venv/`; not application dependencies |
| osmium-tool / optional pyosmium | PBF clip/convert; later scalable relation processing | acquisition requirement, **not installed here** |
| QGIS + GDAL/PROJ | alignment review, reprojection, DEM/land-cover processing | external workstation requirement |
| Blender + glTF | meshes, road cross-sections, facades, vegetation, LOD/collision | external DCC requirement |
| Geofabrik / OSM | road/building/water/POI database | full extracts pending; pinned partial third-party Nairobi mirror acquired locally, not independently verified |
| Copernicus / SRTM alternatives | regional relief with documented datum/license | source selection pending; not downloaded |
| HydroSHEDS / HydroRIVERS + local survey | regional hydrology + local channel detail | research only; terms/accuracy review required |
| Audio editor / recorder / spatial mixer | local field ambience, loops, gain/occlusion QA | acquisition/authoring requirement |
| Licensed PBR materials / photographed reference | realistic look/feel, texture scale | existing small asset set needs rights/quality audit; no new photoreal assets claimed |
| External artifact storage + checksums | raw map/DEM/photo/audio sources and reproducible builds | storage convention added; provider not selected |

No plugin purchase, cloud subscription, user account creation or credentials are
needed for the new offline tooling. Do not bulk-download assets before checking
rights and target hardware. Do not add huge raw maps/imagery to Git.

## 5. Construction sequence and acceptance

The machine-readable plan is `data/worlds/kenya_build_plan.json`.
Its bounds/origins are **approximate author-selected planning AOIs**, not
survey-grade coordinates. They delimit where to acquire/review data.

1. **Nairobi CBD cell:** import real streets and surrounding buildings. Review
   Uhuru Highway / Haile Selassie approaches, one-way streets and the separate
   elevated Expressway. Author one verified junction, a usable bus/service stop,
   actual drains, a wet/dry material comparison and day/night lighting.
2. **Mombasa Island cell:** import coastline/creeks, CBD roads and footprints.
   Check narrow Old Town access, Moi Avenue/Digo Road and adjacent-cell approach
   continuity. Do not replace water with generic land or a ferry with a bridge.
3. **Adjoining tiles and corridor:** research/acquire the actual route via
   Mlolongo, Athi River, Emali, Makindu, Mtito Andei, Voi, Mariakani, Miritini
   and Changamwe; the list is a review sequence, not authored alignment.
4. **Rift/west and other Kenyan cities:** expand toward Limuru, Naivasha,
   Nakuru, Eldoret/Malaba; review branches individually. Only then generalize
   the pipeline for other African countries, with country-specific driving side,
   regulations, signs, environment and source rights.

Per-cell acceptance: pinned data/license, source-node continuity, legal movement
review, collision/render/surface agreement, measured or explicitly inferred
vertical profile and dimensions, bridge clearance checks, vegetation setbacks,
working crossings/lighting, verified delivery/boarding paths, moisture/friction
and suspension tests, sound mix/occlusion QA and deterministic state tests.

**Provisional performance envelope, not a measured result:** begin with ~1 km
streaming cells, high-detail collision around the vehicle, visual HLOD farther
out, pooled ambient voices and coarse distant traffic. Choose actual streaming
radii, triangle/texture budgets and 60/30 fps targets only after hardware and
memory targets are agreed and profiled. A Kenya-wide always-loaded mesh is not
an acceptable production architecture.

## 6. Explicitly deferred work

Complete reviewed source acquisition and geographic verification; production GIS tiling and
origin rebasing; relation-based polygons and maneuver routing; road vertical
alignment/shared terrain authority; authored urban architecture and authentic
vegetation; astronomical sun/moon; spatial weather cells and drainage; complete
river buoyancy/flood physics; field-recorded Kenyan audio; fleet-specific road
regulations; licensed high-resolution PBR/photogrammetry assets. The inspector
and compiler report uncertainty instead of silently declaring these complete.
