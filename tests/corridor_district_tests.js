'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),D=require('../tools/corridor_district.js'),S=require('../tools/south_corridor.js'),F=require('../tools/corridor_frontage.js'),T=require('../tools/web/three.min.js');
const road={sourceId:'way/fixture',name:'Mombasa Road',points:[[-500,0],[500,0]]};road.ribbon=S.ribbon(road.points,9);
const saved=JSON.stringify(road),p=D.place([0,10],[road],40,30);assert.ok(p.displayShiftM>0&&p.displayShiftM<=180);assert.ok(p.minimumClearanceM>=3);assert.equal(JSON.stringify(road),saved);
const reversed={...road,points:[...road.points].reverse(),ribbon:S.ribbon([...road.points].reverse(),9)};assert.deepEqual(D.place([0,10],[reversed],40,30).polygon,p.polygon);
const obstacle=[[-30,20],[30,20],[30,50],[-30,50]],clear=D.place([0,10],[road],40,30,[obstacle]);assert.ok(F.polygonDistance(clear.polygon,obstacle)>=3);
for(const [anchor,roads,w,d]of [[[NaN,0],[road],40,30],[[0,10],[],40,30],[[0,10],[{...road,name:'Unknown'}],40,30],[[0,10],[road],200,30],[[0,10],[{...road,ribbon:[]}],40,30]])assert.throws(()=>D.place(anchor,roads,w,d));
assert.throws(()=>D.place([0,10],[road],40,30,[[[-1000,-1000],[1000,-1000],[1000,1000],[-1000,1000]]]),/No clear/);
if(fs.existsSync('data/generated/nairobi-south-corridor.json')){
 const data=JSON.parse(fs.readFileSync('data/generated/nairobi-south-corridor.json')),cbd=JSON.parse(fs.readFileSync('data/generated/nairobi-cbd-stages.json')),before=JSON.stringify({data,cbd});
 const model=S.create(T,data,{cbd}),district=model.group.userData.district;assert.equal(district.audit.length,4);assert.deepEqual(district.pending.map(p=>p.id),['agl','logistics-park']);assert.ok(!model.targets.agl&&!model.targets['logistics-park']);
 for(const key of ['nextgen','lab-allied','im-panari','toll-airtel','toll-nextgen','toll-assembly','sameer-gate'])assert.ok(model.targets[key]);
 for(const r of district.audit.filter(r=>r.polygon))assert.ok(r.minimumClearanceM>=3&&r.displayShiftM===0);
 assert.equal(district.audit.find(r=>r.id==='im-panari').geometryStatus,'area-label-only');assert.ok(model.targets['toll-assembly'].status.includes('neither a mapped toll plaza'));
 const gate=model.group.userData.sameerFrontage.assets.filter(a=>a.kind==='gatePier');assert.equal(gate.length,2);assert.ok(Math.abs(Math.abs(gate[0].local[1]-gate[1].local[1])-1.2-14)<1e-9);assert.ok(model.group.userData.sameerFrontage.assets.some(a=>a.kind==='guardhouse'));
 model.group.updateMatrixWorld(true);const mesh=model.layers.district.children.find(o=>o.userData.sourceBuilding);assert.ok(mesh);
 // Actual bowed prism vertices lie inside the audited oriented envelope.
 const r=district.audit.find(r=>r.id==='nextgen'),v=new T.Vector3(),pos=mesh.geometry.attributes.position;
 for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);const dx=v.x-r.centre[0],dn=-v.z-r.centre[1];assert.ok(Math.abs(dx*r.tangent[0]+dn*r.tangent[1])<=45.001);assert.ok(Math.abs(dx*r.normal[0]+dn*r.normal[1])<=31.001);assert.ok(v.y>=-.001&&v.y<=27);}
 model.layers.district.visible=false;assert.equal(model.layers.ground.visible,true);assert.equal(model.layers.references.visible,true);assert.equal(JSON.stringify({data,cbd}),before);model.group.userData.dispose();
 console.log('PASS: researched district integration; NextGen prism envelope; road/source-mass clearance; real 14 m artistic gate opening; area-only bank; pending sites not mapped; detached unplaced toll assembly and independent layers.');
}
console.log('PASS: bounded district reference placement, deterministic road direction, road/keep-out clearance, invalid inputs and impossible placement rejection.');
