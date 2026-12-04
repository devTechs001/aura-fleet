'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),P=require('../tools/source_building_mesh.js'),N=require('../tools/nairobi_detail.js'),S=require('../tools/landmark_studies.js');
const source={sourceId:'fixture:diagonal',footprint:[[0,0],[12,16],[4,22],[-8,6]],heightM:40,floors:12};
const saved=JSON.stringify(source),mesh=P.createPrism(T,source,N.center(source.footprint),new T.MeshStandardMaterial(),N.facadeMaterial(T));
assert.equal(mesh.geometry.attributes.facadeUV.count,mesh.geometry.attributes.position.count);
const pos=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.facadeUV;
for(let i=0;i<uv.count;i++){assert.ok(Number.isFinite(uv.getX(i)));assert.ok(Number.isFinite(uv.getY(i)));assert.ok(Math.abs(uv.getY(i)-pos.getZ(i))<1e-5);}
assert.equal(JSON.stringify(source),saved);
// A diagonal source edge is 20 m long, not its 12 m or 16 m projection.
const walls=mesh.geometry.groups.filter(g=>g.materialIndex===1),along=[];
for(const g of walls)for(let i=g.start;i<g.start+g.count;i++)along.push(uv.getX(i));
assert.ok(along.some(v=>Math.abs(v-20)<1e-4));
const keys=[];
for(const style of ['afya','mall','times','hilton','anniversary','farmers','coop','core-louver']){
 const mat=N.facadeMaterial(T,{style,storeyM:3.2}),shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 mat.onBeforeCompile(shader);assert.ok(shader.vertexShader.includes('vFacadeUV=facadeUV'));assert.ok(shader.fragmentShader.includes('roughnessFactor=mix'));assert.ok(shader.fragmentShader.includes('occupied*uNairobiNight'));
 keys.push(mat.customProgramCacheKey());
}
assert.equal(new Set(keys).size,8);
assert.notEqual(N.facadeMaterial(T,{storeyM:3.2}).customProgramCacheKey(),N.facadeMaterial(T,{storeyM:4}).customProgramCacheKey());
for(const key of Object.keys(S.models)){
 const model=S.createStudy(T,key),box=new T.Box3().setFromObject(model);assert.equal(model.userData.mapPlacement,false);assert.ok(Math.abs(box.max.y-S.models[key].height)<.01);
 model.traverse(o=>{if(o.geometry)for(const a of Object.values(o.geometry.attributes))for(const n of a.array)assert.ok(Number.isFinite(n));});
}
assert.throws(()=>S.createStudy(T,'invented-parcel'));
for(const profile of ['hilton-tower','anniversary-tower','modernist-office']){
 const model=N.createLandmark(T,source,{sourceId:source.sourceId,profile},P.createPrism),box=new T.Box3().setFromObject(model);assert.ok(Math.abs(box.max.y-source.heightM)<.001);assert.equal(JSON.stringify(source),saved);
}
console.log('PASS: diagonal-edge metre UVs, unchanged source vertices, distinct facade shaders/roughness, floor-aware cache keys, source envelopes, finite isolated Co-op/Farmers study geometry.');

const appearance={style:'city',color:'#b9b4aa',storeyM:3.2,lightFlavour:'amber'};
assert.equal(N.facadeKey({...appearance,sourceId:'way/1',footprint:[[0,0]]}),N.facadeKey({...appearance,sourceId:'way/2',footprint:[[99,99]]}));
assert.equal(N.facadeKey({...appearance,storeyM:3.20000001}),N.facadeKey(appearance));
assert.notEqual(N.facadeKey(appearance),N.facadeKey({...appearance,color:'#000000'}));
assert.notEqual(N.facadeKey(appearance),N.facadeKey({...appearance,lightFlavour:'cool'}));
console.log('PASS: source IDs/geometry cannot multiply facade material allocations; appearance and shader-pitch precision alone determine sharing.');
