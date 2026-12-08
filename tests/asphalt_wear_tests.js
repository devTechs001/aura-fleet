'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min'),R=require('../tools/road_surface'),A=require('../tools/asphalt_wear');
const shader=()=>({uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader});
for(const key of Object.keys(R.profiles)){
 const m=R.createMaterial(T,key,{map:new T.Texture(),normalMap:new T.Texture()}),originalKey=m.customProgramCacheKey(),before=shader();m.onBeforeCompile(before);A.decorate(T,m);
 if(!['asphalt','unknown','fresh'].includes(key)){assert.equal(m.customProgramCacheKey(),originalKey);assert.equal(m.userData.asphaltWear,undefined);m.dispose();continue;}
 const k=m.customProgramCacheKey(),version=m.version,s=shader();m.onBeforeCompile(s);
 assert.equal(s.uniforms.uAsphaltWear,m.userData.asphaltWear);assert.equal(m.userData.conditionStatus,'artistic-distress-not-a-current-road-survey');assert.deepEqual(m.defaultAttributeValues.roadWear,[0,0,-1]);
 for(const term of ['longitudinal','transverse','fatigueZone','asphaltCells','patchMask','gritPit','pavementNear','asphaltRelief','sourceWear*(edgeWear'])assert.ok(s.fragmentShader.includes(term),term);
 assert.ok(s.fragmentShader.includes('texture2D(map,roadUV+roadOffset)'));assert.ok(s.fragmentShader.includes('dFdx( (vRoadPosition.xz/0.800) )'));assert.ok(s.fragmentShader.includes('texture2D(normalMap,roadUV+roadOffset)'));
 assert.ok(s.fragmentShader.indexOf('float sourceWear=')<s.fragmentShader.indexOf('roughnessFactor=clamp(roughnessFactor+sourceWear'));
 assert.ok(s.fragmentShader.indexOf('float asphaltRelief=')<s.fragmentShader.indexOf('vec3 wearDx='));
 assert.ok(!s.vertexShader.includes('transformed.x+='));assert.ok(!s.fragmentShader.includes('${'));assert.ok(!/\b(active|input|output|patch)\s*=/.test(s.fragmentShader));
 const base=m.color.clone();for(let i=0;i<30;i++){A.setWear(m,i%2);R.updateMaterial(m,(i%3)/2);}R.updateMaterial(m,0);assert.ok(m.color.equals(base));assert.equal(m.customProgramCacheKey(),k);assert.equal(m.version,version);A.decorate(T,m,.4);assert.equal(m.customProgramCacheKey(),k);assert.equal(m.userData.asphaltWear.value,.4);A.setWear(m,Infinity);assert.equal(m.userData.asphaltWear.value,0);A.setWear(m,9);assert.equal(m.userData.asphaltWear.value,1);m.dispose();
}
for(const sourceId of ['way/1','way/570234182','way/1151075683']){const seed=A.seed(sourceId);assert.ok(seed>=0&&seed<1);assert.equal(seed,A.seed(sourceId));}
assert.notEqual(A.seed('way/1'),A.seed('way/2'));
console.log('PASS asphalt wear: opt-in asphalt-only photographic/normal projection retained, metric sparse cracks/fatigue/patches/raveling, distance AA/bump, stable source seeds, uniform controls, no recompilation or geometry/physics mutation.');
