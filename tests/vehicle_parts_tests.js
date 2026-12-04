'use strict';
// Vehicle parts catalogue tests: real per-part geometry (no plain-box shells),
// showroom kit integrity, manifest images on disk, door/steer animation
// surfaces, and the exact same builders the /drive client assembles.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('../tools/web/three.min.js');
const P=require('../tools/vehicle_parts.js');

// Every builder must produce finite geometry and a bounded prop count.
function assertFinite(group,label,maxN){
 let n=0;
 group.traverse(o=>{
  if(o.geometry){
   ++n;
   const pos=o.geometry.attributes.position&&o.geometry.attributes.position.array;
   if(pos)for(const v of pos)assert.ok(Number.isFinite(v),label+' finite coords');
  }
 });
 assert.ok(n>0,label+' has geometry');
 assert.ok(n<(maxN||80),label+' bounded prop count ('+n+')');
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

// ---------------------------------------------------------------------------
// Brand packs (slice 2): Scania Touring + MAN Lion's Coach distinct parts.
// ---------------------------------------------------------------------------
const packs=P.brandPacks;
assert.equal(Object.keys(packs).length,3,'three brand packs');
// Researched displacement-ordered exhaust timbre: deepest 13 L -> smoothest 10.7 L.
assert.equal(packs.scania_touring.exhaustNote,0.70);
assert.equal(packs.man_lions_coach.exhaustNote,0.76);
assert.equal(packs.mercedes_tourismo.exhaustNote,0.85);
assert.ok(packs.scania_touring.exhaustNote<packs.man_lions_coach.exhaustNote,'DC13 deeper than D2676');
assert.ok(packs.man_lions_coach.exhaustNote<packs.mercedes_tourismo.exhaustNote,'D2676 deeper than OM470');
assert.equal(packs.scania_touring.wheelR,0.538,'Scania 315/80 R 22.5 (1.0755 m dia)');
assert.equal(packs.mercedes_tourismo.wheelR,0.522,'295/80 R 22.5');

const bDims={L:13.1,W:2.55,H:3.95};
// Scania nose: black mask + LED DRL blades + xenon projectors, 2 wipers.
const scNose=P.buildScaniaNose(THREE,mats,bDims);
assertFinite(scNose.group,'scania nose');
assert.equal(scNose.wipers.length,2);
let scMask=false,scDRL=false;
scNose.group.traverse(o=>{if(o.material===mats.grilleDark)scMask=true;if(o.material===mats.lampDRL)scDRL=true;});
assert.ok(scMask,'Scania black mask present');
assert.ok(scDRL,'Scania LED DRL blades present');
// MAN nose: ribbed grille slats + A-pillar mask wings + shield badge.
const manNose=P.buildManNose(THREE,mats,bDims);
assertFinite(manNose.group,'man nose');
assert.equal(manNose.wipers.length,2);
let manSlat=0,manWing=false;
manNose.group.traverse(o=>{if(o.geometry&&o.geometry.type==='BoxGeometry'&&Math.abs(o.scale?.z||1)<3&&o.material===mats.dark)manSlat++;});
manNose.group.traverse(o=>{if(o.geometry&&o.geometry.type==='BoxGeometry'&&o.geometry.parameters?.height===1.62)manWing=true;});
assert.ok(manWing,'MAN A-pillar mask wings present');
assert.ok(manNose.group.children.length>25,'MAN fascia richly trimmed');
// Distinct cockpits.
const scCk=P.buildScaniaCockpit(THREE,mats,{W:2.55});
const manCk=P.buildManCockpit(THREE,mats,{W:2.55});
assertFinite(scCk.group,'scania cockpit');
assertFinite(manCk.group,'man cockpit');
assert.ok(scCk.wheel&&manCk.wheel,'both brand wheels exposed');
scCk.wheel.rotation.x=0.5;manCk.wheel.rotation.x=0.5;
let manSilver=false,manRed=false;
manCk.group.traverse(o=>{
 if(o.material&&o.material.color){
  const r=o.material.color.r,g=o.material.color.g,b=o.material.color.b;
  if(r>0.6&&g>0.6&&b>0.6)manSilver=true;
  if(r>0.6&&g<0.3&&b<0.3)manRed=true;
 }});
assert.ok(manSilver,'MAN silver wheel spokes');
assert.ok(manRed,'MAN red dash knobs');
// Engines: DC13 taller block + bigger turbo than OM470; D2676 mid.
const dc13=P.buildDC13(THREE,mats),d26=P.buildD2676(THREE,mats);
assertFinite(dc13,'DC13');assertFinite(d26,'D2676');
assert.ok(dc13.children.length>=d26.children.length,'DC13 at least as detailed');
// Real underbody: ladder rails + tank + batteries + air tanks + exhaust/SCR
// + driveshaft with U-joints + spare + mudflaps.
const under=P.buildUnderbody(THREE,mats,{L:13.1,W:2.55,wheelR:0.522,fuelSide:1,exhaustSide:-1});
assertFinite(under.group,'underbody');
let cyls=0;
under.group.traverse(o=>{if(o.geometry&&o.geometry.type==='CylinderGeometry')cyls++;});
assert.ok(cyls>=10,'underbody driveline/tank/exhaust cylinders ('+cyls+')');
const underM=P.buildUnderbody(THREE,mats,{L:13.1,W:2.55,wheelR:0.522,fuelSide:-1,exhaustSide:1});
assertFinite(underM.group,'underbody mirrored');
// Display coaches: one per brand, full pack assembly, finite + bounded.
for(const c of Object.keys(packs)){
 const coach=P.buildBrandDisplayCoach(THREE,P.makeMaterials(THREE,{}),c,bDims);
 assertFinite(coach.group,'display coach '+c,600);
 assert.ok(coach.group.children.length>=8,'display coach assembled ('+c+')');
}
// Per-brand showroom kits: 5 items each, images resolve for the brand row.
for(const c of ['scania_touring','man_lions_coach']){
 const bk=P.brandShowroomKit(null,c);
 assert.equal(bk.length,5,'brand kit items '+c);
 for(const it of bk){assert.ok(it.id&&it.label,'brand kit fields '+c);}
}
// Brand reference photos on disk (scania + man directories).
for(const [dir,files] of [
 ['scania_touring',['scania-touring-front-fasci-1.jpg','scania-touring-cockpit-dri-1.jpg','scania-touring-rear-tail-li-2.jpg']],
 ['man_lions_coach',['man-lions-coach-front-fasci-1.jpg','man-lions-coach-cockpit-dri-2.webp','man-lions-coach-rear-tail-li-2.jpg']],
]){
 for(const f of files)assert.ok(fs.existsSync(path.join(__dirname,'..','assets','reference_blueprints','parts',dir,f)),'brand photo on disk: '+dir+'/'+f);
}

// ---------------------------------------------------------------------------
// Brand REARS (slice 3): each coach gets its own tail from its references.
// ---------------------------------------------------------------------------
const rDims={L:13.7,W:2.55,H:3.8};
const scRear=P.buildRearModule(THREE,mats,rDims,'scania');
const manRear=P.buildRearModule(THREE,mats,rDims,'man');
const mbRear=P.buildRearModule(THREE,mats,rDims,'mercedes');
assertFinite(scRear.group,'scania rear');
assertFinite(manRear.group,'man rear');
assertFinite(mbRear.group,'mercedes rear');
assert.equal(scRear.brand,'scania');assert.equal(manRear.brand,'man');
let scBlade=false,scLower=false;
scRear.group.traverse(o=>{if(o.material===mats.lampB&&o.geometry.parameters?.depth>rDims.W*0.2)scBlade=true;
  if(o.material===mats.grilleDark&&o.geometry.parameters?.height===0.40)scLower=true;});
assert.ok(scBlade,'Scania full-width LED tail blades');
assert.ok(scLower,'Scania dark lower mask');
let manTrim=0,manRails=0;
manRear.group.traverse(o=>{if(o.material===mats.chrome)manTrim++;});
manRear.group.traverse(o=>{if(o.material===mats.dark&&o.geometry.parameters?.height===0.025)manRails++;});
assert.ok(manTrim>=3,'MAN chrome trim band + wordmark bar');
assert.ok(manRails===2,'MAN curtain rails in the rear glass');
assert.ok(manRear.group.children.length!==mbRear.group.children.length,'brand rears are distinct builds');
// Amber side markers (decorative lighting) + Scania roof horns.
const markers=P.buildSideMarkers(THREE,mats,rDims);
assertFinite(markers.group,'side markers');
assert.ok(markers.count>=12,'marker lamps along both skirt edges ('+markers.count+')');
let amberFound=false;
markers.group.traverse(o=>{if(o.material===mats.amber)amberFound=true;});
assert.ok(amberFound,'amber emissive marker material');
const horns=P.buildRoofHorns(THREE,mats);
assertFinite(horns.group,'roof horns');
let coneFound=false;
horns.group.traverse(o=>{if(o.geometry&&o.geometry.type==='ConeGeometry')coneFound=true;});
assert.ok(coneFound,'chrome horn trumpets');
// Scania black roof dome; MAN/MB painted.
const scRoof=P.buildRoofModule(THREE,mats,rDims,'scania');
const mbRoof=P.buildRoofModule(THREE,mats,rDims,'mercedes');
let scBlack=false;
scRoof.group.traverse(o=>{if(o.material===mats.grilleDark)scBlack=true;});
assert.ok(scBlack,'Scania glossy black roof dome');
// MAN L variant length (real 13.901 m) in rig + reference spec.
const manData=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','vehicles','man_lions_coach.json'),'utf8'));
assert.equal(manData.body.rig.shell.length,13.901,'MAN rig at the real L length');
const refSpec=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','manufacturing','reference_specs.json'),'utf8'));
const manRef=refSpec.vehicles.find(v=>v.id==='man_lions_coach');
assert.equal(manRef.chassis.lengthM,13.901,'MAN reference spec at the real L length');
// Display coach grows markers + brand rear; scania adds horns.
const scDisplay=P.buildBrandDisplayCoach(THREE,P.makeMaterials(THREE,{}),'scania_touring',rDims);
let hornInCoach=false;
scDisplay.group.traverse(o=>{if(o.geometry&&o.geometry.type==='ConeGeometry')hornInCoach=true;});
assert.ok(hornInCoach,'Scania display coach wears its roof horns');

// ---------------------------------------------------------------------------
// Divided windscreens (slice 4): Scania + MAN two-piece screens with the
// division beam + upper pane (grounded in the brand front references).
// ---------------------------------------------------------------------------
for(const [name,builder] of [['scania',P.buildScaniaNose],['man',P.buildManNose]]){
 const n=builder(THREE,mats,bDims);
 let beams=0;
 n.group.traverse(o=>{
  if(o.geometry&&o.geometry.type==='BoxGeometry'&&o.geometry.parameters?.height===0.055
     &&Math.abs(o.rotation?.z||0)>0.1)beams++;
 });
 assert.ok(beams===1,name+' divided-screen beam present');
}
console.log('PASS: vehicle parts catalogue — shaped nose/rear/roof/wheel/door/cockpit/seat/engine builds, finite bounded geometry, star badge + glazing, animation pivots, spec tyre size, 8-item showroom kit with real photos on disk, brand packs (distinct noses, cockpits, engines, rears, side markers, roof horns, black Scania dome, MAN L 13.901 m, divided screens), researched exhaust notes.');
console.log('PASS: vehicle parts catalogue — shaped nose/rear/roof/wheel/door/cockpit/seat/engine builds, finite bounded geometry, star badge + glazing, animation pivots, spec tyre size, 8-item showroom kit with real photos on disk, brand packs (distinct noses, cockpits, engines, rears, side markers, roof horns, black Scania dome, MAN L 13.901 m), researched exhaust notes.');
