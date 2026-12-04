#!/bin/sh
# AuraFleet preview boot (self-healing).
#
# The Arena preview only shows content while this process runs: sandbox
# session restores kill background processes AND drop the build/ directory,
# so run this again (or ask the agent to) whenever the preview window shows
# no world/buses. One command repairs everything and boots.
#
# Steps (see docs/BUS_TERMINAL.md "Boot procedure"):
#   1. Regenerate the Nairobi source draft when missing (--fetch retrieves
#      the pinned GitHub mirror; it is the normal path after a session
#      restore because data/raw/ is not persisted either).
#   2. Reinstall cmake (pip) when missing and rebuild when the binary is
#      absent (snapshot restores drop build/).
#   3. Start the C++ preview server on ${AURA_WEB_PORT:-8080}.
set -e
cd "$(dirname "$0")/.."

if ! command -v cmake >/dev/null 2>&1; then
  echo "[run_preview] cmake missing — reinstalling (pip)..."
  pip install --quiet --break-system-packages cmake 2>/dev/null || \
    pip install --quiet cmake 2>/dev/null || true
  export PATH="$HOME/.local/bin:$PATH"
fi

if [ ! -f build/aura_web_preview ] || [ tools/web_preview3d.html -nt build/aura_web_preview ]; then
  echo "[run_preview] configuring + building (first boot after a restore)..."
  cmake -S . -B build -DCMAKE_BUILD_TYPE=Release >/dev/null
  cmake --build build -j 4 >/dev/null
fi

if [ ! -f data/generated/nairobi_cbd_source_draft.json ]; then
  echo "[run_preview] Nairobi draft missing — regenerating from the pinned mirror..."
  python3 tools/acquire_nairobi_draft.py --fetch >/dev/null 2>&1 || {
    echo "[run_preview] WARNING: could not regenerate the Nairobi draft;"
    echo "             the server will boot-fail honestly — check network access."
  }
fi

exec env AURA_WEB_PORT="${AURA_WEB_PORT:-8080}" ./build/aura_web_preview
