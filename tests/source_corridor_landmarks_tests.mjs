import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {CORRIDOR_PROFILES,CORRIDOR_PARTS,corridorProfile,corridorPartProfile,corridorAliasMatches,isCorridorKind} from '../tools/source_corridor_landmarks.mjs';
import {tileLandmarkKind,makeLandmark,landmarkMaterials,inside,segmentDistance,disposePolish,validateCityPolish,landmarkAliasMatches,canonicalPolishKind} from '../tools/source_city_polish.mjs';
const require=createRequire(import.meta.url),T=require('../tools/web/three.min.js'),materials=landmarkMaterials(T),square=[[0,0],[60,0],[60,100],[0,100]],distance=(p,ring)=>Math.min(...ring.map((a,i)=>segmentDistance(p,a,ring[(i+1)%ring.length])));
const models=[];
for(const[sourceId,p]of Object.entries(CORRIDOR_PROFILES)){
 const tags={building:p.building||'yes',...(p.name?{name:p.name}:{}),...(p.levels?{'building:levels':p.levels}:{}),...(p.height?{height:p.height}:{}),...(p.shop?{shop:p.shop}:{})};
 const model={sourceId,tags,footprint:square.map(p=>p.slice()),heightM:p.kind==='sameer'?12:p.kind==='nextgen'?28.8:9.6,heightStatus:'synthetic'};
 assert.equal(tileLandmarkKind('nairobi',model),p.kind);assert.equal(corridorProfile('mombasa',model),null);assert.equal(corridorProfile('nairobi',{...model,tags:{}}),null);
 if(p.name)assert.equal(corridorProfile('nairobi',{...model,tags:{...tags,name:'Wrong building'}}),null);
 if(p.levels)assert.equal(corridorProfile('nairobi',{...model,tags:{...tags,'building:levels':'30'}}),null);
 assert(canonicalPolishKind(p.kind));models.push([model,p.kind]);
}
for(const[sourceId,p]of Object.entries(CORRIDOR_PARTS)){
 const model={sourceId,parentSourceId:p.parent,tags:p.levels?{'building:part':'yes','building:levels':p.levels}:{building:p.building},footprint:square.map(p=>p.slice()),heightM:p.levels?Number(p.levels)*3.2:9.6,minHeightM:0,heightStatus:p.levels?'inferred-3.2m-per-source-level':'inferred-default-9.6m',originLatLon:[-1.33,36.84],grid:[1,-3],holes:[],type:'landmark',profile:p.kind};
 assert.equal(corridorPartProfile(model),p.kind);if(p.kind==='parkside-tower')assert(landmarkAliasMatches('nairobi',model,'airtel centre'));if(p.kind==='ole-sereni')assert(landmarkAliasMatches('nairobi',model,'ole sereni'));if(p.kind==='emara')assert(landmarkAliasMatches('nairobi',model,'emara'));assert.equal(corridorPartProfile({...model,parentSourceId:'relation/1'}),null);assert.equal(corridorPartProfile({...model,tags:{}}),null);assert(!canonicalPolishKind(p.kind));models.push([model,p.kind]);
}
for(const[model,kind]of models){
 const snapshot=JSON.stringify(model),group=makeLandmark(T,model,kind,materials);let top=-Infinity,meshes=0;group.updateMatrixWorld(true);
 group.traverse(o=>{if(!o.isMesh)return;meshes++;assert.equal(o.userData.ranges[0].model,model);const pos=o.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){const p=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);top=Math.max(top,p.y);assert(p.toArray().every(Number.isFinite));assert(p.y>=-.0001&&p.y<=model.heightM+.0001);assert(inside([p.x,-p.z],model.footprint)||distance([p.x,-p.z],model.footprint)<.0001);}
 });assert.equal(JSON.stringify(model),snapshot);assert(Math.abs(top-model.heightM)<.001);assert(meshes<=50);assert.equal(group.userData.sourceEnvelopeUnchanged,true);assert.equal(group.userData.operatingStatusKnown,false);
 const geometries=new Set();group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);});let disposed=0;geometries.forEach(g=>g.addEventListener('dispose',()=>disposed++));disposePolish(group);assert.equal(disposed,geometries.size);
}
for(const sourceId of ['way/1589749372','way/1101875112','way/895826899','way/663142803','way/125141096','constructor','__proto__'])assert.equal(corridorProfile('nairobi',{sourceId,tags:{building:'yes',name:'NexGen Mall','building:levels':'9',shop:'mall'}}),null,'Never extrude outlines, name-only areas, landuse parcels, basement roads or unrelated Parkside House');
assert(landmarkAliasMatches('nairobi',{sourceId:'way/456321428'},'nextgen'));assert(landmarkAliasMatches('nairobi',{sourceId:'way/663146547'},'panari hotel'));assert(corridorAliasMatches('nairobi',{sourceId:'way/895824926'},'sameer'));assert(!corridorAliasMatches('nairobi',{sourceId:'way/895824926'},''));assert(!corridorAliasMatches('mombasa',{sourceId:'way/456321428'},'nextgen'));
const receipt={id:'synthetic',commit:'pin',compressedSha256:'pin',xmlSha256:'pin'},manifest={city:{id:'nairobi'},sourceReceipt:receipt},data={kind:'source-city-visual-polish',schemaVersion:1,city:'nairobi',manifestSha256:'pin',sourceReceipt:receipt,navigationReady:false,collision:false,roundabouts:[],landmarks:models.filter(([m])=>m.type==='landmark').map(([m])=>m),views:[]};
assert.equal(validateCityPolish(data,manifest,'pin'),data);
assert.throws(()=>validateCityPolish({...data,landmarks:data.landmarks.map(r=>({...r,parentSourceId:'relation/1'}))},manifest,'pin'));
assert.throws(()=>validateCityPolish({...data,landmarks:data.landmarks.map(r=>({...r,heightM:Infinity}))},manifest,'pin'));
assert.throws(()=>validateCityPolish({...data,views:[{sourceId:'way/895826899',type:'landmark'}]},manifest,'pin'));
for(const material of Object.values(materials))material.dispose();
console.log('PASS corridor studies: 7 canonical building gates, 7 relation-part gates, distinct material families, source-envelope bounds, no parcel/road/outline substitution, aliases, immutable input, stale/malformed-sidecar guards and complete geometry disposal.');
