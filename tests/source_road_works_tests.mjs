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

const meshesBeforeDispose = tileWorks.children.length + bridgeGroup.children.length;
disposeRoadWorksGroup(tileWorks);
disposeRoadWorksGroup(bridgeGroup);
assert.equal(disposedGeometries, meshesBeforeDispose, 'disposeRoadWorksGroup disposes every child geometry cleanly');
worksMaterials.dispose();

console.log('PASS source_road_works: shared-node junction fills, kerbs/shoulders, source lane markings, 6-city validation, 3D bridge decks, clearance-checked piers, and leak-free disposal.');
