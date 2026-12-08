> Historical demo update: the fictional-world GPU smoke is removed. Shared
> mechanics remain covered by native fixtures; current source-city GPU checks
> run `tests/nairobi_game_browser_smoke.cjs`. [Removal audit](../LEGACY_WORLD_REMOVAL.md).

# Living environment and infrastructure: gameplay pass

Follow-up: [grounded world geometry review](grounded_world_geometry.md) corrects
terrain contact, tree meshes, bridge/road alignment and river cross-sections.

Reviewed 2026-12-04. Use the repository's existing authored worlds and local
assets as **game scenery**, without relabeling them as surveyed Kenyan features.
No new geometry downloads, new data license obligations, or real-map gap filling
are introduced by this pass. Existing source-input pinning, SHA-256 verification,
and ignored raw/generated storage remain unchanged.

## Research and implementation decisions

| System | Reference / observation | Game implementation and boundary |
| --- | --- | --- |
| Rivers | [USGS Manning roughness explanation](https://www.usgs.gov/publications/roughness-coefficients-stream-channels-arizona): velocity depends on hydraulic radius, energy slope and roughness. The expression there uses US customary units. | Relative SI response uses `flowSpeed * (1 + 0.8*flood)^(2/3) * sqrt(slope/0.002)`, with the combined factor limited to 0.5–2.5. Depth stands in for hydraulic radius; roughness is absorbed into reference speed. Not a discharge or flood forecast. |
| Road damage | [FHWA LTPP distress manual, chapter 1](https://www.fhwa.dot.gov/publications/research/infrastructure/pavements/ltpp/13092/001.cfm), particularly potholes/rutting: potholes are bowl-shaped; rutting is a longitudinal wheel-path depression. Cracks and raveling are separate distress types. | Smooth radial pothole bowls supply negative tire heights; hairline tears remain cosmetic. Generic authored wear supplies bounded synthetic roughness, not a calibrated rut profile or a deterioration model. |
| Trees | [GPU Gems 3 chapter 6](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-6-gpu-generated-procedural-wind-animations-trees): shallow hierarchies and stochastic branch motion are practical real-time approximations. | Keep existing trees, riparian placement, static trunk collision, crowns/branch sway and local bark/leaf assets. No duplicate tree generator, no claim of botanical or aeroelastic simulation. |
| Hills, mountains, slopes, valleys | Existing `TerrainField` and shared terrain/grass presentation already provide procedural relief. | Keep authored terrain as game scenery. Road grade affects the existing vehicle model; scenic off-road terrain is **not** newly connected to wheel raycasts by this pass. |
| Bridges | [FHWA submerged-flow bridge scour report](https://www.fhwa.dot.gov/publications/research/infrastructure/structures/bridge/12034/index.cfm): partially/fully submerged bridges require distinct contraction-scour treatment. | Existing bridge deck/current exclusions remain. Decorative spans are not structural calculations; no scour, overtopping or collapse behavior is claimed. |
| Expressways/flyovers | [KeNHA FAQ](https://kenha.co.ke/faqs/) describes a dual carriageway and interchanges, not a generic straight connecting segment. Its project description/tariffs are historical, not current operating guidance. | Reuse authored lanes, elevation ramps, piers, tolls and gantries. Add visible T-caps and bearing blocks to existing flyover piers. Do not derive real alignment, clearances, toll prices or ramps from the FAQ. |
| Buildings/skyscrapers | [CTBUH outrigger guide preview](https://store.ctbuh.org/PDF_Previews/Books/2012_CTBUHOutriggerGuide_Preview.pdf), **search excerpt only**: tall-building cores/perimeters have structural roles. Full PDF retrieval failed (HTTP 500). | Retain existing building kinds and tower assets. A facade is not a structural simulation; do not claim a verified building-system design from an unavailable guide. Expansion is staged below. |

The USGS WSP 2339 PDF was also found through search, but direct retrieval failed;
it is not treated as a fully reviewed source. FHWA pavement chapter 1 sections
on potholes/rutting and the GPU Gems tree introduction/hierarchy were retrieved.
No research page is used as evidence of a particular real-world feature's position.

## Changes delivered

### River mechanics, animation and sound

- Fix the old slope ratio `sqrt(slope/max(0.0001,slope))`, which canceled
  ordinary positive slopes. Reference speed is now explicitly the game speed
  at a **0.2% reference grade**. Positive authored bed slope wins; otherwise the
  existing terrain-grade proxy is used, falling back to that reference grade.
- Point-order tangents remain downstream; water drag still uses exponential
  relaxation toward current velocity, retaining timestep-independent drag.
- Normalize channel strength without sampling the endpoints' arithmetic
  midpoint: that point can lie on land for an L-shaped river.
- Audio proximity is distance to the nearest **bank**, and intensity comes from
  that same river. A distant fast river no longer raises a nearby slow river's
  sound. Existing synthesized river-wash audio is reused, not a new recording.
- `/state` adds `river[].v` in m/s, keeping normalized `s` for compatibility.
  Surface scrolling uses m/s and the ribbon's 0.08 repeats/m. Flood speed is
  not multiplied a second time in the renderer. Ripple strength and muddy
  color respond to current/flood. This is visual shading, not fluid geometry.

### Potholes and wear

- Preserve existing `lane`, `s`, `r`, `depth` assets. Default depth remains
  0.12 m; these are conspicuous game hazards, not representative surveyed
  pavement. A 120 mm hole exceeds the FHWA manual's high-severity threshold.
- Bowl profile is `-depth * (1+cos(pi*distance/r))/2` inside radius, zero outside.
  Distance includes lateral offset; tires can avoid a hole rather than being
  hit anywhere across the lane. Overlapping bowls use the deepest, not a sum.
- Sample four tire positions; feed axle-average heights into existing damped
  suspension, normal-load deltas and local road-grade response. Front/rear
  axle delay now comes from physical sampling. No second legacy body kick.
  Speed-sensitive camera/audio contact events remain; a standstill doesn't
  repeatedly thud. Two effective axles, no unsprung mass or per-wheel roll.
- Wear adds deterministic 2.99 m / 1.34 m wavelength roughness, scaled by
  severity (12 mm maximum per zone), faded smoothly over 3 m at zone ends,
  total limited to ±25 mm. These are provisional game values, not an IRI
  calibration. Existing wear friction/rolling penalties remain.
- Validate finite in-lane stations, positive radius <=10 m and depth <=0.5 m
  for loaded potholes. Existing invalid-lane entries retain legacy skip behavior.
- `/world` exports pothole depth as the fourth tuple value and `roadWear`
  windows. Dark pothole decals now approximately match the contact radius;
  localized fatigue marks use authored wear windows. They **do not cut holes
  into the road mesh** and are not an exact visual replica of vertical contact.
  Flat damage decals also do not yet follow elevated deck geometry.

### Dead zones: intentionally unresolved

The term could mean no phone/GPS coverage, barren ground, inaccessible areas,
or invisible physics/collision gaps. No silent interpretation or random signal
loss is introduced. Confirm the intended meaning before adding a zone schema.

## Next infrastructure stage (not represented as completed)

1. **Buildings/towers:** extend existing local materials with ground-floor
   entrances, podiums, setbacks, roof services, facade LOD and distant batching;
   keep surveyed footprints distinct from fictional skyline dressing. Validate
   collision footprints, entrances, road clearance and source attribution.
2. **Bridges:** unify rendered deck elevations with physics samples, then add
   authored abutments, bearings, expansion joints, parapets and drainage. Keep
   collision and visible clearances in agreement before any flood closure rule.
3. **Expressways/flyovers:** validate ramps, merge/diverge topology, underpass
   clearance, pier-road exclusions and barriers. Add roadside delineation and
   lighting using existing lanes, not invented real-map intercity connectors.
4. **Terrain/river integration:** carve an explicitly fictional channel or load
   a verified DEM; connect a shared contact mesh before advertising driveable
   hills/valleys, water depth/buoyancy, or bank-contact physics.

## Validation

- C++ suite covers grade response, bent-river strength, nearest-bank audio,
  drag/tangent behavior, radial pothole bounds, playable front/rear suspension,
  invalid dimensions and deterministic bounded wear.
- `python3 -m unittest discover -s tests -p 'test_*.py'` includes inline browser
  script syntax checks.
- Historical actual-browser review (the fictional-world demo is now removed)
  against the C++ server, selecting Playwright/Chromium through the environment
  variables documented at the script's top. Checks exports, finite wear geometry,
  animated current, source-draft suppression and absence of external assets.
  Screenshots stay ignored under `data/generated/environment_review/`.

Validated this pass: **256 C++ tests, zero failures; 143 Python tests passed**.
Both CTest targets passed. Actual Chromium smoke passed with WebAudio initialized,
animated flow, source gating and no console/page errors or external asset loads.
This verifies audio graph startup, not perceptual audio quality or device mixing.
