# AuraFleet Dual-Target Architecture (Browser Preview + Native On-Metal App)

AuraFleet runs from a **single C++20 simulation and source-map core** (`aura_sim`, `aura_world`, `aura_rt`, `SimLoopBridge`, `SourceMapStreamer`) across two presentation targets:

1. **Browser Preview (`aura_web_preview` on `:8080`)** — instant testing and live previewing in the browser (`/drive` and `/nairobi-map/`), backed by the C++20 HTTP/physics server and streaming the real `nairobi_upload_models_v1` 2 km tiles.
2. **Native On-Metal App (`project.godot` + `AuraSimLoop` GDExtension)** — installable Vulkan / Metal / D3D12 desktop application powered by Godot 4.6+ Forward+ and `engine/godot/aura_extension.cpp` (`libaura_extension.so` / `.dylib` / `.dll`), active on metal after completion.

Both targets load the **exact same real map pack** (`data/generated/nairobi_upload_models_v1`: 698 spatial tiles, cross-tile stitched OSM roads, `source_road_works.json` 3D elevated bridges/lane tags, and Central Bus Station `way/125299163`) and the **exact same vehicle definition** (`data/vehicles/mercedes_tourismo.json`).

---

## Native On-Metal Layout

- `src/aura/world/source_map_streamer.hpp` / `.cpp` — C++20 county-scale tile streamer, cross-tile OSM way stitcher, junction node splitter, 3D bridge/flyover builder, and `way/125299163` Central Bus Station anchor.
- `engine/godot/aura_bridge.hpp` / `.cpp` — `SimLoopBridge::loadSourceMap()`, automatic `updateSourceMapWindow()` hot-swapping across 2 km cell boundaries, `departStation()`, and multi-segment Kenya left-hand C++ `stepNativeAutopilot()`.
- `engine/godot/aura_extension.cpp` & `engine/godot/aura_sim.gdextension` — Godot 4.6+ `AuraSimLoop` native GDExtension node.
- `project.godot`, `godot/main.tscn`, `godot/scripts/native_world_driver.gd` — Native 3D Forward+ scene streaming the C++ map tiles, bridges, station, 6-wheel Tourismo coach, 14 cameras, and non-blocking HUD.
- `build_godot_extension.sh` & `tools/install_native.sh` — Turnkey native build, launcher installation (`~/.local/bin/aura-fleet`), and desktop integration.

---

## Installing & Running Natively on Metal

```bash
# 1. Verify native project files and detected toolchains
./tools/install_native.sh --check

# 2. Ensure the verified Nairobi source-map pack is compiled locally (if not already present)
python3 tools/run_preview.py --prepare-only

# 3. Compile C++20 core + Godot 4.6 GDExtension and install ~/.local/bin/aura-fleet
./tools/install_native.sh --install

# 4. Launch natively on metal (Vulkan / Metal / D3D12)
aura-fleet
# or directly:
./tools/install_native.sh --run
```
