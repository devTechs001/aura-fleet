"""Source-bound visual detail; never modify the motor graph or infer connections.

All derived geometry stays in ignored compiled worlds. See NAIROBI_ENGINEERING_BRIEF.md.
"""
import json
import math
import re
from pathlib import Path

from import_osm_world import LocalFrame, valid_footprint

ROOT = Path(__file__).resolve().parents[1]
BRIEF = ROOT / "data/worlds/nairobi_construction_brief.json"


def number(text):
    if not re.fullmatch(r"\d+(?:\.\d+)?(?: m)?", str(text)):
        return None
    value = float(str(text).removesuffix(" m"))
    return value if math.isfinite(value) else None


def within(point, ring, tolerance=0.15):
    """Point in simple ring, accepting only rounding-sized boundary differences."""
    x, y = point
    inside = False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        dx, dy = b[0]-a[0], b[1]-a[1]
        d2 = dx*dx + dy*dy
        u = max(0, min(1, ((x-a[0])*dx+(y-a[1])*dy)/d2)) if d2 else 0
        if math.hypot(x-a[0]-u*dx, y-a[1]-u*dy) <= tolerance:
            return True
        if (a[1] > y) != (b[1] > y) and x < a[0]+(y-a[1])*dx/dy:
            inside = not inside
    return inside


def compile_presentation(world, raw, brief=None):
    brief = json.loads(BRIEF.read_text()) if brief is None else brief
    frame = LocalFrame(world["geo"]["referenceLat"], world["geo"]["referenceLon"])
    ways = {str(w["id"]): w for w in raw["ways"]}
    skipped = []

    def points(way, ring=False):
        nodes = [raw["nodes"].get(str(n)) for n in way["nodes"]]
        if any(n is None for n in nodes):
            return None  # never draw a chord over missing source nodes
        pts = [[round(v, 3) for v in frame.project(n["lat"], n["lon"])] for n in nodes]
        if ring:
            if len(pts) < 4 or pts[0] != pts[-1]:
                return None
            pts = pts[:-1]
            return pts if valid_footprint(pts) else None
        return pts if len(pts) >= 2 else None

    paths, greens = [], []
    for ident, way in sorted(ways.items(), key=lambda pair: int(pair[0])):
        t = way["tags"]
        if t.get("layer", "0") != "0" or t.get("bridge", "no") != "no" or t.get("tunnel", "no") != "no":
            continue  # no guessed deck/underpass elevations
        if t.get("highway") in {"footway", "pedestrian"}:
            if t.get("access") in {"private", "no"} or t.get("foot") in {"no", "private"}:
                continue
            if t.get("footway") == "crossing" or t.get("covered", "no") != "no":
                continue  # crossing paint / indoor floor is not a stone strip
            area = t.get("area") == "yes"
            pts = points(way, ring=area)
            if not pts:
                skipped.append("way/"+ident)
                continue
            width = number(t.get("width"))
            if width is not None and not 0.5 <= width <= 12:
                skipped.append("way/"+ident)
                continue
            paths.append({"sourceId": "way/"+ident, "points": pts, "area": area,
                          "widthM": width if width is not None else 2.0,
                          "widthStatus": "source-tag-unverified" if width is not None else "artistic-2m-not-surveyed",
                          "surface": t.get("surface", "unknown"), "surfaceStatus": "artistic-material-not-current-condition"})
        if t.get("landuse") == "grass" or t.get("leisure") in {"park", "garden"}:
            pts = points(way, ring=True)
            if pts:
                greens.append({"sourceId": "way/"+ident, "points": pts})

    source = {b["sourceId"]: b for b in world["environment"]["sourceBuildings"]}
    landmarks = []
    for entry in brief["landmarks"]:
        parent = source.get(entry["sourceId"])
        if parent is None:
            continue  # missing footprint never replaced by an approximate location
        item = {**entry, "status": "source-bound-architectural-abstraction-not-surveyed"}
        if entry.get("locatorLatLon"):
            lat, lon = entry["locatorLatLon"]
            if not within(frame.project(lat, lon), parent["footprint"], tolerance=0):
                raise ValueError("Landmark candidate locator no longer inside acquired footprint")
        if entry["profile"] == "source-parts":
            parts = []
            for ident in entry["partWayIds"]:
                way = ways.get(str(ident))
                if way is None:
                    raise ValueError(f"Missing required landmark part {ident}")
                pts = points(way, ring=True)
                if not pts or not all(within(p, parent["footprint"]) for p in pts):
                    raise ValueError(f"Landmark part {ident} does not fit its source parent")
                t = way["tags"]
                height, levels = number(t.get("height")), number(t.get("building:levels"))
                status = "source-height-tag-unverified"
                if height is None and levels is not None:
                    height, status = levels*3.2, "inferred-3.2m-per-source-level"
                if height is None or not 0.5 <= height <= 300:
                    raise ValueError(f"Landmark part {ident} requires a reviewed height")
                if t.get("min_height", "0") != "0" or t.get("building:min_level", "0") != "0":
                    raise ValueError(f"Elevated landmark part {ident} requires a vertical profile")
                parts.append({"sourceId": "way/"+str(ident), "footprint": pts, "heightM": height,
                              "heightStatus": status, "levels": levels, "color": t.get("building:colour", "#bca76f")})
            item["parts"] = parts
        elif entry["profile"] == "kicc-amphitheatre":
            tags = ways[entry["sourceId"].split("/")[1]]["tags"]
            height = number(tags.get("roof:height"))
            if tags.get("roof:shape") != "cone" or height is None or not 1 <= height <= 50:
                raise ValueError("KICC roof source tags changed; review before modeling")
            item.update(roofHeightM=height, roofHeightStatus="source-roof-height-tag-unverified")
        elif entry["profile"] == "mcmillan-library":
            way = ways[entry["sourceId"].split("/")[1]]
            ids = [str(n) for n in way['nodes'][:-1]]
            try:
                edge = [ids.index(str(n)) for n in entry['frontEdgeNodeIds']]
            except ValueError as exc:
                raise ValueError("Library frontage source nodes changed; review required") from exc
            if (edge[0]+1) % len(ids) != edge[1] or not 12 <= math.dist(parent['footprint'][edge[0]],parent['footprint'][edge[1]]) <= 35:
                raise ValueError("Library frontage geometry changed; review required")
            item['frontEdge'] = edge
        landmarks.append(item)

    from nairobi_streetscape import compile_streetscape
    context = compile_streetscape(world, raw, frame)
    from nairobi_streets import compile_streets
    streets = compile_streets(world, raw, paths, frame)

    markings = []
    for lane in world["lanes"]:
        t = lane["source"]["tags"]
        if (t.get("lanes", "").isdigit() and int(t["lanes"]) == lane["lanes"] and 2 <= lane["lanes"] <= 8
                and t.get("oneway") in {"yes", "1", "true", "-1"} and t.get("surface") == "asphalt"
                and "junction" not in t and t.get("bridge", "no") == "no" and t.get("tunnel", "no") == "no"
                and t.get("layer", "0") == "0" and t.get("highway") != "service"):
            markings.append(lane["id"])
    return {"schemaVersion": 1, "scope": "historical-source-CBD-artistic-detail",
            "footways": paths, "greens": greens, "landmarks": landmarks, "laneMarkings": markings,
            "skippedInvalidPaths": skipped, "streets": streets, "streetscape": context,
            "architectureStudies": brief.get("architectureStudies"),
            "notice": "Source footprints/paths retained. Paint, facade details, untagged widths and colors are artistic, not construction drawings or current navigation.",
            "manufacturing": brief["manufacturing"], "roadStudies": brief["roadStudies"]}


def grounded_landmark_parts(world, raw, brief=None):
    """Admit only explicitly allowlisted, complete, grounded source parts.

    In particular the Hilton tower was absent because it is mapped as a part,
    not a whole-building tag. Never promote arbitrary/elevated building parts.
    """
    import copy
    from import_osm_world import building_from_feature
    brief = json.loads(BRIEF.read_text()) if brief is None else brief
    frame = LocalFrame(world['geo']['referenceLat'], world['geo']['referenceLon'])
    ways = {str(w['id']): w for w in raw['ways']}
    existing = {b['sourceId'] for b in world['environment']['sourceBuildings']}
    additions = []
    for entry in brief['landmarks']:
        if entry.get('sourceGeometry') != 'grounded-building-part':
            continue
        ident = entry['sourceId']
        if ident in existing:
            raise ValueError('Duplicate grounded landmark part '+ident)
        way = ways.get(ident.split('/')[-1])
        if way is None:
            raise ValueError('Missing grounded landmark part '+ident)
        tags = way['tags']
        if tags.get('building:part') != 'yes' or tags.get('layer', '0') != '0' or not 0.5 <= (number(tags.get('height')) or 0) <= 300:
            raise ValueError('Unreviewed landmark part tags '+ident)
        nodes = [raw['nodes'].get(str(n)) for n in way['nodes']]
        if any(n is None for n in nodes):
            raise ValueError('Incomplete grounded landmark part '+ident)
        points = [[round(v, 3) for v in frame.project(n['lat'], n['lon'])] for n in nodes]
        building = building_from_feature({'id': ident, 'tags': tags, 'points': points})
        if building is None or max(math.hypot(*p) for p in points) > 5000:
            raise ValueError('Invalid/elevated grounded landmark part '+ident)
        # Never introduce a solid inside another accepted source building.
        def crosses(a, b, c, d):
            def turn(a, b, c):
                return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
            return turn(a,b,c)*turn(a,b,d) < -1e-9 and turn(c,d,a)*turn(c,d,b) < -1e-9
        for other in world['environment']['sourceBuildings']+additions:
            ring, other_ring = building['footprint'], other['footprint']
            edge_crossing = any(crosses(a,b,c,d) for a,b in zip(ring,ring[1:]+ring[:1])
                                for c,d in zip(other_ring,other_ring[1:]+other_ring[:1]))
            if edge_crossing or any(within(p, other['footprint'], tolerance=0) for p in building['footprint']) or any(within(p, building['footprint'], tolerance=0) for p in other['footprint']):
                raise ValueError('Grounded landmark part overlaps existing building '+ident)
        building['source'] = {**copy.deepcopy(world['geo'].get('source', {})),
                              'scope': 'allowlisted-grounded-landmark-part', 'tags': copy.deepcopy(tags)}
        additions.append(building)
        existing.add(ident)
    return additions
