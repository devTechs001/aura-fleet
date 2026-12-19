'use strict';
const assert=require('node:assert/strict');
const T=require('../tools/web/three.min.js');
globalThis.THREE=T;
globalThis.AuraScaniaHumanHead=require('../assets/characters/driver/makehuman_head.js');
globalThis.AuraDriverLife=require('../tools/driver_life.js');
globalThis.AuraTouringDriver=require('../tools/touring_driver.js');
globalThis.AuraVehicleColor=require('../tools/vehicle_color.js');
const Parts=require('../tools/vehicle_parts.js');
const Systems=require('../tools/coach_systems.js');
const CoachDrive=require('../tools/coach_drive.js');
const {cameraViews,cameraPose,defaultOrbit}=require('../tools/cbd_terminal.js');

const spawn={x:-65,y:-27,yaw:0,elevation:0};
const coach=CoachDrive.create(T,Parts,Systems);
coach.group.position.set(spawn.x,0,-spawn.y);
coach.group.rotation.y=spawn.yaw;
coach.update({player:{...spawn,u:0,steer:0},dash:{speed:0,rpm:650,gear:0,handbrake:true},drive:{mode:0}},0,{camera:'cockpit'});

assert.equal(cameraViews.length,14);
assert.equal(new Set(cameraViews.map(v=>v.id)).size,14);
assert.deepEqual(cameraViews.slice(0,3).map(v=>v.id),['chase','driver','station']);

const poses=new Map();
for(const {id,label} of cameraViews){
 assert.ok(label.length>3,id);
 const p=cameraPose(T,id,spawn,coach);
 assert.ok(p.eye.toArray().every(Number.isFinite),id);
 assert.ok(p.target.toArray().every(Number.isFinite),id);
 assert.ok(p.eye.distanceTo(p.target)>.1,id);
 assert.ok(p.fov>=45&&p.fov<=75,id);
 assert.equal(p.interior,['driver','dash','cabin'].includes(id),id);
 for(const [otherId,other] of poses){
  const eyeDelta=p.eye.distanceTo(other.eye),targetDelta=p.target.distanceTo(other.target);
  assert.ok(eyeDelta>.12||targetDelta>.25,`${id} must differ from ${otherId}`);
 }
 poses.set(id,p);
}

// Vehicle-relative exterior views rotate and translate with the authoritative coach pose.
for(const id of ['chase','mirror','front','rear','left','right','overhead','orbit']){
 const a=cameraPose(T,id,{x:0,y:0,yaw:0},coach,defaultOrbit);
 const b=cameraPose(T,id,{x:100,y:30,yaw:Math.PI/2},coach,defaultOrbit);
 assert.ok(Math.abs(b.eye.x-100-a.eye.z)<1e-8,id);
 assert.ok(Math.abs(b.eye.z+30+a.eye.x)<1e-8,id);
}

// Fixed station viewpoints stay anchored to the terminal regardless of coach movement.
for(const id of ['station','platform','hall']){
 assert.deepEqual(
  cameraPose(T,id,spawn,coach).eye,
  cameraPose(T,id,{x:400,y:300,yaw:2},coach).eye,
  id
 );
}

// Orbit distance and elevation clamp safely.
for(const distance of [-100,0,1000]){
 const p=cameraPose(T,'orbit',spawn,coach,{azimuth:1,elevation:4,distance});
 assert.ok(p.eye.distanceTo(p.target)<=65.00001);
 assert.ok(p.eye.distanceTo(p.target)>=9.99999);
}

assert.throws(()=>cameraPose(T,'unknown',spawn,coach),RangeError);
coach.dispose();
console.log('PASS: 14 distinct terminal camera poses verified against real Tourismo coach geometry, tracking, station anchors and orbit bounds');
