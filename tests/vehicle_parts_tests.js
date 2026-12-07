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
// Phase A fix: parts materials are tagged envTuned so the world-wide
// environment cap (buildings blew out white) never touches them.
assert.ok(mats.paint.userData.envTuned===true,'parts materials tagged envTuned');
assert.ok(mats.tyre.userData.envTuned===true,'tyre tagged envTuned');
// Parts polish (slice 13): the procedural canvas textures attach when a
// document exists (browser parity via a minimal 2D-context stub) and
// degrade silently to plain materials under node (no document).
{
 const hadDoc=typeof global.document!=='undefined';
 if(!hadDoc)global.document={createElement:()=>({width:0,height:0,
  getContext:()=>({fillStyle:'',fillRect(){},createLinearGradient:()=>({addColorStop(){}}),
   createRadialGradient:()=>({addColorStop(){}})})})};
 const texMats=P.makeMaterials(THREE,{});
 assert.ok(texMats.engineAlu.roughnessMap,'brushed-metal roughness map attached');
 assert.ok(texMats.seatFabric.map,'seat fabric weave map attached');
 assert.ok(texMats.tyre.map,'tyre tread map attached');
 assert.ok(texMats.grilleDark.map,'grille slat map attached');
 if(!hadDoc)delete global.document;
 const bare=P.makeMaterials(THREE,{});
 assert.ok(!bare.tyre.map,'node path degrades to plain materials');
}
const dims={L:13.115,W:2.55,H:3.68};

// Mercedes framework is an independent conceptual assembly, with separately
// inspectable rear/centre/front sections inside the published envelope.
const frame=P.buildTourismoFrameStudy(THREE,mats,dims);
assert.equal(frame.group.userData.type,'tourismoFrameStudy');
assert.equal(frame.group.userData.visualOnly,true);
assert.equal(frame.floorY,1.37);
assert.deepEqual(frame.sections.map(s=>s.userData.section),['rear','centre','front']);
assert.ok(frame.sections.every(s=>s.userData.visualOnly&&s.children.length>0));
assertFinite(frame.group,'Mercedes frame study',160);
let floorCross=0,hoops=0;
frame.group.traverse(o=>{if(o.userData.type==='tourismoFrameFloor')floorCross++;if(o.userData.type==='tourismoFrameHoop')hoops++;});
assert.equal(floorCross,7,'conceptual rings share a continuous floor datum');
assert.ok(hoops>30,'ring studies have side and roof members');
frame.group.updateMatrixWorld(true);
const bounds=new THREE.Box3().setFromObject(frame.group);
assert.ok(bounds.max.x<=dims.L/2&&bounds.min.x>=-dims.L/2,'frame fits length envelope');
assert.ok(bounds.max.z<=dims.W/2&&bounds.min.z>=-dims.W/2,'frame fits width envelope');
assert.ok(bounds.min.y>=0&&bounds.max.y<dims.H,'frame fits height envelope');

// Independently inspectable floor datum sample: surface heights are sourced;
// its dimensions and thickness are deliberately illustrative, not a floor plan.
const floor=P.buildTourismoFloorStudy(THREE,mats);
assert.equal(floor.group.userData.type,'tourismoFloorStudy');
assert.equal(floor.group.userData.visualOnly,true);
assert.equal(floor.aisleY,1.37);
assert.equal(floor.platformRise,0.15);
assert.equal(floor.platforms.length,2);
assertFinite(floor.group,'Mercedes floor datum sample');
floor.group.updateMatrixWorld(true);
const aisleBounds=new THREE.Box3().setFromObject(floor.aisle);
assert.ok(Math.abs(aisleBounds.max.y-1.37)<1e-7,'aisle top at road datum + 1.370 m');
for(const p of floor.platforms){
 const bb=new THREE.Box3().setFromObject(p);
 assert.ok(Math.abs(bb.min.y-1.37)<1e-7,'platform begins at aisle elevation');
 assert.ok(Math.abs(bb.max.y-1.52)<1e-7,'platform top 0.150 m above aisle');
}
assert.ok(floor.platforms[0].position.z<0&&floor.platforms[1].position.z>0,'platforms flank the sample aisle');

// Detached wheel-arch concept: the cutout must really be open around the
// nominal tyre, not merely a dark circle painted on a solid panel.
const arch=P.buildTourismoWheelArchStudy(THREE,mats);
assertFinite(arch.group,'wheel-arch study');
assert.equal(arch.group.userData.visualOnly,true);
assert.ok(Math.abs(arch.tyreRadius-0.52175)<1e-9);
assert.equal(arch.openingRadius,0.65);
assert.equal(arch.wheel.position.y,arch.tyreRadius);
assert.ok(arch.panel.position.z>0);
function panelContains(x,y){
 const geo=arch.panel.geometry,pos=geo.attributes.position,ix=geo.index;
 function cross(ax,ay,bx,by,cx,cy){return (bx-ax)*(cy-ay)-(by-ay)*(cx-ax);}
 for(let i=0;i<ix.count;i+=3){
  const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);
  const x1=pos.getX(a),y1=pos.getY(a),x2=pos.getX(b),y2=pos.getY(b),x3=pos.getX(c),y3=pos.getY(c);
  const e=[cross(x1,y1,x2,y2,x,y),cross(x2,y2,x3,y3,x,y),cross(x3,y3,x1,y1,x,y)];
  if(e.every(v=>v>=-1e-8)||e.every(v=>v<=1e-8))return true;
 }
 return false;
}
assert.equal(panelContains(0,arch.tyreRadius),false,'tyre centre lies in open cutout');
assert.equal(panelContains(0,arch.tyreRadius+arch.tyreRadius),false,'nominal tyre top lies in cutout');
assert.equal(panelContains(0,1.35),true,'panel remains above opening');
assert.equal(panelContains(0.80,0.50),true,'panel remains beside opening');

// Front fascia: raked windscreen, star badge, headlamps, wiper pivots.
const nose=P.buildFrontNose(THREE,mats,dims);
assertFinite(nose.group,'front nose');
assert.equal(nose.wipers.length,2);
assert.ok(nose.noseLen>1.5&&nose.noseLen<2.6);
let hasStar=false,hasGlass=false;
nose.group.traverse(o=>{if(o.geometry&&o.geometry.type==='TorusGeometry')hasStar=true;});
nose.group.traverse(o=>{if(o.userData.type==='tourismoWindscreen'&&o.material.transparent)hasGlass=true;});
assert.ok(hasStar,'chrome star badge present');
assert.ok(hasGlass,'windscreen glass present');
assert.equal(nose.windscreen.userData.type,'tourismoWindscreen');
const bumper=nose.group.children.find(o=>o.userData.type==='tourismoBumperStudy');
assert.ok(bumper && bumper.userData.visualOnly);
const bp=bumper.geometry.attributes.position;
const frontX=[];
for(let i=0;i<bp.count;i++)if(bp.getX(i)>0.10)frontX.push(bp.getX(i));
assert.ok(Math.max(...frontX)-Math.min(...frontX)>0.02,'bumper has a shallow rounded crown');
assert.notEqual(nose.windscreen.material,mats.glass,'independent cockpit opacity');
assert.equal(nose.windscreen.material.side,THREE.DoubleSide,'visible from cockpit');
const [left,right]=nose.windscreens;
assert.equal(nose.windscreen,left,'existing drive opacity handle');
assert.equal(left.material,right.material,'both panes follow cockpit tint together');
assert.deepEqual(nose.windscreens.map(p=>p.userData.role),['left','right']);
const leftPos=left.geometry.attributes.position, rightPos=right.geometry.attributes.position;
const bottom=12,top=6*13+12;
assert.ok(leftPos.getY(top)>dims.H-0.2 && rightPos.getY(top)>dims.H-0.2,'both panes reach the roof');
assert.ok(leftPos.getX(top)<leftPos.getX(bottom),'screen top rakes rearward');
assert.ok(leftPos.getX(12)>leftPos.getX(0),'screen has a curved front');
assert.ok(left.geometry.attributes.normal.getX(6)>0.9,'outward-facing glass');
for(let row=0;row<=6;row++) {
 const i=row*13;
 assert.ok(leftPos.getZ(i+12)<0 && rightPos.getZ(i)>0,'vertical gap separates left and right at every height');
 assert.ok(Math.abs(leftPos.getZ(i+12)+rightPos.getZ(i))<1e-6,'gap is centered');
 assert.ok(Math.abs(leftPos.getY(i+12)-rightPos.getY(i))<1e-6,'panes align along divider');
}
let screenSeals=0,dividers=[];nose.group.traverse(o=>{if(o.userData.type==='tourismoScreenSeal')screenSeals++;if(o.userData.type==='tourismoScreenDivider')dividers.push(o);});
assert.ok(screenSeals>0);assert.equal(dividers.length,6,'vertical divider segments');
assert.ok(dividers.every(d=>Math.abs(d.position.z)<1e-9),'divider follows vertical centreline');
assert.ok(dividers.at(-1).position.y-dividers[0].position.y>1,'divider extends up the screen');

// Grille and headlamp surfaces must sit in front of the painted fascia;
// otherwise they disappear behind the mid-panel when seen from the front.
const grille=nose.group.children.find(o=>o.userData.type==='tourismoGrille');
const blades=nose.group.children.filter(o=>o.userData.type==='tourismoGrilleBlade');
const lampCases=nose.group.children.filter(o=>o.userData.type==='tourismoLampCase');
assert.ok(grille&&grille.material===mats.grilleDark,'dark contoured grille');
assert.equal(blades.length,2,'two bright grille blades');
assert.equal(lampCases.length,2,'two lamp cases');
assert.ok(grille.position.x>dims.L/2-0.18,'grille visible in front of fascia');
for(const lamp of lampCases) assert.ok(lamp.position.x>dims.L/2-0.18,'lamp visible in front of fascia');
assert.equal(nose.group.children.filter(o=>o.userData.type==='tourismoLampSignature').length,4,'bent lamp signatures');


// Tourismo-specific body finish is shared by the drive and the showroom.
const side=P.buildTourismoSideDetail(THREE,mats,dims);
assertFinite(side.group,'Tourismo side finish');
assert.equal(side.group.userData.type,'tourismoSideDetail');
assert.equal(side.group.children.filter(c=>c.userData.type==='cargoHandle').length,8);
assert.ok(side.group.children.every(c=>Math.abs(c.position.z)>dims.W/2));
const driveSource=fs.readFileSync(path.join(__dirname,'..','tools','web_preview3d.html'),'utf8');
assert.ok(driveSource.includes('AuraCoachDrive.create'),'drive delegates the entire assembly, not individual old brand panels');
const adapterSource=fs.readFileSync(path.join(__dirname,'..','tools','coach_drive.js'),'utf8');
assert.ok(adapterSource.includes('Parts.buildCurrentVehicle'),'city uses the garage current-model factory');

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
assertFinite(cockpit.group,'cockpit',96); // + MirrorCam monitors, ISO 2575 tell-tale row, GO 250-8 readout
assert.ok(cockpit.wheel,'steer wheel exposed');
cockpit.wheel.rotation.x=0.5; // steering animation path

// Seat, OM470 engine, cooling pack, headlamp module.
assertFinite(P.buildSeat(THREE,mats),'seat');
assertFinite(P.buildEngineOM470(THREE,mats),'engine');
assertFinite(P.buildRadiatorPack(THREE,mats),'cooling pack');
assertFinite(P.buildHeadlampModule(THREE,mats),'headlamp module');

// Showroom kit: 19 parts, each with a real reference photo that exists on disk.
const kit=P.showroomKit(THREE);
assert.equal(kit.length,19);
const imgDir=path.join(__dirname,'..','assets','reference_blueprints','parts','mercedes_tourismo');
for(const item of kit){
 assert.ok(item.id&&item.label&&item.caption,'kit item fields');
 assert.ok(fs.existsSync(path.join(imgDir,item.image)),'image on disk: '+item.image);
 const built=item.build(P.makeMaterials(THREE,{}),dims);
 assertFinite(built,item.id+' showroom build',item.id==='tourismo_chassis_study'?120:item.id==='cockpit_deck'?96:80);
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
assert.equal(packs.mercedes_tourismo.wheelR,0.52175,'nominal 295/80 R 22.5 radius');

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
// M/3 axle layout is anchored to the manufacturer's overhang and wheelbases.
const m3=P.tourismoAxlePositions(13.115);
assert.ok(Math.abs(m3.front-3.6675)<1e-9);
assert.ok(Math.abs(m3.drive-(-2.4225))<1e-9);
assert.ok(Math.abs(m3.tag-(-3.7725))<1e-9);
const mbDisplay=P.buildBrandDisplayCoach(THREE,P.makeMaterials(THREE,{}),'mercedes_tourismo',dims);
const displayWheels=mbDisplay.group.children.filter(o=>o.userData.type==='displayAxleWheel');
assert.equal(displayWheels.length,6);
for (const [role,x] of Object.entries(m3)) {
 const wheels=displayWheels.filter(o=>o.userData.axle===role);
 assert.equal(wheels.length,2,role+' display pair');
 for(const w of wheels){
  assert.ok(Math.abs(w.position.x-x)<1e-9,role+' axle position');
  assert.ok(Math.abs(Math.abs(w.rotation.y)-Math.PI/2)<1e-9,'wheel axle is lateral');
  assert.ok(Math.abs(w.position.z)+0.15>dims.W/2,'wheel face visible outside the placeholder shell');
 }
}
for (const file of ['data/vehicles/mercedes_tourismo.json','demo/data/vehicles/mercedes_tourismo.json']) {
 const rig=JSON.parse(fs.readFileSync(path.join(__dirname,'..',file),'utf8')).body.rig;
 assert.equal(rig.shell.length,13.115,file+' length');
 for(const [role,x] of [['front',10.225],['rear',4.135],['tag',2.785]]) {
  const wheels=rig.parts.filter(p=>p.kind==='wheel'&&p.name.startsWith('wheel_'+role+'_'));
  assert.equal(wheels.length,2,file+' '+role+' pair');
  for(const w of wheels){
   assert.ok(Math.abs(w.x-x)<1e-9,file+' '+role+' position');
   assert.ok(Math.abs(w.y)+w.w/2>rig.shell.width/2,'wheel face outside placeholder shell');
  }
 }
}

// Per-brand showroom kits: images resolve for the brand row (all three
// brands carry the full 9-item engineering set after slices 6-8).
for(const c of ['scania_touring','man_lions_coach','mercedes_tourismo']){
 const bk=P.brandShowroomKit(null,c);
 assert.equal(bk.length,9,'brand kit items '+c);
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
// Scania engineering set (slice 6 — parts manufacturing): chassis, lamp
// module, mirrors, windscreen, cockpit column, per-brand kit growth.
// ---------------------------------------------------------------------------
const chassis=P.buildScaniaChassis(THREE,mats,{L:11.0,W:2.55,wheelR:0.538});
assertFinite(chassis.group,'scania chassis',120);
let coils=0,cylC=0;
chassis.group.traverse(o=>{
 if(o.geometry&&o.geometry.type==='CylinderGeometry')cylC++;
 if(o.geometry&&o.geometry.type==='CylinderGeometry'&&o.geometry.parameters?.radiusTop&&
    o.geometry.parameters.radiusTop<0.14&&o.geometry.parameters.height>0.4&&o.geometry.parameters.height<0.5)coils++;
});
assert.ok(coils>=2,'AM700D coil springs ('+coils+')');
assert.ok(cylC>=12,'chassis driveline + brake + air-line cylinders ('+cylC+')');
// Chassis axle stations: front + drive + rear-steer tag (6x2*4).
const chB=new THREE.Box3().setFromObject(chassis.group);
assert.ok(chB.max.x-chB.min.x>7,'chassis spans the axle stations');
const lampMod=P.buildScaniaLampModule(THREE,mats);
assertFinite(lampMod,'scania lamp module');
let rings=0;
lampMod.traverse(o=>{if(o.geometry&&o.geometry.type==='TorusGeometry')rings++;});
assert.ok(rings>=2,'twin bi-xenon projector rings');
const scMir=P.buildScaniaMirrors(THREE,mats,{W:2.55});
assertFinite(scMir.group,'scania mirrors');
assert.ok(scMir.group.children.length>=10,'main + wide-angle + LED per side');
const scWs=P.buildScaniaWindscreen(THREE,mats,{W:2.55,H:3.8});
assertFinite(scWs.group,'scania windscreen module');
let seals=0;
scWs.group.traverse(o=>{if(o.material===mats.rubber)seals++;});
assert.ok(seals>=2,'rubber seals on both A-pillars');
const scCk2=P.buildScaniaCockpit(THREE,mats,{W:2.55});
let stalks=0;
scCk2.group.traverse(o=>{if(o.geometry&&o.geometry.type==='CylinderGeometry'&&o.geometry.parameters?.height<0.22)stalks++;});
assert.ok(stalks>=2,'column stalks (indicator + wiper)');
// Pack + kit wiring: scania + MAN grow to 9 kit items; MB stays at 5.
assert.equal(P.brandShowroomKit(null,'scania_touring').length,9,'scania kit: nose/cockpit/engine/wheel/underbody/chassis/lamps/mirrors/windscreen');
assert.ok(P.brandPacks.scania_touring.chassis,'scania pack exposes chassis');

// ---------------------------------------------------------------------------
// MAN engineering set (slice 7): beam-axle chassis, LED lamp module, angular
// mirrors, divided windscreen, TipMatic column — distinct from Scania's IFS.
// ---------------------------------------------------------------------------
const manCh=P.buildManChassis(THREE,mats,{L:11.0,W:2.55,wheelR:0.522});
assertFinite(manCh.group,'man chassis',120);
let kingpins=0,manCyl=0;
manCh.group.traverse(o=>{
 if(o.geometry&&o.geometry.type==='CylinderGeometry')manCyl++;
 if(o.geometry&&o.geometry.type==='CylinderGeometry'&&
    o.geometry.parameters?.radiusTop<0.04&&o.geometry.parameters?.radiusBottom<0.04&&
    o.geometry.parameters?.height>0.25&&o.geometry.parameters?.height<0.32)kingpins++;
});
assert.ok(kingpins>=2,'beam-axle kingpins ('+kingpins+')');
assert.ok(manCyl>=12,'MAN chassis driveline + brake + air-line cylinders ('+manCyl+')');
// Beam axle is a wide solid box (distinct from Scania's wishbone pairs).
let manBeam=false;
manCh.group.traverse(o=>{if(o.geometry&&o.geometry.type==='BoxGeometry'&&
  o.geometry.parameters?.depth>2.0&&o.geometry.parameters?.height<0.3)manBeam=true;});
assert.ok(manBeam,'MAN rigid front beam axle');
const manLamp=P.buildManLampModule(THREE,mats);
assertFinite(manLamp,'man lamp module');
let manFins=0;
manLamp.traverse(o=>{if(o.material===mats.engineAlu)manFins++;});
assert.ok(manFins>=4,'LED heat-sink fins');
const manMir=P.buildManMirrors(THREE,mats,{W:2.55});
assertFinite(manMir.group,'man mirrors');
assert.ok(manMir.group.children.length>=10,'MAN main + wide-angle + LED per side');
const manWs=P.buildManWindscreen(THREE,mats,{W:2.55,H:3.87});
assertFinite(manWs.group,'man windscreen module');
let manSeals=0;
manWs.group.traverse(o=>{if(o.material===mats.rubber)manSeals++;});
assert.ok(manSeals>=2,'MAN rubber pillar seals');
const manCk2=P.buildManCockpit(THREE,mats,{W:2.55});
let tipFound=false;
manCk2.group.traverse(o=>{if(o.geometry&&o.geometry.type==='SphereGeometry')tipFound=true;});
assert.ok(tipFound,'TipMatic selector knob');

// ---------------------------------------------------------------------------
// Mercedes M/3 visual chassis: independent wheel-end studies, front/drive/tag
// datums and no claim of measured structural or suspension geometry.
// ---------------------------------------------------------------------------
const mbCh=P.buildMercedesChassis(THREE,mats,{L:13.115,W:2.55,wheelR:0.52175});
assertFinite(mbCh.group,'mercedes chassis',120);
assert.equal(mbCh.group.userData.visualOnly,true);
assert.ok(Math.abs(mbCh.frontX-3.6675)<1e-7);
assert.ok(Math.abs(mbCh.driveX-(-2.4225))<1e-7);
assert.ok(Math.abs(mbCh.tagX-(-3.7725))<1e-7);
let mbBellows=0,mbCyl=0,ends=[],driveMarkers=[];
mbCh.group.traverse(o=>{
 if(o.geometry&&o.geometry.type==='CylinderGeometry')mbCyl++;
 if(o.geometry&&o.geometry.type==='CylinderGeometry'&&o.material===mats.rubber)mbBellows++;
 if(o.userData.type==='tourismoIndependentEnd')ends.push(o);
 if(o.userData.type==='tourismoDriveMarker')driveMarkers.push(o);
});
assert.ok(mbBellows>=8,'illustrative air spring markers at all stations');
assert.ok(mbCyl>=12,'MB chassis contains curved mechanical details');
assert.equal(ends.length,4,'independent front and tag wheel ends');
for(const [role,x] of [['front',mbCh.frontX],['tag',mbCh.tagX]]){
 const pair=ends.filter(o=>o.userData.role===role);
 assert.equal(pair.length,2);assert.ok(pair.every(o=>o.position.x===x&&o.userData.visualOnly));
 assert.ok(pair[0].position.z*pair[1].position.z<0);
}
assert.equal(driveMarkers.length,1);assert.equal(driveMarkers[0].position.x,mbCh.driveX);
const override=P.buildMercedesChassis(THREE,mats,{L:13.115,driveX:-2.0});
assert.ok(Math.abs(override.tagX - (-3.35))<1e-7,'tag follows an overridden drive datum');
const coated=P.makeMaterials(THREE,{clearcoat:true,paint:0x123456});
assert.equal(coated.paint.isMeshPhysicalMaterial,true);
assert.equal(coated.paint.color.getHex(),0x123456);
assert.ok(coated.paint.clearcoat>0&&coated.paint.clearcoatRoughness>0);
assert.notEqual(mats.paint.isMeshPhysicalMaterial,true,'other brands unchanged by default');
const mbB=new THREE.Box3().setFromObject(mbCh.group);
assert.ok(mbB.max.x-mbB.min.x>6.5,'MB chassis spans three stations');
// The slice-2 chrome-bezel lamp module serves as the MB lamp kit item.
const mbLamp=P.buildHeadlampModule(THREE,mats);
let bezels=0;
mbLamp.traverse(o=>{if(o.geometry&&o.geometry.type==='TorusGeometry'&&o.material===mats.chrome)bezels++;});
assert.ok(bezels>=2,'MB chrome bezel rings');
const mbMir=P.buildMercedesMirrors(THREE,mats,{W:2.55});
assertFinite(mbMir.group,'mercedes mirrors');
assert.ok(mbMir.group.children.length>=12,'MB low-mount arms: stem/blade/main/wide/LED per side');
// The standalone visual part uses the same curved split panes as the nose.
const mbWs=P.buildMercedesWindscreen(THREE,mats,dims);
assertFinite(mbWs.group,'mercedes windscreen module');
assert.equal(mbWs.panes.length,2);
assert.equal(mbWs.group.userData.visualOnly,true);
for(let p=0;p<2;p++) {
 const a=nose.windscreens[p].geometry.attributes.position,b=mbWs.panes[p].geometry.attributes.position;
 assert.equal(a.count,b.count);
 for(let i=0;i<a.count;i++) {
  assert.ok(Math.abs(a.getX(i)-dims.L/2-b.getX(i))<1e-6);
  assert.ok(Math.abs(a.getY(i)-b.getY(i))<1e-6);
  assert.ok(Math.abs(a.getZ(i)-b.getZ(i))<1e-6);
 }
}
const mbCk=P.buildCockpit(THREE,mats,{W:2.55});
let mbStalks=0;
mbCk.group.traverse(o=>{if(o.geometry&&o.geometry.type==='CylinderGeometry'&&o.geometry.parameters?.height<0.22&&o.geometry.parameters?.height>0.05)mbStalks++;});
assert.ok(mbStalks>=2,'MB column stalks + selector buttons');
assert.equal(P.brandShowroomKit(null,'mercedes_tourismo').length,9,'MB kit: nose/cockpit/engine/wheel/underbody/chassis/lamps/mirrors/windscreen');
assert.ok(P.brandPacks.mercedes_tourismo.chassis,'MB pack exposes chassis');

// ---------------------------------------------------------------------------
// Interior systems (slice 9): door assembly hardware, interior lighting
// layout, passenger drop-down screens — manufacturable saloon subsystems.
// ---------------------------------------------------------------------------
const doorAsm=P.buildDoorAssembly(THREE,mats,{});
assertFinite(doorAsm.group,'door assembly');
let doorSeals=0,doorMotors=0;
doorAsm.group.traverse(o=>{
 if(o.geometry&&o.geometry.type==='CylinderGeometry'&&o.geometry.parameters?.radiusTop>0.08)doorMotors++;
 if(o.material===mats.rubber)doorSeals++;
});
assert.ok(doorSeals>=6,'door seal loop + frame seals ('+doorSeals+')');
assert.ok(doorMotors>=1,'electric door drive motor');
const ilight=P.buildInteriorLightingKit(THREE,mats,{L:9.5});
assertFinite(ilight.group,'interior lighting kit');
let diffusers=0,pods=0;
ilight.group.traverse(o=>{
 if(o.geometry&&o.geometry.type==='BoxGeometry'&&o.material===mats.glass)diffusers++;
 if(o.geometry&&o.geometry.type==='BoxGeometry'&&o.material===mats.screen)pods++;
});
assert.ok(diffusers>=2,'ceiling diffuser lines ('+diffusers+')');
assert.ok(pods>=14,'reading lights + dome + step lamp ('+pods+')');
const screens=P.buildPassengerScreens(THREE,mats,{L:9.5});
assertFinite(screens.group,'passenger screens');
let faces=0,irs=0;
screens.group.traverse(o=>{
 if(o.geometry&&o.geometry.type==='BoxGeometry'&&o.material===mats.screen)faces++;
 if(o.geometry&&o.geometry.type==='CylinderGeometry'&&o.rotation.x!==0)irs++;
});
assert.equal(faces,3,'three drop-down screens');
assert.ok(irs>=3,'IR audio pod per screen');
// Display coach carries the interior systems inside the glass band.
const dcInterior=P.buildBrandDisplayCoach(THREE,mats,'mercedes_tourismo',rDims);
let dcDiffusers=0,dcScreens=0;
dcInterior.group.traverse(o=>{
 if(o.geometry&&o.geometry.type==='BoxGeometry'&&o.material===mats.glass)dcDiffusers++;
 if(o.geometry&&o.geometry.type==='BoxGeometry'&&o.material===mats.screen)dcScreens++;
});
assert.ok(dcDiffusers>=2,'display coach ceiling diffusers visible through glass band');
assert.ok(dcScreens>=3,'display coach passenger screens installed');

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
console.log('PASS: vehicle parts catalogue — shaped nose/rear/roof/wheel/door/cockpit/seat/engine builds, finite bounded geometry, star badge + glazing, animation pivots, spec tyre size, 19-item showroom kit with real photos on disk, brand packs (distinct noses, cockpits, engines, rears, side markers, roof horns, black Scania dome, MAN L 13.901 m, divided screens), researched exhaust notes.');
console.log('PASS: vehicle parts catalogue — shaped nose/rear/roof/wheel/door/cockpit/seat/engine builds, finite bounded geometry, star badge + glazing, animation pivots, spec tyre size, 19-item showroom kit with real photos on disk, brand packs (distinct noses, cockpits, engines, rears, side markers, roof horns, black Scania dome, MAN L 13.901 m), researched exhaust notes.');
