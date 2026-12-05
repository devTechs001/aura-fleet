'use strict';
const assert=require('node:assert/strict'),F=require('../tools/corridor_frontage.js'),S=require('../tools/south_corridor.js'),T=require('../tools/web/three.min.js');
const square=(x,y,s=1)=>[[x,y],[x+s,y],[x+s,y+s],[x,y+s]];
assert.equal(F.polygonDistance(square(0,0),square(2,0)),1);
assert.equal(F.polygonDistance(square(0,0,4),square(1,1)),0);
assert.equal(F.polygonDistance(square(0,0),square(1,0)),0);
assert.equal(F.polygonDistance([[-2,-.1],[2,-.1],[2,.1],[-2,.1]],[[-.1,-2],[.1,-2],[.1,2],[-.1,2]]),0);
const guide={name:'Mombasa Road',sourceId:'way/test',points:[[-500,0],[500,0]]};guide.ribbon=S.ribbon(guide.points,9);
const before=JSON.stringify(guide),layout=F.layout([0,45],[guide]);assert.equal(JSON.stringify(guide),before);assert.ok(layout.minimumClearanceM>=2);assert.equal(layout.assets.filter(a=>a.kind==='building').length,10);
for(const kind of ['path','gabion','fence','tree','glazing','roof','drainBed'])assert.ok(layout.assets.some(a=>a.kind===kind));
const reversed={...guide,points:[...guide.points].reverse(),ribbon:S.ribbon([...guide.points].reverse(),9)};
assert.deepEqual(F.layout([0,45],[reversed]).assets.map(a=>a.polygon),layout.assets.map(a=>a.polygon));
const bend={name:'Side road',sourceId:'way/bend',points:[[110,0],[110,20]]};bend.ribbon=S.ribbon(bend.points,9);const shifted=F.layout([0,45],[guide,bend]);assert.ok(shifted.displayShiftM>0);assert.ok(shifted.minimumClearanceM>=2);
for(const roads of [[],[{...guide,ribbon:[]}],[{...guide,points:[[0,0],[NaN,0]]}],[{...guide,name:'Unknown road'}]])assert.throws(()=>F.layout([0,45],roads));
const blocked={name:'Unknown road',points:[[-500,60],[500,60]]};blocked.ribbon=S.ribbon(blocked.points,16);assert.throws(()=>F.layout([0,45],[guide,blocked]),/Cannot place/);
// Optional prepared-data integration: assert the rotated *rendered* prisms occupy audited footprints.
const fs=require('node:fs'),path='data/generated/nairobi-south-corridor.json';if(fs.existsSync(path)){
 const data=JSON.parse(fs.readFileSync(path)),cbd=JSON.parse(fs.readFileSync('data/generated/nairobi-cbd-stages.json')),saved=JSON.stringify({data,cbd}),m=S.create(T,data,{cbd}),audit=m.group.userData.sameerFrontage;
 assert.equal(data.buildings.length,107);assert.equal(cbd.buildings.length,137);assert.ok(audit.minimumClearanceM>=2);assert.equal(audit.roadGuideId,'way/1302600954');assert.equal(audit.displayShiftM,0);
 m.group.updateMatrixWorld(true);const meshes=m.layers.references.children.filter(o=>o.userData.geometryStatus==='wholly-artistic-reference-massing');
 for(const asset of audit.assets.filter(a=>['building','glazing','roof'].includes(a.kind))){
  const mesh=meshes.find(o=>Math.abs(o.position.x-asset.point[0])<1e-5&&Math.abs(o.position.z+asset.point[1])<1e-5&&Math.abs(o.userData.sourceBuilding.heightM-asset.height)<1e-5);assert.ok(mesh,asset.name);
  const positions=mesh.geometry.attributes.position,v=new T.Vector3();let maxError=0;
  for(let i=0;i<positions.count;i++){v.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);maxError=Math.max(maxError,Math.min(...asset.polygon.map(p=>Math.hypot(v.x-p[0],-v.z-p[1]))));}assert.ok(maxError<.001,asset.name+' true rendered corners match rotated audit: '+maxError);
 }
 assert.ok(m.layers.sameerDetails.children.length>0);m.layers.sameerDetails.visible=false;assert.equal(m.layers.references.visible,true);assert.equal(JSON.stringify({data,cbd}),saved);
 assert.ok(m.targets['nairobi-west']);assert.ok(m.targets['south-residential']);m.group.userData.dispose();
 console.log('PASS: prepared source inputs unchanged; all Sameer rotated prism corners match audited envelopes; 107 south/west + 137 CBD plans; independent frontage layer.');
}
console.log('PASS: polygon/containment/crossing/touching clearance; direction invariance; bounded landward adjustment; required detail types; invalid guides and impossible placement rejected.');
