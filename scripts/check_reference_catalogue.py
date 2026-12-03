#!/usr/bin/env python3
"""Check that the preview reference catalogue matches its local image assets."""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
html = (ROOT / "tools/web_preview3d.html").read_text(encoding="utf-8")
match = re.search(r"const BLUEPRINT_LIST = \[(.*?)\n\];", html, re.S)
if not match:
    sys.exit("Missing BLUEPRINT_LIST")
entries = re.findall(r"\['([^']+)',\s*'([^']+)',\s*'([^']+)'", match.group(1))
if not entries:
    sys.exit("No catalogue entries found")
allowed_categories = {"vehicles", "cockpits", "gauges", "engines", "wheels", "coach", "concepts"}
seen = set()
for name, label, category in entries:
    if name in seen or category not in allowed_categories or not label:
        sys.exit(f"Duplicate or invalid entry: {name}")
    seen.add(name)
    path = ROOT / "assets/reference_blueprints" / name
    if not path.is_file():
        sys.exit(f"Missing catalogue image: {name}")
    data = path.read_bytes()
    if name.endswith(".jpg") and not data.startswith(b"\xff\xd8\xff"):
        sys.exit(f"Invalid JPEG: {name}")
    if name.endswith(".webp") and not (data.startswith(b"RIFF") and data[8:12] == b"WEBP"):
        sys.exit(f"Invalid WebP: {name}")
    if not name.endswith((".jpg", ".webp")):
        sys.exit(f"Unexpected image type: {name}")
print(f"Reference catalogue: {len(entries)} unique, readable images")
