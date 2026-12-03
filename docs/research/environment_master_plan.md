# Environment Master Plan — research pass (physics, geo, mechanics, sounds)

This is the consolidated research pass that precedes the environment
engineering slice. It consolidates the earlier first-pass notes
(`environment_first_pass.md`, `environment_followup.md`,
`environment_mechanics.md`, `kenya_africa_routes.md`) into one master plan
covering the four pillars the project asked for: **physics, geo, mechanics
and sounds**. Everything here is design guidance for a game simulation, not
calibration data, an engineering certification, or a claim of photorealism.

Scope of this pass (the "one-shot" slice that follows):

| Area | What this pass delivers |
|---|---|
| Weather | **Snow** joins rain/fog/sunny: accumulation, melt, grip, AI speed trade, visibility |
| Rivers | **Flowage physics**: depth/slope-aware current, flood rise/decay, terrain-driven bed slope, flow sound |
| Roads | **Regional wear/tears** (ruts, cracking, raveling zones) with grip + roll + roughness effects, weather-driven texture factors |
| Terrain | **Heightfield field** (mountains/hills) from deterministic noise, used for scenery, river-bed carving and flow slope |
| Cities | **Skyscraper + market** building kinds, market crowd ambience |
| Day/night | **Moon** arc, phase, illumination and moonlight |
| Sounds | **Environmental ambience model**: wind, rain, river flow, forest, city hum, market — layered, physics-driven |

## 1. Physics

### 1.1 Road surface friction and rolling resistance (existing)

The project already resolves surfaces through measured tables (asphalt,
sett, gravel, dirt, mud, grass, sand, rock) with weather blending and a
dirt→mud flip above rain 0.35 (`surfaces.hpp`). Friction reaches the tire
model through `VehicleState::muAxle`, rolling resistance through
`rollResistScale`. This pass adds **snow** as a further weather layer on top
of the same paths (§1.4) and **regional wear** as a per-lane modifier (§1.5).

### 1.2 Water flow: the Saint-Venant / shallow-water foundation

River flow is governed by the shallow-water (Saint-Venant) equations —
mass and momentum conservation for a depth-averaged free surface. The 1-D
form used for open-channel flow is [1](https://en.wikipedia.org/wiki/Shallow_water_equations):

- **Continuity:** ∂A/∂t + ∂(A·u)/∂x = 0 (water volume conserved)
- **Momentum:** ∂u/∂t + u·∂u/∂x + g·∂ζ/∂x = −(P·τ)/(ρ·A) (gravity + bed shear)

with depth `h = ζ − z_b`, bed slope `S = −dz_b/dx`, and the hydrostatic
pressure head `½gh²` that makes deeper water push harder downstream.
Small disturbances travel at the **celerity** `c = √(g·h)`; the ratio
`Fr = u/c` is the **Froude number** (subcritical < 1, critical = 1,
supercritical > 1). Steady uniform flow follows **Manning's formula**
`V = (1/n)·R^(2/3)·S^(1/2)` [2](https://github.com/karmorekshitija/FloodSWE-1D) —
velocity rises with the square root of bed slope and the 2/3 power of the
hydraulic radius (≈ depth for wide channels).

**Engineering decision for the slice.** A full finite-volume solver
(Godunov/HLL, MUSCL, adaptive CFL) is offline-film-grade cost [3](https://github.com/biswashk920/1D-Saint-Venant-River-Routing).
For a driving game the honest model is a **kinematic flow field**: authored
base velocity, scaled per-point by a Manning-like depth/slope factor
`V = V₀ · (h/h₀)^(2/3) · √(S/S₀)`, with a deterministic **flood level**
that rises under rain and decays. Current direction comes from the river
polyline tangent (existing `riverCurrentAt`). Vehicle interaction keeps the
existing relaxation drag, now scaled by local depth (deeper water = stronger
current pull) — this is flowage *mechanics*, not buoyancy. Flood propagation
across terrain is explicitly out of scope for this slice (documented
boundary; full SWE flooding is a future hydrology pass).

### 1.3 Tire–snow mechanics

Field measurements of winter road friction [4](https://www.researchgate.net/publication/283708550_Lateral_Coefficient_of_Friction_for_Characterizing_Winter_Road_Conditions)
[5](https://doi.org/10.1080/10298436.2022.2148160) give the regime we model:

| Condition | Friction coefficient (measured bands) |
|---|---|
| Dry asphalt | 0.80–0.90 |
| Snow (fresh/loose) | 0.25–0.30 |
| Compacted snow / snow slab | 0.20–0.25 |
| Ice | 0.10–0.20 |

Snow accumulation on dry asphalt reduced lateral friction by **69% (light),
75% (moderate), 81% (heavy)**; friction falls monotonically with snow depth
[4](https://www.researchgate.net/publication/283708550_Lateral_Coefficient_of_Friction_for_Characterizing_Winter_Road_Conditions).
Mechanisms: tire **plowing** of loose snow, **adhesion** to compacted snow,
and **melt-water lubrication** from frictional heating (which is why light
snow can compact toward ice) [6](https://doi.org/10.3390/wevj16080466).
Snow also adds **sinkage rolling resistance** — the tire compresses and
displaces the layer — and traffic **compacts** fresh snow into a slicker
slab.

**Engineering decision.** Snow is a multiplier on the resolved surface:
`mu·(1 − 0.70·accum)`, floored at 0.22 (heavy snow ≈ 0.25 on asphalt,
matching the measured band); rolling scale `1 + 2.0·accum` (sinkage drag);
accumulation is retained state with rain/sun melt (§1.5). This is a
gameplay approximation — no temperature model, no compaction history per
axle.

### 1.4 Terrain heightfields (mountains, hills)

Procedural terrain is a heightmap — a 2D grid of elevation — built from
**fractal Brownian motion**: layered octaves of value/Perlin noise with
lacunarity ≈ 2 and persistence ≈ 0.5, four to eight octaves, with power
redistribution to sharpen peaks and terrace/plateau shaping [7](https://www.abratabia.com/procedural-generation/procedural-terrain.php)
[8](https://salivity.github.io/game-development/article/algorithms-for-procedural-terrain-heightmaps).
Raw fBm looks "pillow-soft"; realism comes from post-processing:
**hydraulic erosion** (virtual raindrops flowing downhill, carving valleys and
alluvial fans) and **thermal erosion** (material sliding down slopes steeper
than the angle of repose ≈ 40°) [9](https://immersion-3d.com/tech/procedural-terrain-generation/).

**Engineering decision.** The slice ships a deterministic **value-noise
heightfield** (seeded hash, fBm with a ridge term for mountain lines, power
redistribution) authored or generated from world JSON. It is the *geometry
and flow authority* for scenery: bilinear `heightAt`/slope sampling,
terrain-driven **river bed slope** (a river's Manning slope is derived from
the terrain gradient along its polyline when no bed slope is authored), and
terrain-carved river beds for the shell. The planar road graph stays
authored — a drivable heightfield with road vertical alignment is explicitly
future work (already flagged in `environment_first_pass.md`).

### 1.5 Tree wind resonance

Hierarchical branch motion under a wind field (GPU Gems tree-wind
[10](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-6-gpu-generated-procedural-wind-animations-trees))
is already represented in the shell. This pass adds the **acoustic side**:
forest rustle is driven by wind strength and tree proximity (§4), keeping
trunk collisions physical (existing disc obstacles) while crowns sway.

## 2. Geo

### 2.1 Kenya-first, then Africa (existing)

`kenya_africa_routes.md` maps the real network: **A-class** international
trunks (A109 Mombasa–Nairobi, A104, A2 Thika Road), **B-class** national
trunks, **C/D/E** district and county roads (mostly unpaved), and the
**TAH 8 Lagos–Mombasa** corridor as the world's spiritual mainline. The
current world implements the expressway ring, city streets, connectors,
village/forest roads and a gravel shortcut with matching classes. This pass
adds the geographic texture the classes imply: regional **wear** on the
lower classes (D/E/SPR — potholes and rutting are endemic there), and
**terrain** that matches Kenya's actual relief.

### 2.2 Relief: highlands, mountains, hills

Kenya's geography is the reference: the **Great Rift Valley** wall, the
**Aberdare Range** and **Mount Kenya** massif (5,199 m), the Mau Escarpment,
and the elevated interior plains (1,500–2,500 m). The slice's heightfield
generation uses a ridge-noise profile: low rolling hills near the playable
area, a distant mountain ring (visual), and terrain slope feeding river
hydrology. This is **fictional, not surveyed** — the world is a training
loop, and the heights are authored/generated art direction, not a DEM.

### 2.3 Rivers

Real Kenyan rivers (Tana, Athi/Galana, Mara, Ewaso Ng'iro) are seasonal,
slash across the plains, and flood in the rains — which is exactly the
behavior modeled: base flow, rain-driven **flood rise**, fords at authored
shallow crossings, and deep-water grip collapse off the ford.

## 3. Mechanics

### 3.1 Road wear and tears (regional distress)

Pavement distress is classified by FHWA's LTPP manuals [11](https://www.fhwa.dot.gov/publications/research/infrastructure/pavements/ltpp/13092/004.cfm)
[12](https://wsdot.wa.gov/sites/default/files/2021-10/AsphaltPavementBook.pdf):
**rutting** (wheel-path depression, low < ½", medium ½"–¾", high > ¾"),
**alligator/fatigue cracking**, **longitudinal/transverse cracking**,
**raveling/aging** (aggregate dislodging), and **patching/potholes**;
serviceability falls with **IRI** roughness (good < 95 in/mi, fair 95–170,
poor > 170). Ruts fill with water after rain and polish under traffic.

**Engineering decision.** The slice adds authored **road-wear zones**
(lane + arclength window + severity 0..1). Mechanics: `mu` multiplier
`1 − 0.25·severity`, rolling bump `+1.0·severity`, roughness (road-noise +
camera-shake character) and crack/rut visuals for the shell. This is
distinct from potholes (discrete jolts) and from construction sites
(gravel dip) — wear is a *continuous* regional degradation, which is what
"tears/wear in some regions" asks for.

### 3.2 Road textures that depend on weather

The shell needs per-surface, weather-driven material factors so textures
respond to conditions: **wet sheen** (surface wetness → low roughness +
reflection), **snow cover** (accumulation → white tint, muffled texture),
**mud film** (dirt→mud flip), and **dust** (dry loose surfaces). The sim
exposes these as state (`SurfacePoint` gains snow/wet/spray factors) rather
than baking them into assets — the art pass consumes the state.

### 3.3 River flowage mechanics

- **Current field:** tangent × Manning-scaled speed, depth-dependent.
- **Flood:** rain raises `flood01`, widening and deepening the water; grip
  collapse and drag scale with flooded depth; fords stay drivable (authored
  shallow crossings keep most grip).
- **Splash/wake:** intensity from speed × depth × entry edge — feeds particles
  and the flow sound.
- **Bridges:** decks stay dry (deck suppression within the bridge lateral
  extent) — existing behavior retained.
- **Boundary:** no buoyancy solver, no erosion of the road, no flood
  propagation onto terrain in this slice.

### 3.4 Snow mechanics

Accumulation rises under snowfall (retained state), melts under **rain**
(fast) and **sun warmth** (slow, daylight-driven), compacts under traffic
implicitly through the accumulation factor. Effects: grip multiplier,
rolling sinkage, AI speed trade, visibility, muffled road noise, snow creak
ambience.

### 3.5 Cities, markets, street furniture (existing + extensions)

Buildings (blocks, warehouses, sheds, towers, malls, shops) already exist
with clearance rules and collision. This pass adds **skyscraper** towers for
city centers (taller extrusions, the "sky scrapers" requirement) and
**market** buildings (kind + crowd ambience + stall rendering for the
shell). Streetlights, crossings, traffic lights, humps, toll plazas, gas
stations exist; markets are the new street-furniture type.

## 4. Sounds

### 4.1 The layered ambience model

Professional environmental audio is layered, not a single loop
[13](https://devforum.roblox.com/t/ambientsorcery%E2%80%99s-tutorial-1-creating-compelling-environmental-audio/3507022)
[14](https://online.berklee.edu/takenote/how-to-make-your-interactive-game-soundscapes-come-alive/)
[15](https://sonusgearflow.com/sounddesign/game-audio-immersive-soundscapes):

1. **Base bed** — continuous, unidentifiable undercurrent that defines the
   space (wind in open country, city hum between towers, river wash).
2. **Mid layer** — semi-random texture events (tree rustle, water movement,
   distant traffic, market walla).
3. **Foreground** — identifiable spot effects (splash, creak, horn).

Ambience must **duck** under gameplay audio, vary with **time of day**
(daytime birds/activity, nighttime crickets/hum), and avoid repetition via
variation. The slice implements the *sim side*: a deterministic
`AmbienceState` (wind, rain, river, forest, city, market, snow) computed
from weather, speed, time-of-day and proximity — the shell maps these to
layered audio nodes (the existing AudioSys already synthesizes vehicle
audio; ambience layers are additive).

### 4.2 Environmental sound sources

| Layer | Drivers | Notes |
|---|---|---|
| Wind | wind strength × open exposure | gusts from the wind field; tree sway coupling |
| Rain | rain01 | steady bed; hiss couples to surface moisture |
| River flow | proximity × current speed × depth | flow "wash" rises with flood; splash on entry |
| Forest | tree proximity × wind | rustle mid-layer; resonance character |
| City hum | building/city proximity | low tonal bed, night boost |
| Market | market proximity | crowd murmur (walla), daytime-weighted |
| Snow | snow01/snowAccum | muffled world + snow creak under tires |

`sounds.do` (the resource linked with the request) is **not reachable from
this sandbox**; the model above follows the published ambience-layering
practice instead. Vehicle audio (engine harmonics, road noise, skid,
events) already exists and is untouched.

## 5. Engineering plan for the slice (what ships)

**Sim-side (headless-tested, deterministic):**
- `Weather`: snow01, snowAccum01, wind01, accumulation/melt stepping, snow
  grip/speed/visibility factors.
- `daylight`: moon arc, phase, illumination, moonlight, exposed in `SkyState`.
- `environment`: river depth/bedSlope/flood + flow field (Manning-scaled),
  `RoadWear` zones, skyscraper/market building kinds.
- `terrain` (new): deterministic seeded heightfield, bilinear sampling,
  terrain-driven river slope, JSON authoring.
- `ambience` (new): layered environmental sound state from weather/speed/
  proximity/time.
- Bridge: snow/wear/river-flow physics in the 1 kHz substep; new state
  getters (moon, river flow/flood, wear, terrain, ambience).

**Shell-side:**
- 3D web client: moon disc with phase, snow overlay, river flow/flood
  rendering, terrain hills, wear zones, market stalls, ambience HUD bars.

**Data:**
- World JSONs: river depth/slope, road-wear zones, terrain seed/knobs,
  skyscraper + market placement, weather defaults.

**Boundaries (honest):** no full SWE flood solver, no buoyancy, no drivable
heightfield roads, no volumetric clouds, no photometric lighting, no
surveyed Kenyan map. Each is a documented future phase.

## 6. References

[1] Shallow water equations — Wikipedia: https://en.wikipedia.org/wiki/Shallow_water_equations
[2] FloodSWE-1D (1-D Saint-Venant, Manning, Froude): https://github.com/karmorekshitija/FloodSWE-1D
[3] 1D-Saint-Venant-River-Routing (Godunov/HLL, CFL): https://github.com/biswashk920/1D-Saint-Venant-River-Routing
[4] Salimi et al., Lateral coefficient of friction for characterizing winter road conditions, Can. J. Civ. Eng. 2016: https://www.researchgate.net/publication/283708550_Lateral_Coefficient_of_Friction_for_Characterizing_Winter_Road_Conditions
[5] Li et al., Dynamic variation of tire–pavement friction under icy/snowy conditions, Int. J. Pavement Eng. 2023: https://doi.org/10.1080/10298436.2022.2148160
[6] Enhanced tire–snow sinkage modeling, WEVJ 2025: https://doi.org/10.3390/wevj16080466
[7] Generating Procedural Terrain (fBm, power redistribution, terraces): https://www.abratabia.com/procedural-generation/procedural-terrain.php
[8] Algorithms for Procedural Terrain Heightmaps: https://salivity.github.io/game-development/article/algorithms-for-procedural-terrain-heightmaps
[9] Procedural Terrain Generation for Virtual Environments (erosion, biomes, LOD): https://immersion-3d.com/tech/procedural-terrain-generation/
[10] GPU Gems 3, Ch. 6 — GPU-Generated Procedural Wind Animations for Trees: https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-6-gpu-generated-procedural-wind-animations-trees
[11] FHWA LTPP Distress Identification Manual (glossary): https://www.fhwa.dot.gov/publications/research/infrastructure/pavements/ltpp/13092/004.cfm
[12] WSDOT Pavement Surface Condition Field Rating Manual (rutting/cracking severity): https://wsdot.wa.gov/sites/default/files/2021-10/AsphaltPavementBook.pdf
[13] AmbientSorcery — Creating Compelling Environmental Audio (base bed / mid / foreground): https://devforum.roblox.com/t/ambientsorcery%E2%80%99s-tutorial-1-creating-compelling-environmental-audio/3507022
[14] Berklee Online — How to Make Interactive Game Soundscapes Come Alive (2D/3D beds, ducking): https://online.berklee.edu/takenote/how-to-make-your-interactive-game-soundscapes-come-alive/
[15] SonusGearFlow — Game Audio: Creating Immersive Soundscapes (layered ambience): https://sonusgearflow.com/sounddesign/game-audio-immersive-soundscapes

Plus the project's earlier passes: `environment_first_pass.md` (surfaces,
verges, clouds), `environment_followup.md` (tolls, lighting, drainage,
verge management), `environment_mechanics.md` (humps, rivers, trees),
`kenya_africa_routes.md` (route classes, TAH grid).
