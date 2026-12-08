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
