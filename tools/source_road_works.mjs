// Bulk source-bound road construction finishes & estimated 3D bridge decks.
// Preserves pinned tile receipts and original roadBuffers/roadBendBuffers untouched.
import { ROAD_MATERIALS, materialKey, surfaceMaterial } from './source_city_materials.mjs';
import { isPath } from './source_city_views.mjs';
import { waterWidth } from './source_waterways.mjs';

const SUPPORTED_CITIES = new Set(['nairobi', 'nakuru', 'eldoret', 'kisumu', 'kakamega', 'mombasa']);
const URBAN_KERB_CLASSES = new Set([
  'primary', 'primary_link', 'secondary', 'secondary_link',
  'tertiary', 'tertiary_link', 'residential', 'living_street',
  'unclassified', 'service', 'motorway_link', 'trunk_link',
]);
const SHOULDER_CLASSES = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'track', 'road',
]);
const UNPAVED_SURFACES = new Set(['dirt', 'gravel']);

const polyBox = pts => {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
};
const boxesTouch = (a, b) => a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
const turn2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

function onSeg(p, a, b) {
  return (
    Math.abs(turn2(a, b, p)) < 1e-8 &&
    p[0] >= Math.min(a[0], b[0]) - 1e-8 &&
    p[0] <= Math.max(a[0], b[0]) + 1e-8 &&
    p[1] >= Math.min(a[1], b[1]) - 1e-8 &&
    p[1] <= Math.max(a[1], b[1]) + 1e-8
  );
}

function insidePolygon(p, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j], b = polygon[i];
    if (onSeg(p, a, b)) return true;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) {
      inside = !inside;
    }
  }
  return inside;
}

function segsMeet(a, b, c, d) {
  return (
    (turn2(a, b, c) * turn2(a, b, d) < 0 && turn2(c, d, a) * turn2(c, d, b) < 0) ||
    onSeg(a, c, d) || onSeg(b, c, d) || onSeg(c, a, b) || onSeg(d, a, b)
  );
}

function polygonsMeet(a, b) {
  if (a.some(p => insidePolygon(p, b)) || b.some(p => insidePolygon(p, a))) return true;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (segsMeet(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
    }
  }
  return false;
}

function pointSegDistSq(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const qx = ax + t * dx, qy = ay + t * dy;
  return (px - qx) * (px - qx) + (py - qy) * (py - qy);
}

export function createTileObstacleGuard(tile) {
  const cells = new Map(), large = [], size = 64;
  function add(points) {
    if (!Array.isArray(points) || points.length < 3) return;
    const box = polyBox(points), guard = { box, points };
    const x0 = Math.floor(box.minX / size), x1 = Math.floor(box.maxX / size);
    const y0 = Math.floor(box.minY / size), y1 = Math.floor(box.maxY / size);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 256) {
      large.push(guard);
      return;
    }
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const key = `${x}:${y}`;
        let list = cells.get(key);
        if (!list) { list = []; cells.set(key, list); }
        list.push(guard);
      }
    }
  }
  for (const b of tile.buildings || []) add(b.footprint);
  for (const f of tile.details || []) {
    if (f.kind === 'water') add(f.points);
    else if (f.kind === 'tree' && f.points?.[0]) {
      const p = f.points[0];
      const raw = f.tags?.diameter_crown ?? f.tags?.crown_diameter;
      const match = /^\s*(\d+(?:\.\d+)?)\s*(?:m)?\s*$/.exec(raw || '');
      const n = match ? Number(match[1]) : NaN;
      const r = Number.isFinite(n) && n >= 1 && n <= 30 ? n / 2 : 1.9;
      add([[p[0] - r, p[1] - r], [p[0] + r, p[1] - r], [p[0] + r, p[1] + r], [p[0] - r, p[1] + r]]);
    }
  }
  return polygon => {
    const box = polyBox(polygon), found = new Set(large);
    for (let x = Math.floor(box.minX / size); x <= Math.floor(box.maxX / size); x++) {
      for (let y = Math.floor(box.minY / size); y <= Math.floor(box.maxY / size); y++) {
        for (const g of cells.get(`${x}:${y}`) || []) found.add(g);
      }
    }
    for (const g of found) {
      if (boxesTouch(box, g.box) && polygonsMeet(polygon, g.points)) return true;
    }
    return false;
  };
}

function collectSharedNodes(roads) {
  const occurrences = new Map();
  const maxHalf = new Map();
  for (const r of roads) {
    if (isPath(r)) continue;
    const w = r.widthM;
    if (!Number.isFinite(w) || w < 0.5 || w > 60) continue;
    const half = w * 0.5;
    // A closed way repeats its first node; it is not a junction with itself.
    for (const nid of new Set(r.nodeIds || [])) {
      occurrences.set(nid, (occurrences.get(nid) || 0) + 1);
      if (half > (maxHalf.get(nid) || 0)) maxHalf.set(nid, half);
    }
  }
  const shared = new Map();
  for (const [nid, count] of occurrences) {
    if (count >= 2) shared.set(nid, maxHalf.get(nid) || 3);
  }
  return shared;
}

const wrapAnglePositive = a => {
  const twoPi = Math.PI * 2;
  let r = a % twoPi;
  if (r < 0) r += twoPi;
  return r;
};

// Layer 1: Shared-node junction surface fills (outer reflex wedges + inner bellmouth fillets).
export function buildJunctionFills(tile) {
  const roads = tile.roads || [];
  const blocked = createTileObstacleGuard(tile);
  const buckets = {};
  const stats = {
    sharedNodes: 0,
    addedJunctions: 0,
    addedWedges: 0,
    addedFillets: 0,
    addedTriangles: 0,
    skippedObstacle: 0,
    sourceCenterlinesUnchanged: true,
    geometryStatus: 'illustrative-shared-node-junction-fills-not-engineering',
  };

  const nodeArms = new Map();
  function pushArm(nid, center, neighbor, road) {
    const dx = neighbor[0] - center[0], dy = neighbor[1] - center[1];
    const len = Math.hypot(dx, dy);
    if (len < 0.25) return;
    let entry = nodeArms.get(nid);
    if (!entry) {
      entry = { center, ways: new Set(), occurrences: 0, arms: [] };
      nodeArms.set(nid, entry);
    }
    entry.ways.add(road.sourceId || '');
    entry.ArmsCount = (entry.ArmsCount || 0) + 1;
    entry.arms.push({
      theta: Math.atan2(dy, dx),
      ux: dx / len,
      uy: dy / len,
      len,
      half: road.widthM * 0.5,
      mat: materialKey(road),
    });
  }

  // Count node occurrences across non-path roads so shared nodes only fire on real junctions.
  const nodeRefCount = new Map();
  for (const r of roads) {
    if (isPath(r) || !Number.isFinite(r.widthM) || r.widthM < 0.5 || r.widthM > 60) continue;
    for (const nid of new Set(r.nodeIds || [])) nodeRefCount.set(nid, (nodeRefCount.get(nid) || 0) + 1);
  }

  for (const r of roads) {
    if (isPath(r) || !Number.isFinite(r.widthM) || r.widthM < 0.5 || r.widthM > 60) continue;
    const ids = r.nodeIds || [], pts = r.points || [];
    if (ids.length !== pts.length || pts.length < 2) continue;
    for (let i = 0; i < pts.length; i++) {
      const nid = ids[i];
      if ((nodeRefCount.get(nid) || 0) < 2) continue;
      if (i > 0) pushArm(nid, pts[i], pts[i - 1], r);
      if (i + 1 < pts.length) pushArm(nid, pts[i], pts[i + 1], r);
    }
  }

  function emitTriangle(matKey, p0, p1, p2, e0, e1, e2) {
    if (turn2(p0, p1, p2) <= 1e-7) return false;
    const out = buckets[matKey] || (buckets[matKey] = { positions: [], edges: [] });
    out.positions.push(p0[0], 0.03, -p0[1], p1[0], 0.03, -p1[1], p2[0], 0.03, -p2[1]);
    out.edges.push(e0, e1, e2);
    stats.addedTriangles++;
    return true;
  }

  for (const entry of nodeArms.values()) {
    if (entry.arms.length < 2) continue;
    stats.sharedNodes++;
    // Deduplicate near-collinear duplicate arms (within 4 deg), keeping widest.
    const sorted = entry.arms.slice().sort((a, b) => a.theta - b.theta);
    const arms = [];
    for (const arm of sorted) {
      const prev = arms[arms.length - 1];
      if (prev && Math.abs(arm.theta - prev.theta) < 0.07) {
        if (arm.half > prev.half) Object.assign(prev, arm);
      } else {
        arms.push({ ...arm });
      }
    }
    if (arms.length > 1 && Math.PI * 2 - (arms[arms.length - 1].theta - arms[0].theta) < 0.07) {
      if (arms[arms.length - 1].half > arms[0].half) Object.assign(arms[0], arms[arms.length - 1]);
      arms.pop();
    }
    if (arms.length < 2) continue;

    // Pick dominant surface family (widest incident arm).
    let domMat = arms[0].mat, domHalf = arms[0].half;
    for (const arm of arms) {
      if (arm.half > domHalf) { domHalf = arm.half; domMat = arm.mat; }
    }

    const c = entry.center;
    let addedHere = false;

    for (let i = 0; i < arms.length; i++) {
      const a1 = arms[i], a2 = arms[(i + 1) % arms.length];
      const delta = i + 1 < arms.length ? a2.theta - a1.theta : a2.theta + Math.PI * 2 - a1.theta;

      // 1. Outer reflex sector fill: when delta > 180 deg, fill [theta1 + 90 deg, theta2 - 90 deg].
      const gapSweep = delta - Math.PI;
      if (gapSweep > 0.02 && gapSweep < Math.PI * (170 / 180)) {
        const startAng = a1.theta + Math.PI * 0.5;
        const steps = Math.max(2, Math.ceil(gapSweep / (Math.PI / 12)));
        const rim = [];
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const ang = startAng + gapSweep * t;
          const r = a1.half + (a2.half - a1.half) * t;
          rim.push([c[0] + Math.cos(ang) * r, c[1] + Math.sin(ang) * r]);
        }
        if (blocked([c, ...rim])) {
          stats.skippedObstacle++;
        } else {
          let anyTri = false;
          for (let s = 0; s < steps; s++) {
            if (emitTriangle(domMat, c, rim[s], rim[s + 1], 0, 1, 1)) anyTri = true;
          }
          if (anyTri) { stats.addedWedges++; addedHere = true; }
        }
      }

      // 2. Inner curb bellmouth fillet when two streets meet at 35 deg .. 145 deg.
      if (delta >= (35 * Math.PI) / 180 && delta <= (145 * Math.PI) / 180) {
        const sinDelta = Math.sin(delta), cosDelta = Math.cos(delta);
        if (sinDelta > 0.25) {
          // Intersect left curb of a1 (c + n1*h1 + t1*u1) with right curb of a2 (c - n2*h2 + t2*u2).
          const n1x = -a1.uy, n1y = a1.ux;
          const r2x = a2.uy, r2y = -a2.ux; // right normal of a2
          const dx = r2x * a2.half - n1x * a1.half;
          const dy = r2y * a2.half - n1y * a1.half;
          // det(u1, -u2) = -u1x*u2y + u1y*u2x = -sin(delta)
          const det = a1.ux * a2.uy - a1.uy * a2.ux; // = sin(delta) > 0
          const t1 = (dx * a2.uy - dy * a2.ux) / det;
          const t2 = (dx * a1.uy - dy * a1.ux) / det;
          const filletR = Math.min(3.2, Math.min(a1.half, a2.half) * 0.6);
          const tangentOffset = filletR / Math.tan(delta * 0.5);
          if (
            t1 > 0 && t2 > 0 &&
            t1 + tangentOffset <= a1.len * 0.85 &&
            t2 + tangentOffset <= a2.len * 0.85
          ) {
            const corner = [c[0] + n1x * a1.half + a1.ux * t1, c[1] + n1y * a1.half + a1.uy * t1];
            const pA = [corner[0] + a1.ux * tangentOffset, corner[1] + a1.uy * tangentOffset];
            const pB = [corner[0] + a2.ux * tangentOffset, corner[1] + a2.uy * tangentOffset];
            const poly = [corner, pB, pA]; // check orientation
            const orient = turn2(corner, pB, pA);
            const tri = orient > 0 ? poly : [corner, pA, pB];
            if (blocked(tri)) {
              stats.skippedObstacle++;
            } else if (emitTriangle(domMat, tri[0], tri[1], tri[2], 0.6, 1, 1)) {
              stats.addedFillets++;
              addedHere = true;
            }
          }
        }
      }
    }
    if (addedHere) stats.addedJunctions++;
  }

  return { buckets, stats };
}

function pushQuad3D(positions, normals, a0, b0, b1, a1) {
  const ux = b0[0] - a0[0], uy = b0[1] - a0[1], uz = b0[2] - a0[2];
  const vx = a1[0] - a0[0], vy = a1[1] - a0[1], vz = a1[2] - a0[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const nl = Math.hypot(nx, ny, nz) || 1;
  nx /= nl; ny /= nl; nz /= nl;
  positions.push(
    a0[0], a0[1], a0[2], b0[0], b0[1], b0[2], b1[0], b1[1], b1[2],
    a0[0], a0[1], a0[2], b1[0], b1[1], b1[2], a1[0], a1[1], a1[2]
  );
  for (let i = 0; i < 6; i++) normals.push(nx, ny, nz);
}

// Layer 2: Road shoulders & raised urban kerbs, trimmed cleanly at shared-node junctions.
export function buildShouldersAndKerbs(tile) {
  const roads = tile.roads || [];
  const blocked = createTileObstacleGuard(tile);
  const sharedNodes = collectSharedNodes(roads);
  const kerbPositions = [], kerbNormals = [];
  const shoulderPositions = [], shoulderEdges = [];
  const stats = {
    kerbSegments: 0,
    shoulderSegments: 0,
    trimmedAtJunctions: 0,
    skippedObstacle: 0,
    sourceCenterlinesUnchanged: true,
    geometryStatus: 'illustrative-kerbs-and-shoulders-not-surveyed',
  };

  const kerbW = 0.22, kerbBaseY = 0.03, kerbTopY = 0.14;

  for (const r of roads) {
    if (isPath(r) || r.highway === 'construction') continue;
    const w = r.widthM;
    if (!Number.isFinite(w) || w < 1.6 || w > 60) continue;
    const half = w * 0.5;
    const hw = r.highway || '';
    const mKey = materialKey(r);
    const isUnpaved = UNPAVED_SURFACES.has(mKey);
    const wantKerb = !isUnpaved && URBAN_KERB_CLASSES.has(hw);
    const wantShoulder = isUnpaved || (!wantKerb && SHOULDER_CLASSES.has(hw)) || hw === 'primary' || hw === 'trunk' || hw === 'motorway';
    if (!wantKerb && !wantShoulder) continue;

    const shoulderW = hw === 'motorway' || hw === 'trunk' ? 0.55 : 0.38;
    const shoulderInner = wantKerb ? half + kerbW : half;
    const pts = r.points || [], ids = r.nodeIds || [];
    // One cross-section per source vertex, including the closing ring of a
    // roundabout. Independent segment normals leave wedge-shaped kerb gaps.
    const frames = bridgeSurfaceFrames(pts, 2 * (shoulderInner + shoulderW));

    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy);
      if (len < 1.2) continue;
      const ux = dx / len, uy = dy / len;
      const nx = -uy, ny = ux; // left normal in map (x, y)

      const trim0 = sharedNodes.has(ids[i - 1]) ? sharedNodes.get(ids[i - 1]) + 0.45 : 0;
      const trim1 = sharedNodes.has(ids[i]) ? sharedNodes.get(ids[i]) + 0.45 : 0;
      if (trim0 > 0 || trim1 > 0) stats.trimmedAtJunctions++;
      if (len - trim0 - trim1 < 0.8) continue;

      const ax = p0[0] + ux * trim0, ay = p0[1] + uy * trim0;
      const bx = p1[0] - ux * trim1, by = p1[1] - uy * trim1;
      // A trimmed junction mouth needs a perpendicular cut, not the bend's
      // miter. Reversals remain explicitly split instead of twisting faces.
      const f0 = trim0 || frames[i - 1].split ? { nx, ny } : frames[i - 1];
      const f1 = trim1 || frames[i].split ? { nx, ny } : frames[i];
      const at0 = w => [ax + f0.nx * w, ay + f0.ny * w];
      const at1 = w => [bx + f1.nx * w, by + f1.ny * w];
      const v0 = (w, h) => { const p = at0(w); return [p[0], h, -p[1]]; };
      const v1 = (w, h) => { const p = at1(w); return [p[0], h, -p[1]]; };

      for (const side of [1, -1]) {
        if (wantKerb) {
          const inOff = side * half, outOff = side * (half + kerbW);
          const poly = [
            at0(inOff),
            at1(inOff),
            at1(outOff),
            at0(outOff),
          ];
          if (blocked(poly)) {
            stats.skippedObstacle++;
          } else {
            // Ensure w0 < w1 along left normal n so CCW in (x, y) => +Y normal in Three.js
            const wLo = Math.min(inOff, outOff), wHi = Math.max(inOff, outOff);
            const aLo = v0(wLo, kerbTopY);
            const bLo = v1(wLo, kerbTopY);
            const bHi = v1(wHi, kerbTopY);
            const aHi = v0(wHi, kerbTopY);
            // Top face (+Y)
            pushQuad3D(kerbPositions, kerbNormals, aLo, bLo, bHi, aHi);
            // Inner kerb riser facing carriageway
            const aInBot = v0(inOff, kerbBaseY);
            const bInBot = v1(inOff, kerbBaseY);
            const aInTop = v0(inOff, kerbTopY);
            const bInTop = v1(inOff, kerbTopY);
            if (side === 1) pushQuad3D(kerbPositions, kerbNormals, bInBot, aInBot, aInTop, bInTop);
            else pushQuad3D(kerbPositions, kerbNormals, aInBot, bInBot, bInTop, aInTop);
            // Outer kerb back down to ground
            const aOutBot = v0(outOff, 0.0);
            const bOutBot = v1(outOff, 0.0);
            const aOutTop = v0(outOff, kerbTopY);
            const bOutTop = v1(outOff, kerbTopY);
            if (side === 1) pushQuad3D(kerbPositions, kerbNormals, aOutBot, bOutBot, bOutTop, aOutTop);
            else pushQuad3D(kerbPositions, kerbNormals, bOutBot, aOutBot, aOutTop, bOutTop);
            stats.kerbSegments++;
          }
        }
        if (wantShoulder) {
          const sIn = side * shoulderInner, sOut = side * (shoulderInner + shoulderW);
          const poly = [
            at0(sIn),
            at1(sIn),
            at1(sOut),
            at0(sOut),
          ];
          if (blocked(poly)) {
            stats.skippedObstacle++;
          } else {
            const wLo = Math.min(sIn, sOut), wHi = Math.max(sIn, sOut);
            const eLo = side === 1 ? 0.6 : -1.0, eHi = side === 1 ? 1.0 : -0.6;
            const aLo = v0(wLo, 0.026);
            const bLo = v1(wLo, 0.026);
            const bHi = v1(wHi, 0.026);
            const aHi = v0(wHi, 0.026);
            shoulderPositions.push(...aLo, ...bLo, ...bHi, ...aLo, ...bHi, ...aHi);
            shoulderEdges.push(eLo, eLo, eHi, eLo, eHi, eHi);
            stats.shoulderSegments++;
          }
        }
      }
    }
  }

  return { kerbPositions, kerbNormals, shoulderPositions, shoulderEdges, stats };
}

// Layer 3: Source-tagged multi-lane markings (strictly lanes=* >= 2 from OSM; zero guessed lanes).
export function buildSourceLaneMarkings(tile, laneTags) {
  const roads = tile.roads || [];
  const sharedNodes = collectSharedNodes(roads);
  const whitePositions = [], centerPositions = [];
  const markedWaysSet = new Set();
  const stats = {
    markedFragments: 0,
    markedWays: 0,
    dashCount: 0,
    untaggedSkipped: 0,
    sourceTagBound: true,
    geometryStatus: 'source-lanes-tag-only-illustrative-dashes',
  };
  if (!laneTags) return { whitePositions, centerPositions, stats };

  for (const r of roads) {
    if (isPath(r) || r.highway === 'construction') continue;
    const spec = laneTags[r.sourceId];
    if (!spec) {
      stats.untaggedSkipped++;
      continue;
    }
    const lanes = Array.isArray(spec) ? spec[0] : spec.lanes;
    const oneway = Array.isArray(spec) ? Boolean(spec[1]) : Boolean(spec.oneway);
    if (!Number.isInteger(lanes) || lanes < 2 || lanes > 12 || !Number.isFinite(r.widthM) || r.widthM < lanes * 2.1) {
      stats.untaggedSkipped++;
      continue;
    }

    const pts = r.points || [], ids = r.nodeIds || [];
    if (pts.length < 2) continue;
    const segs = [];
    let totalLen = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
      const len = Math.hypot(dx, dy);
      if (len > 1e-4) {
        segs.push({ a: pts[i - 1], b: pts[i], s0: totalLen, s1: totalLen + len, len, ux: dx / len, uy: dy / len });
        totalLen += len;
      }
    }
    const startTrim = sharedNodes.has(ids[0]) ? Math.max(5.0, sharedNodes.get(ids[0]) + 1.5) : 2.0;
    const endTrim = sharedNodes.has(ids[ids.length - 1]) ? Math.max(5.0, sharedNodes.get(ids[ids.length - 1]) + 1.5) : 2.0;
    if (totalLen - startTrim - endTrim < 4.0) continue;

    // Also suppress dashes within 4.5 m of any internal shared junction node.
    const internalJunctionStations = [];
    let acc = 0;
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (i > 0 && i + 1 < pts.length && sharedNodes.has(ids[i])) {
        internalJunctionStations.push([acc, sharedNodes.get(ids[i]) + 1.5]);
      }
    }
    const nearInternalJunction = s => internalJunctionStations.some(([js, rad]) => Math.abs(s - js) < rad);

    const sampleAt = s => {
      let seg = segs[segs.length - 1];
      for (let i = 0; i < segs.length; i++) {
        if (segs[i].s1 >= s - 1e-6) { seg = segs[i]; break; }
      }
      const t = Math.max(0, Math.min(1, (s - seg.s0) / seg.len));
      return {
        x: seg.a[0] + seg.ux * seg.len * t,
        y: seg.a[1] + seg.uy * seg.len * t,
        nx: -seg.uy,
        ny: seg.ux,
      };
    };

    const halfW = 0.06, markY = 0.042;
    let fragmentMarked = false;

    for (let k = 1; k < lanes; k++) {
      const lateral = -r.widthM * 0.5 + (k * r.widthM) / lanes;
      const isCenter = !oneway && lanes % 2 === 0 && k === lanes / 2;
      const dashLen = isCenter ? 4.5 : 3.0;
      const period = isCenter ? 7.0 : 8.0;
      const out = isCenter ? centerPositions : whitePositions;

      for (let s = startTrim; s + dashLen <= totalLen - endTrim; s += period) {
        if (nearInternalJunction(s) || nearInternalJunction(s + dashLen)) continue;
        const pA = sampleAt(s), pB = sampleAt(s + dashLen);
        const wLo = lateral - halfW, wHi = lateral + halfW;
        const v0 = [pA.x + pA.nx * wLo, markY, -(pA.y + pA.ny * wLo)];
        const v1 = [pB.x + pB.nx * wLo, markY, -(pB.y + pB.ny * wLo)];
        const v2 = [pB.x + pB.nx * wHi, markY, -(pB.y + pB.ny * wHi)];
        const v3 = [pA.x + pA.nx * wHi, markY, -(pA.y + pA.ny * wHi)];
        out.push(...v0, ...v1, ...v2, ...v0, ...v2, ...v3);
        stats.dashCount++;
        fragmentMarked = true;
      }
    }

    if (fragmentMarked) {
      stats.markedFragments++;
      markedWaysSet.add(r.sourceId);
    }
  }
  stats.markedWays = markedWaysSet.size;
  return { whitePositions, centerPositions, stats };
}

export function validateRoadWorksIndex(data, manifest, manifestSha256) {
  const city = manifest?.city?.id;
  if (!SUPPORTED_CITIES.has(city)) throw Error('unsupported road-works city');
  const expectedReceiptId = city === 'nairobi' ? 'nairobi-upload-xml' : city === 'mombasa' ? 'mombasa-mirror-xml' : `${city}-bbbike-xml`;
  if (
    data?.schemaVersion !== 1 ||
    data.kind !== 'source-city-road-works' ||
    data.city !== city ||
    manifest.sourceReceipt?.id !== expectedReceiptId ||
    data.manifestSha256 !== manifestSha256 ||
    data.navigationReady !== false ||
    data.constructionReady !== false ||
    typeof data.laneTags !== 'object' ||
    data.laneTags === null ||
    !Array.isArray(data.elevatedBridges)
  ) {
    throw Error('invalid source road-works identity/schema');
  }
  for (const key of ['id', 'commit', 'compressedSha256', 'xmlSha256']) {
    if (!manifest.sourceReceipt[key] || data.sourceReceipt?.[key] !== manifest.sourceReceipt[key]) {
      throw Error('road-works source receipt mismatch');
    }
  }
  const laneEntries = Object.entries(data.laneTags);
  if (data.counts?.laneTaggedWays !== laneEntries.length) {
    throw Error('road-works laneTaggedWays count mismatch');
  }
  for (const [wayId, spec] of laneEntries) {
    if (!/^way\/\d+$/.test(wayId) || !Array.isArray(spec) || spec.length !== 2 || !Number.isInteger(spec[0]) || spec[0] < 2 || spec[0] > 12 || ![0, 1].includes(spec[1])) {
      throw Error('invalid road-works laneTag entry');
    }
  }
  if (data.counts?.elevatedBridgeWays !== data.elevatedBridges.length) {
    throw Error('road-works elevatedBridgeWays count mismatch');
  }
  const ids = new Set();
  for (const b of data.elevatedBridges) {
    if (
      !/^way\/\d+$/.test(b.sourceId) ||
      ids.has(b.sourceId) ||
      b.heightStatus !== 'estimate' ||
      b.collision !== false ||
      !Number.isFinite(b.widthM) || b.widthM < 0.5 || b.widthM > 60 ||
      !Number.isFinite(b.deckHeightM) || b.deckHeightM <= 0 || b.deckHeightM > 25 ||
      !Array.isArray(b.latLon) || b.latLon.length !== 2 || !b.latLon.every(Number.isFinite) ||
      Math.abs(b.latLon[0]) > 85 || Math.abs(b.latLon[1]) > 180 ||
      !Array.isArray(b.anchorXY) || b.anchorXY.length !== 2 || !b.anchorXY.every(Number.isFinite) ||
      !Array.isArray(b.grids) || b.grids.length < 1 ||
      !Array.isArray(b.localPoints) || b.localPoints.length < 2 ||
      !b.localPoints.every(p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))
    ) {
      throw Error('invalid elevated bridge record');
    }
    ids.add(b.sourceId);
  }
  if (data.turnRestrictions !== undefined) {
    if (!Array.isArray(data.turnRestrictions) || data.counts?.turnRestrictions !== data.turnRestrictions.length) {
      throw Error('road-works turnRestrictions count mismatch');
    }
    const allowedRestrictions = new Set([
      'no_left_turn', 'no_right_turn', 'no_straight_on', 'no_u_turn',
      'only_left_turn', 'only_right_turn', 'only_straight_on', 'only_u_turn',
    ]);
    const relIds = new Set();
    for (const tr of data.turnRestrictions) {
      if (
        !tr ||
        !/^relation\/\d+$/.test(tr.sourceId) ||
        relIds.has(tr.sourceId) ||
        !/^way\/\d+$/.test(tr.fromWayId) ||
        !/^way\/\d+$/.test(tr.toWayId) ||
        !Number.isSafeInteger(tr.viaNodeId) ||
        tr.viaNodeId <= 0 ||
        !allowedRestrictions.has(tr.restriction)
      ) {
        throw Error('invalid road-works turnRestriction entry');
      }
      relIds.add(tr.sourceId);
    }
  }
  return data;
}

// World-space obstacle guard over all currently loaded tiles for 3D bridge pier placement.
export function createLoadedObstacleGuard(loadedEntries) {
  const segBins = new Map(), polyBins = new Map(), size = 64;
  function addSeg(ax, ay, bx, by, clearRadius) {
    const x0 = Math.floor((Math.min(ax, bx) - clearRadius) / size);
    const x1 = Math.floor((Math.max(ax, bx) + clearRadius) / size);
    const y0 = Math.floor((Math.min(ay, by) - clearRadius) / size);
    const y1 = Math.floor((Math.max(ay, by) + clearRadius) / size);
    const item = { ax, ay, bx, by, rSq: clearRadius * clearRadius };
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const key = `${x}:${y}`;
        let list = segBins.get(key);
        if (!list) { list = []; segBins.set(key, list); }
        list.push(item);
      }
    }
  }
  function addPoly(points) {
    if (points.length < 3) return;
    const box = polyBox(points), item = { box, points };
    const x0 = Math.floor((box.minX - 1.5) / size), x1 = Math.floor((box.maxX + 1.5) / size);
    const y0 = Math.floor((box.minY - 1.5) / size), y1 = Math.floor((box.maxY + 1.5) / size);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 256) return;
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const key = `${x}:${y}`;
        let list = polyBins.get(key);
        if (!list) { list = []; polyBins.set(key, list); }
        list.push(item);
      }
    }
  }

  for (const entry of loadedEntries) {
    const ox = entry.group.position.x;
    const oy = -entry.group.position.z;
    const sx = entry.group.scale?.x || 1;
    const toWorld = ([lx, ly]) => [ox + sx * lx, oy + ly];
    const data = entry.data;
    for (const r of data.roads || []) {
      const half = (r.widthM || 4) * 0.5 + 1.15; // road half-width + pier radius + clearance
      const pts = r.points || [];
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = toWorld(pts[i - 1]), [bx, by] = toWorld(pts[i]);
        addSeg(ax, ay, bx, by, half);
      }
    }
    for (const b of data.buildings || []) {
      if (b.footprint?.length >= 3) addPoly(b.footprint.map(toWorld));
    }
    for (const d of data.details || []) {
      if (d.kind === 'water' && d.points?.length >= 3) {
        addPoly(d.points.map(toWorld));
      } else if (d.kind === 'waterway' && d.points?.length >= 2) {
        const w = (waterWidth(d)?.metres || 4) * 0.5 + 1.1;
        for (let i = 1; i < d.points.length; i++) {
          const [ax, ay] = toWorld(d.points[i - 1]), [bx, by] = toWorld(d.points[i]);
          addSeg(ax, ay, bx, by, w);
        }
      }
    }
  }

  return {
    pierAllowed(wx, wy, radius = 0.65) {
      const key = `${Math.floor(wx / size)}:${Math.floor(wy / size)}`;
      for (const s of segBins.get(key) || []) {
        if (pointSegDistSq(wx, wy, s.ax, s.ay, s.bx, s.by) < s.rSq) return false;
      }
      const pad = [
        [wx - radius, wy - radius], [wx + radius, wy - radius],
        [wx + radius, wy + radius], [wx - radius, wy + radius],
      ];
      const box = polyBox(pad);
      for (const p of polyBins.get(key) || []) {
        if (boxesTouch(box, p.box) && polygonsMeet(pad, p.points)) return false;
      }
      return true;
    },
  };
}

function pushPrism3D(positions, normals, ax, ay, azTop, azBot, bx, by, bzTop, bzBot, nx, ny, wLo, wHi) {
  // Top (+Y), bottom (-Y), left (+n), right (-n)
  const aLoT = [ax + nx * wLo, azTop, -(ay + ny * wLo)];
  const bLoT = [bx + nx * wLo, bzTop, -(by + ny * wLo)];
  const bHiT = [bx + nx * wHi, azTop === bzTop ? bzTop : bzTop, -(by + ny * wHi)];
  const aHiT = [ax + nx * wHi, azTop, -(ay + ny * wHi)];
  const aLoB = [ax + nx * wLo, azBot, -(ay + ny * wLo)];
  const bLoB = [bx + nx * wLo, bzBot, -(by + ny * wLo)];
  const bHiB = [bx + nx * wHi, bzBot, -(by + ny * wHi)];
  const aHiB = [ax + nx * wHi, azBot, -(ay + ny * wHi)];
  pushQuad3D(positions, normals, aLoT, bLoT, bHiT, aHiT); // top
  pushQuad3D(positions, normals, bLoB, aLoB, aHiB, bHiB); // bottom
  pushQuad3D(positions, normals, aHiB, bHiB, bHiT, aHiT); // +n left side
  pushQuad3D(positions, normals, bLoB, aLoB, aLoT, bLoT); // -n right side
}

function pushOctagonColumn(positions, normals, cx, cy, yBot, yTop, rBot, rTop) {
  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const a0 = (i * Math.PI * 2) / sides;
    const a1 = ((i + 1) * Math.PI * 2) / sides;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    // CCW in map (x, y) around column => outward side quad (p0B, p1B, p1T, p0T)
    const p0B = [cx + c0 * rBot, yBot, -(cy + s0 * rBot)];
    const p1B = [cx + c1 * rBot, yBot, -(cy + s1 * rBot)];
    const p1T = [cx + c1 * rTop, yTop, -(cy + s1 * rTop)];
    const p0T = [cx + c0 * rTop, yTop, -(cy + s0 * rTop)];
    pushQuad3D(positions, normals, p0B, p1B, p1T, p0T);
  }
}

export function createRoadWorksMaterials(THREE) {
  const kerb = surfaceMaterial(THREE, 'concrete', { color: '#b7bab2', grain: 0.06, worldProjected: true });
  const shoulder = surfaceMaterial(THREE, 'gravel', { color: '#8f846d', grain: 0.2, road: true, worldProjected: true });
  const bridgeConcrete = surfaceMaterial(THREE, 'concrete', { color: '#9fa49d', grain: 0.06, worldProjected: true });
  const retaining = surfaceMaterial(THREE, 'pavers', { color: '#847e72', grain: 0.12, worldProjected: true });
  // A dedicated depth-biased family avoids coplanar flicker at the junction /
  // original ribbon boundary without lifting the road or mutating shared materials.
  const junction = Object.fromEntries(Object.keys(ROAD_MATERIALS).map(key => {
    const material = surfaceMaterial(THREE, key, { road: true, worldProjected: true });
    material.polygonOffset = true;
    material.polygonOffsetFactor = -1;
    material.polygonOffsetUnits = -1;
    return [key, material];
  }));
  const laneWhite = new THREE.MeshBasicMaterial({ color: 0xf1f3ee });
  const laneCenter = new THREE.MeshBasicMaterial({ color: 0xebd38f });
  laneWhite.userData = { visualEstimate: true };
  laneCenter.userData = { visualEstimate: true };
  return {
    junction,
    kerb,
    shoulder,
    bridgeConcrete,
    retaining,
    laneWhite,
    laneCenter,
    dispose() {
      Object.values(junction).forEach(material => material.dispose());
      kerb.dispose();
      shoulder.dispose();
      bridgeConcrete.dispose();
      retaining.dispose();
      laneWhite.dispose();
      laneCenter.dispose();
    },
  };
}

export function makeTileRoadWorks(THREE, tile, options, roadMaterialsByKey, worksMaterials, laneTags) {
  const group = new THREE.Group();
  const summary = {
    junctions: 0,
    junctionTriangles: 0,
    kerbSegments: 0,
    shoulderSegments: 0,
    trimmedAtJunctions: 0,
    markedFragments: 0,
    dashCount: 0,
    skippedObstacle: 0,
  };

  if (options.junctionFills) {
    const { buckets, stats } = buildJunctionFills(tile);
    summary.junctions = stats.addedJunctions;
    summary.junctionTriangles = stats.addedTriangles;
    summary.skippedObstacle += stats.skippedObstacle;
    for (const [key, b] of Object.entries(buckets)) {
      if (!b.positions.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
      g.setAttribute('sourceEdge', new THREE.Float32BufferAttribute(b.edges, 1));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, worksMaterials.junction[key] || worksMaterials.junction.unknown);
      mesh.userData = { bulkLayer: 'junctionFill', visualEstimate: true };
      group.add(mesh);
    }
  }

  if (options.shouldersKerbs) {
    const { kerbPositions, kerbNormals, shoulderPositions, shoulderEdges, stats } = buildShouldersAndKerbs(tile);
    summary.kerbSegments = stats.kerbSegments;
    summary.shoulderSegments = stats.shoulderSegments;
    summary.trimmedAtJunctions = stats.trimmedAtJunctions;
    summary.skippedObstacle += stats.skippedObstacle;
    if (kerbPositions.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(kerbPositions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(kerbNormals, 3));
      const mesh = new THREE.Mesh(g, worksMaterials.kerb);
      mesh.userData = { bulkLayer: 'kerb', visualEstimate: true };
      group.add(mesh);
    }
    if (shoulderPositions.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(shoulderPositions, 3));
      g.setAttribute('sourceEdge', new THREE.Float32BufferAttribute(shoulderEdges, 1));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, worksMaterials.shoulder);
      mesh.userData = { bulkLayer: 'shoulder', visualEstimate: true };
      group.add(mesh);
    }
  }

  if (options.laneMarkings && laneTags) {
    const { whitePositions, centerPositions, stats } = buildSourceLaneMarkings(tile, laneTags);
    summary.markedFragments = stats.markedFragments;
    summary.dashCount = stats.dashCount;
    if (whitePositions.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(whitePositions, 3));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, worksMaterials.laneWhite);
      mesh.userData = { bulkLayer: 'laneMarking', visualEstimate: true };
      group.add(mesh);
    }
    if (centerPositions.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(centerPositions, 3));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, worksMaterials.laneCenter);
      mesh.userData = { bulkLayer: 'centerMarking', visualEstimate: true };
      group.add(mesh);
    }
  }

  group.userData = {
    bulkRoadWorks: true,
    physical: false,
    collision: false,
    sourceCenterlinesUnchanged: true,
    stats: summary,
  };
  return group;
}

// Shared cross-sections replace independent per-edge rectangles. The same rings
// drive the surface, slab, parapets and skirts, preventing cracks at curved ramps.
export function bridgeSurfaceFrames(points, widthM = 0) {
  if (points.length >= 4 && Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) < 1e-6 &&
      Math.abs((points[0][2] || 0) - (points.at(-1)[2] || 0)) < 1e-6) {
    // Skip duplicate seam samples when looking for the preceding/following ray.
    const last = points.length - 1;
    let before = last - 1, after = 1;
    while (before > 0 && Math.hypot(points[before][0] - points[0][0], points[before][1] - points[0][1]) < 1e-6) before--;
    while (after < last && Math.hypot(points[after][0] - points[0][0], points[after][1] - points[0][1]) < 1e-6) after++;
    if (before > 0 && after < last) {
      const padded = [points[before], ...points, points[after]];
      // Evaluate as an open padded path; degenerate rings may have equal
      // padding endpoints, so do not recurse through closed-loop detection.
      const frames = openSurfaceFrames(padded, widthM).slice(1, -1);
      for (let i = 0; i < after; i++) frames[i] = { ...frames[0] };
      for (let i = before + 1; i <= last; i++) frames[i] = { ...frames[0] };
      return frames;
    }
  }
  return openSurfaceFrames(points, widthM);
}

function openSurfaceFrames(points, widthM) {
  const directions = [];
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[i - 1][0], dy = points[i][1] - points[i - 1][1];
    const len = Math.hypot(dx, dy);
    directions.push(len > 1e-6 ? { x: dx / len, y: dy / len, len } : null);
  }
  return points.map((p, i) => {
    // Duplicate XY samples retain their original heights but share a frame.
    let before = i - 1, after = i;
    while (before >= 0 && !directions[before]) before--;
    while (after < directions.length && !directions[after]) after++;
    const a = directions[before], b = directions[after];
    if (!a && !b) return { nx: 0, ny: 1 };
    if (!a || !b) { const d = a || b; return { nx: -d.y, ny: d.x }; }
    const x = a.x + b.x, y = a.y + b.y, len = Math.hypot(x, y);
    // Reversals have no well-defined road cross-section; do not grow a spike.
    if (len < 1e-5 || a.x * b.x + a.y * b.y < -0.5) return { nx: -b.y, ny: b.x, split: true };
    const nx = -y / len, ny = x / len;
    let scale = Math.min(2, 1 / Math.max(0.001, nx * -b.y + ny * b.x));
    // Narrow only pathological short/sharp corners instead of letting an inner
    // edge reverse station order. Normal roads keep their source width.
    for (const d of [a, b]) {
      const reach = Math.abs(nx * d.x + ny * d.y) * widthM * 0.5;
      if (reach > 1e-8) scale = Math.min(scale, d.len * 0.45 / reach);
    }
    return { nx: nx * scale, ny: ny * scale };
  });
}

// Only unambiguous, equal-width, source-node-connected bridge chains may share
// an endpoint ring. Never snap nearby carriageways or bridge/ground crossings.
export function buildBridgeSurfaceFrames(records) {
  const frames = new Map(), nodes = new Map();
  for (const b of records) {
    frames.set(b.sourceId, bridgeSurfaceFrames(b.localPoints, b.widthM));
    if (!Array.isArray(b.nodeIds) || b.nodeIds.length < 2) continue;
    for (const end of [0, 1]) {
      if (end ? b.rampOut : b.rampIn) continue;
      const id = b.nodeIds[end ? b.nodeIds.length - 1 : 0];
      if (!Number.isSafeInteger(id) || id <= 0) continue;
      const i = end ? b.localPoints.length - 1 : 0, p = b.localPoints[i];
      const entry = { b, end, i, p, x: b.anchorXY[0] + p[0], y: b.anchorXY[1] + p[1] };
      if (!nodes.has(id)) nodes.set(id, []);
      nodes.get(id).push(entry);
    }
  }
  for (const ends of nodes.values()) {
    if (ends.length !== 2) continue;
    const [a, b] = ends;
    if (a.b.sourceId === b.b.sourceId || a.b.isPath !== b.b.isPath || a.b.layer !== b.b.layer ||
        Math.abs(a.b.widthM - b.b.widthM) > 0.001 || Math.abs(a.p[2] - b.p[2]) > 0.001 ||
        Math.hypot(a.x - b.x, a.y - b.y) > 0.002) continue;
    const fa = frames.get(a.b.sourceId)[a.i], fb = frames.get(b.b.sourceId)[b.i];
    // Outward rays must form a through connection, not a fork or hairpin.
    const sa = a.end ? 1 : -1, sb = b.end ? -1 : 1;
    const na = { x: fa.nx * sa, y: fa.ny * sa }, nb = { x: fb.nx * sb, y: fb.ny * sb };
    if (na.x * nb.x + na.y * nb.y < 0.5) continue;
    const v = bridgeSurfaceFrames([[-na.y, na.x, 0], [0, 0, 0], [nb.y, -nb.x, 0]])[1];
    const endpointLength = e => {
      const pts = e.b.localPoints, p = e.p;
      for (let j = e.end ? pts.length - 2 : 1; j >= 0 && j < pts.length; j += e.end ? -1 : 1) {
        const length = Math.hypot(pts[j][0] - p[0], pts[j][1] - p[1]);
        if (length > 1e-6) return length;
      }
      return 0;
    };
    const reach = Math.abs(v.nx * na.y - v.ny * na.x) * a.b.widthM * 0.5;
    if (reach > 0.45 * Math.min(endpointLength(a), endpointLength(b))) continue;
    frames.get(a.b.sourceId)[a.i] = { nx: v.nx * sa, ny: v.ny * sa };
    frames.get(b.b.sourceId)[b.i] = { nx: v.nx * sb, ny: v.ny * sb };
  }
  return frames;
}

function pushSweptPrism(positions, normals, p0, p1, f0, f1, top, bottom, lo, hi) {
  const at = (p, f, w, z) => [p[0] + f.nx * w, p[2] + z, -(p[1] + f.ny * w)];
  const a = at(p0, f0, lo, top), b = at(p1, f1, lo, top);
  const c = at(p1, f1, hi, top), d = at(p0, f0, hi, top);
  const e = at(p0, f0, lo, bottom), f = at(p1, f1, lo, bottom);
  const g = at(p1, f1, hi, bottom), h = at(p0, f0, hi, bottom);
  pushQuad3D(positions, normals, a, b, c, d);
  pushQuad3D(positions, normals, f, e, h, g);
  pushQuad3D(positions, normals, h, g, c, d);
  pushQuad3D(positions, normals, f, e, a, b);
}

// Layer 4: Construct 3D estimated bridge/flyover deck, box-girder slab, parapets, skirts & piers.
export function buildElevatedBridgeGroup(THREE, bridge, obstacleGuard, roadMaterialsByKey, worksMaterials, { laneMarkings = true, surfaceFrames = null } = {}) {
  const group = new THREE.Group();
  const [ax, ay] = bridge.anchorXY;
  group.position.set(ax, 0, -ay);

  const pts = bridge.localPoints;
  const frames = surfaceFrames || bridgeSurfaceFrames(pts, bridge.widthM);
  const w = bridge.widthM;
  const half = w * 0.5;
  const slabThick = bridge.isPath ? 0.34 : 0.58;
  const parapetW = bridge.isPath ? 0.14 : 0.24;
  const parapetH = bridge.isPath ? 0.95 : 0.76;

  const deckPositions = [], deckEdges = [];
  const concPositions = [], concNormals = [];
  const skirtPositions = [], skirtNormals = [];
  const whiteMarks = [], centerMarks = [];

  const segs = [];
  let totalLen = 0;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1], p1 = pts[i];
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    // A hairpin/reversal is not a through cross-section. Retain independent
    // source-edge ends there rather than introducing twisted/upside-down faces.
    const f0 = frames[i - 1].split ? { nx, ny } : frames[i - 1];
    const f1 = frames[i].split ? { nx, ny } : frames[i];
    segs.push({ p0, p1, f0, f1, s0: totalLen, s1: totalLen + len, len, ux, uy, nx, ny });
    totalLen += len;

    // 1. Carriageway surface ribbon
    const v0 = [p0[0] - f0.nx * half, p0[2], -(p0[1] - f0.ny * half)];
    const v1 = [p1[0] - f1.nx * half, p1[2], -(p1[1] - f1.ny * half)];
    const v2 = [p1[0] + f1.nx * half, p1[2], -(p1[1] + f1.ny * half)];
    const v3 = [p0[0] + f0.nx * half, p0[2], -(p0[1] + f0.ny * half)];
    deckPositions.push(...v0, ...v1, ...v2, ...v0, ...v2, ...v3);
    deckEdges.push(-1, -1, 1, -1, 1, 1);

    // 2. Box-girder underside slab + side fascias
    const slabHalf = half + parapetW;
    pushSweptPrism(concPositions, concNormals, p0, p1, f0, f1,
      -0.015, -slabThick, -slabHalf, slabHalf);

    // 3. Left & right continuous raised parapet walls
    for (const side of [-1, 1]) {
      const w0 = side === 1 ? half : -(half + parapetW);
      const w1 = side === 1 ? half + parapetW : -half;
      pushSweptPrism(concPositions, concNormals, p0, p1, f0, f1,
        parapetH, -0.02, w0, w1);
    }
  }

  // 4. Approach embankment skirts on outer ramps (where soffit is within 2.4 m of ground)
  const rampLen = bridge.rampLenM || 0;
  if (rampLen > 1.5 && !bridge.isPath) {
    for (const seg of segs) {
      const inEntryRamp = bridge.rampIn && seg.s0 < Math.min(rampLen * 0.45, 28);
      const inExitRamp = bridge.rampOut && seg.s1 > totalLen - Math.min(rampLen * 0.45, 28);
      if (!inEntryRamp && !inExitRamp) continue;
      const soffit0 = Math.max(0.02, seg.p0[2] - slabThick);
      const soffit1 = Math.max(0.02, seg.p1[2] - slabThick);
      if (Math.max(soffit0, soffit1) > 3.2) continue;
      const topHalf = half + parapetW * 0.8;
      const botHalf0 = topHalf + soffit0 * 0.35;
      const botHalf1 = topHalf + soffit1 * 0.35;
      // Left skirt (+n)
      pushQuad3D(
        skirtPositions, skirtNormals,
        [seg.p0[0] + seg.f0.nx * botHalf0, -0.04, -(seg.p0[1] + seg.f0.ny * botHalf0)],
        [seg.p1[0] + seg.f1.nx * botHalf1, -0.04, -(seg.p1[1] + seg.f1.ny * botHalf1)],
        [seg.p1[0] + seg.f1.nx * topHalf, soffit1, -(seg.p1[1] + seg.f1.ny * topHalf)],
        [seg.p0[0] + seg.f0.nx * topHalf, soffit0, -(seg.p0[1] + seg.f0.ny * topHalf)]
      );
      // Right skirt (-n)
      pushQuad3D(
        skirtPositions, skirtNormals,
        [seg.p1[0] - seg.f1.nx * botHalf1, -0.04, -(seg.p1[1] - seg.f1.ny * botHalf1)],
        [seg.p0[0] - seg.f0.nx * botHalf0, -0.04, -(seg.p0[1] - seg.f0.ny * botHalf0)],
        [seg.p0[0] - seg.f0.nx * topHalf, soffit0, -(seg.p0[1] - seg.f0.ny * topHalf)],
        [seg.p1[0] - seg.f1.nx * topHalf, soffit1, -(seg.p1[1] - seg.f1.ny * topHalf)]
      );
    }
  }

  // Helper to sample bridge centerline at arc-length s
  const sampleBridgeAt = s => {
    if (!segs.length) return null;
    let seg = segs[segs.length - 1];
    for (let i = 0; i < segs.length; i++) {
      if (segs[i].s1 >= s - 1e-6) { seg = segs[i]; break; }
    }
    const t = Math.max(0, Math.min(1, (s - seg.s0) / seg.len));
    return {
      x: seg.p0[0] + (seg.p1[0] - seg.p0[0]) * t,
      y: seg.p0[1] + (seg.p1[1] - seg.p0[1]) * t,
      z: seg.p0[2] + (seg.p1[2] - seg.p0[2]) * t,
      ux: seg.ux, uy: seg.uy,
      nx: seg.f0.nx + (seg.f1.nx - seg.f0.nx) * t,
      ny: seg.f0.ny + (seg.f1.ny - seg.f0.ny) * t,
    };
  };

  // 5. Clearance-checked ~55 m piers + crosshead pier caps
  let piers = 0, skippedPiers = 0;
  const sStart = bridge.rampIn ? Math.min(totalLen * 0.35, Math.max(12, rampLen * 0.45)) : 14;
  const sEnd = bridge.rampOut ? Math.max(totalLen * 0.65, totalLen - Math.max(12, rampLen * 0.45)) : totalLen - 14;
  const elevatedSpan = sEnd - sStart;
  if (elevatedSpan >= 18) {
    const spacing = bridge.isPath ? 36 : 55;
    const nPiers = Math.max(1, Math.round(elevatedSpan / spacing));
    for (let k = 0; k <= nPiers; k++) {
      const s = nPiers === 0 ? (sStart + sEnd) * 0.5 : sStart + (elevatedSpan * k) / nPiers;
      const sample = sampleBridgeAt(s);
      if (!sample) continue;
      const soffitY = sample.z - slabThick;
      if (soffitY < 2.1) continue;
      const wx = ax + sample.x, wy = ay + sample.y;
      const colRadius = bridge.isPath ? 0.35 : 0.62;
      if (obstacleGuard && !obstacleGuard.pierAllowed(wx, wy, colRadius)) {
        skippedPiers++;
        continue;
      }
      const capH = bridge.isPath ? 0.32 : 0.52;
      const colTop = Math.max(0.4, soffitY - capH);
      pushOctagonColumn(concPositions, concNormals, sample.x, sample.y, -0.08, colTop, colRadius * 1.12, colRadius);
      // Crosshead cap beam aligned across deck width
      const capLenAlong = bridge.isPath ? 0.7 : 1.35;
      const capHalfW = half + 0.15;
      pushPrism3D(
        concPositions, concNormals,
        sample.x - sample.ux * capLenAlong * 0.5, sample.y - sample.uy * capLenAlong * 0.5, soffitY, colTop,
        sample.x + sample.ux * capLenAlong * 0.5, sample.y + sample.uy * capLenAlong * 0.5, soffitY, colTop,
        sample.nx, sample.ny, -capHalfW, capHalfW
      );
      piers++;
    }
  }

  // 6. Source-tagged multi-lane markings on elevated bridge deck
  if (laneMarkings && !bridge.isPath && Number.isInteger(bridge.lanes) && bridge.lanes >= 2 && w >= bridge.lanes * 2.1 && totalLen >= 12) {
    const lanes = bridge.lanes;
    for (let k = 1; k < lanes; k++) {
      const lateral = -half + (k * w) / lanes;
      const isCenter = !bridge.oneway && lanes % 2 === 0 && k === lanes / 2;
      const dashLen = isCenter ? 4.5 : 3.0;
      const period = isCenter ? 7.0 : 8.0;
      const out = isCenter ? centerMarks : whiteMarks;
      for (let s = 3.0; s + dashLen <= totalLen - 3.0; s += period) {
        const cuts = [s, ...segs.filter(seg => seg.s1 > s + 1e-6 && seg.s1 < s + dashLen - 1e-6).map(seg => seg.s1), s + dashLen];
        for (let part = 1; part < cuts.length; part++) {
          const pA = sampleBridgeAt(cuts[part - 1]), pB = sampleBridgeAt(cuts[part]);
          if (!pA || !pB) continue;
          const wLo = lateral - 0.06, wHi = lateral + 0.06;
          const v0 = [pA.x + pA.nx * wLo, pA.z + 0.015, -(pA.y + pA.ny * wLo)];
          const v1 = [pB.x + pB.nx * wLo, pB.z + 0.015, -(pB.y + pB.ny * wLo)];
          const v2 = [pB.x + pB.nx * wHi, pB.z + 0.015, -(pB.y + pB.ny * wHi)];
          const v3 = [pA.x + pA.nx * wHi, pA.z + 0.015, -(pA.y + pA.ny * wHi)];
          out.push(...v0, ...v1, ...v2, ...v0, ...v2, ...v3);
        }
      }
    }
  }

  if (deckPositions.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(deckPositions, 3));
    g.setAttribute('sourceEdge', new THREE.Float32BufferAttribute(deckEdges, 1));
    g.computeVertexNormals();
    const key = materialKey(bridge);
    const mesh = new THREE.Mesh(g, roadMaterialsByKey[key] || roadMaterialsByKey.asphalt);
    mesh.userData = { bulkLayer: 'bridgeDeck', sourceId: bridge.sourceId, heightStatus: 'estimate' };
    group.add(mesh);
  }
  if (concPositions.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(concPositions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(concNormals, 3));
    const mesh = new THREE.Mesh(g, worksMaterials.bridgeConcrete);
    mesh.userData = { bulkLayer: 'bridgeStructure', sourceId: bridge.sourceId, heightStatus: 'estimate' };
    group.add(mesh);
  }
  if (skirtPositions.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(skirtNormals, 3));
    const mesh = new THREE.Mesh(g, worksMaterials.retaining);
    mesh.userData = { bulkLayer: 'bridgeSkirt', sourceId: bridge.sourceId, heightStatus: 'estimate' };
    group.add(mesh);
  }
  if (whiteMarks.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(whiteMarks, 3));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, worksMaterials.laneWhite));
  }
  if (centerMarks.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(centerMarks, 3));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, worksMaterials.laneCenter));
  }

  group.userData = {
    estimatedBridge: true,
    surfaceContinuity: 'shared-cross-sections',
    deferredSurfaceJoins: frames.filter(f => f.split).length,
    sourceId: bridge.sourceId,
    heightStatus: 'estimate',
    method: bridge.method,
    confidence: bridge.confidence,
    deckHeightM: bridge.deckHeightM,
    piers,
    skippedPiers,
    collision: false,
  };
  return group;
}

export function elevatedBridgeMatches(records, query = '', limit = 80) {
  const q = query.trim().toLocaleLowerCase();
  const matches = [];
  let total = 0;
  for (const r of records || []) {
    const hay = `${r.name || ''} ${r.sourceId} ${r.highway} ${r.bridge || ''} ${r.crossedFeature || ''}`.toLocaleLowerCase();
    if (hay.includes(q)) {
      total++;
      if (matches.length < limit) matches.push(r);
    }
  }
  return { matches, total };
}

export function disposeRoadWorksGroup(group) {
  if (!group) return;
  group.removeFromParent();
  group.traverse(o => {
    if (o.geometry) o.geometry.dispose();
  });
}
