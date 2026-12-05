# Terrain grass and sky — research and direct implementation

**2026-12-04 · implemented in the Three.js development preview.** This is a
synthetic environment-rendering slice, not surveyed Kenyan land cover, a licensed
DEM acquisition, a weather observation or a change to road/suspension physics.

## 1. Research: why there cannot be just one grass texture

The Biodiversity Atlas of Kenya describes grasslands as mosaics influenced by
topography, drainage and soils, from sparse short cover in low-rainfall areas to
tall derived grasslands in wetter areas. Grassland is not synonymous with every
unbuilt or green-looking place on a map. [5](https://biodiversityatlasofkenya.org/ecosystems/grasslands/)
FAO's East Africa review distinguishes arid/semi-arid rangelands, highlands,
woodland and bushland herbaceous layers, with grazing and rainfall variability
among the important influences. These references explain **variation**, not the
species or current height at a particular Nakuru roadside.
[1](https://www.fao.org/4/y8344e/y8344e06.htm)

Rendering implications adopted here:

| Structure | Visual treatment | Do not infer |
|---|---|---|
| Short / cropped | Low, varied blades over visible ground cover | Mowing or grazing history from a height preset |
| Tall / tussock | Taller curved blade clumps, open gaps and darker bases | An identified species, reeds, crop or wetland |
| Mixed | Spatial groups of tall and short clumps, not uniform random height noise everywhere | A surveyed botanical community |
| Dry / sparse | Lower placement acceptance, straw/dry colour mix and exposed ground | Drought severity, burned land, dead vegetation or a calendar-based season |
| Bare / steep / excluded | Ground visible, grass suppressed on steep slopes and non-plantable corridors | Actual exposed bedrock, soil type or a legal land-use designation |

The studio's grass heights are **artistic authoring ranges in metres**, not FAO
measurements or real-world species specifications:

- `short`: 0.08–0.24 m.
- `tall`: 0.55–1.35 m.
- `mixed`: 0.10–1.25 m with clustered height distribution.
- `dry`: 0.16–0.85 m, with fewer clumps accepted.

Dryness is an explicit control. Rain changes scenario weather, **not grass growth
or species in real time**. Growth, mowing, grazing, fire, flowering, trampling,
seed heads, broad-leaved plants and seasonal ecology are not simulated.

## 2. Rendering research: scale, terrain contact and cost

GPU Gems describes seeded planting grids, terrain/material suitability tests,
bounded planting work, instancing/batching, distance management and wind that
keeps plant bases fixed. It also discusses alpha-test/dissolve alternatives to
expensive transparency sorting. We use these principles, **not copied assets or
source code**. [1](https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-1-toward-photorealism-virtual-botany)
AMD GPUOpen discusses curved blades, patches, distance geometry reduction and
root shading. Its implementation is mesh-shader oriented; this repository uses
WebGL-compatible instancing instead of claiming mesh-shader support.
[2](https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/)

### Implemented

- Deterministic seeded placement and patch-scale height/gap variation. Profiles
  describe **structure**, not botanical identity.
- Curved tapered mesh blades instead of the old three flat triangles. Root-to-tip
  vertex brightness adds a cheap root-darkening approximation, not measured
  subsurface scattering or ambient occlusion.
- Roots sample the **same triangles** as the visible terrain. Bases align to the
  sampled tangent normal; small clumps crossing a grid-cell boundary remain an
  approximation. Wind is weighted by blade height squared, leaving bases fixed.
  Normals are static during bending; exact dynamic normal deformation is deferred.
- Complete road/river **segment** distance tests, including between sparse
  vertices. Existing authored building/fuel dimensions, terminal shelter vicinity,
  mud and terrain patches are excluded. This is a **cosmetic planting mask**,
  not a new footprint, access route or collision surface. A terminal's gameplay
  trigger radius is deliberately not treated as its physical footprint.
- Terrain slope above 0.65 radians is rejected; outside a supplied height grid is
  **unknown**, not silently sampled at zero. Both are authoring policies, not
  ecological laws. Terrain-following grass outside the available grid is omitted.
- 48 m chunks, two geometry LODs: near clumps have 5 blades × 4 segments (**40
  triangles**), far clumps 3 blades × 2 segments (**12 triangles**). Chunk-centre
  distance selects near below 65 m and far below 180 m. Shader height fades
  between 110 and 140 m from the camera. This can still show an LOD transition;
  there is no claim of seamless continuous geometry LOD.
- Explicit bounds include height/wind margins. We use distance chunk culling;
  per-instance GPU frustum/occlusion culling is **not** implemented.
- Shared geometry/material per grass system, per-instance matrices/colours,
  finite budgets and explicit disposal. No per-blade JavaScript update loop.
  The studio starts with a 6,000-instance desktop / 3,000-instance narrow-screen
  cap (chosen at load) and capped pixel ratio. Pause stops repeated GPU rendering
  until controls or viewport change; it is not just a zero-time animation loop.
- A slope/patch/dryness ground shader with the existing CC0 photographic ground
  texture where used. This is **synthetic material blending**, not geological or
  hydrological classification. Distant ground remains visible after blades fade.

### Terrain renderer correction

The old preview heightfield stretched `cols * cell` across only `cols - 1`
intervals and incorrectly indexed non-square grids. `terrainGeometry()` now uses
`h[row * cols + col]`, `(cols-1) * cell` / `(rows-1) * cell`, and Three.js
`(east, height, -north)` coordinates. Equal-sized height edits now rebuild the
mesh because cache comparison includes sample contents, not only array length.

The flat scenic datum/forest-floor overlays are hidden once a valid heightfield
is rendered so they cannot cut through negative-height valleys and hide roots.
The sampling function intentionally matches rendered triangles, not bilinear
interpolation between four corners. The engine's `TerrainField` remains scenery
and flow metadata; its physics-side bilinear sampling and the authored planar
road graph are **unchanged**. This is not a driveable DEM/road-alignment update.

## 3. Clouds and skies: form matters

WMO's identification guide distinguishes fibrous cirrus, detached puffy cumulus,
rounded/layered stratocumulus, relatively uniform stratus and broad nimbostratus.
[3](https://cloudatlas.wmo.int/en/cloud-identification-guide.html)
WMO defines nimbostratus as a grey, often dark cloud layer thick enough to blot
out the sun, commonly associated with precipitation.
[5](https://cloudatlas.wmo.int/en/nimbostratus-ns.html)

Implemented as a **single procedural sky dome**, not as volumetric clouds:

| Studio mode | Current visual approximation |
|---|---|
| Clear | Horizon-to-zenith sky gradient without cloud density |
| Cirrus | Stretched, sparse high-frequency wisps; no ice-crystal halo simulation |
| Cumulus | Separated noise-defined puffs / gaps, not full cauliflower volumes |
| Stratocumulus | More connected rounded cloud texture |
| Stratus | Broad light-grey cover; vertical cloud depth not resolved |
| Nimbostratus | Broad darker cover, reduced direct sunlight; game sun disc hidden |

The game uses its existing `weather.cloud`, `weather.rain`, `weather.wind` and
day/night state. Its current simulation emits cumulus, stratocumulus and
nimbostratus; clear/cirrus/stratus are additional **studio/renderer** modes, not a
new meteorological model. The existing NOAA approximate sun direction is reused
when available. The lab hour control uses a **synthetic clock arc**, not that
geographic solar model. Moon ephemeris/phase logic is not changed.

The camera-centred dome has a horizon/zenith gradient, low-sun tint, seeded
multi-scale cloud density, wind-driven advection and night/rain colouring. Wind
is normalized scenario strength, not an observed speed/direction in m/s. The
cloud shader's projected angular pattern has **no real altitude**, thickness,
vertical development, atmospheric scattering integration or physically validated
optical depth. Genus changes can still switch shape abruptly; temporal cloud
morphing is future work. No thunderstorm, cumulonimbus anvil, lightning,
cloud-shadow map, cloud-parallax volume or forecast is claimed.

Direct sunlight and stars are attenuated by the artistic cover state. The road
material's pre-existing **static synthetic sky reflection probe** is not rebuilt
by this dome: road reflections are not yet cloud/weather-matched. Dynamic
reflection capture needs separate performance and night-lighting review.

## 4. Where this is directly added

This work is already wired into the development preview, not just reference art:

| File / route | Purpose |
|---|---|
| `tools/terrain_nature.js` → `/terrain-nature.js` | Shared sampler, terrain geometry, masks, planting, grass LOD/wind, ground material and sky API |
| `tools/web_preview3d.html` → `/drive` | Uses the module in `buildWorld`, `ensureTerrain`, `rebuildNatureGrass` and the existing render/weather update |
| `tools/terrain_lab.html` → `/terrain-lab` | Synthetic rolling/flat/steep terrain; four grass profiles, six skies, wind/dryness/hour, source-neutral toggle, views and pause |
| `tools/ambient_life.js` → `/ambient-life.js` | Original deterministic instanced bird silhouettes and fixed-world flight paths |
| `tools/web_preview.cpp` | Exact asset routes and `AURA_START_VIEW=terrain-lab`; same-origin requests only |
| `/terrain-nature-guide` | This development/research guide as local plain text |
| `tests/terrain_nature_tests.js` | CPU tests using the actual vendored Three.js |
| `tests/terrain_nature_browser_smoke.cjs` | Optional real Chromium shader/UI/game/source-gating checks |

### Run in this repository

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j 3
AURA_WEB_PORT=8080 AURA_START_VIEW=terrain-lab ./build/aura_web_preview
# / opens the study; /drive opens the integrated game; /road-lab retains road studies.
```

Server binds `0.0.0.0`; browser URLs are same-origin relative paths so Arena's
proxied preview works. No CDN, npm runtime package, generated image, external
terrain service, remote shader or remote weather request is needed. The existing
CC0 ground texture keeps its credits in `assets/environment/README.md`. WMO/FAO
photos and charts were **not** downloaded into assets or used as textures.

### Integrate into another Three.js development view

Load the existing vendored Three.js first, then `/terrain-nature.js`. Supply a
reviewed **local-metre** grid or explicitly authored synthetic study grid:

```js
const N = AuraTerrainNature;
// Row-major, east/north local metres; these four values are SYNTHETIC.
const grid = {c:2,r:2,cell:10,x0:0,y0:0,h:[0,1,2,3]};
const sample = N.terrainSampler(grid);
const terrain = new THREE.Mesh(N.terrainGeometry(THREE,grid),N.createLandMaterial(THREE));
scene.add(terrain);
const allowed = N.exclusion({lanes:[],rivers:[],buildings:[]});
const placements = N.plant([[2,2],[4,6],[8,8]], {
  profile:'mixed', seed:2026, sample, allow:allowed, sourceDraft:false
});
const grass = N.createGrass(THREE,placements);
const sky = N.createSky(THREE);
scene.add(grass.group,sky.mesh);
// Each render frame, using your current camera and scenario values:
grass.update(camera,elapsedSeconds,wind01,dryVegetation01);
sky.update(camera,{dt,wind:wind01,regime:'cumulus',rain:0,dark:0,
  sunDirection:[0.4,0.7,-0.5],skyColor:new THREE.Color(0x80a8d1)});
// On scene teardown:
grass.dispose(); sky.dispose(); terrain.geometry.dispose(); terrain.material.dispose();
```

A custom sampler returns `{height, slope, normal}` where height is metres,
slope radians and normal a Three.js **east/up/south** vector array. Return `null`
for unknown terrain. A caller-supplied mask must exclude its own paths, structures
and unsuitable ground. This API does not acquire, validate or license a terrain
or land-cover source. An empty planting result is valid; do not fill it with fake
fallback vegetation. Profile/dryness controls are not persisted into world JSON
by the studio. New editor persistence or Godot materials require their own wiring;
GLSL preview materials are **not automatically exported into Godot**.

## 5. Source truth / release boundaries

- `sourceDraft:true` returns no plant placements **before sampling callbacks**.
  The game also suppresses synthetic terrain in source mode. The neutral datum
  is explicitly not a DEM. Scenario sky remains presentation, not observed weather.
- No city source manifest, source hash, coordinate, topology or source acquisition
  state changes. Complete city extract/DEM/land-cover verification remains blocked.
- No automatic cover/species classification from country, town, building absence,
  road colour, rainfall slider or existing major-road context. A future real-map
  integration needs pinned/licensed land-cover masks and DEM with nodata handling,
  dates, attribution, slope/height validation and independent review.
- Numeric limits: terrain at most 262,144 samples; candidate list at most 48,000;
  accepted grass at most 24,000 (lab/game use lower budgets); at most 1,024 grass
  chunks by default; at most 100,000 exclusion segments and 500,000 spatial hash
  references. Budget failures are explicit, not partial map completeness claims.
- The implementation is a first-pass **stylized renderer**, not photorealistic
  botanical scanning, a physical vegetation/wind solver or a terrain construction
  tool. Performance depends on GPU/view; no target frame-rate guarantee is made.

## 6. Validation

```sh
node tests/terrain_nature_tests.js
python3 -m unittest discover -s tests -p 'test_*.py'
./build/aura_tests
# Optional GPU smoke after starting the actual C++ preview:
AURA_PLAYWRIGHT_MODULE=/absolute/path/to/playwright \
AURA_CHROMIUM_EXECUTABLE=/absolute/path/to/chromium \
AURA_NATURE_URL=http://127.0.0.1:8080 \
node tests/terrain_nature_browser_smoke.cjs
```

The loopback URL is for the **sandbox-side test runner**, never browser-facing
API configuration. Screenshots stay ignored under `data/generated/terrain_study`.
Tests cover non-square grids, correct winding/axes, exact rendered-triangle root
sampling, incomplete terrain rejection, deterministic profiles, road segments
between sparse vertices, infrastructure exclusions, source gating, invalid data,
resource budgets, LOD, rooted shader weights, night/sky controls and disposal.
Actual GPU checks are separate from syntax/CPU geometry tests; neither certifies
local species, measured weather or terrain accuracy.

### Results on this branch

- Release preview build passed; direct C++ test binary: **250 tests, 0 failures**.
- Full Python suite: **143 tests pass**, including the actual-Three.js nature
  helper tests and inline script parsing. `git diff --check` passes.
- Actual Chromium smoke passed: four grass profiles, three terrain shapes, six
  sky modes, pause, day/night, mobile 390px with no overflow, real game integration,
  same-size terrain edits and synthetic source-mode suppression. No browser console
  errors or off-origin asset requests. Desktop default study: 6,000 grass instances
  across six chunks / ten draw calls in that view; these are test-scene counts,
  **not FPS guarantees**.
- GPU validation caught and resolved a reserved GLSL identifier in the ground
  shader, an undersized initial chunk budget, and excessive repeated rendering
  while paused. Final browser smoke passed after these corrections.


## 6. Atmosphere & bird activity refinement

The active task branch was fast-forwarded from `0a29de4` to the latest available
`main` (`744d730`) before refinement. Existing coach/UI changes are retained.
No source map coordinates, building footprints, lanes or route topology are
edited by this work.

### Clouds and movement

The same single sky dome now shades softer cumulus tops, broad shaded bases,
low-sun warmth and a directional silver-edge approximation. An independently
advected, stretched upper wispy layer adds depth **in normal mode**. This remains
angular 2D procedural shading: no volumetric ray marching, measured cloud
altitudes, transparent cloud particles, extra full-screen passes or external
images. Clear mode skips cloud noise; low-graphics mode skips the extra layer.
The lower layer moves with the existing normalized wind, while the upper layer
has a different artistic direction/rate. The game applies a **0.16 artistic
minimum drift strength** even when scenario wind is calm, so the ambience does
not appear broken; that is not a claim about actual wind. The studio still
honours zero wind exactly. Motion can be paused with no phase change.

**PANELS → SKY & ACTIVITY** exposes the six existing renderer cloud forms, an
explicit default to follow scenario weather, cloud/bird motion and bird
visibility. Overrides are labelled visual studies: they do not set rain,
wetness, climate, road grip or any C++ physics state. Weather still affects rain
colour, bird activity and night lighting. Changing a cloud form is immediate,
not temporally morphed. Actual rain/storm control remains in the command menu.

### Birds are synthetic ambience, not wildlife/map data

`tools/ambient_life.js` generates three seeded, small flocks near the scenario
spawn (or first lane for a non-scenario view). The default is **24 birds**, **12**
with `?graphics=low`, and **18** in the terrain studio; the API rejects counts
above 48. All instances share **one** 33-vertex silhouette geometry and one
material: one extra draw call while visible, no shadow pass, textures, sprites,
network requests, per-bird materials or per-frame scene-object creation. Birds bypass the terrestrial distance-fog material so they remain legible
silhouettes against the sky; this is not physically based aerial scattering. Body,
tapered tail and swept wings are original simple geometry. A vertex shader
alternates stronger flapping and near-gliding intervals with per-instance phase.

Flight positions and banking follow deterministic ellipses in **fixed world
coordinates**, not a camera-facing HUD layer or a camera-following particle
cloud. Conservative local roof bounding boxes raise the paths above known
building envelopes, with a 20 m minimum margin before the 2.4 m altitude bob;
synthetic building floor counts are converted to metres. These envelopes do not
change geometry or create surveyed roof claims. Terrain maxima are used where a
heightfield is supplied. Clearance is against available building/terrain data,
not an unknown rooftop/bridge/utility survey. No perching, feeding, collisions,
flock navigation/boids, population survey or species ecology is simulated. Birds
are deliberately localized around the initial activity area, not spawned across
all of Nairobi or teleported with the camera. Source-map views retain their
terrain/grass gating; airborne ambience is labelled synthetic with
`mapPlacement:false` and can be disabled independently.

Activity smoothly fades with scenario darkness and heavy rain, disappearing at
night or severe rain. This is an artistic visibility policy, **not measured bird
behaviour**. The terrain studio uses its own explicitly synthetic hour/weather
controls for the same effect, with a **Sky / birds** inspection view.

### Accessibility, controls and resource safety

- The main view follows `prefers-reduced-motion` initially and on preference
  changes: cloud/bird movement and bird visibility default off when reduced
  motion is requested. Users can explicitly turn them back on. These settings
  are per view, not written into source data or persistent browser storage.
- The studio starts paused with birds disabled for reduced motion; its existing
  pause continues to freeze clouds, grass and bird animation while allowing
  controls to redraw. The main ambience controls affect only the added
  cloud/bird animation, not driving or existing passenger/traffic simulation.
- Motion update stops for these effects while `document.hidden`; delta time is
  bounded on resume. All bird GPU resources have idempotent disposal.
- CSS handles the bounded, scrollable mobile panel, input styling and a short
  opacity/transform entrance; reduced-motion CSS disables that transition.
  Focused panel controls retain native Tab/Space/Enter behaviour instead of
  triggering driving shortcuts or opening the command drawer.
  **CSS does not render the 3D clouds or birds**: Three.js/WebGL does.
- Existing high-DPI drawing-buffer caps, low-graphics retry and context-loss
  handling remain in place. Birds and the sky are excluded from the generic
  world shadow-enabling traversal.
- The helper is optional and same-origin. Missing bird code produces the
  existing optional-detail warning/retry path rather than blocking the city.

### Integration bug found after pulling latest main

The updated brand-specific coach mirrors contain a nested group, not the legacy
arm/head pair. The animation still accessed `pivot.children[1].material`, throwing
before the sky/environment part of each update. The main view now recolours only
an actual legacy head mesh, preserving authored brand materials and continuing
all environment updates. `preview_mirror_animation_tests.js` executes that exact
inline loop against both structures.

### Validation commands

```sh
node tests/ambient_life_tests.js
node tests/preview_mirror_animation_tests.js
node tests/terrain_nature_tests.js
node tests/scene_boot_tests.js
# Optional actual C++/Chromium integration; use installed Playwright/Chromium:
AURA_PLAYWRIGHT_MODULE=/path/to/playwright \
AURA_CHROMIUM_EXECUTABLE=/path/to/chromium \
node tests/ambient_life_browser_smoke.cjs
```

CPU coverage checks deterministic bounded flight/clearance, finite geometry,
source immutability, shared resource counts, shader hooks, zero-wind/paused
phases, night/rain visibility and disposal. Browser coverage exercises the city
and studio, all cloud forms, pause/resume, motion preference including reload,
mobile controls, real shader compilation, low-mode budgets, and unchanged source
lanes/buildings/routes. Browser screenshots and execution logs are local ignored
outputs under `data/generated/ambient_review/`, not versioned datasets.

### Recorded validation for this refinement (2026-12-04)

- **194 Python tests** passed after the pull and refinement.
- All **24 JavaScript CPU suites** passed; the final input-listener keyboard
  assertions and optional bird-helper recovery assertion also passed.
- Full native build succeeded; **2/2 CTest targets** passed.
- `npm run typecheck` and `npm run build` passed; the committed UI bundle is
  unchanged. New ambience controls remain in the existing inline preview shell.
- Real Chromium `preview_graphics_browser_smoke.cjs` passed after the shader
  changes: forced graphics loss/restoration, low-mode retry and 4K buffers.
  Default scene retained **58 source-wall materials / 27 shared facade
  materials**, **20 landmarks**, and a **1,382,400-pixel** retina drawing buffer.
- Real Chromium `ambient_life_browser_smoke.cjs` passed against the C++ server:
  six sky forms, drift/pause, bird toggle, night/storm suppression, unchanged
  source lanes/buildings/scenario, mobile controls, reduced motion across reload,
  and the shared normal-mode studio shader. Low-mode audit: **12 birds, one bird
  draw, 27 shared facade materials, 740,000 drawing-buffer pixels**.
- No page/GLSL errors or external asset requests were observed in the final
  atmosphere suite. City/mobile controls and sky/bird captures were visually
  reviewed. `git diff --check` is clean.
