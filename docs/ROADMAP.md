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

## Phase 2 — Jolt Integration · ~2 weeks

- [ ] Vendor Jolt (git submodule, GitHub-fetchable), deterministic-mode build preset
- [ ] Chassis → 6-DOF Jolt rigid body; keep AuraSim tire forces, write them into the body
- [ ] Heightfield ground query; wheel raycasts
- [ ] Headless terrain strip scenario (grades, kerbs, potholes)
**Exit:** truck climbs a 6% grade and descends with engine brake + retarder; test bounds on gradeability.

## Phase 3 — Heavy Vehicle Fidelity · ~3–4 weeks

- [ ] Per-wheel tires, kinematic suspension (camber/toe), anti-roll bars
- [ ] Tractor-trailer articulation via fifth-wheel constraint; jackknife + rollover behavior
- [ ] 8×4 / 6×2 axle configurations, retarder, differential lock, reverse gear
- [ ] GDD roster v1 as data: 3-axle sleeper cab, rigid truck, coach, midibus
- [ ] Damage model v1: crash impulses → component damage → handling effects
**Exit:** jackknife emerges under harsh braking out of line; rollover threshold matches published truck data ±15%.

## Phase 4 — World Data & Traffic (L3) · ~3 weeks

- [ ] Road spline network editor (or DCC exporter) → lane graph + surface μ + speed limits
- [ ] Terrain streaming tiles; city block prototype, village, forest trail, highway segment (GDD §4)
- [ ] Traffic AI: lane following, intersections, hazard reactions (GDD "living world")
- [ ] Weather system → `muSurface` + visibility modifiers
**Exit:** 5 km loop with all four biome types; AI traffic obeys lights; rain changes braking distances (test bound).

## Phase 5 — Presentation Gate · ~1 week spike + decision

- [ ] Spike A: AuraCore/AuraSim as **UE5 plugin** (static lib + component bridge, World Partition map)
- [ ] Spike B: same libs as **Godot 4.6 GDExtension**
- [ ] Measure: iteration time, visual ceiling, team fit, CI cost
- [ ] **Decision gate** → ADR updated; losing track stays viable for one quarter
**Exit:** written ADR with measurements; chosen shell renders the Phase-4 loop with our physics.

## Phase 6 — Vertical Slice · ~6–8 weeks

- [ ] Driveable truck in chosen shell: cab view, interactive cockpit v1 (switches, dash, doors — GDD §5)
- [ ] One delivery job end-to-end: load → route → hazards → park → pay
- [ ] Fuel points, wash park, garage visit (GDD §6 loop closed)
- [ ] Audio v1 from sim state (engine rpm/torque, slip energy skids)
- [ ] FFB wheel support
**Exit:** a stranger plays 30 minutes without docs and asks to play again.

## Phase 7 — Simulation Depth & Polish · ongoing

- [ ] Tire wear, brake wear/fade, engine damage,-electrical faults; emergency scenarios (GDD hazards)
- [ ] Bus route mode: passenger satisfaction tied to smoothness metrics (we already compute `ay`, jerk)
- [ ] Advanced weather (snow accumulation, fog), night lighting
- [ ] Photo mode, replays, ghost runs

## Phase 8 — Career & Fleet · ~4 weeks

- [ ] Garage hub, AI drivers, contracts with cargo types/deadlines (GDD §6)
- [ ] Economy balancing via telemetry (fuel, wear, wages)
- [ ] Save/load (deterministic snapshots)

## Phase 9 — Ship Early Access

- [ ] Steam page, demo build, performance budget pass (1 kHz sim LOD for AI vehicles)
- [ ] Console port evaluation

---

### Cadence rules

1. **Every phase ends with CI green + docs updated.** No exceptions.
2. Simulation changes land with bound-based tests; visual-only changes never touch L2.
3. The engine decision (Phase 5) is the only gate that can pause L3 work.
