# Aura Fleet — Progress & Roadmap

_Living document: what is DONE, what is IN FLIGHT, and the NEXT STEPS.
Mirrors `docs/ROADMAP.md` (phase-by-phase detail) — this file is the
executive summary._

> Current runtime: source-derived Nairobi and newer source-city studies. The
> pre-Nairobi blockout, training demo, Godot demo and fictional scenic controls
> are removed; shared mechanics remain tested. [Audit](LEGACY_WORLD_REMOVAL.md).
> Historical phase counts below are not current city coverage.

## Progress so far (all merged to main through PR #16, plus this branch)

### Simulation core (Phases 0–6)
- Planar truck/coach physics at 1 kHz fixed-step: tire model, thermal +
  blowouts, ABS/TC, drivetrain, 6-DoF chassis, combo vehicles, telemetry,
  replay, determinism (hash-verified).

### Presentation (Godot + web)
- GDExtension shim (`engine/godot`), headless C++ test rig (159 tests),
  **3D web client** (`tools/web_preview3d.html` — the playable build) and
  the retained optional Godot adapter (the old top-down demo is removed).

### World (Phase 7)
- Multi-biome loop: highway / connectors / 8-lane city (28 m) / village /
  forest — sub-lane counts 1–8, divider markings, right-lane AI traffic.
- Trees/forests, **4 rivers** with 2 **bridges** + 2 **fords** (deep water
  drowns, fords are drivable), **6 mud pits**, **8 potholes** on
  rural/forest/chord roads (jolt + thud + grip dip).
- **40+ buildings**: city blocks, warehouses, sheds, towers, **malls**,
  **shops** — edge-aware clearance off every carriageway; night windows.
- **LHD cockpit**: visible dash, instrument cluster + gauges, doors,
  windows, hood/boot/fuel flap/battery, mirrors, wipers, glass cracks.

### Career economy (Phase 8)
- Wallet (€25k start) + ledger; **contract board** (offers → accept →
  load → deliver → pay → next); **5 hireable drivers** (wages vs haulage
  income per in-game day = 600 s); **ownership** of 7 vehicles + liveries
  (starter: truck + coach); fuel/wash/garage spending flows into it.

### Driving feel (8.1)
- Rate-limited pedals, **speed-scaled steering** (no highway full-lock
  flicks), return-to-center; autopilot with wrap-aware aim (no seam
  snap); **wheels roll ground-truth ω=u/r with correct sign**; front
  wheels steer in real radians.

### Humans (Phase 9 prep)
- 3 bus terminals with shelters + **24 pedestrians** walking sidewalk
  lines (deterministic patrol + pause + gait), ready for boarding AI.

### 9.2 — construction, signals, route research (this branch, second slice)
- **Traffic lights LIVE**: sim cycles existed; now the junction stop
  lines (6 posts, groups 0/1 at the loop + city-east junctions) render
  as posts with 3 lamps driven by /state "tl" phases — agents stop for
  red/amber (violation bookkeeping already sim-side); **traffic
  officers** (hi-vis) stand beside every signal post; **zebra crossings**
  at terminals (on the carriageway now, shelters OFF the road — the
  "building on the road" bug).
- **Construction sites** (2 authored: village road works + shortcut
  construction): rough-surface physics inside the window (mu x0.80,
  roll +2.5, dust) — **bulldozer** (tracks/cab/blade/arm), dump truck,
  dirt pile, cone line, steel barriers rendered on site.
- **Flyover fixed**: lane matching by INDEX (the ring/chord id fields
  were duplicates of the original city-east streets — found and deduped
  to 12/13); support bents now at the deck EDGES (they used to stand IN
  the expressway — the other "on the road" bug).
- **Tyres FIXED for real**: the meshes were spun with the axle baked
  into their own rotation — wheels visibly turned sideways while
  "rolling". Now the GROUP spins about the axle (meshes hold a fixed
  tilt) and 4 spokes make rotation readable.
- **Engine sounds fixed**: smoothed firing frequency (no rev shriek on
  gear steps), heavy vehicles (bus/truck/tractor) idle + run lower and
  rev slower, softer top harmonic, class served in the audio state.
- **Route research**: docs/research/kenya_africa_routes.md — Kenya's
  A/B/C/D/E + SPR classes mapped to our lanes, the Trans-African grid
  (TAH 8 Lagos-Mombasa through Kenya/Uganda is our mainline spirit),
  design takeaways (named corridors, border checkpoints, corridor
  contracts, climate bands).
- Tests: **160/160** (signals cycle all three phases, posts stand off
  the carriageway, sites probe + physics, stop-line inventory).

### This slice (Phase 9 infrastructure — this branch)
- **Expressway ring** (6.8 km closed circuit, 3 lanes, dark asphalt,
  traffic circulates) + **shortcut chord** (1.2 km two-way gravel link
  into the village road).
- **Small roads are two-way** (forest track 3.6 m single → 7.0 m).
- **Flyover** at the ring/city-east crossing: elevated deck + rails +
  pillars; ground ribbon skips under the deck.
- **Toll plazas** ×2 on the expressway (gantry, booths, sign — charging
  hooks the career wallet next).
- **Petrol/gas stations**: canopy + pump islands at every fuel zone.
- **Road tones**: dark (expressway/highway), standard (city), worn rural
  (village/forest/chord); **zebra crossings** at terminals; **pothole
  patches** rendered where the sim drives them.
- **Rough-road texture**: gravel/dirt surfaces carry real roughness into
  the camera shake + handling; rain scales grip down (muddy/slippery
  rural behavior via the existing weather blend).
- **Traffic variety**: 12 AI agents (car / van / bus / box-truck visual
  classes) across 8 spawn lanes incl. the expressway.
- **Sky system**: 500-star night dome (darkness-driven opacity), 14
  drifting cloud puffs, warm low sun (morning/evening tint) vs bright
  day.
- **Scene flicker FIXED**: the client now interpolates player/agent/
  pedestrian poses between the 100 Hz state polls — rendering is 60 fps
  smooth instead of 10 Hz position snaps.

## Verification
- Headless suite: **159/159 green** (`./build/aura_tests`).
- Live server checks per slice (curl `/world` + `/state` asserts) + a
  full-client node harness (render + update + career panel + peds).

### 9.3 — contact refinement + brake/impact sounds (this branch)
- **Errors found & fixed**: `building_hit` and `pothole_thud` never had
  client sound handlers — building crashes and pothole slams were
  SILENT in the browser; impact intensity used the vehicle's forward
  speed (grazing a wall sideways at 15 m/s "louder" than a head-on at
  4 m/s — backwards).
- **Contact refinement (researched)**: normal impulse through a
  disc-like CG gives no torque — the friction impulse AT the contact
  point is what scrubs the vehicle around. Implemented: Coulomb
  friction impulse (mu 0.42) at the contact + contactYawKick()
  (cross(lever, impulse)/Iz, clamped ±1.5 rad/s), spin retention 0.3→0.55;
  pure function headless-tested (lever/sign/clamp).
- **Impact intensity now from the NORMAL impact velocity** (vn captured
  at the contact), tree/building events re-driven by it.
- **Brake squeal layer** (AudioMix.brakeGain: decel-driven, speed-gated,
  physics-only) + client synth: two detuned saws through a narrow
  bandpass, gain from brake, pitch wobble; verified by drive test
  (rises under braking from speed, silent standing on the pedal at a
  stop).
- **Impact sound layering per research**: tree = sub oomph (45 Hz) +
  crunch + rustle; building = sub (42 Hz) + hollow crunch + debris
  tinkle + clang; pothole = low thud + short crunch; the sub-harmonic
  layer adds the "thickness" laptops cannot reproduce.
- Tests: **162/162** (contactYawKick math, brake squeal drive test).

## Next steps (ordered) — updated after 9.2
1. **Toll charging** (career charge at the gantries + barrier animation)
   and **border-checkpoint zone type** (customs, per the route research).
2. **Named corridors** (A109 Ring / Uhuru Highway / Thika Road / B3 /
   SPR-R1) in world data + HUD route labels.
3. **Junction ramps** wiring the expressway ring to the loop graph +
   traffic-light groups at every junction; pedestrian-yield AI at zebras.
4. **Boarding AI** (passengers queue -> board -> fares) to finish
   Phase 9's human layer.
5. **Grade/slope pass** (hilly rural roads + gradient physics) and road
   tears/patched repairs beyond potholes.
6. **Corridor contracts** (long-haul chained-lane jobs, TAH-style) and
   climate-band weather (coastal/highland/arid).
7. Cloud v2 (cloud shadows, sunrise band), underpasses, more flyovers.

1. **Boarding AI (Phase 9 completion)**: passengers queue at terminals,
   board the player's bus through open doors, fares credit the wallet;
   terminals become career stops.
2. **Toll charging**: gantry trigger on the expressway → career charge +
   barrier animation; expressway speed enforcement.
3. **Junctions & ramps**: connect the ring to the loop with ramp lanes
   (graph `next` wiring + yield rules + traffic lights at city junctions).
4. **More flyovers + underpasses** as the graph grows (the flyover
   renderer is data-driven already).
5. **Grade/slope pass**: hills on the rural/forest roads (hilly-road
   tone + gradient physics), tough-terrain surface variants (rocky).
6. **Road tears** (cracked-lane patches beyond potholes) and patched
   repair works.
7. **Pedestrian crossings with traffic yield AI** (agents brake for the
   zebra zones).
8. **Cloud/sky v2**: cloud shadows on the ground, sunrise/sunset glow
   band, weather-coupled cloud density.

## 2026-12-03 — Source-based Kenya world engineering

- Audited the legacy Kenya blockout and removed unsupported claims of surveyed,
  geographically faithful roads. Kept it as a reproducible, labeled prototype.
- Added research/construction specification for roads, materials, weather,
  hydrology, city systems, vegetation, lighting, sounds and the acquisition stack:
  `research/kenya_world_construction.md`; workflow: `WORLD_PIPELINE.md`.
- Added Nairobi CBD / Mombasa Island authoring AOIs and corridor priorities in
  `data/worlds/kenya_build_plan.json`. These are planning bounds, not surveys.
- Implemented offline small-OSM-XML compilation: 1:1 local coordinates,
  source-node junction splitting, one-way/access, supported node-via turn
  restrictions, retained building/waterway/POI source geometry, input checksum,
  source dates, inference metadata and explicit validation warnings. Unsupported
  restrictions/incomplete geometry fail instead of becoming invented roads.
- Added `/survey` world lab with canvas map layers, pan/zoom, source provenance,
  road selection, directed connectivity and local JSON loading. Source polygons
  are for inspection, not yet runtime meshes. `AURA_WORLD_FILE` accepts locally
  compiled simulation drafts from the server operator.
- Added opt-in seeded regional climate authoring (highlands/coast/drylands/lake),
  seasonal rain, dawn fog, wind and temperature-dependent melt. UI presets
  preserve subsequent channel-specific manual overrides. Tuning is provisional;
  no automatic ordinary-city snow or live forecasting claimed.
- Fixed small-world spawning that previously assumed at least twelve lanes,
  and two pre-existing duplicate material declarations that prevented the 3D
  client's inline JavaScript from parsing.
- Validation: **232 C++ tests, 19 Python/tooling tests**, CLI determinism and
  two-vehicle replay checks passed. Real HTTP endpoint smoke tests and jsdom
  inspector interaction tests passed (canvas stubbed, **not GPU/visual QA**).
- Not delivered: real city extract acquisition, geographic sign-off, survey
  elevations/clearances, full 3D architecture, licensed authentic Kenyan audio,
  production vegetation/PBR assets, astronomical sky or mass-conserving flooding.
  These remain explicit data/authoring/release gates rather than hidden defaults.

## 2026-12-03 — Nairobi source-geometry continuation

- Located/acquired a pinned public OSM-attributed Nairobi mirror through GitHub;
  checksum manifest and a reproducible fetch/offline adapter are versioned.
  Original map date is unknown; restriction and multipolygon relations are
  missing. Raw/XML/compiled artifacts remain ignored, not bundled as authoritative
  data. Complete reviewed Nairobi and Mombasa acquisition is still pending.
- Compiled 581 public-motor road ways into 1,720 directed path segments and
  accepted 1,203 simple source building footprints. Of the heights, 16 use
  unverified source height tags, 84 use labeled per-level inference and 1,103
  use the labeled 9.6 m default. These counts are not a geographic audit.
- Added source-ring polygon contact and bridge response, browser prism extrusion
  from the same ring, 2D source footprints, source building/height inspection,
  persistent source attribution and unknown-date warnings. Concave cut-outs
  remain free instead of being filled by a bounding rectangle.
- Source-file drafts start with no AI and autopilot off, suppress invented scenic
  ridges/forest-floor/grass, and use a neutral flat datum. Invalid startup worlds
  fail before opening the preview server. Operator traffic-count override added.
- Preserved real tiny gate/control road links instead of arbitrarily rejecting
  every segment below 25 cm; collapsed/missing-node geometry still fails.
- Added polygon validation/contact, height provenance, relation exclusion,
  offline mirror/checksum and actual Three.js CPU mesh geometry tests. GPU
  rendering, surveyed elevations, legal route review, authentic facades/audio,
  full 3D building physics and Godot source-prism rendering are not claimed.
- Current usage, detailed limitations and reproduction:
  `docs/NAIROBI_SOURCE_DRAFT.md`.

- Continuation validation: **237 C++ tests and 26 tooling tests passed**, plus
  bit-identical CLI determinism/two-vehicle replay checks. Actual vendored
  Three.js cap/bounds tests run without a GPU; live HTTP ring/height equality,
  source-draft no-traffic defaults, unknown-date metadata and invalid-startup
  smoke checks passed. Inspector DOM smoke tests used a stubbed canvas.

### 2026-12-03 — Source-bound engineering audit

- Added deterministic offline plan-view graph/crossing/building/control review,
  fingerprint checks and bounded spatial work. No automatic repairs or invented
  access/turn rules. Acquisition embeds reports; inspector maps/selects findings.
- Pinned Nairobi result: 0 structural errors detected, 89 review / 180 info;
  includes 23 centerline/building overlaps, 15 barriers and 22 traffic controls.
  These are candidates requiring independent review, not certified map defects.
- Runtime rejects non-finite/malformed roads and invalid signals/stops before
  unsafe resampling; 14 cm source control links remain valid.
- Passed 240 C++ / 38 tooling tests and 2/2 CTest targets. CLI deterministic replay
  stayed b40816dfca919c63; annotated-world/fingerprint CLI and live HTTP passed.
  Inspector interaction tests use stubbed DOM/canvas, not GPU rendering.
- Scope, reproduction, results and unfinished gates:
  `docs/WORLD_ENGINEERING_AUDIT.md`. Complete reviewed source acquisition,
  Mombasa construction, DEM/decks, authored controls, authentic assets/audio and
  full 3D collision remain pending. Draft traffic/autopilot stays off by default.

### 2026-12-03 — Geographic sunlight construction

- Researched/implemented the NOAA fractional-year geometric sun approximation;
  independently cross-checked the pinned pvlib/NREL SPA reference example.
  Explicit scenario date/location/UTC offset; Gregorian leap/year rollover;
  missing config retains stylized behavior, malformed geographic config fails.
- Core solar altitude now drives opt-in darkness/visibility/auto-headlights and
  AI night behavior. Browser consumes the same ENU direction for sun disc/light,
  with a player-relative target; HUD/telemetry explicitly labels stylized moon.
- Nairobi acquisition selects fixed 2026-12-03 scenario date / UTC+3, never an
  inferred OSM date. Source date remains null, geometry/review findings unchanged;
  audit fingerprint recomputed. Default source traffic/autopilot remain off.
- Passed 250 C++ / 39 tooling tests, 2/2 CTest; legacy CLI deterministic hash
  b40816dfca919c63 twice. Covered independent reference, Kenya seasonal vectors,
  calendar/timezone boundaries, malformed config, bridge behavior and actual
  Three.js CPU direction/target transforms. HTTP telemetry/module and invalid
  startup smoke checks passed. No GPU or independent geographic QA claimed.
- Moon ephemeris, terrain horizons/refraction, calibrated radiance/shadows,
  Godot sun-vector presentation, reviewed source acquisition/DEM/controls,
  authentic assets/audio and full 3D collision remain unfinished.
- Usage, research and numerical outputs: `docs/GEOGRAPHIC_SUNLIGHT.md`.


### 2026-12-03 — Metropolitan outer-county geometry and 360° exploration

- Researched metropolitan scope, KRB inventory/reference portals and licensed
  alternative metadata; acquired/hash-pinned a public inventory mirror for
  **local evaluation only**. Checked actual contents: 32,207 features, Nairobi
  17,925 / Kiambu 14,010 / Machakos 272; no Kajiado/Murang’a/Mombasa coverage.
  Snapshot/provenance/data license remain unresolved; no source geometry is
  committed or approved for redistribution. No license copied from other data.
- Added deterministic offline atlas builder: original properties and multipart
  identities, 681,498 source positions, 41 whole-feature ownership cells, bounded
  simplified overview, generation-addressed publication and checksum safeguards.
- Added `/atlas` to the existing simulation server with city/road-scale 360°
  orbit/pan/zoom, viewpoints, county-attribute filters, source search/selection,
  full local detail and single-source-part tours that stop at endpoints. Shared
  source prism geometry aligns the existing 1,203 CBD buildings by declared
  frame transforms; no invented outer-city blocks, decks or city connectors.
- Preserved driving/physics and the old views; optional atlas landing mode uses
  `AURA_START_VIEW=atlas`, with driving at `/drive`. This expands inspection,
  **not authoritative driving/AI topology or legal routing coverage**.
- Passed 250 C++ / 50 tooling tests, 2/2 CTest; replay hash b40816dfca919c63
  stayed bit-identical. Live HTTP compared all 32,207 features / 681,498 source
  positions / original properties across every cell; asset/path-traversal checks
  passed. Rebuilds were byte-identical. Actual Three.js CPU geometry/camera and
  DOM/WebGL-stub interaction tests passed; no GPU visual or geographic QA claim.
- Construction gates remain source rights/provenance, complete adjoining-county
  and Mombasa topology, independent alignment review, DEM/decks, outer-city
  footprints, traffic/controls/access and full 3D shared collision authority.
- Full scope/reproduction: `docs/METRO_360_ATLAS.md`; research:
  `docs/research/metro_expansion_accuracy.md`.

### 2026-12-04 — Garage manufacturing & assembly (production line)

- **Researched first, then built** (per the engineering plan): verified the
  fleet's coach specs from manufacturer sources — Mercedes-Benz Tourismo M/3
  (16 RHD): 13.115 × 2.55 × 3.68 m, wheelbase 6.09 m front–drive + 1.35 m tag,
  turning circle 21.428 m, OM 470 (2,200 Nm @1,100 rpm / 335 kW @1,600 rpm),
  GO 250-8 PowerShift, GVW 24,750 kg (7.5/12.6/5.75 t axle limits), 55 seats,
  295/80 R 22.5; Scania Touring HD (DC13 163: 302 kW / 2,150 Nm @900–1,340,
  GRS895R 12-speed, 6x2*4 steered tag); MAN Lion's Coach (D2676 LOH 12.4 L,
  TipMatic 12). Kenya weighbridge law pinned from the EAC Vehicle Load
  Control Act, 2016 (8 t steer / 10 t single / 18 t tandem / 56 t GVW, 5%
  axle tolerance). Factory-process research (Daimler Buses Mannheim/Neu-Ulm
  bodyshell + cataphoresis + final assembly, Yutong dip/paint/shower/road
  chain, Karosa leak cabin, HLE rain booth) grounds the garage facilities.
  All sources: `docs/research/vehicle_manufacturing_research.md`.
- **Vehicle data corrected to the researched reality**: Mercedes sim params
  now use the true 6.09 m planar wheelbase (front static-load share kept),
  yaw inertia rescaled with wheelbase², tyre radius 0.5218 m, and the max
  steer angle derived from the published 21.428 m turning circle (29.61°);
  Scania torque curve re-rated to the DC13 163 brochure figures (302 kW /
  2,150 Nm, tyre 0.53775 m, 59 seats); MAN curve to the published 2,400 Nm
  band; MAN first livery de-cloned from the Mercedes defaults.
- **Garage construction finished** (`/workshop` production wing, fiction
  unchanged): mixed-model chassis line with takt board, U-shaped body welding
  shop (four numbered stations), dust-free paint booth, dyno cell +
  transmission bench, axle & tyre bay (three axles, friction-rig stack),
  fit-out hall (harness board, seat rack, cockpit cell), marriage bay (tall
  gantry over a 6x2 coach body-in-white with six wheel ends), weighbridge,
  dark room + rain chamber, squeak-and-rattle strip (seven surface patches)
  and the QA gate. Lamp pool now four bounded workshop lamps; interactive
  22-step production order with strict one-piece-at-a-time gates; live plant
  QC evidence fetched from `/manufacturing.json`. Training work order kept
  intact (same four-station contract).
- **C++ production line** (`src/aura/rt/manufacturing.*`, `aura_rt`):
  data-driven `ProductionOrder` over validated vehicle definitions +
  `data/manufacturing/reference_specs.json`; verification gates — chassis
  geometry/turning circle, body inventory + mass plan, **virtual dynamometer**
  (torque/power sweep vs rated figures, firing-frequency map for the audio
  engine), gearbox/top-speed estimate, brake-torque adequacy, **Pacejka
  friction-circle rig**, harness/cluster checks, laden-CG rollover threshold,
  paint/livery; ordered marriages; acceptance — **EAC weighbridge statics**
  (rigid beam + ECAS tandem share, Kenya-legal passenger trim), dark room,
  rain chamber, rattle track, vision scan, **road homologation on the real
  VehicleSim** (governed speed, full-ABS stop ≥ 4.5 m/s², steady corner
  ≤ 0.45 g accelerometer-frame, speedo error ≤ 3%). Deterministic
  certificates (`AFC-001-mercedes_tourismo-b54b4e2c`, 002 Scania, 003 MAN);
  a line refuses vehicles without a researched reference spec.
- **Wiring**: `aura_sim_cli manufacture [id]` prints the whole run;
  `/manufacturing.json?vehicle=id` returns the evidence JSON; the workshop
  page displays it as plant QC data. Demo JSON copies synced.
- **Tests**: 271/271 C++ (10 new manufacturing groups: gates, geometry, dyno,
  rejection/rework, friction rig, weighbridge/EAC law, certification,
  determinism, Scania/MAN orders), 2/2 CTest, offline Python suite OK, all
  Node CPU suites OK, CI scenario smokes (determinism/brake/accel/grade/
  drive/replay) OK. Playwright workshop smoke extended for the production
  flow (runs where a browser is provisioned).
- Full scope: `docs/MANUFACTURING.md`; research + sources:
  `docs/research/vehicle_manufacturing_research.md`.

### 2026-12-04 — Real per-part vehicle geometry + garage showrooms

User clarification: "manufacture a real vehicle" means the **real look/feel,
not boxes** — every part as for real buses (engine, frameworks, tyres,
screens, steering, dynamic doors that open, cockpit, dashboards,
bonnets/headlight housings, headlights, front fascia, side mirrors, driver's
deck, internal lighting, passenger seats, rolling system), built **using the
real images — some in the workspace, some found online**; the garage also gets
**real-stuff showcase rooms**; research + assets first; then physics + a
sound system that is procedural rather than scripted; Mercedes first.

- **Assets**: 13 per-part reference photos collected to
  `assets/reference_blueprints/parts/mercedes_tourismo/` (front fascia ×3
  incl. the official Daimler press photo, cockpit ×2, OM 470 engine ×2,
  saloon ×2, 295/80 R 22.5 wheel ×2, rear lamps ×2) + sourced manifest
  (`parts/README.md`).
- **Parts catalogue** `tools/vehicle_parts.js`: shaped builders — front nose
  (raked one-piece windscreen, chrome-bar grille + 3-D star, twin projector
  headlamps, animated wipers), rear module (tail lamps, engine louvres), roof
  dome, spec wheel (1.0435 m), dynamic plug door, cockpit (two-spoke wheel,
  digital cluster, angled display), seat, OM 470 engine, cooling pack,
  headlamp module, 8-item showroom kit.
- **/drive**: Tourismo branch assembles from the same builders (skirt +
  pillars + spears, rig-derived wheel-arch flares, 55-seat saloon); generic
  windscreen/lamp boxes guarded off; other 23 vehicles unchanged.
- **Showrooms**: hall west of the training bay — 8 rotating plinths with the
  real parts next to their reference photos; `/blueprints/parts/<vehicle>/<file>`
  + `/vehicle-parts.js` routes (traversal-blocked); `/workshop` panel.
- **Tests**: new `tests/vehicle_parts_tests.js`; yard tests extended; all
  `tests/*.js` PASS; 271/271 C++; ctest 2/2; AFC-001 re-run 22/22 PASS,
  `coach` 0–80 km/h 20.05 s.
- Scope/status: `docs/VEHICLE_PARTS.md`; roadmap Phase 9.6.

### 2026-12-04 — Brand packs: Scania Touring + MAN Lion's Coach distinct builds, real underbody, yard display

User direction: the manufactured vehicles must be displayed in the engineer
yard too; Scania/MAN/Mercedes need their **distinct features** — screen types,
sounds, make, body mass/density, very distinct real cockpits, headlights, real
body work, tyres, exhausts, **real bottom with real tools and clear
connectivity**; one piece at a time; research widely; docs after each phase.

- **Research first** (docs after the phase):
  [docs/research/scania_man_brand_research.md](research/scania_man_brand_research.md)
  — masks, lamps (Scania xenon vs MAN LED), glazing, cockpits (Scania 4-spoke +
  switch banks vs MAN silver-spoke + driver display + red knobs), engines
  (DC13 13.0 L vs D2676 12.4 L vs OM 470 10.7 L), gearboxes, tyres
  (315/80 vs 295/80), underbody architecture (rails, tank, batteries, air
  tanks, exhaust/SCR, driveshaft + U-joints), pit tools.
- **Assets**: 12 brand reference photos (Scania press/newsroom ×6, MAN media ×6)
  → `assets/reference_blueprints/parts/{scania_touring,man_lions_coach}/`.
- **Brand packs** in `tools/vehicle_parts.js`: `buildScaniaNose`,
  `buildManNose`, `buildScaniaCockpit`, `buildManCockpit`, `buildDC13`,
  `buildD2676`, `buildUnderbody` (ladder frame, fuel tank + straps, batteries,
  air reservoirs, exhaust + SCR + muffler + tailpipe, driveshaft with U-joints
  + centre bearing, differential, spare, mudflaps — side layout per brand),
  `buildBrandDisplayCoach`, `brandPacks`, `brandShowroomKit`.
- **/drive**: scania_touring + man_lions_coach join the real-body assembly
  branch (brand nose + roof + rear + brand wheel-arch flares + **underbody**);
  brand steering-wheel identity in the animated cockpit; brand cluster header;
  guards extended (windscreen/lamp boxes); mirrors fixed for Scania.
- **Sound distinctness** (procedural, not scripted): researched
  displacement-ordered exhaustNote in `data/vehicles/*.json` —
  DC13 **0.70**, D2676 **0.76**, OM 470 **0.85** (all turbo I6, same firing
  maths, different timbre). Certification hashes unchanged
  (AFC-001 9456ebe7b54b4e2c).
- **Yard display**: `createBrandShowcase` — the three manufactured coaches
  full-size on pads with reference-photo stands + labels, and an **inspection
  pit with real tools** (trolley jack, 4 axle stands, creeper, toolbox, drop
  light); `/workshop` BRAND SHOWCASE section.
- **Tests**: vehicle_parts + engineer_yard suites extended (brand noses/
  cockpits/engines/underbody/display coaches, exhaust-note ordering, brand
  photos on disk, pads + tools); all 14 node suites PASS; 271/271 C++;
  ctest 2/2; manufacture 22/22 per coach.

### 2026-12-04 — Slice 3: brand rears, decorative lights, bigger real sizes

User direction: buses bigger in size (better look/feel); every part built at
the right coordinates from the researched real vehicles including the company
outer designs — horns, outer decorative lights/animations/effects; fix the
rear view.

- **Rear view fixed**: `buildRearModule(THREE, mats, dims, brand)` — Scania
  full-width darkened glass + LED tail blades + dark lower mask; MAN curved
  glass with curtain rails + chrome band + corner clusters + engine slats;
  Mercedes louvred tail + amber indicators; shared valance + plate recess.
  6 new rear-view references collected (3 per brand).
- **Outer decorative lights/effects**: amber side-marker lamps along both
  skirt edges (`buildSideMarkers`, 14 lamps); Scania's twin chrome roof
  air-horn trumpets (`buildRoofHorns`) — the per-brand horn *sounds* already
  existed (`hornStyle` per rig + N-key styles), the hardware is now visible.
- **Bigger (real)**: MAN rig → the real L-variant 13.901 m (source: Bus &
  Coach Buyer launch review) with panels re-spanned; reference spec + vehicle
  README updated; Scania already 13.7 m real; chase camera pulls back
  (18.6 m / 7.8 m / 54° fov) on 13.5 m+ coaches.
- Scania gains the glossy black roof dome per press photos (roof brand key).
- Certification unchanged: AFC-001 b54b4e2c / AFC-002 c27401cb / AFC-003
  1f6f0fac — all 22/22 PASS; 271/271 C++, ctest 2/2, all 14 node suites PASS.

### 2026-12-04 — Slice 4: brake/throttle mechanics + sounds, divided screens, preview fix

User direction: Scania/MAN divided windscreens look best; work on the brakes
and gas sounds and mechanics (variants, press rates, thresholds — gear
changes, braking, hand brakes, speeding, slowing down); fix the preview
window showing no vehicles/garage.

- **Per-vehicle control feel (deterministic)**: new `sim::ControlFeel` in
  VehicleParams + optional `controls` JSON section parsed/validated in
  vehicle_defs (rates rejected out-of-range): throttle/brake press and
  release slew rates, brake-lamp threshold, hard-brake marker. The bridge's
  pedal slew clamps now read the vehicle's rates — smooth progressive
  Mercedes EBS (2.2/3.6), crisp Opticruise Scania (3.0/4.6), TipMatic MAN
  (2.6/4.1), city bus (2.0/3.4); all other vehicles keep the tuned defaults.
  The client catalogue mirrors the rates for input feel and per-vehicle
  brake-lamp thresholds.
- **Graduated handbrake**: `applyCockpitToInputs` takes speed — firm 0.70
  park hold at a standstill, progressive 0.35→0.55 drag while creeping,
  throttle cap unchanged; job_system passes the live speed. Tests:
  park-vs-rolling graduation + throttle cap.
- **New state-synthesized events** (C++ edges → AudioSys one-shots): 
  `handbrake_ratchet` (3 pawl clicks + latch clunk), `handbrake_release`
  (spring-brake air dump), `turbo_flutter` (blow-off AM pulse on hard lift at
  boost, turbo flavours). Gear-shift/air-release/jake events already fired —
  now every brake/gas edge in the ask has a sound.
- **Divided windscreens**: Scania + MAN noses get the two-piece screen —
  division beam + upper pane (per the brand front references), both wired
  into the parts tests.
- **Preview window fix**: the Arena preview loads only while the server is
  running (sandbox restores kill processes — restart each session); and the
  boot now builds a **depot arrival** at the scenario spawn: heavy service
  garage + the three manufactured coaches parked on a pad (brand display
  builders), so vehicles + garage are visible the moment the preview opens.
- Tests: 273/273 C++ (2 new: graduated handbrake, control-feel variants);
  ctest 2/2; all 14 node suites PASS; certifications AFC-001/002/003 22/22
  with hashes unchanged (9456ebe7… / 06ff81fe… / 3c4295ad…).

### 2026-12-04 — Slice 5: Nairobi coach terminal at spawn + preview reliability

User direction: the vehicle should start at a well-polished bus station in
Nairobi city — research the bus terminal and build one, maintaining the
constructor's terms (provide a manual for guidance); the preview shows no
buses / takes time to respond — review/reload.

- **Research** (docs/research/nairobi_bus_terminal_research.md): NMS Green
  Park Terminal — one entrance/exit, grey-and-blue sheds, big information
  screen, garden beds ("Green Park"), solar lighting, police post,
  dispensary, ablution blocks, business centre/restaurant/supermarket, taxi +
  boda rank, design "in sync with the old Kenya Railways building even in
  colours" (Star 2020/2021, Kenyan Digest 2022, Business Daily 2021);
  Machakos Country Bus — long-distance SACCO terminus with company ticketing
  sheds, on-site police (terminal-management study, Business Daily 2020).
- **Built** `buildNairobiCoachTerminal` at the scenario spawn: polished cabro
  apron + coach lane, 3 nose-in bays (white lines + stop bars) holding the
  three manufactured brand coaches, 4 grey-blue passenger sheds with benches,
  glass-front terminal hall with green fascia + departures screen + sign,
  10 garden beds, 4 solar masts, boom barrier + bollards (one entrance),
  boda/taxi umbrellas; service garage kept behind. Deterministic from the
  spawn lane tangent/normal, off-lane placement, headless-guarded,
  ≈110 bounded primitives.
- **Manual**: docs/BUS_TERMINAL.md — boot procedure, site survey math,
  component schedule, construction rules (single builder + return contract,
  deterministic, off-lane, headless-safe, userData conventions), verification
  checklist, extension guide.
- **Preview reliability**: `tools/run_preview.sh` — one command that
  reinstalls cmake, rebuilds (snapshots drop build/), regenerates the
  Nairobi draft (snapshots drop data/raw + generated), then boots the
  server; documents why the window shows nothing after a session restore.
  Verified timings after boot: / 0.6 ms, /state 4.8 ms, /world 129 ms
  (2.1 MB payload parsed once at boot).
- Node suites 14/14 PASS, client JS checked; sim untouched (273/273 as of
  the last build).

### 2026-12-04 — Slice 6: Scania engineering set (parts manufacturing)

User direction: pull, then continue with engineering / parts manufacturing —
the chassis, starting with Scania: nose, lamps, dashboard, steering, cockpit,
side mirrors, windscreens. (Branch synced to main incl. PR #56 — the
parallel-session Tourismo reference work.)

- **Chassis** `buildScaniaChassis`: C-channel ladder rails + 7
  crossmembers; front axle with **AM700D-style independent suspension**
  (double wishbones, coil springs, anti-roll bar, knuckles, hubs), steering
  box + **drag link + tie rod** to the knuckles; **drive axle** (differential
  bowl, axle tubes, disc + caliper each side, 4 air bellows on trailing
  arms, driveshaft stub); **rear-steer tag axle** (steer beam + trailing
  arms + discs) per the 6x2*4 layout; pneumatic **air lines along both
  rails** — real connectivity (62 bounded meshes).
- **Lamps** `buildScaniaLampModule`: xenon headlamp as a manufacturable
  close-up part — dark case, twin bi-xenon projectors with chrome rings, LED
  DRL blade, amber indicator, levelling adjuster, mounting lugs.
- **Side mirrors** `buildScaniaMirrors`: the Touring's high-mount arms —
  curved stems, main glass, wide-angle mirror below, LED indicator strip;
  wired into the /drive body (replaces the generic mirror boxes for
  scania_touring) and into the kit.
- **Windscreens** `buildScaniaWindscreen`: the divided two-piece screen as a
  standalone module — lower pane, division beam, upper pane, rubber pillar
  seals, dark header band.
- **Cockpit/steering** `buildScaniaCockpit` extended: steering column,
  indicator + wiper stalks, **Opticruise gear selector** and retarder lever
  beside the column (dashboard = deck + switch banks + console + header
  display already distinct per earlier slices).
- **Kit**: the Scania brand showroom grows 5 → **9 items** (fascia, cockpit,
  engine, wheel, underbody + chassis, lamps, mirrors, windscreen); /workshop
  brand panel shows them via the same UI loop; MB/MAN kits unchanged.
- Tests: vehicle_parts suite extended (coil count, cylinder connectivity,
  projector rings, mirror parts, seals, stalks, kit lengths); 19/19 node
  suites PASS; C++ 275/275 (incl. PR #56 additions); certifications green
  (Scania/MAN hashes unchanged; MB hash reflects PR #56's Tourismo data
  update by the parallel session).

### 2026-12-04 — Slice 7: MAN engineering set (parts manufacturing)

User direction: continue with the next parts — after the Scania set, the MAN
chassis, lamps, dashboard/steering, mirrors and windscreen.

- **Chassis** `buildManChassis`: C-channel ladder rails + 7 crossmembers;
  front axle as the classic **MAN rigid I-beam** on radius arms + link arms
  (kingpin knuckles, hubs, discs + calipers) — deliberately distinct from
  the Scania's independent suspension; **drag link + trapeze tie rod**
  steering; drive axle (diff bowl, tubes, discs, 4 air bellows on trailing
  arms, driveshaft stub); **steered tag axle** (beam + trailing arms +
  discs) per 6x2*4; air lines along both rails — 57 bounded meshes.
- **Lamps** `buildManLampModule`: the full-LED R08 headlamp as a close-up
  part — angular casing, **LED lens segment array** (vs Scania's xenon
  projectors), DRL brow, amber indicator, **heat-sink fins**, lugs.
- **Mirrors** `buildManMirrors`: straight angular arms from the window line,
  main + wide-angle glass stacked, LED strip — wired into the /drive MAN
  body (replaces generic mirror boxes for man_lions_coach).
- **Windscreens** `buildManWindscreen`: the divided two-piece screen module
  (lighter tint panes per the MAN references, division beam, seals, header).
- **Cockpit/steering** `buildManCockpit` extended: steering column, indicator
  stalk, **TipMatic W/T selector lever** with knob (vs Scania's Opticruise).
- **Kit**: MAN brand showroom grows 5 → **9 items** (chassis, lamps,
  mirrors, windscreen join the base five); both Scania and MAN now at 9,
  MB at 5 pending its slice.
- Tests: vehicle_parts suite extended (kingpins, beam axle, heat-sink fins,
  mirror parts, seals, TipMatic knob, kit lengths); 19/19 node suites PASS;
  C++ 275/275; certifications green with hashes unchanged (2bc8b…/06ff8…/
  3c4295…).

### 2026-12-04 — Slice 8: Mercedes engineering set (trilogy complete)

User direction: continue — the next parts after the MAN set complete the
three-brand engineering programme.

- **Chassis** `buildMercedesChassis`: ladder rails + crossmembers on the
  real **6.090 m wheelbase** (shared with PR #56's tourismoAxlePositions
  study — front L/2−2.890); rigid front beam on **full-air suspension**
  (bellows directly above the beam, radius arms, ARB + drop links); drive
  axle with diff bowl, tubes, discs, **four bellows**; **NO tag axle** —
  the 2-axle Tourismo, visibly different from the 6x2*4 Scania/MAN sets;
  servo steering with drag link + tie rod; air lines along both rails —
  50 bounded meshes.
- **Lamps**: the slice-2 `buildHeadlampModule` (twin projectors in
  **chrome bezel rings**, DRL strip) now also serves as the MB brand kit's
  lamp item — chrome bezels vs Scania's ringed xenons vs MAN's LED array.
- **Mirrors** `buildMercedesMirrors`: **low-mounted** arms rising from the
  front mask (vs Scania high-mount / MAN window-line), stem + blade +
  large housing, main + wide-angle, LED strip — wired into the /drive MB
  body.
- **Windscreens** `buildMercedesWindscreen`: the **SINGLE-piece curved
  screen** (one pane, deep sun band, wiper park shelf, seals) — the brand
  counterpoint to the divided two-piece Scania/MAN panes.
- **Cockpit/steering** `buildCockpit` extended: steering column, two
  stalks, **GO 250-8 automatic selector lever** with shift buttons.
- **Kit**: Mercedes brand showroom grows 5 → **9 items** — all three
  brands now carry the complete 9-part engineering set (fascia, cockpit,
  engine, wheel, underbody + chassis, lamps, mirrors, windscreen).
- Tests: vehicle_parts suite extended (bellows counts, wheelbase constants,
  chrome bezels, mirror arms, single-pane screen, stalks, kit lengths);
  19/19 node suites PASS; C++ unchanged (275/275, certs green) — no sim or
  data changes this slice.

### 2026-12-04 — Slice 9: interior systems (door hardware, lighting, screens)

User direction: continue with the next parts — the saloon subsystems after
the three brand sets completed the exterior/engineering trilogy.

- **Door assembly** `buildDoorAssembly` (upgrades the showroom's simple
  plug door into the full hardware): surround jambs + header with frame
  seals, plug leaf (lower panel, glazed upper, mid rail, chrome grab bar),
  **leaf seal loop** (4 rubber strips), top guide rail, **rocker arm +
  electric motor + gearbox** drive, door ECU + conduit, amber status light,
  emergency release handle.
- **Interior lighting kit** `buildInteriorLightingKit`: twin ceiling light
  lines (channel rail + LED strip + translucent diffuser), **per-row reading
  lights** both sides (~10 rows × 2), driver dome, entrance step lamp.
- **Passenger screens** `buildPassengerScreens`: three drop-down ceiling
  monitors — bracket stem, housing, tilted face, IR audio pod each.
- **Wiring**: the Parts showroom kit grows 8 → **10 items** (hall re-gridded
  4×3 in engineer_yard.js, long parts rotated to fit plinth depth); the
  display coaches now carry the lighting kit + screens **inside the glass
  band** — interiors read through the windows.
- Tests: seal/motor/diffuser/pod/screen counts, display-coach interior
  presence, kit length 10, yard plinth budget 10; 19/19 node suites PASS;
  C++ untouched (275/275, certs green — no sim or data changes).

### 2026-12-04 — Slice 10: rendering realism pass (plan phase A)

User discussion: which framework for UI + manufacturing realism. Decision
recorded — realism comes from (1) rendering inside THREE (env-lit PBR,
ACES, shadows), (2) UI modularization + TS/Preact panels next, (3) process
depth (FSM line, torque/QC data), with WebGPU/glTF/Rapier later. R3F full
port rejected (fights the builder pattern). Phase A executed this slice:

- **Renderer** (`init3d`): ACES filmic tone mapping (exposure 1.12),
  sRGB output (legacy `outputEncoding` with colorSpace fallback for the
  vendored transition-era THREE), PCFSoftShadowMap enabled unless
  `graphics=low`.
- **Image-based lighting**: procedural sky/ground equirect canvas (warm sun
  blob + cool fill — zero external assets, offline constraint kept) run
  through `PMREMGenerator.fromEquirectangular` → `scene.environment`. All
  PBR materials gain real reflections.
- **Soft shadows**: sun gets a 2048² PCF frustum (±95 m, near 40 / far 420,
  bias −0.0006, normalBias 0.025); `AuraSolarLighting.applySun` already
  walks the target along the player, and the two stylized night branches
  now do the same — shadows stay centred on the player at every hour.
  `enableWorldShadows()` (one traverse after `buildWorld`) tags opaque
  meshes cast+receive; transparent glass only receives so windows stay
  bright.
- **Materials** (`makeMaterials`): envMapIntensity per surface (chrome 0.9,
  glass/darkGlass 1.0, paint 0.55 … tyre/rubber 0.05 matte); paint
  roughness 0.34→0.30, chrome 0.14→0.10. All 24 keys unchanged — every
  existing builder benefits with zero geometry edits.
- Tests: material key count + builders verified under node; client scripts
  `node --check` OK; 19/19 node suites PASS; C++ untouched (275/275, certs
  green). Preview rebuilt and serving the new pipeline (ACES/PMREM/shadow
  hooks live on / and /vehicle-parts.js).

### 2026-12-04 — Slice 11: UI phase B1 (AuraUI seam) + UI_ARCHITECTURE doc

User direction: continue (phase B of the agreed realism plan), then doc
changes.

- **tools/ui.js** (new, served at /ui.js): dependency-free UI primitives in
  the house IIFE-attach + CommonJS pattern — `createStore` (frozen patch
  semantics, subscribe/unsubscribe), `createPanelToggler` (exactly-one-open,
  aria-expanded sync, buttons wired), `renderKitList` (button per kit item,
  onPick receives the item). This is the stable seam phase B2 (TS+Preact)
  will sit behind.
- **Workshop rewired**: engineer_yard.html loads /ui.js; inline showPanel
  replaced by the toggler (call sites unchanged), showroom plinth list and
  brand-showcase row now render through renderKitList with their existing
  focus/caption/photo callbacks. Behaviour identical, less inline code.
- **Route**: web_preview.cpp gains /ui.js (tools/ui.js, application/
  javascript) beside the other module routes — C++ rebuilt, ctest 2/2,
  aura_tests 275/0, cert hash unchanged (06ff81fe).
- **Tests**: tests/ui_tests.js (store semantics incl. immutability +
  unsubscribe, aria behaviour, kit list, null safety) against a minimal DOM
  stub; 20/20 node suites PASS.
- **Docs**: docs/UI_ARCHITECTURE.md written — the recorded realism decision
  (A done, B in progress, C planned, backlog), current UI inventory,
  AuraUI API + conventions, testing pattern, routes, B2 plan (npm/Vite/TS/
  Preact behind the seam, HUD first target, run_preview + CI integration).

### 2026-12-04 — Slice 12: UI phase B2a (npm/Vite/TS/Preact toolchain + Part Inspector)

User direction: continue with the flow (the plan's phase B2).

- **Toolchain**: package.json (preact + vite + typescript) with lockfile
  committed; node_modules ignored. `npm run build` → Vite lib IIFE bundle →
  tools/ui/dist/ui-bundle.js (14.7 kB, window.AuraUIPreact); `npm run
  typecheck` → strict tsc. The bundle is COMMITTED so the server route works
  without npm; CI builds it and `git diff --exit-code tools/ui/dist` keeps
  it honest; run_preview.py rebuilds when sources are newer and falls back
  to the committed bundle on failure (boot never breaks over the UI).
- **First typed panel — Part Inspector** (tools/ui/src/inspector.tsx):
  data-sheet panel for picked parts (label, source, caption, reference
  photo, part ID, built-mesh count, manufacture/QC lines with a Phase C
  placeholder). Additive only — workshop guards on window.AuraUIPreact, so
  without the bundle every legacy panel is unchanged. Both kit lists feed
  it; yard plinths now record meshCount.
- **Server**: /ui-bundle.js route (C++ rebuilt: aura_tests 275/0, ctest
  green, Scania cert hash unchanged 06ff81fe).
- **Workshop**: inspector panel section + "Part data" menu button via the
  B1 toggler (3 pairs now); stale "eight real parts" string fixed to ten.
- **Tests**: tests/ui_bundle_tests.js (toolchain files, committed bundle
  integrity, inspector wiring, route, boot fallback); 21/21 node suites
  PASS; preview smoke: /workshop carries inspector markup, /ui-bundle.js
  200.

### 2026-12-04 — Slice 13: parts polish (textures + curved detail) + shared CSS

User direction: polish all parts with references for more realism now that
the toolchain exists; CSS for enhanced styling confirmed useful (panels/HUD
around the canvas).

- **Procedural texture maps** (makeMaterials, browser-only with silent node
  degradation — no external assets, offline constraint kept): brushed-metal
  roughness (engineAlu + alloy), seat fabric weave (seatFabric), tyre
  circumferential tread bands (tyre), grille slats (grilleDark).
- **Curved/finer geometry**: wheel rim dish step + 10 hex wheel nuts
  (stud detail visible in the pit); Scania lamp gets a curved glass lens
  cover over the projector array; MAN LED segments get convex emitter
  dots (3).
- **Shared stylesheet** `tools/ui/ui.css` (served at /ui.css, linked by the
  workshop after its inline styles): design tokens (--af-*), frosted panel
  chrome with backdrop blur over the 3D canvas, always-visible
  :focus-visible outlines, step-state colours via tokens, inspector
  data-sheet styling, prefers-reduced-motion respected, zero external
  assets.
- Tests: browser-parity texture test (document stub → maps attached; bare
  node → plain materials), wheel-nut count, LED dots; ui_bundle_tests grew
  stylesheet checks (tokens, balanced braces, no external url(), route +
  link tag). 21/21 node suites PASS; C++ rebuilt for the /ui.css route —
  275/0, ctest green, cert hash unchanged (06ff81fe). Boot verified end-to-end
  incl. npm ci + bundle rebuild after snapshot restore.

### 2026-12-04 — Slice 14: UI phase B2b first migration (typed StepList)

User direction: continue the flow (B2b after B2a).

- **tools/ui/src/steps.tsx** (new): typed `StepList` component —
  `mountStepList(container, onPick)` returns `{setSteps, scrollToStep}`;
  rows carry done/next/gated states with ✓/▶/· markers, keyboard-free
  (native buttons), same `.step` CSS classes as the legacy rows.
- **Workshop migration (strangler pattern)**: the 22 production-step rows
  now render through the typed component; `update()` pushes StepView[]
  snapshots; `pickStep` keeps the legacy gate logic (run/isDone/evidence/
  focus) untouched; `chooseProd` scrolls via the bridge. The original
  inline loop is retained as an explicit no-bundle fallback (test-covered).
- Bundle rebuilt (15.6 kB) — mountStepList exported; strict tsc clean.
- Tests: ui_bundle_tests grew StepList wiring checks (bridge call, snapshot
  push, fallback loop, bundle export); 21/21 node suites PASS. No C++
  changes (route unchanged); preview smoke: fresh bundle served, bridge +
  fallback present on /workshop.

### 2026-12-04 — Slice 15: UI phase B2b part 2 (typed TelemetryPod on /drive)

User direction: continue the flow.

- **tools/ui/src/hud.tsx** (new): typed TelemetryPod — speed, gear (+colour
  state), rpm fill %, rpm text, fuel, balance. mountTelemetryPod(container)
  → {setHud}; re-renders only when a displayed value changes (60 Hz-safe
  change detection).
- **Drive page migration (strangler)**: #hudPod's telemetry blocks wrapped
  in a #podMain mount target — #paxBar and #hudFlags stay legacy inside the
  pod. updateHud() pushes an immutable snapshot through window._hudTelemetry
  when the bundle is present; the direct-write path (identical values) is
  retained as the explicit no-bundle fallback. The drive page now loads
  /ui-bundle.js.
- Bundle rebuilt (16.9 kB, mountTelemetryPod exported); strict tsc clean
  (fixed an unused-import error the strict build caught).
- Tests: ui_bundle_tests grew HUD migration checks (script tag, podMain
  target, bridge push, legacy fallback, paxBar untouched, bundle export);
  21/21 node suites PASS. No C++ changes. Preview smoke: drive page serves
  bundle+target+bridge; state 200.

### 2026-12-04 — Slice 16: fix — city buildings clipped white under the new pipeline

User report: "the buildings are clipped white."

Root cause: the Phase A PMREM scene.environment applies to EVERY
MeshStandardMaterial (default envMapIntensity 1.0) — the city facades/roofs/
roads were tuned for sun+hemi only, so light-beige facades received a full
sky of extra light and blew out under ACES + exposure 1.12.

Fix:
- Parts materials are tagged `userData.envTuned` in makeMaterials (their
  per-surface envMapIntensity values are authoritative and untouched).
- `enableWorldShadows()` (the post-buildWorld material pass) now also caps
  every untagged standard material at envMapIntensity 0.18 — facades keep
  their sunlit look, reflections stay subtle on concrete/asphalt.
- Tone-mapping exposure 1.12 → 1.04 (keeps the ACES film look, removes the
  last of the highlight push).

Tests: parts tagged envTuned asserted; drive-page env cap + exposure
asserted; 21/21 node suites PASS. Client-only change — no C++ rebuild, cert
hashes unchanged. Live: / serves the cap + new exposure; /state 200.

### 2026-12-04 — Slice 17: phase C slice 1 (line FSM + per-step torque/QC spec sheets)

User direction: continue to the next (phase C) and open the preview.

- **tools/line_fsm.js** (new, /line-fsm.js, house dual-export): declarative
  derivation of the per-step PHASE — passed / rejected / awaiting_garage /
  awaiting_evidence / ready / locked — from the authoritative session state
  (garage ready, evidence, next index, rejections). The run logic is NOT
  duplicated; the FSM explains WHY a step is gated. Shared marker/class map
  (✓ × ▶ ·).
- **data/manufacturing/step_specs.json** (new, /step-specs.json): all 22
  production steps carry torque rows (rail M20 450 Nm, wheel nuts M22
  600 Nm star pattern, marriage mounts 210 Nm, hub nut 650 Nm + 30 deg…),
  QC gates and tools, with the illustrative-values disclaimer baked in.
- **StepSpec panel** (tools/ui/src/stepspec.tsx): typed data sheet in the
  inspector panel; picking any production step opens its torque/QC/tool
  sheet — the inspector's "QC evidence lands in Phase C" placeholder is now
  real.
- **StepList phases**: the typed StepList renders the FSM phase (× markers
  on plant-rejected steps; .step.rejected token styling in ui.css).
- Tests: tests/linefsm_tests.js (phase rules incl. done-beats-rejection,
  markers, 22-sheet completeness); ui_bundle_tests wiring checks; 22/22
  node suites PASS; bundle 18.3 kB, strict tsc clean; C++ rebuilt for the
  two new routes — 275/0, ctest green, cert hash unchanged (06ff81fe).
- Preview open and smoke-tested: /step-specs.json serves 22 sheets,
  /line-fsm.js 200, workshop carries the FSM wiring, /state 200.

### 2026-12-04 — Slice 18: phase C slice 2 (rework loops + per-step evidence history)

User direction: continue.

- **Session history** (engineer_yard.js production session):
  recordAttempt(i, ok, log) / history(i) / reworks() — every build attempt
  per step recorded with incrementing attempt number, ok flag, plant log
  and timestamp; reset() clears it. The deterministic gate logic is
  untouched — history observes, never overrides.
- **Rework loop** (workshop pickStep): when the plant rejected or did not
  evaluate the CURRENT step (sequence blocks stay "Gate closed"), the pick
  records the failed attempt, shows "Rework: correcting per spec sheet…"
  and re-requests the plant evidence (/manufacturing.json). The step
  unlocks only if the fresh gate report passes; otherwise the QC list on
  the spec sheet is the work order. One piece at a time — gates stay gates.
- **Rework history in the spec sheet** (stepspec.tsx): attempts render
  under the torque/QC/tool sheet (#n — passed/rejected · log) with ok/fail
  token styling (.attempt.ok/.attempt.fail, red-bordered .reworkHist).
- Tests: session history suite in engineer_yard_tests (numbers, flags,
  rework count, reset clearing); ui_bundle_tests rework wiring (guard on
  nextIndex, plant re-request, history flow); 22/22 node suites PASS;
  bundle 18.8 kB, strict tsc clean; C++ 275/0 (rebuilt, no route changes);
  cert hash unchanged (06ff81fe). Preview live with all wiring served.

### 2026-12-04 — Slice 19: pull (PR #78 Thika expansion) + B2b remainder (typed HudActions strip)

User direction: pull changes, continue.

- **Pulled** to origin/main 2e7ca23 via clean reset (zero local commits):
  the parallel session's PR #78 — Thika Road expansion (thika_mwiki/
  junctions/side/concepts/enhancement + tests + routes), terrain work,
  facade polish additions to ui.css, vehicle_parts/web_preview changes.
  Regenerated data/generated via the boot chain; all layers from slices
  10-18 intact after the merge (pod/FSM/spec/step wiring verified).
  23/23 node suites PASS (incl. the new Thika suites), C++ 275/0, certs
  2bc8bdde/06ff81fe/3c4295ad unchanged.
- **B2b remainder**: the four top-left quick buttons (ignition, mode,
  camera, x-ray) migrate to the typed HudActions strip
  (tools/ui/src/actions.tsx, mountHudActions -> {setActions}). The page
  wraps them in #quickMain (vehQuickBadge stays legacy), mounts at boot
  with callbacks that call the SAME handlers (act('engine_toggle')/
  camCycle/xrayToggle — shared functions now), and updateHud pushes an
  ActionsSnapshot (change-detected like the pod). Panel-side controls
  (engIgnTxt/btnEngineIgn/apBtnTxt) stay direct-write; the legacy
  listeners remain as the explicit no-bundle fallback.
- Bundle 20.6 kB, strict tsc clean; 23/23 node suites PASS (wiring checks
  added: target, boot mount, callback identity, guarded fallback, badge
  placement); C++ 275/0 (no route changes); preview live — new bundle
  served, Thika routes 200, state 200.

### 2026-12-04 — Slice 20: B2b remainder complete (typed PaxStrip)

User direction: continue, open preview.

- **tools/ui/src/pax.tsx** (new): typed PaxStrip — passenger count +
  state text mounted INSIDE #paxBar. The container stays legacy: its
  click listener (door toggle, Q/E side-aware) keeps working via
  bubbling, and updateHud keeps the visibility + boarding/alighting/
  doors-prompt logic, pushing a PaxSnapshot {countText, stateText}
  through the bridge (change-detected). Static HTML remains the
  no-bundle fallback (else-branch preserved verbatim).
- Bundle 21.4 kB, strict tsc clean; wiring checks added (mount target,
  bridge push, doors prompt preserved, bubbling listener retained);
  23/23 node suites PASS (Thika suites green after the boot regenerated
  data/generated on this branch); C++ 275/0; cert hash unchanged
  (06ff81fe). Preview open: /, /ui-bundle.js (21,424 b), /state 200.
- B2b migration status: TelemetryPod + HudActions + PaxStrip done;
  remaining legacy chrome: command-menu drawer + hudFlags (queued).

### 2026-12-07 — Physics slice: wear & fade mechanics (Phase 8)

User direction: work on the physics and mechanics, polish with the
provided tooling, enhance vehicles/systems.

- **New pure module `src/aura/sim/wear_model.{hpp,cpp}`**: energy-based,
  deterministic degradation shared by the planar integrator and the 6-DOF
  chassis — (1) tire tread wear (slip work + loaded rolling distance,
  Archard-style) fading grip to 0.82 at worn-out, (2) brake pad wear from
  friction work degrading torque to 0.75, (3) brake disc temperature with
  free + speed-proportional convection and a 320–620 °C fade window down
  to 0.55 bite, (4) engine wear from stress-weighted operating time
  (governor-pinned + deep lugging) derating torque to 0.70. All rates are
  data (`WearParams`, optional `wear` object in vehicle JSON, validated).
- **Wiring**: `stepVehicle` (grip into the tire μ chain incl. the wheel
  substeps, fade/wear into brake demand before the ABS grip cap, engine
  derate into drive torque, accumulators in-step) and `stepChassis6dof`
  (same hooks per axle/wheel incl. crash-damage interplay); `WearState`
  rides in `VehicleState`/`Chassis6dofState` and **`vehicleStateHash()`**
  (determinism covers wear). Combo tractors inherit it via `stepVehicle`.
- **Observability**: telemetry CSV columns `brakeTempF_C/R`, `padWearF/R`,
  `tireWearF/R`, `engWear`; `tools/plot_run.py` polished to overlay disc
  temperatures and emit a second `*_wear.png` figure when the columns
  exist (verified: sawtooth disc heat 170→500 °C over 6 stops, stepped
  wear accumulation).
- **CLI `wear` scenario** (CI smoke-added): 6 stops from 80 km/h fade
  (discs 172→504 °C, fade 1.00→0.72, stop distance +7.2% — fade only
  bites once torque demand falls under the grip cap, as physically
  expected), 12 s TC-off wheelspin scrub (rear tread wear ≫ front),
  120 s full-power vs light-load engine wear ordering. PASS bounds.
- Tests: **293/293** (9 new in `tests/wear_tests.cpp`: view-function
  bounds/monotonicity, energy-driven increments, engine stress ordering,
  disc heat/cool cycles, fade lengthens repeated hard stops but NOT gentle
  ones, wheelspin scrub, determinism + hash, JSON schema round-trip +
  rejection).
