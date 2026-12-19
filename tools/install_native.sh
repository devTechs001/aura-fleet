#!/usr/bin/env bash
# AuraFleet Native On-Metal Builder & Installer
#
# Usage:
#   ./tools/install_native.sh --check        # verify native presence & toolchains
#   ./tools/install_native.sh --build        # compile C++20 core + Godot 4.6 GDExtension
#   ./tools/install_native.sh --install      # build + install native launcher & desktop entry
#   ./tools/install_native.sh --run          # build (if needed) and launch natively on metal
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

MODE="${1:---install}"
BIN_DIR="${HOME}/.local/bin"
APP_DIR="${HOME}/.local/share/applications"

find_godot_bin() {
    for candidate in "${GODOT_BIN:-}" godot4 godot-4 godot "/Applications/Godot.app/Contents/MacOS/Godot"; do
        if [ -n "$candidate" ] && command -v "$candidate" >/dev/null 2>&1; then
            command -v "$candidate"
            return 0
        elif [ -n "$candidate" ] && [ -f "$candidate" ] && [ -x "$candidate" ]; then
            echo "$candidate"
            return 0
        fi
    done
    return 1
}

check_presence() {
    echo "=== AuraFleet Native On-Metal Presence ==="
    for req in project.godot engine/godot/aura_sim.gdextension engine/godot/aura_extension.cpp godot/main.tscn godot/scripts/native_world_driver.gd src/aura/world/source_map_streamer.cpp; do
        if [ ! -f "$req" ]; then
            echo "ERROR: Missing native artifact: $req" >&2
            exit 1
        fi
        echo "  [OK] $req"
    done
    if [ -f "data/generated/nairobi_upload_models_v1/index.json" ]; then
        echo "  [OK] Real map pack ready: data/generated/nairobi_upload_models_v1"
    else
        echo "  [INFO] Map pack not yet generated on this machine (run ./tools/install_native.sh --bootstrap-map to build verified 698-tile Nairobi map)"
    fi
    if GBIN="$(find_godot_bin)"; then
        echo "  [OK] Godot 4 runtime detected: $GBIN"
    else
        echo "  [INFO] Godot 4.6+ binary not in PATH yet (set GODOT_BIN=/path/to/godot4 when launching on metal)"
    fi
}

build_native() {
    ./build_godot_extension.sh
}

install_launcher() {
    build_native
    mkdir -p "$BIN_DIR"
    cat > "${BIN_DIR}/aura-fleet" <<EOF
#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="${ROOT_DIR}"
for candidate in "\${GODOT_BIN:-}" godot4 godot-4 godot "/Applications/Godot.app/Contents/MacOS/Godot"; do
    if [ -n "\$candidate" ] && command -v "\$candidate" >/dev/null 2>&1; then
        exec "\$(command -v "\$candidate")" --path "\$ROOT_DIR" "\$@"
    elif [ -n "\$candidate" ] && [ -f "\$candidate" ] && [ -x "\$candidate" ]; then
        exec "\$candidate" --path "\$ROOT_DIR" "\$@"
    fi
done
echo "Godot 4.6+ runtime not found. Install Godot 4.6+ or set GODOT_BIN=/path/to/godot4." >&2
exit 1
EOF
    chmod +x "${BIN_DIR}/aura-fleet"
    echo "[aura-native] Installed native command: ${BIN_DIR}/aura-fleet"

    if [ "$(uname -s)" = "Linux" ]; then
        mkdir -p "$APP_DIR"
        cat > "${APP_DIR}/aura-fleet.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=AuraFleet Coach Simulator
Comment=Native C++20 Coach Simulator on Real Nairobi & Kenya OSM Maps
Exec=${BIN_DIR}/aura-fleet
Path=${ROOT_DIR}
Terminal=false
Categories=Game;Simulation;
EOF
        echo "[aura-native] Installed desktop entry: ${APP_DIR}/aura-fleet.desktop"
    fi
}

case "$MODE" in
    --check)
        check_presence
        ;;
    --build)
        check_presence
        build_native
        ;;
    --bootstrap-map)
        python3 "${ROOT_DIR}/tools/bootstrap_nairobi_map.py"
        check_presence
        ;;
    --install)
        check_presence
        install_launcher
        ;;
    --run)
        check_presence
        if [ ! -f "build/godot/libaura_extension.so" ] && [ ! -f "build/godot/libaura_extension.dylib" ] && [ ! -f "build/godot/aura_extension.dll" ]; then
            build_native
        fi
        GBIN="$(find_godot_bin)" || {
            echo "ERROR: Install Godot 4.6+ or set GODOT_BIN=/path/to/godot4 to launch on metal." >&2
            exit 1
        }
        exec "$GBIN" --path "$ROOT_DIR"
        ;;
    *)
        echo "Usage: $0 [--check|--bootstrap-map|--build|--install|--run]" >&2
        exit 2
        ;;
esac
