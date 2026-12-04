'use strict';
const assert=require('node:assert/strict');
const THREE=require('../tools/web/three.min.js');
const road=require('../tools/road_surface.js');
const original=JSON.stringify(road.profiles);
for(const [surface,key]of road.surfaceKeys.entries()) {
  assert.equal(road.keyForLane({surface,t:2},false),key,'road tone cannot turn asphalt into gravel');
  assert.equal(road.keyForLane({surface},true),'unknown','source defaults are unverified');
}
for(const value of [undefined,-1,8,'asphalt',NaN]) assert.equal(road.keyForLane({surface:value},false),'unknown');
for(const key of Object.keys(road.profiles)) {
  const p=road.profiles[key],mat=road.createMaterial(THREE,key);
  const color=mat.color.clone();
  for(const w of [0,0.1,0.5,1,-20,20,NaN,Infinity]) {
    road.updateMaterial(mat,w);
    assert.equal(mat.metalness,0);
    assert.ok(mat.roughness>=0.22 && mat.roughness<=1);
    assert.ok(mat.normalScale.x>=0 && mat.normalScale.x<=p.normal);
    assert.ok(mat.color.r<=color.r && mat.color.g<=color.g && mat.color.b<=color.b);
  }
  road.updateMaterial(mat,1);const wet=mat.color.clone();
  road.updateMaterial(mat,1);assert.deepEqual(mat.color,wet,'wetness cannot compound darkening');
  road.updateMaterial(mat,0);assert.deepEqual(mat.color,color,'dry returns to base');
  assert.equal(mat.roughness,p.dry);
  road.updateMaterial(mat,1,0);assert.equal(mat.envMapIntensity,0);
  assert.equal(road.appearance(key,-1).roughness,p.dry);
  assert.ok(Math.abs(road.appearance(key,2).roughness-p.wet)<1e-12);
  const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  mat.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('vRoadPosition=(modelMatrix'));
  assert.ok(shader.fragmentShader.includes('float roadVariation='));
  assert.ok(shader.fragmentShader.includes('roughnessFactor=clamp('));
  assert.ok(!shader.vertexShader.includes('displacementScale='),'no added geometry displacement');
  mat.dispose();
}
assert.equal(JSON.stringify(road.profiles),original);
assert.equal(road.appearance('unknown',1).metalness,0);
assert.ok(road.appearance('gravel',1).roughness>road.appearance('asphalt',1).roughness);
assert.deepEqual(road.metricUV(8,16,0.8),[10,20]);
assert.deepEqual(road.metricUV(4,16,0.8),[5,20],'length scale must not depend on lane width');
for(const args of [[0,2,1],[2,-1,1],[2,2,0],[Infinity,2,1]]) assert.throws(()=>road.metricUV(...args));
const a=road.roughnessData(),b=road.roughnessData();assert.deepEqual(a,b);
assert.equal(a.length,64*64*4);
for(let i=0;i<a.length;i+=4){assert.ok(a[i]>=220 && a[i]<=251);assert.equal(a[i+3],255);}
assert.throws(()=>road.roughnessData(1_000_000));
const texture=road.createRoughnessTexture(THREE);assert.equal(texture.wrapS,THREE.RepeatWrapping);assert.equal(texture.encoding,THREE.LinearEncoding);texture.dispose();
for(const dashed of [true,false]) {
  const mat=road.createMarkingMaterial(THREE,0xeeeeee,dashed);
  assert.equal(mat.metalness,0);assert.equal(mat.emissive.getHex(),0);
  const pixels=mat.map.image.data;
  assert.equal(pixels[(30*8+4)*4+3],dashed?0:255);
  assert.equal(pixels[(5*8+4)*4+3],255);
  mat.map.dispose();mat.dispose();
}
console.log('Road surface profiles, wet/dry reversibility, metric UVs, source safety, shader hooks and paint tests passed.');
for(const [surface,key]of road.surfaceKeys.entries())
  assert.equal(road.keyForLane({surface,surfaceTagged:true},true),key,'source-tagged material gets real texture profile');
assert.equal(road.profiles.unknown.map,'road01','unknown stays labelled but has artistic photographic fallback');
