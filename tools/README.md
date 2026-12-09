# Web preview UI (Phase 7.9 tooling)

`aura_web_preview` drives the **real SimLoopBridge** (the same C++ bridge the
Godot shell uses) and serves it to a browser — no Godot binary needed.
**The default client is a 3D game** (Three.js): a full body-rig vehicle
model (doors swing, mirrors fold, holds drop, wheels roll + steer,
headlight/brake lamps, windscreen cracks), chase + cockpit cameras, the
day/night sky driving sun/fog/streetlights, rain particles, a synthesized
engine/turbo/road/air-brake soundscape (WebAudio, driven by the sim's
audio mix), a horn, a minimap and a vehicle switcher (truck / coach /
midibus / tractor — **coach is the default**). The sim runs on a fixed
60 Hz thread, so the game is real-time regardless of network jitter.

    AURA_WEB_PORT=8080 ./build/aura_web_preview   # canonical Nairobi source-map + map-independent vehicle bench
    AURA_WORLD_FILE=/path/to/compiled.json ./build/aura_web_preview  # explicit georeferenced source draft

By default (`AURA_WORLD_FILE` unset), `aura_web_preview` initializes the native
vehicle host via `SimLoopBridge::loadVehicleBench` — real drivetrain, cockpit,
doors, body rig, pneumatic tyre deflection, audio DSP, and manufacturing
evidence with zero road network and no dependency on the retired small Nairobi
CBD draft (`data/generated/nairobi_cbd_source_draft.json`). Canonical source-city
map views (`/nairobi-map/`, `/nakuru-map/`, `/eldoret-map/`, `/kisumu-map/`,
`/kakamega-map/`) serve verified whole-extract model packs directly, while
retired driving/map endpoints (`/drive`, `/nairobi`, `/2d`, `/world`,
`/survey-world`) remain retired per `docs/SOURCE_BASELINE_POLICY.md`.

In the 3D menu, choose **No Rain**, **Rain Showers** or **Heavy Storm** to
manually hold precipitation. Wet roads dry gradually. Select **Scenario Rain**
to let the delivery job's existing scripted rain resume. Fog controls are
independent of rain; they change the rendering, visibility, AI speed target
and automatic headlights but do not add road moisture. Fog and rain settings
are global approximations, not a local weather forecast or meteorological model.

Routes: `/` (3D game), `/2d` (top-down fallback), `/world`, `/state`,
`POST /input`, `POST /action`, `POST /vehicle {"name":"coach"}`
(state adds steer angle, wheel spin, brake input and door/window
fractions for the 3D shells).

- `GET /` — single-page canvas UI (world, body rig, HUD, audio layers)
- `GET /world` — static world JSON (lanes by surface, zones, trees, rivers,
  bridges + rails, streetlights, paint)
- `GET /state` — advances the sim by wall-clock time (60 Hz frames) and
  returns a full snapshot (player, dash, sky/day-night, weather, surface,
  audio mix + event queue, camera rig, job, agents, the whole body rig)
- `POST /env {"rain":0.4,"fog":0.9}` — set manual rain and fog intensities
  (0..1). `POST /env {"rainMode":"scenario"}` returns rain control to the
  scripted delivery hazard; it leaves fog and retained wetness unchanged.
- `POST /input {th,br,st}` — manual drive (the autopilot resumes after 4 s)
- `POST /action {"name":...}` — handbrake, lights, wiper(+auto), doors,
  windows, hood/boot/fuel/battery, mirror fold, hold release

Autopilot: pure-pursuit lane following with zone stops — loads at the depot,
delivers at the parking zone, refuels in passing, forever.

## Kenya world compiler and engineering inspector

See [the full pipeline guide](../docs/WORLD_PIPELINE.md) and
[construction research](../docs/research/kenya_world_construction.md).

- `import_osm_world.py`: offline small complete OSM XML → 1:1 local world JSON,
  with source tags/hash, explicit inference and topology diagnostics. Uses only
  Python's standard library. Bundled OSM fixture is synthetic, not actual Kenya.
- `world_inspector.html`: `/survey` on the running preview server. Pan/zoom,
  layer controls, source building/waterway geometry and selected-road inspection.
  Local JSON loading stays in the browser and does not alter the live world.
- `AURA_WORLD=nairobi` (default): current source-city runtime. The old blockout
  generator, fictional maps and demo launchers have been removed; old selectors
  are rejected. See [removal audit](../docs/LEGACY_WORLD_REMOVAL.md).
- `AURA_WORLD_FILE=/absolute/path/to/compiled.json`: operator-selected local draft.
- `POST /env {"climate":"highlands"}`: opt into provisional seeded regional
  weather; also `coast`, `drylands`, `lake`, `off`. Selecting a region releases
  prior manual overrides; later manual channel settings win. Rain scenario mode
  returns to the regional generator when active, otherwise to the delivery hazard.

Acquired PBF/DEM/photo/audio sources belong in ignored `data/raw/`; compiled
outputs in ignored `data/generated/`. Do not commit large or unlicensed assets.

### Nairobi source-geometry continuation

`python3 tools/acquire_nairobi_draft.py --fetch` fetches exactly one pinned,
SHA-256-checked **data file** from a public GitHub mirror, converts its retained
OSM node/way schema and builds `data/generated/nairobi_cbd_source_draft.json`.
No external project code is executed. Rebuild offline without `--fetch`.

The original OSM snapshot date and restriction/polygon relations are missing;
these limitations are preserved in the compiled source metadata and UI. This
is not equivalent to a fresh complete Geofabrik extract. See
[the construction notes](../docs/NAIROBI_SOURCE_DRAFT.md) and the versioned
`data/sources/nairobi_mirror.json` manifest.

The browser's `source_building_mesh.js` and C++ polygon contact consume the same
simple building ring. Heights are source-tagged or explicitly inferred. Source
file drafts disable decorative training ridges/forest/grass, and start with
zero AI traffic and autopilot off. `AURA_TRAFFIC_COUNT` explicitly overrides the
AI count (0..32) for engineering tests. Full 3D structure physics and the Godot
source-polygon presentation remain future work.

### Engineering audit

`audit_world.py WORLD.json --report data/generated/audit.json --annotated-world
 data/generated/audited.json --fail-on-errors` (one line) produces source-bound,
plan-view review diagnostics without repairs. `--check-report` detects changed
input. Nairobi acquisition embeds the report automatically; `/survey` can filter,
map and select findings. See [scope and results](../docs/WORLD_ENGINEERING_AUDIT.md).

### Geographic sun (browser + shared core)

Nairobi acquisition now authors an opt-in `daylight` configuration: fixed
scenario date, cell location, UTC+3 and clock rate. `solar_lighting.js` maps the
core ENU vector to Three.js and keeps the directional-light target player-relative.
The moon is explicitly stylized; this is not a full atmosphere/shadow renderer.
See [authoring, numerical tests and limits](../docs/GEOGRAPHIC_SUNLIGHT.md).


### Metro atlas and city-scale 360° viewing

`python3 tools/build_kenya_atlas.py --fetch` verifies one pinned public inventory
data file and writes an ignored local-evaluation atlas (offline rebuild omits
`--fetch`). No downloaded project code is executed. The mirror's data license and
original date are unresolved: raw/derived geometry is not committed or approved
for release. It covers Nairobi/Kiambu/limited Machakos, not all of Kenya.

Open `/atlas` on the existing preview. Optional `AURA_START_VIEW=atlas` makes it
the landing view; `/drive` retains the existing 3D simulation. `AURA_ATLAS_DIR`
selects a local generated folder. The city-scale camera is separate from the
vehicle's 60 m orbit: pan/360° orbit/zoom, full-detail source inspection and
single-part tours that stop rather than bridge gaps. CBD source prisms overlay
when the current `AURA_WORLD_FILE` is the compatible Nairobi source draft.
See [reproduction, scope and validation](../docs/METRO_360_ATLAS.md).


### Pinned city context maps (Nakuru, Kisumu, Eldoret)

See [context-map reproduction and limits](../docs/CITY_CONTEXT_MAPS.md).
`acquire_major_roads.py --fetch` acquires seven pinned data layers;
`extract_corridors.py --check` checks approximate endpoint proximity only and
retains all source gaps in schema-2 `geometryParts`. `--require-continuous` is a
separate stricter gate and currently fails, as expected.

`build_city_context.py` creates a nearest-feature inventory;
`render_city_map.py --check` creates six SVGs and a self-contained review gallery
at `data/generated/maps/index.html`. Every tool is offline by default and checks
source pins at consumption. No full street grid, buildings, terrain or driving
connections are inferred; `/cities` acquisition states remain unchanged.


### County / geofeature explorer

`acquire_counties.py --fetch` verifies the pinned OSM boundary mirror; omit
`--fetch` to verify offline. `build_regional_explorer.py` publishes 47 local county
cells and 336 source city/town anchors with the existing major-feature layers.
Optional `--world CITY=FILE` includes existing validated city streets/building
prisms. `serve_regions.py --port 8081` runs an allowlisted static preview, or open
`/regions` on the C++ preview (`AURA_REGION_DIR` selects generated data).

[Full source/reproduction/limits](../docs/REGIONAL_EXPLORER.md). Terrain has no DEM
and stays explicitly unavailable; no new buildings, rail connectivity, terrain
collision or simulator world connections are inferred.


### City road-construction readiness (Nakuru first)

`python3 tools/audit_road_readiness.py --city nakuru` consumes pinned local
major-road/railway data and schema-2 corridors. It writes a source/input-bound
JSON audit and self-contained HTML review under `data/generated/road_readiness/`.
Use `--check-report` to reject changed/tampered reports or inputs; `--require-ready`
currently exits 2 by design. Coordinate contacts are not shared OSM node IDs;
near fragments and rail intersections are review findings, never connections.
No physical roads or geometry repairs are made. See
[method, results, research refresh and acquisition gates](../docs/NAKURU_ROAD_READINESS.md).

`inspect_road_candidate.py FILE --sha256 DIGEST --output
data/generated/road_readiness/candidate.json` is a separate offline OSMnx CSV
research inspector, **not ingestion or a readiness certifier**. It checks bytes,
WKT coordinates, opaque ID/tag counts and repeated/reversed sequences without
merging geometry. Output is confined to ignored generated storage; construction
and navigation always remain false. See [candidate pins, reproduction and
rejection reasons](../docs/research/nakuru_road_candidates.md).

### Road appearance / material studies

`road_surface.js` provides visual-only surface profiles, metric texture scale,
roughness variation, dry/wet shading and synthetic sky reflections shared by
`web_preview3d.html` and `/road-lab` (`road_lab.html`). Start the C++ preview with
`AURA_START_VIEW=road-lab` for the studio; `/drive` opens the game. No new texture
downloads, topology, physics or map facility connections.
Run `node tests/road_surface_tests.js` (also in Python web-tool tests).
[Research, coverage, limitations and map-access checklist](../docs/research/road_materials_and_access.md).

### Terrain / vegetation / sky presentation

`terrain_nature.js` supplies row-major terrain geometry, triangle-matched root
sampling, segment/infrastructure exclusion masks, seeded short/tall/mixed/dry
grass, chunked instancing/LOD, wind and a procedural sky dome. It is used directly
by `web_preview3d.html` and `/terrain-lab` (`terrain_lab.html`).
`AURA_START_VIEW=terrain-lab` opens the studio first; `/drive` retains the game.
All terrain/vegetation in the studio is synthetic; source drafts suppress it.
No DEM, land-cover source, botanical species or observed weather is inferred.

Run `node tests/terrain_nature_tests.js` (included in Python tooling tests).
Optional GPU smoke: `tests/terrain_nature_browser_smoke.cjs` with locally installed
Playwright/Chromium. [Research and direct API integration guide](../docs/research/terrain_grass_and_sky.md).
