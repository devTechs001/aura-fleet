import assert from 'node:assert/strict';
import { validateRoadFurniture, furnitureDeferred, roadFurnitureBuffers, signPose, lampArmPose, makeRoadFurniture, createRoadFurnitureMaterials, disposeRoadFurniture } from '../tools/source_road_furniture.mjs';

const sign = { sourceId: 'node/1', anchorNodeId: 1, kind: 'traffic_sign', name: '', tags: { traffic_sign: 'maxspeed' }, latLon: [10, 15], tileId: 'x0_y0', positionStatus: 'exact-source-node', dimensionsStatus: 'visual-estimate-not-surveyed', orientationStatus: 'nearby-road-estimate-not-source-bearing', collision: false };
for (const city of ['nairobi', 'nakuru', 'eldoret', 'kisumu', 'kakamega', 'mombasa']) {
  const id = city === 'nairobi' ? 'nairobi-upload-xml' : city === 'mombasa' ? 'mombasa-mirror-xml' : `${city}-bbbike-xml`;
  const manifest = { city: { id: city }, tiles: [{ id: 'x0_y0' }], sourceReceipt: { id, commit: 'c', compressedSha256: 'a', xmlSha256: 'b' } };
  const data = { schemaVersion: 1, kind: 'source-city-road-furniture', city, sourceReceipt: { ...manifest.sourceReceipt }, manifestSha256: 'digest', navigationReady: false, constructionReady: false, counts: { traffic_sign: 1 }, records: [structuredClone(sign)] };
  assert.equal(validateRoadFurniture(data, manifest, 'digest'), data);
  for (const mutate of [
    d => { d.city = 'unknown'; }, d => { d.manifestSha256 = 'stale'; }, d => { d.sourceReceipt.xmlSha256 = 'wrong'; },
    d => { d.records.push(structuredClone(sign)); }, d => { d.records[0].latLon[0] = NaN; },
    d => { d.records[0].latLon[1] = 181; }, d => { d.records[0].tags.traffic_sign = 'none'; },
    d => { d.records[0].collision = true; }, d => { d.records[0].tileId = 'missing'; },
    d => { d.records[0].anchorNodeId = 9; }, d => { d.records[0].dimensionsStatus = 'surveyed'; },
    d => { d.records[0].orientationStatus = 'surveyed'; }, d => { d.counts.traffic_sign = 2; },
    d => { d.navigationReady = true; }, d => { d.records[0].tags = null; },
  ]) { const invalid = structuredClone(data); mutate(invalid); assert.throws(() => validateRoadFurniture(invalid, manifest, 'digest')); }
}
const tile = { id: 'x0_y0', roads: [{ highway: 'primary', widthM: 10, points: [[0, 0], [50, 0]] }], buildings: [], details: [
  { sourceId: 'way/10', kind: 'boundary', tags: { barrier: 'guard_rail' }, points: [[0, 7], [12, 7]] },
  { sourceId: 'way/11', kind: 'waterway', tags: { waterway: 'drain', width: '.8' }, points: [[0, 10], [12, 10]] },
  { sourceId: 'way/12', kind: 'boundary', tags: { barrier: 'fence' }, points: [[0, 15], [12, 15]] },
  { sourceId: 'way/13', kind: 'waterway', tags: { waterway: 'river' }, points: [[0, 20], [12, 20]] },
] };
const project = (x, y) => [x, y], before = JSON.stringify(tile), beforeSign = JSON.stringify(sign);
assert.ok(signPose(tile, sign, project));
assert.equal(signPose(tile, { ...sign, latLon: [10, 0] }, project), null, 'No sign pole in a carriageway');
assert.equal(signPose(tile, { ...sign, latLon: [10, 80] }, project), null, 'No invented orientation far from a mapped road');
assert.equal(signPose({ ...tile, roads: [] }, sign, project), null);
assert.equal(signPose({ ...tile, buildings: [{ footprint: [[9, 14], [11, 14], [11, 16], [9, 16]] }] }, sign, project), null);
assert.equal(signPose(tile, { ...sign, kind: 'stop', tags: { highway: 'stop' } }, project), null, 'A control node is not a physical sign location');
for (const tags of [{ bridge: 'yes' }, { tunnel: 'yes' }, { layer: '1' }, { construction: 'yes' }, { proposed: 'yes' }, { disused: 'yes' }, { highway: 'construction' }]) {
  assert.equal(furnitureDeferred(tags), true);
  assert.equal(signPose(tile, { ...sign, tags: { ...sign.tags, ...tags } }, project), null);
  const plan = roadFurnitureBuffers({ ...tile, details: tile.details.map(f => ({ ...f, tags: { ...f.tags, ...tags } })) }, [], project);
  assert.equal(plan.parts.length, 0, 'Graded/lifecycle barriers and channels remain deferred');
  assert.equal(plan.stats.deferred, 2);
}
const control = { ...sign, sourceId: 'node/2', anchorNodeId: 2, kind: 'traffic_signals', tags: { highway: 'traffic_signals' } };
const plan = roadFurnitureBuffers(tile, [sign, control], project);
assert.equal(plan.stats.signs, 1); assert.equal(plan.stats.references, 1); assert.equal(plan.stats.barriers, 1); assert.equal(plan.stats.drains, 1);
assert.deepEqual(new Set(plan.parts.map(p => p.sourceId)), new Set(['node/1', 'way/10', 'way/11']));
assert.ok(plan.parts.every(p => [p.x, p.y, p.z, p.sx, p.sy, p.sz, p.angle].every(Number.isFinite) && p.sx > 0 && p.sy > 0 && p.sz > 0));
const off = roadFurnitureBuffers(tile, [sign, control], project, { signs: false, barriers: false, drains: false });
assert.equal(off.parts.length + off.markers.length, 0);
assert.equal(roadFurnitureBuffers(tile, [{ ...sign, tileId: 'other' }], project).stats.signs, 0);
const limited = roadFurnitureBuffers(tile, [sign], project, { maxParts: 1 });
assert.equal(limited.parts.length, 0); assert.ok(limited.stats.budgetWithheld >= 3, 'Atomic feature budgeting does not leave half-built furniture');
const huge = roadFurnitureBuffers({ ...tile, details: [{ ...tile.details[0], points: [[0, 7], [1e8, 7]] }] }, [], project);
assert.equal(huge.parts.length, 0); assert.equal(huge.stats.budgetWithheld, 1);
const lamp = { points: [[20, 9]], tags: { highway: 'street_lamp' } };
assert.deepEqual(lampArmPose(tile, lamp), { reachM: 1.4, angle: -Math.PI / 2 });
assert.equal(lampArmPose(tile, { ...lamp, tags: { layer: '1' } }).reachM, 0);
assert.equal(lampArmPose(tile, { ...lamp, points: [[20, 0]] }).reachM, 0);
assert.equal(lampArmPose({ ...tile, roads: [] }, lamp).reachM, 0);
assert.equal(JSON.stringify(tile), before); assert.equal(JSON.stringify(sign), beforeSign);

let disposedGeometry = 0, disposedInstances = 0, disposedMaterials = 0;
class Group { constructor() { this.children = []; } add(o) { o.parent = this; this.children.push(o); } traverse(fn) { fn(this); for (const o of this.children) fn(o); } removeFromParent() { if(this.parent)this.parent.children=this.parent.children.filter(o=>o!==this); } }
class Geometry { setAttribute() {} dispose() { disposedGeometry++; } }
class Material { dispose() { disposedMaterials++; } }
class Instanced { constructor(g, m, count) { this.geometry = g; this.material = m; this.count = count; this.isInstancedMesh = true; } setMatrixAt() {} computeBoundingSphere() {} dispose() { disposedInstances++; } }
class Object3D { constructor() { this.position = this.scale = { set() {} }; this.rotation = {}; } updateMatrix() {} }
class Points { constructor(g, m) { this.geometry = g; this.material = m; } }
const T = { Group, BoxGeometry: Geometry, BufferGeometry: Geometry, MeshStandardMaterial: Material, PointsMaterial: Material, InstancedMesh: Instanced, Object3D, Points, Float32BufferAttribute: class {} };
const materials = createRoadFurnitureMaterials(T);
const group = makeRoadFurniture(T, tile, [sign, control], project, {}, materials);
assert.equal(group.children.length, 5, 'At most four instanced material batches and a reference batch');
assert.equal(group.userData.collision, false);
disposeRoadFurniture(group);
assert.equal(disposedGeometry, 5); assert.equal(disposedInstances, 4); assert.equal(disposedMaterials, 0, 'Tile disposal must preserve viewer-owned shared materials');
console.log('PASS source road furniture: six-city receipt guards, source-only anchors, safe blank signs/control references, mapped guard rails/drains, budgets, lamp arm estimates, toggles, immutable input and instanced disposal.');
