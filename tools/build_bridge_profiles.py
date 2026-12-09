#!/usr/bin/env python3
"""Build labelled, estimated deck profiles for every bridge way in a world.

OSM records that a way is a bridge (`bridge=*`, `layer=*`) but not its deck
height, clearance or ramp length. This tool derives those from what the source
does contain and labels every result as an estimate:

    clearance  = highest requirement of the road classes the deck crosses,
                 or a layer-based default when nothing crosses it
    thickness  = 2.0 m for viaducts/motorways, 1.5 m otherwise
    deck height= clearance + thickness
    ramp       = max(72 m, deck height / 5 %)

Deck height is a labelled estimate, not a survey. Nothing here may be presented
as measured, legal clearance or as-built geometry.

    python3 tools/build_bridge_profiles.py \
        data/generated/nairobi_core4_world.json \
        --output data/generated/nairobi_core4_bridges.json \
        --apply data/generated/nairobi_core4_world_3d.json

`--apply` writes a copy of the world with the previously empty `bridges` array
populated and `environment.flyovers` added. The original world is not modified.
Standard library only.
"""
from __future__ import annotations

import argparse
from collections import defaultdict
import json
import math
import sys

# Minimum vertical clearance used for an estimate, by class of the road below.
# These are engineering defaults for a game world, NOT Kenyan legal clearances.
CLEARANCE_BY_CLASS = {
    "motorway": 7.0, "trunk": 7.0,
    "motorway_link": 7.0, "trunk_link": 7.0,
    "primary": 6.0, "primary_link": 6.0,
    "secondary": 5.5, "secondary_link": 5.5,
    "tertiary": 5.5, "tertiary_link": 5.5,
    "unclassified": 4.8, "residential": 4.8, "living_street": 4.8,
    "service": 4.5, "track": 4.5,
}
DEFAULT_CLEARANCE = {0: 5.0, 1: 5.5, 2: 6.5}
MAX_DECK_HEIGHT = 16.0
RAMP_GRADE = 0.05
MIN_RAMP = 72.0


def lane_length(points: list[list[float]]) -> float:
    return sum(math.dist(a, b) for a, b in zip(points, points[1:]))


def is_bridge(lane: dict) -> bool:
    value = lane["source"]["tags"].get("bridge")
    return value not in (None, "no")


def bbox(points: list[list[float]]) -> tuple[float, float, float, float]:
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    return min(xs), min(ys), max(xs), max(ys)


def boxes_overlap(a, b, pad: float = 0.0) -> bool:
    return not (a[2] + pad < b[0] or b[2] + pad < a[0]
                or a[3] + pad < b[1] or b[3] + pad < a[1])


def orientation(ax, ay, bx, by, cx, cy) -> float:
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)


def segments_intersect(a, b, c, d) -> bool:
    """True for a proper crossing or a touch; collinear overlap counts too."""
    o1 = orientation(*a, *b, *c)
    o2 = orientation(*a, *b, *d)
    o3 = orientation(*c, *d, *a)
    o4 = orientation(*c, *d, *b)
    eps = 1e-9
    if ((o1 > eps and o2 < -eps) or (o1 < -eps and o2 > eps)) and \
       ((o3 > eps and o4 < -eps) or (o3 < -eps and o4 > eps)):
        return True

    def on_segment(p, q, r):
        return (min(p[0], r[0]) - eps <= q[0] <= max(p[0], r[0]) + eps and
                min(p[1], r[1]) - eps <= q[1] <= max(p[1], r[1]) + eps)

    if abs(o1) <= eps and on_segment(a, c, b):
        return True
    if abs(o2) <= eps and on_segment(a, d, b):
        return True
    if abs(o3) <= eps and on_segment(c, a, d):
        return True
    if abs(o4) <= eps and on_segment(c, b, d):
        return True
    return False


def crossing_classes(bridge: dict, roads: list[dict],
                     bridge_box) -> list[str]:
    """Classes of roads whose centreline truly crosses this deck's centreline."""
    classes = set()
    for road in roads:
        if road["source"]["wayId"] == bridge["source"]["wayId"]:
            continue
        if not boxes_overlap(bridge_box, bbox(road["points"]), pad=1.0):
            continue
        hit = False
        for a, b in zip(bridge["points"], bridge["points"][1:]):
            for c, d in zip(road["points"], road["points"][1:]):
                if segments_intersect(a, b, c, d):
                    hit = True
                    break
            if hit:
                break
        if hit:
            classes.add(road["source"]["tags"].get("highway", "unclassified"))
    return sorted(classes)


def estimate(classes: list[str], layer: int, highway: str,
             bridge_type: str) -> dict:
    requirements = [CLEARANCE_BY_CLASS[cls] for cls in classes
                    if cls in CLEARANCE_BY_CLASS]
    if requirements:
        clearance = max(requirements)
        method = "clearance from crossed road class"
    else:
        clearance = DEFAULT_CLEARANCE.get(min(max(layer, 0), 2), 5.0)
        method = "layer default; no road below detected"
    thickness = 2.0 if (bridge_type == "viaduct" or
                        highway in ("motorway", "trunk")) else 1.5
    height = min(MAX_DECK_HEIGHT, clearance + thickness)
    ramp = max(MIN_RAMP, height / RAMP_GRADE)
    return {
        "clearanceM": round(clearance, 2),
        "deckThicknessM": round(thickness, 2),
        "deckHeightM": round(height, 2),
        "rampLenM": round(ramp, 1),
        "status": "estimate",
        "confidence": "medium" if requirements else "low",
        "method": method,
    }


def group_bridge_lanes(lanes: list[dict]) -> dict[tuple[int, int], list[dict]]:
    groups: dict[tuple[int, int], list[dict]] = defaultdict(list)
    for lane in lanes:
        if is_bridge(lane):
            groups[(lane["source"]["wayId"],
                    lane["source"]["direction"])].append(lane)
    return groups


def run_flags(bridge_lanes: list[dict]) -> dict[int, tuple[bool, bool]]:
    """Whether each lane starts/ends the physical deck run.

    A deck can continue from one OSM way into another, so this must consider
    every bridge lane, not just the lanes of one way. Internal joins get no
    ramp; only the true outer ends of a deck run do.
    """
    ids = {lane["id"] for lane in bridge_lanes}
    flags = {}
    for lane in bridge_lanes:
        has_predecessor = any(lane["id"] in other["next"]
                              for other in bridge_lanes)
        has_successor = any(nxt in ids for nxt in lane["next"])
        flags[lane["id"]] = (not has_predecessor, not has_successor)
    return flags


class _UnionFind:
    def __init__(self) -> None:
        self.parent: dict[tuple[int, str], tuple[int, str]] = {}

    def add(self, node: tuple[int, str]) -> None:
        self.parent.setdefault(node, node)

    def find(self, node: tuple[int, str]) -> tuple[int, str]:
        root = node
        while self.parent[root] != root:
            root = self.parent[root]
        while self.parent[node] != root:
            self.parent[node], node = root, self.parent[node]
        return root

    def union(self, a: tuple[int, str], b: tuple[int, str]) -> None:
        self.add(a)
        self.add(b)
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[max(ra, rb)] = min(ra, rb)


def relax_endpoint_heights(bridge_lanes: list[dict],
                           entries: list[dict]) -> dict[int, tuple[float, float]]:
    """Make deck heights continuous across every internal lane join.

    Each bridge lane has a start and an end deck height. A join between the
    end of lane A and the start of lane B is one physical point, so both nodes
    are unioned and all nodes in a connected set receive the mean of their
    per-way estimates. Outer ends keep their own estimate and are ramped.

    Returns {lane_id: (h0, h1)} in metres.
    """
    initial: dict[int, float] = {}
    for entry in entries:
        for row in entry["lanes"]:
            initial[row["lane"]] = entry["deckHeightM"]
    uf = _UnionFind()
    for lane_id in initial:
        uf.add((lane_id, "start"))
        uf.add((lane_id, "end"))
    for lane in bridge_lanes:
        lane_id = lane["id"]
        if lane_id not in initial:
            continue
        for nxt in lane["next"]:
            if nxt in initial:
                uf.union((lane_id, "end"), (nxt, "start"))

    sets: dict[tuple[int, str], list[tuple[int, str]]] = defaultdict(list)
    for node in list(uf.parent):
        sets[uf.find(node)].append(node)
    value: dict[tuple[int, str], float] = {}
    for nodes in sets.values():
        mean = sum(initial[node[0]] for node in nodes) / len(nodes)
        for node in nodes:
            value[node] = mean
    return {lane_id: (round(value[(lane_id, "start")], 3),
                      round(value[(lane_id, "end")], 3))
            for lane_id in initial}


def build_profiles(world: dict) -> dict:
    lanes = world["lanes"]
    roads = [lane for lane in lanes if not is_bridge(lane)]
    bridge_lanes = [lane for lane in lanes if is_bridge(lane)]
    groups = group_bridge_lanes(lanes)
    flags = run_flags(bridge_lanes)
    entries = []
    for (way_id, direction), group in sorted(groups.items()):
        tags = group[0]["source"]["tags"]
        name = tags.get("name")
        bridge_type = tags.get("bridge", "yes")
        highway = tags.get("highway", "unclassified")
        try:
            layer = int(tags.get("layer") or 0)
        except (TypeError, ValueError):
            layer = 0
        canonical = next((lane for lane in group
                          if lane["source"]["direction"] == 1), group[0])
        bridge_box = bbox(canonical["points"])
        classes = crossing_classes(canonical, roads, bridge_box)
        profile = estimate(classes, layer, highway, bridge_type)
        lane_rows = []
        for lane in sorted(group, key=lambda item: item["id"]):
            ramp_in, ramp_out = flags[lane["id"]]
            lane_rows.append({
                "lane": lane["id"],
                "s0": 0.0,
                "s1": round(lane_length(lane["points"]), 3),
                "rampIn": ramp_in,
                "rampOut": ramp_out,
            })
        entries.append({
            "wayId": way_id,
            "name": name or f"{bridge_type} way/{way_id}",
            "direction": direction,
            "layer": layer,
            "highway": highway,
            "bridgeType": bridge_type,
            "lanes": lane_rows,
            "crossedClasses": classes,
            **profile,
        })

    # A deck can continue across ways. Relax shared endpoints so the vertical
    # profile has no step at an internal join.
    endpoints = relax_endpoint_heights(bridge_lanes, entries)
    for entry in entries:
        for row in entry["lanes"]:
            h0, h1 = endpoints[row["lane"]]
            row["h0"] = h0
            row["h1"] = h1

    entry_heights = [entry["deckHeightM"] for entry in entries]
    lane_heights = [value for pair in endpoints.values() for value in pair]
    summary = {
        "ways": len({entry["wayId"] for entry in entries}),
        "groups": len(entries),
        "lanes": sum(len(entry["lanes"]) for entry in entries),
        "withCrossings": sum(1 for entry in entries if entry["crossedClasses"]),
        "withoutCrossings": sum(1 for entry in entries if not entry["crossedClasses"]),
        "deckHeightMinM": min(entry_heights) if entry_heights else None,
        "deckHeightMaxM": max(entry_heights) if entry_heights else None,
        "laneHeightMinM": round(min(lane_heights), 3) if lane_heights else None,
        "laneHeightMaxM": round(max(lane_heights), 3) if lane_heights else None,
        "internalRamps": sum(1 for entry in entries
                             for row in entry["lanes"]
                             if not row["rampIn"] or not row["rampOut"]),
        "rampLenMinM": min((entry["rampLenM"] for entry in entries), default=None),
        "rampLenMaxM": max((entry["rampLenM"] for entry in entries), default=None),
    }
    return {
        "schemaVersion": 1,
        "type": "bridge-profiles-labelled-estimates",
        "sourceWorld": world.get("name"),
        "method": {
            "clearance": "max class requirement of crossed road centrelines, "
                         "else layer default",
            "thickness": "2.0 m viaduct/motorway, 1.5 m otherwise",
            "deckHeight": "clearance + thickness, capped at 16 m",
            "endpoints": "shared lane joins average their endpoint estimates so "
                         "the deck is continuous; only outer ends ramp",
            "ramp": "max(72 m, deckHeight / 5%)",
            "status": "estimate — never measured, never a legal clearance",
        },
        "bridges": entries,
        "summary": summary,
    }


def apply_profiles(world: dict, sidecar: dict) -> dict:
    world = json.loads(json.dumps(world))  # cheap deep copy, keeps input intact
    world["bridges"] = []
    environment = world.setdefault("environment", {})
    environment["flyovers"] = []
    for entry in sidecar["bridges"]:
        for row in entry["lanes"]:
            lane = world["lanes"][row["lane"]]
            rail = min(3.5, max(2.0, lane["width"] / 2.0 - 0.3))
            world["bridges"].append({
                "lane": row["lane"],
                "s0": row["s0"],
                "s1": row["s1"],
                "name": entry["name"],
                "railOffset": round(rail, 2),
            })
            environment["flyovers"].append({
                "lane": row["lane"],
                "s0": row["s0"],
                "s1": row["s1"],
                "h": entry["deckHeightM"],
                "h0": row["h0"],
                "h1": row["h1"],
                "rampIn": row["rampIn"],
                "rampOut": row["rampOut"],
                "name": entry["name"],
            })
    return world


def main() -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("world")
    ap.add_argument("--output", required=True,
                    help="profile sidecar JSON")
    ap.add_argument("--apply", default=None,
                    help="also write a world copy with bridges/flyovers applied")
    args = ap.parse_args()
    try:
        with open(args.world, encoding="utf8") as stream:
            world = json.load(stream)
    except (OSError, json.JSONDecodeError) as exc:
        raise SystemExit(f"build_bridge_profiles: cannot read world: {exc}")
    sidecar = build_profiles(world)
    with open(args.output, "w", encoding="utf8") as stream:
        json.dump(sidecar, stream, indent=1, allow_nan=False)
    print(f"wrote {args.output}", file=sys.stderr)
    print(json.dumps(sidecar["summary"], indent=2), file=sys.stderr)
    if args.apply:
        applied = apply_profiles(world, sidecar)
        with open(args.apply, "w", encoding="utf8") as stream:
            json.dump(applied, stream, separators=(",", ":"), allow_nan=False)
        print(f"wrote {args.apply} (bridges={len(applied['bridges'])}, "
              f"flyovers={len(applied['environment']['flyovers'])})",
              file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
