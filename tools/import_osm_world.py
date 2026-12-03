#!/usr/bin/env python3
"""Compile a SMALL, complete OSM XML extract into an auditable AuraFleet world.

Offline, standard library only. No downloads; no synthetic streets, heights,
traffic-light phases, tolls or river discharge masquerading as observations.
See docs/WORLD_PIPELINE.md for acquisition, supported tags and limitations.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import hashlib
import json
import math
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

VERSION = 2
RADIUS = 6371008.8  # spherical local approximation, NOT a surveyed CRS
DRIVABLE = {"motorway", "trunk", "primary", "secondary", "tertiary",
            "unclassified", "residential", "living_street", "service", "track",
            "motorway_link", "trunk_link", "primary_link", "secondary_link",
            "tertiary_link"}
SPEEDS = {"motorway": 80, "trunk": 60, "primary": 50, "secondary": 50,
          "tertiary": 40, "residential": 30, "living_street": 10,
          "service": 20, "track": 15}  # tuning only, NOT Kenyan legal limits
SURFACES = {"asphalt": "asphalt", "paved": "asphalt", "concrete": "asphalt",
            "paving_stones": "sett", "sett": "sett", "cobblestone": "sett",
            "gravel": "gravel", "fine_gravel": "gravel", "compacted": "gravel",
            "unpaved": "dirt", "ground": "dirt", "earth": "dirt",
            "dirt": "dirt", "mud": "mud", "sand": "sand", "rock": "rock"}


def finite(value, label):
    try:
        n = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{label}: expected a finite number") from exc
    if not math.isfinite(n):
        raise ValueError(f"{label}: expected a finite number")
    return n


class LocalFrame:
    """1:1 metres, +x east, +y north; bounded local equirectangular frame."""
    def __init__(self, lat, lon):
        self.lat = finite(lat, "origin latitude")
        self.lon = finite(lon, "origin longitude")
        if not -85 <= self.lat <= 85 or not -180 <= self.lon <= 180:
            raise ValueError("origin outside supported latitude/longitude range")
        self.cos = math.cos(math.radians(self.lat))

    def project(self, lat, lon):
        return (RADIUS * math.radians(lon - self.lon) * self.cos,
                RADIUS * math.radians(lat - self.lat))

    def inverse(self, x, y):
        return (self.lat + math.degrees(y / RADIUS),
                self.lon + math.degrees(x / (RADIUS * self.cos)))


def tags(element):
    return {t.attrib["k"]: t.attrib["v"] for t in element.findall("tag")}


def read_osm(path):
    # Intended for small, osmium-clipped XML, never the full Kenya PBF.
    if path.stat().st_size > 64 * 1024 * 1024:
        raise ValueError("extract exceeds 64 MiB; clip into smaller cells first")
    raw = path.read_bytes()
    if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper():
        raise ValueError("XML DTDs/entities are not accepted")
    root = ET.fromstring(raw)
    if root.tag != "osm":
        raise ValueError("expected OSM XML (.osm); convert PBF with osmium first")
    nodes, ways, relations = {}, {}, []
    for el in root:
        if el.tag == "node":
            ident = int(el.attrib["id"])
            lat, lon = finite(el.get("lat"), "latitude"), finite(el.get("lon"), "longitude")
            if not -90 <= lat <= 90 or not -180 <= lon <= 180:
                raise ValueError(f"node {ident}: coordinate out of range")
            if ident in nodes:
                raise ValueError(f"duplicate node {ident}")
            nodes[ident] = {"lat": lat, "lon": lon, "tags": tags(el)}
        elif el.tag == "way":
            ident = int(el.attrib["id"])
            if ident in ways:
                raise ValueError(f"duplicate way {ident}")
            ways[ident] = {"id": ident, "refs": [int(n.attrib["ref"]) for n in el.findall("nd")],
                           "tags": tags(el)}
        elif el.tag == "relation":
            relations.append({"id": int(el.attrib["id"]), "tags": tags(el),
                              "members": [dict(m.attrib) for m in el.findall("member")]})
    return raw, nodes, ways, sorted(relations, key=lambda r: r["id"])


def access_allowed(t):
    for key in ("motorcar", "motor_vehicle", "vehicle", "access"):
        if key in t:
            return t[key] not in {"no", "private", "agricultural", "forestry"}
    return True


def speed_value(text):
    match = re.fullmatch(r"\s*(\d+(?:\.\d+)?)\s*(mph|km/h|kph)?\s*", text)
    if not match:
        return None
    result = float(match[1]) * (0.44704 if match[2] == "mph" else 1 / 3.6)
    return result if 0 < result <= 60 else None


def length(points):
    return sum(math.dist(a, b) for a, b in zip(points, points[1:]))


def valid_footprint(points):
    """Simple ring in metres, same acceptance contract as polygon.hpp."""
    if not 3 <= len(points) <= 512:
        return False
    def cross(a, b, c):
        return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    def on(a, b, p):
        return (abs(cross(a,b,p)) < 1e-8 and
                min(a[0],b[0])-1e-8 <= p[0] <= max(a[0],b[0])+1e-8 and
                min(a[1],b[1])-1e-8 <= p[1] <= max(a[1],b[1])+1e-8)
    for i,a in enumerate(points):
        b,c=points[(i+1)%len(points)],points[(i+2)%len(points)]
        if not all(math.isfinite(v) for v in a) or math.dist(a,b)<1e-6:
            return False
        if abs(cross(a,b,c)) < 1e-8 and sum((b[k]-a[k])*(c[k]-b[k]) for k in (0,1))<0:
            return False
        for j in range(i+1,len(points)):
            if j==i+1 or (i==0 and j==len(points)-1):
                continue
            d,e=points[j],points[(j+1)%len(points)]
            u,v,w,z=cross(a,b,d),cross(a,b,e),cross(d,e,a),cross(d,e,b)
            if ((u>0>v or v>0>u) and (w>0>z or z>0>w)) or on(a,b,d) or on(a,b,e) or on(d,e,a) or on(d,e,b):
                return False
    area=sum(cross(points[0],points[i],points[i+1]) for i in range(1,len(points)-1))
    return math.isfinite(area) and abs(area)>0.02


def building_from_feature(feature):
    """Preserve exact simple footprint; height is tagged or explicitly inferred."""
    t=feature['tags']
    points=feature['points']
    if len(points)<4 or points[0]!=points[-1]:
        return None
    points=points[:-1]
    # Elevated structures/parts need 3D ground-clearance and overlap handling.
    if t.get('min_height','0') not in {'0','0.0','0 m'} or t.get('building:min_level','0') not in {'0','0.0'}:
        return None
    if not valid_footprint(points):
        return None
    def metres(text):
        m=re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*(?:m)?\s*',text)
        return float(m[1]) if m else None
    height=metres(t.get('height',''))
    levels=metres(t.get('building:levels',''))
    if height is not None and 0.5<=height<=1000:
        status='source-height-tag-unverified'
    elif levels is not None and 1<=levels<=200:
        height=levels*3.2
        status='inferred-3.2m-per-source-level'
    else:
        height=9.6
        status='inferred-default-9.6m'
    return {'sourceId':feature['id'], 'name':t.get('name',''), 'footprint':points,
            'heightM':height, 'heightStatus':status,
            'floors':max(1,min(200,round(levels if levels and 1<=levels<=200 else height/3.2))),
            'kind':0}


def graph_report(lanes):
    """Weak components + directed sinks; no fabricated links to force connectivity."""
    adjacency = [set() for _ in lanes]
    for lane in lanes:
        for nxt in lane["next"]:
            adjacency[lane["id"]].add(nxt)
            adjacency[nxt].add(lane["id"])
    unseen = set(range(len(lanes)))
    components = []
    while unseen:
        todo, count = [min(unseen)], 0
        unseen.remove(todo[0])
        while todo:
            current = todo.pop()
            count += 1
            for nxt in sorted(adjacency[current]):
                if nxt in unseen:
                    unseen.remove(nxt)
                    todo.append(nxt)
        components.append(count)
    return {"weakComponentSizes": sorted(components, reverse=True),
            "directedDeadEnds": [l["id"] for l in lanes if not l["next"]]}


def compile_world(path, origin, *, source_url, source_date, synthetic=False):
    path = Path(path)
    frame = LocalFrame(*origin)
    raw, nodes, ways, relations = read_osm(path)
    warnings = set()
    roads = []
    for ident, way in sorted(ways.items()):
        t = way["tags"]
        if t.get("highway") not in DRIVABLE or not access_allowed(t) or t.get("area") == "yes":
            continue
        if len(way["refs"]) < 2:
            raise ValueError(f"road way {ident}: fewer than two nodes")
        if t.get("oneway") not in {None, "yes", "1", "true", "no", "0", "false", "-1"}:
            raise ValueError(f"way {ident}: unsupported oneway={t['oneway']} (alternating/reversible needs control)")
        roads.append(way)
    if not roads:
        raise ValueError("extract has no supported motor roads")

    # Never bridge missing nodes with a straight line. Require complete ways.
    for way in ways.values():
        missing = [n for n in way["refs"] if n not in nodes]
        if missing:
            raise ValueError(f"way {way['id']}: missing nodes {missing[:4]}; use complete_ways extraction")
    xy = {n: frame.project(node["lat"], node["lon"]) for n, node in nodes.items()}
    if any(math.hypot(*p) > 30000 for p in xy.values()):
        raise ValueError("geometry is over 30 km from origin; use smaller local cells, not country-scale floats")

    occurrences = Counter(n for w in roads for n in w["refs"])
    controls = {n for n, v in nodes.items() if v["tags"].get("highway") in
                {"traffic_signals", "crossing", "stop", "give_way"} or
                "traffic_calming" in v["tags"] or "barrier" in v["tags"]}
    split_nodes = {n for n, count in occurrences.items() if count > 1} | controls
    lanes, endpoints = [], []
    for way in roads:
        t, refs = way["tags"], way["refs"]
        cuts = sorted({0, len(refs) - 1} | {i for i, n in enumerate(refs) if n in split_nodes})
        for segment, (a, b) in enumerate(zip(cuts, cuts[1:])):
            segment_refs = refs[a:b + 1]
            points = [xy[n] for n in segment_refs]
            if length([[round(x,3), round(y,3)] for x,y in points]) <= 0.001:
                raise ValueError(f"way {way['id']}: degenerate segment {segment}")
            if length(points) < 0.25:
                warnings.add("Sub-25cm source road segments retained (often gate/control nodes); review before traffic authoring")
            one = t.get("oneway", "yes" if t.get("junction") == "roundabout" or
                        t["highway"] == "motorway" else "no")
            directions = [-1] if one == "-1" else ([1] if one in {"yes", "1", "true"} else [1, -1])
            for direction in directions:
                p = points if direction == 1 else list(reversed(points))
                r = segment_refs if direction == 1 else list(reversed(segment_refs))
                maxspeed = t.get("maxspeed:" + ("forward" if direction == 1 else "backward"), t.get("maxspeed", ""))
                speed = speed_value(maxspeed)
                surface = SURFACES.get(t.get("surface", ""), "dirt" if t["highway"] == "track" else "asphalt")
                inferred = ["dry friction (gameplay table)"]
                if speed is None:
                    speed = SPEEDS.get(t["highway"], 30) / 3.6
                    inferred.append("speedLimit (NOT a verified legal limit)")
                if t.get("surface") not in SURFACES:
                    inferred.append("surface")
                elif t.get("surface") not in {"asphalt", "sett", "gravel", "dirt", "mud", "sand", "rock"}:
                    inferred.append("surface material approximated by runtime preset")
                lane_text = t.get("lanes", "1" if len(directions) == 1 else "2")
                count = int(lane_text) if lane_text.isdigit() and 1 <= int(lane_text) <= 8 else 2
                if "lanes" not in t or str(count) != lane_text:
                    inferred.append("lanes")
                width_text = t.get("width", "").removesuffix(" m")
                width = float(width_text) if re.fullmatch(r"\d+(\.\d+)?", width_text) else count * 3.5
                if "width" not in t or not re.fullmatch(r"\d+(\.\d+)?", width_text):
                    inferred.append("width")
                if not 2.5 <= width <= 30:
                    warnings.add(f"way {way['id']}: width {width} clamped to runtime 2.5..30 m")
                    inferred.append("width clamped")
                lane = {"id": len(lanes), "closed": False, "width": max(2.5, min(30, width)),
                        "lanes": count, "speedLimit": round(speed, 6), "mu": 0.85,
                        "biome": "connector", "surface": surface,
                        "points": [[round(x, 3), round(y, 3)] for x, y in p], "next": [],
                        "source": {"wayId": way["id"], "segment": segment, "direction": direction,
                                   "nodeIds": r, "tags": t, "inferred": inferred}}
                # connector biome deliberately prevents invented city furniture.
                lanes.append(lane)
                endpoints.append((r[0], r[-1]))
                if t.get("bridge", "no") != "no" or t.get("tunnel", "no") != "no":
                    warnings.add("Bridge/tunnel topology retained, but deck heights/clearances are NOT known; planar preview only")
                if any(k.startswith(("turn:", "lanes:", "maxheight", "maxweight", "hgv")) or
                       ":conditional" in k for k in t):
                    warnings.add("Lane-specific, vehicle-specific and conditional tags retained for review, not fully enforced")

    outgoing = defaultdict(list)
    for lane, (start, _) in zip(lanes, endpoints):
        outgoing[start].append(lane["id"])
    for lane, (start, end) in zip(lanes, endpoints):
        # Shared node identity, never proximity, determines a junction. No
        # automatic U-turns or teleporting across disconnected road endpoints.
        lane["next"] = [n for n in outgoing[end] if not
                        (lanes[n]["source"]["wayId"] == lane["source"]["wayId"] and
                         lanes[n]["source"]["nodeIds"] == list(reversed(lane["source"]["nodeIds"])))]

    # Node-via, unconditional restrictions only. Fail closed on unsupported
    # relations: silently ignoring a via-way prohibition is not acceptable.
    road_ids = {w["id"] for w in roads}
    applied = []
    for relation in relations:
        if relation["tags"].get("type") != "restriction":
            continue
        members = relation["members"]
        if not any(m.get("type") == "way" and int(m["ref"]) in road_ids for m in members):
            continue
        grouped = defaultdict(list)
        for m in members:
            grouped[m.get("role")].append(m)
        value = relation["tags"].get("restriction", "")
        if (any(k in relation["tags"] for k in ("except", "restriction:conditional")) or
            not (value.startswith("no_") or value.startswith("only_")) or
            any(len(grouped[role]) != 1 for role in ("from", "to", "via")) or
            grouped["via"][0]["type"] != "node" or
            grouped["from"][0]["type"] != "way" or grouped["to"][0]["type"] != "way"):
            raise ValueError(f"restriction {relation['id']}: unsupported via-way/conditional/vehicle restriction; review before import")
        from_id = int(grouped["from"][0]["ref"])
        to_id = int(grouped["to"][0]["ref"])
        via = int(grouped["via"][0]["ref"])
        if from_id not in road_ids or to_id not in road_ids:
            raise ValueError(f"restriction {relation['id']}: missing/non-drivable member; expand or review extract")
        matched = False
        for lane, (_, end) in zip(lanes, endpoints):
            if lane["source"]["wayId"] == from_id and end == via:
                targets = [n for n in outgoing[via] if lanes[n]["source"]["wayId"] == to_id]
                if not targets:
                    raise ValueError(f"restriction {relation['id']}: no outgoing target at via node")
                if from_id == to_id:
                    raise ValueError(f"restriction {relation['id']}: same-way restriction needs maneuver-level review")
                lane["next"] = [n for n in lane["next"] if
                                (n in targets) == value.startswith("only_")]
                matched = True
        if not matched:
            raise ValueError(f"restriction {relation['id']}: from/via topology not found")
        applied.append(relation["id"])

    features = []
    # Hole-bearing relation members cannot be extruded as standalone solids.
    polygon_members = {int(m['ref']) for r in relations
                       if r['tags'].get('type') == 'multipolygon'
                       for m in r['members'] if m.get('type') == 'way'}
    for ident, way in sorted(ways.items()):
        t = way["tags"]
        kind = ("building" if t.get("building", "no") != "no" else
                "waterway" if "waterway" in t else
                "landcover" if "landuse" in t or "natural" in t else None)
        if kind:
            features.append({"id": f"way/{ident}", "kind": kind, "tags": t,
                             "points": [[round(xy[n][0], 3), round(xy[n][1], 3)] for n in way["refs"]]})
    for ident, node in sorted(nodes.items()):
        if node["tags"]:
            x, y = frame.project(node["lat"], node["lon"])
            features.append({"id": f"node/{ident}", "kind": "point", "tags": node["tags"],
                             "points": [[round(x, 3), round(y, 3)]]})
    buildings=[]
    rejected_buildings=0
    for feature in features:
        if feature['kind'] != 'building':
            continue
        building = None if int(feature['id'].split('/')[1]) in polygon_members else building_from_feature(feature)
        if building is None:
            rejected_buildings += 1
        else:
            buildings.append(building)
    if rejected_buildings:
        warnings.add(f"{rejected_buildings} building rings excluded from runtime: unsupported relation, elevated, open or invalid geometry; inspect source features")
    warnings.add("Source building footprints are ground-level polygon prisms; unknown heights are explicitly inferred, facades are generic")
    warnings.add("Signal timing, priority, crossings and barriers require authoring; no invented signal phases")
    warnings.add("Building source rings preserved; waterways/POIs remain inspection metadata, not runtime hydrology or activities")
    warnings.add("Directional paths share source carriageway centreline; asymmetric lanes and junction turn curves need engineering")
    report = graph_report(lanes)
    report.update({"laneCount": len(lanes), "roadWayCount": len(roads),
                   "featureCount": len(features), "sourceBuildingCount": len(buildings),
                   "rejectedBuildingCount": rejected_buildings, "appliedRestrictions": applied,
                   "warnings": sorted(warnings), "navigationReady": False,
                   "status": "synthetic-test-fixture" if synthetic else "source-derived-unreviewed"})
    return {"name": path.stem, "description": "OSM-derived local engineering draft; NOT a surveyed or navigation-ready world",
            "trafficSide": "left", "lanes": lanes, "lights": [], "zones": [], "bridges": [],
            "environment": {"buildings": {"perZone": 0, "roadsideStride": 1e12},
                            "sourceBuildings": buildings},
            "geo": {"schemaVersion": VERSION, "projection": "local-equirectangular-sphere",
                    "referenceLat": frame.lat, "referenceLon": frame.lon, "earthRadiusM": RADIUS,
                    "axis": "+x east, +y north", "scale": 1.0, "units": "metres",
                    "verticalDatum": None, "elevationStatus": "not imported",
                    "source": {"url": source_url, "date": source_date,
                               "sha256": hashlib.sha256(raw).hexdigest(),
                               "license": "test fixture" if synthetic else "ODbL-1.0",
                               "attribution": "Synthetic test data, not a map of Kenya" if synthetic else "© OpenStreetMap contributors",
                               "licenseUrl": "https://www.openstreetmap.org/copyright",
                               "compilerVersion": VERSION},
                    "features": features, "validation": report}}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="complete small OSM XML extract")
    parser.add_argument("--origin", nargs=2, type=float, required=True, metavar=("LAT", "LON"))
    parser.add_argument("--source-url", required=True, help="provenance URL; not fetched")
    parser.add_argument("--source-date", required=True, help="source snapshot date YYYY-MM-DD")
    parser.add_argument("--synthetic", action="store_true", help="explicitly mark test data, never real geography")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        import datetime
        datetime.date.fromisoformat(args.source_date)
        world = compile_world(args.input, args.origin, source_url=args.source_url,
                              source_date=args.source_date, synthetic=args.synthetic)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(world, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")
        print(json.dumps(world["geo"]["validation"], indent=2))
    except (ValueError, OSError, ET.ParseError, KeyError) as exc:
        parser.exit(2, f"import failed: {exc}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
