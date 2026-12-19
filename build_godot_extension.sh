#!/usr/bin/env bash
# Build the native Godot 4.6+ GDExtension (`AuraSimLoop`) on metal
# (Linux x86_64/arm64, macOS arm64/x86_64, Windows MSYS2/MinGW).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

GODOT_CPP_PIN="c83a65144f01ad65b4fbbca76f1a4108d2fca1f2"
JOBS="${JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || nproc 2>/dev/null || echo 4)}"

if [ ! -f "third_party/godot-cpp/CMakeLists.txt" ]; then
    echo "[aura-native] Cloning pinned godot-cpp (${GODOT_CPP_PIN:0:8})..."
    mkdir -p third_party
    git clone --filter=blob:none --no-checkout \
        https://github.com/godotengine/godot-cpp.git third_party/godot-cpp
    git -C third_party/godot-cpp checkout "$GODOT_CPP_PIN"
fi

mkdir -p build/godot
echo "[aura-native] Configuring CMake with AURA_BUILD_GODOT_EXTENSION=ON..."
cmake -S . -B build \
    -DCMAKE_BUILD_TYPE=Release \
    -DAURA_BUILD_GODOT_EXTENSION=ON \
    -DGODOTCPP_API_VERSION=4.6 \
    -DGODOTCPP_PRECISION=single

echo "[aura-native] Compiling AuraSim C++20 core + GDExtension (${JOBS} jobs)..."
cmake --build build --target aura_extension -j "$JOBS"

echo "[aura-native] Built native GDExtension in build/godot/:"
ls -lh build/godot/*aura_extension*
