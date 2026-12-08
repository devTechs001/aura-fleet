#!/usr/bin/env python3
"""Read-only audit of authored local game worlds; never fills gaps/connects roads.

Usage: python3 tools/audit_world_alignment.py tests/fixtures/worlds/alignment_loop.json
Output is JSON on stdout; redirect large reports into ignored data/generated.
References such as next/lane are runtime ARRAY INDICES, not lane.id labels.
"""
import argparse
import json
import math
from pathlib import Path


def segments(points):
    station = 0.0
    for a, b in zip(points, points[1:]):
        length = math.dist(a, b)
        if length > 1e-9:
            yield a, b, station, length
        station += length


def crossing(a, b, c, d):
    x, y = b[0] - a[0], b[1] - a[1]
    u, v = d[0] - c[0], d[1] - c[1]
    determinant = x * v - y * u
    if abs(determinant) < 1e-9:
        return None  # Collinear/parallel roads are not an underpass.
    qx, qy = c[0] - a[0], c[1] - a[1]
    t = (qx * v - qy * u) / determinant
    s = (qx * y - qy * x) / determinant
    return t if 0 <= t <= 1 and 0 <= s <= 1 else None


def audit(world):
    lanes = world.get("lanes", [])
    findings = []
    for i, lane in enumerate(lanes):
        points = lane.get("points", [])
        if len(points) < 2:
            findings.append({"kind": "invalid-lane", "lane": i})
            continue
        for following in lane.get("next", []):
            if not 0 <= following < len(lanes):
                findings.append({"kind": "invalid-next-index", "lane": i, "next": following})
                continue
            other = lanes[following].get("points", [])
            if not other:
                continue
            gap = math.dist(points[-1], other[0])
            if gap > 2:
                findings.append({"kind": "disconnected-next", "lane": i, "next": following,
                                 "gapM": round(gap, 3)})
    for flyover in world.get("environment", {}).get("flyovers", []):
        index = flyover.get("lane", -1)
        if not 0 <= index < len(lanes):
            findings.append({"kind": "invalid-flyover-lane", "lane": index})
            continue
        points = lanes[index].get("points", [])
        length = sum(s[3] for s in segments(points))
        s0, s1 = flyover.get("s0", 0), flyover.get("s1", 0)
        if not 0 <= s0 < s1 <= length:
            findings.append({"kind": "invalid-flyover-window", "lane": index})
            continue
        crossed = set()
        for a, b, start, size in segments(points):
            for other_index, other in enumerate(lanes):
                if other_index == index:
                    continue
                for c, d, _, _ in segments(other.get("points", [])):
                    fraction = crossing(a, b, c, d)
                    if fraction is not None and s0 <= start + fraction * size <= s1:
                        crossed.add(other_index)
        if not crossed:
            findings.append({"kind": "flyover-without-crossed-road", "lane": index,
                             "name": flyover.get("name", ""), "s0": s0, "s1": s1})
    return {"laneCount": len(lanes), "findings": findings,
            "policy": "Report only: no inferred roads, ramps or geometry replacement."}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("world", type=Path)
    args = parser.parse_args()
    print(json.dumps(audit(json.loads(args.world.read_text())), indent=2))


if __name__ == "__main__":
    main()
