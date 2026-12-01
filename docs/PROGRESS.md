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

## Next steps (ordered)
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
