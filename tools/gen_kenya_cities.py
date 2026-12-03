#!/usr/bin/env python3
"""Generate the Kenya-inspired PROCEDURAL BLOCKOUT (not a reconstructed map).

Approximate city anchors are retained for planning only. Straight interpolated
corridors, oval city rings, generic buildings, water, terrain, bridges and tolls
are fictional systems-test content. Nothing here verifies street alignments,
legal routes, road widths, population or infrastructure placement.

For source-derived 1:1 local geometry use tools/import_osm_world.py and follow
docs/WORLD_PIPELINE.md. Run this script to reproduce the legacy blockout.
"""
import json
import math
import os

# ---------------------------------------------------------------------------
# Projection constants
# ---------------------------------------------------------------------------
M_PER_DEG_LAT = 111320.0
SCALE = 0.10          # 10x compression: 1 real metre -> 0.10 sim metres
SPACING = 320.0       # authored polyline spacing [sim metres]

# Reference origin: Kenya centroid (~0.0N, 37.9E). Origin maps to (0,0).
REF_LAT = -0.10
REF_LON = 37.60
REF_COS = math.cos(math.radians(REF_LAT))


def project(lat, lon):
    """Equirectangular projection to local sim metres (+x east, +y north)."""
    x = (lon - REF_LON) * M_PER_DEG_LAT * REF_COS * SCALE
    y = (lat - REF_LAT) * M_PER_DEG_LAT * SCALE
    return (x, y)


# ---------------------------------------------------------------------------
# Cities — approximate planning anchors, not surveyed locations.
# ---------------------------------------------------------------------------
# id, name, lat, lon, population, zone_count (downtown density)
CITIES = [
    ("NAI", "Nairobi",  -1.2833, 36.8167, 4397073, 6),
    ("MOM", "Mombasa",  -4.0547, 39.6636, 1208333, 4),
    ("KIS", "Kisumu",   -0.1022, 34.7617,  397957, 2),
    ("NAK", "Nakuru",   -0.3072, 36.0723,  570674, 2),
    ("ELD", "Eldoret",   0.5204, 35.2699,  475716, 2),
    ("NAV", "Naivasha", -0.7138, 36.4326,  198444, 1),
    ("THI", "Thika",    -1.0333, 37.0693,  251407, 2),
    ("MAL", "Malindi",  -3.2180, 40.1169,  194252, 1),
    ("NYE", "Nyeri",    -0.4201, 36.9476,  100000, 1),
    ("MER", "Meru",      0.0463, 37.6559,  100000, 1),
    ("KIT", "Kitale",    1.0157, 35.0062,   90000, 1),
    ("KAK", "Kakamega",  0.2842, 34.7523, 1867579, 1),
]
CITY = {c[0]: c for c in CITIES}

# Town / border waypoints (approx real coordinates on the corridors)
TOWNS = {
    "ATH": ("Athi River", -1.4244, 37.0958),
    "EML": ("Emali",       -2.0446, 37.5827),
    "VOI": ("Voi",         -3.3611, 38.5720),
    "MAR": ("Mariakani",   -3.7450, 39.1900),
    "NYA": ("Nyahururu",    0.0250, 36.3555),
    "ISI": ("Isiolo",       0.3568, 37.5843),
    "MAB": ("Malaba",      0.9848, 34.3700),
}


def wp(key):
    """Resolve a waypoint key (city or town) to (x, y)."""
    if key in CITY:
        return project(CITY[key][2], CITY[key][3])
    _, lat, lon = TOWNS[key]
    return project(lat, lon)


# ---------------------------------------------------------------------------
# Corridors — Kenya's trunk road network. Each is split into segments at
# every waypoint so each city/town becomes a graph node.
# class: "A" = international trunk (highway), "B" = national trunk.
# ---------------------------------------------------------------------------
CORRIDORS = [
    ("A109 Mombasa Road", "A", ["NAI", "ATH", "EML", "VOI", "MAR", "MOM"]),
    ("A104 Northern Corridor", "A", ["NAI", "NAV", "NAK", "ELD", "MAB"]),
    ("A2 Nairobi-Moyale", "A", ["NAI", "THI", "MER", "ISI"]),
    ("A1 Western Lake", "A", ["KIS", "KAK", "KIT"]),
    ("A14 Coastal Highway", "A", ["MOM", "MAL"]),
    ("B5 Rift Highlands", "B", ["NAK", "NYA", "NYE"]),
    ("B Eldoret-Kitale", "B", ["ELD", "KIT"]),
]

ROAD_ATTR = {
    "A": dict(biome="highway", width=14.0, lanes=4, speed=33.3, surface="asphalt",
              tone="dark", mu=0.85),
    "B": dict(biome="connector", width=10.5, lanes=3, speed=22.2, surface="asphalt",
              tone="standard", mu=0.85),
}


def interpolate(a, b, spacing):
    """Points along segment a->b at ~spacing, inclusive of both ends."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy)
    if L < 1e-6:
        return [a]
    n = max(1, int(math.ceil(L / spacing)))
    pts = []
    for k in range(n + 1):
        f = k / n
        pts.append((a[0] + f * dx, a[1] + f * dy))
    return pts


def polyline(waypoints, spacing):
    """Flatten a list of (x,y) waypoints into a dense polyline."""
    pts = []
    for i in range(len(waypoints) - 1):
        seg = interpolate(waypoints[i], waypoints[i + 1], spacing)
        pts.extend(seg[:-1] if i < len(waypoints) - 2 else seg)
    return pts


def arclen_at(points, target):
    """Cumulative arclength at the point nearest to target (x,y)."""
    best_i, best_d = 0, float("inf")
    for i, (x, y) in enumerate(points):
        d = (x - target[0]) ** 2 + (y - target[1]) ** 2
        if d < best_d:
            best_d, best_i = d, i
    # cumulative length up to best_i
    total = 0.0
    for i in range(1, best_i + 1):
        total += math.hypot(points[i][0] - points[i - 1][0],
                            points[i][1] - points[i - 1][1])
    return total


# ---------------------------------------------------------------------------
# Build the road graph
# ---------------------------------------------------------------------------
lanes = []            # list of lane dicts
lane_id = 0
# node -> list of outgoing lane ids
outgoing = {}
# city key -> its ring lane id
city_ring = {}


def add_lane(points, attr, next_ids, closed=False, stops=None):
    global lane_id
    lane = {
        "id": lane_id,
        "closed": closed,
        "width": attr["width"],
        "speedLimit": attr["speed"],
        "mu": attr["mu"],
        "biome": attr["biome"],
        "points": [[round(x, 1), round(y, 1)] for (x, y) in points],
        "next": next_ids,
        "surface": attr["surface"],
        "lanes": attr["lanes"],
        "tone": attr["tone"],
    }
    if stops:
        lane["stops"] = stops
    lanes.append(lane)
    lane_id += 1
    return lane["id"]


# City ring geometry (closed oval, city biome / sett, streetlights auto-gen)
def city_ring_points(cx, cy, a=900.0, b=650.0, n=60):
    pts = []
    for i in range(n):
        ang = 2 * math.pi * i / n
        pts.append((cx + a * math.cos(ang), cy + b * math.sin(ang)))
    # Explicitly close the oval: last point == first point so the closed-lane
    # endpoint check (gap <= 1 m) passes after coordinate rounding.
    pts.append(pts[0])
    return pts


CITY_ATTR = dict(biome="city", width=28.0, lanes=8, speed=13.9, surface="sett",
                 tone="standard", mu=0.80)

RINK_A, RINK_B = 900.0, 650.0  # city-ring oval semi-axes [sim metres]


def ring_perimeter_point(cx, cy, bearing):
    """Point on the city-ring oval in the outward direction `bearing` [rad].

    Corridors terminate on the ring perimeter (not the city centre) so the
    ring interior stays clear of trunk lanes — building clusters on the ring
    then clear both the ring road and the approaching corridors.
    """
    a, b = RINK_A, RINK_B
    cp, sp = math.cos(bearing), math.sin(bearing)
    # Outward normal at oval angle beta is (a cos b, b sin b); its angle is
    # atan2(b sin b, a cos b) = bearing. Solve for beta.
    denom = math.sqrt((sp * sp) / (b * b) + (cp * cp) / (a * a))
    t = 1.0 / denom if denom > 1e-12 else 1.0
    sin_b = t * sp / b
    cos_b = t * cp / a
    return (cx + a * cos_b, cy + b * sin_b)


# First pass: create all corridor segments (both directions). City endpoints
# are trimmed to the ring perimeter so trunk lanes do not cross the interior.
segments = []  # (u_key, v_key, points, class)
for cname, cls, wps in CORRIDORS:
    attr = ROAD_ATTR[cls]
    coords = [wp(k) for k in wps]
    for i in range(len(coords) - 1):
        a_pt = coords[i]
        b_pt = coords[i + 1]
        if wps[i] in CITY:
            cx, cy = coords[i]
            a_pt = ring_perimeter_point(cx, cy,
                                        math.atan2(coords[i + 1][1] - cy,
                                                   coords[i + 1][0] - cx))
        if wps[i + 1] in CITY:
            cx, cy = coords[i + 1]
            b_pt = ring_perimeter_point(cx, cy,
                                        math.atan2(coords[i][1] - cy,
                                                   coords[i][0] - cx))
        seg_pts = interpolate(a_pt, b_pt, SPACING)
        segments.append((wps[i], wps[i + 1], seg_pts, cls, cname))

# Map each waypoint key to the lane ids leaving it.
def waypoint_is_city(key):
    return key in CITY

# Create lanes for each segment (forward + reverse).
seg_lanes = {}  # (u,v) -> (fwd_id, rev_id)
for (u, v, pts, cls, cname) in segments:
    attr = ROAD_ATTR[cls]
    fwd = add_lane(pts, attr, [], closed=False)
    rev = add_lane(list(reversed(pts)), attr, [], closed=False)
    seg_lanes[(u, v)] = (fwd, rev)

# Create city rings.
for key in CITY:
    cx, cy = wp(key)
    ring_pts = city_ring_points(cx, cy)
    rid = add_lane(ring_pts, CITY_ATTR, [], closed=True)
    city_ring[key] = rid

# Second pass: wire next links.
# outgoing[key] = list of lane ids leaving this waypoint.
for (u, v, pts, cls, cname) in segments:
    fwd, rev = seg_lanes[(u, v)]
    outgoing.setdefault(u, []).append(fwd)
    outgoing.setdefault(v, []).append(rev)

for lid in lanes:
    lid["next"] = []  # reset; fill below

for (u, v, pts, cls, cname) in segments:
    fwd, rev = seg_lanes[(u, v)]
    # forward lane ends at v
    if waypoint_is_city(v):
        lanes[fwd]["next"] = [city_ring[v]]
    else:
        lanes[fwd]["next"] = list(outgoing.get(v, []))
    # reverse lane ends at u
    if waypoint_is_city(u):
        lanes[rev]["next"] = [city_ring[u]]
    else:
        lanes[rev]["next"] = list(outgoing.get(u, []))

# City ring next = all outgoing corridor lanes from that city.
for key, rid in city_ring.items():
    lanes[rid]["next"] = list(outgoing.get(key, []))

# ---------------------------------------------------------------------------
# Zones (service clusters) — anchor building generation at each city.
# Type cycle mixes block/tower/skyscraper/mall/market for a rich downtown.
# ---------------------------------------------------------------------------
ZTYPES = ["parking", "fuel", "depot", "garage", "wash"]
RINK_N = 60


def ring_station_for_inward(cx, cy, a, b, n, ring_pts, ang0):
    """Arclength station on the oval whose INWARD normal points along ang0.

    The building generator places the i=0 skyscraper at cluster angle
    ang0 = salt*golden; aligning the zone's inward radial with ang0 makes
    that skyscraper point toward the city centre, clear of the ring road.
    """
    ca, sa = math.cos(ang0), math.sin(ang0)
    # Inward normal -(a cos b, b sin b) has angle atan2(-b sin b, -a cos b).
    # Set that equal to ang0 and solve for beta.
    denom = math.sqrt((sa * sa) / (b * b) + (ca * ca) / (a * a))
    k = 1.0 / denom if denom > 1e-12 else 1.0
    sin_b = -k * sa / b
    cos_b = -k * ca / a
    beta = math.atan2(sin_b, cos_b)
    idx = int(round(beta / (2 * math.pi) * n)) % n
    # cumulative arclength up to ring_pts[idx]
    st = 0.0
    for j in range(1, idx + 1):
        st += math.hypot(ring_pts[j][0] - ring_pts[j - 1][0],
                         ring_pts[j][1] - ring_pts[j - 1][1])
    return st


zones = []
PERZONE = 14  # must match the "buildings.perZone" knob below
_salt = [0]
for key in CITY:
    _, name, lat, lon, pop, nzone = CITY[key]
    rid = city_ring[key]
    ring_pts = lanes[rid]["points"]
    cx, cy = wp(key)
    n = max(1, nzone)
    for i in range(n):
        # The C++ generator's salt for a zone's i=0 building is the running
        # counter (zone_ordinal * (perZone+1)); match it so the i=0 skyscraper
        # cluster angle aligns with this zone's inward normal.
        ang0 = _salt[0] * 1.618034
        st = ring_station_for_inward(cx, cy, RINK_A, RINK_B, RINK_N,
                                     ring_pts, ang0)
        zones.append({"type": ZTYPES[i % len(ZTYPES)], "lane": rid,
                      "s0": round(st - 25.0, 1), "s1": round(st + 25.0, 1)})
    _salt[0] += PERZONE + 1

# ---------------------------------------------------------------------------
# Environment: rivers, lakes, forests, terrain patches, road furniture.
# ---------------------------------------------------------------------------
def river_polyline(latlons, spacing=900.0):
    coords = [project(lat, lon) for (lat, lon) in latlons]
    return polyline(coords, spacing)


def river(name, latlons, width=9.0, flow=0.7, depth=1.6, slope=0.0035):
    pts = river_polyline(latlons)
    return {"name": name, "width": width, "flowSpeed": flow,
            "points": [[round(x, 1), round(y, 1)] for (x, y) in pts],
            "depth": depth, "bedSlope": slope}


# Athi/Galana River: Nairobi area SE to the coast (crosses Mombasa Road).
athi = river("Athi-Galana", [
    (-1.30, 36.95), (-1.70, 37.45), (-2.30, 38.10),
    (-3.10, 38.95), (-3.85, 39.40), (-4.02, 39.62),
], width=11.0, flow=0.9, depth=1.8, slope=0.0040)
# Tana River: Aberdare Range SE to the coast (north of Mombasa Road).
tana = river("Tana", [
    (-0.20, 37.10), (-0.70, 37.70), (-1.10, 38.30),
    (-1.35, 39.05), (-1.20, 39.70), (-1.05, 40.05),
], width=12.0, flow=1.0, depth=2.0, slope=0.0045)
# Rift Valley lakes (static water, low flow).
lake_nai = river("Lake Naivasha", [
    (-0.75, 36.40), (-0.72, 36.46), (-0.68, 36.44), (-0.71, 36.40),
], width=14.0, flow=0.05, depth=1.2, slope=0.0)
lake_nak = river("Lake Nakuru", [
    (-0.34, 36.05), (-0.30, 36.10), (-0.27, 36.07), (-0.31, 36.04),
], width=13.0, flow=0.05, depth=1.1, slope=0.0)
rivers = [athi, tana, lake_nai, lake_nak]

# Forests along rural / B-road segments and highland corridors.
forests = []
# helper: find a lane index by (u,v)
def lane_for(u, v):
    return seg_lanes[(u, v)][0]

# B5 Nyeri highland forest; A1 western lake forest; coastal forest near Malindi.
forest_defs = [
    (("NAK", "NYA"), 0, 1.0, 90, 9, 26),
    (("NYA", "NYE"), 0, -1.0, 80, 9, 26),
    (("KIS", "KAK"), 1, 1.0, 110, 9, 28),
    (("KAK", "KIT"), 0, -1.0, 100, 9, 28),
    (("MOM", "MAL"), 1, 1.0, 90, 8, 24),
]
for (u, v), side, s0, count, mn, mx in forest_defs:
    lid = lane_for(u, v)
    forests.append({"lane": lid, "s0": s0, "s1": 1.0, "side": side,
                    "count": count, "minOffset": mn, "maxOffset": mx,
                    "spread": 10.0, "kind": 1})

# Terrain patches: coastal sand, highland rock.
coast_sand = project(-3.9, 39.6)   # near Mombasa
highland_rock = project(-0.3, 36.0)  # near Nakuru
terrain_patches = [
    {"x": round(coast_sand[0], 1), "y": round(coast_sand[1], 1), "r": 60,
     "surface": "sand"},
    {"x": round(project(-3.2, 40.1)[0], 1), "y": round(project(-3.2, 40.1)[1], 1),
     "r": 50, "surface": "sand"},
    {"x": round(highland_rock[0], 1), "y": round(highland_rock[1], 1), "r": 55,
     "surface": "rock"},
]

# Mud pits on rural segments.
mudpits = []
for (u, v) in [("KIS", "KAK"), ("KAK", "KIT"), ("NAK", "NYA")]:
    lid = lane_for(u, v)
    pts = lanes[lid]["points"]
    for i in range(2, len(pts) - 2, 7):
        side = 1 if i % 2 else -1
        px, py = pts[i]
        # offset off the road
        dx, dy = pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1]
        L = math.hypot(dx, dy) or 1.0
        mudpits.append({"x": round(px - dy / L * 16 * side, 1),
                        "y": round(py + dx / L * 16 * side, 1), "r": 9})

# Fords (shallow crossings) on rural lanes near rivers.
fords = []
# A1 western lake: a ford near Kisumu-Kakamega
lid = lane_for("KIS", "KAK")
fords.append({"lane": lid, "s0": 80.0, "s1": 120.0, "name": "Kano ford"})

# Speed humps + potholes + road wear on B-roads / rural.
speed_humps = []
potholes = []
road_wear = []
for (u, v) in [("NAK", "NYA"), ("NYA", "NYE"), ("KIS", "KAK")]:
    lid = lane_for(u, v)
    pts = lanes[lid]["points"]
    total = 0.0
    for i in range(1, len(pts)):
        total += math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    for s in range(60, int(total) - 30, 240):
        speed_humps.append({"lane": lid, "s": round(s, 1), "length": 3.66,
                            "height": 0.076})
    for s in range(40, int(total) - 20, 180):
        potholes.append({"lane": lid, "s": round(s, 1), "r": 2.2, "depth": 0.13})
    road_wear.append({"lane": lid, "s0": 40.0, "s1": round(total - 20.0, 1),
                      "severity": 0.5})

# Tolls on the trunk corridors (Nairobi Expressway, Mombasa Road, A104).
tolls = []
mombasa_road_fwd = lane_for("NAI", "ATH")
tolls.append({"lane": mombasa_road_fwd, "s": 1200.0, "name": "Nairobi Expressway"})
tolls.append({"lane": mombasa_road_fwd, "s": 6000.0, "name": "Athi River plaza"})
north_fwd = lane_for("NAI", "NAV")
tolls.append({"lane": north_fwd, "s": 900.0, "name": "Nairobi North plaza"})

# Flyovers: Nairobi elevated expressway + a city ring interchange.
flyovers = []
flyovers.append({"lane": mombasa_road_fwd, "s0": 1100.0, "s1": 1900.0,
                 "h": 7.0, "name": "Nairobi Expressway flyover"})
nai_ring = city_ring["NAI"]
flyovers.append({"lane": nai_ring, "s0": 400.0, "s1": 900.0, "h": 6.5,
                 "name": "Nairobi ring interchange"})

# Roadworks sites.
sites = []
sites.append({"lane": lane_for("VOI", "MAR"), "s0": 300.0, "s1": 420.0,
              "name": "Mombasa Road resurfacing"})

# Pedestrian crossings on city rings.
crossings = []
for key in CITY:
    rid = city_ring[key]
    ring_pts = lanes[rid]["points"]
    rlen = 0.0
    for i in range(len(ring_pts)):
        rlen += math.hypot(ring_pts[i][0] - ring_pts[i - 1][0],
                           ring_pts[i][1] - ring_pts[i - 1][1])
    nc = 3 if CITY[key][5] >= 3 else 2
    for i in range(nc):
        s = rlen * (i + 0.5) / nc
        crossings.append({"lane": rid, "s0": round(s - 3.0, 1),
                          "s1": round(s + 3.0, 1), "stripeWidth": 0.5,
                          "stripeGap": 0.45})

# Gas stations: at each city (on the ring) + along trunk corridors.
gas_stations = []
for key in CITY:
    _, name, lat, lon, pop, _ = CITY[key]
    cx, cy = wp(key)
    gas_stations.append({"x": round(cx, 1), "y": round(cy, 1), "w": 20.0,
                         "d": 15.0, "pumps": 6, "name": name + " fuel"})
# A couple of highway fuel stops.
for (u, v, mid_lat, mid_lon) in [("ATH", "EML", -1.73, 37.34),
                                 ("NAV", "NAK", -0.51, 36.25)]:
    x, y = project(mid_lat, mid_lon)
    gas_stations.append({"x": round(x, 1), "y": round(y, 1), "w": 18.0,
                         "d": 14.0, "pumps": 4, "name": "corridor fuel"})

# Bridges where rivers cross trunk roads.
bridges = []
# Athi crosses Mombasa Road (NAI-ATH segment).
lid = lane_for("NAI", "ATH")
bridges.append({"lane": lid, "s0": 1500.0, "s1": 1620.0,
                "name": "Athi River bridge", "railOffset": 2.75})
# Tana crosses A2 (THI-MER segment area).
lid2 = lane_for("THI", "MER")
bridges.append({"lane": lid2, "s0": 2200.0, "s1": 2320.0,
                "name": "Tana bridge", "railOffset": 2.75})

# Streetlights are auto-generated on sett/city lanes; nothing to author.

# ---------------------------------------------------------------------------
# Terrain — cover the whole map extent.
# ---------------------------------------------------------------------------
all_x, all_y = [], []
for ln in lanes:
    for x, y in ln["points"]:
        all_x.append(x); all_y.append(y)
for r in rivers:
    for x, y in r["points"]:
        all_x.append(x); all_y.append(y)
for g in gas_stations:
    all_x.append(g["x"]); all_y.append(g["y"])

x0 = min(all_x) - 800.0
y0 = min(all_y) - 800.0
x1 = max(all_x) + 800.0
y1 = max(all_y) + 800.0
CELL = 500.0
cols = int(math.ceil((x1 - x0) / CELL))
rows = int(math.ceil((y1 - y0) / CELL))
terrain = {
    "generate": True, "seed": 21.0, "amplitude": 6.0,
    "baseFreq": 0.00035, "octaves": 5, "persistence": 0.5,
    "lacunarity": 2.0, "ridge": 0.55, "peakPower": 1.6,
    "cols": cols, "rows": rows, "cell": CELL,
    "x0": round(x0, 1), "y0": round(y0, 1),
}

# ---------------------------------------------------------------------------
# Assemble the world JSON.
# ---------------------------------------------------------------------------
geo_cities = [{"id": k, "name": n, "lat": lat, "lon": lon, "coordinateStatus": "approximate planning anchor"}
              for (k, n, lat, lon, p, _) in CITIES]
geo_corridors = [{"name": c[0], "class": c[1], "waypoints": c[2]}
                 for c in CORRIDORS]

world = {
    "name": "kenya_cities",
    "description": (
        "Kenya-inspired PROCEDURAL BLOCKOUT at 1:10 distance compression. "
        "Approximate city anchors with fictional oval streets, straight corridors, "
        "generic buildings, terrain, rivers, tolls and bridges. NOT an accurate "
        "road reconstruction, surveyed map or navigation dataset. Legacy road "
        "references are illustrative and require current verification."),
    "trafficSide": "left",
    "lanes": lanes,
    "lights": [
        {"cycleS": 50.0, "greenS": 24.0, "amberS": 3.0, "offsetS": 0.0},
        {"cycleS": 50.0, "greenS": 24.0, "amberS": 3.0, "offsetS": 25.0},
    ],
    "zones": zones,
    "bridges": bridges,
    "environment": {
        "forests": forests,
        "trees": [],
        "riparianSpacing": 38.0,
        "rivers": rivers,
        "fords": fords,
        "mudpits": mudpits,
        "terminals": [],
        "speedHumps": speed_humps,
        "potholes": potholes,
        "tolls": tolls,
        "flyovers": flyovers,
        "sites": sites,
        "terrainPatches": terrain_patches,
        "roadWear": road_wear,
        "crossings": crossings,
        "gasStations": gas_stations,
        "buildings": {"perZone": 14, "zoneRadius": 72.0, "roadsideStride": 280.0,
                     "maxRadius": 40000.0},
    },
    "terrain": terrain,
    "geo": {
        "validation": {
            "status": "procedural-blockout",
            "navigationReady": False,
            "warnings": [
                "City anchors are approximate; streets and junctions are fictional.",
                "Straight-line corridors do not trace actual road alignments.",
                "Bridge, toll, fuel, building and river placements are illustrative, not verified.",
                "City-ring links may have endpoint gaps; do not use as a GIS topology reference.",
                "Legacy road references and population values have not been validated.",
            ],
        },
        "projection": "equirectangular",
        "scale": SCALE,
        "referenceLat": REF_LAT,
        "referenceLon": REF_LON,
        "units": "sim metres (compressed)",
        "cities": geo_cities,
        "corridors": geo_corridors,
        "sources": [
            "GeoNames Kenya populated places",
            "Wikipedia: Transport in Kenya / A8 road (Kenya)",
            "Britannica: Kenya geography",
        ],
    },
}

out = os.path.join(os.path.dirname(__file__), "..", "data", "worlds",
                   "kenya_cities.json")
out = os.path.normpath(out)
with open(out, "w", encoding="utf-8") as f:
    json.dump(world, f, indent=2)

# Report
n_lanes = len(lanes)
n_zones = len(zones)
print(f"Wrote {out}")
print(f"  lanes: {n_lanes}  (corridors: {len(CORRIDORS)}, cities: {len(CITIES)})")
print(f"  zones: {n_zones}  crossings: {len(crossings)}  gas: {len(gas_stations)}")
print(f"  rivers: {len(rivers)}  forests: {len(forests)}  bridges: {len(bridges)}")
print(f"  terrain: {cols}x{rows} cells @ {CELL}m, extent "
      f"{(x1-x0)/1000:.1f}km x {(y1-y0)/1000:.1f}km")
print(f"  extent x[{x0:.0f},{x1:.0f}] y[{y0:.0f},{y1:.0f}]")
