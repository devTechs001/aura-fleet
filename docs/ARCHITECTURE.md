# AuraFleet 3D — Architecture

**Version:** 0.1 (Phase 0 implemented) · See [research](research/technology_choices.md) for the *why*.

## 1. Layered Architecture (bottom-up)

```
┌─────────────────────────────────────────────────────────────────────┐
│ L5  GAME          career, economy, missions, fleet UI               │  (Phase 9)
├─────────────────────────────────────────────────────────────────────┤
│ L4  PRESENTATION  renderer (UE5 plugin OR Godot GDExtension),       │  (Phase 6 gate)
│                   cockpit interaction, audio, FFB                   │
├─────────────────────────────────────────────────────────────────────┤
│ L3  WORLD         road network (splines), traffic AI, weather→μ,    │  (Phase 4-5)
│                   world streaming, scenario scripting               │
├─────────────────────────────────────────────────────────────────────┤
│ L2  SIMULATION    AuraSim: tire model, thermal/pressure, drivetrain,│  ✅ Phase 0 ✅
│                   ABS/TC, vehicle integrator, articulation,         │
│                   telemetry/replay                                  │
├─────────────────────────────────────────────────────────────────────┤
│ L1  RUNTIME       ECS-lite, deferred event bus, replay schedules,   │  ✅ Phase 1 ✅
│                   data-driven vehicle defs, scene assembly, paths   │
├─────────────────────────────────────────────────────────────────────┤
│ L0  CORE          math (Vec3/Quat), hashing, fixed-step clock,      │  ✅ Phase 0 ✅
│                   arena allocator, logging, test framework          │
└─────────────────────────────────────────────────────────────────────┘
        ▲ dependencies point DOWN only ▲
```

**Rule:** layers depend strictly downward. L2 (simulation) must never include engine/render headers — that is what keeps the engine decision reversible.

## 2. Repository Map (current)

```
aura-fleet/
├── src/aura/core/          L0: math.hpp, hash.hpp, fixed_step.hpp,
│                               arena.hpp, log.hpp/.cpp, test.hpp
├── src/aura/sim/           L2: tire_model, tire_thermal, wear_model,
│                               drivetrain, abs_tc, vehicle_params,
│                               vehicle_sim, telemetry, vehicleStateHash()
├── src/aura/rt/            L1: ecs.hpp, events.hpp, replay (schedules +
│                               recorder), vehicle_defs (JSON loader),
│                               scene (assembly + systems), paths
├── src/aura/sim/jolt_*     Phase-2 Jolt world services (terrain strips,
│                               raycasts) + grade scenario — links Jolt PRIVATE
├── apps/aura_sim_cli/      headless runner: accel, brake, stepsteer,
│                               blowout, traction, coach, tire-curve,
│                               determinism, vehicles, drive, replay-check,
│                               grade
├── tests/                  57 unit tests (core + sim + combo + rt + jolt)
├── tools/                  Python: tire_curves.py, plot_run.py
├── data/                   vehicle defs (JSON), scenes, schema docs
├── third_party/nlohmann/   vendored single-header JSON (v3.11.3, MIT)
├── third_party/Jolt/       vendored Jolt Physics v5.7.0 (MIT, static minimal)
├── docs/                   GDD, research, architecture, roadmap, assets/
└── .github/workflows/ci.yml  build + ctest + scenario + grade + data smoke
```

## 3. Determinism Policy (the contract)

1. **Fixed timestep.** All simulation integrates on a 1 kHz grid via `core::FixedStepClock`. Frame rate only controls *how many* steps run, never their size.
2. **Double precision, ordered ops.** Sim core uses `double`, no fast-math, `-ffp-contract=off`, no parallel reductions inside a step.
3. **No wall-clock reads** inside `stepVehicle` or any sim system. Time exists only as accumulated sim time.
4. **Event log, not callbacks.** Sim emits counters/flags (`blowoutEvents`, ABS/TC active); presentation polls them.
5. **Replay = inputs.** A run is fully defined by its input schedule (throttle/brake/steer per step). `aura_sim_cli determinism` proves bit-identical replays via FNV-1a state hashing; CI fails on drift.

## 4. Vehicle Simulation Data Flow

```
driver inputs (throttle, brake, steer)
        │
        ▼
┌──────────────┐   rpm/shift    ┌───────────────┐
│  Drivetrain  │───────────────▶│ wheel drive T │
│ curve+gearbox│                └───────┬───────┘
└──────────────┘                        │
        ┌───────────────────────────────▼──────────────────────────────┐
        │  Tire model: kappa/alpha → Pacejka pure forces → Kamm ellipse │
        │  + load sensitivity + surface μ + tempFactor + pressureFactor │
        │  + blown-tire side split (grip collapse + drag asymmetry)     │
        └───────────────┬──────────────────────────────┬───────────────┘
                        │ Fx, Fy per axle               │ slip power
                        ▼                               ▼
        ┌───────────────────────────┐   ┌──────────────────────────────┐
        │ Chassis (planar 3-DOF)    │   │ Thermal: heating → gas-law P │
        │ u,v,r + yaw + pose        │   │ → blow-out event → mu collapse│
        │ + quasi-static Fz transfer│   └──────────────────────────────┘
        └───────────────┬───────────┘
                        │ slip κ, α per axle
                        ▼
        ┌───────────────────────────────────────────────┐
        │ ABS (brake torque cap @ 0.95·FxMax·R + trim)  │
        │ TC  (drive torque cap @ 1.10·FxMax·R + trim)  │
        └───────────────────────────────────────────────┘
                        │
                        ▼
              Telemetry → CSV → Python tools
```

**Load transfer** feeds back one step later (quasi-static), stable at 1 kHz.

## 6. Data-Driven Vehicles & Scenes (Phase 1)

Everything the roster needs to become content lives in `data/`:

* **`data/vehicles/*.json` → `VehicleParams`** via the validated loader
  (`aura::rt::loadVehicleDef`): schema ranges, ratio/torque-curve ordering and
  cross-field checks fail loudly. Omitted optional fields fall back to struct
  defaults. `rigid_truck.json` and `coach.json` are parameter-for-parameter
  matches of the C++ presets (test-enforced); `journey_midibus.json` proves a
  roster vehicle can be added as pure data.
* **`data/scenes/*.json` → ECS entities** (name, transform, params, sim state)
  plus per-vehicle **driver scripts** (piecewise-constant input schedules).
* **Replay = data.** `aura::rt::InputRecorder` folds observed inputs into a
  schedule; `saveSchedule`/`loadSchedule` round-trip through JSON; replaying a
  loaded schedule reproduces the original run **bit-identically**
  (`aura_sim_cli replay-check`, hash-checked in CI).
* **Events:** `vehicleSystem` publishes `BlowoutEvent` on blown-tire
  transitions; consumers subscribe/dispatch via `aura::rt::EventBus` (deferred,
  re-entrancy safe).

## 7. Jolt Integration (Phase 2)

Jolt 5.7.0 is vendored (`third_party/Jolt/`, MIT) as the **world/geometry
authority**; the vehicle dynamics stay in AuraSim (planar integrator):

* `sim::jolt::World` builds static terrain strips from rotated-box patches and
  answers deterministic downward raycasts; each patch carries its surface μ
  via body user-data, so biomes compose through the same `muAxle` path as
  weather will in Phase 4.
* Each 1 kHz sim step: raycast slope at the CG → `VehicleState::slopeAngle`
  (drives slope-projected gravity and grade-aware static load shift), per-axle
  raycast μ → `VehicleState::muAxle`.
* `aura_jolt` links Jolt **PRIVATE**: Jolt types never leak into the
  engine-agnostic layers, keeping the Phase-5 engine gate reversible.
* Phase 3 adds **dynamic bodies**: `createDynamicBody` (proxy box with explicit
  inertia overrides), `pointVelocity` (world-point velocity incl. ω×r),
  `addForceAtPoint` (single `BodyLockWrite` scope — never hold a read lock
  across a write on the same body) and `raycastDownIgnore` (wheel rays skip the
  chassis body they hang from).

## 8. Tractor-Trailer Articulation (Phase 3)

`sim::stepCombination` couples the proven planar tractor model to a semitrailer
through a **fifth-wheel constraint solved as a 1-DOF Lagrange multiplier**
(`src/aura/sim/combo_vehicle.cpp`, ~1 kHz, deterministic):

* **Kinematics.** The hitch sits `ch` behind the tractor CG; hitch velocity in
  the trailer frame gives the trailer axle slip
  `alphaT = atan2(w_h - r_t*da, |u_t|)` with `r_t = r + beta_dot`. The trailer
  yaw inertia is `Iz2` with the kingpin `d2` ahead of the trailer CG and the
  axle `da` behind the hitch.
* **Constraint force.** Matching the hitch-point lateral acceleration on both
  sides gives a closed form for the kingpin lateral force
  `Fhy = (K1 - cos(b)*Fyt*C3) / (C1 + cos(b)^2 * C2)` with the effective-mass
  compliance terms `C1 = 1/m1 + ch^2/Iz1`, `C2 = 1/m2 + d2^2/Iz2`,
  `C3 = 1/m2 - d2*(da-d2)/Iz2` and `K1` the free (no-hitch-force) tractor-side
  hitch acceleration. The tractor feels `-Fhy` and a `+ch*Fhy` yaw moment; the
  trailer yaw responds through `d2*Fhy_t - (da-d2)*Fyt`. Push/pull, off-tracking
  and the articulation angle all EMERGE from this one force — nothing is
  scripted.
* **Implicit articulation solve.** The trailer-tire ↔ articulation-rate loop is
  numerically stiff at 1 kHz (slip → force → yaw rate → slip, loop gain ≫ 1).
  Each step bisects for the articulation rate `beta_dot` that closes the trailer
  yaw dynamics on themselves *within* the step (the residual is strictly
  monotone, so the root is unique). This removes a step-scale limit cycle in
  `Fyt`/`Fhy` that otherwise winds the articulation angle.
* **Emergent behaviors (tested):** steady articulation tracks the kinematic
  reference `atan(r*(b-ch-da)/u)` within ±20% at moderate steer; off-tracking is
  positive and grows with steer; hard steer at 50 km/h exceeds the loaded rear
  axle's grip (load sensitivity!) and the combination **spins into a jackknife**
  (`beta` past ±45°, `jackknifeEvents` edge-counted); reversing articulates the
  other way and is **inherently unstable** — articulation grows exponentially
  with reversed distance (2× distance ⇒ ~3× angle).
* **Documented v1 approximations:** lateral/yaw hitch coupling exact,
  longitudinal hitch force neglected (trailer axle free-rolling, unbraked);
  quasi-static loads (static kingpin transfer `m2*g*(da-d2)/da` onto the tractor
  rear axle); rollover needs the Phase-3 6-DOF chassis (below). TC is
  slip-direction-aware so reverse launches are governed like forward ones.

## 9. Dynamic 6-DOF Chassis (Phase 3)

`sim::stepChassis6dof` replaces the planar axle model with a quaternion rigid
body on the Jolt world plus four raycast suspensions:

* **Body**: proxy box (mass, yaw inertia from the planar preset, roll/pitch
  inertia from the real body silhouette) integrated by Jolt at 1 kHz.
* **Suspension per wheel**: world-down raycast from the rotated attach corner
  → compression `z = restLength − dist`, spring + damper + progressive bump
  stop, force applied along the body `up` axis at the attach point. ARB couples
  same-axle partners: `F_arb = k·(z_this − z_other)`. Standstill hold zeroes
  wheel ω noise under brake, as in the planar model.
* **Tires per wheel**: the proven Pacejka + Kamm `evalTire` runs on per-wheel
  κ/α with camber (kinematic from compression + static toe), thermal/pressure
  factors and blow-outs per wheel; forces apply at the ground contact point.
  ABS and TC keep their planar policies but act per wheel.
* **Axle configurations**: one engine covers 4×2, 6×2 (front steer + drive +
  tag) and 8×4 (double steer + twin drive) via a per-axle layout (position,
  steered, driven, lockable; 2·axleCount wheels in axle-major order). Static
  axle loads come from the closed-form affine-compression solution
  `F_axle = k·mg·(C − x·B)/(AC − B²)` (A/B/C = Σk, Σk·x, Σk·x²) — exact for
  any axle count on flat ground and verified against the settled sim within
  0.5% for all three layouts.
* **Differential lock** (`VehicleInputs::diffLock`): a locked driven axle
  integrates as ONE rigid spin body (sum torque over combined inertia,
  shared wheel speeds) — the locked connection transfers torque to the
  grippy wheel. On a μ-split (0.15/0.60) with TC disabled it pulls ~2.4× the
  open-diff distance; with per-wheel TC active the open diff already manages
  the split (TC substitutes for the lock, as in real trucks), so the lock is
  the off-road/TC-off tool.
* **Damage model v1** (`DamageState`): the Jolt world records chassis-vs-obstacle
  contacts when a manifold is created (pre-impulse velocities, single-threaded
  job system = deterministic). Closing speed maps to severity (0 below 1 m/s,
  saturated at 8 m/s); the pre-impact contact velocity in body frame classifies
  front/side/rear hits. Front crumple → engine + cooling + steering; side →
  suspension (per axle); rear → structure + rear brakes; everything → structure.
  Handling effects: engine torque derate, reduced steering lock + constant pull,
  softer springs/dampers/ARB, weaker brakes. Cooling damage creeps engine damage
  up (v1 stand-in for engine temperatures). ABS masks moderate brake damage
  while torque still reaches the slip target — the derate binds only when it
  doesn't (physically correct). Belly/ground contacts are excluded (|n.y| gate).
* **Rollover**: edge-counted events from body roll > 60° or up·world-up < 0.35.
* **Exit criterion — rollover threshold**: the tilt-table equivalent (gravity
  rotated by a lateral pseudo-force at the COM) tips the loaded rigid truck at
  **0.54 g** with inner-wheel lift at **0.39 g** — inside the published
  0.45–0.55 g static-tip band and the ~0.3–0.4 g lift band for laden
  single-unit trucks (calibrated cargo cg 2.30 m; `aura_sim_cli chassis6`).
  Steady cornering on flat ground is power-limited to ≈0.34 g, so a laden
  truck cannot be tipped by flat-ground cornering alone — matching reality.
* Known v1 approximations: kinematic camber (no structural roll steer),
  suspension force along body `up` (no linkage geometry), scalar per-component
  damage (no localized crumple geometry), suspension damage per axle (not per
  wheel), equal inter-axle
  torque split (no inter-axle torque management), multi-axle layouts are
  code presets (data-driven JSON axle layouts are a later slice), fifth-wheel
  articulation still via the planar combination model (constraint-body
  coupling is the next slice).

## 10. Phase-0 → Phase-3 upgrade path (same interfaces)

| Now (planar axle model) | Phase 3 (rigid-body model) |
|---|---|
| 3-DOF chassis, quasi-static transfer | 6-DOF quaternion body on Jolt, `Vec3`/`Quat` already in core |
| Per-axle virtual tire | Per-wheel raycast + `TireParams` reused verbatim |
| Fifth-wheel = Phase 3 constraint | Jolt six-DOF constraint, free yaw pivot |
| Flat ground | Heightfield/triangle meshes via Jolt queries |
| `stepVehicle(params, state, inputs, dt)` | same signature; state gains pose/inertia refs |

Because tests assert **physical bounds** (stopping distances, slip targets, grip ceilings) rather than bit-exact trajectories (except the determinism test), the upgrade path can rewrite internals without rewriting the test suite.

## 11. Coding Standards

* C++20, no exceptions outside allocation failure; no RTTI in sim.
* Warnings: `-Wall -Wextra -Wpedantic` clean.
* Units: SI everywhere (`N`, `Nm`, `m/s`, `rad`, `Pa`). Degrees only at telemetry/UI edges (`Deg` suffix).
* Naming: `PascalCase` types, `camelCase` functions, `k`-prefixed constants; namespaces `aura::core`, `aura::sim`.
* Every new physics behavior ships with (a) a unit test with physical bounds, (b) a CLI scenario demonstrating it, (c) a telemetry column if observable.
* Commits: imperative mood, reference roadmap phase (`roadmap: P2 …`).

## 12. Road Network & Traffic AI (Phase 4)

`aura_world` (engine-agnostic, links only `aura_core`) carries the world data
and traffic layers:

* **Road network** (`world::RoadNetwork`): directed lane graph authored as
  data (`data/worlds/*.json`, schema-validated). Each lane = polyline
  resampled to ~4 m stations with cumulative arclength, width, speed limit,
  surface mu, biome tag, signalized stop lines and `next` edges. Closed
  circuits auto-close; open lanes chain per segment so biomes/speed limits
  stay explicit. Pure geometry services: `sampleLane` (point + heading at
  arclength), `projectToLane` (nearest point + signed cross-track, left
  positive).
* **Traffic lights** (`TrafficLightGroup`): fixed cycles with offsets
  (group B = half cycle → alternating phases). Phase queried from sim time —
  deterministic.
* **Traffic AI** (`world::stepTrafficAgent`): pure-pursuit steering toward
  the lane centerline (speed-scaled lookahead) + speed target =
  min(lane limit, car-following constraint, red/amber stop constraint),
  comfort-decel sqrt gap profiles with emergency-brake cover. Lane chaining
  via `next` edges (projection-based transition detection). Surface mu
  reaches the physics through `VehicleState::muAxle` — wet braking distances
  grow through the tire model, never hard-coded. Agents run the proven
  planar `stepVehicle` at the full 1 kHz rate; progress integrates between
  10 Hz projections to bound cost.
* **Weather** (`world::Weather`): rain 0..1 → mu multiplier (−35% at full
  rain) + AI speed factor.
* **ECS bridge** (`rt::trafficSystem`): builds agent views from
  `CVehicleState`/`CTrafficAgent`, lets the AI drive, mirrors transforms.
* Boundary (honest v1): terrain streaming/visual tiles and biome rendering
  belong to the engine phase; the headless world is road-graph + biome
  behavior. The "editor" is the JSON format + validation; interactive
  editing comes with the engine.
* Exit demo: `aura_sim_cli traffic` — 5.1 km four-biome loop
  (highway/city/village/forest), 5 AI vehicles, one signalized junction:
  every agent completes a lap, zero red-light violations, mean cross-track
  0.38 m, no collisions, wet/dry braking 16.0 → 21.7 m.

## 13. Vertical Slice Shell & Cockpit (Phase 6)

The Phase-6 slice keeps the layer contract: **all new mechanics are
engine-agnostic and headless-tested**, the engine only adapts.

* **Cockpit** (`world::cockpit`): `CockpitCommands` targets latch until
  replaced (−1 = keep; the shell is edge-driven), toggles are edge-consumed
  via `clearToggles()`; `stepCockpit` slews doors (0.35/s) and windows
  (0.50/s) with ajar threshold 0.05, auto-wiper bands from rain01 (manual
  level overrides), lights, handbrake; `applyCockpitToInputs` enforces the
  interlocks (door-ajar zeroes throttle; handbrake floors brake at 0.35 and
  caps throttle at 0.15); `computeDashboard` derives the gauge cluster.
* **Job system** (`world::job_system`): zones from world JSON
  (depot/fuel/wash/garage/parking, lane + arclength window); `zoneProbe`
  triggers at ≤6 m off centerline with |u| < 0.6; load (2.5 s hold, cargo
  mass added to the vehicle) → haul → park (3 s hold) → pay; fuel burn =
  idle + crank-power proxy; the rain hazard arms on the load event and ramps
  to 0.65 over 20 s (braking math does the rest — nothing scripted).
* **Audio/FFB models** (`world::audio_model`, `world::ffb_model`): pure
  functions of sim + cockpit state (firing Hz, load, skid/wind gains, wiper
  cadence; rack torque ±12 N·m with clipped flag).
* **Bridge v2** (`engine/godot/aura_bridge`): player vehicle + cockpit +
  job state exposed next to the AI fleet; stepFrame() substeps at 1 kHz and
  consumes one-shot player inputs **per frame** (per-substep clearing fed
  59/60 ticks zero throttle); cockpit targets latch across frames, toggles
  are per-frame edges; state hash includes player + job state.
* **GDExtension shim** (`engine/godot/aura_extension.cpp`): thin `AuraSimLoop`
  Node (ClassDB, ~40 methods) — lifecycle, player inputs, cockpit commands,
  dashboard/audio/FFB/job getters, lane/zone polylines for rendering.
* **Demo project** (`demo/`): Godot 4.6 project — top-down driveable slice,
  input map (WASD/arrows, Q/E doors, R/T windows, V wipers, L lights, Space
  handbrake), HUD dashboard, zone-colored world, `AURA_SMOKETEST=1` headless
  auto-drive that asserts the job loop and exits with a status code.
  `./scripts/build_demo.sh` builds + stages the extension (GODOT_BIN runs it).

**Drivetrain/wheel hardening (surfaced by the slice):** auto-shift decisions
are road-referenced (`u / wheelRadius`) — wheel omegas carry tire slip
(±15 m/s limit cycle at launch) and used to cascade phantom upshifts that
lugged the engine in 6th at 3 m/s; the wheel spin DOF is substepped at
≤2 ms with backward-Euler tire coupling, stable at any frame dt; benchmark
shift: 0–50 km/h 11.9 → **9.9 s**, 80→0 stop 35.7 → **35.0 m**.

## 14. Vehicle Bodies & Engine Bay (Phase 7)

* **Body** (`world::vehicle_body`): hood/boot/fuel-flap/battery-cover open
  fractions with per-part slew limits; latch/edge command protocol (same as
  the cockpit); dirt accumulates per meter (dust dry, mud in rain) and the
  wash zone cleans it; hood-open + dirt multiply `CdA` (real drag);
  `BodyStyle` (paint name/RGB/metallic/roughness) is data-driven per vehicle
  (`body.paint` in the vehicle JSON, parsed by `rt::loadVehicleDef`).
* **Engine bay** (`world::engine_bay`): six parts with condition 0–1; wear
  from distance/rpm/dust-intake (the filter breathes the body's dirt);
  `computeBayDerate` scales the torque curve (≤15%, deterministic, base
  curve captured once); the garage zone runs a **mechanic session** (hood
  open required, worst-part-first, per-part cost + duration) with live
  progress exposed on the Dashboard and through the bridge.
* Data note: the Phase-6 garage zone sat past lane 2's end (600 m) and could
  never trigger — moved to s 420–480 on lane 2 (both world copies).

## 15. Road Surfaces & Bridges (Phase 7.3)

* **Surfaces** (`world::surfaces`): measured per-type table (dry μ, absolute
  Crr, dust/spray intensities, wet factors). Lanes carry an optional
  `"surface"` tag; the loader resolves it into the lane's dry μ (replacing
  the authored value), roll scales and dust. `effectiveSurface(lane,
  rain01)` is a pure function: parameters blend linearly with rain and a
  dirt lane **flips to mud** above rain 0.35 (mud μ 0.35, Crr 0.10).
* **Physics reach**: friction flows through `VehicleState::muAxle` (existing),
  rolling resistance through the new `VehicleState::rollResistScale`
  (multiplies `VehicleParams::rollResist`; asphalt reference 0.010). No
  hard-coded stop distances — gravel braking is longer because μ drops and
  Crr rises, verified by bound test (1.25× asphalt).
* **Bridges** (`BridgeSpan` in the RoadNetwork, world JSON `"bridges"`):
  planar v1 = rail containment on spans (lateral clamp at railOffset −
  half truck width, inward bounce, graze scrub, edge-counted rail events);
  deck + rail polylines exposed for shell rendering (elevation strips come
  with the 3D chassis slice). The bridge tracks the player's nearest lane
  per frame and applies the blended surface at the 1 kHz substeps.
* Test note: stop-distance comparisons must step at 1 kHz — coarse 60 Hz
  frames break the ABS/thermal interplay (locked-wheel slip power spikes).

## 16. Environment: Trees, Forests & Rivers (Phase 7.4)

* **Placement** (`world::environment`): world JSON `environment` — forest
  cluster specs (lane, s-window, side, count, offsets, spread, kind) expand
  deterministically along the network (irrational golden-ratio longitudinal
  step + sinusoidal lateral jitter, **no RNG** — reload byte-identical);
  explicit landmark trees; rivers as width polylines generated to pass
  under the bridges.
* **Mechanics**: trunk discs (`treeAt`) — the bridge adapter pushes the
  player out of the disc and reflects the velocity component toward the
  trunk (restitution −0.10), edge-counted `treeHits`; rivers
  (`riverAt`) flood the contact patch (μ 0.25, roll ×20, extra u decay,
  edge-counted `waterEntries`) — **suppressed while on a bridge deck**
  (span s-window AND |lateral| ≤ deck half-extent), which is how decks
  carry the lane over the water; off-lane ground resolves to
  `SurfaceType::Grass` (field Crr 0.12, μ 0.55 from the measured table).
* Player-only: AI agents follow lanes and never query the environment.
* 3D rendering (SSR water, tree billboards/meshes) belongs to the shell
  slice; the sim exposes poses, kinds, flow polylines and contact state.

## 17. Day/Night & Lighting State (Phase 7.5)

**Geographic extension:** worlds can opt into `daylight.model = geographic`.
The NOAA fractional-year approximation uses a fixed scenario date, location and
UTC offset. It returns geometric ENU sun direction/calendar/angles; `computeSky`
uses altitude-derived artistic twilight/darkness. The browser consumes that same
direction with a player-relative light target; the moon stays stylized. Worlds
without the section keep the legacy model described below. Invalid settings fail
load; legacy hashes stay unchanged, geographic hashes also include astronomy
configuration and state. See [contract and limits](GEOGRAPHIC_SUNLIGHT.md).


* **Clock** (`world::daylight`): `TimeOfDay` hours advance deterministically
  (dayLengthS config, default 600 s real = 24 h); `sunArc` is a sinusoidal
  daylight half (peak 12:00); `darkness01` ramps through the dawn/dusk
  bands (full dark below arc −0.35); `skyColors` lerps night/dawn/day/dusk
  RGB bands for the shell lighting rig; `computeSky` couples rain into
  visibility (1 − 0.30·rain − 0.45·dark, floor 0.2).
* **Physics-adjacent plumbing**: darkness rides the Weather struct (the
  bridge writes it per frame) → cockpit **auto headlights**
  (`lightsAuto` default, effective lamp state = manual OR auto, dashboard
  reports it), AI **night speed trade** (−10% target), shell fog/visibility.
* **Streetlights**: deterministic 45 m alternating grid on sett lanes,
  generated in `loadEnvironment`; ON = darkness > 0.35 (shell queries).
* **Latent-bug fix**: world lane ids skip (10, 11) but `sampleLane` indexes
  the lane vector — environment lookups iterate by index; documented so
  future consumers never pass JSON ids ≥ lane count.

## 18. Audio Flavours (Phase 7.6)

* **Mix** (`world::audio_model` v2): pure functions of sim + cockpit +
  surface state — `AudioMix` carries the engine (cylinder-aware firing Hz,
  harmonic bank, load), turbo/intake/clatter gains, gear-mesh whine
  (frequency + gain), road noise (gain + roughness per surface, rain hiss
  only on smooth roads), skid/wind/wiper. The shell maps layers onto
  crossfaded RPM loops or synthesis; the sim never touches an audio API.
* **Flavour** (`sim::AudioFlavour` in VehicleParams, `audio` section in the
  vehicle JSON): cylinders (1–16), turbo flag, exhaust note 0.5–1.5;
  schema-validated by the vehicle-def loader.
* **Event one-shots**: the bridge edge-detects gameplay sounds (gear
  shifts, air-brake release at the stop threshold with brake input, tree
  impact, rail graze, water entry, blowout) into a capped 32-event queue;
  presentation-only (never in the state hash); shell polls names/
  intensities and clears.
* Parser lesson (recurring): a python `.replace()` on drifted source
  silently no-ops — every bulk edit must assert its anchor (two edits this
  slice landed only after assertion caught them; one wrote to the wrong
  variable and was clobbered by `def.params = p`).

## 19. Camera Rig (Phase 7.7)

* **Rig** (`world::camera_rig`): pure function of the vehicle state +
  surface roughness — speed FOV widening (0..12°, capped), lateral-g sway
  (capped ±0.35 m) + roll sway, velocity-fraction look-ahead yaw
  (0.45), acceleration pitch bob (brake dive / launch lift), roughness
  shake (surface character × speed + slip kick). The shell applies these
  to any camera; the top-down demo maps FOV→zoom and shake→jitter.
* **Surface roughness** moved into the `SurfaceSpec` table (single source
  of truth shared by road noise + camera shake) and rides `SurfacePoint`.
* **Real sound events**: pneumatic brake release (application dump >0.35 →
  <0.10 + stop-release), jake brake (throttle drop at >55% max rpm while
  moving), air door hiss (door-TARGET edge — the slew state changes every
  substep and would spam; the latch target is the driver's intent edge).

## 20. Vehicle Body Rig (Phase 7.8)

* **Declarative rig** (`world::vehicle_rig`, parsed from `body.rig` in the
  vehicle JSON): shell dims, engine placement/identity, seats, instrument
  list, and parts — each with kind (panel/door/mirror/hold/wheel/
  windscreen/screen), body-frame anchor + footprint, attachment type and
  material. Schema-validated (kinds, attachments, materials, bounds,
  ≤2 mirrors).
* **Mechanics** (pure, headless-tested): holds slew to latched targets;
  mirrors fold as a set toward a **latched target with an edge guard**
  (a toggle seen across many substeps flips once — the flip-twice-in-one-
  pass bug is exactly what the guard prevents); impacts break one mirror
  per hit, step the windscreen toward shatter, dent panels; rigReset
  restores.
* **Shell contract**: the bridge exposes the whole rig generically
  (get_body_part_count/name/kind/attach/material/x/y/w/h/state/broken +
  shell/engine/seats/instruments); the demo renders every part from its
  data anchor — nothing vehicle-specific is hard-coded in the renderer.
* Body frame: +x from the REAR bumper, y LEFT (planar convention); the
  demo subtracts length/2 for its centre-of-rotation rendering.

## 21. Testing Strategy

1. **Unit** (`tests/`): math invariants, curve peaks, thermal blow-out, ABS lock prevention, shift hysteresis, ECS lifecycle, event dispatch, replay round-trips, JSON loader validation, Jolt raycasts/slope/patch-μ, grade load shift, hill-mode downshift, articulation stability / jackknife / reverse instability, 6-DOF chassis (settle / brake / step-steer / tilt-table rollover band, 6×2/8×4 settle
  + launch, split-μ diff lock, wall-crash damage / low-speed tap / rear crash /
  engine + brake derates) (133 tests, < 6 s).
2. **Scenario bounds** (`aura_sim_cli`): physical plausibility windows (e.g. braking distance 22–60 m, grade climb/descent bounds) — run in CI.
3. **Determinism** (`aura_sim_cli determinism`, `replay-check`): bit-identical replay, per-vehicle hash match — run in CI.
4. **Data validation** (`aura_sim_cli vehicles`): every JSON definition parses and validates — run in CI.
5. **Tuning review**: Python plots from telemetry CSVs (tire curves, brake/blowout/scene traces in `docs/assets/`).

## 22. Wear & Fade Mechanics (Phase 8)

`src/aura/sim/wear_model.{hpp,cpp}` is a pure, deterministic module shared by
the planar integrator and the 6-DOF chassis: progressive, **energy-based**
degradation of the friction components (the GDD's tire-wear / hazard physics).
Both dynamics paths feed it the same quantities (slip power, friction power,
speed, load) and apply its view functions to grip, brake torque and engine
torque; nothing is scripted.

* **Tire tread wear** (per axle): Archard-style — slip work (skids, burnouts,
  ABS cycling) scrubs tread aggressively, loaded rolling distance abrades it
  slowly. `tireWearGrip` fades μ from 1.0 to `tireGripAtWorn` (0.82 default).
* **Brake pad wear** (per axle): proportional to friction work; `padTorqueFactor`
  degrades available brake torque to `padTorqueAtWorn` (0.75).
* **Brake disc temperature + fade** (per axle): friction power in, free +
  speed-proportional forced convection out. Above `fadeStartC` (320 °C) the
  bite falls linearly to `fadeMinFactor` (0.55) at `fadeEndC` (620 °C) — the
  repeated-stop fade that makes retarders/engine brakes necessary, and it
  **emerges** in the `wear` CLI scenario (6 stops from 80 km/h: discs 170→500 °C,
  stop distance grows ~7%).
* **Engine wear**: stress-weighted operating time (governor-pinned thermal
  abuse + deep-lugging cylinder pressure), degrading peak torque to
  `engineTorqueAtWorn` (0.70). Rates are game-scaled (overhaul in hundreds of
  operating hours) and JSON-tunable for career balancing.

State lives in `WearState` (inside `VehicleState` / `Chassis6dofState`), is
covered by `vehicleStateHash()` (determinism includes wear), is observable in
the telemetry CSV (`brakeTempF_C`, `padWear*`, `tireWear*`, `engWear` — plotted
by `tools/plot_run.py`), and is data-driven via the optional `wear` object in
vehicle JSON. Tests (`tests/wear_tests.cpp`) assert physical bounds: fade
lengthens repeated stops but not gentle ones, slip work dominates rolling wear,
stress outruns cruise, disc heat/cool cycles are bounded, and the hash is
stable. Remaining Phase-8 hazards (electrical faults, engine fires, side-impact
scenarios) stay open.

## 23. Sound Identities, Repair Services & Motion Polish (Phase 8)

**Per-vehicle engine identities (sound engine v3).** The game's sound path
(`tools/coach_systems.js`) now has a per-model voice table: each engine identity
(`om470_i6`, `garage_om470`, `man_d26`, `volvo_d11`, `scania_dc13`,
`scania_v8`, `isuzu_di`, `vintage_om352`, `amg_m177_v8`, `mb_m256_i6`,
`cummins_isl`) carries its own cylinder count, combustion pulse train
(cylinder-pulse periodic wave — even-fire six smoothness vs crossplane V8
unevenness), tone, clatter, turbo boost and **strength** (V8 loud > I6 > small
four at the same load). The identity comes from the authoritative sim: the
vehicle def's `engineVoice`/`engineCylinders` reach the client through the
`/state` audio block (`voice`, `cyl`, `fire` — `fire` is the cylinder-aware
firing Hz), and `mix()` uses the served firing rate over its own fallback.
Unknown ids read their configuration hint (`*_v8`, `*_i4`, `*_i6`). The whole
drivetrain event set is synthesised per load: ignition crank + catch, load/
overrun (the deceleration diesel rattle is an explicit layer), turbo spool,
pneumatic gear-shift hiss + clunk, turbo flutter, brake squeal, air release,
retarder growl, tyre scrub, wind, fuel-pump clicks and service chimes. The
DSP-worklet prototype keeps its own eight brand voices
(`tests/drive_worklet_tests.js`); the game path is verified by
`tests/engine_voice_tests.js` (voice table bounds/distinctness, firing
authoritativeness, strengths, overrun gating, snapshot mapping) plus the
browser render smoke (per-voice RMS difference, overrun A/B).

**Repair systems.** The garage mechanic session (`job_system`) now services the
friction wear §22 tracks after the engine bay, worst item first, hood-open
gated: brake pads (`kSessionBrakePads`, €240 / 6 s) and tyres
(`kSessionTires`, €1400 / 10 s) reset `WearState` on completion and are
priced like the bay parts. The dash exposes `garagePart`/`garageProgress` and
the client renders a live service strip (refuel flow + mechanic progress) with
pump/ratchet/chime one-shots. Petrol filling is the metered fuel-zone loop
(9 L/s @ €1.72/L) with client feedback. Tests: `tests/job_tests.cpp`
(`garage_session_services_bay_pads_and_tires`).

**Motion polish.** The 10 Hz dead-reckoned pose polls are interpolated at
render rate: steering-wheel/rim springs now stay active during live driving
(they were short-circuited), cockpit lean blends the smoothed pose, and the
cluster rpm/speed needles glide between polls.

## 24. Researched Sound Library, Contact Authority & Garage Upgrades (Phase 8)

**Research-grounded frequencies (sound engine v4).** The synthesis is tuned
to verified published ranges (HELLA commercial catalogue Europe 2023; NVH
engine-order literature; brake-noise taxonomy (Ferodo/SAE J2521); door-slam
time-frequency studies; pneumatic-system descriptions; tyre/road noise
literature):

| Family | Verified range | Where it lives |
| --- | --- | --- |
| Engine firing | rpm/60 x cyl/2; I6 = 3rd/6th/9th order, I4 = 2nd + 1st-order imbalance, crossplane V8 bank burble at half-order; half orders 2.5x/3.5x firing = throat | `engineLayouts` + `buildCombustionWave` |
| Injector clatter / turbo | 500-2000 Hz / 2-6 kHz | mechanical + turbo layers |
| Horns (HELLA) | S92 335/435, TE30 410/510, CA30 370, CA32 370/415, CA34 300/350, DL50 310/380, S92E 300/400 Hz | `horns` + `hornFor(voiceId)` |
| Brakes | judder 10-100 Hz, creep groan 15-500 Hz (near standstill), moan ~100 Hz, squeal 1-5 kHz, squeak >5 kHz | `groan`/`squeal` layers + pedal events |
| Door close | impact 500 Hz-10 kHz in first ~100 ms, body/cavity 30-40 Hz, panel 60-70 Hz, ~100 Hz decay; tinny 1.7-3.2 kHz band rolled off; ~0.5 s | `door_close`/`door_open`/`door_air` |
| Pneumatics | quick-release hiss 100-500 Hz core + pop, AMT vent hiss per shift, air-suspension dump valves | `air_brake_release`, `gear_shift`, `air_suspension` |
| Tyre/road | asphalt peak 700-1300 Hz (air pumping 1-3 kHz); rough surfaces shift to 200-1000 Hz snap-out + 20-500 Hz megatexture thumps | `offroad` layers (snap-out + gravel crackle) |
| UI / economy | tactile clicks 2-5 kHz (~10-20 ms), coin two-partial bell 988/1319 Hz | `button`, `menu_*`, `money*` |

All 16 bridge event names now resolve to researched transients
(`tree_impact`, `building_hit`, `vehicle_hit`, `rail_graze`, `tire_blowout`,
`water_splash`, `mud_splash`, `ford_cross`, `jake_brake`,
`handbrake_ratchet/release`, `door_air`, ...), plus client-side pedal press
length (tap vs held) and wallet chimes. Tests: `tests/engine_voice_tests.js`,
`tests/sound_layers_tests.js` (CI), browser smoke per-voice rendering.

**Swept contact authority (no interpenetration).** `polygon.hpp` gains
`sweepCircleDisc` (exact quadratic time-of-impact) and `sweepCirclePolygon`
(capsule path test + bracket/bisect TOI). `environment.hpp` exposes
`sweepObstaclesAt` (trunk discs + building footprints over the whole step
displacement); the bridge clamps movement at the time of impact and applies
the impulse there — fast motion can no longer tunnel through trees or
buildings. Physical bounds tests (`tests/contact_tests.cpp`), a `contact`
CLI scenario (90 km/h tree, 130 km/h corner, 20 Hz frames: penM = 0.0000,
byte-stable, CSV columns `penM`/`impactVn`), and the discrete probes remain
as spawn-overlap safety nets. Player-vs-AI multi-disc OBB contact already
exchanged momentum; unchanged.

**Chase camera = physics.** `AuraCoachSystems.chaseRig()` is a second-order
spring-damper boom (velocity-continuous, bounded overshoot, fov glide);
`tests/chase_rig_tests.js` asserts convergence, travel/overshoot bounds and
dt robustness. The client's scripted exponential lerp is gone.

**Garage upgrades.** `job_system` sells three priced bolt-ons in the garage
zone (brakes €320, tyres €1100, engine tune €2400; one per id): they raise
the wear-model view-function floors (pad torque 0.75→0.85 + fade resilience,
worn-tyre grip 0.82→0.88, worn-engine torque 0.70→0.80) — real physics
effects through `WearParams`. `/action upgrade_*`, dash `upgrades` bitmask,
client buy bar. Tests: `garage_upgrades_purchase_apply_and_charge`.

**Tour narration.** Original generated guide speech (`data/audio/tour/*.mp3`,
served locally from `/audio/tour/` — no remote downloads, no autoplay)
covers the five SHA-verified southern landmarks plus a welcome line. The
client projects `data/sources/southern_landmarks.json` (`/tour.json`) through
the world's `geo` frame, plays each line once per proximity visit behind the
`TOUR GUIDE` toggle, and respects the volume/mute state.
Tests: `tests/tour_voice_tests.js` (CI).

## 25. Menus HUD, Route Narrator, Motion Glide & Manufacturing Launch (Phase 8)

**Connected menu HUD.** The drawer gains Guide, Tours, Showcase, Motion,
Display and Info panes with linked sub-menus (`data-goto` navigation),
pane slide-in effects, a guide shimmer bar and rotating loading tips.
The loading screen sweeps with an animated gloss; the Guide pane is a live
route screen (route name, shimmering progress bar, distance to destination,
pulsing note).

**Route-adaptive narrator.** Choosing a route announces it from composed
clips (`route_0..4` = the five scenario routes), landmark lines adapt to
the route corridor (within 900 m of the polyline) and get an approach
prefix when ahead of the vehicle, and arrival plays a completion line.
`routeProgress()` computes nearest-polyline progress entirely client-side
from the world's `scenario.routes` + `lanes`.

**Motion continuity.** `AuraCoachSystems.poseGlider()` — velocity
feedforward + critically damped residual pursuit — replaces the exponential
blend in the 60 FPS dead-reckoning, so motion stays continuous through
stepped 10 Hz polls (bounded frame step/accel, smooth yaw, clean teleport
snaps). Pure pursuit was rejected: it lags with speed. Chase presets
(soft/normal/sport) retune the physical boom in Motion ▸.

**Speedometer alignment.** `gaugeLayout()` owns ONE angle mapping (0 at
0.76π, max at 2.24π, clamped) shared by arc, ticks and needle — the old
fixed gold arc read as a misaligned speedo. Used by the in-coach cluster
(`drawModernCoachCluster`) and the `[I]` 2D cluster mirror (previously a
dead canvas), which now draws live aligned gauges.

**Manufacturing launch system.** The MAN/Scania construction arenas carry
a LAUNCH panel: `POST /launch` clones the garage assembly template, applies
the study identity (name, engine, seats, voices), maps the casing to a
known 3D builder value, self-validates with `loadVehicleDef` (rejecting and
removing bad defs), and registers the slug in `data/vehicles/launches.json`.
Launched vehicles appear in the main menus (Fleet catalogue) and are
selectable without a career purchase. Slug sanitised `a-z0-9_-`, names
bounded.

Tests: `tests/motion_gauge_tests.js` (pose continuity + gauge alignment
bounds) and extended `tests/tour_voice_tests.js` (route clips, menu/launch
wiring) — both in CI.

## 26. Mercedes Bus Fine-Tune — Researched Drivetrain (Phase 8)

The AURA Obsidian (Tourismo-based coach) drivetrain is re-tuned to the
published Mercedes-Benz technical data while keeping every pinned research
value the manufacturing gates verify (2200 Nm / 335 kW @ 1600, wheelbase
6.09 m, turning circle 21.428 m, 295/80 R 22.5, idle 580):

| Item | Was | Now (source) |
| --- | --- | --- |
| Gearbox | 10.38–1.0, final 3.42 | **GO 250-8 PowerShift: 6.57→0.63**, progressive steps, final **3.583** (RO 440 axle, Daimler sheets) |
| Torque curve | flat-ish 2200 plateau | OM 470 Euro VI-E shape: **95% torque at 800 rpm**, plateau 950–1450, power band 1450–1900, rated 1600 |
| Governor | 2100 rpm | **1650 rpm** — end of the OM 470 power plateau; with the real ratios the ratio-limited top is 144 km/h (published coach class, and the manufacturing gearbox gate) |
| Engine brake | 980 Nm | **1975 Nm at max rpm = 341 kW** (OM 470 3-stage decompression brake, 340 kW) |
| Shift strategy | 1680/1020 | 1550/1000 (PowerShift eco inside the plateaus) |
| Aero | CdA 7.5 (truck-ish) | **6.0** (Cd ≈ 0.63 over the 2.55 × 3.68 m face) |
| Cruise | ~1720 rpm @ 100 | **1147 rpm @ 100 km/h** in 8th — the Mercedes coach economy signature |

Dynamic evidence (`./build/aura_sim_cli tourismo`): 0–80 km/h 20.4 s,
80–0 km/h 37.4 m, steady full-steer circle 21.48 m (published 21.43),
verdict green. Tests: `tests/vehicle_def_bounds_tests.cpp` (GO 250-8
endpoints & spacing, RO 440 ratio, governed-top class, OM 470 curve shape,
decompression brake, coach aero, dynamic steady-turn circle); the
manufacturing dyno/geometry gates stay the authority on the pinned data.

**Researched further ways (roadmap, not simulated yet):** Active Brake
Assist 5 + Stop&Go, Predictive Powertrain Control (GPS horizon shifting),
Sideguard Assist, TPMS, the gearbox-integrated secondary water retarder
(3500 Nm) with DBL continuous braking limiter as real deceleration
physics, ECAS smart boarding, and the OM 470 FE fuel-efficiency package.

## 27. Mercedes Framework Stack — Cockpit Automations, Cluster & Paint

The cockpit "framework stack" ships as layered Mercedes tech over the
fine-tuned drivetrain:

**Physics automations (each with bounds tests + CLI + telemetry):**
- **PowerShift E/C/M programs** (`DrivetrainState::shiftMode`): Economy
  scales the shift thresholds (`shiftUpEcoFactor` 0.88, `shiftDownEcoFactor`
  0.90), Comfort is the base map, Manual holds gears until the governor
  forces the redline upshift. `aura_sim_cli powershift` proves the bands:
  first upshift E 1367 / C 1553 / M 1600 rpm on the tourismo.
- **Ratio-aware downshift preselection**: a downshift may not land the
  engine back on the upshift threshold — without it the 1.05→0.63 overdrive
  step flapped 7th/8th forever and capped the coach at 86 km/h; with it the
  governed top is 143 km/h (published class) with zero top-gear drops.
- **ePBC electronic park brake + column-shifter auto-Park**
  (`CockpitMotion` + `stepCockpit`): Auto-Hold takes over within 0.1 s of a
  brake-held standstill (0.4 s unassisted), holds an 8% grade against
  gravity (velocity bound), releases on a move-off request (gear + throttle)
  and never releases on a neutral free-rev. `aura_sim_cli epbc` proves it;
  telemetry carries `shiftMode,parkBrake` columns.

**Cockpit presentation (Mercedes Multimedia Cockpit Interactive study):**
the live digital cluster (`drawModernCoachCluster`, signature-redraw + needle
glide) gains the OM 470 green economy band (1000–1450 r/min), the PowerShift
program letter (E/C/M), the ePBC park state and an ISO 2575 tell-tale lamp
row driven by the pure `AuraCoachSystems.tellTales()` map (red stop / amber
warning / green-blue active classes). Cockpit geometry gains the researched
MirrorCam A-pillar monitors and a GO 250-8 column-shifter R-N-D / E-C-M
readout. The HUD drives `shift_program` / `epbc_toggle` commands through the
bridge (`setShiftMode`, `toggleEpbc`).

**Outer coloring:** the factory paint range grows to three researched
finishes — AURA Obsidian (dark), Mercedes Polar White (standard delivery
white), Silver Arrow Metallic — selectable through the existing livery
system with per-finish plates and pricing.

**Manufacturing entry:** the preview opens into the manufacturing via
`/#manufacturing` (PANELS menu scrolled to the engineer's yard) and the
yard's production order presents the researched tech stack (OM 470 LA,
GO 250-8, RO 440, decompression brake, ePBC, MirrorCam) with pointers to
the `powershift`/`epbc` verification scenarios.

### 27.1 Pass 2 — Heavy Coach Presence, Rear Coverage & Precision Controls

- **Heavy look**: thicker windscreen mullion/perimeter rails (0.042/0.032 m), deeper
  grille fascia + heavier chrome blades + deeper bumper valance, massive mirrors
  (stem/blade/housing +35–45%), stronger wheels (8 lightening holes, thicker bead
  lip, double sidewall ribs, heavier hub/nuts). Stance bias nose-low/tail-high via
  front intake/plate down 30 mm, rear valance up 65 mm.
- **Rear-side coverage**: `fixedRearQuarter` now backed + widened (1.30 × 2.05 m),
  new `closedRearQuarterCorner` skins (rear equivalent of the nose quarter corners)
  and `rearQuarterUpperClosure` panels closing the gap to the roof line.
- **Roof system**: `roofRail` pair + `roofPodLouverRib` louvers over the AC pod.
- **Steering leather**: nappa-look rim wrap + twin cognac stitch seams
  (`steeringRimLeatherWrap` / `steeringRimStitchSeam`).
- **Precision controls**: seat/column nudge buttons (engineer yard + preview HUD,
  clamped to the ergonomics bounds with mm/° readouts) and tyre-pressure buttons
  (`tyre_pressure_up/down` → `/action`, ±0.05 scale steps, live kPa readout).
  `aura_sim_cli tyres` scenario + `tyre_pressure_control_stays_within_physical_bounds`
  test pin the pneumatic contract: clamp [0.40, 1.45], pressure ∝ scale, static
  deflection `0.085·swH/pRatio^0.85` monotone with bulge ∈ [0, 1].

### 27.2 Scania Irizar Review Pass — Underperformer Sweep

Full review of the Scania-powered Irizar stack (`/scania-coach`) against the
Mercedes heavy-presence bar. Verified strong already: massive swan-neck curved
mirrors (0.27 × 0.89 × 0.37 m housings + live render-to-texture reflections),
cross-stitched flat-bottom leather handwheel, sculpted rear cap + corner
returns, raised condenser crown with louvres, real wheel-arch side skins,
AM700D chassis + DC13 packaging. Three underperformers fixed:

1. **Split-screen division/seals too thin** (r 0.014–0.019): division beam now
   r 0.032, visor/lower/A-pillar seals r 0.026–0.027 — the heavy-screen bar.
2. **Seat/column adjust = sliders only**: precision nudge buttons (recline ±,
   headrest ±5 mm, tilt ±1°, reach ±5 mm) with exact mm/° readouts, clamped to
   each control's physical bounds.
3. **No tyre-pressure control**: `setTyrePressure(scale)` on the model follows
   the shared pneumatic contract (clamp [0.40, 1.45], kPa ∝ scale, static
   deflection 0.085·h/p^0.85 → body squat + sidewall bulge), with −/+/nominal
   buttons and a live kPa readout; pinned by a contract block in
   `scania_irizar_tests.js`.

### 27.3 MAN Review Pass

Underperformer sweep of the MAN Lion's Coach (studio + brand pack) against the
heavy bar: massive angular mirrors (housing 0.115 × 0.40 m, thick arms), heavy
85 mm windscreen division beam + 65 mm seals, leather handwheel rim with twin
stitch seams, seat nudge buttons with exact readouts, and the shared pneumatic
tyre pressure service (clamp [0.40, 1.45], 0.085·h/p^0.85 → body squat +
sidewall bulge) with contract tests in `man_coach_tests.js`.
