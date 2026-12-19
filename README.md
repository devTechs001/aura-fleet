# AuraFleet 3D

> **Current baseline:** the full uploaded Nairobi source view at `/nairobi-map/`,
> with labelled visual estimates. Older partial/guessed city and landmark scenes
> (including the former driving and Sameer/Thika views) are retired from the
> active app. Historical feature notes below are not a current route inventory.
> See [active source policy](docs/SOURCE_BASELINE_POLICY.md).

**Realistic heavy-vehicle simulation** — trucks, coaches, and a logistics career in a seamless world. Built bottom-up: an owned, deterministic C++ vehicle-dynamics core first; the rendering engine (UE5 or Godot) is a replaceable shell chosen later.

| Docs | |
|---|---|
| [Game Design Document](docs/GDD_v1.md) | the game we are building |
| [Technology Research & Stack Decision](docs/research/technology_choices.md) | why C++ core / Python tools / Jolt / engine gate |
| [Kenya-first environment research and plan](docs/research/kenya_environment_plan.md) | sources, current limitations, tools and implementation gates |
| [Architecture](docs/ARCHITECTURE.md) | layers, determinism policy, data flow |
| [Roadmap](docs/ROADMAP.md) | Phase 0 (done) → Early Access |

## Nairobi roads, architecture and manufacturing study

**New map received:** the uploaded `nairobi.osm.gz` is now pinned and its full
4.06 million nodes / 708,219 ways audited without clipping. Integration into
the working scene is pending; the current preview still uses the CBD source.
[Acquisition, mapped barriers/drains, coverage limits and next gates](docs/NAIROBI_UPLOAD_AUDIT.md).

### Existing-part refinement — leather, dashboard, headlights (2026-12-06)

In the **same Production/garage**, inspect the enhanced leather-look passenger
seat, dashboard and headlamp module. Rounded upholstery and stitching, a
hooded instrument panel and detailed lamp lenses/reflectors/fins replace the
simpler studies. Close-ups pause the turntable; no extra workflow is required.
[Research, source links, exact scope and validation](docs/research/garage_parts_refinement_01.md).

### Vehicle parts in the Production list (2026-12-06)

The workshop preview now opens **Production → Vehicle parts**. Inspect 19
parts directly in production order without switching to Bulk parts or advancing
the checklist. Detailed studies and simplified bench proxies are distinguished.
Direct entry: **`/workshop?panel=production`**.
[Controls and limits](docs/MANUFACTURING.md#vehicle-parts-directly-in-production-2026-12-06).

### Saved manufacturing lots — local workflow batch 02 (2026-12-06)

Open **`/workshop?panel=bulk` → Saved lot workflow ↓** to freeze a plan, release
it, record simulated supplier receipts, fabrication and QC, hold/rework rejects,
and close only when every line is accepted. The lot survives a same-origin
browser reload and exports JSON; storage failures and stale tabs block writes.
This is **local user-recorded simulation**, not physical QC, real inventory,
vehicle assembly or certification. [Workflow, persistence limits and checks](docs/BULK_MANUFACTURING_LOTS.md).

### Bulk vehicle parts — research & planning batch 01 (2026-12-06)

Open **`/workshop?panel=bulk`** for a bulk-parts planning sheet (1–100 coaches),
source-specific seating choices, per-coach/batch assembly quantities and a JSON
export. Inspect a new six-unit generic disc-brake study with reversible component
separation, plus seat, tyre and cooling samples. Published maxima stay separate
from approved layouts and the existing C++ production order. The planner is
independent of the new saved local workflow above. [Sources, maximum seating, assumptions,
verification and preview instructions](docs/research/bulk_vehicle_parts_and_seating.md).



**Preview restore/fix:** run `tools/run_preview.sh` after a sandbox restart. It
restores missing pinned Nairobi and Mombasa inputs, verifies/regenerates the worlds and city-viewer index, incrementally
builds the server and starts it on `0.0.0.0:8080`. Use `--offline` to prohibit
downloads or `--prepare-only` to stop after setup. Errors are no longer hidden.
The input-loop/vehicle lamp regressions (`stateNow` / `lampB`) are fixed.

**Construction batch 11 — surrounding buildings, then Thika side:**
`/south-corridor?focus=thika-side-residential-cluster` adds **350 constructed
source-plan buildings** (49 Upper Hill/southern skyline + 301 northeastern/Thika
side) and **155 separate paved road pieces**. Six area cameras include Muthaiga,
ICPAK/Ruaraka, Mi Vida/Garden City and a dense residential source cluster.
Three conflicting source plans are explicitly withheld, not relocated. Existing
Sameer and landmark reference models are unchanged. This high-rise-biased cache
is **not complete low-rise coverage**, a mall/compound reconstruction or new
playable driving topology. All construction layers and individual building/road
inspection are available in **Surrounding buildings → Thika side**.
[Sources, omissions and validation](docs/research/nairobi_west_hospital_and_streetscape.md#15-batch-11--surrounding-source-buildings-and-the-thika-side-2026-12-04).

**Construction batches 09–10 — bulk Mombasa Road pass:** `/south-corridor` includes
six researched **artistic references** (Capital Centre, Eka, Ole Sereni, Panari,
The Boma and Southfield), four additional pinned Imara-area building plans and
**117 additional mapped road pieces** toward Cabanas / Airport North / ICD.
All 117 now have visible **pavement, shoulders and edge paint**, as do the 12
Airtel / Southern Bypass pieces. Game-scale default widths are explicit, not
source measurements. Constructed roads are on by default; optional evidence-line
overlays are off. Select a road under **Bulk Mombasa Road construction** or open
`?focus=mombasa-bulk`. Sameer's preferred model/frontage is unchanged. This is
visual construction, not completed local-street coverage or new driving topology.
Next bulk passes: southern city, eastern city, then Thika Road.
[Road construction, assumptions and checks](docs/research/nairobi_west_hospital_and_streetscape.md#14-batch-10--construct-roads-from-retained-map-alignments-2026-12-04).

**Construction batch 08:** Sameer's earlier office/showroom reference appearance
is restored at the user's request; the photo-reviewed redesign is no longer active.
Approved gate, frontage and road clearance are preserved.
`/south-corridor?focus=airtel-routes` retains **12 separate pinned horizontal road
traces**, individual inspection and an independent layer. Unnamed lines stay
unnamed; Parkside internal roads and exact interchange connectivity remain
unverified. No driving topology changed.
[Appearance decision, route research and checks](docs/research/nairobi_west_hospital_and_streetscape.md#12-batch-08--sameer-appearance-and-airtel-route-research-2026-12-04).

**Construction batch 07:** `/south-corridor` adds a rounded red/cream **NextGen**
reference, coarse **Lab & Allied** mass opposite Sameer, **I&M / Panari Centre**
area label, and a **GM-facing Sameer reference gate**. Airtel/NextGen toll-area
cameras are distinct from a detached **UNPLACED toll assembly**—no guessed ramps.
AGL and the possible Mombasa Road Logistics Park match are researched but remain
unplaced pending reliable site locations. Source plans and driving roads unchanged.
[Evidence, assumptions and unfinished coverage](docs/research/nairobi_west_hospital_and_streetscape.md#11-batch-07--nextgen-lab--allied-panari-bank-and-gm-side-gate-2026-12-04).

**Construction batch 06:** `/south-corridor` now opens **Sameer**, with road-aligned
reference blocks clear of the rendered highway, perimeter fencing, a footpath and
stone-filled gabion drainage edges. Frontage dimensions are explicitly artistic,
not a surveyed site. Adds 54 pinned source plans across western/southern corridor
surroundings and 14 CBD plans (totals: **107 corridor + 137 CBD buildings**), with
west/south cameras and an independent Sameer-detail layer. No driving links changed.
[Research, clearance audit and limits](docs/research/nairobi_west_hospital_and_streetscape.md#10-batch-06--sameer-clearance-frontage-and-surrounding-infill-2026-12-04).

**Construction batch 05:** the same `/south-corridor` preview now includes
**all three roundabouts** (Haile Selassie, Bunyala and Nyayo), plus **BS,
Commercial and Odeon** area cameras. It adds 153 detailed CBD street pieces,
123 retained building plans and the two retained northern Expressway alignments.
Odeon/Archives plans are source-bound; unknown heights and BS terminal geometry
remain explicit. [Source precision, stage research and controls](docs/research/nairobi_west_hospital_and_streetscape.md#9-construction-batch-05--all-three-roundabouts-bs-commercial-and-odeon).

**Construction batch 04:** open `/south-corridor` for ground-road surfaces below
and beside an illustrative Expressway, Nyayo Stadium, 53 retained source building
plans, and Airtel/Parkside–Sameer–GM/Isuzu reference scenery. Six area cameras,
per-building inspection, evidence-layer controls and day/dusk/night are included.
Use `AURA_START_VIEW=south-corridor tools/run_preview.sh` to open it at `/`.
This is **visual scenery**, not new drivable links: widths/heights, stadium
interior and landmark reference models remain explicitly artistic.
[Research, source geometry and limitations](docs/research/nairobi_west_hospital_and_streetscape.md#8-construction-batch-04--roads-beneath-the-expressway-nyayo-and-the-sameer-corridor).

**Construction batch 03:** `/south-construction` adds a separately labelled
Bunyala–Nyayo–Mombasa corridor study: 26 pinned, simplified source features,
per-feature metre-station inspection, independent evidence layers and an area
overview. Detailed Expressway geometry stays separate. This is **horizontal
context, not new drivable streets**; hospital entrances and T-Mall approaches
remain unresolved. [Source precision, controls and coverage](docs/research/nairobi_west_hospital_and_streetscape.md#7-construction-batch-03--source-corridor-context-and-station-inspection).

**Construction batch 02:** `/south-construction` now includes six additional
pinned context-building footprints, per-building focus/dimensions, a source-plan
floor-plate inspection, and four display stages for a detailed illustrative steel
assembly. Explore bearings, abutments, joints and drainage, or separate layers
with the reversible exploded view. The sample's 232 parts use 15 shared instance
batches. These remain **isolated studies**, not surveyed hospital/flyover models
or new drivable roads. [Evidence, controls and limits](docs/research/nairobi_west_hospital_and_streetscape.md#6-construction-batch-02--context-massing-and-inspectable-assemblies).

**Construction batch 01:** `/south-construction` now measures and builds an
isolated hospital-area **candidate** footprint (approximately 75.0 × 18.1 m),
shows two retained Expressway centrelines at source scale, and provides a separate
illustrative T-Mall steel assembly. Hospital identity, unknown heights/clearances
and artistic structural details stay explicit. Reusable batch measurements:
`python3 tools/build_nairobi_south_study.py` (also run by the preview launcher).
Natural surface calibration fixes sRGB/linear swatches, the source datum,
facades, roads and artistic terminal paving—not vehicle paint or exposure.
See [the construction evidence and next queue](docs/research/nairobi_west_hospital_and_streetscape.md#5-construction-batch-01--source-measurements-and-natural-surface-calibration).

**Street realism & hospital research:** `/streetscape-lab` offers close-up
views of the city's new leafy/branched trees, damped wind animation, rounded
hedges, explicit chain-link sample, surface-aware paving and utility materials.
The utility assembly and hospital-inspired facade swatch are **isolated synthetic
studies**, not mapped hospital/utility geometry. `/drive` preserves the source
road/building graph and all 20 existing landmarks. See
[the Nairobi West Hospital / Expressway / T-Mall research and limits](docs/research/nairobi_west_hospital_and_streetscape.md).

**Atmosphere refinement:** open **PANELS → SKY & ACTIVITY** in `/drive` for
six cloud looks, cloud-drift/bird-motion pause and synthetic bird flocks. Default
cloud form follows scenario weather; study overrides do not change wet-road
physics. The shared `/terrain-lab` also shows the layered sky and flapping/gliding
birds. Reduced-motion preferences are respected; `/drive?graphics=low` uses a
single cloud-density layer and 12 birds instead of 24. See the
[implementation and limits](docs/research/terrain_grass_and_sky.md#6-atmosphere--bird-activity-refinement).

The [new street-construction research pass](docs/research/nairobi_street_construction.md)
adds source-positioned tree/boundary context, subtle asphalt edge treatment and
**Street / junction study** views for five complete historical roundabout
alignments and 24 exact-node junctions. Optional cyan overlays are source
alignment, not road paint or current legal-turn guidance. **Kipande House (main
envelope), Nairobi Gallery and City Hall (main block)** join the existing seven
landmarks, with source-bound masonry/cornice detail and labels. Unresolved clock
towers, domes and current roadworks are not guessed.

The game now draws source-bound CBD footways/green areas and reviewed lane-study
paint, plus architectural detail for **KICC tower, KICC Amphitheatre, Teleposta
Towers, McMillan Memorial Library, Afya Centre, Kenya National Archives and Times Tower**. Use **Architecture view** in the driving scene. The
[engineer's handoff](docs/NAIROBI_ENGINEERING_BRIEF.md) recommends **Industrial
Area / Enterprise Road** as the manufacturing district for planning (no parcel
or access road claimed), documents **Thika Superhighway's separate mainline,
service roads and interchange requirements**, and records the source/accuracy
limits of each landmark. Rebuild the locally acquired Nairobi draft offline with
`python3 tools/acquire_nairobi_draft.py` to include this presentation metadata.
The three eastern/southern building additions use a separately dated, SHA-256-verified
OSM supplement; run `python3 tools/acquire_nairobi_draft.py --fetch` to acquire all
inputs before the offline rebuild. No invented factory link or full Thika reconstruction is bundled.

**Prototype scope:** `/workshop` now requires commissioning its ten modelled
facilities before the Mercedes work-order checklist. The checklist reads a
precomputed server simulation and does not build a physical vehicle or add one
to the fleet. Models are procedural studies, not verified real-world skins;
several quality checks and vehicle-physics parameters are approximations. See
[manufacturing limitations](docs/MANUFACTURING.md#current-prototype-and-commissioning-2026-12-04).

Open **`/workshop`** (or **Enter engineer’s manufacturing yard** in the study panel)
for the separate fictional engineer sandbox — a **manufacturing
plant prototype** ([docs/MANUFACTURING.md](docs/MANUFACTURING.md)): the original
inspection/lift bay, fabrication bench, parts racks, gantry and quality-control
station with the four-step training work order, **plus the production wing** —
mixed-model chassis line, U-shaped body welding shop, dust-free paint booth,
engine dyno cell, axle & tyre bay, fit-out hall, marriage bay (6x2 body-in-white),
weighbridge, dark room & rain chamber, squeak-and-rattle track and QA gate —
with a 22-step production order that builds the fleet's coaches one piece at a
time and checks them against researched manufacturer data and simulation proxies
([research & sources](docs/research/vehicle_manufacturing_research.md)), a
**showroom hall** with eight real manufactured parts on rotating plinths beside
their reference photos, and a **brand showcase row** where the three
manufactured coaches (Mercedes-Benz Tourismo, Scania Touring, MAN Lion's
Coach) stand full-size beside an inspection pit with real tools — each with
its own brand-distinct fascia, cockpit, engine, tyres and researched exhaust
note ([docs/VEHICLE_PARTS.md](docs/VEHICLE_PARTS.md)). The
deterministic C++ line runs as `./build/aura_sim_cli manufacture [vehicleId]`
and serves its verification evidence at `/manufacturing.json`. The driveable
Mercedes-Benz Tourismo assembles from the **same procedural per-part builders**
(shaped front fascia, roof dome, rear louvres, plug doors, cockpit deck,
seats, OM 470 engine module). It does not
claim a real Nairobi plot, connect to the road network or alter your live
vehicle/career. **OTC, Mombasa Road and Nairobi West flyover geometry remain
pending** verified source acquisition.

The [street archives and lighting follow-up](docs/NAIROBI_STREETS_AND_LIGHTING.md)
adds a source-bound library portico, amber/ivory/cool/teal facade lighting, landmark
name tags, original running-bond paving detail, deterministic lit
windows and smoothly fading street lighting. Mapped lamp nodes are distinguished
from artistic footway fixtures; the game reuses four nearby lights rather than
adding an unbounded light per pole. Use **Inspect street lighting** in `/drive`.

## Kenya-first world engineering

The old compressed Kenya-cities blockout and fictional driving demos have been
removed. Nairobi and the newer source-map city systems are retained.
[Removal audit and test-only fixture policy](docs/LEGACY_WORLD_REMOVAL.md).
Use the source-based construction pipeline:

- [Research & construction specification](docs/research/kenya_world_construction.md):
  roads/materials, terrain/water, city systems, climate, lighting, vegetation,
  sound, toolchain and release gates.
- **[Nairobi source-geometry draft](docs/NAIROBI_SOURCE_DRAFT.md):** a pinned
  OSM-attributed historical mirror plus explicitly dated eastern CBD supplements
  now produces 2,128 directed road segments and 1,225 source building prisms
  with matching planar polygon contact. The [Afya / OTC / Farmers research](docs/research/nairobi_eastern_cbd.md)
  records the new context, candidate identity and remaining coverage gaps.
  Reproduce with `python3 tools/acquire_nairobi_draft.py --fetch` and start with
  `./build/aura_web_preview` (Nairobi is now the default web-game scene).
  The mirror date/restrictions are unknown or absent; AI/autopilot default off.
  [Architecture materials & form lab](docs/research/nairobi_architecture_materials.md):
  20 source-backed city architecture views, edge-metre facade materials, and
  separate Co-op / Farmers reference studies at `/architecture-studies`.
  **[Nairobi-first gameplay & contact fixes](docs/NAIROBI_GAME_START.md):** Kenyatta
  Avenue start, five source-connected candidate route overlays, photographic
  road assets, corner-preserving meshes and shared synthetic terrain contact.
  Factory parcel unselected; intercity links remain non-drivable studies.
- **[Natural city architecture — batch39](docs/research/city_architecture_39.md):**
  `/mombasa` and `/nairobi` offer full-screen street-eye/aerial views, restrained
  city-specific building palettes, framed glazing/sills/floor bands, matte wall
  and road grain, and bounded daylight shadows. Architectural finishes remain
  illustrative; original source heights/footprints/road alignments and Sameer
  are preserved. `/cities` retains source inspection; no new driving links.
- **[Mombasa & Kenya city construction](docs/KENYA_CITY_CONSTRUCTION.md):**  
  `/mombasa` opens the full-viewport street-eye scene with four accepted source
  street parts, aerial mode and an optional inspector (`AURA_START_VIEW=mombasa`).
  Generic facades/heights/flat ground remain illustrative; this is not a finished
  photoreal city or a public route. `/cities` switches between partial Mombasa (1,119 source road ways / 3,498
  footprint prisms) and Nairobi drafts. Inspect exact-node street connections  
  and orbit/tour the city geometry. Nakuru, Kisumu, Eldoret and Malindi remain  
  explicit acquisition targets for **detailed street + building maps**;  
  **intercity through-driving is not built**.
- **[Rift Valley & Western corridor geometry](docs/research/rift_western_corridors.md):**  
  a pinned, SHA‑256‑verified ODbL major‑roads source (`gflexx/Angani-Labs-Geo-Data`)  
  now yields trunk/primary **corridor fragments** for Nakuru–Kisumu (~175 km),
  Nakuru–Eldoret (~142 km) and the Nairobi/Mombasa links, so Nakuru, Kisumu and  
  Eldoret have reproducible corridor studies. **Source gaps are retained**, not joined. No lanes, access, turn
  restrictions, surfaces or elevation; **not driving‑ready**. See  
  `docs/research/{nakuru,kisumu,eldoret}_world_research.md` for per‑city research.
  [Offline context maps](docs/CITY_CONTEXT_MAPS.md) now show sourced lakes, railways,
  protected areas, dams and airports; these are not detailed city street/building maps.
  Run `python3 tools/acquire_mombasa_draft.py --fetch`, then
  `python3 tools/build_city_network.py`; start with `AURA_START_VIEW=cities`.
- **[Nakuru road-construction readiness](docs/NAKURU_ROAD_READINESS.md):** offline
  source-fragment/contact, near-miss and road/rail crossing review, with a
  source-bound JSON report and self-contained HTML map. **Not a connected road
  network:** complete city extracts, source-node topology, widths/permissions and
  terrain/deck review remain construction gates; no gap-filling connections.
- **[47-county regional explorer](docs/REGIONAL_EXPLORER.md):** `/regions` adds
  pinned OSM-derived county boundaries, 336 source town/city anchors, water,
  protected areas, railways, dams and aerodromes, plus optional existing Nairobi/
  Mombasa source-building/street overlays. Orbit, plan view, source inspection,
  lighting studies and mobile controls. **Geographic review, not 47 finished
  simulations:** terrain awaits DEM and most city footprints remain unavailable.
- **[Metro 360° road atlas](docs/METRO_360_ATLAS.md):** 32,207 source inventory features across Nairobi, Kiambu and limited Machakos coverage; city-scale orbit/pan/zoom, road inspection, source-part tours and coordinate-aligned CBD prisms. **Local evaluation only: mirror rights/date unresolved; not expanded drivable coverage.**
- [Geographic sunlight](docs/GEOGRAPHIC_SUNLIGHT.md): opt-in scenario-date/location sun direction, browser lighting and shared darkness; moon remains stylized.
- [Source-world engineering audit](docs/WORLD_ENGINEERING_AUDIT.md): source-bound graph, crossing, building and control review with mapped inspector findings.
- [World pipeline & acquisition guide](docs/WORLD_PIPELINE.md): complete OSM
  extracts → repeatable, provenance-tracked 1:1 local road graphs.
- [Nairobi / Mombasa build plan](data/worlds/kenya_build_plan.json): initial
  authoring areas and expansion priorities (not surveyed boundaries).
- **World lab:** run the current Nairobi preview, then open
  `/survey` on the preview host. Inspect roads, source footprints, city anchors,
  uncertainty and connectivity; open another compiled JSON without uploading it.
- The 3D command menu (`Tab`) offers opt-in **Kenya Regional Climate** presets:
  highlands, coast, drylands and Lake Basin. These are seeded, seasonal gameplay
  models with manual overrides, not forecasts or measured station climatology.

The pipeline's bundled OSM fixture is **synthetic test data**. The acquired mirror and compiled draft are local ignored artifacts, not a
verified city survey. Complete city extracts, DEMs, verified lane/signals,
authentic architecture and field-recorded Kenyan ambience are not bundled or
claimed complete. Large acquired inputs and
compiled outputs belong under ignored `data/raw/` and `data/generated/`.

## What works today (Phases 0–6)

A **headless, deterministic vehicle simulation** in plain C++ (no engine, no GPU):

- Pacejka Magic-Formula tires with load sensitivity + Kamm combined slip
- Tire **thermal + pressure model with blow-outs** (drag-asymmetry pull, grip collapse)
- Torque-curve diesel, anti-flap auto gearbox, engine braking, **hydraulic retarder**
- **ABS / traction control** you can toggle, built on feed-forward grip caps
- **Jolt 5.7 terrain integration**: real ground geometry, raycast slope +
  per-patch surface μ; grade physics (slope gravity, static load shift)
- AMT **engine-brake hill mode** (downshifts into the braking band on descents)
  + overspeed protection — no runaway on 6% grades
- **Dynamic 6-DOF chassis on Jolt**: quaternion body + per-wheel raycast
  suspension, ARBs, per-wheel Pacejka tires with thermal/blow-outs; tilt-table
  rollover threshold matches published laden-truck data (0.45–0.55 g band)
  (`aura_sim_cli chassis6` runs the settle/brake/steer/tilt tour)
- **Interactive cockpit v1 (real mechanics)**: doors and windows with slew
  limits and interlocks (an ajar door blocks throttle), wipers 0–3 with
  auto-from-rain bands, lights, handbrake with parking-brake floor, and a
  dashboard model (speed/rpm/gear/fuel/warnings) — all first-class sim state,
  headless-tested
- **One delivery job end-to-end**: depot load (hold) → haul with the armed
  rain hazard → parking-bay trigger → pay; fuel burn, refuel/wash/garage
  zone loop points with charges
- **Real body work (Phase 7)**: openable hood/boot/fuel flap/battery cover
  with a data-driven paint system; body dirt (dust dry, mud in rain) cleaned
  by the wash; **engine bay with six wear-sensitive parts** — clogged
  filter/tired belt derate the engine; garage visits run real mechanic
  sessions (hood open, worst part first, priced, timed)
- **Manufacturing & assembly (garage production line)**: the `/workshop`
  plant builds fleet coaches **one piece at a time** — chassis line, U-shaped
  body shop, dyno cell, friction-circle tyre rig, dust-free paint booth,
  ordered marriages (axles → engine → body → wiring → interior → fluids &
  first start) and Level-3 acceptance (EAC/Kenya weighbridge statics, dark
  room, rain chamber, rattle track, AI vision scan, road homologation on the
  real VehicleSim) — every gate verified against researched manufacturer data
  (Tourismo 2,200 Nm/335 kW, 6.09 m wheelbase, 21.43 m turning circle, EAC
  8/10/18 t axle law); deterministic certificates (`aura_sim_cli manufacture`,
  `/manufacturing.json`, 271 tests)
- **Engine-independent bridge and optional Godot adapter**: simulation, cockpit,
  dashboard, audio and FFB remain shared. The obsolete top-down Godot demo,
  duplicated fleet/world data and staging launcher are removed. Godot hosts must
  explicitly set a compiled source-city world path; no fictional default exists.
- **Road network + traffic AI**: data-driven lane graphs (biomes, speed
  limits, mu, signalized junctions), pure-pursuit lane followers with
  car-following gap profiles and light obedience; rain shifts braking
  distances through the tire model. Synthetic regression coverage is test-only;
  `aura_sim_cli traffic` is retired, while `traffic_idm` remains a numeric benchmark.
- **Cruise AI (whole system)**: researched speed planning through corners,
  roundabouts and give-way junctions — AASHTO lateral-comfort limits
  (0.17 g @ 32 km/h → 0.10 g @ 113 km/h) with 3.4 m/s² look-ahead braking,
  HCM 2010 gap acceptance (t_c 4.98 s / t_f 2.61 s), wet-weather derating,
  `runCruise` CLI scenario and a `lat_g` telemetry column
- **Real road surfaces (Phase 7.3)**: asphalt / sett / gravel / dirt / mud
  with measured friction + rolling resistance (weather blends them; rain
  turns dirt to mud) reaching physics via muAxle + rollResistScale —
  **bridges with rail containment** (graze scrub, rail-hit events) and
  dust/spray feedback for the shell
- **Kenya-first training loop**: a fictional left-hand-traffic test world,
  with player/AI lane targets and curb-side boarding. It is not a surveyed
  Kenyan map and does not yet simulate oncoming traffic or RHD cockpits.
- **Independent fog and weather controls**: fog reduces visibility and AI
  target speeds and can trigger automatic headlights without making a dry
  road wet. Manual rain selections now persist over the delivery rain hazard.
- **Retained road moisture**: wetting and drying now feed player and traffic
  grip, rolling resistance and road-water noise; rain stopping does not
  instantly make roads dry. This is a global, uncalibrated approximation.
- **Living environment (Phase 7.4)**: deterministic forests (solid trees
  that stop the truck), rivers that flood the contact patch while bridges
  carry the lane over them, and punishing off-road grass (field rolling
  resistance) — all placed from world JSON, no RNG
- **Day/night (Phase 7.5)**: deterministic clock (10-min days) with sun
  arc, dawn/dusk/day/night sky bands, auto headlights, AI night speed
  trade, rain+dark visibility coupling, and streetlight grids on city
  lanes
- **Audio flavours (Phase 7.6)**: layered physics-driven mix — cylinder-
  aware engine harmonics, turbo/intake/clatter, gear-mesh whine, surface
  road noise, skid/wind/wiper — plus gameplay one-shot events, all from
  per-vehicle flavour JSON (the truck is a 6-cyl turbo)
- **Camera rig + real sounds (Phase 7.7)**: sim-side camera state (speed
  FOV widening, g-sway, look-ahead, brake dive, roughness shake) and the
  physical sounds — pneumatic brake-release hiss, jake-brake rasp, air
  door hiss, gear shifts, blowouts
- **9.3**: contact-point friction torque (vehicles scrub around off-center
  hits), normal-velocity impact loudness, brake squeal, layered crash
  sounds — plus the silent-building/pothole audio fixes
- **9.2**: live traffic lights + officers, construction sites with
  machines, flyover/tyre/engine-sound fixes, Kenya & Africa route
  research (docs/research/kenya_africa_routes.md)
- **Infrastructure (9.1)**: expressway ring + shortcut chord, flyover,
  toll plazas, petrol stations, malls/shops, potholes with jolts, road
  tones + zebra crossings, star/cloud sky, 12-agent traffic variety —
  and the scene-flicker fix (60 fps interpolated rendering)
- **Driving feel (8.1)**: rate-limited pedals + speed-scaled steering,
  smooth autopilot lane keeping, wheels that roll the right way at the
  right speed — pedestrians at three bus terminals (Phase 9 prep)
- **Career & fleet economy (Phase 8)**: wallet + ledger, contract board,
  hireable drivers (wages vs haulage income), buy trucks & liveries —
  press **P** in the 3D client for the career panel
- **Off-road terrain (Phase 7.9d)**: four rivers with two forded
  shallow crossings (wade through, splash, keep most grip), six mud
  pits that drag you down off-road — deep water still drowns you
- **Multi-lane roads (Phase 7.9c)**: carriageways with 1–8 sub-lanes
  (city up to 8 × 3.5 m, forest single-track), divider markings, AI
  traffic keeping to the right lane with smooth drift-in
- **World structures (Phase 7.9b)**: deterministic buildings — city
  blocks at the service zones (workshops at garages, warehouses at
  depots, towers downtown) and roadside sheds/warehouses — with hard
  collision, night-lit windows, and JSON placement knobs
- **3D web game (Phase 7.9 tooling)**: `aura_web_preview` serves a real-
  time Three.js client — rig-built 3D vehicles (coach default), chase +
  cockpit cams, day/night sun/fog, rain, synthesized engine/air-brake
  audio, horn, minimap, vehicle switcher — driven by the fixed-60 Hz C++
  sim thread (no Godot binary needed; `/2d` opens the current 3D client)
- **Vehicle body rig (Phase 7.8, buses first)**: full casing/panel/door/
  mirror/hold/wheel/windscreen/screen model at real attachment points,
  engine placement (rear-engine coach), dashboard clusters, mechanical
  folds/latches, impact damage — all data-driven from the vehicle JSON
  and rendered generically
- **Damage model v1**: crash impulses → component damage (engine, cooling,
  steering, suspension, brakes, structure) → handling effects (torque derate,
  steering pull, sag, weak brakes); `aura_sim_cli crash` demos a wall impact
- **Axle configurations on the 6-DOF chassis**: 4×2 / 6×2 / 8×4 from one
  per-axle layout engine (double steer, twin drive, dead tag), **differential
  lock** as a rigid spin axle — `aura_sim_cli axles` runs the settle/diff-lock/
  launch tour
- **Tractor-trailer articulation**: fifth-wheel constraint with emergent
  off-tracking, jackknife at the grip limit, and the reverse instability
  (`aura_sim_cli combo` runs the full cruise/corner/reverse tour)
- **Reverse gear** with governed launches (TC is slip-direction aware)
- **Data-driven fleet**: vehicles are validated JSON files (`data/vehicles/`) —
  rigid truck, coach, a Journey-class midibus, and the 3-axle sleeper tractor
- **ECS-lite runtime**: scene files spawn vehicle entities, scripted driver
  schedules drive them, a deferred event bus reports blow-outs
- **Replay as data**: input schedules record to JSON and replay bit-identically
  (`replay-check` verifies state hashes per vehicle — enforced in CI)
- Scenario CLI with physical-bounds tests and **bit-identical replay verification**
- Python tuning tools that plot CSVs emitted by the C++ core

Benchmarks (19 t rigid truck, dry): 0–50 km/h **9.9 s**, 0–100 km/h **33.7 s**,
80→0 km/h stop **35.0 m**, top speed **138 km/h**; climbs 6% at ≥ **58 km/h**,
descends at **57.6 km/h** on engine brake / **45.6 km/h** with retarder.
A 19 t tractor + 26 t semitrailer corners within 20% of the kinematic articulation
and jacks out past the grip limit.

![Tire curves](docs/assets/tire_curves.png)

## Build & Run

Requirements: CMake ≥ 3.20, C++20 compiler (GCC 12+/Clang 15+/MSVC 2022).

```bash
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j
ctest --test-dir build --output-on-failure     # 30 tests
```

Scenarios:

```bash
./build/aura_sim_cli accel          # 0-50/80/100 km/h benchmark
./build/aura_sim_cli brake          # 80 km/h ABS emergency stop
./build/aura_sim_cli stepsteer      # grip-limited handling check
./build/aura_sim_cli blowout        # front-right blow-out at 80 km/h
./build/aura_sim_cli traction       # low-mu launch with TC
./build/aura_sim_cli coach          # bus preset benchmark
./build/aura_sim_cli determinism    # bit-identical replay check
./build/aura_sim_cli tire-curve --csv tire.csv

./build/aura_sim_cli vehicles       # validate data/vehicles/*.json
./build/aura_sim_cli drive --scene data/scenes/two_vehicle_cruise.json
./build/aura_sim_cli replay-check --scene data/scenes/two_vehicle_cruise.json
./build/aura_sim_cli grade          # 6% climb + descent, engine brake vs retarder

# telemetry → plots (needs Python + matplotlib)
./build/aura_sim_cli brake --csv run.csv
python3 tools/plot_run.py run.csv brake.png
python3 tools/tire_curves.py tire.csv tire_curves.png
```

Options: `--surface MU`, `--no-abs`, `--no-tc`, `--csv FILE`, `--csv-prefix P`,
`--seconds T`, `--replay-dir DIR`, `--quiet`.

## Layout

```
src/aura/core/      math, fixed-step clock, arena, log, hash, test fwk
src/aura/sim/       tire model, thermal, drivetrain, ABS/TC, vehicle sim
src/aura/sim/jolt_* Jolt world (terrain + dynamic bodies) + grade scenario
engine/             presentation shells over the pure sim bridge (Godot
                    GDExtension built; UE5 plugin scaffold)
src/aura/world/     road network, traffic lights, traffic AI, weather
src/aura/rt/        ECS-lite, events, replay schedules, vehicle-def
                    loader, scene assembly, paths
apps/aura_sim_cli/  headless scenario runner
tests/              79 unit tests (physics + articulation + 6-DOF chassis +
                    determinism + data + Jolt)
tools/              Python tuning/plotting
data/               vehicle definitions, scenes (JSON, schema-validated)
third_party/        vendored nlohmann/json v3.11.3, Jolt Physics v5.7.0
docs/               GDD, research, architecture, roadmap
```

CI (GitHub Actions) builds, runs the test suite, and verifies replay determinism on every push.

### Road material studio

Open `/road-lab` on `aura_web_preview` to compare dry/wet road materials and
grazing light. `AURA_START_VIEW=road-lab` opens the studio first; `/drive` retains
the game. This is a synthetic appearance study, not a surveyed road or new
network. [Research, implementation and source-map/access limits](docs/research/road_materials_and_access.md).

### Terrain, grass & sky development

Open `/terrain-lab` on `aura_web_preview` (or start with
`AURA_START_VIEW=terrain-lab`). Compare short, tall, mixed and dry grass on
synthetic flat/rolling/steep terrain, with six sky modes and wind/day/night
controls. The same module is integrated into `/drive`; unverified source maps
remain neutral with no invented terrain or land cover.
[Research, implementation details and direct integration examples](docs/research/terrain_grass_and_sky.md).


### Living environment mechanics

Existing game assets now drive radial pothole tire contact, wear-zone suspension
roughness, grade/flood-dependent river current and nearest-bank river sound.
`/drive` reuses these systems; river ripples use simulated m/s rather than a
separate artistic speed multiplier. Source-map provenance rules are unchanged.
[Research, mechanics, limitations and staged buildings/bridges/expressway work](docs/research/living_environment_and_infrastructure.md).


### Grounded world geometry review

The retired training scene is no longer a playable city or menu option. Shared
terrain/tree/river/road-height mechanics remain in the simulation libraries and
test-only fixtures. The topology audit can inspect the alignment fixture without
inventing connectors:

```sh
python3 tools/audit_world_alignment.py tests/fixtures/worlds/alignment_loop.json
```

[Research, diagnosed defects, geometry fixes, topology findings and limits](docs/research/grounded_world_geometry.md).

### JKIA, National Park, CBD & natural weather — construction batch 12

Open `/south-corridor` and use **New construction views**:

- `?focus=jkia-runway` / `jkia-terminal` — source runway endpoints/database width;
  terminal model is an **artistic area reference**, not acquired building plans.
- `?focus=nairobi-park` / `park-edge` — full retained historical park boundary,
  flat savanna and 240 artistic sparse tree references.
- `?focus=civic-cbd`, `city-hall-cbd`, `river-road-cbd` — additional complete CBD
  street pieces. **236 new road surfaces**, with **19 conflicting display widths
  withheld** rather than moving existing buildings.
- `gsu-candidate`, `neema-candidate`, `utalii-candidate`, `kca-candidate` — researched
  candidate Thika-side institutions, explicitly artistic and awaiting confirmation.
- `streetscape-kit` / `hump-kit` — **UNPLACED** decorated roundabout, true-size hump
  examples and generic flyover/channel kit. These are not mapped Thika structures.

Both `/south-corridor` and `/drive` have bounded gust-varying rain with drizzle,
showers, heavy rain and storm intensity settings. Lightning is stochastic, opt-in
and suppressed with reduced motion. `/drive` adds distance-delayed thunder through
its existing gesture-started audio system; the construction study is silent.
Motion pause/hidden-tab cancellation never changes driving rain, wetness or grip.

`./tools/run_preview.sh` restores the pinned inputs, compiles the separate study
and runs the preview; `--offline --prepare-only` verifies a previously restored
checkout without downloads. No raw data, generated geometry or screenshots are
committed. Current mapped river alignments, detailed Thika flyovers, full JKIA
terminal/access plans and institution footprints remain incomplete.
[Source ledger, implementation, uncertainty and verification](docs/research/nairobi_landscape_and_weather.md).

### Thika-side construction — batch 13

Batch 13 added the **Thika side** views. In `/south-corridor`, select
**Thika corridor / river / stadium views**, or use `?focus=thika-overview`,
`thika-gitathuru-water`, `thika-mathare-water`, `thika-ruiruaka-water`,
`thika-karura-water` or `thika-kasarani`.

This pass retains **17 dated, licensed waterway records** and Kasarani Stadium's
outer outline. River widths/bank strips and the stadium interior remain artistic.
Four culvert-tagged records are not exposed water; six display-conflicting strip
segments are withheld. Four planar road/water intersections are audit cameras,
not fabricated bridges. Candidate institution references remain provisional;
current flyover profiles and building footprints are still needed. Sameer and the
driving world are unchanged.
[Thika source, construction and verification ledger](docs/research/thika_side_construction.md).


### Southern roads → roundabouts → Thika Highway — batch 14

The live construction root opens **Southern corridor**. Use **Next phase** to
review roundabouts and then Thika Highway; Previous phase returns in reverse order.
The phase selector, **172 road-piece** selector and ten roundabout/town-approach
views are independent of the earlier park, JKIA, CBD, river and stadium studies.
`/south-corridor` still opens the approved Sameer model; direct links include
`/?focus=southern-pass`, `round-city-hall`, `round-haile`, `thika-highway-pass`,
`highway-ruiru`, `highway-juja` and `highway-thika`.

Added **40 southern**, **17 circulating roundabout** and **115 Thika Highway**
source road pieces, without guessed connections. City Hall has a small explicitly
artistic planted inset; Haile decoration is withheld at a known display conflict.
Town cameras inspect retained approaches near exact town reference points—not
complete town construction. Five new layers control surfaces, inset and labels.
All road widths and grades remain visual defaults, not verified engineering or a
continuous drivable route. Sameer and driving-world data remain unchanged.

Validation: **274 Python tests**, **38 JavaScript test files**, **2/2 native CTest**,
offline source recompilation, and Chromium batches **12/13/14** pass.
[Ordered construction, source evidence, uncertainties and verification](docs/research/south_roundabouts_thika.md).


### Thika Superhighway — exactness research

The present Thika scenery is **not an exact as-existing reconstruction**. The
[dated accuracy brief](docs/research/thika_superhighway_exact_reconstruction.md)
compares the AfDB completion report, original ESIA and later corridor reporting.
It records section-dependent lane counts, separate service/slip roads, revised
Pangani/Muthaiga structures, later works, source conflicts and missing measurements.
It does not render proposed infrastructure as already built.

Run `python3 tools/audit_thika_reconstruction.py` for the SHA-verified, offline
inventory: 142 selected named source pieces, with **no retained lane-width,
lane-count, one-way or bridge/layer tags**. Its line-length sum is not corridor
length or proof of connectivity. The audit changes no geometry; generated output
remains ignored. The brief is also linked in the preview at `/thika-accuracy-research`.


### Thika findings → enhancement pilot — batch 15

Use **Open Thika lane pilot** in the live preview or
`/?focus=thika-pilot-four` / `/?focus=thika-pilot-three`.
Four existing Thika road pieces now receive reversible four-/three-lane profiles,
estimated shoulders and dashed lane markings. **321** clear display patches are
enhanced; **58** conflicting patches keep their baseline surfaces. Original source
lines, existing assets, approved Sameer and driving-world data remain unchanged.

Widths and road-role selections remain explicitly **estimated/provisional**.
The other 138 named pieces are role-unresolved, not automatically service roads;
no new service road or generic flyover is invented. Six pilot views, two layers
and the multi-level junction work list expose what changed and what is pending.
**281 Python tests, 39 JavaScript test files, 2/2 CTest and Chromium batches
13/14/15 pass.** [Implementation choices and verification ledger](docs/research/thika_enhancement_pilot.md).


### Thika continuation & patch inspector — batch 16

Expanded the provisional lane pilot to **ten existing pieces across five sections**,
adding KU-side, Ruiru southern and Juja southern approach views. Cumulative display
results: **833 enhanced patches / 120 left unchanged at conflicts**. Widths and
roles remain estimated; no service-road network or flyover profile is invented.

Choose **Open Thika lane pilot → Next Thika section**, or use
`/?focus=thika-pilot-ku`, `thika-pilot-ruiru` or `thika-pilot-juja`.
The new **Patch clearance inspector** filters enhanced/unchanged patches, explains
conflicts, supports Previous/Next/reset/direct links, and shows optional nonphysical
cyan/orange evidence outlines. Source-piece stations are **not highway chainage**.
Approved Sameer, source geometry and driving data remain unchanged.

Validation: **281 Python tests, 39 JavaScript test files, 2/2 CTest and Chromium
batches 14/15/16 PASS**. [Current implementation and progress ledger](docs/research/thika_enhancement_pilot.md#batch-16--continuation-completed).


### Thika research & invented roadside spaces — batch 17

Added two **explicitly fictional** design spaces: a mobility garden with a static
bus display, and a shaded rest pocket. Both include authored pedestrian/cycle
strips, seating, planting, solar canopies and visual night luminaires. Research
informs themes only; these are **not as-built facilities or approved sites**.

Open `/?focus=thika-concept-hub` or `/?focus=thika-concept-green`, or use the new
**Batch 17 · fictional design laboratory** selector. Separate geometry/label
switches keep fiction independent from source-backed construction. Whole-site
known-envelope checks support fallback/withholding; they do not certify vacant
land or safety. No road connectors or driving-world changes were introduced.
Approved Sameer and the existing **833 enhanced / 120 withheld** pilot remain.

Validation: **281 Python tests, 40 JavaScript test files, 2/2 CTest and Chromium
batches 17/16/13 PASS**. [Research vs invention and completed validation ledger](docs/research/thika_research_and_invention.md).


### Roysambu / Allsops road levels & surroundings — batch 18

A new **researched, estimate-labelled level study** separates the two mapped
Roysambu upper mainway pieces from five lower roundabout pieces and two acquired
approach links. Allsops adds two bridge-tagged Outer Ring spans above the retained
lower-road context, plus one unnamed source-plan building and inspection views
for three existing nearby buildings. Heights/widths remain visual estimates;
Roysambu has no inferred internal lane count. Four superseded flat road copies
are reversibly suppressed while the study is on.

Use **Batch 18 · researched level study**, or `/?focus=roysambu-levels` and
`/?focus=allsops-levels`. The Allsops pedestrian crossing has only a separate
**UNPLACED generic explainer**, not its actual acquired walkway/stair plan. The
later additional Allsops road flyover and measured ramps/profiles remain pending.
Source geometry, approved Sameer, pilot, fictional concepts and driving data remain.

Validation: **281 Python tests, 41 JavaScript test files, 2/2 CTest and Chromium
batches 18/17/16 PASS**. [Evidence, partial-reconstruction scope and construction ledger](docs/research/roysambu_allsops_levels.md).

### Kasarani–Mwiki road & bulk scenery — batch 19

**Beyond the interchange** adds **4.635 km / 134 retained source segments** from
Roysambu's mapped exit toward Mwiki, **13 acquired building plans**, and **473
FICTIONAL infill buildings** in a separately switchable layer. Source IDs, node
order, coordinates and footprints are retained; heights/facades and road widths
are estimates. This is not a census of all neighborhood buildings.

The existing upper-deck study gains **31 generic estimated concrete pier
assemblies**; five conflicting candidates are withheld. Pier visibility follows
the upper-deck switch. **1,384 estimated streetscape pieces** provide dry drains,
path/cycle-track study strips, trees and dusk/night luminaire fixtures, excluding
known conflicting envelopes. No guessed road bumps are placed.

Use `/?focus=mwiki-source-block`, `/?focus=mwiki-overview`, or
`/?focus=thika-piers` in the corridor preview. `/?focus=allsops-photo-walkover`
opens a new photo-informed arched-steel/lattice-tower model in an **UNPLACED bay**,
not on the actual interchange. Its full walkway/stair plan and Roysambu market's
current boundary remain unresolved. No demolished historic kiosks are recreated
as current market evidence; the market review target explains the omission.

Approved Sameer, weather, the earlier **833 enhanced / 120 withheld** pilot and
driving topology are unchanged. **281 Python tests, 42 JavaScript test files,
2/2 CTest, UI typecheck/build and Chromium batches 19/18 PASS.**
[Research, estimates, omissions and validation](docs/research/kasarani_mwiki_construction.md).

### Kasarani–Mwiki architectural finishing — batch 20

The existing **473 fictional infill buildings** now have roof terraces/parapets,
service-room and solar-panel studies, **4,194 balcony units**, **473 abstract
shutter/glazed frontages**, rainwater downpipes and **472 guarded service pads**.
**13 conflicting detail groups are withheld**, not accommodated by moving roads
or buildings. These are artistic details, **not surveyed architecture or real
businesses**; no new source footprints or drivable links are introduced.

Use `/?focus=mwiki-finish-street` or `/?focus=mwiki-finish-roof` in the corridor
preview. The **Batch 20** controls include 12 block views, five independent
finishing layers and a master switch; hiding fictional infill also hides its
finishing. Spatially bounded instancing lets the renderer cull distant details.
Invalid finishing data or a changed parent-source digest disables this optional
pass while preserving earlier scenery. Approved Sameer and the driving world
remain unchanged; actual Allsops walkway placement and the current Roysambu
market boundary remain unresolved.

Validation: **281 Python tests, 77 JavaScript test files, 2/2 CTest,
UI typecheck/build and Chromium batches 20/19 PASS**.
[Construction rules, exact counts and validation](docs/research/mwiki_bulk_finishing.md).

### Kasarani–Mwiki ground-level construction — batch 21

The existing fictional blocks gain **473 framed entrance studies**, **455 shallow
frontage canopies** and **473 rear service-door/louver/conduit groups**. Another
**18 canopy candidates are withheld** at known conflicts. These are artistic
facade overlays, not operational doors, real services or measured architecture.
Batch20's buildings, balconies, roofs and service pads remain unchanged.

Three additional switches follow the finishing master and fictional-parent layer.
Use `/?focus=mwiki-finish-street` for entrances/shading or
`/?focus=mwiki-finish-rear` for the new clear-camera rear sample. There are now
**15 finishing views / eight detail layers**. Source positions, approved Sameer,
weather and driving data are retained.

Validation: **281 Python tests, 78 JavaScript test files, 2/2 CTest,
UI typecheck/build and Chromium batches20/21 plus batch19 PASS**.
[Scope, placement audits and validation](docs/research/mwiki_ground_details.md).

### Thika building ecosystem — batch 22

**153 fictional building ensembles** add eight distinct varieties along five
retained Thika context pieces: courtyard homes, duplex rows, walkup apartments,
mixed-use blocks, office midrises, workshop sheds, warehouses and open
construction frames. There are **309 main solid building volumes plus 19 open
frames**, with **612 shade trees / 612 garden beds**, **306 night fixtures** and
**153 dry-drain studies**. Seven candidates are withheld at known conflicts.
These are original scenery designs, not actual developments or verified vacant
land; mapped buildings, roads, the earlier Mwiki blocks and Sameer remain fixed.

Open **Batch 22 · fictional Thika building ecosystem**, or
`/?focus=ecosystem-mixed-use`, `/?focus=ecosystem-warehouse` and
`/?focus=ecosystem-overview`. Nine views, five independent layers, a master switch,
night/rain/mobile presentation and bounded optional-data fallback are available.
No new road access, driving links or claim of a complete surveyed highway.

Validation: **281 Python tests, 79 JavaScript test files, 2/2 CTest,
UI typecheck/build and Chromium batches22/20–21 PASS**.
[Inventory, placement rules, tests and remaining ecosystem work](docs/research/thika_building_ecosystem.md).

### Southern Bypass / Lang’ata / Magadi — batch 23

The southern study adds **123 fictional ensembles**: **62 Southern Bypass /
1 Lang’ata fragment-area / 60 Magadi Road**. Across eight architectural varieties:
250 main solid volumes plus 15 open frames, 492 tree/garden groups, 246 night
fixtures and 123 dry-drain studies. **25 candidates are withheld**, including 23
blocked by the whole retained National Park polygon with a 10 m artistic guard.
No park development or implied road access is introduced.

Two complete cached apartment plans have inspections: **Checkper Apartments
Langata** is newly constructed on its retained footprint; **Seefar Apartments**
is already in earlier scenery and is **not duplicated**. Source names/levels are
historical tags, and facades/heights remain estimated. **Lang’ata's main-road
alignment is still missing**: the cache has only two tiny named fragments,
6.48 m and 3.52 m; these have not been extended or joined.

Use `/?focus=southern-area-southern-bypass`, `/?focus=southern-area-langata` or
`/?focus=southern-area-magadi`. The Batch 23 panel has **14 views / six layers**
and its own master switch. Hiding the new source-plan layer does not hide Seefar
from the earlier layer that owns it. Thika/Mwiki construction, Sameer, weather and
driving data are preserved.

Validation: **287 Python tests, 80 JavaScript test files, 2/2 CTest,
UI typecheck/build and Chromium batches23/22 PASS**.
[Source provenance, exact inventory, protected-area guard and remaining gaps](docs/research/southern_building_ecosystem.md).

### Landmark-led orientation — batch 24

Major landmarks now guide browsing: **Wilson Airport, Nairobi National Park's
retained boundary, Ongata Rongai, Kiserian and Ngong**. Five reference views and
previous/next controls accompany an automatic **nearby references** readout for
any selected corridor view. Distances are approximate straight-line distances
to published points or the retained boundary—not driving distances or entrances.

Open `/?focus=landmark-wilson` or use **Know where you are**. Optional overlays
are **off by default**: reference symbols, the park boundary and two Wilson
runway endpoint/width diagrams are nonphysical evidence, not constructed airport
facilities, taxiways, gates or routes. Invalid evidence leaves older scenery
available. Existing buildings, park exclusions, Sameer and driving data remain.

The guide preserves five selected SHA-verified source features and two complete
historical runway rows. Bomas/Galleria/Carnivore remain unplaced research
candidates rather than guessed landmarks. Future expansion should use supported
landmarks first, then retain road context and distinguish artistic infill.

Validation: **287 Python tests, 81 JavaScript test files, 2/2 CTest,
UI typecheck/build and Chromium batches24/23 PASS**.
[Source records, browsing behavior, tests and limits](docs/research/southern_landmark_guide.md).

### Nairobi National Park scenery finish — batch 25

Open `/?focus=park-finish-interior` and **National Park scenery finish** for three
park-detail views and 25 eastern-approach source-road inspections. The retained
park polygon now contains **1,800 additional acacia-inspired groups, 700 shrub
groups, 3,600 grass patches, 320 rock groups and 321 feathered ground-color
patches**. These are original procedural scenery—not surveyed vegetation,
terrain, hydrology, wildlife locations or an identical park reconstruction.
Earlier 240 park trees and all prior construction remain unchanged.

**22 complete mapped Mombasa/Namanga approach pieces (29.676 km of source lines)**
receive visual pavement, estimated shoulders and edge paint. Three additional
Expressway pieces stay **reference-only, hidden by default** because their grade
is unresolved. No invented road joins, internal safari tracks, park gates or
facilities; no driving/collision changes. Ground, nature, approach pavement,
reference traces and labels have separate toggles. Labels start hidden to avoid
obscuring close-up scenery. Invalid optional evidence preserves the earlier scene.

This wraps up the current **visual park pass**, not a certification that all
Nairobi geometry is complete. Internal drives/current entrances, Lang’ata main
coverage, Allsops walkway geometry and Roysambu market evidence remain pending.
Mombasa is the next city pass, starting from its existing pinned evidence rather
than copying Nairobi geometry. [Source ledger, checks and handoff](docs/research/nairobi_park_finish.md).

### Mombasa arterial construction — batch 26

The first coast pass is now in **`/cities?city=mombasa`**. Nine source-backed
inspection views follow **Makupa Bridge / Circus → Lumumba and Moi Avenue →
Digo → Nyali Bridge / Road**, plus Tusks and Old Town point references.

Adds estimated pavement, shoulders and edge treatment to **111 complete arterial
pieces (33.700 km of separate source lines)**. Nine pieces are withheld where an
estimated road envelope conflicts with an existing building; five bridge/elevated
pieces remain reference-only. Optional gold references show those retained
pieces, Makupa's source bridge footprint as a **plan outline**, and four landmark
points. They start hidden. No guessed physical decks, piers, ramps, coastline,
sea surface or landmark models; heights and current conditions remain unresolved.

The existing **3,498 source building prisms / 4,307 directed source segments**,
source search/connection inspector and city switching remain. Mombasa uses its
own local frame; Nairobi, Sameer and the driving world are unchanged. Invalid
optional evidence leaves the original city visible. `tools/run_preview.py`
automatically rebuilds the optional evidence from the pinned source input.

Validation: **299 Python tests, 83 JavaScript test files, CTest 2/2, UI
typecheck/build and Chromium batch26 PASS**.
[Source ledger, exact inventory and remaining coastal work](docs/research/mombasa_construction_26.md).

### Mombasa island streets and bounded water — batch 27

**`/cities?city=mombasa`** now opens the next island-street pass: **62 additional
complete tertiary road pieces (13.434 km of source lines)**, with nine estimated
building-envelope conflicts withheld rather than reshaped. Nine new views cover
Nkrumah, Haile Selassie, Archbishop Makarios, Mwembe Tayari, Dedan Kimathi,
MacKinnon Market, Majengo Sokoni, Likoni Channel and Barge Wharf.

Two existing source market footprints gain nonphysical plan outlines—not duplicate
buildings, stalls, measured roofs or authentic facades. Two complete closed water
polygons now show their retained concave shape on an **illustrative flat datum**,
not a tide/sea-level model, ocean fill, ferry link or access permission. Tudor
Creek is missing 27/29 source members and Kilindini Harbour 3/6; neither incomplete
relation is filled. Bridges remain unresolved. Streets, water plans, market
references and withheld lines have independent controls.

Use `&island=mackinnon` or `&island=likoni-water` for new views; older
`&construction=nyali-bridge` links remain valid. Earlier arterial geometry,
3,498 building prisms, source graph, Nairobi and the driving world are unchanged.
Invalid optional evidence preserves the previous city. Source evidence rebuilds
automatically through existing acquisition / offline preview preparation.

Validation: **306 Python tests, 84 JavaScript test files, CTest 2/2, UI checks,
offline preparation and Chromium batches27/26 PASS**.
[Source audit, bounded water evidence and remaining gaps](docs/research/mombasa_island_27.md).

### Mombasa local streets and mapped green space — batch 28

In **`/cities?city=mombasa&local=uhuru-garden`**, inspect **182 additional complete
named local-street pieces (39.515 km of source lines)**, **24 exact mapped
green-space plans**, and **131 original artistic palms** inside five mapped
parks. Palms are not surveyed positions or species; source wood plans remain
flat, not assumed palm groves. Crown exclusions cover every source road/path,
known building, bounded water and Tusks reference point. No park paths or
facilities are invented.

Ten source-backed views and four independent layer controls. **39 street
pieces withheld** for estimated-width/building conflicts; **Bamkele Road stays
grade-reference-only**. Earlier Mombasa construction/water, source-city graph,
Nairobi and driving remain unchanged. This is a bounded historical-source
construction study, not full Mombasa, current access approval or navigation.
See the [batch28 evidence, placement rules and validation](docs/research/mombasa_local_28.md).


### Supplied-sample refinement (pass 02)

The existing Production models now incorporate sample-informed chassis systems, overhead racks/service lighting, cockpit controls, entry steps, hinged monitors and cooling details. See [evidence, scope and limits](docs/research/garage_sample_refinement_02.md). These remain procedural visual studies; gearbox and harness bench proxies are not completed assemblies.

### Coach parts and finishes (pass 03)

Production now has **24 inspection entries / 19 showroom studies**. This pass adds lower luggage hatches, a rear assembly, wipers, side markers and cabin trim; upgrades commercial wheels, engine details, flooring, screen cards and driver controls; and replaces gearbox/harness bench-only targets with detached external/routing studies. Luggage and wipers have reversible display-pose controls. See [evidence, validation and remaining limits](docs/research/coach_parts_completion_03.md). These are original visual studies, not OEM parts, certified systems or a complete fitted coach.

### Interactive coach experience

Choose **Explore coach** in the workshop for a furnished 55-seat cabin, driver and aisle views, smooth doors/luggage hatches, moving wipers, headlights, cabin lights, hazards, folding screens, steering and optional engine-idle sound. [Controls and implementation](docs/COACH_EXPERIENCE.md). Exploration leaves production and saved lots unchanged.

The coach also includes a **manufacture → bench inspect → assemble** finishing workbench with seven replaceable kits, split tinted windscreen/inward wipers, richer touch steering and dashboard, styled rear lamps, illuminated entry/partition and detailed engine/exhaust/underfloor systems. [Finishing pass 06](docs/research/coach_manufactured_finishing_06.md).

The [continuous-styling pass 07](docs/research/coach_continuous_styling_07.md) adds a unified curved fascia with modern lamps/raised badge, protected solid-bottom middle entry, dark glazing, three-position animated curtains, wheel-arch lights and a local Smart boarding demo. The finishing bench now has nine kits.

The [Obsidian exterior-fit pass 08](docs/research/coach_exterior_fit_08.md) adds shared dense curved windscreen/side-window/roof joins, a raised cowl, enclosed cockpit and stair undersides, six wheel wells, installed reflective mirrors and grounded wheel-brake/retaining hardware. Heavy exhaust now exits at the side; lamp sockets are closed, wipers fold onto the lower divider, and animated roof lighting complements the graphite/champagne AURA OBSIDIAN finish. Twelve manufacture-first kits, 55 passenger places, eight tyres and the single middle entry are retained.

The [reference-led driver-lounge pass 09](docs/research/coach_driver_lounge_09.md) rebuilds the cockpit around a curved dark dashboard with hooded instruments and an integrated right media/control panel. Driver-deck glass is removed; inlaid flooring and cognac upholstery replace the pale treatment. It adds clickable technology keys and a separate pneumatic door lever, varied animated passenger programmes/eight speakers, fold/aim/heater logic for roof-hung mirrors, gold nut covers and a wrapped rear lower edge. Fourteen actual manufacture-first kits; existing 55 seats, eight tyres, middle entry and Production/saved-state protections retained.

### Coach driver systems / pass 10

Explore coach now includes adjustable driver fit and attached steering controls, supported leather door keys, inhibited gear/door/park actions, simulated live instruments, independent lighting, Wi-Fi/HVAC equipment controls, an assembled complete-interior view and slow interior/exterior camera tours. The passenger TVs play a user-selected local video or direct CORS video URL through a shared player (explicit play, opt-in audio). See [experience guide](docs/COACH_EXPERIENCE.md) and [reference/implementation notes](docs/research/coach_driver_systems_10.md). Fourteen replacement kits, 55 passengers plus driver, eight tyres and the single middle passenger entry remain; Production/saved data is unchanged.

Driver access now also opens: **Driver door / access** → **Driver door**, or click the exterior handle / inside pull. Real body/glass aperture, attached leather trim and switches, and N/park/closure safeguards; the middle passenger entry remains independent.

Coach showcase pass 11 adds door-linked driver steps, opt-in instrumental music and vehicle effects, assembled interior/exterior tours, rounded rear screen/glass and a sealed lower engine apron/belly. Driving gets damped coach body response, frame-independent controls and once-per-snapshot sound effects; see [experience guide](docs/COACH_EXPERIENCE.md).


### Updated coach in the main Nairobi scene

The assembled Obsidian coach now also drives in **Nairobi**, using the same model as Explore coach, live simulation instruments, wheel/road response and engine/brake/gearbox audio. Driver stairs are recessed inside the shell, not an external ladder. Nairobi controls: **E driver door** (stop + N + park), **Q middle passenger entry**. The manufacturing yard is a separate workshop. The fictional four-biome circuit is retired from the live app (offline regression fixtures only). See [pass-12 integration notes](docs/COACH_EXPERIENCE.md#nairobi-driving-integration-and-access-alignment--pass-12).


### Current garage fleet only (pass 13)

City driving, the terminal's parked coach and the garage now use one `buildCurrentVehicle` factory, one Obsidian configuration and the same `AuraCoachSystems` sound graph. The independently built truck/coach bodies, old dashboard/skin builders, separate driving synthesizer and selectable old fleet are removed from the city client. Replaced underbody/tank/trim geometry is detached, not merely hidden. Only the current garage-assembled Tourismo is selectable; old IDs are rejected rather than falling back to a truck.

Nairobi remains the main scene. `AURA_WORLD=legacy` / `kenya_cities` no longer selects an old driving world; use `/cities` for the newer city viewer or `AURA_WORLD_FILE` for a georeferenced source-city compiler output. Old AI car/truck traffic is disabled until a current model has matching traffic physics. Historical datasets and part studies remain available to offline tests and the reference workshop, not the live fleet. See [current-only runtime notes](docs/COACH_EXPERIENCE.md#current-only-garagecity-runtime--pass-13).


### Current coach handling (pass 14)

The custom coach stays **left-hand drive (driver and steering wheel on the left)** in the garage and city; Nairobi road traffic still keeps left. Q opens driver access, E the right-side middle passenger entrance. Stop, select N and apply park before opening; wait for physical closure before engaging drive. Direction is explicit D/R—holding the brake no longer selects reverse. Neutral throttle free-revs without axle torque.

Garage controls now include a ±450° steering-wheel test with matching front road wheels, centre/automatic lock-to-lock buttons, A/D in driver view, rim dragging and independent seat/column adjustments. See [handling and retained-physics notes](docs/COACH_EXPERIENCE.md#fixed-lhd-garage-steering-and-explicit-direction-controls--pass-14). The existing C++ tyre/brake/drivetrain simulation remains authoritative; the legacy live visual/sound alternatives do not.


### Cabin, city mouse controls and sound (pass 15)

Use **F8 / Walk cabin** when stopped in N with park applied: WASD/arrows move, mouse drag looks 360°, Home/End/PageUp/PageDown look with the keyboard, and front/middle/rear buttons navigate the full cabin. **2 / Driver** returns to driving. Garage: **Free cabin 360°**. Physical city dashboard keys/levers now accept mouse clicks; a lower-left strip also offers mouse driving, gears, horn and sound controls. Steering is eased, and control/audio timing no longer depends on rendering FPS.

Sound gain is raised with volume/mute and bounded output. **U** cycles four researched horn profiles; **N** sounds one. The engine uses new combustion-based I6 synthesis, not an OEM recording. To hear a genuine recorded engine, load a local steady clip and specify its recorded RPM; it stays in memory and can be reset. See [research and controls](docs/research/coach_cabin_controls_sound_15.md).

### Movement and response revision (pass 16)

Movement now resolves tyre contact in the wheel frame, fixes parked/reverse steering forces, and uses continuous low-speed rolling resistance. The handwheel has **±180° hard stops (360° total)**, separate from nominal ±29.6° road-wheel steering and 360° cabin head look. Mouse/keyboard press and release send demand immediately; one authoritative actuator replaces the browser/server ramp cascade. The control strip shows applied pedals and explains N/park/engine/door inhibition.

Ignition has sustained cranking, combustion catch and shutdown run-down; braking uses friction noise plus distinct stopping/pedal-release air exhaust. Critical cues follow persistent vehicle state so another observer cannot consume them before the driver hears them. Built-in audio remains procedural, not an authentic Mercedes recording. See [pass 16 movement and audio details](docs/COACH_EXPERIENCE.md#movementcontact-rewrite-and-prompt-controls--pass-16).

### Scania / Irizar manufacturing wing

Open **`/scania`** (also linked from the Mercedes workshop), or launch with `AURA_START_VIEW=scania`. The Scania wing sits beside the existing Mercedes yard, with a body jig, coating/paint booth, gantry, 26 parts/kit benches and its own **manufacture → check → install** order. The assembly bay reveals installed parts; Scania stock/progress is saved separately from Mercedes lots and career state.

Passenger seating is manufactured as **22 double modules + one rear triple bench (47 provisional places)**, not individual passenger seats. The original V-shaped fascia, body cage, drivetrain auxiliaries, cabin and systems are inspectable on benches and on the coach. Mercedes car/truck and other-brand plots are reserved for future lines, not populated with retired vehicles.

Use **`/workshop?site=scania`** or the yard's **Campus overview** for the shared campus, and **`/scania-coach`** for body/chassis/cabin inspection (camera keys **1 / 2 / 3**). The Mercedes runtime is unchanged. Scania manufacturing is a local visual simulation; road driving/release is not enabled yet. See [scope, controls and validation](docs/SCANIA_IRIZAR.md) and [research/design decisions](docs/research/scania_irizar_manufacturing_03.md).

The current Scania study is the **large 14.98 m i8-class** version: **500 hp DC13, 12-speed Opticruise**, reference **315/80 R22.5** tyres, raised roof crown, custom split screen and a distinct MMI cockpit. Choose **Atlantic Pearl**, **Burgundy Graphite** or **Glacier Cobalt** for matching exterior/interior finishes. Double modules have aisle-side armrests only; the rear triple has end rests. The split screen and 47-place layout are custom—not claimed OEM equipment. The parts-first rear/interior revision adds a sculpted rear cap, separate LED harness and tailored cabin trim, larger curved-arm mirrors and dark grain-leather seating in every palette. Older Scania geometry-check saves are rejected by the new order revision; Mercedes saves are unchanged.

Scania development 06 refines those grouped modules into contoured modern comfort seats (waterfall cushion edge, lumbar/side supports and adjustable winged headrests) and begins a reference-led curved driver dashboard and detailed raised/lower deck. In coach inspection, use **7 / Deck–dash**, **2 / Driver**, and **6 / Leather detail**; the comfort/HMI controls include bounded recline, headrest height and dim night mode. The same revised parts are available to manufacture and bench-test first. Sources and custom adjustment limits are documented in the [Scania research note](docs/research/scania_irizar_manufacturing_03.md#development-06--modern-comfort-seating-and-first-reference-led-deckdashboard).

Scania development 07 finishes the **curved split windscreen/roof seams**, **mounted curved mirrors**, **sealed opening passenger door** and **smooth rear roof lip**, with softened body/trim edges, woven bound carpets and polished wood surfaces. A separately manufactured **four-camera kit** brings the order to **26 kits**. In `/scania-coach`, use **Onboard visibility cameras** for front, rear, entry and saloon viewpoints (simulated scene views, no recording; mirror glass remains static). [Body-fit and finishing details](docs/SCANIA_IRIZAR.md#body-fit-and-finishing-revision-07).

Scania development 08 adds **extensive layered ambient/reading/stair/dashboard lighting**, parked exterior loading lights, day/night inspection, a **six-stop interior tour**, animated pleated curtains, wall USB/AC accessories, a stitched leather ceiling, framed cockpit/deck side glass and connected closed stair/landing finishes. The front-right seam and headlamp outer lens housings are fitted. Ten front-deck/multiplex keys control body systems. **Live mirror reflections** now render the current scene in the coach inspector, with quality/off options (approximate curved optics, not ray tracing). Still 26 manufacture-first kits; updated order revision rejects stale geometry checks. [References, controls and limitations](docs/research/scania_lighting_tour_08.md).

Scania cockpit/floor revision 09 adds a **sculpted dual-level dashboard and three-spoke leather multifunction wheel**, working wheel keys and bounded column tilt. Interior presets now keep the coach assembled instead of exposing the studio ground through cutaway bodywork. Closed floor undersides/footwell liners and **8 / Floor underside**, **9 / Cockpit–stairs** cameras expose the actual fit. [References and regression scope](docs/research/scania_cockpit_floor_09.md).

Scania revision 10 adds a **responsive touch deck**, twelve extra illuminated keys, door-side controls, optional guarded timed closing, Boarding/Travel/Night presets and **18 fitted speakers**. Use **Focus touch console**, **Focus door station**, and the large touch pad; audio remains off until enabled, with an original chime and private local-file playback. [Research, automation bounds and audio limitations](docs/research/scania_smart_controls_10.md).

Scania revision 11 adds an original **posed driver** with uniform/appearance controls and rim-gripping hands, plus **enhanced steering**: differentiated inner/outer wheels, geometry-linked tag countersteer, three-turn handwheel travel, rate-limited input, direct 3D rim dragging and adjustable column reach. Try **Meet the driver** / **Focus steering wheel**. [Design and simulation boundaries](docs/research/scania_driver_steering_11.md).

Scania revision 12 replaces the sphere face with an **anatomical CC0 human head and fitted eyes**, locally served photo-based skin detail and a shaped woven uniform. This is a synthetic character, not a real-person scan. [Research / design](docs/research/scania_human_texture_12.md) · [asset provenance and licence](assets/characters/driver/CREDITS.md).


### Driver life and the independent MAN study (development 13)

In **`/scania-coach` → Meet the driver**, try breathing/blinking, three character profiles, greeting/nods, mirror/instrument checks and door-triggered entry glances. Pause and OS-aware reduced-motion controls preserve accessibility; these are scripted parked animations, not real sensing or autonomous driving. Existing hand-to-wheel IK and first-person head hiding remain.

**`/man-coach`** starts a separate **MAN Lion’s Coach 12.101 m two-axle diesel** research/packaging studio, with a MAN-only source ledger, cutaway cabin and independently authored SmartSelect cockpit study. Published dimensions/specs are separated from approximate bodywork, 41 project seats and unverified tyre/overhang/door geometry. It is not finished OEM CAD or a manufactured/drivable MAN bus; existing campus orders remain unchanged. [Research, sources, uncertainty and validation](docs/research/driver_life_man_13.md).

MAN research revision 14 applies the supplied **saloon, seat, entry and roof samples** as generic visual cues, checked against MAN’s **March 2026 seat-option overview**. In `/man-coach`, try **Inside saloon**, **Seat detail** and **Entry / steps**, plus project upholstery palettes, bounded recline/headrest adjustments, warm cabin lights and curtains. The cabin now has contoured original seats, open racks/service sets, a closed headliner and actual deck/trim openings at the mid-entry. The sample panel explains each reference and excludes the TGX truck layout from coach evidence. [Sources, sample mapping, assumptions and tests](docs/research/man_samples_14.md).

### MAN construction arena (development 15)

Open **`/man`** (also `/man-construction`) for MAN’s own **20-kit visual manufacturing line**: body/chassis jig, coating enclosure, gantry assembly bay, inspection pads and parts benches. **Manufacture → geometry-check → install** builds a coach only from installed kits; a fresh order starts with an empty bay. Six tyres, **18 double-seat modules + one five-place rear bench = 41 project places**. Project upholstery locks after the first batch; save/export/reset affect only the MAN order.

The same arena is part of **`/workshop?site=man`**, on a new plot south of the existing campus without consuming reserved plots. Mercedes and Scania saves/runtime are unchanged. **This is a fictional visual training workflow, not MAN’s real factory layout/BOM or road certification.** [Workflow, research, geometry ownership and validation](docs/research/man_construction_15.md). `AURA_START_VIEW=man` selects the arena as the preview start page; `/man-coach` remains the independent design studio.

MAN development 16 adds **manufactured-sample bench exercises**: double-seat recline/headrest lift, fixed-back rear-bench headrest lift, opening entry leaves, a sample handwheel with separate parked-cluster/media reference pages, and cabin/exterior emissive lens groups. They are temporary reference controls, not stock changes or physical acceptance tests. **Installed assembly inspection** now offers cutaway, selected-installed-kit isolation and illustrative exploded views, with exact assembled-pose reset. Existing 20-kit / 41-place saves remain compatible. [Bench scope, isolation and validation](docs/research/man_bench_16.md).

Development 17 adds visible Scania exhaust termination, original Scania/Irizar identity studies and name badges, a static passenger TV and wiper-spindle details. MAN gains its own exhaust packaging, rear/opposite-side lettering, optional static passenger TV, explicit wiper blades and **Rear exhaust / Passenger TV** studio inspection presets. Existing kits/save revisions stay unchanged. [Detailing scope and limits](docs/research/coach_details_17.md).

### Mombasa pedestrian plans and bounded local gaps — batch 29

Open **`/cities?city=mombasa&connections=mapped-park-paths`** for **39 additional
unnamed street pieces (3.601 km)**, **19 source walking lines (1.758 km)** and
**one exact closed footway area (264.251 m²)**. Ten views, four independent layers
and 83 per-way inspections expose original shared source nodes without inventing
connections or claiming legal/public access.

Twelve footprint conflicts, six grade-tagged ways and six directly connected
grade-context approaches stay references. No guessed bridge decks, stairs,
ramps, ferry links, park paths or facilities. Earlier construction, artistic
palms, city topology and driving remain unchanged. See the
[batch29 source audit, exclusions and validation](docs/research/mombasa_connections_29.md).

### Mombasa remaining unnamed residential ways — batch 30

In **`/cities?city=mombasa&neighborhoods=middle-central`**, inspect **222 additional
whole source street pieces (25.734 km)**, nine source review sectors and 350
per-way audits. Accepted pavement uses **two batched meshes**. Sectors are review
bins, not administrative neighbourhood boundaries.

All 350 remaining unnamed residential ways in the acquired extract are reviewed:
**123 whole footprint conflicts withheld**, **three access=unknown references**,
and **two closed-loop outlines pending seam review**. No roads squeezed or moved,
no new buildings, vegetation changes, service yards, graph joins or driving links.
Earlier construction, source-city and Nairobi/driving data remain unchanged.
This is not full/current Mombasa coverage or access approval. See the
[batch30 partition, exclusions and validation](docs/research/mombasa_neighborhoods_30.md).

### Mombasa deferred closed-source loops — batch 31

Open **`/cities?city=mombasa&loops=source-roundabout`** to inspect the two closed
residential source alignments deferred in batch30: **194.908 m combined**, each
with its original 19-vertex outline, shared GPU seam indices and an unfilled
centre. No fitted circles, invented central islands, landscaping, signs or turns.

Two views and independent pavement/source-outline/nonphysical seam-guide layers.
Both loops pass offset-topology and known building/water/fixed-palm exclusions
at illustrative widths. Only one has a source roundabout tag; current operation,
measured widths and public/legal access remain unverified. Earlier batch30 review
counts stay historical and unchanged; all earlier city/Nairobi/driving data and
palms remain intact. See [batch31 geometry and clearance audit](docs/research/mombasa_loops_31.md).

### Mombasa remaining-source evidence audit — batch 32

Local-only source accounting now covers the **320** ways outside the earlier
selections: **276 service +44 link ways**, all kept **reference-only**. No new
pavement, access permission or graph/driving links. The pinned raw extract has
1,171 highway ways, of which1,119 are retained by the unchanged source-city lane
compiler; these are different inventories, neither a legal-access guarantee.

`python tools/build_mombasa_remaining.py` writes the detailed ignored JSON and
readable Markdown audit under `data/generated/construction-batch32/`. It makes
no network requests. See [batch32 accounting, access flags and local checks](docs/research/mombasa_remaining_32.md).

### Mombasa short source-link strips — batch 33

Open **`/cities?city=mombasa&links=middle-central`** for44 original link-class
source alignments (**845.730m**): eight source-sector views,44 individual
inspections and independent estimated pavement/reference-outline controls.
Every original vertex/end retained; no invented junction fill, traffic islands,
turns or driving links. Both body/shoulder topology and complete known building,
bounded-water and fixed-palm exclusions pass at explicitly illustrative widths.

All276 service ways and earlier source-review inventories remain unchanged;
current/legal access and measured widths are unverified. See the
[batch33 source, preflight, geometry and browser audit](docs/research/mombasa_links_33.md).

### Mombasa staged original-node road work — batch 34

Open **`/cities?city=mombasa&roadwork=middle-central`** for **141 separately staged
source-node runs (7.322km)** on79 earlier conflict parents. Every original edge
is accounted for:476 staged/401 unbuilt, with no invented nodes or gap bridges.
Eight sector views,270 parent/candidate inspections and independent pavement,
unbuilt-edge and full-parent reference layers make the gaps explicit.

All123 whole-road exclusions and276 service references remain unchanged; this is
illustrative partial staging, not surveyed construction or legal-access approval.
See the [batch34 geometry, provenance and browser audit](docs/research/mombasa_roadwork_34.md).

### Nairobi road/path finish and mapped lighting — batch 35

Open **`/cities?city=nairobi&finish=kenyatta`**:381 complete original road strips
(**43.585km**),70 mapped pathways (**7.111km**), two unobstructed mapped lamp
positions, five study views/938 source inspections and independent layers.
484 ways remain references after policy/topology/obstacle checks. Existing
credited textures, metric UVs and dry/wet appearance; unknown materials stay
labelled unknown. No invented drains, flyover decks, tunnel or through-city links.

This is a mixed-date illustrative source finish, not surveyed/current streets
or a complete Nairobi reconstruction. See [batch35 audit and Changamwe entry
underpass research / remaining corridor and drainage gates](docs/research/nairobi_roadwork_35.md).

### City-link continuity review — batch 36

Open **`/city-links#corridor=coast`** (also linked from each `/cities` corridor
card) for source-bound intercity review: six studies, 148 separate source parts,
142 ordered unjoined boundaries and 12 city-approach inspections. Each retained
edge carries original source row, segment, way ID and orientation; ambiguous
owners remain explicit. **No gap connectors or through-driving are added.**
Common way IDs, coordinate contacts and nearest-edge distances do not verify
source-node topology. Nairobi–Mombasa still has 48 parts/47 boundaries.
`tools/run_preview.py` reproduces the ignored report offline after initial pinned
source acquisition; `python tools/audit_city_links.py --check-report` verifies it.
See [batch36 findings, seam evidence and construction gates](docs/research/city_links_36.md).

### Expanded all-city route research

The [seven-city route catalogue](data/worlds/kenya_intercity_routes.json) is now
available in **3D and 2D** at **`/intercity`**. In the city 3D views, source maps,
regional/atlas pages and driving view, use **Intercity routes · 3D / map** to open
the regional overlay without leaving the local view. The source-edge audit also
links to both modes. Existing source-pack files and driving topology are unchanged.

```sh
# Map-independent regional 3D / 2D start; verifies pinned inputs and rebuilds studies.
AURA_WEB_PORT=8081 python3 tools/run_preview.py --intercity
# Once inputs/toolchain are restored, add --offline to prohibit downloads.
```

Open port **8081**, or use **`/intercity?view=2d`** for the map. Select any of
**21 city pairs**, inspect **15 corridor studies** (including blocked alternatives),
switch among **201 finite-graph combinations**, or fit one original source part.
3D orbit, pan, zoom, city-map links and an honest 2D fallback are included.
Only separate source lines and boundary markers are drawn—**not constructed road
surfaces, terrain, gap connectors or drivable routes**. The combinations are not
201 independently verified roads or trip distances.

The earlier static evidence page can still be regenerated with
`python3 tools/build_intercity_network.py` and served from
`data/generated/intercity_review`. See [scope, sources, controls, validation and
remaining acquisition gates](docs/research/intercity_all_city_routes.md).

### Mapped utility poles — batch 37

Open **`/cities?city=mombasa&utilities=node%2F9967412187`** for exact mapped
utility locations: **3 symbolic supports /5 withheld points from8 source nodes**.
Heights/forms are unmeasured defaults, not an authentic utility survey. Guards
retain all1,171 source highway ways (including36 walking ways and16 private
service ways), buildings, water and existing131 palms. Eight point inspections,
three views and independent layers; no moved points or inferred wires/lights.
The partial source contains0 drain/ditch ways, not evidence that none exist.
Existing paths, roadwork, Nairobi/Sameer and the blocked city links are unchanged.
See [batch37 sources, exclusions and validation](docs/research/mapped_utilities_37.md).

### Natural city presentation

The Nairobi source-city view is the approved visual baseline for other cities:
shared warm daylight, varied illustrative building finishes and retained source
heights. Nakuru/Kisumu/Eldoret/Kakamega's tiled viewer now uses that shared
appearance; existing generated bundles need asset restaging to adopt it. Full
source coverage, distinct road-surface materials and provenance are preserved.
The canonical Nairobi entry now opens the full source map; old guessed/partial
Nairobi and authored Sameer/Thika geography are retired. See [scope, availability and tests](docs/NATURAL_CITY_PRESENTATION.md).

### Full uploaded Nairobi map

Open **`/nairobi-map/`** for the new full-upload source view: 698 demand-loaded
geometry tiles, 615,961 building models, original-node road surfaces and 11,000
mapped detail records. Explore by source place or coverage tile. This is a
natural-appearance **source viewer**, not a fully drivable/terrain-complete world.
`AURA_START_VIEW=nairobi-full` opens it by default; separate vehicle tools remain
available, while guessed/partial Nairobi and authored Sameer/Thika scenes are retired. See [counts, deferrals and reproducible build
instructions](docs/NAIROBI_FULL_MAP_VIEW.md).

### Source-building integration

In `/nairobi-map/`, use **Explore source buildings** to find a named building or
original way ID and inspect its source evidence. The map now indexes 4,062
retained building views, uses source roof/material tags where supported and
keeps facade patterns metric on angled walls. Geometry/heights remain tied to
the new upload; unsupported landmark relations are not replaced by old studies.
See [scope and verification](docs/SOURCE_BUILDING_INTEGRATION.md).


### Source-map environment refinement

The canonical full-source map now includes source-surface road/path finishes,
exact mapped green/water plans, instanced trees and lamps at mapped nodes, and
independent tree/lamp plus labelled dusk-study controls. Form dimensions and
surface patterns are visual estimates, not surveyed reconstruction. No road
geometry or building heights change. Flyover engineering remains deferred where
source elevations/profiles are absent. See [scope, evidence review and tests](docs/SOURCE_ENVIRONMENT_REFINEMENT.md).

### Rivers, sky and authority evidence

The full-source viewer now has Explore / Rivers / Sky & layers / Evidence tabs,
a collapsible mobile menu, source-reach river inspection and labelled water
ribbons. Procedural clouds and instanced flapping/gliding birds are optional
ambient visuals, not live weather or mapped wildlife. Six reviewed authority/data
sources and seven proposal-table camera references help investigate real road,
bridge and river works without guessing as-built engineering. See
[scope, sources, reuse limits and tests](docs/SOURCE_RIVERS_SKY_AND_AUTHORITY_DATA.md).

### Cloud/roof fix and source-road review

Clouds now depth-test behind buildings instead of painting over tall roofs, with
an explicitly illustrative overhead cloud layer. The Roads tab inspects loaded
source fragments and five construction-tagged source ways: three flat review
candidates and two grade-deferred camera references. Historical notes remain
visible; no active sites, closures, machinery or missing bridge links are invented.
See [rendering fix, source evidence and tests](docs/SOURCE_CLOUD_ROOF_FIX_AND_ROAD_REVIEW.md).

Cloud styles, cover/shading, independent drift/evolution controls and source-named landmark tags are available in the shared viewer: [controls, label selection and checks](docs/SOURCE_CLOUD_CONTROLS_AND_BUILDING_TAGS.md).

The Roads menu now includes [full-map source-road search](docs/SOURCE_FULL_MAP_ROAD_SEARCH.md), automatic area loading, an immediately browsable nearby-road dropdown, and a synchronized section selector.

Nakuru now has a [pinned source-city construction study](docs/NAKURU_SOURCE_CITY_VIEW.md): 163,852 source building models in 228 tiles, whole-extract road search, source-name building inspection and shared sky/detail controls. The supplied city-area extract is not a claim of complete Nakuru County coverage. Restore with `python3 tools/build_nakuru_source_view.py`, or verify an existing build with `--check`; run the standalone source preview on port 8082.

Nakuru’s Roads menu also provides a camera-only review of all 24 source grade-deferred ways, with exact tags and original way links. The pinned extract has zero construction-tagged highway ways; this is not a live construction-status claim. See the [Nakuru source study](docs/NAKURU_SOURCE_CITY_VIEW.md#road-grade-review).

Nakuru’s optional [rounded road-bend finish](docs/NAKURU_ROAD_FINISH.md) follows the reviewed Nairobi road PR steps: preserve original source ribbons/widths, use metric surface projection, withhold known obstacle/junction conflicts and keep bridge/terrain engineering deferred. Toggle it under Roads; it is a labelled visual surface estimate, not a new road network.

Nakuru’s [vegetation, lamps and bump controls](docs/NAKURU_LANDSCAPE.md) are under Sky: 84 mapped cover polygons (18 forest/wood), 470 tree nodes, 5,271 lamps and 126 source traffic-calming features. Whole-extract search preserves original tags; 106 supported calming nodes have labelled visual-estimate forms and 20 features remain reference-only. Large vegetation polygons retain their source-owner tiles near the camera; no invented forest trees or operational-lighting claims are added. Pinned source tiles and receipts are unchanged.


### Source-city camera and furnishing pass · Nakuru → Eldoret

[Camera/path/furnishing controls](docs/SOURCE_CITY_FURNISHING.md) now include street-eye, elevated, plan and selected-building views; source-only path browsing/highlighting; mapped bench/bin forms, reference symbols and boundary frames. Untagged dimensions/orientation are labelled estimates, not surveyed infrastructure or walking/driving readiness.

The next city is [Eldoret’s whole pinned source extract](docs/ELDORET_SOURCE_CITY_VIEW.md): **21,335 buildings / 527 model tiles**, 8,412 searchable rendered highway ways (265 path-class), 53 vegetation polygons, 80 lamps and shared environment/furnishing controls. Restore with `python tools/build_eldoret_source_view.py`, or use `--check` for an existing pack. Standalone preview: `python tools/serve_city_models.py --directory data/generated/eldoret_source_models_v1 --port 8084`. Coverage is not all Uasin Gishu County; unresolved grades/relations/terrain/routing remain deferred. Historical 1,291-cell Eldoret studies are not substituted for this view.

### Fleet manufacture test benches & Nairobi 3D elevated roads

All remaining fleet manufacturing and site works pages now ship non-mutating **Engine dyno** (3-gate) and **Complete vehicle test suite** (6-gate) benches alongside `/workshop` and `/gle`: **`/scania`** (DC13 500 hp + 12-speed Opticruise / 47-place Irizar i8), **`/man`** (D2676 LOH 480 hp + TipMatic / 41-place Lion's Coach C), **`/isuzu-bus`** (E13C / 8TD1 Gala SHD 60-seat kitting study), and **`/isuzu`** (tab-synced Giga 6×4 `6WG1` tipper & Giga 8×4 `6UZ1 + PTO` transit mixer), verified without mutating production orders, kitting positions, or slider states (`tests/fleet_test_suites_tests.js`).

For the 4 km Nairobi core world, [Nairobi 3D roads & flyovers](docs/NAIROBI_3D_ROADS.md) completes DEM ground merging (`laneGround` / `groundDatumM`), shared C++/Python `roadElevationAt` (`< 1 mm` parity), 4-tuple `[east, north, station, height]` export, O(1) spatial-hash clearance-checked 55 m instanced piers/abutments, DEM-anchored ramp skirts, `topology-only` tunnel indexing, and provenance guards (`status: "estimate"` HUD badge; `measured` rejected without 64-hex `surveySourceSha256`). Surveyed bridge clearances and as-built structural engineering are not claimed.
