#!/usr/bin/env python3
"""Derive checksum-bound road-construction sidecar (source lane tags + estimated 3D bridges)
from a verified source SQLite catalog without modifying pinned model tiles or receipts."""
from collections import Counter, defaultdict
import argparse
import hashlib
import json
import math
from pathlib import Path
import re

from build_county_models import source_check, source_nodes
from build_nakuru_models import road_style
from build_source_road_construction import construction_tagged
from import_osm_world import LocalFrame
from osm_disk_catalog import connect_readonly

ROOT = Path(__file__).resolve().parents[1]

CITY_BY_RECEIPT = {
    'nairobi-upload-xml': 'nairobi',
    'nakuru-bbbike-xml': 'nakuru',
    'eldoret-bbbike-xml': 'eldoret',
    'kisumu-bbbike-xml': 'kisumu',
    'kakamega-bbbike-xml': 'kakamega',
    'mombasa-mirror-xml': 'mombasa',
}

MOTOR_CLASSES = {
    'motorway', 'motorway_link', 'trunk', 'trunk_link',
    'primary', 'primary_link', 'secondary', 'secondary_link',
    'tertiary', 'tertiary_link', 'residential', 'unclassified',
    'service', 'living_street', 'road', 'track',
}
PATH_CLASSES = {'path', 'footway', 'steps', 'cycleway', 'pedestrian', 'bridleway', 'corridor'}
SUPPORTED_TURN_RESTRICTIONS = {
    'no_left_turn', 'no_right_turn', 'no_straight_on', 'no_u_turn',
    'only_left_turn', 'only_right_turn', 'only_straight_on', 'only_u_turn',
}

CLEARANCE_BY_CLASS = {
    'motorway': 5.5, 'motorway_link': 5.5,
    'trunk': 5.5, 'trunk_link': 5.5,
    'primary': 5.2, 'primary_link': 5.2,
    'secondary': 5.2, 'secondary_link': 5.2,
    'tertiary': 4.8, 'tertiary_link': 4.8,
    'residential': 4.8, 'unclassified': 4.8,
    'service': 4.5, 'living_street': 4.5,
    'road': 4.8, 'track': 4.2,
    'waterway': 3.2,
}
DECK_THICKNESS_M = 0.65
LAYER_STEP_M = 5.5
MAX_DECK_HEIGHT_M = 18.0
RAMP_GRADE = 0.05
GROUND_ROAD_Y = 0.03


def graded(tags):
    return (
        tags.get('bridge', 'no') != 'no'
        or tags.get('tunnel', 'no') != 'no'
        or tags.get('layer', '0') not in {'0', ''}
    )


def parse_lanes(tags):
    raw = str(tags.get('lanes', '')).strip()
    match = re.fullmatch(r'(\d+)', raw)
    if not match:
        return None
    val = int(match.group(1))
    return val if 2 <= val <= 12 else None


def parse_layer(tags):
    raw = str(tags.get('layer', '1')).strip()
    match = re.fullmatch(r'[+-]?\d+', raw)
    if not match:
        return 1
    return max(1, min(4, int(match.group(0))))


def parse_oneway(tags):
    val = str(tags.get('oneway', '')).strip().lower()
    if val in {'yes', 'true', '1', '-1'}:
        return True
    if val in {'no', 'false', '0'}:
        return False
    return tags.get('highway') in {'motorway', 'motorway_link'}


def _cross2(ax, ay, bx, by, cx, cy):
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)


def _on_seg(px, py, ax, ay, bx, by):
    return (
        min(ax, bx) - 1e-7 <= px <= max(ax, bx) + 1e-7
        and min(ay, by) - 1e-7 <= py <= max(ay, by) + 1e-7
        and abs(_cross2(ax, ay, bx, by, px, py)) <= 1e-6
    )


def segments_intersect(a, b, c, d):
    ax, ay = a
    bx, by = b
    cx, cy = c
    dx, dy = d
    if max(ax, bx) < min(cx, dx) or max(cx, dx) < min(ax, bx):
        return False
    if max(ay, by) < min(cy, dy) or max(cy, dy) < min(ay, by):
        return False
    d1 = _cross2(ax, ay, bx, by, cx, cy)
    d2 = _cross2(ax, ay, bx, by, dx, dy)
    d3 = _cross2(cx, cy, dx, dy, ax, ay)
    d4 = _cross2(cx, cy, dx, dy, bx, by)
    if (d1 * d2 < 0.0) and (d3 * d4 < 0.0):
        return True
    return (
        _on_seg(cx, cy, ax, ay, bx, by)
        or _on_seg(dx, dy, ax, ay, bx, by)
        or _on_seg(ax, ay, cx, cy, dx, dy)
        or _on_seg(bx, by, cx, cy, dx, dy)
    )


def smooth01(t):
    if t <= 0.0:
        return 0.0
    if t >= 1.0:
        return 1.0
    return 0.5 * (1.0 - math.cos(math.pi * t))


def sample_bridge_profile(pts_xy, anchor_xy, way_h, h_start, h_end, ramp_in, ramp_out):
    """Build station-subdivided [dx, dy, z] samples in anchor-relative metres so even
    2-node bridge ways render smooth 3D approach ramps and exact chain-join heights."""
    stations = [0.0]
    for a, b in zip(pts_xy, pts_xy[1:]):
        stations.append(stations[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    total = stations[-1]
    if total < 0.5:
        ax, ay = anchor_xy
        return [[round(p[0] - ax, 3), round(p[1] - ay, 3), round(way_h, 3)] for p in pts_xy], 0.0, way_h

    if ramp_in and ramp_out:
        eff_h = min(way_h, max(1.6, total * 0.09))
        r_in = min(total * 0.38, max(6.0, eff_h / RAMP_GRADE))
        r_out = r_in
    elif ramp_in:
        eff_h = h_end
        r_in = min(total * 0.85, max(8.0, eff_h / RAMP_GRADE))
        r_out = 0.0
    elif ramp_out:
        eff_h = h_start
        r_in = 0.0
        r_out = min(total * 0.85, max(8.0, eff_h / RAMP_GRADE))
    else:
        eff_h = 0.5 * (h_start + h_end)
        r_in = 0.0
        r_out = 0.0

    def z_at(s):
        if ramp_in and ramp_out:
            if s < r_in and r_in > 1e-6:
                return GROUND_ROAD_Y + (eff_h - GROUND_ROAD_Y) * smooth01(s / r_in)
            if s > total - r_out and r_out > 1e-6:
                return GROUND_ROAD_Y + (eff_h - GROUND_ROAD_Y) * smooth01((total - s) / r_out)
            return eff_h
        if ramp_in and not ramp_out:
            if s < r_in and r_in > 1e-6:
                return GROUND_ROAD_Y + (h_end - GROUND_ROAD_Y) * smooth01(s / r_in)
            return h_end
        if ramp_out and not ramp_in:
            if s > total - r_out and r_out > 1e-6:
                return GROUND_ROAD_Y + (h_start - GROUND_ROAD_Y) * smooth01((total - s) / r_out)
            return h_start
        t = s / total if total > 1e-6 else 0.0
        return h_start + (h_end - h_start) * t

    # Collect mandatory stations: original OSM vertices + smooth ramp subdivisions.
    target_s = set(stations)
    if r_in > 0.0:
        steps = max(3, min(12, math.ceil(r_in / 14.0)))
        for k in range(1, steps + 1):
            target_s.add(min(total, r_in * k / steps))
    if r_out > 0.0:
        steps = max(3, min(12, math.ceil(r_out / 14.0)))
        for k in range(0, steps):
            target_s.add(max(0.0, total - r_out * (steps - k) / steps))

    ordered_s = sorted(target_s)
    # Deduplicate stations closer than 5 cm while keeping exact 0 and total.
    filtered_s = [ordered_s[0]]
    for s in ordered_s[1:]:
        if s - filtered_s[-1] >= 0.05 or s == ordered_s[-1]:
            if s == ordered_s[-1] and s - filtered_s[-1] < 0.05 and len(filtered_s) > 1:
                filtered_s[-1] = s
            else:
                filtered_s.append(s)

    ax, ay = anchor_xy
    local_pts = []
    seg_idx = 0
    n_seg = len(pts_xy) - 1
    for s in filtered_s:
        while seg_idx < n_seg - 1 and stations[seg_idx + 1] < s - 1e-9:
            seg_idx += 1
        s0, s1 = stations[seg_idx], stations[seg_idx + 1]
        p0, p1 = pts_xy[seg_idx], pts_xy[seg_idx + 1]
        t = 0.0 if s1 - s0 < 1e-9 else max(0.0, min(1.0, (s - s0) / (s1 - s0)))
        px = p0[0] + (p1[0] - p0[0]) * t
        py = p0[1] + (p1[1] - p0[1]) * t
        local_pts.append([round(px - ax, 3), round(py - ay, 3), round(z_at(s), 3)])

    return local_pts, round(max(r_in, r_out), 2), round(eff_h, 3)


def build_index(catalog, receipt, directory):
    city = CITY_BY_RECEIPT.get(receipt.get('id'))
    if city is None:
        raise ValueError('Supported source-city receipt identity required')
    meta = source_check(catalog, receipt)
    directory = Path(directory)
    raw_manifest = (directory / 'index.json').read_bytes()
    manifest_sha = hashlib.sha256(raw_manifest).hexdigest()
    preview = receipt.get('sourcePreview', {})
    pinned = preview.get('index.json') or preview.get('manifestFile')
    if pinned is not None and pinned != {'sha256': manifest_sha, 'bytes': len(raw_manifest)}:
        raise ValueError('road works pinned manifest checksum mismatch')
    manifest = json.loads(raw_manifest)
    if manifest['city']['id'] != city or any(
        manifest['sourceReceipt'].get(k) != receipt.get(k)
        for k in ('id', 'commit', 'compressedSha256', 'xmlSha256')
    ):
        raise ValueError('road works manifest source identity mismatch')

    source_frame = LocalFrame(*meta['sourceFrameOriginLatLon'])
    cos_ref = math.cos(math.radians(meta['sourceFrameOriginLatLon'][0]))
    cell_size = meta['cellSizeM']

    lane_tags = {}
    bridge_ways = []
    drivable_way_nodes = {}
    turn_restrictions = []
    counts = Counter({
        'laneTaggedWays': 0,
        'elevatedBridgeWays': 0,
        'motorBridgeWays': 0,
        'pathBridgeWays': 0,
        'chainJoinedEndpoints': 0,
        'outerRampEndpoints': 0,
        'constructionDeferredWays': 0,
        'tunnelDeferredWays': 0,
        'layerOnlyDeferredWays': 0,
        'turnRestrictions': 0,
        'turnRestrictionDeferred': 0,
    })

    conn = connect_readonly(catalog)
    try:
        for ident, raw_refs, raw_tags in conn.execute(
            "SELECT id, refs, tags FROM ways WHERE json_extract(tags,'$.highway') IS NOT NULL ORDER BY id"
        ):
            tags = json.loads(raw_tags)
            refs = json.loads(raw_refs)
            hw = tags.get('highway', '')
            if not hw or len(refs) < 2:
                continue
            is_cons = bool(construction_tagged(tags))
            if graded(tags):
                if is_cons:
                    counts['constructionDeferredWays'] += 1
                elif tags.get('tunnel', 'no') != 'no':
                    counts['tunnelDeferredWays'] += 1
                elif tags.get('bridge', 'no') == 'no':
                    counts['layerOnlyDeferredWays'] += 1
                elif hw in MOTOR_CLASSES or hw in PATH_CLASSES:
                    bridge_ways.append((ident, refs, tags))
                    if hw in MOTOR_CLASSES:
                        drivable_way_nodes[ident] = set(refs)
                continue
            if is_cons or hw not in MOTOR_CLASSES:
                continue
            drivable_way_nodes[ident] = set(refs)
            lanes = parse_lanes(tags)
            if lanes is not None:
                lane_tags[f'way/{ident}'] = [lanes, 1 if parse_oneway(tags) else 0]
                counts['laneTaggedWays'] += 1

        for rel_id, raw_members, raw_tags in conn.execute(
            "SELECT id, members, tags FROM relations WHERE json_extract(tags,'$.type')='restriction' ORDER BY id"
        ):
            r_tags = json.loads(raw_tags)
            r_members = json.loads(raw_members)
            r_val = str(
                r_tags.get('restriction')
                or r_tags.get('restriction:motor_vehicle')
                or r_tags.get('restriction:psv')
                or ''
            ).strip().lower()
            if r_val not in SUPPORTED_TURN_RESTRICTIONS:
                counts['turnRestrictionDeferred'] += 1
                continue
            from_ways = [int(m['ref']) for m in r_members if m.get('role') == 'from' and m.get('type') == 'way']
            via_nodes = [int(m['ref']) for m in r_members if m.get('role') == 'via' and m.get('type') == 'node']
            via_other = [m for m in r_members if m.get('role') == 'via' and m.get('type') != 'node']
            to_ways = [int(m['ref']) for m in r_members if m.get('role') == 'to' and m.get('type') == 'way']
            if len(from_ways) != 1 or len(via_nodes) != 1 or via_other or len(to_ways) != 1:
                counts['turnRestrictionDeferred'] += 1
                continue
            fw, vn, tw = from_ways[0], via_nodes[0], to_ways[0]
            if (
                fw not in drivable_way_nodes
                or tw not in drivable_way_nodes
                or vn not in drivable_way_nodes[fw]
                or vn not in drivable_way_nodes[tw]
            ):
                counts['turnRestrictionDeferred'] += 1
                continue
            turn_restrictions.append({
                'sourceId': f'relation/{rel_id}',
                'fromWayId': f'way/{fw}',
                'viaNodeId': vn,
                'toWayId': f'way/{tw}',
                'restriction': r_val,
            })
            counts['turnRestrictions'] += 1

        bridge_nodes = {}
        if bridge_ways:
            needed = [nid for _, refs, _ in bridge_ways for nid in refs]
            bridge_nodes = source_nodes(conn, needed)
    finally:
        conn.close()

    # Collect halo grid cells touched by bridges so we only inspect nearby tiles for crossings.
    halo_cells = set()
    bridge_geoms = []
    for ident, refs, tags in bridge_ways:
        pts_xy = [(bridge_nodes[n]['x'], bridge_nodes[n]['y']) for n in refs]
        grids_seen = []
        grids_set = set()
        for a, b in zip(pts_xy, pts_xy[1:]):
            gx = math.floor((a[0] + b[0]) * 0.5 / cell_size)
            gy = math.floor((a[1] + b[1]) * 0.5 / cell_size)
            if (gx, gy) not in grids_set:
                grids_set.add((gx, gy))
                grids_seen.append([gx, gy])
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    halo_cells.add((gx + dx, gy + dy))
        if not grids_seen:
            n0 = bridge_nodes[refs[0]]
            grids_seen.append([n0['cx'], n0['cy']])
        bridge_geoms.append((ident, refs, tags, pts_xy, grids_seen))

    # Build 64 m spatial hash of flat under-roads and waterways from verified tiles in halo_cells.
    under_bins = defaultdict(list)
    bin_size = 64.0

    def add_under_polyline(pts, feature_class, node_set):
        clearance = CLEARANCE_BY_CLASS.get(feature_class)
        if clearance is None or len(pts) < 2:
            return
        for a, b in zip(pts, pts[1:]):
            x0 = int(math.floor(min(a[0], b[0]) / bin_size))
            x1 = int(math.floor(max(a[0], b[0]) / bin_size))
            y0 = int(math.floor(min(a[1], b[1]) / bin_size))
            y1 = int(math.floor(max(a[1], b[1]) / bin_size))
            entry = (a, b, feature_class, clearance, node_set)
            for bx in range(x0, x1 + 1):
                for by in range(y0, y1 + 1):
                    under_bins[(bx, by)].append(entry)

    if bridge_geoms:
        for summary in manifest['tiles']:
            g = tuple(summary['grid'])
            if g not in halo_cells:
                continue
            t_path = (directory / summary['file']).resolve()
            if not t_path.is_relative_to(directory.resolve()):
                raise ValueError('invalid road works tile path')
            t_raw = t_path.read_bytes()
            if len(t_raw) != summary['bytes'] or hashlib.sha256(t_raw).hexdigest() != summary['sha256']:
                raise ValueError('road works tile checksum mismatch')
            tile = json.loads(t_raw)
            ox, oy = source_frame.project(*tile['originLatLon'])
            sx = cos_ref / math.cos(math.radians(tile['originLatLon'][0]))
            for r in tile.get('roads', []):
                hw = r.get('highway', '')
                if hw not in CLEARANCE_BY_CLASS:
                    continue
                pts = [(ox + sx * p[0], oy + p[1]) for p in r['points']]
                add_under_polyline(pts, hw, set(r.get('nodeIds', ())))
            for d in tile.get('details', []):
                if d.get('kind') == 'waterway':
                    pts = [(ox + sx * p[0], oy + p[1]) for p in d['points']]
                    add_under_polyline(pts, 'waterway', set(d.get('nodeIds', ())))

    # Estimate base height per bridge way from worst crossed under-feature (or layer fallback).
    base_heights = []
    crossed_classes = []
    methods = []
    confidences = []
    endpoint_ways = defaultdict(list)

    for idx, (ident, refs, tags, pts_xy, _) in enumerate(bridge_geoms):
        endpoint_ways[refs[0]].append(idx)
        endpoint_ways[refs[-1]].append(idx)
        bridge_node_set = set(refs)
        best_clear = 0.0
        best_class = None
        checked = set()
        for a, b in zip(pts_xy, pts_xy[1:]):
            x0 = int(math.floor(min(a[0], b[0]) / bin_size))
            x1 = int(math.floor(max(a[0], b[0]) / bin_size))
            y0 = int(math.floor(min(a[1], b[1]) / bin_size))
            y1 = int(math.floor(max(a[1], b[1]) / bin_size))
            for bx in range(x0, x1 + 1):
                for by in range(y0, y1 + 1):
                    for entry in under_bins.get((bx, by), ()):
                        eid = id(entry)
                        if eid in checked:
                            continue
                        checked.add(eid)
                        ua, ub, fclass, clear_m, unodes = entry
                        if bridge_node_set & unodes:
                            continue
                        if clear_m > best_clear and segments_intersect(a, b, ua, ub):
                            best_clear = clear_m
                            best_class = fclass

        layer = parse_layer(tags)
        if best_class is not None:
            raw_h = max(best_clear + DECK_THICKNESS_M, (layer - 1) * LAYER_STEP_M + best_clear + DECK_THICKNESS_M)
            method = 'crossed-waterway-clearance-plus-deck' if best_class == 'waterway' else 'crossed-road-clearance-plus-deck'
            conf = 0.52
        else:
            raw_h = layer * LAYER_STEP_M
            best_class = f'layer-{layer}-default'
            method = 'osm-layer-default-5.5m'
            conf = 0.35
        base_heights.append(min(MAX_DECK_HEIGHT_M, round(raw_h, 3)))
        crossed_classes.append(best_class)
        methods.append(method)
        confidences.append(conf)

    # Relax heights across connected bridge chains so multi-way viaducts meet seamlessly.
    way_heights = list(base_heights)
    if len(bridge_geoms) > 1:
        neighbors = defaultdict(set)
        for ways_at_node in endpoint_ways.values():
            if len(ways_at_node) > 1:
                for i in ways_at_node:
                    for j in ways_at_node:
                        if i != j:
                            neighbors[i].add(j)
        for _ in range(60):
            updated = list(way_heights)
            max_delta = 0.0
            for i, nbrs in neighbors.items():
                target = (base_heights[i] * 0.25 + 0.75 * (sum(way_heights[j] for j in nbrs) / len(nbrs)))
                # Never relax below 85% of the crossed clearance requirement.
                floored = min(MAX_DECK_HEIGHT_M, max(base_heights[i] * 0.85, target))
                max_delta = max(max_delta, abs(floored - way_heights[i]))
                updated[i] = floored
            way_heights = updated
            if max_delta < 1e-4:
                break

    join_height = {}
    for nid, ways_at_node in endpoint_ways.items():
        if len(ways_at_node) > 1:
            join_height[nid] = round(sum(way_heights[i] for i in ways_at_node) / len(ways_at_node), 3)

    elevated_records = []
    for idx, (ident, refs, tags, pts_xy, grids_seen) in enumerate(bridge_geoms):
        hw = tags.get('highway', '')
        style = road_style(tags)
        is_path = hw in PATH_CLASSES
        counts['elevatedBridgeWays'] += 1
        counts['pathBridgeWays' if is_path else 'motorBridgeWays'] += 1

        n_start, n_end = refs[0], refs[-1]
        internal_in = len(endpoint_ways[n_start]) > 1
        internal_out = len(endpoint_ways[n_end]) > 1
        ramp_in = not internal_in
        ramp_out = not internal_out
        counts['chainJoinedEndpoints'] += int(internal_in) + int(internal_out)
        counts['outerRampEndpoints'] += int(ramp_in) + int(ramp_out)

        way_h = round(way_heights[idx], 3)
        h_start = join_height.get(n_start, way_h)
        h_end = join_height.get(n_end, way_h)

        mid_id = refs[len(refs) // 2]
        mid_node = bridge_nodes[mid_id]
        anchor_xy = [round(mid_node['x'], 3), round(mid_node['y'], 3)]
        local_pts, ramp_len, eff_h = sample_bridge_profile(
            pts_xy, anchor_xy, way_h, h_start, h_end, ramp_in, ramp_out
        )
        total_len = round(
            sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts_xy, pts_xy[1:])),
            2,
        )
        lanes = None if is_path else parse_lanes(tags)
        method = methods[idx] + ('-chain-relaxed' if (internal_in or internal_out) else '')

        elevated_records.append({
            'sourceId': f'way/{ident}',
            'name': tags.get('name', ''),
            'highway': hw,
            'surface': style['surface'],
            'bridge': str(tags.get('bridge', 'yes')),
            'layer': parse_layer(tags),
            'widthM': style['widthM'],
            'widthStatus': style['widthStatus'],
            'lanes': lanes,
            'oneway': parse_oneway(tags),
            'isPath': is_path,
            'anchorNodeId': mid_id,
            'latLon': [mid_node['lat'], mid_node['lon']],
            'anchorXY': anchor_xy,
            'grids': grids_seen,
            'lengthM': total_len,
            'deckHeightM': way_h,
            'hStartM': h_start,
            'hEndM': h_end,
            'effectiveDeckHeightM': eff_h,
            'rampLenM': ramp_len,
            'rampIn': ramp_in,
            'rampOut': ramp_out,
            'crossedFeature': crossed_classes[idx],
            'heightStatus': 'estimate',
            'method': method,
            'confidence': confidences[idx],
            'collision': False,
            'nodeIds': refs,
            'localPoints': local_pts,
        })

    elevated_records.sort(key=lambda r: (not bool(r['name']), r['name'].casefold(), int(r['sourceId'].split('/')[1])))

    return {
        'schemaVersion': 1,
        'kind': 'source-city-road-works',
        'city': city,
        'manifestSha256': manifest_sha,
        'sourceReceipt': {k: receipt[k] for k in ('id', 'commit', 'compressedSha256', 'xmlSha256')},
        'snapshotDate': receipt.get('snapshotDate'),
        'navigationReady': False,
        'constructionReady': False,
        'counts': dict(counts),
        'laneTags': lane_tags,
        'turnRestrictions': turn_restrictions,
        'elevatedBridges': elevated_records,
        'limitations': [
            'Source horizontal road/bridge alignments, node IDs and explicit lanes=* tags come from the pinned OSM extract; untagged widths and all bridge elevations are labelled visual estimates.',
            'Bridge deck heights use crossed-way class clearance plus 0.65 m deck thickness (or 5.5 m per positive layer tag when nothing mapped crosses), relaxed across connected bridge endpoints; never surveyed or legal clearances.',
            'Tunnels, bare layer-only ways without bridge tags, and construction-tagged ways remain deferred with zero fabricated portals or unfinished-bridge decks.',
            'No collision, routing, turn-permission or construction-readiness claim is implied.',
        ],
    }


def stage_road_works(catalog, receipt, directory):
    data = build_index(catalog, receipt, directory)
    raw = (json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8')
    directory = Path(directory)
    (directory / 'source_road_works.json').write_bytes(raw)
    return data['counts']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, default=ROOT / 'data/generated/nairobi_upload_source.sqlite')
    parser.add_argument('--receipt', type=Path, default=ROOT / 'data/sources/nairobi_upload.json')
    parser.add_argument('--directory', type=Path, default=ROOT / 'data/generated/nairobi_upload_models_v1')
    args = parser.parse_args()
    counts = stage_road_works(args.catalog, json.loads(args.receipt.read_text()), args.directory)
    print(json.dumps(counts, indent=2))


if __name__ == '__main__':
    main()
