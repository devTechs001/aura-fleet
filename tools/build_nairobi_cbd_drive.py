#!/usr/bin/env python3
"""Compile the integrated Nairobi CBD + Central Bus Station (way/125299163) world.

Produces two gitignored runtime artifacts in data/generated/:
  1. nairobi_cbd_drive_world.json  -- C++ SimLoopBridge physics world:
       - Real OSM Nairobi CBD road graph (7,000+ lanes, 230+ named streets)
       - 3D bridge/flyover vertical profiles (build_bridge_profiles.py)
       - Real Nairobi CBD sourceBuildings + Central Bus Station solid collision
       - Player Tourismo spawn at Bay B01 on OSM station loop way/693744690,
         connected directly via way/693744691 to Temple Road & Hakati Road.
  2. nairobi_cbd_drive_scene.json  -- Compact Three.js city & station bundle:
       - Finished CBD road network: carriageways, shared-node junction aprons,
         trimmed urban concrete kerbs, dashed lane markings, roundabout islands,
         zebra crossings, and 3D bridge decks/parapets/piers.
       - Ground & mapped surfaces: quiet neutral grey ground, selective tiles
         only on paved pedestrian plazas/platforms, mapped parks & Nairobi River.
       - Real Nairobi CBD extruded building footprints + CBD landmark profiles.
       - Authored 12-bay Central Bus Station seated inside way/125299163.
"""
from __future__ import annotations

import argparse
from collections import defaultdict
import json
import math
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

from import_osm_world import DRIVABLE as OSM_DRIVABLE, LocalFrame, compile_world, valid_footprint  # noqa: E402
import build_bridge_profiles  # noqa: E402
import gzip
from xml.sax.saxutils import quoteattr

PINNED_SOURCE_URL = "https://github.com/devTechs001/maps-data/blob/3f0f87677e6a195b5035346560db4a4c9519d989/nairobi.osm.gz"


def polygon_area(pts: list[list[float]]) -> float:
    return 0.5 * sum(
        pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1]
        for i in range(len(pts))
    )

CANONICAL_ORIGIN = (-1.286389, 36.817223)
# Centered between Uhuru Highway, Globe Roundabout, Haile Selassie & Muthurwa
CBD_CROP_CENTER_XY = (880.0, 50.0)
CBD_CROP_RADIUS_M = 1650.0

STATION_PARCEL_WAY_ID = 125299163
STATION_LOOP_WAY_ID = 693744690
STATION_ACCESS_WAY_ID = 693744691

ROAD_WIDTH_DEFAULTS = {
    "motorway": 11.0,
    "trunk": 9.5,
    "primary": 8.5,
    "secondary": 7.5,
    "tertiary": 6.8,
    "unclassified": 6.0,
    "residential": 5.8,
    "living_street": 5.0,
    "service": 5.2,
    "busway": 6.8,
    "motorway_link": 6.2,
    "trunk_link": 6.0,
    "primary_link": 5.8,
    "secondary_link": 5.5,
    "tertiary_link": 5.2,
    "road": 5.8,
    "track": 4.2,
}

URBAN_KERB_CLASSES = {
    "primary", "primary_link", "secondary", "secondary_link",
    "tertiary", "tertiary_link", "unclassified", "residential",
    "living_street", "busway",
}

MARKED_CLASSES = {
    "motorway", "trunk", "primary", "secondary", "tertiary",
    "motorway_link", "trunk_link", "primary_link",
}

LANDMARK_WAY_PROFILES = {
    123414928: "kicc-tower",
    123414930: "kicc-plenary",
    1577485374: "kicc-podium",
    1579741701: "times-tower",
    78308386: "archives",
    1585904862: "archives",
    1393762602: "afya-centre",
    101987509: "teleposta",
    222009878: "nyayo-house",
    140320795: "jamia-mosque",
    77397161: "parliament",
    123357804: "mcmillan",
}


def parse_float(val: str | None) -> float | None:
    if not val:
        return None
    s = str(val).strip().lower().replace("metres", "").replace("meters", "").replace("m", "").strip()
    for tok in s.replace(";", " ").split():
        try:
            n = float(tok)
            if math.isfinite(n):
                return n
        except ValueError:
            continue
    return None


def infer_road_width(tags: dict) -> float:
    hw = tags.get("highway", "unclassified")
    w = parse_float(tags.get("width"))
    if w and 2.5 <= w <= 32.0:
        return round(w, 2)
    lanes = parse_float(tags.get("lanes"))
    if lanes and 1 <= lanes <= 8:
        lane_w = 3.5 if hw in ("motorway", "trunk", "primary") else 3.25
        return round(max(4.2, lanes * lane_w), 2)
    return ROAD_WIDTH_DEFAULTS.get(hw, 5.8)


def infer_building_height(tags: dict) -> tuple[float, int, str]:
    h = parse_float(tags.get("height"))
    if h and 2.2 <= h <= 300.0:
        floors = max(1, min(100, round(h / 3.2)))
        return round(h, 2), floors, "source-height-tag-unverified"
    lv = parse_float(tags.get("building:levels"))
    if lv and 1 <= lv <= 80:
        floors = max(1, min(80, round(lv)))
        return round(floors * 3.2, 2), floors, "inferred-3.2m-per-source-level"
    btype = tags.get("building", "yes")
    if btype in ("kiosk", "shed", "hut", "garages", "roof"):
        return 4.2, 1, "inferred-default-low-4.2m"
    return 9.6, 3, "inferred-default-9.6m"


def point_seg_dist(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    dx, dy = bx - ax, by - ay
    l2 = dx * dx + dy * dy
    if l2 < 1e-12:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / l2))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def rect_footprint(cx: float, cy: float, w_along: float, d_perp: float, yaw: float) -> list[list[float]]:
    ca, sa = math.cos(yaw), math.sin(yaw)
    nx, ny = -sa, ca
    hl, hd = w_along * 0.5, d_perp * 0.5
    pts = [
        (-hl, -hd),
        (+hl, -hd),
        (+hl, +hd),
        (-hl, +hd),
    ]
    return [[round(cx + u * ca + v * nx, 3), round(cy + u * sa + v * ny, 3)] for u, v in pts]


def polyline_pose_at_s(points: list[list[float]], target_s: float) -> tuple[float, float, float]:
    acc = 0.0
    for i in range(len(points) - 1):
        ax, ay = points[i]
        bx, by = points[i + 1]
        seg = math.hypot(bx - ax, by - ay)
        if acc + seg >= target_s or i == len(points) - 2:
            t = 0.0 if seg < 1e-9 else max(0.0, min(1.0, (target_s - acc) / seg))
            return ax + (bx - ax) * t, ay + (by - ay) * t, math.atan2(by - ay, bx - ax)
        acc += seg
    return points[-1][0], points[-1][1], 0.0


def trim_polyline_intervals(points: list[list[float]], elevs: list[float], blocked: list[tuple[float, float]], min_len: float = 2.6):
    """Return sub-polylines of (pts, elevs) outside blocked [s0, s1] intervals."""
    cum = [0.0]
    for i in range(1, len(points)):
        cum.append(cum[-1] + math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
    total = cum[-1]
    if total < min_len:
        return []
    merged = []
    for a, b in sorted((max(0.0, s0), min(total, s1)) for s0, s1 in blocked if s1 > s0):
        if merged and a <= merged[-1][1] + 0.4:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    free = []
    cur = 0.0
    for a, b in merged:
        if a - cur >= min_len:
            free.append((cur, a))
        cur = max(cur, b)
    if total - cur >= min_len:
        free.append((cur, total))

    def sample(s: float):
        for i in range(len(points) - 1):
            if cum[i + 1] >= s - 1e-9 or i == len(points) - 2:
                seg = cum[i + 1] - cum[i]
                t = 0.0 if seg < 1e-9 else max(0.0, min(1.0, (s - cum[i]) / seg))
                x = points[i][0] + (points[i + 1][0] - points[i][0]) * t
                y = points[i][1] + (points[i + 1][1] - points[i][1]) * t
                z = elevs[i] + (elevs[i + 1] - elevs[i]) * t
                return [round(x, 2), round(y, 2)], round(z, 2)
        return [round(points[-1][0], 2), round(points[-1][1], 2)], round(elevs[-1], 2)

    pieces = []
    for s0, s1 in free:
        p0, z0 = sample(s0)
        sub_pts, sub_z = [p0], [z0]
        for idx in range(1, len(points) - 1):
            if s0 + 0.15 < cum[idx] < s1 - 0.15:
                sub_pts.append([round(points[idx][0], 2), round(points[idx][1], 2)])
                sub_z.append(round(elevs[idx], 2))
        p1, z1 = sample(s1)
        sub_pts.append(p1)
        sub_z.append(z1)
        pieces.append((sub_pts, sub_z))
    return pieces


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--osm", type=Path, default=ROOT / ".cache/nairobi-upload/nairobi.osm.gz")
    ap.add_argument("--catalog", type=Path, default=ROOT / ".cache/nairobi-upload/nairobi_upload_source.sqlite")
    ap.add_argument("--world-out", type=Path, default=ROOT / "data/generated/nairobi_cbd_drive_world.json")
    ap.add_argument("--scene-out", type=Path, default=ROOT / "data/generated/nairobi_cbd_drive_scene.json")
    args = ap.parse_args()

    if not args.catalog.exists():
        raise SystemExit(f"Missing SQLite source catalog: {args.catalog}")

    args.world_out.parent.mkdir(parents=True, exist_ok=True)
    args.scene_out.parent.mkdir(parents=True, exist_ok=True)

    conn = sqlite3.connect(f"file:{args.catalog}?mode=ro", uri=True)
    cx0, cy0 = CBD_CROP_CENTER_XY
    r2 = CBD_CROP_RADIUS_M * CBD_CROP_RADIUS_M
    oneway_ok = {None, "yes", "1", "true", "no", "0", "false", "-1"}

    cand_nodes = {
        nid: (lat, lon, x, y)
        for nid, lat, lon, x, y in conn.execute(
            "SELECT id, lat, lon, x, y FROM nodes WHERE x BETWEEN ? AND ? AND y BETWEEN ? AND ?",
            (cx0 - CBD_CROP_RADIUS_M - 50.0, cx0 + CBD_CROP_RADIUS_M + 50.0,
             cy0 - CBD_CROP_RADIUS_M - 50.0, cy0 + CBD_CROP_RADIUS_M + 50.0),
        )
    }
    kept_ways = []
    need_nodes = set()
    for wid, refs_s, tags_s in conn.execute("SELECT id, refs, tags FROM ways WHERE tags LIKE '%\"highway\"%' ORDER BY id"):
        refs = json.loads(refs_s)
        if len(refs) < 2 or not any(r in cand_nodes for r in refs):
            continue
        tags = json.loads(tags_s)
        if tags.get("highway") not in OSM_DRIVABLE or tags.get("oneway") not in oneway_ok:
            continue
        inside = any(
            (cand_nodes[r][2] - cx0) ** 2 + (cand_nodes[r][3] - cy0) ** 2 <= r2
            for r in refs if r in cand_nodes
        )
        if inside:
            kept_ways.append((wid, refs, tags))
            need_nodes.update(refs)

    node_latlon = {}
    for nid in sorted(need_nodes):
        if nid in cand_nodes:
            node_latlon[nid] = (cand_nodes[nid][0], cand_nodes[nid][1])
        else:
            row = conn.execute("SELECT lat, lon FROM nodes WHERE id=?", (nid,)).fetchone()
            if row:
                node_latlon[nid] = row

    with tempfile.TemporaryDirectory(prefix="aura-cbd-drive-") as tmp:
        cropped_osm = Path(tmp) / "nairobi_cbd_crop.osm.gz"
        with gzip.open(cropped_osm, "wt", encoding="utf-8") as gz:
            gz.write('<?xml version="1.0" encoding="UTF-8"?>\n<osm version="0.6" generator="aura-cbd-drive">\n')
            for nid in sorted(node_latlon):
                lat, lon = node_latlon[nid]
                gz.write(f'  <node id="{nid}" lat="{lat:.7f}" lon="{lon:.7f}"/>\n')
            for wid, refs, tags in kept_ways:
                if not all(r in node_latlon for r in refs):
                    continue
                gz.write(f'  <way id="{wid}">\n')
                for r in refs:
                    gz.write(f'    <nd ref="{r}"/>\n')
                for k, v in sorted(tags.items()):
                    gz.write(f'    <tag k={quoteattr(str(k))} v={quoteattr(str(v))}/>\n')
                gz.write('  </way>\n')
            gz.write('</osm>\n')

        world = compile_world(
            cropped_osm,
            CANONICAL_ORIGIN,
            source_url=PINNED_SOURCE_URL,
            source_date=None,
            synthetic=False,
            spawn="auto",
        )
        world["name"] = "Nairobi CBD · Central Bus Station & City Streets"

    sidecar = build_bridge_profiles.build_profiles(world)
    world = build_bridge_profiles.apply_profiles(world, sidecar)
    world["environment"]["buildings"] = {"perZone": 0, "roadsideStride": 1e12}

    # 1. Resolve exact OSM station parcel (way/125299163) & loop (way/693744690)
    parcel_row = conn.execute("SELECT refs, tags FROM ways WHERE id=?", (STATION_PARCEL_WAY_ID,)).fetchone()
    if not parcel_row:
        raise SystemExit(f"Missing Central Bus Station parcel way/{STATION_PARCEL_WAY_ID}")
    parcel_refs = json.loads(parcel_row[0])
    parcel_tags = json.loads(parcel_row[1])
    parcel_pts = [list(conn.execute("SELECT x, y FROM nodes WHERE id=?", (nid,)).fetchone()) for nid in parcel_refs[:-1]]
    scx = sum(p[0] for p in parcel_pts) / len(parcel_pts)
    scy = sum(p[1] for p in parcel_pts) / len(parcel_pts)
    # Parcel long axis (+U) from corner[0] -> corner[1] (NW to SE along Temple Rd)
    dx_u = parcel_pts[1][0] - parcel_pts[0][0]
    dy_u = parcel_pts[1][1] - parcel_pts[0][1]
    len_u = math.hypot(dx_u, dy_u)
    ux, uy = dx_u / len_u, dy_u / len_u
    u_yaw = math.atan2(uy, ux)
    vx, vy = -uy, ux  # +V points NE toward Temple Road

    def uv_to_xy(u: float, v: float) -> tuple[float, float]:
        return scx + u * ux + v * vx, scy + u * uy + v * vy

    def xy_to_uv(x: float, y: float) -> tuple[float, float]:
        dx, dy = x - scx, y - scy
        return dx * ux + dy * uy, dx * vx + dy * vy

    # Locate forward departure lane on way/693744690 (direction == 1)
    spawn_lane = None
    station_drivelines: list[list[list[float]]] = []
    for lane in world["lanes"]:
        src = lane.get("source") or {}
        wid = src.get("wayId")
        if wid in (STATION_LOOP_WAY_ID, STATION_ACCESS_WAY_ID):
            station_drivelines.append(lane["points"])
        if wid == STATION_LOOP_WAY_ID and src.get("direction") == 1:
            spawn_lane = lane

    if not spawn_lane:
        raise SystemExit(f"Station loop way/{STATION_LOOP_WAY_ID} missing from compiled lanes")

    # Bay B01 sits at s = 123.5 m along way/693744690; left-hand traffic offsets 2-lane roads by +width/4 left
    spawn_s = 123.5
    cl_x, cl_y, b01_yaw = polyline_pose_at_s(spawn_lane["points"], spawn_s)
    lh_offset = (spawn_lane["width"] * 0.25) if spawn_lane.get("lanes", 1) >= 2 else 0.0
    b01_x = cl_x - math.sin(b01_yaw) * lh_offset
    b01_y = cl_y + math.cos(b01_yaw) * lh_offset
    world["spawn"] = {"lane": spawn_lane["id"], "s": spawn_s}

    # Build 12 full-size coach bays inside way/125299163 clear of all loop/access lanes
    bay_specs = [
        ("B01", *xy_to_uv(b01_x, b01_y), b01_yaw, False),
        ("B02", -19.5, -5.2, u_yaw, True),
        ("B03", -5.0, -5.2, u_yaw, True),
        ("B04", +9.5, -5.2, u_yaw, True),
        ("B05", +24.0, -5.2, u_yaw, True),
        ("B06", +4.0, +15.6, u_yaw, True),
        ("A01", -19.5, -11.8, u_yaw, True),
        ("A02", -5.0, -11.8, u_yaw, True),
        ("A03", +9.5, -11.8, u_yaw, True),
        ("A04", +24.0, -11.8, u_yaw, True),
        ("A05", -25.0, +15.6, u_yaw, True),
        ("A06", -10.5, +15.6, u_yaw, True),
    ]
    bays = []
    station_solids = []
    for bid, bu, bv, byaw, occupied in bay_specs:
        bx, by = (b01_x, b01_y) if bid == "B01" else uv_to_xy(bu, bv)
        bays.append({
            "id": bid,
            "x": round(bx, 3),
            "y": round(by, 3),
            "u": round(bu, 2),
            "v": round(bv, 2),
            "yaw": round(byaw, 4),
            "occupied": occupied,
        })
        if occupied:
            station_solids.append({
                "id": f"coach-{bid.lower()}",
                "kind": "parked-coach",
                "name": f"Parked coach {bid}",
                "u": bu, "v": bv, "w": 13.1, "d": 2.55, "h": 3.68,
                "yaw": byaw,
                "footprint": rect_footprint(bx, by, 13.1, 2.55, byaw),
            })

    # Station architectural buildings inside way/125299163 (clear of all loop & gate lanes)
    arch_specs = [
        ("station-hall", "building", "Central Bus Station · Ticket & Waiting Hall", -3.0, +22.8, 56.0, 5.4, 7.6),
        ("dispatch-kiosk", "kiosk", "Station Dispatch & Temple Rd Gate Office", +29.5, +20.8, 4.8, 3.8, 4.2),
        ("parcel-office", "building", "Upcountry Parcels & Crew Services", -23.0, -24.7, 20.0, 2.8, 4.6),
        ("wall-nw", "wall", "Station NW boundary wall", -49.2, 0.0, 1.2, 48.0, 1.8),
        ("wall-sw", "wall", "Station SW boundary wall", -8.0, -26.1, 78.0, 0.8, 1.5),
        ("wall-ne-west", "wall", "Station NE Temple Rd wall", -9.0, +26.1, 76.0, 0.8, 1.5),
    ]
    for sid, kind, sname, su, sv, sw, sd, sh in arch_specs:
        sx, sy = uv_to_xy(su, sv)
        station_solids.append({
            "id": sid,
            "kind": kind,
            "name": sname,
            "u": su, "v": sv, "w": sw, "d": sd, "h": sh,
            "yaw": u_yaw,
            "footprint": rect_footprint(sx, sy, sw, sd, u_yaw),
        })

    # Verify every station solid keeps drivable clearance to station loop & access centerlines
    for solid in station_solids:
        fp = solid["footprint"]
        assert valid_footprint(fp), f"Invalid station solid footprint: {solid['id']}"
        min_d = min(
            point_seg_dist(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])
            for px, py in fp
            for pts in station_drivelines
            for i in range(len(pts) - 1)
        )
        if min_d < 2.25:
            raise SystemExit(f"Station solid {solid['id']} encroaches driveline ({min_d:.2f} m < 2.25 m)")

    # 2. Extract real Nairobi CBD buildings, roads, crossings, roundabouts & surfaces from SQLite
    cx0, cy0 = CBD_CROP_CENTER_XY
    b_min_x, b_max_x = cx0 - CBD_CROP_RADIUS_M, cx0 + CBD_CROP_RADIUS_M
    b_min_y, b_max_y = cy0 - CBD_CROP_RADIUS_M, cy0 + CBD_CROP_RADIUS_M

    nodes_in_box = {}
    crossing_nodes = []
    for nid, x, y, ntags_s in conn.execute(
        "SELECT id, x, y, tags FROM nodes WHERE x BETWEEN ? AND ? AND y BETWEEN ? AND ?",
        (b_min_x - 120.0, b_max_x + 120.0, b_min_y - 120.0, b_max_y + 120.0),
    ):
        nodes_in_box[nid] = (x, y)
        if ntags_s and "crossing" in ntags_s:
            nt = json.loads(ntags_s)
            if nt.get("highway") == "crossing" and math.hypot(x - cx0, y - cy0) <= CBD_CROP_RADIUS_M:
                crossing_nodes.append((nid, x, y))

    # Emit 3D bridge/flyover decks + outer cosine approach ramps (4 m subdivision)
    preds_by_lane: dict[int, list[int]] = defaultdict(list)
    flyover_lane_ids = {f["lane"] for f in world["environment"].get("flyovers", [])}
    for ln in world["lanes"]:
        for nxt in ln.get("next", []):
            preds_by_lane[nxt].append(ln["id"])

    scene_roads = []
    seen_bridge_seg = set()
    for f in world["environment"].get("flyovers", []):
        lane = world["lanes"][f["lane"]]
        src = lane.get("source") or {}
        wid = src.get("wayId", f["lane"])
        seg_key = (wid, src.get("segment", 0))
        if seg_key in seen_bridge_seg:
            continue
        seen_bridge_seg.add(seg_key)
        tags = src.get("tags") or {}
        hw = tags.get("highway", "trunk")
        width = infer_road_width(tags)
        pts_l = lane["points"]
        stations = build_bridge_profiles._lane_stations(pts_l)
        total_len = stations[-1] if stations else 0.0
        if total_len < 1.0:
            continue
        n_steps = max(2, math.ceil(total_len / 4.0))
        b_pts, b_elevs = [], []
        for step in range(n_steps + 1):
            s_val = total_len * step / n_steps
            sx, sy = build_bridge_profiles._sample_lane_xy(pts_l, stations, s_val)
            sz, _ = build_bridge_profiles.road_elevation_at(world, f["lane"], s_val)
            b_pts.append([round(sx, 2), round(sy, 2)])
            b_elevs.append(round(sz, 2))

        # Prepend smooth cosine approach ramp along predecessor ground lane if rampIn
        if f.get("rampIn") and b_elevs[0] > 0.3:
            pred_id = next((pid for pid in preds_by_lane.get(f["lane"], []) if pid not in flyover_lane_ids), None)
            if pred_id is not None:
                p_pts = world["lanes"][pred_id]["points"]
                p_st = build_bridge_profiles._lane_stations(p_pts)
                p_len = p_st[-1] if p_st else 0.0
                r_len = min(56.0, p_len)
                if r_len >= 6.0:
                    r_steps = max(4, math.ceil(r_len / 4.0))
                    in_pts, in_z = [], []
                    for step in range(r_steps):
                        u = step / r_steps
                        rx, ry = build_bridge_profiles._sample_lane_xy(p_pts, p_st, p_len - r_len + r_len * u)
                        rz = b_elevs[0] * 0.5 * (1.0 - math.cos(math.pi * u))
                        in_pts.append([round(rx, 2), round(ry, 2)])
                        in_z.append(round(rz, 2))
                    b_pts = in_pts + b_pts
                    b_elevs = in_z + b_elevs

        # Append smooth cosine exit ramp along successor ground lane if rampOut
        if f.get("rampOut") and b_elevs[-1] > 0.3:
            succ_id = next((sid for sid in lane.get("next", []) if sid not in flyover_lane_ids), None)
            if succ_id is not None:
                s_pts = world["lanes"][succ_id]["points"]
                s_st = build_bridge_profiles._lane_stations(s_pts)
                s_len = s_st[-1] if s_st else 0.0
                r_len = min(56.0, s_len)
                if r_len >= 6.0:
                    r_steps = max(4, math.ceil(r_len / 4.0))
                    h_end = b_elevs[-1]
                    for step in range(1, r_steps + 1):
                        u = step / r_steps
                        rx, ry = build_bridge_profiles._sample_lane_xy(s_pts, s_st, r_len * u)
                        rz = h_end * 0.5 * (1.0 + math.cos(math.pi * u))
                        b_pts.append([round(rx, 2), round(ry, 2)])
                        b_elevs.append(round(rz, 2))

        scene_roads.append({
            "id": wid,
            "hw": hw,
            "name": tags.get("name", f.get("name", "")),
            "w": width,
            "lanes": int(round(parse_float(tags.get("lanes")) or (2 if width >= 6.0 else 1))),
            "oneway": tags.get("oneway") in ("yes", "1", "true", "-1"),
            "roundabout": tags.get("junction") == "roundabout",
            "bridge": True,
            "surf": "asphalt",
            "refs": [],
            "pts": b_pts,
            "elevs": b_elevs,
        })

    # Collect source ways in the CBD radius
    roundabout_islands = []
    surfaces = []
    cbd_buildings_world = []
    cbd_buildings_scene = []
    seen_source_ids = set()

    # Map node -> incident ground road metadata for junction hubs & kerb trimming
    node_road_hits: dict[int, list[tuple[int, float, str, float, float]]] = defaultdict(list)

    for wid, refs_s, tags_s in conn.execute("SELECT id, refs, tags FROM ways ORDER BY id"):
        refs = json.loads(refs_s)
        if not refs or not any(r in nodes_in_box for r in refs[:: max(1, len(refs) // 4)]):
            if not any(r in nodes_in_box for r in refs):
                continue
        tags = json.loads(tags_s)
        pts_raw = []
        missing = False
        for r in refs:
            pt = nodes_in_box.get(r)
            if pt is None:
                row = conn.execute("SELECT x, y FROM nodes WHERE id=?", (r,)).fetchone()
                if not row:
                    missing = True
                    break
                pt = (row[0], row[1])
                nodes_in_box[r] = pt
            pts_raw.append(pt)
        if missing or len(pts_raw) < 2:
            continue
        if not any(math.hypot(px - cx0, py - cy0) <= CBD_CROP_RADIUS_M for px, py in pts_raw):
            continue

        hw = tags.get("highway")
        btag = tags.get("building")
        bpart = tags.get("building:part")

        # A. Drivable ground motor roads (bridges emitted above from flyover profiles)
        if hw in ROAD_WIDTH_DEFAULTS and tags.get("area") != "yes":
            if tags.get("tunnel") not in (None, "no") or tags.get("bridge") not in (None, "no"):
                continue
            width = infer_road_width(tags)
            is_bridge = False
            surf = tags.get("surface", "asphalt")
            surf_key = "concrete" if "concrete" in surf else ("pavers" if surf in ("paving_stones", "sett") else ("unpaved" if surf in ("dirt", "earth", "ground", "gravel", "unpaved") else "asphalt"))
            pts = [[round(px, 2), round(py, 2)] for px, py in pts_raw]
            elevs = [0.0 for _ in pts_raw]
            lanes_n = int(round(parse_float(tags.get("lanes")) or (2 if width >= 6.0 else 1)))
            oneway = tags.get("oneway") in ("yes", "1", "true", "-1") or tags.get("junction") == "roundabout"
            scene_roads.append({
                "id": wid,
                "hw": hw,
                "name": tags.get("name", ""),
                "w": width,
                "lanes": lanes_n,
                "oneway": oneway,
                "roundabout": tags.get("junction") == "roundabout",
                "bridge": is_bridge,
                "surf": surf_key,
                "refs": refs,
                "pts": pts,
                "elevs": elevs,
            })
            if not is_bridge:
                for nid, (px, py) in zip(refs, pts_raw):
                    node_road_hits[nid].append((wid, width, surf_key, px, py))

            # Closed roundabout central island
            if tags.get("junction") == "roundabout" and refs[0] == refs[-1] and len(pts_raw) >= 6 and not is_bridge:
                ring = [[round(px, 2), round(py, 2)] for px, py in pts_raw[:-1]]
                rcx = sum(p[0] for p in ring) / len(ring)
                rcy = sum(p[1] for p in ring) / len(ring)
                avg_r = sum(math.hypot(p[0] - rcx, p[1] - rcy) for p in ring) / len(ring)
                inner_r = avg_r - width * 0.5 - 1.2
                if inner_r >= 4.5:
                    island_ring = []
                    for px, py in ring:
                        d = math.hypot(px - rcx, py - rcy)
                        scale = max(0.2, (d - width * 0.5 - 1.0) / max(1.0, d))
                        island_ring.append([round(rcx + (px - rcx) * scale, 2), round(rcy + (py - rcy) * scale, 2)])
                    if valid_footprint(island_ring):
                        roundabout_islands.append({
                            "id": f"way/{wid}",
                            "name": tags.get("name", "Roundabout"),
                            "pts": island_ring,
                        })
            continue

        # B. Pedestrian walks, plazas, parks & water
        is_closed = len(refs) >= 4 and refs[0] == refs[-1]
        if hw in ("pedestrian", "footway") and tags.get("tunnel") in (None, "no") and tags.get("bridge") in (None, "no"):
            tiled = tags.get("surface") in ("paved", "paving_stones", "concrete:plates") or hw == "pedestrian"
            if is_closed and tags.get("area") == "yes":
                ring = [[round(px, 2), round(py, 2)] for px, py in pts_raw[:-1]]
                if valid_footprint(ring):
                    surfaces.append({"kind": "pedestrian-area", "tiled": tiled, "pts": ring, "name": tags.get("name", "")})
            elif hw == "pedestrian":
                pw = parse_float(tags.get("width")) or 6.5
                surfaces.append({"kind": "pedestrian-way", "tiled": tiled, "w": round(pw, 2), "pts": [[round(px, 2), round(py, 2)] for px, py in pts_raw], "name": tags.get("name", "")})
            continue

        if is_closed and (tags.get("leisure") in ("park", "garden", "pitch") or tags.get("landuse") in ("grass", "recreation_ground", "village_green")):
            ring = [[round(px, 2), round(py, 2)] for px, py in pts_raw[:-1]]
            if valid_footprint(ring) and abs(polygon_area(ring)) < 900000:
                surfaces.append({"kind": "park", "tiled": False, "pts": ring, "name": tags.get("name", "")})
            continue

        if tags.get("natural") == "water" and is_closed:
            ring = [[round(px, 2), round(py, 2)] for px, py in pts_raw[:-1]]
            if valid_footprint(ring):
                surfaces.append({"kind": "water-area", "tiled": False, "pts": ring, "name": tags.get("name", "")})
            continue

        if tags.get("waterway") in ("river", "stream", "canal") and tags.get("tunnel") in (None, "no"):
            ww = 9.0 if tags.get("waterway") == "river" else 3.2
            surfaces.append({"kind": "waterway", "tiled": False, "w": ww, "pts": [[round(px, 2), round(py, 2)] for px, py in pts_raw], "name": tags.get("name", "")})
            continue

        # C. Source Buildings & CBD Landmark Parts
        if is_closed and (btag and btag != "no" or wid in LANDMARK_WAY_PROFILES):
            # Skip KICC outline if KICC tower+plenary parts are present so tower isn't entombed
            if wid == 1577485374:
                continue
            ring = [[round(px, 2), round(py, 2)] for px, py in pts_raw[:-1]]
            # Deduplicate consecutive near-identical vertices
            dedup = [ring[0]]
            for p in ring[1:]:
                if math.hypot(p[0] - dedup[-1][0], p[1] - dedup[-1][1]) > 0.08:
                    dedup.append(p)
            if len(dedup) >= 3 and math.hypot(dedup[0][0] - dedup[-1][0], dedup[0][1] - dedup[-1][1]) <= 0.08:
                dedup.pop()
            if len(dedup) < 3 or len(dedup) > 500 or not valid_footprint(dedup):
                continue
            area = abs(polygon_area(dedup))
            if area < 6.0 or area > 85000.0:
                continue
            # Ensure no building overlaps the Central Bus Station parcel
            bc_x = sum(p[0] for p in dedup) / len(dedup)
            bc_y = sum(p[1] for p in dedup) / len(dedup)
            bu, bv = xy_to_uv(bc_x, bc_y)
            if abs(bu) < 51.5 and abs(bv) < 27.5:
                continue

            height_m, floors, h_status = infer_building_height(tags)
            min_h = parse_float(tags.get("min_height")) or 0.0
            if min_h < 0 or min_h >= height_m - 0.5:
                min_h = 0.0
            sid = f"way/{wid}"
            if sid in seen_source_ids:
                continue
            seen_source_ids.add(sid)
            profile = LANDMARK_WAY_PROFILES.get(wid, "")
            pal = (wid * 2654435761) % 5

            cbd_buildings_scene.append({
                "id": wid,
                "pts": dedup,
                "h": height_m,
                "minH": round(min_h, 2),
                "pal": pal,
                "name": tags.get("name", ""),
                "profile": profile,
            })
            if min_h <= 0.5 and not bpart:
                cbd_buildings_world.append({
                    "sourceId": sid,
                    "footprint": dedup,
                    "heightM": height_m,
                    "floors": floors,
                    "heightStatus": h_status,
                })

    # Combine station collision solids + closest CBD buildings within EnvironmentWorld's 10,000 limit
    station_world_buildings = [
        {
            "sourceId": f"station/{s['id']}",
            "footprint": s["footprint"],
            "heightM": s["h"],
            "floors": max(1, round(s["h"] / 3.5)),
            "heightStatus": "authored-station-structure",
        }
        for s in station_solids
    ]
    cbd_buildings_world.sort(key=lambda b: math.hypot(b["footprint"][0][0] - scx, b["footprint"][0][1] - scy))
    max_cbd = 9950 - len(station_world_buildings)
    world["environment"]["sourceBuildings"] = station_world_buildings + cbd_buildings_world[:max_cbd]

    # 3. Compute finished CBD road works: junction hubs, trimmed kerbs, markings & crossings
    junction_hubs = []
    junction_radii_by_node: dict[int, float] = {}
    for nid, hits in node_road_hits.items():
        distinct_ways = {h[0] for h in hits}
        if len(distinct_ways) < 2:
            continue
        max_w = max(h[1] for h in hits)
        px, py = hits[0][3], hits[0][4]
        # Clean junction hub radius fills multi-way bevel wedges smoothly
        r = round(max(2.6, max_w * 0.54 + 0.55), 2)
        junction_radii_by_node[nid] = r
        surf = "asphalt" if any(h[2] == "asphalt" for h in hits) else hits[0][2]
        junction_hubs.append([round(px, 2), round(py, 2), r, surf])

    kerb_runs = []
    marking_runs = []
    for r in scene_roads:
        pts = r["pts"]
        elevs = r["elevs"]
        refs = r["refs"]
        hw = r["hw"]
        w = r["w"]
        if r["bridge"] or r["surf"] == "unpaved":
            continue
        # Skip kerbs inside Central Bus Station parcel so apron stays open
        mid_u, mid_v = xy_to_uv(pts[len(pts) // 2][0], pts[len(pts) // 2][1])
        inside_station = abs(mid_u) < 52.0 and abs(mid_v) < 28.0

        # Compute cumulative s along way & blocked intervals around every shared junction node
        cum = [0.0]
        for i in range(1, len(pts)):
            cum.append(cum[-1] + math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
        blocked = []
        for idx, nid in enumerate(refs):
            jr = junction_radii_by_node.get(nid)
            if jr:
                margin = jr + 1.4
                blocked.append((cum[idx] - margin, cum[idx] + margin))
        # Also keep Temple Rd & Hakati Rd station entrance mouths kerb-free
        for idx, (px, py) in enumerate(pts):
            su, sv = xy_to_uv(px, py)
            if 32.0 <= su <= 64.0 and (-40.0 <= sv <= -14.0 or 6.0 <= sv <= 66.0):
                blocked.append((cum[idx] - 6.5, cum[idx] + 6.5))

        if hw in URBAN_KERB_CLASSES and not inside_station:
            for sub_pts, sub_z in trim_polyline_intervals(pts, elevs, blocked, min_len=3.5):
                kerb_runs.append({"pts": sub_pts, "elevs": sub_z, "w": w})

        if (hw in MARKED_CLASSES or r["lanes"] >= 2) and w >= 5.8 and not inside_station:
            for sub_pts, sub_z in trim_polyline_intervals(pts, elevs, blocked, min_len=6.0):
                marking_runs.append({"pts": sub_pts, "elevs": sub_z, "lanes": r["lanes"], "oneway": r["oneway"], "w": w})

    # Match highway=crossing nodes to their host road tangent & width
    zebra_crossings = []
    road_by_node: dict[int, list[dict]] = defaultdict(list)
    for r in scene_roads:
        if not r["bridge"] and r["surf"] != "unpaved":
            for nid in r["refs"]:
                road_by_node[nid].append(r)
    for nid, cx, cy in crossing_nodes:
        candidates = road_by_node.get(nid)
        if not candidates:
            continue
        host = max(candidates, key=lambda item: item["w"])
        idx = host["refs"].index(nid)
        pts = host["pts"]
        p_prev = pts[max(0, idx - 1)]
        p_next = pts[min(len(pts) - 1, idx + 1)]
        yaw = math.atan2(p_next[1] - p_prev[1], p_next[0] - p_prev[0])
        zebra_crossings.append([round(cx, 2), round(cy, 2), round(yaw, 3), round(host["w"], 2)])

    # Adjacent real OSM bus parking/forecourt polygons & wide gate throats connecting to Temple Rd & Hakati Rd
    extra_aprons = []
    for awid in (1547915706, 125299165):
        arow = conn.execute("SELECT refs FROM ways WHERE id=?", (awid,)).fetchone()
        if arow:
            arefs = json.loads(arow[0])
            if len(arefs) >= 4 and arefs[0] == arefs[-1]:
                apts = [list(conn.execute("SELECT round(x, 2), round(y, 2) FROM nodes WHERE id=?", (n,)).fetchone()) for n in arefs[:-1]]
                if valid_footprint(apts):
                    extra_aprons.append(apts)

    gate_throats = [
        r["pts"] for r in scene_roads if r["id"] == STATION_ACCESS_WAY_ID
    ]

    # Strip internal node ref arrays from scene_roads to keep JSON compact
    for r in scene_roads:
        del r["refs"]

    # Fixed station camera poses in Three.js world coordinates (x, y_up, -y_plan)
    st_eye_x, st_eye_y = uv_to_xy(-62.0, -48.0)
    st_tgt_x, st_tgt_y = uv_to_xy(+4.0, +4.0)
    pl_eye_x, pl_eye_y = uv_to_xy(-6.5, +1.6)
    pl_tgt_x, pl_tgt_y = b01_x, b01_y
    hl_eye_x, hl_eye_y = uv_to_xy(-4.0, +18.6)
    hl_tgt_x, hl_tgt_y = uv_to_xy(+2.0, +6.0)

    scene_bundle = {
        "id": "nairobi-cbd-central-bus-station",
        "name": "Nairobi CBD · Central Bus Station (Temple Rd)",
        "geolocated": True,
        "originLatLon": list(CANONICAL_ORIGIN),
        "cropCenterXY": list(CBD_CROP_CENTER_XY),
        "cropRadiusM": CBD_CROP_RADIUS_M,
        "layoutStatus": (
            "Pinned Nairobi OSM CBD road network & building footprints with authored "
            "12-bay terminal architecture inside OSM parcel way/125299163 (Not a surveyed replica)"
        ),
        "station": {
            "parcelWayId": f"way/{STATION_PARCEL_WAY_ID}",
            "loopWayId": f"way/{STATION_LOOP_WAY_ID}",
            "accessWayId": f"way/{STATION_ACCESS_WAY_ID}",
            "tags": parcel_tags,
            "parcel": [[round(x, 2), round(y, 2)] for x, y in parcel_pts],
            "extraAprons": extra_aprons,
            "gateThroats": gate_throats,
            "center": [round(scx, 3), round(scy, 3)],
            "uYaw": round(u_yaw, 5),
            "spawnBay": "B01",
            "spawn": {"x": round(b01_x, 3), "y": round(b01_y, 3), "yaw": round(b01_yaw, 4), "lane": spawn_lane["id"], "s": spawn_s},
            "bays": bays,
            "solids": station_solids,
            "cameras": {
                "station": {"eye": [round(st_eye_x, 2), 68.0, round(-st_eye_y, 2)], "target": [round(st_tgt_x, 2), 2.0, round(-st_tgt_y, 2)], "fov": 56},
                "platform": {"eye": [round(pl_eye_x, 2), 2.05, round(-pl_eye_y, 2)], "target": [round(pl_tgt_x, 2), 1.9, round(-pl_tgt_y, 2)], "fov": 62},
                "hall": {"eye": [round(hl_eye_x, 2), 2.25, round(-hl_eye_y, 2)], "target": [round(hl_tgt_x, 2), 1.85, round(-hl_tgt_y, 2)], "fov": 58},
            },
        },
        "roads": scene_roads,
        "junctionHubs": junction_hubs,
        "kerbs": kerb_runs,
        "markings": marking_runs,
        "roundabouts": roundabout_islands,
        "crossings": zebra_crossings,
        "surfaces": surfaces,
        "buildings": cbd_buildings_scene,
    }

    args.world_out.write_text(json.dumps(world, separators=(",", ":")))
    args.scene_out.write_text(json.dumps(scene_bundle, separators=(",", ":")))

    print(json.dumps({
        "worldFile": str(args.world_out),
        "worldBytesMB": round(args.world_out.stat().st_size / (1024 * 1024), 2),
        "sceneFile": str(args.scene_out),
        "sceneBytesMB": round(args.scene_out.stat().st_size / (1024 * 1024), 2),
        "lanes": len(world["lanes"]),
        "flyovers": len(world["environment"]["flyovers"]),
        "worldCollisionBuildings": len(world["environment"]["sourceBuildings"]),
        "sceneRoads": len(scene_roads),
        "junctionHubs": len(junction_hubs),
        "kerbRuns": len(kerb_runs),
        "markingRuns": len(marking_runs),
        "roundaboutIslands": len(roundabout_islands),
        "zebraCrossings": len(zebra_crossings),
        "surfaces": len(surfaces),
        "sceneBuildings": len(cbd_buildings_scene),
        "spawnBayB01": scene_bundle["station"]["spawn"],
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
