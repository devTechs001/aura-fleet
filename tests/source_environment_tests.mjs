import assert from 'node:assert/strict';
import {materialKey,roadBuffers,surfaceMaterial} from '../tools/source_city_materials.mjs';
import {pointForm,coverColor,disposeDetails,setDetailPresentation} from '../tools/source_map_details.mjs';
const tile={roads:[
 {highway:'footway',surface:'paving_stones',widthM:2,points:[[0,0],[10,0],[13,4]]},
 {highway:'path',surface:'unknown',widthM:1.2,points:[[-3,7],[-3,7],[2,-4]]},
 {highway:'residential',surface:'asphalt',widthM:6,points:[[3,5],[7,20]]}
]},before=JSON.stringify(tile),buffers=roadBuffers(tile);
assert.equal(JSON.stringify(tile),before);
// Independent old edge-ribbon equation: surfaces may change; vertices may not.
for(const road of tile.roads){const p=[],edge=[];for(let i=1;i<road.points.length;i++){
 const [ax,ay]=road.points[i-1],[bx,by]=road.points[i],len=Math.hypot(bx-ax,by-ay);if(!len)continue;
 const ox=-(by-ay)/len*road.widthM/2,oy=(bx-ax)/len*road.widthM/2;
 const corners=[[ax+ox,.03,-ay-oy],[ax-ox,.03,-ay+oy],[bx+ox,.03,-by-oy],[bx-ox,.03,-by+oy]];
 for(const j of [0,1,2,1,3,2]){p.push(...corners[j]);edge.push(j%2?-1:1);}
}assert.deepEqual(buffers[materialKey(road)],{positions:p,edges:edge});}
const source={sourceId:'node/42',kind:'tree',points:[[15,-22]],tags:{height:'8 m',diameter_crown:'4.5'}},snapshot=JSON.stringify(source);
assert.deepEqual(pointForm(source),{sourceId:'node/42',point:[15,-22],heightM:8,heightStatus:'source-tag-unverified',crownM:4.5,crownStatus:'source-tag-unverified'});
assert.equal(JSON.stringify(source),snapshot);
for(const height of ['bad','10000','-8','20 ft','NaN','0','1e3','8;9'])assert.equal(pointForm({...source,tags:{height}}).heightStatus,'illustrative-dimension');
assert.equal(pointForm({...source,kind:'lamp',tags:{height:'7'}}).heightM,7);
assert.notEqual(coverColor({kind:'green',tags:{landuse:'forest'}}),coverColor({kind:'green',tags:{landuse:'farmland'}}));
class Material{constructor(options){Object.assign(this,options);this.userData={};}}
for(const key of ['asphalt','concrete','pavers','paved','unknown','green','ground','water']){
 const m=surfaceMaterial({MeshStandardMaterial:Material},key,{road:true}),s={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};m.onBeforeCompile(s);
 assert.ok(s.vertexShader.includes('vSourceEdge=sourceEdge'));
 assert.ok(s.fragmentShader.includes('fwidth'));assert.equal(m.userData.sourceCondition,false);assert.equal(m.userData.visualEstimate,true);
}
const tree={userData:{detailKind:'tree'}},lamp={userData:{detailKind:'lamp',glowPreview:true},material:{}};
setDetailPresentation({children:[tree,lamp]},{trees:false,lamps:true,dusk:true});assert.equal(tree.visible,false);assert.equal(lamp.visible,true);assert.equal(lamp.material.emissiveIntensity,.65);
let geometries=0,materials=0;const shared={geometry:{dispose(){geometries++;}},material:{dispose(){materials++;}}};disposeDetails({traverse(fn){fn(shared);fn(shared);}});assert.equal(geometries,1);assert.equal(materials,1);
console.log('PASS source environment: exact road/path vertices, source point anchors/tags unchanged, honest dimensions/materials, layer/glow controls, shared resource disposal');
