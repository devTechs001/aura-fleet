'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),S=require('../tools/south_construction.js');
const b={sourceId:'fixture/candidate',identityStatus:'hospital-area-candidate-not-confirmed',heightStatus:'artistic',heightM:41.6,floors:13,footprint:[[-20,-10],[20,-10],[20,10],[-20,10]]};
const c={...b,sourceId:'fixture/context',identityStatus:'source-named-not-independently-verified',name:'Fixture',heightM:32,floors:10,footprint:[[80,0],[100,0],[100,20],[80,20]]};
const data={mapPlacement:false,navigationReady:false,buildings:[b],contextBuildings:[c],alignments:[]},before=JSON.stringify(data);
const g=S.create(T,'steel',data),inventory=g.userData.inventory,batches=g.children.filter(o=>o.isInstancedMesh),total=inventory.reduce((s,p)=>s+p.count,0);
assert.ok(batches.length<=20);assert.equal(batches.length,inventory.length);assert.ok(total>200&&total<400);assert.equal(S.phases.length,4);
for(const part of ['Bearing pad','Bearing top plate','Illustrative abutment','Expansion joint strip','Scupper grate','Illustrative drain outlet'])assert.ok(inventory.some(p=>p.part===part));
const matrices=batches.map(o=>Array.from(o.instanceMatrix.array));let prior=0;
for(let stage=1;stage<=4;stage++){
 const state=S.configure(g,{stage});const expected=inventory.filter(p=>p.phase<=stage).reduce((s,p)=>s+p.count,0);assert.equal(state.visibleParts,expected);assert.ok(expected>prior);prior=expected;
 for(const o of batches)assert.equal(o.visible,o.userData.phase<=stage);
}
assert.equal(prior,total);
S.configure(g,{exploded:1});for(const o of batches)assert.equal(o.position.y,(o.userData.phase-1)*1.8);
S.configure(g,{exploded:1});for(const o of batches)assert.equal(o.position.y,(o.userData.phase-1)*1.8,'explosion never accumulates');
S.configure(g,{exploded:0});for(const o of batches)assert.equal(o.position.y,0);assert.deepEqual(batches.map(o=>Array.from(o.instanceMatrix.array)),matrices,'inspection never changes component matrices');
const bad=S.configure(g,{stage:NaN,exploded:Infinity});assert.equal(bad.stage,4);assert.equal(bad.exploded,0);assert.throws(()=>S.configure(new T.Group()));
const box=S.bounds(T,g);assert.ok(Math.abs(box.min.x+205.14)<.2);assert.ok(box.max.y>=7.89&&box.max.y<8,'bounds must aggregate instances, not only unit cubes');
// Bearing stack: cap top = 5.75; pad top = 5.87; top plate top = 5.92;
// bottom flange bottom = 5.92; web and upper flange meet deck underside 6.72.
function extent(part){const m=batches.find(o=>o.userData.part===part),matrix=new T.Matrix4();m.getMatrixAt(0,matrix);const unit=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5));return unit.applyMatrix4(matrix);}
for(const [lower,upper]of [['Pier column','Pier cap'],['Pier cap','Bearing pad'],['Bearing pad','Bearing top plate'],['Bearing top plate','Girder flange']])assert.ok(Math.abs(extent(lower).max.y-extent(upper).min.y)<.00001,lower+' must meet '+upper+' in the illustrative assembly');
// Unit-cube bounds must remain local: aggregate geometry bounds break per-instance picking in r128.
g.updateMatrixWorld(true);const ray=new T.Raycaster(new T.Vector3(0,2.65,20),new T.Vector3(0,0,-1));
assert.ok(ray.intersectObject(batches.find(o=>o.userData.part==='Pier column')).length>0);
const tower=S.create(T,'tower',data),envelope=tower.children.find(o=>o.userData.layer==='envelope'),plates=tower.children.find(o=>o.userData.layer==='floorPlates');
assert.equal(plates.children.length,14);assert.equal(plates.visible,false);S.configure(tower,{cutaway:true});assert.equal(envelope.visible,false);assert.equal(plates.visible,true);
const plateBounds=new T.Box3().setFromObject(plates);assert.ok(Math.abs(plateBounds.max.y-b.heightM)<.00001);assert.ok(plateBounds.min.x>=-20&&plateBounds.max.x<=20);S.configure(tower);assert.equal(envelope.visible,true);assert.equal(plates.visible,false);
const context=S.create(T,'context',data);assert.deepEqual(context.userData.sourceIds,[b.sourceId,c.sourceId]);assert.equal(context.userData.mapPlacement,false);assert.equal(context.children.filter(o=>o.userData.sourceBuilding).length,2);
assert.equal(JSON.stringify(data),before);assert.throws(()=>S.create(T,'context',{...data,contextBuildings:Array(25).fill(c)}));
for(const model of [g,tower,context]){let disposals=0;const geo=model.children.find(o=>o.geometry).geometry;geo.addEventListener('dispose',()=>disposals++);model.userData.dispose();model.userData.dispose();assert.equal(disposals,1);}
console.log('PASS: bounded instanced assembly, exact stage inventory, reversible exploded display, aggregate bounds, connected bearing stack, source-envelope floor plates, context identity separation and idempotent disposal.');
