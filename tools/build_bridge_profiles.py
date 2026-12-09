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
import bisect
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


def is_tunnel(lane: dict) -> bool:
    value = lane.get("source", {}).get("tags", {}).get("tunnel")
    return value not in (None, "", "no")


def _is_hex64(value: object) -> bool:
    return (isinstance(value, str) and len(value) == 64 and
            all(ch in "0123456789abcdefABCDEF" for ch in value))


def validate_sidecar(sidecar: dict) -> None:
    """Enforce provenance rules: no unverified height may claim 'measured'."""
    for entry in sidecar.get("bridges", []):
        status = entry.get("status", "estimate")
        if status == "measured":
            if not _is_hex64(entry.get("surveySourceSha256")):
                raise ValueError(
                    f"bridge {entry.get('name', '<unnamed>')} labelled "
                    "'measured' requires 64-hex surveySourceSha256")
        elif status != "estimate":
            raise ValueError(
                f"bridge {entry.get('name', '<unnamed>')} has unsupported "
                f"status {status!r}; expected 'estimate' or 'measured'")
    for tunnel in sidecar.get("tunnels", []):
        if tunnel.get("status") != "topology-only":
            raise ValueError(
                f"tunnel {tunnel.get('name', '<unnamed>')} must carry "
                "status 'topology-only'")


def build_tunnels(world: dict) -> list[dict]:
    """Index OSM tunnel ways as topology-only (never fake cut-and-cover)."""
    by_way: dict[int, list[dict]] = defaultdict(list)
    for lane in world.get("lanes", []):
        if is_tunnel(lane):
            by_way[int(lane["source"]["wayId"])].append(lane)
    tunnels: list[dict] = []
    for way_id, group in sorted(by_way.items()):
        tags = group[0]["source"]["tags"]
        tunnel_type = tags.get("tunnel", "yes")
        highway = tags.get("highway", "unclassified")
        try:
            layer = int(tags.get("layer") or -1)
        except (TypeError, ValueError):
            layer = -1
        tunnels.append({
            "wayId": way_id,
            "name": tags.get("name") or f"tunnel way/{way_id}",
            "tunnelType": tunnel_type,
            "highway": highway,
            "layer": layer,
            "lanes": sorted(lane["id"] for lane in group),
            "status": "topology-only",
            "method": ("OSM tunnel tag; kept topology-only with no "
                       "fabricated cut-and-cover depth"),
        })
    return tunnels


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

    tunnels = build_tunnels(world)
    entry_heights = [entry["deckHeightM"] for entry in entries]
    lane_heights = [value for pair in endpoints.values() for value in pair]
    summary = {
        "ways": len({entry["wayId"] for entry in entries}),
        "groups": len(entries),
        "lanes": sum(len(entry["lanes"]) for entry in entries),
        "tunnels": len(tunnels),
        "tunnelLanes": sum(len(item["lanes"]) for item in tunnels),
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
            "tunnels": "OSM tunnel ways recorded as topology-only; no depth "
                       "or cut-and-cover profile fabricated",
            "status": "estimate — never measured, never a legal clearance",
        },
        "bridges": entries,
        "tunnels": tunnels,
        "summary": summary,
    }


def _flyover_start_h(flyover: dict) -> float:
    h0 = flyover.get("h0", -1.0)
    return float(h0 if h0 >= 0.0 else flyover.get("h", 6.5))


def _flyover_end_h(flyover: dict) -> float:
    h1 = flyover.get("h1", -1.0)
    return float(h1 if h1 >= 0.0 else flyover.get("h", 6.5))


def _flyover_ramp_length(flyover: dict) -> float:
    ramp_len = float(flyover.get("rampLen", -1.0))
    if ramp_len > 0.0:
        return ramp_len
    return max(72.0, max(_flyover_start_h(flyover), _flyover_end_h(flyover)) * 13.0)


def ground_elevation_at(lane_ground: list, lane_index: int, station: float,
                        datum_m: float = 0.0) -> tuple[float, float]:
    """Return (height_m, slope_rad) matching aura::world::groundElevationAt."""
    if lane_index < 0 or lane_index >= len(lane_ground):
        return 0.0, 0.0
    samples = lane_ground[lane_index]
    if not samples:
        return 0.0, 0.0
    if len(samples) == 1 or station <= samples[0][0]:
        return float(samples[0][1]) - datum_m, 0.0
    if station >= samples[-1][0]:
        return float(samples[-1][1]) - datum_m, 0.0
    stations = [pt[0] for pt in samples]
    idx = bisect.bisect_right(stations, station)
    idx = min(max(idx, 1), len(samples) - 1)
    s0, z0 = float(samples[idx - 1][0]), float(samples[idx - 1][1])
    s1, z1 = float(samples[idx][0]), float(samples[idx][1])
    span = s1 - s0
    if span <= 1e-9:
        return z1 - datum_m, 0.0
    u = min(max((station - s0) / span, 0.0), 1.0)
    return (z0 + (z1 - z0) * u) - datum_m, math.atan((z1 - z0) / span)


def flyover_elevation_at(flyovers: list[dict], lane_index: int,
                         station: float) -> tuple[float, float]:
    """Return (deck_height_m, slope_rad) matching aura::world::flyoverElevationAt."""
    best = 0.0
    best_slope = 0.0
    for f in flyovers:
        if f.get("lane") != lane_index:
            continue
        s0 = float(f.get("s0", 0.0))
        s1 = float(f.get("s1", 0.0))
        h0 = _flyover_start_h(f)
        h1 = _flyover_end_h(f)
        ramp = _flyover_ramp_length(f)
        ramp_in = bool(f.get("rampIn", True))
        ramp_out = bool(f.get("rampOut", True))
        lo = s0 - ramp if ramp_in else s0
        hi = s1 + ramp if ramp_out else s1
        if station < lo or station > hi:
            continue
        if ramp_in and station < s0:
            u = (station - (s0 - ramp)) / ramp
            h = h0 * 0.5 * (1.0 - math.cos(math.pi * u))
            slope = math.atan((0.5 * h0 * math.pi / ramp) * math.sin(math.pi * u))
        elif ramp_out and station > s1:
            u = (station - s1) / ramp
            h = h1 * 0.5 * (1.0 + math.cos(math.pi * u))
            slope = math.atan((-0.5 * h1 * math.pi / ramp) * math.sin(math.pi * u))
        else:
            span = max(1e-6, s1 - s0)
            u = min(max((station - s0) / span, 0.0), 1.0)
            h = h0 + (h1 - h0) * (3.0 * u * u - 2.0 * u * u * u)
            slope = math.atan((h1 - h0) * 6.0 * u * (1.0 - u) / span)
        if h > best:
            best = h
            best_slope = slope
    return best, best_slope


def road_elevation_at(world: dict, lane_index: int,
                      station: float) -> tuple[float, float]:
    """Return (height_m, slope_rad) matching aura::world::roadElevationAt."""
    env = world.get("environment") or {}
    lane_ground = env.get("laneGround") or []
    datum_m = float(env.get("groundDatumM", 0.0))
    ground, g_slope = ground_elevation_at(lane_ground, lane_index, station, datum_m)
    deck, d_slope = flyover_elevation_at(env.get("flyovers") or [], lane_index, station)
    for bridge in world.get("bridges") or []:
        if bridge.get("lane") != lane_index:
            continue
        s0 = float(bridge.get("s0", 0.0))
        s1 = float(bridge.get("s1", 0.0))
        if station < s0 - 18.0 or station > s1 + 18.0:
            continue
        length = max(10.0, s1 - s0 + 36.0)
        u = min(max((station - (s0 - 18.0)) / length, 0.0), 1.0)
        h = 0.275 * (1.0 - math.cos(2.0 * math.pi * u))
        if h > deck:
            deck = h
            d_slope = math.atan(0.55 * math.pi / length * math.sin(2.0 * math.pi * u))
    slope = d_slope if g_slope == 0.0 else math.atan(math.tan(g_slope) + math.tan(d_slope))
    return ground + deck, slope


def apply_profiles(world: dict, sidecar: dict,
                   ground_sidecar: dict | None = None) -> dict:
    validate_sidecar(sidecar)
    world = json.loads(json.dumps(world))  # cheap deep copy, keeps input intact
    world["bridges"] = []
    environment = world.setdefault("environment", {})
    environment["flyovers"] = []
    for entry in sidecar["bridges"]:
        status = entry.get("status", "estimate")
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
            flyover = {
                "lane": row["lane"],
                "s0": row["s0"],
                "s1": row["s1"],
                "h": entry["deckHeightM"],
                "h0": row["h0"],
                "h1": row["h1"],
                "rampIn": row["rampIn"],
                "rampOut": row["rampOut"],
                "name": entry["name"],
                "status": status,
            }
            if "rampLenM" in entry:
                flyover["rampLen"] = entry["rampLenM"]
            if entry.get("method"):
                flyover["method"] = entry["method"]
            if entry.get("confidence"):
                flyover["confidence"] = entry["confidence"]
            if entry.get("surveySourceSha256"):
                flyover["surveySourceSha256"] = entry["surveySourceSha256"]
            environment["flyovers"].append(flyover)
    if sidecar.get("tunnels"):
        environment["tunnels"] = json.loads(json.dumps(sidecar["tunnels"]))
    if ground_sidecar is not None:
        ground_lanes = ground_sidecar.get("lanes")
        if not isinstance(ground_lanes, list) or len(ground_lanes) != len(world["lanes"]):
            raise ValueError(
                "ground sidecar lane count must match world['lanes']")
        all_z = [float(pt[1]) for lg in ground_lanes for pt in lg]
        datum_m = float(ground_sidecar["datumM"]) if "datumM" in ground_sidecar else (
            min(all_z) if all_z else 0.0)
        environment["groundDatumM"] = round(datum_m, 3)
        environment["laneGround"] = ground_lanes
    return world


def _lane_stations(points: list[list[float]]) -> list[float]:
    stations = [0.0]
    total = 0.0
    for a, b in zip(points, points[1:]):
        total += math.dist(a, b)
        stations.append(total)
    return stations


def _sample_lane_xy(points: list[list[float]], stations: list[float],
                    s: float) -> tuple[float, float]:
    if not points:
        return 0.0, 0.0
    if len(points) == 1 or s <= 0.0:
        return float(points[0][0]), float(points[0][1])
    if s >= stations[-1]:
        return float(points[-1][0]), float(points[-1][1])
    idx = bisect.bisect_right(stations, s)
    idx = min(max(idx, 1), len(points) - 1)
    s0, s1 = stations[idx - 1], stations[idx]
    u = 0.0 if s1 - s0 <= 1e-9 else (s - s0) / (s1 - s0)
    return (points[idx - 1][0] + (points[idx][0] - points[idx - 1][0]) * u,
            points[idx - 1][1] + (points[idx][1] - points[idx - 1][1]) * u)


def export_preview_world(world: dict) -> dict:
    """Export world JSON in the 4-tuple /world.json schema used by web_preview3d."""
    env = world.get("environment") or {}
    lane_ground = env.get("laneGround") or []
    datum_m = float(env.get("groundDatumM", 0.0))
    has_ground = bool(lane_ground)
    out_lanes = []
    lane_station_cache: list[list[float]] = []
    for idx, lane in enumerate(world.get("lanes", [])):
        pts2d = lane["points"]
        stations = _lane_stations(pts2d)
        lane_station_cache.append(stations)
        pts4 = []
        ground_arr = []
        for (x, y), s in zip(pts2d, stations):
            z, _ = road_elevation_at(world, idx, s)
            pts4.append([round(float(x), 3), round(float(y), 3),
                         round(s, 3), round(z, 4)])
            if has_ground:
                g, _ = ground_elevation_at(lane_ground, idx, s, datum_m)
                ground_arr.append(round(g, 4))
        src = lane.get("source") or {}
        pavement_key = (f"{src['wayId']}:{src['segment']}"
                        if "wayId" in src and "segment" in src else None)
        node_ids = src.get("nodeIds") or []
        source_nodes = [node_ids[0], node_ids[-1]] if len(node_ids) >= 2 else []
        surface_tagged = bool((src.get("tags") or {}).get("surface"))
        lane_obj = {
            "surface": int(lane.get("surface", 0)),
            "w": float(lane.get("width", 7.0)),
            "n": int(lane.get("lanes", 1)),
            "t": int(lane.get("tone", 0)),
            "i": idx,
            "pavementKey": pavement_key,
            "sourceNodes": source_nodes,
            "surfaceTagged": surface_tagged,
            "pts": pts4,
        }
        if has_ground:
            lane_obj["ground"] = ground_arr
        out_lanes.append(lane_obj)

    out_flyovers = []
    for f in env.get("flyovers") or []:
        li = int(f["lane"])
        s0 = float(f["s0"])
        s1 = float(f["s1"])
        fh = float(f.get("h", 6.5))
        mid = 0.5 * (s0 + s1)
        cx, cy = _sample_lane_xy(world["lanes"][li]["points"],
                                 lane_station_cache[li], mid)
        row = [li, round(cx, 3), round(cy, 3), round(s1 - s0, 3), fh,
               s0, s1, round(_flyover_ramp_length(f), 3),
               f.get("name", "flyover")]
        if f.get("status"):
            row.extend([
                f["status"],
                f.get("method", ""),
                f.get("confidence", ""),
                bool(f.get("rampIn", True)),
                bool(f.get("rampOut", True)),
            ])
        out_flyovers.append(row)

    out = {
        "sourceDraft": bool(world.get("sourceDraft", True)),
        "TrafficSide": world.get("trafficSide", "left"),
        "trafficSide": world.get("trafficSide", "left"),
        "lanes": out_lanes,
        "bridges": world.get("bridges") or [],
        "flyovers": out_flyovers,
    }
    if has_ground:
        out["groundDatumM"] = datum_m
    if env.get("tunnels"):
        out["tunnels"] = env["tunnels"]
    return out


def main() -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("world")
    ap.add_argument("--output", required=True,
                    help="profile sidecar JSON")
    ap.add_argument("--ground", default=None,
                    help="optional DEM ground sidecar JSON from sample_dem.py")
    ap.add_argument("--apply", default=None,
                    help="also write a world copy with bridges/flyovers applied")
    ap.add_argument("--export-preview", default=None,
                    help="also write a 4-tuple preview /world.json artifact")
    args = ap.parse_args()
    try:
        with open(args.world, encoding="utf8") as stream:
            world = json.load(stream)
    except (OSError, json.JSONDecodeError) as exc:
        raise SystemExit(f"build_bridge_profiles: cannot read world: {exc}")
    ground_sidecar = None
    if args.ground:
        try:
            with open(args.ground, encoding="utf8") as stream:
                ground_sidecar = json.load(stream)
        except (OSError, json.JSONDecodeError) as exc:
            raise SystemExit(f"build_bridge_profiles: cannot read ground: {exc}")
    sidecar = build_profiles(world)
    validate_sidecar(sidecar)
    with open(args.output, "w", encoding="utf8") as stream:
        json.dump(sidecar, stream, indent=1, allow_nan=False)
    print(f"wrote {args.output}", file=sys.stderr)
    print(json.dumps(sidecar["summary"], indent=2), file=sys.stderr)
    applied = None
    if args.apply or args.export_preview:
        applied = apply_profiles(world, sidecar, ground_sidecar=ground_sidecar)
    if args.apply and applied is not None:
        with open(args.apply, "w", encoding="utf8") as stream:
            json.dump(applied, stream, separators=(",", ":"), allow_nan=False)
        print(f"wrote {args.apply} (bridges={len(applied['bridges'])}, "
              f"flyovers={len(applied['environment']['flyovers'])})",
              file=sys.stderr)
    if args.export_preview and applied is not None:
        preview = export_preview_world(applied)
        with open(args.export_preview, "w", encoding="utf8") as stream:
            json.dump(preview, stream, separators=(",", ":"), allow_nan=False)
        print(f"wrote {args.export_preview} (lanes={len(preview['lanes'])})",
              file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
