'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min'),A=require('../tools/city_appearance');
const building={sourceId:'way/123',heightM:31.5,heightStatus:'source-height-tag-unverified',footprint:[[0,0],[20,0],[20,10],[0,10]],tags:{'building:colour':'#b7ab96'}};
for(const city of ['nakuru','kisumu','eldoret','kakamega']){
 const before=JSON.stringify(building),style=A.style(city,building);
 assert.deepEqual(style,A.style('nairobi',building));assert.equal(style.wall,'#b7ab96');
 assert.equal(JSON.stringify(building),before);assert.equal(style.status,'generic-illustrative-not-surveyed');
 const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader},mat=A.facadeMaterial(T,{city});mat.onBeforeCompile(shader);
 assert.ok(shader.fragmentShader.includes('vec3(.050,.046,.037)'));assert.ok(!shader.vertexShader.includes('transformed='));mat.dispose();
}
assert.equal(A.natural.exposure,1);assert.equal(A.natural.sunIntensity,2);assert.equal(A.natural.ambientIntensity,.8);assert.equal(A.natural.ground,0x514b3d);
assert.throws(()=>A.style('unsupported',building));
console.log('PASS shared natural presentation: four inland city profiles, deterministic source-tag colour/facade families, common lighting, no source mutation or height/vertex replacement.');

const detailed={...building,tags:{'building:material':'brick','roof:colour':'#6b392d','building:levels':'4'}};
const unchanged=JSON.stringify(detailed),design=A.style('nairobi',detailed);
assert.equal(design.family,1);assert.equal(design.roof,'#6b392d');assert.equal(design.roofColorStatus,'source-tag-unverified');assert.equal(design.materialStatus,'source-tag-illustrative-finish');assert.equal(JSON.stringify(detailed),unchanged);
for(const angle of [0,.4,1.2,2.4]){const dx=Math.cos(angle)*12,dz=Math.sin(angle)*12,nx=-Math.sin(angle),nz=Math.cos(angle),a=A.wallUV(20,8,30,nx,nz),b=A.wallUV(20+dx,8,30+dz,nx,nz);assert.ok(Math.abs(Math.abs(b[0]-a[0])-12)<1e-8);assert.equal(a[1],8);}
console.log('PASS source roof/material finish selection and metre-correct facade UVs on diagonal walls, no source mutations.');

const tower=A.style('nairobi',{...building,heightM:140,tags:{'building:levels':'30'}});assert.equal(tower.sourceLevelsUsed,true);assert.equal(tower.storeyM,140/30);console.log('PASS explicit source levels retain their floor rhythm even when a source height tag is present.');
