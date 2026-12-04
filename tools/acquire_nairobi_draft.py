#!/usr/bin/env python3
"""Reproduce a small, OSM-attributed Nairobi mirror engineering draft.

No external code is executed. Only --fetch accesses the network, retrieving pinned
public GitHub data files and verifying each SHA-256. The mirror has no
original OSM snapshot timestamp or restriction relations: never navigation-ready.
Raw/intermediate/compiled artifacts stay in ignored storage. See data/sources/.
"""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import urllib.request
import xml.etree.ElementTree as ET

from import_osm_world import compile_world
from audit_world import audit_world
from nairobi_scenario import setup
from nairobi_presentation import compile_presentation, grounded_landmark_parts
from acquire_nairobi_landmarks import supplement, fetch_sources
from nairobi_east_sources import expand_mirror, annotate_roads

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "data/sources/nairobi_mirror.json"


def convert_mirror(raw, output):
    """Convert the pinned mirror's nodes/ways schema, without inventing relations."""
    data = json.loads(raw) if isinstance(raw, (str, bytes)) else raw
    if not isinstance(data.get("nodes"), dict) or not isinstance(data.get("ways"), list):
        raise ValueError("unsupported mirror schema: expected nodes map and ways array")
    root = ET.Element("osm", {"version": "0.6", "generator": "AuraFleet mirror adapter"})
    for ident, node in sorted(data["nodes"].items(), key=lambda item: int(item[0])):
        element = ET.SubElement(root, "node", {"id": str(int(ident)),
                                 "lat": str(node["lat"]), "lon": str(node["lon"])})
        for key, value in sorted(node.get("tags", {}).items()):
            ET.SubElement(element, "tag", {"k": str(key), "v": str(value)})
    for way in sorted(data["ways"], key=lambda w: int(w["id"])):
        element = ET.SubElement(root, "way", {"id": str(int(way["id"]))})
        for ref in way["nodes"]:
            ET.SubElement(element, "nd", {"ref": str(int(ref))})
        for key, value in sorted(way.get("tags", {}).items()):
            ET.SubElement(element, "tag", {"k": str(key), "v": str(value)})
    # No restriction/polygon relations exist in this source. Do not make them up.
    output.parent.mkdir(parents=True, exist_ok=True)
    ET.ElementTree(root).write(output, encoding="utf-8", xml_declaration=True)


def build(input_path, output_path, manifest=MANIFEST):
    spec = json.loads(Path(manifest).read_text())
    raw = Path(input_path).read_bytes()
    actual = hashlib.sha256(raw).hexdigest()
    if actual != spec["sha256"]:
        raise ValueError("mirror SHA-256 differs from pinned acquisition manifest")
    xml_path = Path(input_path).with_suffix(".osm")
    official = Path(manifest).resolve() == MANIFEST.resolve()
    merged = json.loads(raw)
    road_sources, coordinate_updates = [], []
    if official:
        merged, road_sources, coordinate_updates = expand_mirror(merged)
    convert_mirror(merged, xml_path)
    world = compile_world(xml_path, spec["originLatLon"], source_url=spec["url"], source_date=None)
    world["name"] = "nairobi_cbd_source_draft"
    world["description"] = ("OSM-attributed Nairobi mirror draft with source-shaped roads and building prisms. "
                             "Original map snapshot date unknown; restrictions absent; NOT navigation-ready or a surveyed city.")
    source = world["geo"]["source"]
    source.update({"adapterVersion": 2, "mirrorCommit": spec["commit"], "mirrorSha256": actual,
                   "retrievedDate": spec["retrievedDate"], "snapshotDateKnown": False,
                   "sourceQuality": "third-party OSM-attributed mirror, independently unverified",
                   "compiledInputScope": "base-plus-explicit-dated-supplements" if official else "base-only"})
    validation = world["geo"]["validation"]
    validation["status"] = "mirror-draft-unknown-snapshot"
    validation["warnings"] = sorted(set(validation["warnings"] + spec["limitations"]))
    world["geo"]["sourceCompleteness"] = {"restrictionRelations": False,
                                              "polygonRelations": False,
                                              "originalSnapshotDate": None}
    # Fixed authored scenario lighting date, not inferred from unknown OSM date.
    world["daylight"] = {"model": "geographic", "latitudeDeg": spec["originLatLon"][0],
                         "longitudeDeg": spec["originLatLon"][1], "utcOffsetHours": 3,
                         "date": "2026-12-03", "dayLengthS": 600,
                         "dateStatus": "authored-scenario-not-map-snapshot"}
    # Only the official pinned Nairobi manifest opts into this site-specific setup.
    if official:
        additions, sources = supplement(world)
        world["environment"]["sourceBuildings"].extend(additions)
        world["geo"]["supplementalSources"] = sources + road_sources
        world["geo"]["sharedNodeCoordinateUpdates"] = coordinate_updates
        annotate_roads(world, road_sources)
        world["environment"]["sourceBuildings"].extend(grounded_landmark_parts(world, merged))
        validation["sourceBuildingCount"] = len(world["environment"]["sourceBuildings"])
        validation["warnings"].append("Mixed-date draft: allowlisted October 2026 buildings and eastern CBD roads supplement unknown-date base; shared-node changes audited; restrictions and flyover elevations remain unavailable")
        setup(world)
        world["presentation"] = compile_presentation(world, merged)
    world["geo"]["audit"] = audit_world(world)
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    Path(output_path).write_text(json.dumps(world, ensure_ascii=False, indent=2, allow_nan=False)+"\n")
    return world


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetch", action="store_true", help="fetch exactly the pinned public data file")
    parser.add_argument("--input", type=Path, default=ROOT / "data/raw/nairobi-cbd-mirror.json")
    parser.add_argument("--output", type=Path, default=ROOT / "data/generated/nairobi_cbd_source_draft.json")
    args = parser.parse_args(argv)
    try:
        spec = json.loads(MANIFEST.read_text())
        if args.fetch:
            request = urllib.request.Request(spec["apiUrl"], headers={
                "Accept": "application/vnd.github.raw+json", "User-Agent": "AuraFleet-world-tools"})
            with urllib.request.urlopen(request, timeout=45) as response:
                raw = response.read(4 * 1024 * 1024 + 1)
            if hashlib.sha256(raw).hexdigest() != spec["sha256"]:
                raise ValueError("download SHA-256 mismatch; existing input was not replaced")
            args.input.parent.mkdir(parents=True, exist_ok=True)
            args.input.write_bytes(raw)
            fetch_sources()
        if not args.input.exists():
            raise ValueError("mirror file missing; run with --fetch or supply --input")
        world = build(args.input, args.output)
        print(json.dumps(world["geo"]["validation"], indent=2))
        print(f"Wrote {args.output}")
    except (OSError, ValueError, KeyError, ET.ParseError) as exc:
        parser.exit(2, f"Nairobi draft failed: {exc}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
