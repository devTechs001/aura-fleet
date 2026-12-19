# Nairobi CBD · Central Bus Station driving scene

## Start and controls

Open **`/drive`** (alias `/bus-station`) in the browser preview — or launch natively
on metal via `./tools/install_native.sh --run` (`docs/NATIVE_APP.md`). When the
verified 698-tile Nairobi source-map pack (`data/generated/nairobi_upload_models_v1`)
is present, C++20 `SourceMapStreamer` (`src/aura/world/source_map_streamer.cpp`)
streams 2 km spatial tiles directly into `SimLoopBridge` and spawns the manufactured
Mercedes-Benz Tourismo inside **Nairobi Central Bus Station** (`way/125299163`,
Temple Road / Hakati Road) at **Bay B01** (`x = 1287.44, y = -11.70`, stitched
`way/693744690`), with neutral selected, doors closed, engine running, and parking
brake applied. (When no city map pack is available offline, `/drive` falls back
cleanly to `data/scenes/cbd_terminal.json`.)

- **`Depart`**: closes doors, releases the parking brake, selects **`D`**, and
  applies a pull-away pulse to roll smoothly out of Bay B01 toward the Temple Road
  and Hakati Road exits (`way/693744691`).
- **`▲ Accel`** / **WASD** / **Arrows**: acceleration, service brake, and steering
  (pressing `▲ Accel` / `W` / `↑` from `N · PARK` with doors closed automatically
  releases Park and engages **`D`**).
- **`D` / `N` / `R` / `Park`** (`[P]` / `[R]`): direct gear and parking-brake
  controls.
- **`Auto CBD`**: shared C++20 multi-segment left-hand router (`stepNativeAutopilot`)
  across stitched OSM roads and dynamic 2 km tile boundaries; any manual pedal or
  steering input hands control back immediately.
- **`Reset`**: returns the coach to Bay B01 in `N · PARK`.
- **`Info` (`[M]`) & `HUD` (`[H]`)**: compact non-blocking top status/camera pills
  and single-row bottom dock (`< 6%` viewport area), with a collapsible Info drawer
  and minimal-HUD toggle.
- **`C` / `Shift+C`**, **`1`–`9` / `0`**, **`View ▸`**, and **`#cameraSelect`**:
  switch across all **14 camera views**.

## Real maps infrastructure & dual-target architecture

Both the browser preview (`aura_web_preview`) and the native on-metal Godot 4.6+
GDExtension (`project.godot` + `engine/godot/aura_extension.cpp`) consume the
same real map pack (`data/generated/nairobi_upload_models_v1`):

- **C++20 county tile streaming (`src/aura/world/source_map_streamer.cpp`)**:
  reads `index.json`, `tiles/x{gx}_y{gy}.json`, and `source_road_works.json`,
  stitches cross-tile OSM road fragments by original node indices, splits ways at
  shared junction nodes to form an exact left-hand `RoadNetwork` graph, builds 3D
  elevated viaduct `Flyover`s, loads exact `Polygon2` building collision rings, and
  hot-swaps `3x3` (`6 km x 6 km`) tile windows as the bus crosses cell boundaries.
- **Browser 3D tile streaming (`tools/cbd_terminal.js`)**: streams `/nairobi-map/`
  `index.json`, `tiles/x{gx}_y{gy}.json`, `source_road_works.json`, and
  `source_city_polish.json` dynamically around the coach alongside the authored
  12-bay Central Bus Station (`way/125299163`).
- **Native on-metal app (`project.godot`, `godot/`, `tools/install_native.sh`)**:
  drives `AuraSimLoop` directly on Vulkan / Metal / D3D12 without needing a browser.

