# AuraSim UE5 Plugin (presentation-gate spike A scaffold)

Unreal Engine 5 plugin that links the **same engine-agnostic simulation core**
the Godot GDExtension uses (`engine/godot/aura_bridge.hpp` — plain doubles, no
engine types). UE5 reads poses/telemetry per frame; the simulation is
authoritative and stays headless-testable.

## Status (honest)

This directory is a **scaffold compiled against documented UBT conventions**,
not a UE-SDK-verified build: the sandbox has no Unreal SDK (Epic-locked
distribution), so `AuraSim.Build.cs`, the module and the component follow the
standard UE 5.4 plugin layout but have **not** been compiled here. Verification
path (one command in a UE environment): copy `engine/ue5/` into
`<Project>/Plugins/AuraSim/`, build the four AuraSim static libs for the
target platform into `build/ue5/<Platform>/` (same CMake toolchain), regenerate
+ compile.

## Layout

- `AuraSim.uplugin` — plugin descriptor (Runtime module, Engine 5.4).
- `Source/AuraSim/AuraSim.Build.cs` — links `build/ue5/<Platform>/libaura_*.a`.
- `Source/AuraSim/Public/AuraSimLoopComponent.h` / `Private/*.cpp` —
  `UAuraSimLoopComponent : UActorComponent` mirroring the GDExtension API
  (`LoadWorld`, `StepSeconds`, pose/speed/distance getters).
- `Private/AuraSim.cpp` — module boilerplate.

## Retention policy (ADR)

Godot 4.6 GDExtension is the chosen Phase-6 shell; this UE5 track stays
compile-ready for **one quarter** after the decision, then is archived.
