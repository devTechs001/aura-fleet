'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min.js'),S=require('../tools/south_corridor.js');
if(!fs.existsSync('data/generated/nairobi-south-corridor.json')){console.log('SKIP: prepared batch08 source data unavailable');process.exit(0);}
const data=JSON.parse(fs.readFileSync('data/generated/nairobi-south-corridor.json')),cbd=JSON.parse(fs.readFileSync('data/generated/nairobi-cbd-stages.json')),before=JSON.stringify({data,cbd}),m=S.create(T,data,{cbd});
assert.equal(m.layers.airtelRoutes.children.length,12);assert.equal(m.inventory.airtelSourceTraces,12);assert.ok(m.targets['airtel-routes']);assert.equal(m.group.userData.airtelRoutes.connectionPolicy,'none-no-inferred-joins');
for(const r of data.airtelRoutes.approaches){
 const line=m.layers.airtelRoutes.children.find(o=>o.userData.sourceId===r.sourceId);assert.ok(line?.isLine);assert.equal(line.geometry.index,null);assert.equal(line.geometry.attributes.position.count,r.points.length);
 const p=line.geometry.attributes.position;for(let i=0;i<p.count;i++){assert.ok(Math.abs(p.getX(i)-r.points[i][0])<.001);assert.ok(Math.abs(-p.getZ(i)-r.points[i][1])<.001);assert.ok(Math.abs(p.getY(i)-.32)<.00001);}assert.ok(m.targets['trace:'+r.sourceId]);assert.equal(r.sourceNodeIds,null);assert.equal(r.widthM,null);
}
const appearance=m.group.userData.sameerFrontage.appearanceReview;assert.equal(appearance.model,'previous-office-showroom-reference');assert.equal(appearance.bodyTopM,22);
m.group.updateMatrixWorld(true);const v=new T.Vector3(),assets=m.group.userData.sameerFrontage.assets,meshes=m.layers.references.children.filter(o=>o.userData.geometryStatus==='wholly-artistic-reference-massing');
for(const a of assets.filter(a=>['building','glazing','roof'].includes(a.kind))){
 const mesh=meshes.find(o=>Math.abs(o.position.x-a.point[0])<.001&&Math.abs(o.position.z+a.point[1])<.001&&Math.abs(o.userData.sourceBuilding.heightM-a.height)<.001);assert.ok(mesh,a.name);const p=mesh.geometry.attributes.position;let min=Infinity,max=-Infinity;
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);min=Math.min(min,v.y);max=Math.max(max,v.y);}
 assert.ok(Math.abs(min-a.elevation)<.001,a.name+' base');assert.ok(Math.abs(max-a.elevation-a.height)<.001,a.name+' original flat envelope');
}
assert.equal(assets.filter(a=>a.name.startsWith('Office block')&&a.height===22).length,5);
assert.equal(assets.filter(a=>a.name.startsWith('Showroom podium')&&a.height===5).length,5);
assert.ok(m.group.userData.sameerFrontage.minimumClearanceM>=2);m.layers.airtelRoutes.visible=false;assert.equal(m.layers.ground.visible,true);assert.equal(JSON.stringify({data,cbd}),before);m.group.userData.dispose();
console.log('PASS: twelve separate exact source-line buffers; no invented edges/name/width/elevation; restored Sameer office/showroom/flat canopy envelopes; clearance/source immutability and isolated trace layer.');
