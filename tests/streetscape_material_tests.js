'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),N=require('../tools/nairobi_detail.js');
const saved={trees:[{sourceId:'node/test',position:[5,10],heightM:6}],boundaries:[{sourceId:'way/f',kind:'fence',points:[[20,20],[30,20]],heightM:1.5},{sourceId:'way/h',kind:'hedge',points:[[0,0],[12,0]],heightM:1}]};
const before=JSON.stringify(saved),g=N.createStreetscape(T,saved),low=N.createStreetscape(T,saved,{low:true});
assert.equal(JSON.stringify(saved),before);assert.equal(g.userData.collision,false);assert.equal(g.children.find(o=>o.userData.kind==='mesh'),undefined,'unknown fence is never silently chain-link');
const typed=N.createStreetscape(T,{boundaries:[{...saved.boundaries[0],fenceType:'chain_link'}]});assert.ok(typed.children.find(o=>o.userData.kind==='mesh'));assert.ok(g.children.length<=7);
const crown=g.children.find(o=>o.userData.kind==='crown'),lc=low.children.find(o=>o.userData.kind==='crown');assert.equal(crown.geometry.attributes.position.count,256);assert.equal(lc.geometry.attributes.position.count,128);assert.ok(crown.material.alphaTest>0);
for(const n of crown.geometry.attributes.position.array)assert.ok(Number.isFinite(n)&&Math.abs(n)<1);
const m=new T.Matrix4(),v=new T.Vector3(),box=new T.Box3();
for(const child of g.children){
 assert.ok(child.count<=24000);const pos=child.geometry.attributes.position;
 for(let i=0;i<child.count;i++){child.getMatrixAt(i,m);for(let j=0;j<pos.count;j++){
  v.fromBufferAttribute(pos,j).applyMatrix4(m);assert.ok(v.toArray().every(Number.isFinite));
  if(['trunk','branch','crown'].includes(child.userData.kind)){assert.ok(v.y>=-1e-5&&v.y<=6.001);assert.ok(Math.hypot(v.x-5,v.z+10)<1.501);}
  if(child.userData.kind==='hedge'){assert.ok(v.x>=-1e-5&&v.x<=12.00001);assert.ok(v.y>=-1e-5&&v.y<=1.00001);assert.ok(Math.abs(v.z)<=.211);}
 }}
}
N.updateStreetscape(g,{dt:.1,wind:1});const first=g.userData.wind.strength.value;assert.ok(first>0&&first<1);
N.updateStreetscape(g,{dt:.1,wind:1});assert.ok(g.userData.wind.strength.value>first);
const snapshot=JSON.stringify(g.userData.wind);N.updateStreetscape(g,{dt:10,wind:0,moving:false});assert.equal(JSON.stringify(g.userData.wind),snapshot);
N.updateStreetscape(g,{dt:NaN,wind:Infinity});assert.ok(Number.isFinite(g.userData.wind.time.value));
const alpha=Array.from(crown.material.map.image.data).filter((_,i)=>i%4===3);assert.ok(alpha.includes(0)&&alpha.includes(255));
assert.deepEqual(N.streetTexture(T,'leaf').image.data,crown.material.map.image.data);
for(const child of [...g.children,...typed.children]){
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};child.material.onBeforeCompile?.(shader);
 assert.ok(!shader.vertexShader.includes('NaN'));assert.ok(!shader.fragmentShader.includes('NaN'));
 if(child.userData.kind==='crown'){assert.equal(shader.uniforms.uStreetTime,g.userData.wind.time);assert.ok(shader.vertexShader.includes('rootWeight'));}
 if(child.userData.kind==='mesh')assert.ok(shader.fragmentShader.includes('discard'));
}
const paths=['unknown','paving_stones','asphalt','dirt'].map((surface,i)=>({sourceId:'synthetic/'+surface,surface,widthM:2,points:[[i*20,0],[i*20+10,0]]}));
const pathBefore=JSON.stringify(paths),realm=N.createGround(T,{footways:paths});assert.equal(JSON.stringify(paths),pathBefore);
assert.equal(realm.children[0].material.userData.pavingPattern,'neutral');assert.equal(realm.children[0].material.map,null);
assert.equal(realm.children[1].material.userData.pavingPattern,'blocks');assert.notEqual(realm.children[2].material,realm.children[3].material);
const material=realm.children[1].material,color=material.color.clone();N.updatePublicRealm(realm,1);assert.equal(material.roughness,.72);assert.ok(material.color.r<color.r);N.updatePublicRealm(realm,0);assert.ok(material.color.equals(color));
const facade=N.facadeMaterial(T,{style:'hospital'}),shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};facade.onBeforeCompile(shader);assert.ok(shader.fragmentShader.includes('float acp='));
let disposed=0;crown.material.map.addEventListener('dispose',()=>disposed++);g.userData.dispose();g.userData.dispose();assert.equal(disposed,1);low.userData.dispose();typed.userData.dispose();
assert.throws(()=>N.createStreetscape(T,{boundaries:[{...saved.boundaries[0],points:[[0,0],[1000,0]]}]}),/Invalid source boundary/);
console.log('PASS: original alpha foliage, connected bounded batches, tree/hedge source envelopes, explicit-only chain-link, damping/pause, neutral unknown paving, wet/dry reset, hospital-only swatch shader and idempotent resource teardown.');
