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
