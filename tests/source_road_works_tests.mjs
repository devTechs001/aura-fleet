import assert from 'node:assert/strict';
import {
  buildJunctionFills,
  buildShouldersAndKerbs,
  buildSourceLaneMarkings,
  validateRoadWorksIndex,
  createLoadedObstacleGuard,
  createRoadWorksMaterials,
  makeTileRoadWorks,
  buildElevatedBridgeGroup,
  bridgeSurfaceFrames,
  buildBridgeSurfaceFrames,
  elevatedBridgeMatches,
  disposeRoadWorksGroup,
} from '../tools/source_road_works.mjs';
import { ROAD_MATERIALS } from '../tools/source_city_materials.mjs';

function assertUpwardNormals(positions, label) {
  assert.ok(positions.length >= 9 && positions.length % 9 === 0, `${label}: expected non-empty triangle soup`);
  for (let i = 0; i < positions.length; i += 9) {
    const ux = positions[i + 3] - positions[i], uy = positions[i + 4] - positions[i + 1], uz = positions[i + 5] - positions[i + 2];
    const vx = positions[i + 6] - positions[i], vy = positions[i + 7] - positions[i + 1], vz = positions[i + 8] - positions[i + 2];
    const ny = uz * vx - ux * vz;
    assert.ok(ny > 1e-7, `${label}: expected upward triangle normal.y > 0, got ${ny}`);
  }
}

// 1. Layer 1: Shared-node junction fills (T-junction adds outer reflex wedge + inner curb fillets)
const tJunctionTile = {
  id: 'x0_y0',
  buildings: [],
  details: [],
  roads: [
    // East-West arterial through shared node 2 at (50, 50)
    { sourceId: 'way/1', nodeIds: [1, 2, 3], points: [[0, 50], [50, 50], [100, 50]], highway: 'primary', surface: 'asphalt', widthM: 10 },
    // South stem meeting shared node 2 at 90 degrees
    { sourceId: 'way/2', nodeIds: [4, 2], points: [[50, 0], [50, 50]], highway: 'secondary', surface: 'asphalt', widthM: 8 },
  ],
};
const beforeTile = JSON.stringify(tJunctionTile);
const jf = buildJunctionFills(tJunctionTile);
assert.equal(JSON.stringify(tJunctionTile), beforeTile, 'buildJunctionFills must never mutate source tile');
assert.equal(jf.stats.sharedNodes, 1);
assert.equal(jf.stats.addedJunctions, 1);
assert.ok(jf.stats.addedWedges >= 0); // 180 deg straight side has zero outer bulge!
assert.equal(jf.stats.addedWedges, 0, '180 deg straight outer side of T-junction must not bulge');
assert.equal(jf.stats.addedFillets, 2, 'Two 90 deg corners of T-junction get inner bellmouth fillets');
assertUpwardNormals(jf.buckets.asphalt.positions, 'T-junction fillets');

// Angled Y-junction (outer reflex angle > 180 deg) adds outer wedge fan + inner fillet
const yJunctionTile = {
  id: 'x0_y0',
  buildings: [],
  details: [],
  roads: [
    { sourceId: 'way/10', nodeIds: [1, 2], points: [[10, 40], [50, 50]], highway: 'primary', surface: 'asphalt', widthM: 9 },
    { sourceId: 'way/11', nodeIds: [2, 3], points: [[50, 50], [90, 40]], highway: 'primary', surface: 'asphalt', widthM: 9 },
  ],
};
const yf = buildJunctionFills(yJunctionTile);
assert.equal(yf.stats.addedJunctions, 1);
assert.ok(yf.stats.addedWedges >= 1, 'Angled shared-node join fills outer reflex wedge');
assertUpwardNormals(yf.buckets.asphalt.positions, 'Y-junction outer wedge');

// Unshared crossing (bridge/skew without shared nodeId) must NEVER invent a junction fill
const unsharedCrossing = {
  id: 'x0_y0',
  buildings: [],
  details: [],
  roads: [
    { sourceId: 'way/20', nodeIds: [1, 2], points: [[0, 50], [100, 50]], highway: 'primary', surface: 'asphalt', widthM: 10 },
    { sourceId: 'way/21', nodeIds: [3, 4], points: [[50, 0], [50, 100]], highway: 'secondary', surface: 'asphalt', widthM: 8 },
  ],
};
assert.equal(buildJunctionFills(unsharedCrossing).stats.addedTriangles, 0);

// Obstacle guard suppresses junction fills overlapping a building footprint
const blockedJunction = structuredClone(yJunctionTile);
blockedJunction.buildings.push({ footprint: [[44, 48], [56, 48], [56, 60], [44, 60]], heightM: 12 });
const bjf = buildJunctionFills(blockedJunction);
assert.ok(bjf.stats.skippedObstacle >= 1);

// 2. Layer 2: Shoulders & raised concrete kerbs, trimmed at shared-node junctions
const sk = buildShouldersAndKerbs(tJunctionTile);
assert.ok(sk.stats.kerbSegments >= 4, 'Urban roads receive left/right concrete kerbs');
assert.ok(sk.stats.shoulderSegments >= 2, 'Primary arterial also receives outer shoulders');
assert.ok(sk.stats.trimmedAtJunctions >= 3, 'Kerbs and shoulders trim back from shared-node junction');
assert.equal(sk.kerbPositions.length, sk.kerbNormals.length);
assertUpwardNormals(sk.shoulderPositions, 'Shoulder strips');

// Unpaved track gets gravel shoulders without urban concrete kerbs
const trackTile = {
  id: 'x0_y0',
  buildings: [],
  details: [],
  roads: [{ sourceId: 'way/30', nodeIds: [1, 2], points: [[0, 0], [40, 0]], highway: 'track', surface: 'gravel', widthM: 4 }],
};
const trackSk = buildShouldersAndKerbs(trackTile);
assert.equal(trackSk.stats.kerbSegments, 0);
assert.equal(trackSk.stats.shoulderSegments, 2);

// 3. Layer 3: Source-tagged lane markings (strictly lanes=* >= 2; zero guessed lanes)
const laneTile = {
  id: 'x0_y0',
  buildings: [],
  details: [],
  roads: [
    { sourceId: 'way/100', nodeIds: [1, 2], points: [[0, 0], [80, 0]], highway: 'primary', surface: 'asphalt', widthM: 14 },
    { sourceId: 'way/101', nodeIds: [3, 4], points: [[0, 30], [80, 30]], highway: 'residential', surface: 'asphalt', widthM: 7 },
  ],
};
const lm = buildSourceLaneMarkings(laneTile, { 'way/100': [4, 0] });
assert.equal(lm.stats.markedWays, 1);
assert.equal(lm.stats.untaggedSkipped, 1, 'Untagged residential road must never get invented lane paint');
assert.ok(lm.whitePositions.length > 0, '4-lane road gets outer lane divider dashes');
assert.ok(lm.centerPositions.length > 0, 'Bidirectional 4-lane road gets centreline dashes');
assertUpwardNormals(lm.whitePositions, 'White lane dashes');
assertUpwardNormals(lm.centerPositions, 'Centreline dashes');

// 4. Schema & provenance validation across all 6 source cities
for (const city of ['nairobi', 'nakuru', 'eldoret', 'kisumu', 'kakamega', 'mombasa']) {
  const receiptId = city === 'nairobi' ? 'nairobi-upload-xml' : city === 'mombasa' ? 'mombasa-mirror-xml' : `${city}-bbbike-xml`;
  const receipt = { id: receiptId, commit: 'abc123', compressedSha256: 'gzhash', xmlSha256: 'xmlhash' };
  const manifest = { city: { id: city }, sourceReceipt: receipt };
  const valid = {
    schemaVersion: 1,
    kind: 'source-city-road-works',
    city,
    manifestSha256: 'manifest-sha',
    sourceReceipt: receipt,
    navigationReady: false,
    constructionReady: false,
    counts: { laneTaggedWays: 1, elevatedBridgeWays: 1 },
    laneTags: { 'way/100': [4, 1] },
    elevatedBridges: [
      {
        sourceId: 'way/200',
        name: 'Test Flyover',
        highway: 'trunk',
        surface: 'asphalt',
        bridge: 'yes',
        layer: '1',
        widthM: 11,
        widthStatus: 'inferred-visual-width',
        lanes: 2,
        oneway: true,
        isPath: false,
        anchorNodeId: 10,
        latLon: [-1.28, 36.82],
        anchorXY: [100, 200],
        grids: [[0, 0]],
        lengthM: 160,
        deckHeightM: 6.2,
        effectiveDeckHeightM: 6.2,
        rampLenM: 62,
        rampIn: true,
        rampOut: true,
        crossedFeature: 'road',
        heightStatus: 'estimate',
        method: 'clearance-checked-crossing-road',
        confidence: 'medium',
        collision: false,
        nodeIds: [10, 11],
        localPoints: [[0, 0, 0], [40, 0, 4.2], [80, 0, 6.2], [120, 0, 4.2], [160, 0, 0]],
      },
    ],
    turnRestrictions: [
      {
        sourceId: 'relation/900',
        fromWayId: 'way/100',
        viaNodeId: 10,
        toWayId: 'way/200',
        restriction: 'no_right_turn',
      },
    ],
    counts: {
      laneTaggedWays: 1,
      elevatedBridgeWays: 1,
      turnRestrictions: 1,
    },
  };
  assert.equal(validateRoadWorksIndex(valid, manifest, 'manifest-sha'), valid);

  for (const mutate of [
    d => { d.manifestSha256 = 'wrong'; },
    d => { d.sourceReceipt.xmlSha256 = 'tampered'; },
    d => { d.navigationReady = true; },
    d => { d.laneTags['way/100'] = [1, 0]; },
    d => { d.elevatedBridges[0].heightStatus = 'surveyed'; },
    d => { d.elevatedBridges[0].collision = true; },
    d => { d.elevatedBridges[0].deckHeightM = 99; },
    d => { d.turnRestrictions[0].restriction = 'invented_turn'; },
    d => { d.counts.turnRestrictions = 99; },
  ]) {
    const broken = structuredClone(valid);
    mutate(broken);
    assert.throws(() => validateRoadWorksIndex(broken, manifest, 'manifest-sha'));
  }
}

// 5. Layer 4: 3D bridge deck, box girder, parapets, skirts, clearance-checked piers & disposal (CI mock THREE)
let disposedGeometries = 0;
class MockGroup {
  constructor() {
    this.children = [];
    this.userData = {};
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  }
  add(...objs) { for (const o of objs) { o.parent = this; this.children.push(o); } }
  removeFromParent() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }
  traverse(fn) { fn(this); for (const c of this.children) c.traverse ? c.traverse(fn) : fn(c); }
}
class MockGeometry {
  setAttribute(k, v) { this[k] = v; }
  computeVertexNormals() {}
  dispose() { disposedGeometries++; }
}
class MockMesh {
  constructor(g, m) { this.geometry = g; this.material = m; this.userData = {}; }
  traverse(fn) { fn(this); }
}
class MockMaterial {
  constructor(opts = {}) { Object.assign(this, opts); this.userData = {}; }
  dispose() {}
}
class MockColor { constructor(c) { this.c = c; } multiplyScalar() { return this; } }
const MockTHREE = {
  Group: MockGroup,
  BufferGeometry: MockGeometry,
  Float32BufferAttribute: class { constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; } },
  Mesh: MockMesh,
  MeshStandardMaterial: MockMaterial,
  MeshBasicMaterial: MockMaterial,
  Color: MockColor,
};

const roadMaterialsByKey = Object.fromEntries(Object.keys(ROAD_MATERIALS).map(k => [k, new MockMaterial({ key: k })]));
const worksMaterials = createRoadWorksMaterials(MockTHREE);

const tileWorks = makeTileRoadWorks(
  MockTHREE,
  tJunctionTile,
  { junctionFills: true, shouldersKerbs: true, laneMarkings: true },
  roadMaterialsByKey,
  worksMaterials,
  { 'way/1': [2, 0] }
);
assert.equal(tileWorks.userData.collision, false);
assert.equal(tileWorks.userData.stats.junctions, 1);
assert.ok(tileWorks.userData.stats.kerbSegments > 0);
assert.ok(tileWorks.userData.stats.dashCount > 0);

// Under-road crossing directly at world x = 180 (local x = 80 on bridge anchored at x = 100)
const loadedEntries = [
  {
    group: { position: { x: 0, y: 0, z: 0 }, scale: { x: 1 } },
    data: {
      roads: [{ sourceId: 'way/99', points: [[180, 150], [180, 250]], widthM: 12 }],
      buildings: [],
      details: [],
    },
  },
];
const guard = createLoadedObstacleGuard(loadedEntries);
assert.equal(guard.pierAllowed(180, 200, 0.62), false, 'Pier directly on crossing under-road must be blocked');
assert.equal(guard.pierAllowed(145, 200, 0.62), true, 'Pier clear of crossing under-road is allowed');

const bridgeSample = {
  sourceId: 'way/200',
  name: 'Uhuru Flyover',
  highway: 'trunk',
  surface: 'asphalt',
  bridge: 'viaduct',
  layer: '1',
  widthM: 11,
  widthStatus: 'inferred-visual-width',
  lanes: 2,
  oneway: false,
  isPath: false,
  anchorNodeId: 10,
  latLon: [-1.28, 36.82],
  anchorXY: [100, 200],
  grids: [[0, 0]],
  lengthM: 160,
  deckHeightM: 6.2,
  effectiveDeckHeightM: 6.2,
  rampLenM: 50,
  rampIn: true,
  rampOut: true,
  crossedFeature: 'road',
  heightStatus: 'estimate',
  method: 'clearance-checked-crossing-road',
  confidence: 'medium',
  collision: false,
  nodeIds: [10, 11],
  localPoints: [[0, 0, 0], [25, 0, 3.1], [50, 0, 6.2], [80, 0, 6.2], [110, 0, 6.2], [135, 0, 3.1], [160, 0, 0]],
};

const bridgeGroup = buildElevatedBridgeGroup(MockTHREE, bridgeSample, guard, roadMaterialsByKey, worksMaterials);
assert.equal(bridgeGroup.userData.estimatedBridge, true);
assert.equal(bridgeGroup.userData.heightStatus, 'estimate');
assert.equal(bridgeGroup.userData.collision, false);
assert.ok(bridgeGroup.userData.piers >= 1, 'Clear pier stations build support columns + crosshead caps');
assert.ok(bridgeGroup.userData.skippedPiers >= 1, 'Pier station colliding with under-road at x=180 is skipped');
assert.ok(bridgeGroup.children.some(c => c.userData.bulkLayer === 'bridgeDeck'));
assert.ok(bridgeGroup.children.some(c => c.userData.bulkLayer === 'bridgeStructure'));
assert.ok(bridgeGroup.children.some(c => c.userData.bulkLayer === 'bridgeSkirt'));

assert.equal(elevatedBridgeMatches([bridgeSample], 'uhuru').total, 1);
assert.equal(elevatedBridgeMatches([bridgeSample], 'way/200').total, 1);
assert.equal(elevatedBridgeMatches([bridgeSample], 'nonexistent').total, 0);

// 6. Continuous deck cross-sections, including curved/sloping ramps and chains.
const curved = { ...bridgeSample, localPoints: [[0, 0, .03], [30, 0, 3], [55, 20, 6], [80, 45, .03]] };
const originalCurve = JSON.stringify(curved);
const curvedGroup = buildElevatedBridgeGroup(MockTHREE, curved, null, roadMaterialsByKey, worksMaterials);
const deck = curvedGroup.children.find(c => c.userData.bulkLayer === 'bridgeDeck').geometry.position.array;
assertUpwardNormals(deck, 'Curved continuous bridge deck');
const vertex = (buffer, i) => Array.from(buffer).slice(i * 3, i * 3 + 3);
for (let seg = 0; seg < curved.localPoints.length - 2; seg++) {
  assert.deepEqual(vertex(deck, seg * 6 + 1), vertex(deck, (seg + 1) * 6), 'Negative deck edges meet exactly');
  assert.deepEqual(vertex(deck, seg * 6 + 2), vertex(deck, (seg + 1) * 6 + 5), 'Positive deck edges meet exactly');
}
const concrete = curvedGroup.children.find(c => c.userData.bulkLayer === 'bridgeStructure').geometry.position.array;
for (let seg = 0; seg < curved.localPoints.length - 2; seg++) {
  for (let part = 0; part < 3; part++) {
    const a = seg * 72 + part * 24, b = (seg + 1) * 72 + part * 24;
    assert.deepEqual(vertex(concrete, a + 1), vertex(concrete, b), 'Slab/parapet negative edges share the deck joint plane');
    assert.deepEqual(vertex(concrete, a + 2), vertex(concrete, b + 5), 'Slab/parapet positive edges share the deck joint plane');
  }
}
assert.equal(JSON.stringify(curved), originalCurve);
const shortPoints = [[0, 0, .03], [.1, 0, .04], [.2, .2, .05], [1, .5, .1]];
const shortGroup = buildElevatedBridgeGroup(MockTHREE, { ...curved, localPoints: shortPoints }, null, roadMaterialsByKey, worksMaterials);
assertUpwardNormals(shortGroup.children.find(c => c.userData.bulkLayer === 'bridgeDeck').geometry.position.array, 'Short sharp corner fallback');
for (const points of [shortPoints, [[0, 0, 0], [0, 0, 1], [20, 0, 3]], [[0, 0, 0], [10, 0, 1], [0, 0, 2]]]) {
  for (const f of bridgeSurfaceFrames(points, 10)) {
    assert.ok(Number.isFinite(f.nx) && Number.isFinite(f.ny));
    assert.ok(Math.hypot(f.nx, f.ny) <= 2.00001, 'No unbounded miter spikes');
  }
}
const reversal = buildElevatedBridgeGroup(MockTHREE, { ...curved, localPoints: [[0, 0, 1], [10, 0, 2], [0, 0, 3]] }, null, roadMaterialsByKey, worksMaterials);
assertUpwardNormals(reversal.children.find(c => c.userData.bulkLayer === 'bridgeDeck').geometry.position.array, 'Reversal keeps valid independent source-edge faces');
assert.equal(reversal.userData.deferredSurfaceJoins, 1);
disposeRoadWorksGroup(reversal);
const paintGroup = buildElevatedBridgeGroup(MockTHREE, { ...curved, lanes: 2, oneway: true, localPoints: [[0, 0, .03], [4, 0, 2], [4, 10, 4]] }, null, roadMaterialsByKey, worksMaterials);
const paint = paintGroup.children.find(c => c.material === worksMaterials.laneWhite).geometry.position.array;
assert.ok(Array.from({ length: paint.length / 3 }, (_, i) => vertex(paint, i)).some(v => Math.abs(v[1] - 2.015) < 1e-8), 'A dash crossing a profile station is split at the deck height, not shortcut through the ramp');
disposeRoadWorksGroup(paintGroup);
// Closed elevated source loops share their seam rings too; never bridge the
// middle of the loop with a fan. Different endpoint heights remain open.
const loopPoints = Array.from({ length: 16 }, (_, i) => [40 * Math.cos(i * Math.PI / 8), 40 * Math.sin(i * Math.PI / 8), 6]);
loopPoints.push([...loopPoints[0]]);
const loopGroup = buildElevatedBridgeGroup(MockTHREE, { ...curved, rampIn: false, rampOut: false, localPoints: loopPoints }, null, roadMaterialsByKey, worksMaterials);
const loopDeck = loopGroup.children.find(c => c.userData.bulkLayer === 'bridgeDeck').geometry.position.array;
assertUpwardNormals(loopDeck, 'Closed elevated loop');
assert.deepEqual(vertex(loopDeck, 15 * 6 + 1), vertex(loopDeck, 0), 'Elevated loop negative seam ring closes');
assert.deepEqual(vertex(loopDeck, 15 * 6 + 2), vertex(loopDeck, 5), 'Elevated loop positive seam ring closes');
const loopConcrete = loopGroup.children.find(c => c.userData.bulkLayer === 'bridgeStructure').geometry.position.array;
for (let part = 0; part < 3; part++) {
  assert.deepEqual(vertex(loopConcrete, 15 * 72 + part * 24 + 1), vertex(loopConcrete, part * 24), 'Slab and parapet seam rings close');
  assert.deepEqual(vertex(loopConcrete, 15 * 72 + part * 24 + 2), vertex(loopConcrete, part * 24 + 5));
}
disposeRoadWorksGroup(loopGroup);
const first = { ...curved, sourceId: 'way/501', widthM: 8, anchorXY: [100, 200], nodeIds: [1, 2], rampIn: true, rampOut: false, localPoints: [[-40, 0, .03], [0, 0, 6]] };
const second = { ...first, sourceId: 'way/502', anchorXY: [90, 195], nodeIds: [2, 3], rampIn: false, rampOut: true, localPoints: [[10, 5, 6], [50, 25, .03]] };
const chainBefore = JSON.stringify([first, second]);
const chain = buildBridgeSurfaceFrames([first, second]);
const af = chain.get(first.sourceId).at(-1), bf = chain.get(second.sourceId)[0];
assert.deepEqual(af, bf, 'Source-node-linked deck ends share the miter plane');
assert.ok(af.nx < 0 && af.ny > 0, 'Chain frame must preserve traversal direction');
for (const side of [-1, 1]) {
  const worldEdge = (b, p, f) => [b.anchorXY[0] + p[0] + side * f.nx * b.widthM / 2, p[2], b.anchorXY[1] + p[1] + side * f.ny * b.widthM / 2];
  assert.deepEqual(worldEdge(first, first.localPoints.at(-1), af), worldEdge(second, second.localPoints[0], bf));
}
const reversed = { ...second, nodeIds: [3, 2], localPoints: [...second.localPoints].reverse(), rampIn: true, rampOut: false };
const reverseFrames = buildBridgeSurfaceFrames([reversed, first]);
assert.ok(Math.abs(reverseFrames.get(reversed.sourceId).at(-1).nx + af.nx) < 1e-9);
assert.ok(Math.abs(reverseFrames.get(reversed.sourceId).at(-1).ny + af.ny) < 1e-9);
for (const other of [
  { ...second, nodeIds: [99, 3] }, // coordinate proximity alone never joins
  { ...second, widthM: 12 },
  { ...second, layer: 9 },
  { ...second, isPath: !second.isPath },
  { ...second, anchorXY: [90.1, 195] },
  { ...second, localPoints: [[10, 5, 6.1], [50, 25, .03]] },
  { ...second, rampIn: true },
]) {
  const unchanged = buildBridgeSurfaceFrames([first, other]);
  assert.deepEqual(unchanged.get(first.sourceId), bridgeSurfaceFrames(first.localPoints, first.widthM), 'Ambiguous or incompatible chain must not snap');
}
const fork = { ...second, sourceId: 'way/503' };
assert.deepEqual(buildBridgeSurfaceFrames([first, second, fork]).get(first.sourceId), bridgeSurfaceFrames(first.localPoints, first.widthM));
assert.equal(JSON.stringify([first, second]), chainBefore, 'Chain frame generation never rewrites source geometry');
assert.equal(tileWorks.children.find(c => c.userData.bulkLayer === 'junctionFill').material.polygonOffset, true);
assert.equal(roadMaterialsByKey.asphalt.polygonOffset, undefined, 'Original ribbon material is not changed');
for (const group of [curvedGroup, shortGroup]) disposeRoadWorksGroup(group);
// Only include the original tile/bridge groups in the pre-existing disposal assertion.
disposedGeometries = 0;

const meshesBeforeDispose = tileWorks.children.length + bridgeGroup.children.length;
disposeRoadWorksGroup(tileWorks);
disposeRoadWorksGroup(bridgeGroup);
assert.equal(disposedGeometries, meshesBeforeDispose, 'disposeRoadWorksGroup disposes every child geometry cleanly');
worksMaterials.dispose();

console.log('PASS source_road_works: shared-node junction fills, kerbs/shoulders, source lane markings, 6-city validation, 3D bridge decks, clearance-checked piers, and leak-free disposal.');
