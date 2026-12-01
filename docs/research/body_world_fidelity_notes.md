# Research Notes — Bodies, Garages & World Fidelity (Phase 7 scope)

Feeds the Phase-7 roadmap slice decisions. Sources visited December 2025.

## 1. Vehicle audio ("natural sounds / flavours")

**Industry standard = layered, physics-driven crossfaded sound sets.**
- Project CARS / Forza interview (designingsound.org, 2014): "well over one
  hundred separate wave files" per car, layered and crossfaded and *played
  by physics inputs*; Forza drives audio from "hundreds of physics based
  parameters … RPM (independently for engine, turbo, supercharger,
  transmission), throttle position, engine load, torque, boost pressure,
  clutch position, gear selection".
- Two implementation families: **crossfaded loops** (most common) and
  **granular synthesis** (spectral grains); crossfaded loops win for
  resonances/crackle content.
- VehicleNoiseSynthesizer (Unity OSS): two-neighbour **constant-power
  crossfade** (cos²+sin²) between RPM-tagged clips, cylinder-aware pair hold
  timing — a good minimal pattern for a homemade renderer.
- Procedural fallback stack (Engine-Sound-Simulator OSS): firing-frequency
  harmonic bank + sub-bass + throttle-proportional intake noise + RPM-
  proportional mechanical clatter + idle "lope" LFO + exhaust convolution IR.

**Decision for AuraSim:** keep the sim purely parametric — expose per-layer
gains (firing harmonics index, load, turbo whine, gear whine, intake, road
noise per surface, event one-shots like door/wiper/air-brake) plus a
per-vehicle *flavour profile* (cylinders, turbo flag, exhaust note) in the
vehicle JSON; the shell owns samples/synthesis. This preserves the
engine-agnostic layer contract.

## 2. Day/night, lighting, reflections (Godot 4.x)

- Sun = DirectionalLight3D rotated by time of day; lerp color bands
  (dawn/day/dusk/night), **disable the sun below the horizon** (perf);
  adjust ambient/indirect energy on the existing WorldEnvironment at runtime
  (r/godot night-time thread). Moonlight = second directional light, blue
  tint, also disabled below horizon.
- Headlights = SpotLight3D per lamp; street lamps = OmniLight3D.
- Water: Godot has **no built-in planar reflection**; quick path = SSR in
  WorldEnvironment (works well on low-roughness water); rivers = **Waterways**
  plugin (river mesh + UV flow maps); true planar mirror = gd_planar_reflections
  addon; static sky reflections = ReflectionProbe. Wet-road sheen at night =
  low-roughness road material + SSR rather than a planar plane.
- Scope note: these are shell-side only; the sim exposes sun elevation,
  darkness factor, headlight state, surface wetness.

## 3. Garage / mechanic gameplay

Car Mechanic Simulator loop (2021/2026 guides): work order → **diagnose
(inspect/scan) before disassembly** → remove → replace/repair → **test
drive**; repairs teach real vehicle architecture; part counts in the
thousands. AuraSim's session model mirrors the loop at truck scale:
hood-open gate (inspection), worst-part-first ordering, priced repairs with
real durations, dashboard SERVICE DUE lamp, bay wear driven by distance/rpm/
dust (no arbitrary timers), power derate as the physical consequence.

## 4. Camera rig ("camera animations with steering effect")

- Speed feel: widen FOV with speed (58°→~70°) — "cheap and probably the
  biggest gain for the sense of speed" (vrigstad issue #775); add subtle
  shake at speed; respect reduced-motion.
- Cockpit cam (vrigstad PR #124): fixed cockpit position, look-ahead point
  down the road, head turns a *fraction* (0.45) toward travel direction,
  slight downward pitch to show dash/road.
- AuraSim v1: sim-side rig state = steering sway (lateral g), speed FOV
  factor, look-ahead yaw, suspension bob from pitch/roll — pure math the
  shell applies to any camera.

## 5. Road surfaces (offroad / muddy / dry)

Measured tables (hpwizard.com tire friction & rolling resistance;
presticebdt tire model page):
- Rolling resistance Crr: asphalt/concrete **0.008–0.013**, rolled gravel
  **0.02–0.025**, unpaved road **0.05**, field **0.10–0.35**.
- Peak friction: gravel **0.60** (slide 0.55); earth road dry ≈ gravel;
  wet mud ≈ 0.30–0.40 (engineering estimate, consistent with field values).
- Weather coupling: rain on dirt → mud (mu drops toward 0.35, Crr rises);
  dry gravel keeps mu ≈ 0.60 with high Crr; wet asphalt 0.5–0.7 (already in
  Weather: mu ×(1−0.35·rain)).
- Per-lane `surface` tags in world JSON → mu multiplier + rollResist
  multiplier + shell texture tag + audio surface class.

## 6. What this means for the roadmap

Sim-side first (owned, tested, deterministic): body parts/interlocks, engine
bay + mechanic sessions, surface types, day/night state, audio layer gains,
camera rig state. Shell-side second: Godot materials/textures, lighting rig,
water, samples. The Phase-7 roadmap slices follow exactly this split.
