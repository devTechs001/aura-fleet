#!/bin/sh
# Reproducible restore-safe preview. All setup errors remain visible.
# Use --offline to prohibit downloads, --prepare-only to stop before serving.
set -eu
cd "$(dirname "$0")/.."
exec python3 tools/run_preview.py "$@"
