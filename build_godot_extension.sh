#!/usr/bin/env bash
# Presentation-gate spike B build: Godot 4.6 GDExtension around AuraSim.
# Prereqs: godot-cpp cloned to third_party/godot-cpp (pinned commit in
# docs/research/presentation_gate_adr.md) and built:
#   cmake -S third_party/godot-cpp -B build/godot-cpp \
#     -DCMAKE_BUILD_TYPE=Release -DGODOTCPP_TARGET=template_release \
#     -DGODOTCPP_API_VERSION=4.6 -DGODOTCPP_PRECISION=single
#   cmake --build build/godot-cpp -j 4
set -euo pipefail
mkdir -p build/godot
cd "$(dirname "$0")"

# Our static libs must be current (stale-build guard).
cmake --build build --target aura_sim aura_world aura_rt aura_core -j 4

GDCPP=third_party/godot-cpp
API_JSON=$GDCPP/gdextension/extension_api-4-6.json
GDCPP_A=build/godot-cpp/bin/libgodot-cpp.linux.template_release.x86_64.a
INC="-I. -Isrc -I$GDCPP/include -I$GDCPP/gdextension -Ibuild/godot-cpp/gen/include"
FLAGS="-std=c++17 -O2 -fPIC -fvisibility=hidden -D_GLIBCXX_USE_CXX11_ABI=1"
# Godot 4.6 ABI is C++17; our libs are C++20 static archives consumed as-is.

g++ $FLAGS $INC -c engine/godot/aura_extension.cpp \
    -o build/godot_extension.o
g++ -shared -fPIC build/godot_extension.o \
    build/libaura_sim.a build/libaura_world.a build/libaura_rt.a \
    build/libaura_core.a "$GDCPP_A" \
    -o build/godot/libaura_extension.linux.template_release.x86_64.so \
    -Wl,--whole-archive -lpthread -Wl,--no-whole-archive
echo "OK: build/godot/libaura_extension.linux.template_release.x86_64.so"
