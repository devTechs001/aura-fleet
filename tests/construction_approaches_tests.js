'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),S=require('../tools/south_construction.js');
const frame={referenceLat:-1.3064,referenceLon:36.8255,axes:'metres east/north; renderer x/up/-north'};
const b={sourceId:'fixture/candidate',identityStatus:'hospital-area-candidate-not-confirmed',heightStatus:'artistic',heightM:41.6,floors:13,footprint:[[-20,-10],[20,-10],[20,10],[-20,10]]};
const data={mapPlacement:false,navigationReady:false,frame,buildings:[b],contextBuildings:[],alignments:[{sourceId:'detailed/1',points:[[0,0],[50,0],[50,50]]}]};
const a={sourceId:'way/1',points:[[0,0],[30,0],[30,40]],stationsM:[0,30,70]},other={sourceId:'way/2',points:[[50,60],[100,60]],stationsM:[0,50]};
const approaches={frame,mapPlacement:false,navigationReady:false,collision:false,approaches:[a,other]},before=JSON.stringify({data,approaches});
assert.deepEqual(S.stationAt(a,50),{x:30,north:20,stationM:50,segment:1,tangent:[0,1]});
assert.equal(S.stationAt(a,-10).stationM,0);assert.equal(S.stationAt(a,1000).stationM,70);assert.equal(S.stationAt(a,NaN).stationM,0);
for(const bad of [{...a,stationsM:[0,30,30]},{...a,stationsM:[0,20,70]},{...a,points:[[0,0],null]},{...a,points:[[0,0],[NaN,0],[30,40]]}])assert.throws(()=>S.stationAt(bad,0));
assert.throws(()=>S.create(T,'approaches',data));assert.throws(()=>S.create(T,'approaches',data,{approaches:{...approaches,frame:{...frame,referenceLat:0}}}));
const group=S.create(T,'approaches',data,{approaches});
const simple=group.children.filter(o=>o.userData.evidenceLayer==='simplified'),detailed=group.children.filter(o=>o.userData.evidenceLayer==='detailed');
assert.equal(simple.length,2);assert.equal(detailed.length,1);assert.equal(group.userData.mapPlacement,false);assert.equal(group.userData.collision,false);
for(let i=0;i<2;i++){
 const source=approaches.approaches[i];assert.deepEqual(Array.from(simple[i].geometry.attributes.position.array),source.points.flatMap(p=>[p[0],.12,-p[1]]).map(v=>Math.fround(v)||0));
 assert.equal(simple[i].material.type,'LineDashedMaterial');assert.equal(simple[i].userData.sourceId,source.sourceId);
}
S.placeStation(group,a,50);const cursor=group.getObjectByName('approachStationCursor');assert.deepEqual(cursor.position.toArray(),[30,.3,-20]);
S.evidenceLayers(group,{simplified:false,detailed:true,buildings:false});assert.ok(simple.every(m=>!m.visible));assert.ok(detailed.every(m=>m.visible));
S.configure(group,{dimensions:false});assert.ok(detailed.every(m=>m.visible),'dimension switch must not hide evidence');
S.evidenceLayers(group);assert.ok(simple.every(m=>m.visible));
assert.equal(JSON.stringify({data,approaches}),before,'inspection never modifies retained coordinates, provenance or source arrays');
const geo=simple[0].geometry;let disposed=0;geo.addEventListener('dispose',()=>disposed++);group.userData.dispose();group.userData.dispose();assert.equal(disposed,1);
console.log('PASS: separate unmodified source traces, common-frame enforcement, bounded exact segment stationing, independent evidence layers and idempotent disposal.');
