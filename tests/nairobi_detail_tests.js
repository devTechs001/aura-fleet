'use strict';
const assert=require('node:assert/strict'),THREE=require('../tools/web/three.min.js');
const N=require('../tools/nairobi_detail.js'),P=require('../tools/source_building_mesh.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
const ring=Array.from({length:32},(_,i)=>[100+Math.cos(i*Math.PI/16)*20,200+Math.sin(i*Math.PI/16)*20]);
const source={sourceId:'synthetic:landmark',footprint:ring,heightM:105,heightStatus:'synthetic:test'};
const original=JSON.stringify(source);
for(const profile of ['kicc-tower','kicc-amphitheatre','source-parts']){
 const entry={sourceId:source.sourceId,profile,name:'Synthetic geometry',roofHeightM:25,parts:[{...source,color:'#e7c26c',heightM:120}]};
 const mesh=N.createLandmark(THREE,source,entry,P.createPrism);mesh.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(mesh);
 near(box.min.x,80);near(box.max.x,120);near(box.min.z,-220);near(box.max.z,-180);
 near(box.min.y,0);near(box.max.y,profile==='kicc-tower'?105:profile==='kicc-amphitheatre'?130.04:120);
 mesh.traverse(o=>{if(o.geometry)for(const n of o.geometry.attributes.position.array)assert.ok(Number.isFinite(n));});
 assert.equal(JSON.stringify(source),original,'detail must not mutate source geometry/contact');
}
assert.equal(N.createLandmark(THREE,source,{sourceId:'missing'},P.createPrism),null);
const paths=[{sourceId:'synthetic:walk',points:[[0,0],[10,0],[10,10]],widthM:2,widthStatus:'artistic-test'}];
const ground=N.createGround(THREE,{footways:paths,greens:[{sourceId:'synthetic:green',points:[[20,20],[30,20],[30,30],[20,30]]}]});
assert.equal(ground.children.length,2);
const footway=ground.children.find(o=>o.userData.type==='sourceFootway');
for(let i=0;i<footway.geometry.attributes.normal.count;i++)assert.ok(footway.geometry.attributes.normal.getY(i)>0.99);
for(let i=0;i<footway.geometry.attributes.position.count;i++)near(footway.geometry.attributes.position.getY(i),0.012);
assert.throws(()=>N.pathGeometry(THREE,[[0,0],[1,1]],NaN));
const tower=N.createLandmark(THREE,source,{sourceId:source.sourceId,profile:'kicc-tower'},P.createPrism);
const mat=tower.children[0].material[1],shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
mat.onBeforeCompile(shader);assert.ok(shader.fragmentShader.includes('vNairobiPosition.y/3.5'));
console.log('PASS: source-bound landmark footprints, roof envelopes, podium parts, unchanged input, footway normals/datum, physical-height facade shader.');

const clipped=N.createGround(THREE,{footways:paths},{},(x,n)=>x<4);
const clip=clipped.children[0].geometry,cp=clip.attributes.position;
assert.ok(clip.index.count>0);
for(const i of clip.index.array)assert.ok(cp.getX(i)<4);

for(const profile of ['afya-centre','national-archives','times-tower','source-office','otc-mall','railway-station']){
 const landmark=N.createLandmark(THREE,source,{sourceId:source.sourceId,profile},P.createPrism);
 const box=new THREE.Box3().setFromObject(landmark);near(box.min.x,80);near(box.max.x,120);near(box.max.y,105);
 assert.equal(JSON.stringify(source),original);
}
const shaders=[];
for(const lightFlavour of ['amber','ivory','cool','teal']){
 const material=N.facadeMaterial(THREE,{lightFlavour});
 const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};material.onBeforeCompile(shader);
 assert.ok(shader.fragmentShader.includes('occupied*uNairobiNight'));
 assert.ok(shader.fragmentShader.includes('cityWindow'));shaders.push(shader.fragmentShader);
}
assert.equal(new Set(shaders).size,4);
const paving=N.pavingMaterial(THREE,null,0xffffff),ps={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};paving.onBeforeCompile(ps);
assert.ok(ps.fragmentShader.includes('float joint='));assert.ok(ps.vertexShader.includes('vPaving=(modelMatrix'));
assert.equal(N.setNight(1),1);assert.equal(N.setNight(0),0);
console.log('PASS: new landmark envelopes unchanged, four distinct masked lighting flavours, running-bond paving shader, day/night clamp.');

for(const profile of ['heritage-stone','heritage-gallery','civic-stone']){
 const landmark=N.createLandmark(THREE,source,{sourceId:source.sourceId,profile},P.createPrism);
 const box=new THREE.Box3().setFromObject(landmark);near(box.min.x,80);near(box.max.x,120);near(box.max.y,105);
 assert.equal(JSON.stringify(source),original);
}
const context={trees:[{sourceId:'node/1',position:[5,10],heightM:5}],boundaries:[{sourceId:'way/2',points:[[20,20],[40,20]],heightM:1.3,kind:'fence'}]};
const saved=JSON.stringify(context),cg=N.createStreetscape(THREE,context);assert.equal(cg.userData.collision,false);assert.deepEqual(cg.userData.treeSources,['node/1']);assert.equal(JSON.stringify(context),saved);
const matrix=new THREE.Matrix4();cg.children.find(o=>o.userData.kind==='trunk').getMatrixAt(0,matrix);near(matrix.elements[12],5);near(matrix.elements[14],-10);
assert.ok(cg.children.length<=7);assert.throws(()=>N.createStreetscape(THREE,{trees:Array(401).fill(context.trees[0])}));
const study=N.createStreetStudy(THREE,{id:'fixture-roundabout',sourceIds:['way/1'],points:[[0,0],[2,0],[1,2],[0,0]]});
assert.equal(study.children[0].geometry.attributes.position.count,4);assert.equal(study.userData.type,'sourceStreetStudy');
console.log('PASS: heritage/civic envelope invariance, mapped instanced context, exact source-tree coordinates, bounded draw calls, source-only study overlays.');

const R=require('../tools/road_surface.js');
const edgeGeometry=new THREE.BufferGeometry();edgeGeometry.setAttribute('position',new THREE.Float32BufferAttribute([-2,0,0,2,0,0,-2,0,10,2,0,10],3));
const unchanged=Array.from(edgeGeometry.attributes.position.array);R.addEdgeAppearance(THREE,edgeGeometry);
assert.deepEqual(Array.from(edgeGeometry.attributes.roadEdge.array),[-1,1,-1,1]);assert.deepEqual(Array.from(edgeGeometry.attributes.position.array),unchanged);
console.log('PASS: asphalt edge appearance changes attributes only, never source coordinates or road widths.');
