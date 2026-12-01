#!/usr/bin/env bash
# Build the GDExtension and stage it into the demo project, then optionally
# run Godot:  GODOT_BIN=/path/to/godot ./scripts/build_demo.sh
set -euo pipefail
cd "$(dirname "$0")/.."
./build_godot_extension.sh
mkdir -p demo/build/godot
cp build/godot/libaura_extension.linux.template_release.x86_64.so demo/build/godot/
echo "Extension staged into demo/build/godot/."
if [[ -n "${GODOT_BIN:-}" ]]; then
  exec "$GODOT_BIN" --path demo "$@"
else
  echo "Set GODOT_BIN to your Godot 4.6 binary to launch, or open demo/ in the editor."
fi
