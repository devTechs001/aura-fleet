'use strict';
const assert=require('node:assert/strict'),THREE=require('../tools/web/three.min.js'),A=require('../tools/ambient_life.js'),N=require('../tools/terrain_nature.js');
const world={sourceBuildings:[{index:0,heightM:90,footprint:[[-400,-400],[400,-400],[400,400],[-400,400]]}],buildings:[[0,0,800,800,28]]};
const before=JSON.stringify(world),birds=A.plan(world);
assert.equal(birds.length,24);assert.deepEqual(A.plan(world),birds);assert.equal(JSON.stringify(world),before);
assert.throws(()=>A.plan(world,[0,0,0],{count:49}),/budget/);assert.throws(()=>A.plan(world,[0,NaN,0]),/origin/);
assert.equal(A.plan(world,[0,0,0],{count:0}).length,0);
for(const b of birds)for(let t=0;t<150;t+=.25){
 const p=A.flightPose(b,t);assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.y>90+12,'fixed flight paths clear known roofs');
 assert.ok(Math.abs(p.x-b.x)<=b.rx+1e-9);assert.ok(Math.abs(p.z-b.z)<=b.rz+1e-9);
}
assert.equal(A.clearance({buildings:[[0,0,10,10,10]]},0,0,1,1),32,'synthetic buildings store FLOORS, not metres');
assert.equal(A.clearance(world,2000,2000,1,1),0);
assert.equal(A.activity(),1);assert.equal(A.activity({dark:1}),0);assert.equal(A.activity({rain:1}),0);assert.equal(A.activity({rain:.85}),0);assert.equal(A.activity({enabled:false}),0);
assert.ok(A.activity({dark:.5,rain:.6})>0);assert.equal(A.activity({dark:NaN,rain:Infinity}),1);
const a=A.create(THREE,world),b=A.create(THREE,world),origin=Array.from(a.mesh.instanceMatrix.array);
assert.equal(a.mesh.isInstancedMesh,true);assert.equal(a.mesh.count,24);assert.equal(a.mesh.castShadow,false);
assert.equal(a.mesh.userData.synthetic,true);assert.equal(a.mesh.userData.mapPlacement,false);
assert.ok(a.mesh.geometry.attributes.position.count<=48);assert.ok(Array.from(a.mesh.geometry.attributes.position.array).every(Number.isFinite));
assert.equal(a.mesh.geometry.attributes.flightPhase.count,24);
a.update({dt:.05});b.update({dt:.05});assert.notDeepEqual(Array.from(a.mesh.instanceMatrix.array),origin);assert.deepEqual(a.mesh.instanceMatrix.array,b.mesh.instanceMatrix.array);
const frozen=Array.from(a.mesh.instanceMatrix.array),time=a.stats.time;
a.update({dt:999,moving:false});assert.equal(a.stats.time,time);assert.deepEqual(Array.from(a.mesh.instanceMatrix.array),frozen);
a.update({dt:Infinity});assert.equal(a.stats.time,time);a.update({dt:100});assert.equal(a.stats.time,time+.1);
a.update({dark:1});assert.equal(a.stats.visible,0);assert.equal(a.mesh.visible,false);assert.equal(a.stats.drawCalls,0);
a.update({rain:1});assert.equal(a.stats.visible,0);a.update({enabled:false});assert.equal(a.stats.visible,0);
a.update({dt:.05});assert.equal(a.stats.visible,24);assert.equal(a.stats.drawCalls,1);
const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader};a.mesh.material.onBeforeCompile(shader);assert.ok(shader.vertexShader.includes('float glide='));assert.equal(shader.uniforms.birdTime,a.uniforms.time);assert.ok(shader.vertexShader.includes('wingWeight'));
let geometryDisposals=0,materialDisposals=0;a.mesh.geometry.addEventListener('dispose',()=>geometryDisposals++);a.mesh.material.addEventListener('dispose',()=>materialDisposals++);
a.dispose();a.dispose();a.update({dt:.05});assert.equal(geometryDisposals,1);assert.equal(materialDisposals,1);assert.equal(a.stats.visible,0);b.dispose();
const empty=A.create(THREE,{},[0,0,0],{count:0});empty.update({dt:1});assert.equal(empty.mesh.visible,false);empty.dispose();
const sky=N.createSky(THREE),low=N.createSky(THREE,{low:true}),camera=new THREE.PerspectiveCamera();
sky.update(camera,{dt:.1,wind:1});const phase=sky.uniforms.phase.value;
sky.update(camera,{dt:1,wind:1,moving:false});assert.equal(sky.uniforms.phase.value,phase);
sky.update(camera,{dt:NaN,wind:1});assert.equal(sky.uniforms.phase.value,phase);
assert.equal(low.uniforms.detail.value,0);assert.equal(sky.uniforms.detail.value,1);assert.ok(sky.mesh.material.fragmentShader.includes('float upper=0.0'));
sky.dispose();low.dispose();assert.equal(JSON.stringify(world),before);
console.log('PASS: deterministic bounded flocks, known-roof avoidance, finite fixed-world flight poses, one instanced draw, wing/glide shader, night/storm response, pause, sky detail budgets, immutable source geometry and idempotent disposal.');
// Execute the real inline input listener: keyboard-accessible ambience controls
// must not turn Tab into a command menu or Space into a handbrake action.
{
 const fs=require('node:fs'),vm=require('node:vm'),html=fs.readFileSync('tools/web_preview3d.html','utf8');
 const start=html.indexOf("addEventListener('keydown', (e) => {",html.indexOf('function flushInputImmediate'));
 const source=html.slice(start,html.indexOf("addEventListener('keyup',",start));
 class Element {closest(selector){return selector==='#displayMenu'||selector.includes('input, select')?this:null;}}
 const keys={},calls=[];let listener;
 vm.runInNewContext(source,{Element,keys,$:()=>({classList:{contains:()=>false}}),addEventListener:(type,fn)=>listener=fn,toggleDrawer:()=>calls.push('drawer'),act:()=>calls.push('action')});
 for(const code of ['Tab','Space','Enter','KeyW','KeyC'])listener({target:new Element(),code,preventDefault:()=>calls.push('prevent')});
 assert.deepEqual(calls,[]);assert.deepEqual(keys,{});
 console.log('PASS: actual input listener preserves Tab/Space/Enter and ignores driving shortcuts when sky/activity controls have focus.');
}
