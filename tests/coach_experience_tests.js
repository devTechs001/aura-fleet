'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts.js');
function simulate(e,seconds){for(let i=0;i<Math.round(seconds*60);i++)e.update(1/60);}
const e=P.buildCoachExperience(T),types={};e.group.traverse(o=>{if(o.userData.type)(types[o.userData.type]??=[]).push(o);});
assert.equal(e.seatPositions.length,55);assert.equal(new Set(e.seatPositions.map(p=>p.join(','))).size,55);
assert.equal(e.group.userData.experience.driverSeats,1);assert.equal(types.experienceDriverSeat.length,1);
assert.ok(types.passengerSeatInstances.length<35);assert.ok(types.passengerSeatInstances.every(o=>o.isInstancedMesh&&o.count===55));
assert.equal(types.experienceEntryStep.length,5);assert.equal(e.handles.hatches.length,2);assert.equal(e.handles.screenHinges.length,3);
assert.equal(e.door.rotation.y,0);assert.equal(e.getState().doors,false);assert.equal(e.cabinLight.intensity,0.8);assert.equal(e.clusterFace.userData.engineRpm,0);
assert.equal(e.set('bogus',true),false);assert.equal(e.set('__proto__',true),false);assert.equal(e.set('doors','yes'),false);assert.equal(e.set('steering',NaN),false);
const state=e.getState();state.doors=true;assert.equal(e.getState().doors,false,'state getter is a copy');
for(const name of ['doors','luggage','wipers','headlights','hazards','engine','cutaway'])assert.equal(e.set(name,true),true);
e.update(1/60);assert.ok(e.door.rotation.y>0&&e.door.rotation.y<1.12,'door eases, not teleports');simulate(e,2);
assert.ok(e.clusterFace.userData.engineRpm>630&&e.clusterFace.userData.engineRpm<670);assert.ok(e.door.rotation.y>1.10);assert.ok(e.door.position.z>0.09);assert.ok(e.handles.hatches.every(o=>Math.abs(o.rotation.x-o.userData.openAngle)<0.01));
assert.equal(e.parts.roof.visible,false);assert.equal(e.parts.band.visible,false);assert.ok(e.handles.shells.every(o=>!o.visible));
assert.ok(e.beams.every(o=>o.intensity>0));assert.ok(e.parts.nose.wipers.some(o=>o.rotation.x>0));
const phase=e.parts.nose.wipers[0].rotation.x;simulate(e,0.3);assert.notEqual(e.parts.nose.wipers[0].rotation.x,phase);
const flashes=new Set(),sideFlashes=new Set();for(let i=0;i<80;i++){e.update(1/60);flashes.add(e.handles.indicators[0].material.emissiveIntensity);sideFlashes.add(e.handles.sideMarkers[0].material.emissiveIntensity);}assert.ok(flashes.has(0)&&flashes.has(2.5));assert.ok(sideFlashes.has(0.45)&&sideFlashes.has(2.2));assert.equal(e.parts.markers.visible,false,'side markers hide cleanly in cutaway');
e.set('steering',2);e.update(0);assert.equal(e.getState().steering,1);assert.equal(e.cockpit.spin.rotation.z,Math.PI);const steerWheels=types.displayAxleWheel.filter(o=>o.userData.axle==='front');assert.ok(steerWheels.every(o=>o.rotation.y-o.userData.parkedYaw>0.29));assert.ok(steerWheels[1].rotation.y-steerWheels[1].userData.parkedYaw>steerWheels[0].rotation.y-steerWheels[0].userData.parkedYaw,'inside/outside Ackermann angles');
e.set('screens',false);e.set('cabinLights',false);simulate(e,2);assert.equal(e.cabinLight.intensity,0);assert.ok(e.handles.cabinEmitters.every(o=>o.material.emissiveIntensity===0));assert.ok(e.handles.screenHinges.every(o=>Math.abs(o.rotation.x+Math.PI/2)<0.001));
// Rotation keeps each monitor at its original longitudinal station, not across the body.
assert.deepEqual(e.handles.screenHinges.map(o=>o.position.z),[0,0,0]);assert.ok(e.handles.screenHinges.every(o=>o.rotation.y===Math.PI/2));
for(const name of ['doors','luggage','wipers','headlights','hazards','engine','cutaway'])e.set(name,false);simulate(e,3);
assert.equal(e.parts.markers.visible,true,'side markers visible when cutaway off');
{
 e.group.updateWorldMatrix(true,true);
 const v=new T.Vector3(),box=new T.Box3(),c=new T.Vector3();
 for(const ind of e.handles.indicators){
  assert.ok(e.parts.nose.group.getObjectById(ind.id)&&e.ride.payload.getObjectById(ind.id),'front hazard indicator anchored to sprung nose');
  const pos=ind.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(ind.matrixWorld);const off=v.x-e.frontFinish.surface.faceX(v.y,v.z);assert.ok(off>=0.045&&off<=0.072,'front hazard indicator flush inside headlamp housing');}
 }
 const panels=[];e.group.traverse(o=>{if(o.isMesh&&['fixedCockpitQuarter','displayLowerSideShell','fixedRearQuarter'].includes(o.userData.type))panels.push(o);});
 for(const m of e.handles.sideMarkers){
  box.setFromObject(m);box.getCenter(c);const side=Math.sign(c.z);
  const hits=new T.Raycaster(new T.Vector3(c.x,c.y,c.z+side*0.05),new T.Vector3(0,0,-side),0,0.12).intersectObjects(panels,false);
  assert.ok(hits.length>0,'side marker anchored to solid body panel, never in arch/doorway');
  assert.ok(Math.min(Math.abs(box.min.z),Math.abs(box.max.z))<=Math.abs(hits[0].point.z)+0.001,'zero floating gap on side marker');
 }
}
assert.ok(e.door.rotation.y<1e-5);assert.ok(e.handles.hatches.every(o=>Math.abs(o.rotation.x)<1e-5));assert.ok(e.parts.nose.wipers.every(o=>Math.abs(o.rotation.x)<1e-5));assert.equal(e.parts.roof.visible,true);assert.ok(e.beams.every(o=>o.intensity===0));assert.equal(e.engine.position.y,0.34);
const before=e.door.rotation.y;for(const dt of [NaN,Infinity,-1])e.update(dt);assert.equal(e.door.rotation.y,before);
// Requested custom layout: eight actual tyre casings and one clear middle entrance.
assert.equal(types.displayAxleWheel.length,8);assert.equal(types.displayAxleWheel.filter(o=>o.userData.axle==='drive').length,4);
assert.deepEqual(types.displayAxleWheel.filter(o=>o.userData.fitment==='innerDual').map(o=>o.position.z),[-0.8,0.8]);
assert.equal(e.group.userData.experience.passengerDoors,1);assert.equal(e.entry.position.x,0);assert.equal(e.entry.userData.clearWidth,0.90);
assert.ok(e.seatPositions.filter(p=>p[2]>0).every(p=>Math.abs(p[0])>=0.80),'seat-free middle passage');
assert.equal(e.seatPositions.filter(p=>p[0]===-5.7).length,5,'five-seat rear bench retains 55 total');
assert.ok(e.group.userData.experience.driverFloor<e.group.userData.experience.passengerAisle);
e.group.updateMatrixWorld(true);
for(const x of [-0.4,0,0.4])for(const y of [0.85,1.9,2.65]){
 const ray=new T.Raycaster(new T.Vector3(x,y,2),new T.Vector3(0,0,-1),0,1.6);
 assert.equal(ray.intersectObjects([...e.handles.shells,e.parts.band],true).length,0,'real side-shell/glazing aperture');
}
// Full driver deck: independent drawers, selector, brake, key and shared input state.
assert.equal(e.driverDeck.drawers.length,2);assert.equal(e.driverDeck.switches.length,8);
assert.equal(e.set('controlMode','invalid'),false);assert.equal(e.set('gear','P'),false);assert.equal(e.set('wiperMode','turbo'),false);
e.set('drawers',true);e.set('engine',true);e.set('serviceBrake',true);e.set('parkingBrake',false);e.set('gear','R');e.set('engineBay',true);simulate(e,2);
assert.ok(e.driverDeck.drawers.every(o=>o.position.x>0.399));assert.ok(Math.abs(e.driverDeck.brake.rotation.z)<0.001);
assert.ok(e.driverDeck.selector.rotation.z< -0.29);assert.equal(e.gearbox.userData.selectedGear,'R');assert.equal(e.gearbox.userData.stationary,true);
assert.ok(e.custom.serviceHatch.rotation.z< -1.24);assert.equal(e.parts.rear.visible,true,'rear bumper and upper casing remain while hatch opens');
assert.ok(e.custom.reverseLamps.every(o=>o.material.emissiveIntensity>2));assert.ok(e.custom.brakeLight.material.emissiveIntensity>2);
e.set('controlMode','touch');assert.equal(e.interact(e.driverDeck.switches[0].group),true,'physical rockers work in touch presentation too');e.set('headlights',false);
e.set('controlMode','physical');assert.equal(e.interact(e.driverDeck.switches[0].group),true);assert.equal(e.getState().headlights,true);
assert.equal(e.interact(e.driverDeck.knobs[0]),true);assert.equal(e.getState().temperature,23);
assert.equal(e.interact(e.driverDeck.knobs[1]),true);assert.equal(e.getState().fanSpeed,3);
assert.equal(e.interact(e.driverDeck.knobs[2]),true);assert.ok(e.getState().volume>0.5);
assert.equal(e.set('volume',Infinity),false);e.set('volume',4);assert.equal(e.getState().volume,1);e.set('temperature',-20);assert.equal(e.getState().temperature,18);
assert.equal(e.interact(e.driverDeck.key.children[0]),true);simulate(e,3);assert.equal(e.getState().engine,false);assert.ok(e.clusterFace.userData.engineRpm<2);assert.equal(e.getState().gear,'N');
assert.equal(e.interact(e.driverDeck.selector.children[0]),false,'ignition off inhibits drive');
e.set('drawers',false);e.set('parkingBrake',true);e.set('engineBay',false);e.set('serviceBrake',false);simulate(e,3);
assert.ok(e.driverDeck.drawers.every(o=>o.position.x<1e-5));assert.ok(e.driverDeck.brake.rotation.z< -0.64);
// Four-bar geometry: equal arms meet the carrier, whose blade stays parallel.
e.set('wipers',true);e.set('wiperMode','high');e.update(0.1);
for(const m of e.wipe.mechanisms){
 const angle=m.arms[0].rotation.x;assert.equal(m.arms[1].rotation.x,angle);assert.equal(m.carrier.rotation.x,0);
 assert.ok(Math.abs(m.carrier.position.y-0.56*Math.cos(angle))<1e-9);assert.ok(Math.abs(m.carrier.position.z-0.56*Math.sin(angle))<1e-9);
}
e.set('wipers',false);simulate(e,2);assert.equal(e.wipe.parked,true);
e.set('wiperMode','low');e.set('wipers',true);e.update(0.1);const lowPhase=e.wipe.phase;e.set('wipers',false);simulate(e,2);
e.set('wiperMode','high');e.set('wipers',true);e.update(0.1);assert.ok(e.wipe.phase>lowPhase);e.set('wipers',false);simulate(e,2);
e.set('wiperMode','intermittent');e.set('wipers',true);simulate(e,1.7);assert.equal(e.wipe.parked,true);simulate(e,1.8);assert.equal(e.wipe.parked,false);
e.set('wipers',false);simulate(e,3);e.set('washer',true);e.update(0.1);assert.ok(e.wipe.mechanisms.every(m=>m.spray.visible));simulate(e,5);assert.equal(e.getState().washer,false);assert.equal(e.wipe.parked,true);
let meshes=0;e.group.updateMatrixWorld(true);e.group.traverse(o=>{for(const v of o.matrixWorld.elements)assert.ok(Number.isFinite(v));if(o.geometry){meshes++;for(const x of o.geometry.attributes.position.array)assert.ok(Number.isFinite(x));}if(o.isInstancedMesh)for(const x of o.instanceMatrix.array)assert.ok(Number.isFinite(x));});assert.ok(meshes<850,'bounded interactive coach '+meshes);
assert.equal(require('../tools/engineer_yard.js').productionParts.length,24,'no change to part/production list');
console.log('PASS: dual-drive eight tyres, real single middle doorway, clear 55-seat layout, full deck/drawers/levers, physical mode, rear hatch/lights, four-bar wipers/speeds/intermittent/washer/park; 55 instanced passenger seats + driver, bounded furnished coach, smooth reversible doors/hatches/screens, parking wipers, blinking hazards, independent lighting, steering, state validation and finite animation');
