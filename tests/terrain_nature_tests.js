'use strict';
const assert=require('node:assert/strict'),THREE=require('../tools/web/three.min.js'),N=require('../tools/terrain_nature.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const grid={c:3,r:2,cell:2,x0:10,y0:20,h:[0,2,4,4,6,8]},sample=N.terrainSampler(grid);
assert.ok(N.validGrid(grid));
for(const invalid of [null,{...grid,c:2},{...grid,cell:0},{...grid,h:[0,2,4,4,6,NaN]},{...grid,x0:Infinity}]){
 assert.equal(N.validGrid(invalid),false);assert.throws(()=>N.terrainSampler(invalid));
}
near(sample(11,21).height,3);near(sample(14,22).height,8);
assert.equal(sample(9,20),null);assert.equal(sample(10,23),null);assert.equal(sample(NaN,20),null);
const geometry=N.terrainGeometry(THREE,grid),positions=geometry.attributes.position;
assert.equal(positions.count,6);assert.equal(geometry.index.count,12);
near(positions.getX(5),14);near(positions.getY(5),8);near(positions.getZ(5),-22);
for(let i=0;i<geometry.attributes.normal.count;i++)assert.ok(geometry.attributes.normal.getY(i)>0);
// Non-planar quad: sampled roots lie on the ACTUAL mesh triangles, not bilinear interpolation.
const warped={c:2,r:2,cell:1,x0:0,y0:0,h:[0,0,0,1]},w=N.terrainSampler(warped);
near(w(0.25,0.25).height,0);near(w(0.75,0.75).height,0.5);
const wg=N.terrainGeometry(THREE,warped),wm=new THREE.Mesh(wg,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));wm.updateMatrixWorld(true);
for(const [x,n]of [[0.25,0.25],[0.75,0.75],[0.8,0.3]]){
 const ray=new THREE.Raycaster(new THREE.Vector3(x,5,-n),new THREE.Vector3(0,-1,0));
 near(ray.intersectObject(wm)[0].point.y,w(x,n).height);
}
const allow=N.exclusion({lanes:[{w:8,pts:[[0,0],[1000,0]]}],rivers:[[0,50,1000,50]],riverWidths:[8],buildings:[[10,20,8,8]],terrainPatches:[[20,20,3]]});
assert.equal(allow(500,1),false,'long road segments must exclude between sparse vertices');
assert.equal(allow(500,50),false);assert.equal(allow(10,20),false);assert.equal(allow(20,20),false);assert.equal(allow(500,30),true);
assert.throws(()=>N.exclusion({lanes:[{w:Infinity,pts:[[0,0],[1,1]]}]}));
assert.throws(()=>N.exclusion({lanes:[{w:8,pts:[[0,0],[1e10,1e10]]}]}),/budget/);
const rand=N.random(2026),candidates=Array.from({length:400},()=>[rand()*16,rand()*16]);
const sampler=(x,y)=>({height:x*0.1+y*0.1,slope:0.14});
for(const profile of Object.keys(N.profiles)){
 const options={profile,sample:sampler},a=N.plant(candidates,options),b=N.plant(candidates,options),p=N.profiles[profile];
 assert.deepEqual(a,b);assert.ok(a.length>0);
 for(const plant of a){near(plant.height,(plant.x+plant.north)*0.1);assert.ok(plant.bladeHeight>=p.min && plant.bladeHeight<=p.max);}
 const g=N.createGrass(THREE,a);assert.ok(g.stats.chunks>0);
 const camera=new THREE.PerspectiveCamera();camera.position.set(4,2,-4);g.update(camera,1,0.8,p.dry);
 assert.ok(g.stats.visibleChunks>0);assert.equal(g.uniforms.wind.value,0.8);
 camera.position.set(1000,2,1000);g.update(camera,1,Infinity);assert.equal(g.stats.visibleChunks,0);assert.equal(g.uniforms.wind.value,0);
 const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
 g.group.children[0].material.onBeforeCompile(shader);assert.ok(shader.vertexShader.includes('position.y*position.y'));
 assert.ok(shader.fragmentShader.includes('uniform float natureDry;'));g.dispose();g.dispose();assert.equal(g.group.children.length,0);
}
assert.deepEqual(N.plant(candidates,{sourceDraft:true,sample:()=>{throw Error('Must not sample unverified terrain');}}),[]);
assert.deepEqual(N.plant(candidates,{sample:()=>null}),[]);
assert.deepEqual(N.plant(candidates,{sample:()=>({height:0,slope:0.9})}),[]);
assert.deepEqual(N.plant(candidates,{allow:()=>false}),[]);
assert.deepEqual(N.plant(candidates,{max:0}),[]);
assert.deepEqual(N.plant(candidates,{sample:()=>({height:0,slope:0.1,normal:[0,0,0]})}),[]);
const facilities=N.exclusion({gasStations:[{x:10,y:10,w:10,d:10}],terminals:[[40,40,60]]});
assert.equal(facilities(10,10),false);assert.equal(facilities(40,40),false);
assert.equal(facilities(65,40),true,'terminal trigger radius is not a physical footprint');
assert.throws(()=>N.plant(candidates,{profile:'invented'}));assert.throws(()=>N.plant(candidates,{profile:'toString'}));assert.throws(()=>N.plant(candidates,{max:25000}));
assert.throws(()=>N.bladeGeometry(THREE,Infinity));assert.throws(()=>N.bladeGeometry(THREE,2,10000));
const nearBlade=N.bladeGeometry(THREE),farBlade=N.bladeGeometry(THREE,2,3);assert.ok(nearBlade.index.count>farBlade.index.count);
for(const kind of N.clouds){const state=N.skyState({regime:kind,rain:2,dark:-1});assert.equal(state.rain,1);assert.equal(state.dark,0);assert.ok(state.transmission>0 && state.transmission<=1);}
assert.ok(N.skyState({regime:'nimbostratus'}).coverage>N.skyState({regime:'cumulus'}).coverage);
assert.equal(N.skyState({regime:'unknown'}).index,0);
const sky=N.createSky(THREE),camera=new THREE.PerspectiveCamera();camera.position.set(10,20,30);
sky.update(camera,{dt:0.1,wind:0,regime:'cirrus',sunDirection:[1,1,0],skyColor:new THREE.Color(0x123456)});
assert.equal(sky.uniforms.phase.value,0);assert.deepEqual(sky.mesh.position,camera.position);assert.equal(sky.state.index,1);
sky.update(camera,{dt:0.1,wind:1});assert.ok(sky.uniforms.phase.value>0);sky.dispose();sky.dispose();
const land=N.createLandMaterial(THREE);assert.equal(land.metalness,0);assert.equal(land.userData.natureDry.value,0.26);land.dispose();
geometry.dispose();wg.dispose();wm.material.dispose();nearBlade.dispose();farBlade.dispose();
console.log('PASS: non-square terrain/grid triangles, rooted sampling, short/tall/mixed/dry, segment exclusions, source gating, budgets, deterministic placement, LOD, shader hooks, sky states and disposal.');
