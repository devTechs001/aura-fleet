'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),N=require('../tools/nairobi_detail.js'),R=require('../tools/road_surface.js'),S=require('../tools/south_construction.js');
const mat=new T.MeshStandardMaterial({color:0x808080}),display=mat.color.r;N.linearMaterial(mat);assert.ok(mat.color.r<display*.5);const linear=mat.color.clone();N.linearMaterial(mat);assert.deepEqual(mat.color,linear,'conversion cannot compound');
const datum=N.datumMaterial(T);assert.ok(datum.color.r<.2);assert.equal(datum.metalness,0);assert.match(datum.userData.appearance,/not-landcover/);
for(const m of [datum,N.facadeMaterial(T,{style:'hospital'}),N.facadeMaterial(T,{style:'city'}),N.facadeMaterial(T,{style:'afya'})]){
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};m.onBeforeCompile(shader);assert.ok(!shader.vertexShader.includes('NaN'));assert.ok(!shader.fragmentShader.includes('NaN'));assert.ok(m.color.r<.5);
}
for(const k of Object.keys(R.profiles)){const m=R.createMaterial(T,k),expect=new T.Color(R.profiles[k].color).convertSRGBToLinear();assert.ok(m.color.equals(expect));R.updateMaterial(m,1);R.updateMaterial(m,0);assert.ok(m.color.equals(expect));}
const b={sourceId:'synthetic/fixture',identityStatus:'hospital-area-candidate-not-confirmed',heightStatus:'artistic-not-measured',heightM:41.6,footprint:[[-20,-10],[20,-10],[20,10],[-20,10]]};
const data={mapPlacement:false,navigationReady:false,buildings:[b],alignments:[{sourceId:'synthetic/alignment',points:[[0,0],[12,4],[30,9]],verticalProfile:null,deckWidthM:null}]},before=JSON.stringify(data);
for(const key of ['tower','alignments','steel']){
 const g=S.create(T,key,data);assert.equal(g.userData.mapPlacement,false);assert.equal(g.userData.collision,false);const bounds=new T.Box3().setFromObject(g);assert.ok(Number.isFinite(bounds.max.y));let meshes=0;
 g.traverse(o=>{if(o.isMesh)meshes++;for(const a of Object.values(o.geometry?.attributes||{}))for(const x of a.array)assert.ok(Number.isFinite(x));});
 if(key==='tower'){assert.ok(Math.abs(bounds.max.y-41.6)<1e-5);const prism=g.children.find(o=>o.userData.sourceBuilding);assert.equal(prism.userData.sourceBuilding,b);}
 if(key==='alignments')assert.equal(meshes,0,'unknown deck geometry must not be fabricated');
 if(key==='steel'){assert.ok(Math.abs(bounds.min.x+205.14)<.2);assert.equal(g.userData.dimensions.totalLengthM,410);assert.match(g.userData.dimensionStatus.widthHeightPiers,/artistic/);}
 g.userData.dispose();g.userData.dispose();
}
assert.equal(JSON.stringify(data),before);assert.throws(()=>S.create(T,'tower',{...data,mapPlacement:true}));assert.throws(()=>S.create(T,'invented',data));
console.log('PASS: one-time sRGB decode, neutral non-white source datum, reversible road colors, source-bound candidate prism, no fabricated alignment deck, explicitly artistic steel assembly, finite geometry and teardown.');

const allow=(x,n)=>Math.abs(n)>2,apron=N.artisticApron(T,{width:20,depth:12,x:5,north:2,y:.09,yaw:.3,material:mat,allow});
apron.updateMatrixWorld(true);const positions=apron.geometry.attributes.position,indices=apron.geometry.index,v=new T.Vector3();
assert.ok(indices.count>0&&indices.count<20*12*6);for(const i of indices.array){v.fromBufferAttribute(positions,i).applyMatrix4(apron.matrixWorld);assert.ok(allow(v.x,-v.z));}
assert.equal(apron.userData.geolocated,false);assert.equal(apron.userData.collision,false);
assert.throws(()=>N.artisticApron(T,{width:1000}));
console.log('PASS: artistic apron clips away from source road exclusion; bounded tessellation, no source changes or invented collision geometry.');
