'use strict';
const assert=require('node:assert/strict'),THREE=require('../tools/web/three.min.js');
const C=require('../tools/city_lighting.js'),N=require('../tools/nairobi_detail.js'),P=require('../tools/source_building_mesh.js');
const fixtures=Array.from({length:12},(_,i)=>({sourceId:i===0?'node/synthetic':null,position:[i*36,0],aim:[i*36,6],heightM:7,positionStatus:i===0?'source-node-unverified':'artistic-on-source-footway'}));
const original=JSON.stringify(fixtures),lighting=C.create(THREE,fixtures);
assert.equal(lighting.records.length,12);assert.equal(lighting.lights.length,4);
for(const [dark,want]of [[0,0],[1,1],[NaN,0],[-1,0],[2,1]]){assert.equal(C.nightLevel(dark),want);assert.equal(N.setNight(dark),want);}
for(let i=0;i<=100;i++){assert.ok(C.nightLevel(i/100)>=C.nightLevel((i-1)/100));assert.ok(Math.abs(C.nightLevel(i/100)-C.nightLevel((i-1)/100))<0.024);}
lighting.update(new THREE.Vector3(0,2,0),1);assert.ok(lighting.lights[0].intensity>2);assert.ok(lighting.lights[3].intensity===0);
assert.equal(lighting.group.userData.nightLevel,1);lighting.update(new THREE.Vector3(0,2,0),0);assert.ok(lighting.lights.every(l=>l.intensity===0));assert.equal(lighting.pool.uniforms.night.value,0);
lighting.update(new THREE.Vector3(20000,2,0),1);assert.ok(lighting.lights.every(l=>l.intensity===0));
assert.equal(JSON.stringify(fixtures),original);assert.equal(lighting.records[0].fixture.userData.sourceId,'node/synthetic');
assert.throws(()=>C.create(THREE,[{position:[NaN,0],aim:[0,1],heightM:7}]));
const source={sourceId:'synthetic:library',footprint:[[0,0],[30,0],[30,18],[0,18]],heightM:9.6};
const library=N.createLandmark(THREE,source,{sourceId:source.sourceId,profile:'mcmillan-library',frontEdge:[0,1]},P.createPrism);
assert.equal(library.children.filter(o=>o.userData.type==='libraryColumn').length,6);
library.updateMatrixWorld(true);let count=0;
library.traverse(o=>{if(!o.geometry)return;count++;const pos=o.geometry.attributes.position;for(let i=0;i<pos.count;i++){
 const v=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
 assert.ok(v.x>=-0.001&&v.x<=30.001&&v.z<=0.001&&v.z>=-18.001&&v.y>=-0.001&&v.y<=9.601,JSON.stringify(v));
}});assert.ok(count>20);
for(const mat of [N.facadeMaterial(THREE),N.facadeMaterial(THREE,{style:'heritage'})]){
 const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};mat.onBeforeCompile(shader);
 assert.ok(shader.fragmentShader.includes('totalEmissiveRadiance+=')&&shader.fragmentShader.includes('cityWindow*occupied*uNairobiNight'));
 N.setNight(1);assert.equal(shader.uniforms.uNairobiNight.value,1);N.setNight(0);assert.equal(shader.uniforms.uNairobiNight.value,0);
}
lighting.dispose();console.log('PASS: bounded pooled streetlights, source/artistic status, smooth dawn dimming, window-only night shaders, six-column library inside source envelope.');
