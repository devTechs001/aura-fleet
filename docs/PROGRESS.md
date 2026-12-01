# Aura Fleet — Progress & Roadmap

_Living document: what is DONE, what is IN FLIGHT, and the NEXT STEPS.
Mirrors `docs/ROADMAP.md` (phase-by-phase detail) — this file is the
executive summary._

## Progress so far (all merged to main through PR #16, plus this branch)

### Simulation core (Phases 0–6)
- Planar truck/coach physics at 1 kHz fixed-step: tire model, thermal +
  blowouts, ABS/TC, drivetrain, 6-DoF chassis, combo vehicles, telemetry,
  replay, determinism (hash-verified).

### Presentation (Godot + web)
- GDExtension shim (`engine/godot`), headless C++ test rig (159 tests),
  **3D web client** (`tools/web_preview3d.html` — the playable build) and
  a top-down Godot demo (`demo/`).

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
