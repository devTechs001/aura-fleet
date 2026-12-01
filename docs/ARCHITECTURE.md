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
│ L2  SIMULATION    AuraSim: tire model, thermal/pressure, drivetrain,│  ✅ Phase 0-3
│                   ABS/TC, vehicle integrator, articulation,         │
│                   telemetry/replay                                  │
├─────────────────────────────────────────────────────────────────────┤
│ L1  RUNTIME       deterministic scheduler, ECS-lite, events,        │  ✅ Phase 0-2
│                   config, resource handles                          │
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
│                               telemetry
├── apps/aura_sim_cli/      headless scenario runner (accel, brake,
│                               stepsteer, blowout, traction, coach,
│                               tire-curve, determinism)
├── tests/                  30 unit tests (core + sim, dependency-free)
├── tools/                  Python: tire_curves.py, plot_run.py
├── docs/                   GDD, research, architecture, roadmap, assets/
└── .github/workflows/ci.yml  build + ctest + determinism smoke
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

## 5. Phase-0 → Phase-3 upgrade path (same interfaces)

| Now (planar axle model) | Phase 3 (rigid-body model) |
|---|---|
| 3-DOF chassis, quasi-static transfer | 6-DOF quaternion body on Jolt, `Vec3`/`Quat` already in core |
| Per-axle virtual tire | Per-wheel raycast + `TireParams` reused verbatim |
| Fifth-wheel = Phase 3 constraint | Jolt six-DOF constraint, free yaw pivot |
| Flat ground | Heightfield/triangle meshes via Jolt queries |
| `stepVehicle(params, state, inputs, dt)` | same signature; state gains pose/inertia refs |

Because tests assert **physical bounds** (stopping distances, slip targets, grip ceilings) rather than bit-exact trajectories (except the determinism test), the upgrade path can rewrite internals without rewriting the test suite.

## 6. Coding Standards

* C++20, no exceptions outside allocation failure; no RTTI in sim.
* Warnings: `-Wall -Wextra -Wpedantic` clean.
* Units: SI everywhere (`N`, `Nm`, `m/s`, `rad`, `Pa`). Degrees only at telemetry/UI edges (`Deg` suffix).
* Naming: `PascalCase` types, `camelCase` functions, `k`-prefixed constants; namespaces `aura::core`, `aura::sim`.
* Every new physics behavior ships with (a) a unit test with physical bounds, (b) a CLI scenario demonstrating it, (c) a telemetry column if observable.
* Commits: imperative mood, reference roadmap phase (`roadmap: P2 …`).

## 7. Testing Strategy

1. **Unit** (`tests/`): math invariants, curve peaks, thermal blow-out, ABS lock prevention, shift hysteresis — 30 tests, < 2 s.
2. **Scenario bounds** (`aura_sim_cli`): physical plausibility windows (e.g. braking distance 22–60 m) — run in CI.
3. **Determinism** (`aura_sim_cli determinism`): bit-identical replay — run in CI.
4. **Tuning review**: Python plots from telemetry CSVs (tire curves, brake/blowout traces in `docs/assets/`).
