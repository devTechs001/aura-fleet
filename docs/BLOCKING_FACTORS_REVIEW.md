# Blocking Factors Review — Real Nairobi 698-Tile World, Coach & Operator Roles

**Date:** 2026-12-04  
**Branch / PR:** `arena/ecaa74b3-aura-fleet` · PR #152  
**Scope:** Honest engineering review of what was blocking interactive progression on the real Nairobi 698-tile world + 13.1 m Mercedes-Benz Tourismo stack, what has been closed in code, and what remains before full road-grade, traffic, and packaged native production release.

---

## 1. Blocking Factors Closed in This Iteration

| Area | Previous Blocker | Resolution Implemented | Verification |
| :--- | :--- | :--- | :--- |
| **Single-tile / Bay B01 lock-in** | Players always spawned at Central Bus Station Bay B01 `(1287.438, -11.697)` in cell `[0, -1]` and had to drive manually across kilometres to test outer tiles (`[-1, 0]` Westlands, `[1, 1]` Kiambu Rd). | Added `SimLoopBridge::relocateToWorldPoint(x, y, yaw, snapToNearestRoad)` (`engine/godot/aura_bridge.cpp`), `POST /terminal/dispatch` (`tools/web_preview.cpp`), and 9 georeferenced Nairobi corridor presets in both `/drive` and native Godot 4.6 (`AuraSimLoop.relocate_to_world_point`). Cross-cell dispatches immediately hot-swap the 3×3 `SourceMapStreamer` window in C++ and WebGL/Godot. | `tests/source_building_tests.cpp` (`Westlands` -> `Kiambu` cross-tile relocation), `tests/cbd_terminal_roles_menu_tests.cjs`, live `:8080` `/terminal/dispatch`. |
| **Empty passenger terminals on streamed map** | `SourceMapStreamer` populated roads, junctions, and buildings, leaving `terminals_` empty (`terminalCount() == 0`), so C++ passenger queues and boarding stages had no stops on the real Nairobi map. | Added `SourceMapStreamer::buildWindowTerminals(...)` (`src/aura/world/source_map_streamer.cpp`) synthesizing up to 8 georeferenced Nairobi corridor stages (`> 120 m` clear of Bay B01 so station departure never stalls for auto-boarding) and regenerating waiting passenger clusters on every window stream. | `tests/source_building_tests.cpp` (`terminalCount() >= 4` on `nairobi_upload_models_v1`). |
| **Flat single-panel menu hiding C++ vehicle & world systems** | `/drive` had a minimal drawer exposing only 2 toggles (`Headlights`, `Passenger Door`) and 4 camera jump buttons, leaving C++ powertrain modes, retarder, ePBC, diff lock, service bays, 3D cutaway/explode (`coach.inspect`), livery, equatorial time/weather, and fleet contracts inaccessible from `/drive`. | Upgraded `#menuDrawer` (`tools/cbd_terminal.html`, `tools/cbd_terminal.js`) into a 5-role operator deck (**Driver · Dispatch · Engineer · World · Fleet**) while keeping the closed HUD under the `< 8.5%` viewport budget and preserving every existing DOM ID and shortcut. | `tests/cbd_terminal_roles_menu_tests.cjs`, `tests/cbd_terminal_camera_tests.cjs`. |
| **Unwired OM 470 sound engine in `/drive`** | `tools/coach_systems.js` (`AuraCoachSystems.create()` + `fromDrivingSnapshot` OM 470 6-cylinder diesel, pneumatics, retarder, and HELLA CA34 dual-air horn) was loaded in `/drive`, but had no UI toggle or snapshot feed. | Wired `AuraCoachSystems.create()` + `fromDrivingSnapshot(state, { inside })` and `[B]` / `Air Horn` in `tools/cbd_terminal.js` (`Driver` role tab) without re-introducing the retired `dsp_worklet.js` path. | `tests/current_fleet_tests.js`, `tests/cbd_terminal_roles_menu_tests.cjs`. |
| **Disconnected sky/fog/sun in `/drive` when changing `/env`** | Calling `POST /env` updated `SimLoopBridge` friction (`surf.mu`) and solar state (`state.tod`, `state.weather`), but `/drive` kept static midday Three.js sky/fog colors. | Wired `frame()` in `tools/cbd_terminal.js` to drive `scene.background`, `scene.fog` density/color, `hemiLight`, directional `sun` elevation/color/intensity, and automatic night cabin illumination directly from `state.tod` and `state.weather`. | Live `POST /env` verification (`dawn`, `noon`, `dusk`, `night`, `storm`, `fog`). |
| **Unbound `get_gear_mode` & missing role controls in native Godot 4.6** | `godot/scripts/native_world_driver.gd` called `sim.get_gear_mode()`, which was not bound in `AuraSimLoop::_bind_methods()`, and native Godot lacked role menus for dispatch, powertrain, and environment. | Bound `get_gear_mode`, `relocate_to_world_point`, `cycle_shift_program`, `get_shift_mode`, `toggle_epbc`, `set_time_of_day`, `set_weather_rain`, `set_weather_fog`, and `set_livery_index` in `engine/godot/aura_extension.cpp` and added the `[M]` 4-tab Role & Controls Drawer (`Driver`, `Dispatch`, `Engineer`, `World`) in `godot/scripts/native_world_driver.gd`. | `./build_godot_extension.sh` clean C++20 compilation of `libaura_extension.linux.template_debug.x86_64.so`. |

---

## 2. Remaining Blocking Factors (Ranked & Actionable)

### BF-1 (P0 · Fresh-Clone Bootstrap): Gitignored 698-Tile Map Pack (`data/generated/nairobi_upload_models_v1`)
- **Why it blocks fresh checkouts:** The 698-tile Nairobi real-map pack (`698` JSON + `.glb` tile pairs) is intentionally gitignored under `data/generated/` (`gitignore` + 128 MB repository artifact discipline). On a clean clone where `data/generated/nairobi_upload_models_v1/index.json` has not yet been generated or unpacked, `SimLoopBridge::loadDefaultWorld()` falls back to the procedural grid (`sourceMapActive: false`), and `/drive` falls back to the static station-only scene.
- **Current mitigation:** `SourceMapStreamer::resolveDefaultPackDir()` searches env var `AURA_SOURCE_MAP_DIR` and standard relative paths automatically; `Fleet` role readiness badge (`#readyStream`) explicitly surfaces `ACTIVE · 9 TILES` vs `FALLBACK SCENE` so silent fallback is never hidden.
- **Next engineering step to close:** Publish a versioned release tarball (`nairobi_upload_models_v1.tar.zst`) to GitHub Releases and add a deterministic checksum download/build step to `tools/install_native.sh` (plus a `--verify-map-pack` CLI check).

### BF-2 (P1 · 3D Elevation & Grade Separation): Deferred OSM Bridges/Viaducts & DEM Integration
- **Why it blocks full 3D highway realism:** Real Nairobi corridors such as the Nairobi Expressway viaduct over Uhuru Highway, Globe Cinema Roundabout flyovers, and Museum Hill interchanges have grade-separated OSM ways (`bridge=yes`, `layer=1..2`). Right now:
  1. Tile road centerlines stream at flat local Z (`0.0 m`) unless explicit node elevations are authored in tile JSON (`docs/NAIROBI_3D_ROADS_TODO.md`).
  2. Copernicus GLO-30 DEM raster sampling (`~1,795 m` Westlands down to `~1,660 m` eastern plains) and bridge abutment clearance envelopes (`>= 5.2 m` clear above lower carriageways for the `3.68 m` high Tourismo) are not yet baked into `nairobi_upload_models_v1`.
- **Current mitigation:** Grade-uncertain elevated spans remain flagged rather than guessed (`Not a surveyed replica` scope rule), preventing false bridge-deck collisions on surface Uhuru Highway / Haile Selassie corridors.
- **Next engineering step to close:** Run offline Copernicus GLO-30 terrain sampling into tile `z` coordinates, synthesize smoothed vertical grade splines (`|dz/ds| <= 8%`), and emit explicit bridge deck meshes + pillar clearances for `layer >= 1` ways (`docs/NAIROBI_3D_ROADS_TODO.md` Phases 1–4).

### BF-3 (P1 · Road Graph Semantics): Unauthored OSM Turn Restrictions, Signal Phases & Plan Overlaps
- **Why it blocks strict traffic-law enforcement & autopilot routing:** Per `docs/WORLD_ENGINEERING_AUDIT.md`, the imported Nairobi OSM extract still contains:
  - **Incomplete OSM `restriction` relations** (`no_right_turn`, `only_straight_on`, dual-carriageway median U-turn bans),
  - **22 traffic-signal nodes** without authored multi-phase green/amber/red timing groups,
  - **15 barrier / bollard nodes** on service/station approaches without explicit gate clearance rules,
  - **23 road-width vs building-footprint plan overlaps** where nominal OSM lane widths intrude slightly into adjacent building polygons.
- **Current mitigation:** `SourceMapStreamer` filters non-coach ways (`footway`, `steps`, `pedestrian`, `cycleway`, `path`) so the coach stays on drivable carriageways, and collision response keeps building footprints non-fatal at glancing kerb angles.
- **Next engineering step to close:** Parse OSM `type=restriction` relations into `world::Junction` turn masks, assign coordinated signal phase groups to the 22 signalized CBD junctions, and clip kerb/verge half-widths against adjacent `SourceBuilding` footprints during tile export.

### BF-4 (P1 · Multi-Agent Traffic): AI Vehicles Disabled (`agentCount = 0`) Across Tile Hot-Swaps
- **Why it blocks dense Nairobi matatu/traffic immersion:** `AuraSimLoop::init_world` and `SimLoopBridge::loadSourceMapWorld` currently initialize `agentCount = 0` (`engine/godot/aura_extension.cpp`, `engine/godot/aura_bridge.cpp`). Existing `TrafficManager` agent IDs bind to `RoadId` / `LaneIndex` indices that are rebuilt whenever `SourceMapStreamer::updateAround` crosses a 2 km tile boundary.
- **Current mitigation:** Station bays display 11 instanced parked coaches in `/drive`, and dynamic pedestrian clusters populate around the 8 active corridor terminals.
- **Next engineering step to close:** Key `TrafficVehicle` lane references by stable `(tileId, sourceWayId, s)` coordinates so AI matatus, buses, and cars persist seamlessly across `SourceMapStreamer` 3×3 window rebuilds without dangling `RoadId` indices.

### BF-5 (P2 · Native Desktop Execution): On-Metal Godot 4.6 Binary & Vulkan/Metal GPU Requirement
- **Why it blocks headless/cloud execution of the native client:** While `libaura_extension.linux.template_debug.x86_64.so` compiles cleanly in CI and this container via `./build_godot_extension.sh`, launching the native Godot 4.6 window (`godot4 --path .`) requires:
  1. The upstream Godot `4.6-stable` binary (`tools/install_native.sh` downloads from `github.com/godotengine/godot/releases/download/4.6-stable/...`), and
  2. A hardware Vulkan 1.2+ (Linux/Windows) or Metal (macOS) GPU + display server (`X11`/`Wayland`/macOS Quartz).
- **Current mitigation:** Browser `/drive` (`aura_web_preview` on `0.0.0.0:8080`) runs against the **exact same C++20 `SimLoopBridge` + `SourceMapStreamer` physics binary** and renders in any WebGL2 browser (including Arena Live Preview and software WebGL fallback).
- **Next engineering step to close:** Add a headless smoke test mode (`godot4 --headless --quit-after 5 --path .`) to a dedicated CI job that caches the Godot `4.6-stable` Linux binary and validates `project.godot` + `main.tscn` + `AuraSimLoop` scene tree boot without requiring a physical display.

### BF-6 (P3 · End-to-End Route Scoring): Tying Fleet Contracts to Real Corridor Terminal Arrivals
- **Why it blocks closed-loop career progression:** In the **Fleet** role tab, accepting a contract (`POST /career` `op: accept`) and boarding passengers at `SourceMapStreamer` corridor terminals both work independently, but contract completion payout is not yet triggered by arriving at a specific named Nairobi destination stage (e.g., *Bay B01 -> Westlands Stage* on time with `< 0.15 g` passenger comfort score).
- **Current mitigation:** Both systems (`CareerLedger` and `PassengerSystem`) run live in `SimLoopBridge::step` and report real-time balances and passenger counts in the **Dispatch** and **Fleet** role tabs.
- **Next engineering step to close:** Map `CareerLedger` route offers directly onto pairs of `SourceMapStreamer` corridor terminals (`originPreset -> destinationPreset`), displaying a live HUD distance-to-stage pin and settling ticket + contract bonuses upon door-open arrival within `20 m` of the target stage.
