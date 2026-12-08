#!/usr/bin/env python3
"""Clip an OSM XML/gzip extract to a radius around an origin, source-faithfully.

Keeps complete ways: a way survives if any of its nodes lies within the radius,
and every node referenced by a surviving way is emitted. No way is split, no
node is moved, no tag is rewritten — the output is a strict subset of the
input, so it can be fed to import_osm_world.py without inventing topology.

    python3 tools/crop_osm.py data/raw/nairobi.osm.gz \
        --origin -1.286389 36.817223 --radius-m 4000 \
        --keep-construction --exclude-unsupported-oneway \
        --output data/raw/nairobi_core4.osm.gz

Offline, standard library only, matching the rest of tools/. The input is
streamed once; coordinates are held in flat arrays (~128 MB for the 4 M-node
Nairobi upload), and only road ways are retained.

Node ids are assumed to be in ascending file order, as produced by BBBike,
Garmin/OSM extractors and osmium. An unsorted extract is rejected rather than
silently mis-resolved.
"""
from __future__ import annotations

import argparse
from array import array
from bisect import bisect_left
import gzip
import math
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

R = 6371008.8

# Same motor-road set as tools/import_osm_world.py, plus construction so a
# renderer/compositor can decide later whether works are open. Kept identical
# on purpose: clipping more than the compiler consumes changes coverage.
DRIVABLE = {
    "motorway", "trunk", "primary", "secondary", "tertiary",
    "unclassified", "residential", "living_street", "service", "track",
    "motorway_link", "trunk_link", "primary_link", "secondary_link",
    "tertiary_link", "construction", "road", "busway",
}

ONEWAY_VALUES = {None, "yes", "1", "true", "no", "0", "false", "-1"}


def main() -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input", type=Path)
    ap.add_argument("--origin", nargs=2, type=float, required=True,
                    metavar=("LAT", "LON"))
    ap.add_argument("--radius-m", type=float, required=True)
    ap.add_argument("--output", type=Path, required=True)
    ap.add_argument("--keep-construction", action="store_true",
                    help="also keep highway=construction / construction=* ways "
                         "regardless of distance (rare and gameplay-relevant)")
    ap.add_argument("--exclude-unsupported-oneway", action="store_true",
                    help="drop ways whose oneway value the world compiler rejects "
                         "(reversible/alternating); each exclusion is printed")
    args = ap.parse_args()

    lat0, lon0 = args.origin
    if not (-90 <= lat0 <= 90 and -180 <= lon0 <= 180):
        ap.error("origin out of range")
    if not (0 < args.radius_m <= 29000):
        ap.error("radius must be within 0..29000 m (compiler limit is 30 km)")
    cos0 = math.cos(math.radians(lat0))

    ids, lats, lons = array("q"), array("d"), array("d")
    ways = []  # (id, tags, refs array)

    print(f"reading {args.input}", file=sys.stderr)
    with gzip.open(args.input, "rb") as fh:
        for _, elem in ET.iterparse(fh, events=("end",)):
            tag = elem.tag
            if tag == "node":
                nid, nla, nlo = elem.get("id"), elem.get("lat"), elem.get("lon")
                if nid and nla and nlo:
                    ids.append(int(nid))
                    lats.append(float(nla))
                    lons.append(float(nlo))
                elem.clear()
            elif tag == "way":
                tags, refs = {}, array("q")
                for ch in elem:
                    if ch.tag == "tag":
                        tags[ch.get("k")] = ch.get("v")
                    elif ch.tag == "nd":
                        r = ch.get("ref")
                        if r:
                            refs.append(int(r))
                if tags.get("highway") in DRIVABLE and len(refs) >= 2:
                    ways.append((int(elem.get("id")), tags, refs))
                elem.clear()
            elif tag == "relation":
                elem.clear()

    if any(ids[i] >= ids[i + 1] for i in range(len(ids) - 1)):
        raise SystemExit("node ids are not in ascending order; re-export the extract")
    print(f"  nodes={len(ids):,} road_ways={len(ways):,}", file=sys.stderr)

    radius2 = args.radius_m * args.radius_m
    keep_nodes, kept, skipped = set(), [], []
    for wid, tags, refs in ways:
        if (args.exclude_unsupported_oneway
                and tags.get("oneway") not in ONEWAY_VALUES):
            skipped.append((wid, tags.get("oneway")))
            continue
        inside = False
        for ref in refs:
            i = bisect_left(ids, ref)
            if i == len(ids) or ids[i] != ref:
                raise SystemExit(f"way {wid}: node {ref} missing; use complete ways")
            dx = R * math.radians(lons[i] - lon0) * cos0
            dy = R * math.radians(lats[i] - lat0)
            if dx * dx + dy * dy <= radius2:
                inside = True
                break
        if not inside and args.keep_construction:
            inside = (tags.get("highway") == "construction"
                      or "construction" in tags)
        if inside:
            kept.append((wid, tags, refs))
            keep_nodes.update(refs)

    print(f"  kept ways={len(kept):,} nodes={len(keep_nodes):,}", file=sys.stderr)
    for wid, ow in skipped:
        print(f"  excluded way {wid} (unsupported oneway={ow})", file=sys.stderr)
    if not kept:
        print("nothing inside the radius", file=sys.stderr)
        return 1

    keep = sorted(keep_nodes)
    klat = [lats[bisect_left(ids, n)] for n in keep]
    klon = [lons[bisect_left(ids, n)] for n in keep]
    bounds = (min(klat), min(klon), max(klat), max(klon))

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(args.output, "wt", compresslevel=6, encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n')
        f.write('<osm version="0.6" generator="crop_osm.py">\n')
        f.write(f'  <bounds minlat="{bounds[0]:.7f}" minlon="{bounds[1]:.7f}" '
                f'maxlat="{bounds[2]:.7f}" maxlon="{bounds[3]:.7f}"/>\n')
        for nid, la, lo in zip(keep, klat, klon):
            f.write(f'  <node id="{nid}" lat="{la:.7f}" lon="{lo:.7f}"/>\n')
        for wid, tags, refs in kept:
            f.write(f'  <way id="{wid}">\n')
            for r in refs:
                f.write(f'    <nd ref="{r}"/>\n')
            for k, v in tags.items():
                esc = (str(v).replace("&", "&amp;").replace("<", "&lt;")
                       .replace(">", "&gt;").replace('"', "&quot;"))
                f.write(f'    <tag k="{k}" v="{esc}"/>\n')
            f.write('  </way>\n')
        f.write('</osm>\n')

    print(f"wrote {args.output} ({args.output.stat().st_size / 1e6:.1f} MB gz)",
          file=sys.stderr)
    print(f"  bounds {bounds[0]:.5f},{bounds[1]:.5f} .. "
          f"{bounds[2]:.5f},{bounds[3]:.5f}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
