#!/usr/bin/env python3
"""Build a pinned source city's inspect-only 3D models (select with --city)."""
# Keep the established Nakuru entry point/API compatible; share its conservative
# whole-ring and source-cell compiler instead of duplicating city-specific logic.
from build_nakuru_models import main

if __name__ == '__main__':
    main()
