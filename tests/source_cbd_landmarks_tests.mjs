import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { CBD_PROFILES, cbdProfile, cbdAliasMatches, canonicalPolishKind, cbdRoofPlan } from '../tools/source_cbd_landmarks.mjs';
import { tileLandmarkKind, makeLandmark, landmarkMaterials, inside, segmentDistance, disposePolish } from '../tools/source_city_polish.mjs';
const require=createRequire(import.meta.url),T=require('../tools/web/three.min.js');
const distance=(p,poly)=>Math.min(...poly.map((a,i)=>segmentDistance(p,a,poly[(i+1)%poly.length])));
const square=[[0,0],[60,0],[60,100],[0,100]],materials=landmarkMaterials(T);
for(const [sourceId,profile]of Object.entries(CBD_PROFILES)){
 const tags={building:'yes',...(profile.name?{name:profile.name}:{}),...(profile.wikidata?{wikidata:profile.wikidata}:{}),...(profile.amenity?{amenity:profile.amenity}:{}),...(profile.levels?{'building:levels':profile.levels}:{})};
 const height={afya:67.2,teleposta:120,nyayo:84}[profile.kind]||9.6;
 const b={sourceId,tags,footprint:square.map(p=>p.slice()),heightM:height,heightStatus:'synthetic-test-height'};
 assert.equal(cbdProfile('nairobi',b),profile.kind);assert.equal(tileLandmarkKind('nairobi',b),profile.kind);assert.equal(cbdProfile('mombasa',b),null);assert.equal(cbdProfile('nairobi',{...b,tags:{}}),null);
 if(profile.wikidata)assert.equal(cbdProfile('nairobi',{...b,tags:{...tags,wikidata:'wrong'}}),null);
 if(profile.name)assert.equal(cbdProfile('nairobi',{...b,tags:{...tags,name:'Unrelated building'}}),null);
 if(profile.levels)assert.equal(cbdProfile('nairobi',{...b,tags:{...tags,'building:levels':'4'}}),null);
 const before=JSON.stringify(b),group=makeLandmark(T,b,profile.kind,materials);
 assert.equal(JSON.stringify(b),before);assert(canonicalPolishKind(profile.kind));assert.equal(group.userData.sourceEnvelopeUnchanged,true);assert.equal(group.userData.historicReplica,false);
 group.updateMatrixWorld(true);let meshes=0,maxY=0;
 group.traverse(o=>{if(!o.isMesh)return;meshes++;assert.equal(o.userData.ranges[0].model,b);const pos=o.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
   const p=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
   assert(p.toArray().every(Number.isFinite));maxY=Math.max(maxY,p.y);
   assert(p.y>=-.0001&&p.y<=height+.0001,`${profile.kind} keeps source maximum height`);
   assert(inside([p.x,-p.z],b.footprint)||distance([p.x,-p.z],b.footprint)<.0001,`${profile.kind} stays inside retained plan`);
  }
 });assert(meshes>0&&meshes<=50);assert(Math.abs(maxY-height)<.001);
 if(profile.kind==='jamia'){assert.equal(group.userData.domes,3);assert.equal(group.userData.minarets,2);}
 if(profile.kind==='mcmillan'){assert.equal(group.userData.columns,6);assert.equal(group.userData.lions,2);}
 if(profile.kind==='mcmillan-wing'){assert.equal(group.userData.columns,0);assert.equal(group.userData.lions,0);}
 const geometry=new Set();group.traverse(o=>{if(o.geometry)geometry.add(o.geometry);});let disposed=0;geometry.forEach(g=>g.addEventListener('dispose',()=>disposed++));disposePolish(group);assert.equal(disposed,geometry.size);
}
for(const sourceId of ['way/123256650','way/123256654','way/123614166','constructor','__proto__','way/1']){
 assert.equal(cbdProfile('nairobi',{sourceId,tags:{building:'yes',name:'afya center','building:levels':'21'}}),null);
 assert.equal(cbdAliasMatches('nairobi',{sourceId},'afya'),false);
}
assert(cbdAliasMatches('nairobi',{sourceId:'way/1393762602'},'afya centre'));assert(cbdAliasMatches('nairobi',{sourceId:'way/101987509'},'telposta'));
assert(cbdAliasMatches('nairobi',{sourceId:'way/123357804'},'macmillan'));assert(!cbdAliasMatches('kisumu',{sourceId:'way/1393762602'},'afya'));
assert.deepEqual(cbdRoofPlan([[0,0],[5,0],[5,5],[0,5]],inside,distance),{domes:[],minarets:[]});
for(const m of Object.values(materials))m.dispose();
console.log('PASS CBD landmark studies: seven identity-gated source plans, reference aliases, distinct facade families, bounded roof/column/guardian detail, no source mutation, no OTC/Afya House substitution and complete geometry disposal.');
