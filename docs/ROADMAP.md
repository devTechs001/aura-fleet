> Historical phase record: the pre-Nairobi fictional worlds, top-down Godot demo
> and their launchers are now removed. Current runtime and retained shared
> systems: [legacy removal audit](LEGACY_WORLD_REMOVAL.md).

# AuraFleet 3D — Technical Roadmap

**Principle: bottom-up.** Each phase delivers a runnable, tested artifact; nothing is built on an unproven layer. Exit criteria are objective.

---

## Phase 0 — Foundation & Vehicle Physics v1 ✅ **(this commit)**

**Delivered:**
- [x] L0 core: math (Vec3/Quat), deterministic fixed-step clock, arena, logging, hash/replay, mini test framework
- [x] L2 sim: Pacejka+Kamm tire model with load sensitivity, tire thermal/pressure with blow-outs, torque-curve drivetrain with anti-flap auto gearbox, ABS/TC with feed-forward grip caps, planar vehicle integrator with load transfer and blow-out asymmetry
- [x] Headless CLI: `accel` `brake` `stepsteer` `blowout` `traction` `coach` `tire-curve` `determinism`
- [x] 30 unit tests green; CI (GitHub Actions) runs build + tests + determinism
- [x] Python tuning tools + plots (`docs/assets/`)
- [x] Research → stack decision docs

**Exit criteria met:** 0–100 km/h 35.5 s / 80 km/h stop 35.7 m / blow-out drift 0.86 m / TC slip contained / bit-identical replay hash match.

**Effort reference:** ~1 focused week for 1 engineer.

## Phase 1 — Runtime Services (L1) ✅ **(this commit)**

- [x] ECS-lite (generational entity handles, sparse-set storage, `each<T>()` iteration)
- [x] Deferred event bus + input recorder / replay schedules (JSON round-trip)
- [x] Data-driven vehicle definitions (schema-validated JSON → `VehicleParams`): rigid truck + coach mirror the C++ presets exactly; **Journey-class midibus added as a data-only roster entry** (no C++ changes)
- [x] Config/asset path resolution (`AURA_DATA_DIR` → build-time root → `./data`); scene assembly from JSON (`data/scenes/`) spawning entities, systems, CSV telemetry

**Exit criteria met:** vehicles instantiated purely from data files (`aura_sim_cli drive`); scripted session recorded → serialized → reloaded → replayed **bit-identically** (`aura_sim_cli replay-check`, hashes match per vehicle). 41/41 tests green.

## Phase 2 — Jolt Integration ✅ **(this commit)**

- [x] Vendor **Jolt 5.7.0** (`third_party/Jolt/`, static minimal build: FMADD off for determinism, no renderer/profiler/object-stream)
- [x] Jolt world services (`sim::jolt`): static terrain strips built from rotated-box patches, deterministic downward raycasts, per-patch surface μ via body user-data
- [x] Terrain-coupled vehicle: raycast slope + per-axle μ feed AuraSim (slope-projected gravity, grade-aware **static load shift** — climbing unloads the front axle)
- [x] Drivetrain additions: **hydraulic retarder** (GDD heavy-truck feature) + AMT **engine-brake hill mode** (coasting downhill downshifts into the braking band) + overspeed protection downshift
- [x] Headless `grade` scenario (flat → 6% climb → plateau → 6% descent → runout) with exit bounds enforced in CI
- Deferred to Phase 3 (planned, roadmap wording updated): dynamic 6-DOF chassis body — Phase 2 keeps the proven planar integrator as the dynamics authority and uses Jolt as the *world/geometry authority*

**Exit criteria met:** truck climbs 6% (min **58 km/h** under full power, no bog-down); descends at **57.6 km/h** terminal on engine brake alone, **45.6 km/h** with the retarder (−12 km/h); no runaway (peak 64.4 km/h). 49/49 tests green.

## Phase 3 — Heavy Vehicle Fidelity · ~3–4 weeks

- [x] **Dynamic 6-DOF chassis body on Jolt** (deferred from Phase 2): chassis state moves into a Jolt rigid body; AuraSim tire forces applied at wheel contact points. Brake/step-steer/steady-corner probes pass; tilt-table rollover threshold **0.54 g** (lift 0.39 g) — inside the published 0.45–0.55 g band (±15%) for laden single-unit trucks
- [x] Per-wheel tires, kinematic suspension (camber/toe), anti-roll bars
- [x] Tractor-trailer articulation via fifth-wheel constraint; **jackknife emerges** at the grip limit (limit-cornering spin, edge-counted events; brake-induced jackknife awaits the longitudinal hitch force — see ARCHITECTURE §8 v1 approximations). Rollover needs the 6-DOF chassis above.
- [x] 8×4 / 6×2 axle configurations + differential lock: one generalized engine (per-axle layout, 4–8 wheels); static loads match the affine closed-form solution within 0.5% for all layouts; locked driven axles integrate as one rigid spin body — on a 0.15/0.60 μ-split with TC off the lock pulls **2.4×** the open-diff distance (`aura_sim_cli axles`). (**Reverse gear done** earlier: engagement, governed launches incl. TC slip-direction handling, engine-brake sign fix; `aura_sim_cli combo` demonstrates the full tour)
- [x] GDD roster v1 as data: 3-axle sleeper cab (`sleeper_tractor.json`), rigid truck, coach, midibus — all four validate through the loader
- [x] Damage model v1: crash impulses → component damage → handling effects — closing-speed severity + front/side/rear classification; front crumple hits the engine/cooling/steering, rear hits structure/brakes; derates feed back into torque, steering lock + pull, spring rates and brake torque; 30 km/h wall crash leaves the truck at half the healthy drive-away speed (`aura_sim_cli crash`)
**Exit (partial, articulation + chassis slices):** articulation tracks kinematics ±20% in moderate corners, off-tracking positive and steer-scaled, jackknife emerges under grip-limit steer, reverse instability grows ~3× per doubling of reversed distance. 6-DOF chassis: static settle matches wheel loads ±2%, ABS stop 12.3 m from 50 km/h with 0.32° dive, steady steer stable with sane load transfer, tilt-table rollover threshold inside the published band. Rollover exit criterion (threshold matches published truck data ±15%) **met**. 6×2/8×4 settle within 0.5% of the closed-form static solution; diff lock earns its keep on TC-off μ-split; damage model maps wall impacts to components with location-correct effects (front crash 12.3→17.3 m brake-stop growth only when the derate binds). 71/71 tests green.

## Phase 4 — World Data & Traffic (L3) · ~3 weeks

- [ ] Road spline network editor (or DCC exporter) → lane graph + surface μ + speed limits
- [ ] Terrain streaming tiles; city block prototype, village, forest trail, highway segment (GDD §4)
- [ ] Traffic AI: lane following, intersections, hazard reactions (GDD "living world")
- [ ] Weather system → `muSurface` + visibility modifiers
**Exit:** 5 km loop with all four biome types; AI traffic obeys lights; rain changes braking distances (test bound).

## Phase 5 — Presentation Gate · ~1 week spike + decision

- [x] Spike A: AuraCore/AuraSim as **UE5 plugin** (scaffold: `engine/ue5/` — uplugin + Build.cs + `UAuraSimLoopComponent` wrapping the same pure bridge core; UE SDK is Epic-locked, not installable in this sandbox — compile-verification is one command in a UE environment, see `engine/ue5/README.md`)
- [x] Spike B: same libs as **Godot 4.6 GDExtension** — **built and linked** (1.0 MB `.so` exporting `aura_extension_init`, GDExtension 4.6 ABI) around the pure `SimLoopBridge` core; bridge proven headless (drives the real Phase-4 data files, bit-deterministic, in the test suite)
- [x] Measure: godot-cpp cold build 463 s (4 vCPU) / dev iteration **2.3 s** / artifact 1.05 MB + 1.6 MB sim libs / CI FOSS + cacheable vs UE5 Epic-locked install / MIT $0 vs 5% royalty > $1M — full table in `docs/research/presentation_gate_adr.md`
- [x] **Decision gate** → ADR 002: **Godot 4.6 GDExtension is the Phase-6 shell**; UE5 track retained compile-ready for one quarter
**Exit:** written ADR with measurements ✓; chosen shell runs the Phase-4 loop with our physics (compiled + linked through the extension; bridge verified headless — first on-screen render is Phase 6, the editor binary is not fetchable from this sandbox).

## Phase 6 — Vertical Slice · ~6–8 weeks ✅ **(this commit — sim + shell slice; on-screen playtest runs on a real Godot 4.6 install)**

- [x] Interactive cockpit v1 (sim-side, first-class): doors/windows with slew limits and ajar interlocks (door-ajar blocks throttle), wipers 0–3 with auto-from-rain bands + manual override, lights, handbrake (parking-brake brake floor + throttle cap), dashboard v1 (speed/rpm/gear/fuel/door-ajar/lights/handbrake/blowouts/engine warning)
- [x] One delivery job end-to-end (`JobSystem`): depot load (hold 2.5 s at |u| < 0.6) → haul with the armed rain hazard (μ −35%, ramps over 20 s post-load) → parking-bay trigger (≤6 m off centerline, hold 3 s) → pay; fuel burn (idle + crank-power proxy, calibrated ~28 L/100 km), fuel/wash/garage zone loop points with charges
- [x] Audio v1 from sim state: firing Hz (rpm/60·3), engine load, skid gain (slip energy), wind gain (windows × speed), wiper cadence — all exposed through the bridge
- [x] FFB v1: rack torque (−220·steer·min(|u|/22, 1.6) − 55·yaw rate, clamp ±12 N·m, clipped flag) — exposed through the bridge
- [x] Godot 4.6 GDExtension shell: bridge v2 (player vehicle + cockpit + job + dashboard/audio/FFB/geometry getters), shim class `AuraSimLoop` (40+ bound methods), historical top-down demo (now removed; shared adapter and bridge tests retained)
- [x] **Physics hardening surfaced by the slice:** auto-shift decisions moved to road-referenced rpm (wheel-slip-inflated rpm cascaded phantom upshifts — the truck lugged at idle in 6th at 3 m/s and 60 s to 42 km/h); wheel spin DOF made stable at any dt (backward-Euler tire coupling + ≤2 ms substepping — explicit Euler limit-cycled ±15 m/s and rectified into reverse creep); bridge one-shot inputs consumed per frame instead of per 1 kHz substep (the player was fed zero throttle on 59/60 ticks)
**Exit:** a stranger plays 30 minutes without docs and asks to play again — the old demo was subsequently removed during the Nairobi-only runtime cleanup; the editor binary is not fetchable from this sandbox, so the playtest happens on the user's machine while the whole slice is headless-verified (86/86 tests incl. the shell's exact call sequence).

## Phase 7 — Bodies, Garages & World Fidelity · ~6 weeks

Real body work and a world that looks/feels/sounds physical — sim-side state
first (headless-tested), shell rendering second. Research:
`docs/research/body_world_fidelity_notes.md`.

- [x] **7.1 Vehicle bodies v1 (sim-side)**: openable parts — hood (0.25/s
  slew), boot (0.40/s), fuel flap, battery cover — latch/edge protocol like
  the cockpit; hood-open + dirt add **real aerodynamic drag** (CdA
  multiplier, measured in tests); body dirt accumulates per meter (dust dry,
  mud in rain) and the **wash zone de-muds the body**; data-driven paint
  (name/RGB/metallic/roughness) in the vehicle JSON (`body.paint`), parsed +
  validated by the vehicle-def loader, exposed through the bridge/shim
- [x] **7.2 Engine bay & garage mechanic sessions**: six serviceable parts
  (oil, coolant, brake fluid, air filter, belt, battery) with condition 0–1;
  wear driven by distance/rpm/**dust intake** (filter breathes what the body
  collects); neglected bay → power derate (≤15%, deterministic); garage
  trigger now runs a **real mechanic session** — requires the hood open,
  repairs worst-part-first with per-part cost + real durations, live
  progress on the dashboard/HUD; `SERVICE DUE` lamp; *fixed a latent Phase-6
  data bug: the garage zone sat past lane 2's end (600 m) and could never
  trigger — moved to s 420–480*
- [x] **7.3 Road surfaces v2 + bridges**: per-lane `surface` tags (asphalt /
  sett / gravel / dirt / mud) with the measured tables (asphalt Crr 0.010,
  gravel 0.022 μ 0.60, dirt 0.05, mud μ 0.35; wet factors per surface);
  `effectiveSurface()` blends rain continuously and **flips dirt to mud**
  above rain 0.35; effects reach the physics through the existing paths
  (`muAxle` + new `rollResistScale` in VehicleState — nothing hard-coded);
  AI and the player both pick surfaces up; **dust/spray feedback** for
  particles/audio (dry gravel dust 0.85, wet asphalt spray 0.70);
  **bridges as road-graph elements** (world JSON `bridges` array): rail
  containment on spans (lateral clamp at railOffset − half truck width,
  graze speed scrub, edge-counted rail-hit events), deck + rail polylines
  exposed for the shell; the demo colors roads by surface and renders the
  two loop bridges (Creek/River) with rails
- [x] **7.4 Environment**: `environment` section in world JSON — forest
  clusters along lanes (deterministic golden-ratio placement, no RNG; same
  JSON → same world, verified) + explicit landmark trees + rivers as width
  polylines; **trees are solid** (trunk-disc collision: push-out + velocity
  reflection with restitution, edge-counted hits); **rivers flood the
  contact patch** (grip 0.25 + deep drag, edge-counted entries) but **the
  bridge decks carry the lane over them** (deck suppression within its
  lateral extent); off-lane ground is **Grass** (measured field Crr 0.12,
  μ 0.55 — off-road is punishing); demo draws grass/rivers/trees; shell
  water rendering (SSR / gd_planar_reflections) noted for the 3D slice
- [x] **7.5 Day/night + road lights**: deterministic time-of-day model
  (`world::daylight` — 600 s real per 24 h cycle, sinusoidal sun arc, dawn/
  day/dusk/night color bands lerped smoothly); **darkness** flows into the
  Weather struct → **auto headlights** (cockpit `lightsAuto` default on,
  manual switch still overrides, effective lamp state on the dashboard),
  **AI night speed trade** (−10% target speed at full darkness), and
  **visibility** (rain + night, floor 0.2 — HUD/shell fog input);
  **streetlights** generated deterministically on city (sett) lanes in a
  45 m alternating grid (31 on the loop), ON below darkness 0.35; the
  demo renders the clock (DAY/DUSK/NIGHT), a sky-tinted darkness overlay,
  a headlight cone and streetlight glows; wet-road sheen (shell: low-
  roughness + SSR) belongs to the 3D slice. *Fixed a latent out-of-bounds:
  lane ids skip (10, 11) but sampleLane indexes the vector — environment
  lookups now iterate by index.*
- [x] **7.6 Audio flavours v2**: layered, physics-driven mix — engine
  firing **cylinder-aware** (rpm/60·cyl/2), harmonic bank (fundamental +
  4 overtones, load-scaled, exhaust-note flavoured), turbo spool layer
  (flavour-gated), intake roar, mechanical clatter, gear-mesh whine
  (ω·ratio·final·18 teeth, silent at standstill); **road noise per
  surface** (sett rumble 0.65, gravel crunch 0.85, rain hiss on smooth
  roads only); **event one-shot queue** (gear shifts, air-brake release,
  tree impact, rail graze, water splash, blowout — edge-detected in the
  bridge, presentation-only, capped 32, shell polls + clears);
  per-vehicle flavour in the vehicle JSON (`audio.cylinders/turbo/
  exhaustNote`, schema-validated — the truck is a 6-cyl turbo, note 0.9);
  demo HUD shows live layer bars. Shell renders crossfaded RPM loops or
  synthesis (industry pattern: Project CARS/Forza layered sets; VNS
  constant-power crossfade) — hookup point documented in the demo.
- [x] **7.7 Camera rig + real engine/brake sounds**: sim-side rig state
  (`world::camera_rig` — pure math, headless-tested): **speed FOV widening**
  (0..12°, research-backed speed-feel gain), **lateral-g sway** (cab lean,
  capped ±0.35 m) + roll sway, **look-ahead head slide** (0.45 fraction of
  the velocity angle), **acceleration pitch bob** (brake dive/launch lift),
  **roughness shake** (surface character × speed + slip kick; the demo
  applies it as camera jitter + speed zoom); ambient-lighting tie-in rides
  the 7.5 sky bands. **Real sound events extended**: pneumatic **brake
  release hiss** fires when the driver dumps a real application (>0.35 →
  <0.10, priced by application depth) in addition to the stop-release;
  **jake/engine-brake rasp** on throttle drop at >55% rpm while coasting;
  **air door hiss** fires on the door-TARGET edge (trucks/coaches/buses);
  the coach gets its flavour (6-cyl turbo, note 0.85); `playerClass()`
  exposed so the shell picks cab models + sound sets per vehicle class
- [x] **7.8 Vehicle body rig, bus/coach first** (sim/data half): the
  declarative **body rig** in the vehicle JSON (`body.rig`) — casing shell
  dims, **engine placement + identity** (coach: rear D2676LOH 12.8 L,
  truck: front D2666OF 12.1 L), seats, dashboard **instrument cluster**
  list (dual air gauges), and **parts anchored at real attachment points**
  (bolted/welded/hinged_front/hinged_rear/sliding/latched/arm/bonded)
  with footprints in the body frame: casing panels, doors, mirrors on
  arms, luggage holds, wheels/tyres, bonded windscreen, cabin screens —
  schema-validated. **Mechanical state** (headless-tested): holds drop on
  gas struts (0.90/s slew, latched targets), mirrors fold as a set
  (0.80/s slew, edge-guarded rocker latch), **impact damage** breaks one
  mirror per hit, steps the windscreen toward shatter and dents panels
  (rigReset restores). The coach is fully rigged (17 parts: 4 panels
  incl. the rear engine hatch, 2 doors, 2 mirrors, 2 holds, 4 wheels,
  windscreen, CCTV + infotainment screens); the truck is rigged too;
  defs without a rig keep struct defaults. The bridge exposes generic
  introspection (shell/engine/seats/instruments + per-part
  name/kind/attach/material/pose/state/broken) and commands
  (set_hold_target, toggle_mirror_fold); impact events drive rigImpact;
  the demo renders every part generically from its data anchor (doors
  swing, holds drop, mirrors fold on M, holds toggle on J, cracks show,
  screens glow at night).
- [ ] **7.8b Textures/materials fidelity**: real textures, reflections,
  dirt films applied to the rig parts (needs the on-screen shell; the rig
  is the manifest the art pass consumes)
- [x] **7.8c Skin/livery system (sim half)**: liveries are data in the
  vehicle JSON (`body.liveries` — name, base RGB, accent RGB, license
  plate, operator/company branding, garage price); schema-validated;
  every vehicle synthesizes a default skin from its base paint. The
  bridge owns the roster (`liveryCount/Name/Price`, `setLivery` applies
  paint + branding — presentation-only). Fleet roster for the East
  African setting: **Transpares Kenya** Actros starter (plate KDB 287C),
  **V8 Flagship R730** (8-cyl audio flavour, +20% torque, Blue & Gold
  Eagle / Midnight V8 skins), **T-Series Motorsport** (Redspeed/Arctic
  Silver), **TGX Heavy Hauler** (Construction Yellow/Deep Green), coach
  skins (Intercity Express 0730 707 530 / Swiss Express / Night Owl
  Sleeper), matatu midibus (Nganya/Sky Rider), Longline tractor.
  Web client: livery picker bar, Kenyan license plates + operator
  decals rendered as canvas textures, accent skirt stripes.
  Remaining for the shell art pass: real UV texture atlases + normal/
  roughness maps applied to the rig parts.
- [x] **7.9b World structures**: procedural **buildings** (sim-side,
  deterministic) — city clusters around every service zone (garages get
  workshops + warehouses, depots get warehouses, others get blocks and
  towers) plus strategic roadside structures at a 220 m stride
  (alternating sides); hard clearance rules: ≥10 m from every lane
  centerline, never in water, no overlaps, world-bounds capped; kinds
  block/warehouse/shed/tower with footprint + floors (extrusion height
  3.2 m/floor); **circle-vs-AABB collision** in the bridge (push out
  along the shallowest axis, harder wall restitution −0.25, edge-counted
  hits + `building_hit` one-shot + rig damage); JSON knobs
  (`environment.buildings.perZone/zoneRadius/roadsideStride`); bridge +
  shim getters; served to the web client (boxes with per-kind materials,
  windows glow at night) and the top-down demo (footprints by kind).
  49 buildings on the loop world (16 blocks / 14 warehouses / 15 sheds /
  4 towers, floors 1–8).
- [x] **7.9c Multi-lane roads**: every lane is a carriageway with a
  **sub-lane count** (1–8, JSON `lanes`), width = sub-lanes × 3.5 m —
  the biome roster: **city up to 8 (28 m)**, highway 4 (14 m),
  connector 3 (10.5 m), village 2 (7 m), forest 1 (3.6 m single-track);
  loader validates the widened range (2.5–30 m). **Traffic keeps to the
  rightmost sub-lane**: per-agent `lateralTarget` = −(width/2 − 1.75),
  drift-rate limited to 1 m/s so carriageway entries are smooth lane
  changes; the bridge test asserts the settled offset after a lap
  (guarded convergence wait) instead of a mid-transient instant.
  Streetlights, roadside structures and building clearance are all
  width-aware (wide city roads push everything out). Clients render the
  carriageway width + sub-lane divider markings (3D) and per-lane widths
  (top-down demo).
- [x] **7.9d Off-road terrain**: **rivers expanded** (4 on the loop) with
  two **fords** — authored shallow crossings where a river cuts a
  connector lane (kFordMu 0.70 / roll ×3 / light drag: the truck wades
  through with a splash instead of drowning; deep water off the ford is
  unchanged grip-collapse); **six mud pits** off-road (kMudMu 0.35
  dry-scaled by rain, roll ×6+, extra forward drag, spray, mud_splash
  one-shot + entries edge-counted); placement audited geometrically
  (rivers cross ONLY their intended lanes; pits ≥ r+6 m from every
  lane). **Building corridor made edge-aware** (centre-distance allowed
  footprints to overhang the road; now the footprint radius grows the
  clearance — max(15, halfWidth+9) + radius, roadside offset bumped) —
  caught by the mud drive-in test: a depot wall sat 3 m off the highway
  shoulder. Sim probes mudAt/fordAt are public + headless-tested;
  bridge applies the surface overrides + events; clients render mud
  pools + ford strips (3D) and mud pools (top-down).
- [x] **Phase 8 Career & fleet economy**: a persistent wallet (EUR 25k
  start) with a capped **ledger** (delivery pay credits, running-cost
  charges may go into debt, purchases are strict spends); the **contract
  board** (5 deterministic offers - cargo/mass/value/2-day expiry,
  monotonic ids) installs the accepted contract on the NEXT load cycle
  (pending config survives vehicle switches); **driver roster** (5 named
  drivers, skill 0.5-0.9) - hiring charges wages + credits skill-scaled
  haulage at every day rollover (600 s, matching the daylight cycle);
  **ownership** gates vehicle + livery selection (starter fleet: truck +
  coach with base liveries; catalogue EUR 12k-45k); the job loop now
  CYCLES (Complete flashes 5 s, cargo mass leaves the vehicle, NeedsLoad
  arms again - continuous career). Bridge mirrors every job-money delta
  into the wallet; server serves the career state + POST /career
  (accept/hire/buyVehicle/buyLivery) and GATES /vehicle + /livery on
  ownership; 3D client: career panel on [P] (board, drivers, fleet,
  liveries, ledger) + HUD wallet/day line; top-down demo draws the
  career line.
- [x] **8.1 Driving feel + wheel realism**: every raw input now passes a
  **smoothing layer** in the bridge (rate-limited pedals: throttle 2.6/s
  up 4.5/s down, brake 4/6; **steering rate falls with speed** 1.6 -> 0.6
  full-scale/s by 22 m/s — no more full-lock flicks at highway pace;
  return-to-center on release; dither kill near center). Raw targets
  persist across the frame substeps; tests get `setPlayerInputsRaw`
  (exact trajectories, 9 test files use it) and the smoothing contract is
  headless-tested. **Autopilot rewritten**: wrap-aware aim point (closed
  lanes wrap the seam — no more s=1000->0 snap; open connectors clamp),
  in-segment interpolation, gain 1.15 — probe: steering rate max 0.012/
  frame, lane hold +-1.5 m worst-case at corners, no heading snap. **The
  wheels were spinning BACKWARDS** (sign) off clutch-slip omega: they now
  roll ground-truth omega = u/r (`wRoll`), correct sign, front steer in
  RADIANS at the physical max angle with its own smoothing (`stSt`).
- [x] **9.1 Infrastructure & atmosphere** (this slice): **expressway ring**
  (6.8 km closed circuit, 3 lanes, dark asphalt, traffic circulates) +
  **shortcut chord** (1.2 km two-way gravel link wired into the graph via
  next->village road); **small roads two-way** (forest 3.6 -> 7.0 m);
  **flyover** (data-driven: deck + rails + pillars over the city-east
  crossing, ground ribbon skips the window); **toll plazas** x2 (gantry +
  booths + sign, charging next); **petrol/gas stations** (canopy + pumps
  at fuel zones); **mall/shop building kinds** (4/5); **potholes** (8,
  rural/forest/chord: edge-counted hits + suspension jolt into camera
  shake + pothole_thud one-shot + brief grip dip, rendered as dark
  patches); **lane tones** (dark/standard/rural, JSON "tone", loader +
  /world t field); **zebra crossings** at terminals; **traffic variety**
  (12 agents, car/van/bus/truck visual classes, 8 spawn lanes incl. the
  ring); **sky**: 500-star dome (darkness opacity), 14 drifting cloud
  puffs, warm low-sun tint morning/evening; **scene flicker fixed**
  (client interpolates player/agent/ped poses between the 100 ms state
  polls). Tests 159/159.
- [x] **9.3 Contact refinement + brake/impact sounds**: fixed SILENT
  building/pothole impacts (no client handlers), impact intensity from
  the normal impact velocity (was forward speed), friction-impulse
  contact torque (contactYawKick, mu 0.42, clamped), spin retention
  0.55; brake squeal layer (decel-driven brakeGain + detuned-saw bandpass
  synth); researched layering: sub oomph + crunch + debris for crashes.
  Tests 162/162.
- [x] **9.2 Construction, signals, officers, fixes**: **traffic lights
  rendered + live** (6 junction posts, 3 lamps per head, phase from
  /state tl[0..1]; sim cycles existed since 7.x, agents already stop for
  red/amber); **traffic officers** hi-vis beside every post; **shelters
  moved OFF the carriageway** (the "building on the road" bug: shelters
  sat on the lane centerline; zebra stays on-road via the terminal road
  pose); **construction sites** (env Site windows + siteAt probe +
  kSiteMuScale 0.80/kSiteRollBump 2.5 physics + bulldozer/dump truck/
  cones/barriers/dirt pile client rig; 2 authored: village roadworks +
  shortcut construction); **flyover fixed** (lane match by INDEX — the
  ring/chord ids 10/11 duplicated the ORIGINAL city-east streets, deduped
  to 12/13; support bents moved to the deck edges — they stood IN the
  expressway); **tyres fixed for real** (the axle was baked into the
  mesh rotation: wheels turned sideways while "rolling"; now the group
  spins about the axle + 4 spokes make rotation readable); **engine
  audio** (smoothed firing frequency, heavy-class idle/run lower + revs
  slower, softer top harmonic, audio.cls served). Route research:
  docs/research/kenya_africa_routes.md (Kenya A-E/SPR classes mapped to
  lanes; TAH grid; design takeaways). Tests 160/160.
- [ ] **Phase 9 (scope): humans — pedestrians, passengers, bus terminals**
  (PREP SHIPPED in this slice): `terminals` world JSON (3 on the loop:
  village / city / east-city stop), `world/pedestrians` module —
  deterministic generation (8 per terminal on the sidewalk line: lane
  edge + 2.5 m, j01 jitter, no RNG), patrol + deterministic pause
  schedule + gait phase, sidewalk pinned (headless-tested: window
  bounds, lateral offset, determinism, bridge API); 3D client renders
  bus shelters at terminals + walking humans (torso/head/legs, leg
  swing, walk bob). NEXT: boarding AI (passengers queue at stops, board
  the player's bus through doors, fare = career income), pedestrian
  crossing hazard + traffic yield.
**Exit:** a stranger notices the body, the bay and the world: dirt is earned
and washed off, garage visits feel like real workmanship, and time/weather/
surface change how the truck looks, sounds and handles.

## Phase 8 — Simulation Depth & Polish · ongoing

- [x] **Wear & fade mechanics (2026-12-07)**: energy-based tire tread wear,
  brake pad wear + disc thermal fade, and engine wear derate — shared pure
  module (`wear_model`) driving the planar and 6-DOF paths, JSON-tunable
  rates, telemetry columns + `wear` CLI scenario (repeated stops fade:
  discs 170→500 °C, stops lengthen; wheelspin scrubs driven tread). See
  [ARCHITECTURE §22](ARCHITECTURE.md#22-wear--fade-mechanics-phase-8).
- [x] **Per-vehicle sound identities + repair services + motion polish
  (2026-12-07)**: 11 engine voices with own combustion pulse train /
  clatter / strength served from the sim defs, cylinder-aware firing,
  ignition crank & catch, gear-shift hiss, overrun deceleration rattle,
  turbo flutter, refuel + service one-shots; garage session services brake
  pads and tyres (priced, wear reset) with a live service HUD; 10 Hz pose
  polls glide at render rate (steering spring live, cockpit lean smoothed,
  needles glide). See
  [ARCHITECTURE §23](ARCHITECTURE.md#23-sound-identities-repair-services--motion-polish-phase-8).
- [x] **Researched sound library + contact authority + chase physics +
  garage upgrades (2026-12-07)**: engine-order-correct combustion (I6
  3rd/6th/9th, I4 2nd+imbalance, crossplane burble), researched HELLA horn
  sets per brand, doors/buttons/menus/money/pedals (tap vs held)/off-road
  families, all 16 bridge events resolved; swept obstacle contact (exact
  disc TOI + polygon capsule sweep) stops all tunneling (`contact` scenario:
  penM 0.0000, byte-stable); spring-damper chase boom replaces the scripted
  lerp; garage sells brake/tyre/tune upgrades with real wear-model effects.
  See [ARCHITECTURE §24](ARCHITECTURE.md#24-researched-sound-library-contact-authority--garage-upgrades-phase-8).
- [x] **Menus HUD + route narrator + motion glide + launch system
  (2026-12-07)**: connected Guide/Tours/Showcase/Motion/Display/Info panes
  with effects and a live route guidance screen; the narrator announces the
  route taken, adapts landmark lines to the route corridor and reports
  arrival; poseGlider (velocity feedforward + damped pursuit) removes the
  laggy/robotic vehicle motion between polls; one shared gauge mapping
  aligns cluster + `[I]` mirror speedometers; manufacturing arenas launch
  study vehicles into the main Fleet menu (self-validating `/launch`).
  See [ARCHITECTURE §25](ARCHITECTURE.md#25-menus-hud-route-narrator-motion-glide--manufacturing-launch-phase-8).
- [x] **Mercedes bus drivetrain fine-tune to the researched tech (2026-12-07)**:
  the AURA Obsidian runs the real **GO 250-8 PowerShift ratios (6.57→0.63)
  with the RO 440 3.583 axle**, the OM 470 Euro VI-E torque curve (95%
  torque at 800 rpm, power plateau to 1900), a 1650 rpm coach governor
  (ratio-limited top 144 km/h), the 3-stage decompression engine brake at
  341 kW, and coach-class aero (CdA 6.0) — 100 km/h cruise drops to
  1147 rpm. Dynamic proof: `./build/aura_sim_cli tourismo` (0–80 20.4 s,
  80–0 37.4 m, steady full-steer circle 21.48 m vs published 21.43).
  Pinned research (dyno/geometry/tyre gates) untouched and re-verified.
  Tests: `tests/vehicle_def_bounds_tests.cpp` + `tourismo` CLI scenario.
  See [ARCHITECTURE §26](ARCHITECTURE.md#26-mercedes-bus-fine-tune--researched-drivetrain-phase-8).
  **Researched next avenues (not simulated yet):** Active Brake Assist 5 +
  Stop&Go, Predictive Powertrain Control (GPS horizon shifting), Sideguard
  Assist, TPMS, the gearbox-integrated secondary water retarder (3500 Nm)
  with DBL continuous-braking limiter as real deceleration physics, ECAS
  smart boarding, OM 470 FE fuel-efficiency package.
- [x] **Mercedes framework stack — cockpit automations, cluster & paint
  (2026-12-07)**: PowerShift **E/C/M shift programs** (Economy 0.88×
  upshift band — proven 1367/1553/1600 rpm first-shift bands), **ratio-
  aware downshift preselection** (kills the 7th/8th overdrive flap; governed
  top 143 km/h with zero top-gear drops), **ePBC park brake + auto-Park**
  (0.1 s Auto-Hold takeover, 8% grade hold, move-off release, neutral
  free-rev never releases) — each with bounds tests
  (`tests/mercedes_automation_tests.cpp`), CLI scenarios (`powershift`,
  `epbc`) and telemetry columns (`shiftMode,parkBrake`). Live cluster gains
  the OM 470 eco band, PowerShift program letter, ePBC state and an
  ISO 2575 tell-tale row (`tellTales`), plus MirrorCam A-pillar monitors
  and the GO 250-8 column readout; HUD drives `shift_program`/`epbc_toggle`.
  Outer: three factory paints (Obsidian, Polar White, Silver Arrow).
  Preview opens into the manufacturing (`/#manufacturing`) with the
  researched tech stack on the yard's production order.
  See [ARCHITECTURE §27](ARCHITECTURE.md#27-mercedes-framework-stack--cockpit-automations-cluster--paint).
- [ ] Engine damage from misuse beyond wear derate, electrical faults;
  emergency scenarios (GDD hazards: engine fires, side impacts)
- [ ] Bus route mode: passenger satisfaction tied to smoothness metrics (we already compute `ay`, jerk)
- [ ] Advanced weather (snow accumulation, fog), night lighting
- [ ] Photo mode, replays, ghost runs

## Phase 9 — Career & Fleet · ~4 weeks

- [ ] Garage hub, AI drivers, contracts with cargo types/deadlines (GDD §6)
- [ ] Economy balancing via telemetry (fuel, wear, wages)
- [ ] Save/load (deterministic snapshots)

## Phase 9.5 — Manufacturing & Assembly ✅ **(this commit)**

The engineer's garage becomes the fleet's factory: vehicles are **built and
certified**, not just purchased. Research first
([sources](research/vehicle_manufacturing_research.md)), then one piece at a
time.

- [x] Researched manufacturer reference data (`data/manufacturing/reference_specs.json`):
  Mercedes-Benz Tourismo M/3 (13.115 m, 6.09 m front–drive wheelbase + 1.35 m tag,
  21.428 m turning circle, OM 470 2,200 Nm @1,100 / 335 kW @1,600, GO 250-8,
  GVW 24,750 kg, 55 seats), Scania Touring HD (DC13 163, GRS895R), MAN Lion's
  Coach (D2676 LOH, TipMatic); EAC Vehicle Load Control Act, 2016 axle law
  (8/10/18 t, 56 t GVW, 5% tolerance); fleet JSON corrected to the real geometry
- [x] C++ production line (`rt::manufacturing::ProductionOrder`): 22 gated steps
  — 10 component builds with physics verification (chassis geometry/turning
  circle, body inventory + mass plan, virtual dynamometer sweep, gearbox
  ratios, brake adequacy, Pacejka friction-circle rig, harness, laden-CG
  rollover, dashboard, paint), 6 ordered marriages (axles → engine → body →
  wiring → interior → fluids & first start), 6 acceptance tests (EAC
  weighbridge statics + Kenya-legal trim, dark room, rain chamber, rattle
  track, AI vision scan, road homologation on the real VehicleSim)
- [x] Deterministic AuraFleet certificates (`AFC-001…003`); no production
  without a researched spec; rejected components are reworkable, never lucky
- [x] CLI `aura_sim_cli manufacture [vehicleId]`; read-only API
  `/manufacturing.json` on the preview server
- [x] `/workshop` production wing: chassis line, U-shaped body shop, paint
  booth, dyno cell, axle & tyre bay, fit-out hall, marriage bay (6x2
  body-in-white), weighbridge, dark room & rain chamber, rattle track & QA
  gate; interactive work order with the same gates; bounded 4-lamp pool

**Exit criteria met:** 271/271 C++ tests (10 new manufacturing groups);
certified orders for all three researched coaches; plan/session parity
between the C++ line and the workshop UI (22 steps, same ids/order).

## Phase 9.6 — Real per-part vehicle geometry & showrooms ✅ **(this commit)**

The built vehicle is no longer a box shell: the Mercedes-Benz Tourismo
assembles from **shaped per-part builders** grounded in **real reference
photos**, and the garage gains **showrooms** for the real stuff.

- [x] Asset collection: 13 per-part reference photos
  (`assets/reference_blueprints/parts/mercedes_tourismo/` — front fascia,
  cockpit, OM 470 engine, saloon, 295/80 R 22.5 wheel, rear lamps) with a
  sourced manifest and rights policy
- [x] Shared parts catalogue `tools/vehicle_parts.js`: front nose (raked
  windscreen, star grille, projector headlamps, animated wipers), roof dome,
  rear module with engine louvres, 295/80 R 22.5 wheel (spec 1.0435 m), dynamic
  plug door, cockpit (two-spoke wheel, digital cluster, MBUX-style display),
  passenger seat, OM 470 engine module, cooling pack, headlamp module, 8-item
  showroom kit
- [x] `/drive` Tourismo branch assembles from the same builders; generic
  windscreen/lamp boxes guarded off; other 23 fleet vehicles unchanged
- [x] Garage showroom hall: 8 rotating plinths + reference-photo wall,
  `/blueprints/parts/<vehicle>/<file>` and `/vehicle-parts.js` routes
- [x] Tests: `tests/vehicle_parts_tests.js` new; yard tests cover the
  showroom; 271/271 C++ unchanged (presentation-only change)
- [x] Brand packs (slice 2): Scania Touring + MAN Lion's Coach distinct
  noses/cockpits/engines/tyres, researched displacement-ordered exhaust notes
  (0.70/0.76/0.85), real underbody (rails, tank, batteries, air tanks,
  exhaust+SCR, driveshaft with U-joints), 12 brand reference photos,
  `brandPacks` + per-brand showroom kits; the three manufactured coaches
  displayed full-size in the engineer yard beside an inspection pit with real
  tools ([research](research/scania_man_brand_research.md))
- [x] Slice 3: brand rear modules (Scania LED blades / MAN chrome band +
  corner clusters), amber side markers, visible Scania roof air horns, black
  Scania roof dome, MAN at the real L 13.901 m, coach chase-camera presence
- [x] Slice 4: per-vehicle ControlFeel pedal rates + thresholds (controls
  JSON, deterministic), graduated handbrake (park hold vs rolling drag),
  handbrake/turbo-flutter synthesized events, divided Scania/MAN windscreens,
  depot arrival at spawn (garage + parked coaches visible in the preview)
- [x] Slice 5: Nairobi coach terminal at the spawn (Green-Park-modelled:
  bays + sheds + hall + info screen + garden beds + solar masts + boom
  barrier + boda/taxi rank, brand coaches nose-in) with the construction
  manual (docs/BUS_TERMINAL.md); self-healing preview boot
  (tools/run_preview.sh)
- [ ] Steering close-up / internal-lighting / door / screen reference
  expansion; remaining casings (volvo_9900, double-decker); browser-visual
  pass when a browser is provisioned

**Exit criteria met:** all `tests/*.js` PASS, 271/271 C++, ctest 2/2;
certification re-run AFC-001 22/22 PASS; numeric bbox verification of the new
modules; part↔photo mapping in [VEHICLE_PARTS.md](VEHICLE_PARTS.md).

## Phase 10 — Ship Early Access

- [ ] Steam page, demo build, performance budget pass (1 kHz sim LOD for AI vehicles)
- [ ] Console port evaluation

---

### Cadence rules

1. **Every phase ends with CI green + docs updated.** No exceptions.
2. Simulation changes land with bound-based tests; visual-only changes never touch L2.
3. The engine decision (Phase 5) is the only gate that can pause L3 work.
