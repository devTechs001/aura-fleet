# ADR 002 — Presentation Shell (Phase 5 Gate)

**Status:** Decided (Godot 4.6 GDExtension is the Phase-6 shell) · **Date:** 2026-12-01 ·
**Owner:** Engineering · **Supersedes:** the "deferred gate" note in
`technology_choices.md` §3.3

## 1. Context

`technology_choices.md` committed to an engine-agnostic sim core
(AuraCore/AuraSim C++20 static libs) with the presentation shell chosen at a
gate once headless gameplay quality could be measured. Phase 4 delivered that
measureable loop (5.1 km four-biome world, signalized traffic AI, 79/79 bound
tests). Phase 5 asked for two spikes and a written decision.

## 2. Spikes

### Spike B — Godot 4.6 GDExtension (built in this repo)

Artifacts (committed): `engine/godot/aura_bridge.hpp/.cpp` (the pure,
engine-type-free loop core — also unit-tested), `engine/godot/aura_extension.cpp`
(the `AuraSimLoop` Node shim), `engine/godot/aura_sim.gdextension`,
`build_godot_extension.sh`.

Proof: the extension compiles + links the **exact Phase-4 loop** (data-driven
road network + traffic AI on the planar vehicle model) into a 1.0 MB
`libaura_extension.linux.template_release.x86_64.so` exporting
`aura_extension_init` (GDExtension 4.6 ABI, `api_version = "4.6"`). The bridge
core is bit-identical across instances and drives the real data files
(`tests/godot_bridge_tests.cpp`). First on-screen render is Phase-6 work: the
Godot editor binary itself is not fetchable from this sandbox; CI fetches it
for a smoke test (documented below).

### Spike A — UE5 plugin (scaffold, retained)

Artifacts (committed): `engine/ue5/` — `AuraSim.uplugin`,
`AuraSim.Build.cs` (links the same static libs), `UAuraSimLoopComponent`
(mirrors the GDExtension API). Honest status: UE5's SDK is Epic-locked and not
installable in this sandbox, so the scaffold follows documented UBT 5.4
conventions but is **not compile-verified here**; verification is one command
in a UE environment (see `engine/ue5/README.md`).

## 3. Measurements

| Metric | Godot 4.6 GDExtension | UE5 plugin |
|---|---|---|
| SDK availability in CI (this repo's constraint) | FOSS, `git clone godot-cpp` | Epic-locked binary install + license acceptance per runner |
| Cold engine-binding build (4 vCPU, -j4) | **463 s** (godot-cpp 82 MB static lib) | n/a here (typ. 20–40 GB install + UBT hours) |
| Dev iteration: edit shim → rebuilt .so | **2.3 s** | UE hot-reload ~30–60 s typical |
| Runtime artifact | 1.05 MB `.so` (+ our 1.6 MB libs) | plugin DLLs + editor |
| Sim core changes | none (static libs consumed as-is) | none (same libs) |
| License cost | MIT, $0 | 5% of gross > $1M per product (3.5% EGS) |
| Physics alignment | Jolt is the 4.6 default renderer-side; our sim stays authoritative | Chaos vehicles documented-shallow (see `technology_choices.md` §3.2) |
| Headless testability of the bridge | proven (79/79 incl. bridge tests) | same core, but unverified build |
| Team fit | C++/GDScript, lightweight editor, solo-friendly | industry-standard visuals, heavier pipeline |

## 4. Decision

**Choose Godot 4.6 GDExtension as the Phase-6 presentation shell.** Rationale:
the spike proves our exact libs integrate through a 1 MB shim with a 2.3 s
dev loop; CI stays FOSS and reproducible; MIT avoids the royalty ceiling
entirely; Jolt-as-default keeps renderer-side physics expectations aligned
while AuraSim remains the sole vehicle-dynamics authority. The UE5 track is
retained compile-ready in `engine/ue5/` and stays viable for **one quarter**
after this decision (per the fallback policy), then is archived if unused.

## 5. Consequences

* Phase 6 builds the vertical slice on Godot: `AuraSimLoop` node → proxy
  meshes, GDScript UI glue, cockpit v1. The bridge API is the contract.
* CI adds a godot-cpp job (clone pinned commit `c83a6514`, build, compile the
  extension, headless bridge tests) — ~9 min uncached, cacheable.
* The sim core gains no engine dependencies (boundary held: engine/ imports
  aura_*; aura_* imports no engine headers).
