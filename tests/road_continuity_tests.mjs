import assert from 'node:assert/strict';
import { bridgeSurfaceFrames, buildJunctionFills, buildShouldersAndKerbs } from '../tools/source_road_works.mjs';

const vertex = (p, i) => p.slice(i * 3, i * 3 + 3);
const close = (a, b, label) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-8, label));
const topUp = p => {
  for (let i = 0; i < p.length; i += 9) {
    const a = p.slice(i, i + 3), b = p.slice(i + 3, i + 6), c = p.slice(i + 6, i + 9);
    assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 1e-9, 'Top triangles face upward');
  }
};
const road = points => ({ sourceId: 'way/1', nodeIds: points.map((_, i) => i + 1), points, widthM: 8, highway: 'primary', surface: 'asphalt' });
const tile = r => ({ roads: [r], buildings: [], details: [] });

function assertKerbJoins(result, segments, closed) {
  assert.equal(result.stats.kerbSegments, segments * 2);
  for (let i = 0; i < segments; i++) {
    for (let side = 0; side < 2; side++) {
      const start = (i * 2 + side) * 54;
      const top = result.kerbPositions.slice(start, start + 18);
      topUp(top);
      if (!closed && i === segments - 1) continue;
      const next = (((i + 1) % segments) * 2 + side) * 54;
      const nextTop = result.kerbPositions.slice(next, next + 18);
      close(vertex(top, 1), vertex(nextTop, 0), 'Adjacent kerb inner/outer rings meet exactly');
      close(vertex(top, 2), vertex(nextTop, 5), 'Adjacent kerb inner/outer rings meet exactly');
    }
  }
  topUp(result.shoulderPositions);
  for (let i = 0; i < segments; i++) {
    if (!closed && i === segments - 1) continue;
    for (let side = 0; side < 2; side++) {
      const top = result.shoulderPositions.slice((i * 2 + side) * 18, (i * 2 + side + 1) * 18);
      const next = (((i + 1) % segments) * 2 + side) * 18;
      const nextTop = result.shoulderPositions.slice(next, next + 18);
      close(vertex(top, 1), vertex(nextTop, 0), 'Shoulder inner rings meet exactly');
      close(vertex(top, 2), vertex(nextTop, 5), 'Shoulder outer rings meet exactly');
    }
  }
}

// Ordinary corners previously had independent normals and visible wedge gaps.
for (const pts of [
  [[0, 0], [40, 0], [40, 40]],
  [[0, 0], [40, 0], [65, -25], [100, -25]],
  [[0, 0], [40, 0], [75, 8], [120, 0]],
]) {
  const t = tile(road(pts)), before = JSON.stringify(t);
  const result = buildShouldersAndKerbs(t);
  assert.equal(result.stats.trimmedAtJunctions, 0);
  assertKerbJoins(result, pts.length - 1, false);
  assert.equal(JSON.stringify(t), before, 'Source road points and IDs remain immutable');
}

// The obstacle guard must test the new swept corner footprint, not only the
// former straight-segment rectangles.
const blockedCorner = tile(road([[0, 0], [40, 0], [40, 40]]));
blockedCorner.buildings.push({ footprint: [[43.8, -4.5], [44.5, -4.5], [44.5, -3.8], [43.8, -3.8]] });
assert.ok(buildShouldersAndKerbs(blockedCorner).stats.skippedObstacle > 0);

// A source-closed ring is not a junction with itself. Preserve both annular
// edges; never fill the central island or trim a spurious mouth at the seam.
const points = Array.from({ length: 16 }, (_, i) => [40 * Math.cos(i * Math.PI / 8), 40 * Math.sin(i * Math.PI / 8)]);
points.push([...points[0]]);
const ring = road(points);
ring.nodeIds[ring.nodeIds.length - 1] = ring.nodeIds[0];
ring.junction = 'roundabout';
for (const r of [ring, { ...ring, points: [...points].reverse(), nodeIds: [...ring.nodeIds].reverse() }]) {
  const before = JSON.stringify(r);
  const result = buildShouldersAndKerbs(tile(r));
  assert.equal(result.stats.trimmedAtJunctions, 0, 'Closing source node alone never creates a junction');
  assert.equal(buildJunctionFills(tile(r)).stats.addedTriangles, 0, 'No centre/island fan for a lone roundabout');
  assertKerbJoins(result, 16, true);
  for (let i = 0; i < result.kerbPositions.length; i += 3) {
    assert.ok(Math.hypot(result.kerbPositions[i], result.kerbPositions[i + 2]) > 30, 'Kerbs stay outside the central island');
  }
  const frames = bridgeSurfaceFrames(r.points, 9.2);
  assert.deepEqual(frames[0], frames.at(-1), 'Closing surface ring uses exactly the same cross-section');
  assert.equal(JSON.stringify(r), before);
}

// A real source-node approach still opens both adjacent ring kerbs and the
// feeder kerbs. No proximity-based connection is invented on another layer.
const approach = { ...road([[40, 0], [80, 0]]), sourceId: 'way/2', nodeIds: [1, 99] };
const connected = { roads: [ring, approach], buildings: [], details: [] };
assert.equal(buildShouldersAndKerbs(connected).stats.trimmedAtJunctions, 3);
assert.ok(buildJunctionFills(connected).stats.sharedNodes === 1);
const unconnected = { ...connected, roads: [ring, { ...approach, nodeIds: [100, 99] }] };
assert.equal(buildShouldersAndKerbs(unconnected).stats.trimmedAtJunctions, 0);
assert.equal(buildJunctionFills(unconnected).stats.addedTriangles, 0);

// Duplicate stations and sharp/reversed rays must stay finite and bounded.
for (const pts of [
  [[0, 0], [0, 0], [20, 0], [20, 20], [0, 20], [0, 0], [0, 0]],
  [[0, 0], [0, 0], [0, 0], [0, 0]],
  [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]],
  [[0, 0], [20, 0], [0, 0]],
]) {
  const frames = bridgeSurfaceFrames(pts, 9.2);
  assert.equal(frames.length, pts.length);
  for (const f of frames) assert.ok(Number.isFinite(f.nx) && Number.isFinite(f.ny) && Math.hypot(f.nx, f.ny) <= 2.000001);
}
// A spiral ramp whose endpoints coincide in plan but not height is OPEN.
const spiral = [[0, 0, 0], [40, 0, 2], [40, 40, 4], [0, 40, 6], [0, 0, 8]];
assert.notDeepEqual(bridgeSurfaceFrames(spiral, 8)[0], bridgeSurfaceFrames(spiral, 8).at(-1));
console.log('PASS road continuity: corner rings, closed roundabouts/islands, approach mouths, duplicates, reversals and spiral flyovers');
