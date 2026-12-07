# Road material, reflection and map-access study

Research / implementation: **2026-12-04**. This is appearance polish while complete
licensed city extracts remain blocked, not permission to construct missing roads.

## Evidence and limits

- FHWA distinguishes microtexture (1 µm–0.5 mm) from macrotexture (0.5–50 mm),
  explains their contribution to wet friction, and discusses the different
  influence of texture wavelengths on tyre noise. Asphalt aggregate gradation
  and concrete finishing are not interchangeable. Its advisory also discusses
  dense/open/gap-graded asphalt, surface treatments, concrete tining, exposed
  aggregate, grooving and grinding. These are material principles, **not Kenyan
  route-specific specifications**. [1](https://www.fhwa.dot.gov/pavement/t504036.cfm)
- Kenya Ministry of Roads and Transport search-indexed catalogues identify road
  markings, materials/pavement, rehabilitation/overlay, drainage and the 2019
  urban street design manual as separate references. Direct catalogue fetches
  returned HTTP 500 during this review. We did **not** verify current detailed
  provisions, prescribe local marking dimensions, or claim design compliance.
  [1](https://www.transport.go.ke/road-manuals)
  [2](https://transport.go.ke/egis-manuals)
- OSM distinguishes bus stations (multi-stop interchange/terminus) from roadside
  bus stops. A stop marker can be where passengers wait, off the road; route
  relations include served ways and stops. A marker is not itself a connected
  road junction or service loop. [1](https://wiki.openstreetmap.org/wiki/Tag:amenity%3Dbus_station)
  [2](https://wiki.openstreetmap.org/wiki/Buses)
- OSM fuel mapping separately describes the facility, service ways, one-way
  circulation, canopy and clearance. A centre point does not encode an entrance,
  exit or heavy-vehicle clearance. [1](https://wiki.openstreetmap.org/wiki/Tag:amenity=fuel)
- `noexit=yes` confirms a mapped termination for QA; it is not an access restriction
  or a substitute for an actual barrier. Turning circles/loops are separate
  features, and a route might continue for another transport mode.
  [2](https://wiki.openstreetmap.org/wiki/Tag:noexit=yes)

No third-party photos, imagery, road extracts or manual PDFs are newly vendored.
Existing photographic textures retain the pinned CC0 credits in
[`assets/environment/README.md`](../../assets/environment/README.md). Procedural
noise, roughness and sky probe are original presentation assets. No remote
texture requests are needed by the studio.

## Implemented appearance slice

`tools/road_surface.js` is shared by the game preview and **`/road-lab`**, a
synthetic material studio. The studio is **not georeferenced**. It provides
surface selection, dry-to-wet moisture, light elevation and driver/detail/overview
cameras, with explicit limits visible in the UI.

- Correct surface dispatch for all eight existing simulation enums: asphalt,
  stone setts, gravel, dirt, mud, grass, sand and rock. Previously a road's rural
  **tone** could turn asphalt visually into gravel; tone no longer overrides type.
- Additional fresh-asphalt, surface-dressing and concrete **study-only** profiles;
  no new simulation enum or real-road classification. The concrete study is a
  neutral colour/roughness starting point, not finished joint/groove geometry.
- Metric UVs on existing road, hump and bridge ribbons: texture repeat is based
  on width and cumulative metres, not one stretch across every road width.
  Asphalt uses an artist-chosen 0.8 m repeat; this is **not measured aggregate
  scale**. Normal relief is reduced when wet, not geometry-displaced.
- Low-frequency world-space colour/roughness modulation breaks uniformity, plus
  deterministic, mipmapped fine roughness. No random potholes, road-edge erosion,
  displacement, collision changes or geographic construction records are added.
- Surface-specific, reversible wet darkening and roughness: wet gravel remains
  much rougher than wet asphalt; repeat updates cannot accumulate darkening.
  These values are **artistic PBR controls**, not friction coefficients, IRI,
  measured reflectance, drainage capacity or tyre-noise spectra.
- Shared synthetic PMREM sky probe for broad grazing reflection. Standard
  dielectric shading; metalness stays zero, including fully wet surfaces.
  Reflected probe intensity is reduced at night in the game. It is **not** a live
  reflection of surrounding buildings/vehicles or a weather-matched HDR sky.
- Training-world paint now uses light-responsive non-emissive material, subtle
  edge wear and dashed white lane separators. The existing illustrative yellow
  centre-line convention is retained in authored training worlds only. Dash
  period/width are visual tuning, not an assertion of Kenyan standard dimensions.
- Source-draft lanes now export whether the source has a surface tag. Tagged
  surfaces use the corresponding runtime artistic material profile; untagged
  surfaces stay **unverified** with an explicitly artistic textured asphalt
  fallback (not a measured asphalt claim). No automatic paint, kerbs, fatigue
  cracks or gantries are generated from source lane count/width defaults. See
  [Nairobi-first gameplay](../NAIROBI_GAME_START.md).
- Browser smoke exposed an existing `stFull` reference in game tree-sway update
  that threw before the wet-road update. Corrected it to the current `stateNow`.

The game keeps its existing physics, rain accumulation, dust/spray/audio model,
centreline coordinates, bridge/hump heights and routing. Visual wetness uses the
existing accumulated **surface wetness**, not an invented local hydrology model.
Actual ride feel remains in `src/aura/world/surfaces.hpp` and existing suspension,
tyre, road-noise and bridge/hump paths. No grip/audio tuning is claimed here.

## Reflection/appearance coverage and deferred work

This is the rendering plan informed by the above material research, **not a list
of measured characteristics of any Nakuru road**.

| Condition / material | Appearance direction | Implemented now / deferred |
|---|---|---|
| Dry aged asphalt | Diffuse aggregate, restrained broad highlights; not uniform jet black | Existing photo maps + metric repeat + roughness variation |
| Fresh asphalt | Darker binder-dominant study; not automatically smoother grip | Studio study only; no roads assigned this state |
| Surface dressing / chip-seal study | Coarser aggregate response distinct from dense asphalt | Studio starting point uses existing gravel photo as an approximation, not a measured chip-seal scan |
| Concrete | Lighter matrix; finish/joints require separate evidence | Neutral studio study; tining, slab joints and joint seal deferred |
| Stone setts | Joint/stone contrast, moisture sheen rather than asphalt noise | Existing stone photo; exact sett layout/height not reconstructed |
| Gravel / earth / sand | Rougher, dust-coloured dry and darker damp appearance | Separate roughness/tint; no false blanket mirror or puddles on every lane |
| Mud | Darker with local smoother response | Tuned profile, not ruts or a viscosity/drainage simulation |
| Damp / thin water film | Darkened base, reduced normal amplitude, stronger grazing highlight | Per-surface continuous wet response |
| Standing water / puddles | Would need local depressions and water-surface normals | Existing authored training puddles retained; no new map puddles or pooling inferred |
| Night headlight glare | Directional highlights, potentially retroreflective markings | Direct-light PBR response only; no measured paint retroreflection model |
| Scene reflections | Vehicles, signs, trees and lamps reflected with occlusion | Deferred SSR/planar/cubemap capture; current probe is sky only |
| Oil / fuel spills / rainbow film | Separate thin-film material and verified placement | Deferred; never spawned automatically beside a fuel POI |
| Snow / frost / ice | Separate temperature and accumulation evidence | Not inferred from rain or wetness; deferred |

## Construction methods / lifecycle — review backlog, not generated sites

Keep **material family**, **condition**, **lifecycle** and **access status** separate.
Fresh asphalt is not automatically a construction site, and gravel is not
necessarily an unfinished paved road. FHWA documents multiple surfacing and
rehabilitation techniques; a surface treatment does not describe the structural
pavement build-up. [1](https://www.fhwa.dot.gov/pavement/t504036.cfm)

For a future evidence-backed construction editor, use explicit reviewed states:

1. Earthworks/subgrade and drainage review; no completed-road assumption.
2. Compacted granular base/subbase; no paint or public traffic implied.
3. Surfacing choice: asphalt, surface dressing, concrete or block/sett system.
4. Curing/finishing/marking and safety review; no inferred opening date.
5. In service, patched, overlaid or under rehabilitation, each source/date-bound.
6. Temporary closure/diversion/lane closure: separate access and routing state,
   requiring actual geometry, signs/barriers and traffic-management evidence.

These are **proposed authoring modes**, not implemented simulation features or
engineering construction instructions. No contractor, work zone, cones,
diversion road, layer thickness or design loading is invented in this slice.

## Keep the map in view: terminal → local access → major road

Current pinned Angani major-road fragments cannot establish the local access
network around real stages, terminals, bus stations, stops or filling stations.
The earlier Nakuru candidate CSV also lacks original junction IDs and full
coverage. See [candidate dispositions](nakuru_road_candidates.md) and
[readiness gates](../NAKURU_ROAD_READINESS.md). Existing authored training-world
terminals/fuel facilities are illustrative, **not new Kenyan location evidence**.

For each future mapped facility, review this chain without making straight links:

| Review item | Required evidence / handling |
|---|---|
| Facility identity | Immutable source element ID, name/operator if present, date, licence and attribution; do not merge similarly named stages |
| Platform vs vehicle stop | Preserve passenger waiting area vs stop-position distinction and direction of service; do not put a road through a platform |
| Entrance/exit | Actual service/access ways and junction-node identity; POI-to-road proximity is only a review candidate |
| Major-road approach | Trace every actual shared-node segment through local streets to a source major road; review divided carriageways, medians, turns and one-way restrictions |
| Heavy-vehicle suitability | Evidence for access/bus/hgv, width, height, weight, turning and canopy clearance; missing tags stay unknown |
| Bays/forecourts | Geometry and surface evidence; do not add a bus bay, apron, paved yard or fuel driveway merely because a point exists |
| Lane markings / kerbs | Separate direction count, lane count, edge line, restrictions, parking, bus priority and pedestrian crossings; do not paint a centre line from lane count alone |
| Ends | Preserve endpoints. Determine extraction boundary, real termination, barrier or missing data before adding a cap/turning facility; never snap nearby ends |
| Grade | Review bridge/tunnel/layer, railway crossings and terrain; a plan intersection is not a junction |
| Release | Report unresolved evidence and keep navigation/construction blocked; visual polish cannot clear a source gate |

No new real-world POIs or road connections were acquired here. Prioritize the
Nakuru corridor approach review already documented, then trace verified
terminal/service access once a licensed full extract is available.

## Run and validate

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j 3
AURA_WEB_PORT=8080 ./build/aura_web_preview
# Open /road-lab for material studies; / for the game.
node tests/road_surface_tests.js
python3 -m unittest discover -s tests -p 'test_*.py'
ctest --test-dir build --output-on-failure
```

`tests/road_surface_tests.js` uses the actual vendored Three.js on the CPU:
profile/enum dispatch, no tone substitution, source-neutral fallback, finite wet
ranges, reversible colours, zero metalness, night probe attenuation, metre UV
scale, deterministic roughness bytes, shader-hook injection and non-emissive
paint/dash data. Python's web-tool tests run it and parse the studio's inline JS.
GPU smoke is a separate browser check; neither proves geographic accuracy.

### Validation results for this slice

- Release C++ preview build passed; `./build/aura_tests`: **250 tests, 0 failures**.
- Full Python tooling suite: **142 tests pass**, including the Node material
  tests and inline script parsing. `git diff --check` passes.
- Optional actual Chromium smoke (`tests/road_material_browser_smoke.cjs`)
  passed: all 12 profiles dry/wet, shader compilation, lighting/camera controls,
  desktop and 390px mobile (no horizontal overflow), real game/weather update,
  and a synthetic source-neutral fallback. No console errors or off-origin
  asset requests occurred. This does not validate any real-city geometry.
- Screenshots are ignored under `data/generated/road_materials/`. Dependencies
  used for browser/build checks are local ignored caches, not repository changes.

To repeat GPU smoke with locally available Playwright/Chromium:

```sh
AURA_PLAYWRIGHT_MODULE=/absolute/path/to/playwright \
AURA_CHROMIUM_EXECUTABLE=/absolute/path/to/chromium \
AURA_ROAD_URL=http://127.0.0.1:8080 \
node tests/road_material_browser_smoke.cjs
```

The loopback URL here is used by a **sandbox-side test**, not browser-facing
service configuration. User preview traffic uses the proxied host and all browser
asset/API URLs remain relative to that host.

## Batch43 moisture refinement

The shared material now uses simulation-driven wetness uniforms and filtered
metric noise to break up the sheen, instead of a uniformly polished ribbon.
Loose surfaces retain a weaker patch response. It remains appearance-only:
metalness0, synthetic sky probe (not reflected scene geometry), no water depth,
added road defects, geometry displacement or grip changes. Dry reset is exact.
See [the environment43 ledger](environment_realism_43.md) for scope and tests.

## Batch44 — correcting the carpet-like asphalt finish

Supersedes the ribbon-UV implementation detail **for asphalt/fresh/unknown only**:
colour and normal maps now use a common world-XZ metric projection on existing
ribbons and junction caps. Two offset samples suppress the recurring photographic
motif. Normal derivatives use the same projection, and roughness samples share its
coordinates. Asphalt photographic contrast and relief are reduced; broad bounded
colour variation and narrower, irregular dust shading avoid uniform fabric-like
bands. Surface classification/unknown labels, other surfaces' metric UVs and all
road geometry/physics are retained. Existing bump overlays inherit the finish;
no new bump or road-condition evidence is implied.

Diagnosis, validation and pending wider roadside scope:
[`nairobi_road_finish_44.md`](nairobi_road_finish_44.md).
