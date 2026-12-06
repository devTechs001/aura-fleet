'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts.js');
const build=()=>P.buildCoachExperience(T),e=build(),types={};e.group.traverse(o=>{if(o.userData.type)(types[o.userData.type]??=[]).push(o);});
const run=(x,s,dt=1/60)=>{for(let i=0;i<Math.round(s/dt);i++)x.update(dt);};
assert.equal(e.luxury.units.length,25);assert.ok(e.luxury.units.every(u=>u.count===2));assert.equal(e.luxury.bench.userData.places,5);
assert.equal(types.continuousBenchCushion.length,1);assert.equal(types.continuousBenchBack.length,1);assert.equal(types.continuousBenchHeadroll.length,1);
assert.equal(types.continuousBenchCushion[0].geometry.parameters.depth,2.38);
const seatBatches=types.passengerSeatInstances;let rendered=0;const matrix=new T.Matrix4();
for(let i=0;i<seatBatches[0].count;i++){seatBatches[0].getMatrixAt(i,matrix);if(Math.abs(matrix.determinant())>0.01)rendered++;}
assert.equal(rendered,50,'50 paired passenger seats plus continuous five-place bench, not 55 seats and an extra bench');
const leather=seatBatches.find(o=>o.userData.part==='leatherBackrest').material.color;assert.ok(leather.r>leather.g&&leather.g>leather.b,'warm cognac, no inherited blue/teal insert');
assert.equal(e.luxury.group.userData.pairedUnits,25);assert.ok(e.luxury.group.children.some(g=>g.userData.detailCounts?.patternedSeatCarpet===3));
assert.ok(types.bondedGlazedDoor.length===1);assert.equal(types.bondedGlazedDoor[0].geometry.parameters.shapes.holes.length,1,'real transparent door opening');
assert.equal(types.tintedSplitPane.length,2);assert.equal(e.parts.nose.windscreens.length,2);assert.equal(types.heavyWindscreenMullion.length,1);
assert.ok(types.rearPanoramicWindow);assert.ok(types.rearWindowApertureFrame);
const badge=e.frontFinish.mark;assert.equal(badge.children.length,4);badge.updateMatrixWorld(true);
const ray=new T.Raycaster(new T.Vector3(7,1.16,0),new T.Vector3(-1,0,0));e.group.updateMatrixWorld(true);
assert.ok(ray.intersectObjects(badge.children.slice(1),true).length>0,'star rays face outwards, not an empty ring');
assert.equal(e.driverSeat.userData.airSuspended,true);assert.ok(types.driverTallBackrest&&types.driverFoldingArmrest.length===2&&types.driverThreePointBelt);
const cabBounds=new T.Box3().setFromObject(e.cockpit.group);assert.ok(cabBounds.min.z>=-1.25&&cabBounds.max.z<=1.25,'entire driver deck stays inside body/glass width');
assert.equal(e.ride.supports.length,6);assert.equal(types.functionalAirBellows.length,6);assert.equal(types.suspensionDamper.length,6);assert.equal(types.independentSuspensionArm.length,8);
const wheelPositions=e.ride.wheels.map(w=>w.position.toArray());
assert.equal(e.set('rideMode','fly'),false);assert.equal(e.set('frontHeight',NaN),false);assert.equal(e.set('rearHeight',Infinity),false);
e.set('rideMode','raised');e.update(1/60);assert.ok(e.ride.pose.heave>0&&e.ride.pose.heave<0.01,'finite acceleration, no teleport');run(e,8);
assert.ok(Math.abs(e.ride.pose.heave-0.09)<1e-4);assert.ok(Math.abs(e.ride.pose.pitch)<1e-5);
assert.ok(e.ride.supports.every(s=>s.force>0));assert.deepEqual(e.ride.wheels.map(w=>w.position.toArray()),wheelPositions,'body raises relative to grounded wheels');
e.set('rideMode','rake');run(e,8);assert.ok(e.ride.pose.pitch< -0.02);
const travel=role=>e.ride.supports.find(s=>s.role===role).travel;assert.ok(Math.abs(travel('front')+0.07)<1e-4);assert.ok(Math.abs(travel('drive')-0.10)<1e-4);assert.ok(travel('tag')>0.10);
e.set('rideMode','kneel');run(e,8);assert.ok(e.ride.pose.roll>0.05,'right/passenger side kneels lower');
const sideHeight=side=>e.ride.supports.find(s=>s.role==='front'&&s.side===side).travel;assert.ok(sideHeight(1)<sideHeight(-1));
e.set('rideMode','normal');run(e,8);e.ride.excite();const velocity=e.ride.pose.vy;assert.ok(velocity>0);e.update(1/60);assert.ok(e.ride.pose.heave>0);
run(e,10);assert.ok(Math.abs(e.ride.pose.heave)<1e-5&&Math.abs(e.ride.pose.vp)<1e-5&&Math.abs(e.ride.pose.roll)<1e-5,'damped body settles after excitation');
e.set('frontHeight',-1);assert.equal(e.getState().rideMode,'custom');assert.equal(e.getState().frontHeight,-0.08);e.set('rearHeight',1);assert.equal(e.getState().rearHeight,0.12);
// Fixed substeps: 30 Hz and 120 Hz settle to the same state; capped pauses stay finite.
const slow=build(),fast=build();for(const q of [slow,fast])q.set('rideMode','rake');run(slow,3,1/30);run(fast,3,1/120);
for(const key of ['heave','pitch','roll'])assert.ok(Math.abs(slow.ride.pose[key]-fast.ride.pose[key])<1e-8,key+' frame-rate independent');
for(const q of [e,slow,fast]){q.update(100);q.group.updateMatrixWorld(true);q.group.traverse(o=>{for(const v of o.matrixWorld.elements)assert.ok(Number.isFinite(v));});assert.ok(q.ride.supports.every(s=>s.air.scale.y>0.10&&s.air.scale.y<0.7));}
console.log('PASS: paired units + single continuous rear bench, warm quilted cabin/carpet ribbons, front-facing Mercedes star, split tinted glazing/door, bounded full driver cab and six-support spring/damper suspension with grounded tyres, rake/kneel, bounce settling and fixed-step invariance');
