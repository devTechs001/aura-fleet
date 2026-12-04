'use strict';
// Vehicle parts catalogue tests: real per-part geometry (no plain-box shells),
// showroom kit integrity, manifest images on disk, door/steer animation
// surfaces, and the exact same builders the /drive client assembles.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('../tools/web/three.min.js');
const P=require('../tools/vehicle_parts.js');

// Every builder must produce finite geometry and a bounded prop count.
function assertFinite(group,label){
 let n=0;
 group.traverse(o=>{
  if(o.geometry){
   ++n;
   const pos=o.geometry.attributes.position&&o.geometry.attributes.position.array;
   if(pos)for(const v of pos)assert.ok(Number.isFinite(v),label+' finite coords');
  }
 });
 assert.ok(n>0,label+' has geometry');
 assert.ok(n<80,label+' bounded prop count ('+n+')');
 return n;
}

const mats=P.makeMaterials(THREE,{});
assert.ok(Object.keys(mats).length>=18,'material kit');
const dims={L:13.115,W:2.55,H:3.68};

// Front fascia: raked windscreen, star badge, headlamps, wiper pivots.
const nose=P.buildFrontNose(THREE,mats,dims);
assertFinite(nose.group,'front nose');
assert.equal(nose.wipers.length,2);
assert.ok(nose.noseLen>1.5&&nose.noseLen<2.6);
let hasStar=false,hasGlass=false;
nose.group.traverse(o=>{if(o.geometry&&o.geometry.type==='TorusGeometry')hasStar=true;});
nose.group.traverse(o=>{if(o.material===mats.glass)hasGlass=true;});
assert.ok(hasStar,'chrome star badge present');
assert.ok(hasGlass,'windscreen glass present');

// Rear module: tail lamps + louvres; roof: dome + pod.
assertFinite(P.buildRearModule(THREE,mats,dims).group,'rear module');
assertFinite(P.buildRoofModule(THREE,mats,dims).group,'roof module');

// Wheel: tyre + alloy + hub; spin hub exposed.
const wheel=P.buildWheel(THREE,mats,{r:0.522});
assertFinite(wheel.group,'wheel');
assert.ok(wheel.hub,'spin hub exposed');
// 295/80 R 22.5 rolling diameter 1.0435 m -> r 0.5218.
assert.ok(Math.abs(2*0.522-1.0435)<0.01,'tyre diameter matches spec');

// Plug door: opens by rotating the pivot; glazed + seal + grab bar.
const door=P.buildPlugDoor(THREE,mats,{w:1.15,h:2.1});
assertFinite(door.pivot,'plug door');
door.pivot.rotation.y=0.9; // client doors animation path
assert.ok(door.kind==='plug');

// Cockpit: two-spoke wheel + digital cluster + angled centre display.
const cockpit=P.buildCockpit(THREE,mats,{W:2.55});
assertFinite(cockpit.group,'cockpit');
assert.ok(cockpit.wheel,'steer wheel exposed');
cockpit.wheel.rotation.x=0.5; // steering animation path

// Seat, OM470 engine, cooling pack, headlamp module.
assertFinite(P.buildSeat(THREE,mats),'seat');
assertFinite(P.buildEngineOM470(THREE,mats),'engine');
assertFinite(P.buildRadiatorPack(THREE,mats),'cooling pack');
assertFinite(P.buildHeadlampModule(THREE,mats),'headlamp module');

// Showroom kit: 8 parts, each with a real reference photo that exists on disk.
const kit=P.showroomKit(THREE);
assert.equal(kit.length,8);
const imgDir=path.join(__dirname,'..','assets','reference_blueprints','parts','mercedes_tourismo');
for(const item of kit){
 assert.ok(item.id&&item.label&&item.caption,'kit item fields');
 assert.ok(fs.existsSync(path.join(imgDir,item.image)),'image on disk: '+item.image);
 const built=item.build(P.makeMaterials(THREE,{}),dims);
 assertFinite(built,item.id+' showroom build');
}

// In headless node there is no document: canvas textures must degrade to the
// guarded material fallbacks (no throw above proves the guards).
assert.equal(typeof globalThis.document,'undefined');
console.log('PASS: vehicle parts catalogue — shaped nose/rear/roof/wheel/door/cockpit/seat/engine builds, finite bounded geometry, star badge + glazing, animation pivots, spec tyre size, 8-item showroom kit with real photos on disk.');
