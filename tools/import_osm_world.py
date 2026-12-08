#!/usr/bin/env python3
"""Compile a complete local OSM XML or gzip extract into an auditable AuraFleet world.

Offline, standard library only. No downloads; no synthetic streets, heights,
traffic-light phases, tolls or river discharge masquerading as observations.
See docs/WORLD_PIPELINE.md for acquisition, supported tags and limitations.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import gzip
import hashlib
import json
import math
import os
from pathlib import Path
import re
import sys
import tempfile
import zlib
from xml.parsers import expat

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


MIB = 1024 * 1024
DEFAULT_MAX_BYTES = 512 * MIB
MAX_BYTE_BUDGET = 1024 * MIB
MAX_RECORDS = 3_000_000
MAX_REFERENCES = 12_000_000
MAX_RECORD_REFERENCES = 100_000
MAX_TAGS = 1024
MAX_XML_DEPTH = 64
MAX_XML_ELEMENTS = 20_000_000
READ_CHUNK = 64 * 1024


class _InputReader:
    """Hash only bytes actually consumed, with bounded underlying reads."""
    def __init__(self, stream, limit):
        self.stream, self.limit = stream, limit
        self.size = 0
        self.digest = hashlib.sha256()

    def read(self, size):
        if size < 0:
            raise ValueError("unbounded input reads are not supported")
        data = self.stream.read(min(size, READ_CHUNK, self.limit - self.size + 1))
        self.size += len(data)
        if self.size > self.limit:
            raise ValueError("input byte budget exceeded; review --max-input-mib")
        self.digest.update(data)
        return data


def _byte_budget(value, label):
    if type(value) is not int or not 0 < value <= MAX_BYTE_BUDGET:
        raise ValueError(f"{label} must be positive and at most 1024 MiB")
    return value


def read_osm(path, *, max_xml_bytes=DEFAULT_MAX_BYTES,
             max_input_bytes=DEFAULT_MAX_BYTES, max_records=MAX_RECORDS,
             max_references=MAX_REFERENCES):
    """Stream XML events, not a DOM; return provenance + compiler dictionaries.

    Memory still scales with retained OSM records and the compiled world, not
    just the fixed read buffer. Nothing is dropped to fit a resource budget.
    XML SHA-256 is over decompressed bytes, matching historical plain imports.
    """
    path = Path(path)
    _byte_budget(max_xml_bytes, "XML byte budget")
    _byte_budget(max_input_bytes, "input byte budget")
    for limit in (max_records, max_references):
        if type(limit) is not int or limit <= 0:
            raise ValueError("record/reference budgets must be positive integers")
    if path.stat().st_size > max_input_bytes:
        raise ValueError("input exceeds input byte budget; review --max-input-mib")
    nodes, ways, relations = {}, {}, {}
    counts = Counter()
    depth = elements = references = records = 0
    current = None
    root_seen = False

    def forbidden(*args):
        raise ValueError("XML DTDs/entities are not accepted")

    def start(name, attrs):
        nonlocal depth, elements, current, root_seen, references, records
        depth += 1
        elements += 1
        if depth > MAX_XML_DEPTH or elements > MAX_XML_ELEMENTS:
            raise ValueError("XML depth/element budget exceeded")
        if depth == 1:
            if name != "osm":
                raise ValueError("expected OSM XML (.osm or .osm.gz); convert PBF with osmium first")
            root_seen = True
        elif depth == 2 and name in {"node", "way", "relation"}:
            records += 1
            if records > max_records:
                raise ValueError("OSM record budget exceeded; source was not clipped")
            ident = int(attrs["id"])
            target = nodes if name == "node" else ways if name == "way" else relations
            if ident in target:
                raise ValueError(f"duplicate {name} {ident}")
            current = {"id": ident, "tags": {}}
            if name == "node":
                lat, lon = finite(attrs.get("lat"), "latitude"), finite(attrs.get("lon"), "longitude")
                if not -90 <= lat <= 90 or not -180 <= lon <= 180:
                    raise ValueError(f"node {ident}: coordinate out of range")
                current.update(lat=lat, lon=lon)
            else:
                current["refs" if name == "way" else "members"] = []
            current["_kind"] = name
            current["_tag_count"] = 0
        elif depth == 3 and current is not None:
            if name == "tag":
                current["_tag_count"] += 1
                if current["_tag_count"] > MAX_TAGS:
                    raise ValueError("OSM per-record tag budget exceeded")
                current["tags"][attrs["k"]] = attrs["v"]
            elif ((name == "nd" and current["_kind"] == "way") or
                  (name == "member" and current["_kind"] == "relation")):
                references += 1
                values = current["refs" if name == "nd" else "members"]
                if references > max_references or len(values) >= MAX_RECORD_REFERENCES:
                    raise ValueError("OSM reference budget exceeded; source was not clipped")
                values.append(int(attrs["ref"]) if name == "nd" else dict(attrs))

    def end(name):
        nonlocal depth, current
        if depth == 2 and current is not None:
            kind = current.pop("_kind")
            current.pop("_tag_count")
            ident = current["id"]
            if kind == "node":
                current.pop("id")
                nodes[ident] = current
            elif kind == "way":
                ways[ident] = current
            else:
                relations[ident] = current
            counts[kind] += 1
            current = None
        depth -= 1

    parser = expat.ParserCreate()
    parser.StartElementHandler, parser.EndElementHandler = start, end
    parser.StartDoctypeDeclHandler = forbidden
    parser.EntityDeclHandler = forbidden
    parser.ExternalEntityRefHandler = forbidden
    parser.SetParamEntityParsing(expat.XML_PARAM_ENTITY_PARSING_NEVER)
    xml_digest, xml_size = hashlib.sha256(), 0
    try:
        with path.open("rb") as source:
            magic = source.read(2)
            source.seek(0)
            compressed = magic == b"\x1f\x8b"
            if path.suffix.lower() == ".gz" and not compressed:
                raise ValueError("invalid gzip header; supply real .osm.gz or plain .osm")
            if not compressed and path.stat().st_size > max_xml_bytes:
                raise ValueError("XML exceeds decompressed byte budget; review --max-uncompressed-mib")
            raw = _InputReader(source, max_input_bytes)
            stream = gzip.GzipFile(fileobj=raw, mode="rb") if compressed else raw
            try:
                while True:
                    chunk = stream.read(min(READ_CHUNK, max_xml_bytes - xml_size + 1))
                    if not chunk:
                        break
                    xml_size += len(chunk)
                    if xml_size > max_xml_bytes:
                        raise ValueError("XML exceeds decompressed byte budget; review --max-uncompressed-mib")
                    xml_digest.update(chunk)
                    parser.Parse(chunk, False)
                parser.Parse(b"", True)
            finally:
                if compressed:
                    stream.close()
    except expat.ExpatError as exc:
        raise ValueError(f"invalid OSM XML (PBF is not supported): {exc}") from exc
    except (gzip.BadGzipFile, EOFError, zlib.error) as exc:
        raise ValueError(f"invalid/truncated gzip input: {exc}") from exc
    if not root_seen:
        raise ValueError("expected OSM XML")
    provenance = {"sha256": xml_digest.hexdigest(), "inputSha256": raw.digest.hexdigest(),
                  "inputBytes": raw.size, "uncompressedBytes": xml_size,
                  "compression": "gzip" if compressed else "none", "counts": dict(counts)}
    return provenance, nodes, ways, sorted(relations.values(), key=lambda r: r["id"])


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


def compile_world(path, origin, *, source_url, source_date, synthetic=False,
                  max_xml_bytes=DEFAULT_MAX_BYTES, max_input_bytes=DEFAULT_MAX_BYTES,
                  include_construction=False, spawn="none"):
    path = Path(path)
    frame = LocalFrame(*origin)
    provenance, nodes, ways, relations = read_osm(path, max_xml_bytes=max_xml_bytes,
                                                max_input_bytes=max_input_bytes)
    warnings = set()
    roads = []
    drivable = DRIVABLE | ({"construction"} if include_construction else set())
    for ident, way in sorted(ways.items()):
        t = way["tags"]
        if t.get("highway") not in drivable or not access_allowed(t) or t.get("area") == "yes":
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
                    target = t["highway"]
                    if target == "construction":
                        target = t.get("construction") or "unclassified"
                    speed = SPEEDS.get(target, 30) / 3.6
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
                if t["highway"] == "construction":
                    inferred.append("construction: target class %s; opening status not verified"
                                    % (t.get("construction") or "unclassified"))
                    warnings.add("Construction ways compiled as lanes; opening status/schedule is NOT known")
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
    name = path.with_suffix("").stem if path.suffix.lower() == ".gz" else path.stem
    world = {"name": name, "description": "OSM-derived local engineering draft; NOT a surveyed or navigation-ready world",
            "trafficSide": "left", "lanes": lanes, "lights": [], "zones": [], "bridges": [],
            "environment": {"buildings": {"perZone": 0, "roadsideStride": 1e12},
                            "sourceBuildings": buildings},
            "geo": {"schemaVersion": VERSION, "projection": "local-equirectangular-sphere",
                    "referenceLat": frame.lat, "referenceLon": frame.lon, "earthRadiusM": RADIUS,
                    "axis": "+x east, +y north", "scale": 1.0, "units": "metres",
                    "verticalDatum": None, "elevationStatus": "not imported",
                    "source": {"url": source_url, "date": source_date,
                               "sha256": provenance["sha256"],
                               "license": "test fixture" if synthetic else "ODbL-1.0",
                               "attribution": "Synthetic test data, not a map of Kenya" if synthetic else "© OpenStreetMap contributors",
                               "licenseUrl": "https://www.openstreetmap.org/copyright",
                               "compilerVersion": VERSION},
                    "features": features, "validation": report}}

    if provenance["compression"] == "gzip":
        world["geo"]["source"].update(
            compression="gzip", compressedSha256=provenance["inputSha256"],
            inputBytes=provenance["inputBytes"], uncompressedBytes=provenance["uncompressedBytes"])
    if spawn not in {"none", "auto"}:
        raise ValueError("spawn must be none or auto")
    if spawn == "auto" and lanes:
        # Gameplay spawn choice, not source data: the longest lane keeps the
        # vehicle on a real, connected carriageway instead of a 30 m stub.
        longest = max(lanes, key=lambda lane: length(lane["points"]))
        world["spawn"] = {"lane": longest["id"],
                          "s": round(min(50.0, 0.5 * length(longest["points"])), 3)}
    return world


def write_world(world, output):
    """Stream JSON into a same-directory temporary, then atomically replace."""
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=output.parent,
                                         prefix=f".{output.name}.", suffix=".tmp", delete=False) as stream:
            temporary = Path(stream.name)
            json.dump(world, stream, indent=2, ensure_ascii=False, allow_nan=False)
            stream.write("\n")
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, output)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="complete local OSM XML (.osm) or gzip (.osm.gz) extract")
    parser.add_argument("--origin", nargs=2, type=float, required=True, metavar=("LAT", "LON"))
    parser.add_argument("--source-url", required=True, help="provenance URL; not fetched")
    parser.add_argument("--source-date", required=True, help="source snapshot date YYYY-MM-DD, or unknown (not download date)")
    parser.add_argument("--synthetic", action="store_true", help="explicitly mark test data, never real geography")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--max-uncompressed-mib", type=int, default=512,
                        help="decompressed XML budget in MiB (default 512, maximum 1024)")
    parser.add_argument("--max-input-mib", type=int, default=512,
                        help="input file budget in MiB (default 512, maximum 1024)")
    parser.add_argument("--include-construction", action="store_true",
                        help="compile highway=construction ways as lanes, tagged as works; "
                             "opening status is not known")
    parser.add_argument("--spawn", choices=("none", "auto"), default="none",
                        help="auto places the spawn on the longest lane (gameplay choice, "
                             "not source data)")
    args = parser.parse_args(argv)
    try:
        import datetime
        if args.input.resolve() == args.output.resolve():
            raise ValueError("input and output must be different files")
        source_date = None if args.source_date == "unknown" else args.source_date
        if source_date is not None:
            datetime.date.fromisoformat(source_date)
        world = compile_world(args.input, args.origin, source_url=args.source_url,
                              source_date=source_date, synthetic=args.synthetic,
                              max_xml_bytes=args.max_uncompressed_mib * MIB,
                              max_input_bytes=args.max_input_mib * MIB,
                              include_construction=args.include_construction,
                              spawn=args.spawn)
        write_world(world, args.output)
        print(json.dumps(world["geo"]["validation"], indent=2))
    except (ValueError, OSError, KeyError) as exc:
        parser.exit(2, f"import failed: {exc}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
