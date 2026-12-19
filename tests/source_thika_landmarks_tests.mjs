import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {THIKA_REFERENCES,thikaProfile,thikaAliasMatches,validThikaReference,validThikaBuildingView,validKasaraniRecord} from '../tools/source_thika_landmarks.mjs';
import {makeLandmark,landmarkMaterials,tileLandmarkKind,canonicalPolishKind,landmarkAliasMatches,inside,segmentDistance,disposePolish,validateCityPolish} from '../tools/source_city_polish.mjs';
const T=createRequire(import.meta.url)('../tools/web/three.min.js'),materials=landmarkMaterials(T),footprint=[[0,0],[120,0],[120,90],[0,90]],hole=[[25,20],[95,20],[95,70],[25,70]];
const trm={sourceId:'way/321619732',name:'Thika Road Mall TRM',tags:{building:'supermarket',name:'Thika Road Mall TRM'},footprint,heightM:9.6,minHeightM:0},mountain={...trm,sourceId:'way/1075984950',name:'',tags:{building:'yes'}},stadium={sourceId:'relation/2353087',type:'landmark',profile:'kasarani',name:'Kasarani Stadium',tags:{building:'stadium',type:'multipolygon'},outerSourceId:'way/24709575',innerSourceId:'way/176241786',footprint,holes:[hole],heightM:9.6,minHeightM:0,heightStatus:'inferred-default-9.6m',originLatLon:[-1.24,36.88],grid:[4,2]};
assert.equal(tileLandmarkKind('nairobi',trm),'trm');assert.equal(tileLandmarkKind('nairobi',mountain),'mountain-mall');assert(validKasaraniRecord(stadium));
for(const b of [trm,mountain]){assert.equal(thikaProfile('nakuru',b),null);assert.equal(thikaProfile('nairobi',{...b,tags:{}}),null);assert(canonicalPolishKind(thikaProfile('nairobi',b)));}
assert(!canonicalPolishKind('kasarani'));assert(landmarkAliasMatches('nairobi',stadium,'moi international sports'));assert(!landmarkAliasMatches('nakuru',stadium,'moi international sports'));
for(const id of ['way/1212822215','node/473447881','way/326495545','way/24709575','constructor','__proto__'])assert.equal(thikaProfile('nairobi',{...trm,sourceId:id}),null);
assert.equal(thikaProfile('nairobi',{...trm,tags:{...trm.tags,name:'Wrong mall'}}),null);
assert(landmarkAliasMatches('nairobi',trm,'trm'));assert(thikaAliasMatches('nairobi',trm,'thika road'));assert(landmarkAliasMatches('nairobi',mountain,'mountain mall'));
const distance=(p,ring)=>Math.min(...ring.map((a,i)=>segmentDistance(p,a,ring[(i+1)%ring.length])));
for(const [model,kind]of [[trm,'trm'],[mountain,'mountain-mall'],[stadium,'kasarani']]){
 const before=JSON.stringify(model),group=makeLandmark(T,model,kind,materials);group.updateMatrixWorld(true);let top=-Infinity,meshes=0;
 const geometries=new Set();group.traverse(o=>{if(!o.geometry)return;if(o.isMesh)meshes++;geometries.add(o.geometry);const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){
  const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld),q=[v.x,-v.z];top=Math.max(top,v.y);assert(v.toArray().every(Number.isFinite));assert(v.y>=-.001&&v.y<=model.heightM+.001);assert(inside(q,footprint)||distance(q,footprint)<.001);if(kind==='kasarani')assert(!inside(q,hole)||distance(q,hole)<.001);
 }});assert(Math.abs(top-model.heightM)<.001);assert(meshes<=12);assert.equal(JSON.stringify(model),before);if(kind==='kasarani')assert(group.userData.sourceOpeningUnchanged);
 let disposed=0;geometries.forEach(g=>g.addEventListener('dispose',()=>disposed++));disposePolish(group);assert.equal(disposed,geometries.size);
}
const views=Object.entries(THIKA_REFERENCES).map(([sourceId,v])=>({...v,sourceId,heightM:0,cameraOnly:true}));for(const v of views){assert(validThikaReference(v));assert(!validThikaReference({...v,cameraOnly:false}));assert(!validThikaReference({...v,latLon:[0,0]}));}
const buildingView={sourceId:'way/1075984950',name:'Mountain Mall',type:'source-building-view',evidenceNodeSourceId:'node/3336751358',identityStatus:'source-poi-contained-in-canonical-plan',heightM:9.6,heightStatus:'inferred-default-9.6m',tileId:'x3_y2',tags:{building:'yes'},latLon:[-1.2327114,36.87381706666667],spanM:60};assert(validThikaBuildingView(buildingView));assert(!validThikaBuildingView({...buildingView,evidenceNodeSourceId:'node/1'}));
const receipt={id:'test',commit:'pin',compressedSha256:'pin',xmlSha256:'pin'},manifest={city:{id:'nairobi'},sourceReceipt:receipt},data={kind:'source-city-visual-polish',schemaVersion:1,city:'nairobi',manifestSha256:'pin',sourceReceipt:receipt,navigationReady:false,collision:false,roundabouts:[],landmarks:[stadium],views,buildingViews:[buildingView]};
assert.equal(validateCityPolish(data,manifest,'pin'),data);
for(const invalid of [{...data,landmarks:[{...stadium,holes:[]}]},{...data,landmarks:[{...stadium,innerSourceId:'way/1'}]},{...data,views:[{...views[0],heightM:30}]},{...data,views:[views[0],views[0]]},{...data,buildingViews:[{...buildingView,tileId:'x0_y0'}]}])assert.throws(()=>validateCityPolish(invalid,manifest,'pin'));
Object.values(materials).forEach(m=>m.dispose());
console.log('PASS Thika studies: named TRM / POI-associated Mountain gates, Kasarani source hole and height preserved, bounded vertices, immutable source, geometry disposal, source-only camera references, no site/parking extrusion, aliases and malformed-sidecar rejection.');
