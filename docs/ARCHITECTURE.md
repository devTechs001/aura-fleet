# AuraFleet 3D — Architecture

**Version:** 0.1 (Phase 0 implemented) · See [research](research/technology_choices.md) for the *why*.

## 1. Layered Architecture (bottom-up)

```
┌─────────────────────────────────────────────────────────────────────┐
│ L5  GAME          career, economy, missions, fleet UI               │  (Phase 8)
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
├── src/aura/sim/           L2: tire_model, tire_thermal, drivetrain,
│                               abs_tc, vehicle_params, vehicle_sim,
│                               telemetry, vehicleStateHash()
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
* Dynamic 6-DOF chassis bodies are Phase 3 (see roadmap).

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

## 9. Phase-0 → Phase-3 upgrade path (same interfaces)

| Now (planar axle model) | Phase 3 (rigid-body model) |
|---|---|
| 3-DOF chassis, quasi-static transfer | 6-DOF quaternion body on Jolt, `Vec3`/`Quat` already in core |
| Per-axle virtual tire | Per-wheel raycast + `TireParams` reused verbatim |
| Fifth-wheel = Phase 3 constraint | Jolt six-DOF constraint, free yaw pivot |
| Flat ground | Heightfield/triangle meshes via Jolt queries |
| `stepVehicle(params, state, inputs, dt)` | same signature; state gains pose/inertia refs |

Because tests assert **physical bounds** (stopping distances, slip targets, grip ceilings) rather than bit-exact trajectories (except the determinism test), the upgrade path can rewrite internals without rewriting the test suite.

## 10. Coding Standards

* C++20, no exceptions outside allocation failure; no RTTI in sim.
* Warnings: `-Wall -Wextra -Wpedantic` clean.
* Units: SI everywhere (`N`, `Nm`, `m/s`, `rad`, `Pa`). Degrees only at telemetry/UI edges (`Deg` suffix).
* Naming: `PascalCase` types, `camelCase` functions, `k`-prefixed constants; namespaces `aura::core`, `aura::sim`.
* Every new physics behavior ships with (a) a unit test with physical bounds, (b) a CLI scenario demonstrating it, (c) a telemetry column if observable.
* Commits: imperative mood, reference roadmap phase (`roadmap: P2 …`).

## 11. Testing Strategy

1. **Unit** (`tests/`): math invariants, curve peaks, thermal blow-out, ABS lock prevention, shift hysteresis, ECS lifecycle, event dispatch, replay round-trips, JSON loader validation, Jolt raycasts/slope/patch-μ, grade load shift, hill-mode downshift, articulation stability / jackknife / reverse instability (57 tests, < 2 s).
2. **Scenario bounds** (`aura_sim_cli`): physical plausibility windows (e.g. braking distance 22–60 m, grade climb/descent bounds) — run in CI.
3. **Determinism** (`aura_sim_cli determinism`, `replay-check`): bit-identical replay, per-vehicle hash match — run in CI.
4. **Data validation** (`aura_sim_cli vehicles`): every JSON definition parses and validates — run in CI.
5. **Tuning review**: Python plots from telemetry CSVs (tire curves, brake/blowout/scene traces in `docs/assets/`).
