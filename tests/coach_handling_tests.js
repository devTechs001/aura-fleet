'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts'),S=require('../tools/coach_systems'),D=require('../tools/coach_drive');
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const garage=P.buildCurrentVehicle(T),g=garage;
assert.equal(g.group.scale.z,1);assert.equal(g.group.userData.installation.driver,'left');
for(const trafficSide of ['left','right',undefined]){
 const c=D.create(T,P,S,{trafficSide}),e=c.experience;
 assert.equal(e.group.scale.z,1,'traffic side never mirrors the manufactured LHD vehicle');
 const snapshot={trafficSide,player:{steer:.25,stSt:.8,u:4},dash:{handbrake:true},drive:{mode:0,engState:2},doors:{dl:0,dr:0}};
 let steeringElapsed=0;
 for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  c.group.position.set(18,3,-7);c.group.rotation.y=yaw;c.update(snapshot,1/60,{camera:'cockpit'});steeringElapsed+=1/60;c.group.updateMatrixWorld(true);
  const frame=c.group.matrixWorld.clone().invert(),view=c.camera('cockpit'),eye=view.eye.clone().applyMatrix4(frame),look=view.look.clone().applyMatrix4(frame);
  assert.ok(eye.z<0,'driver camera remains on vehicle LEFT at every world heading');assert.ok(look.x>eye.x,'camera looks forward, not along a world-fixed axis');
  assert.ok(c.camera('cockpit',.25).look.clone().applyMatrix4(frame).z<look.z,'head look uses the same left-positive frame');
  near(e.getState().steering,.25/.516876); // Authoritative state does not acquire visual lag.
  const target=.25/.516876*Math.PI,expected=target*(1-(1+12*steeringElapsed)*Math.exp(-12*steeringElapsed));
  near(e.cockpit.spin.rotation.z,expected); // Live handwheel uses the analytic damped presentation response.
  assert.ok(e.cockpit.spin.rotation.z>0&&e.cockpit.spin.rotation.z<target);
  snapshot.trafficSide=snapshot.trafficSide==='left'?'right':'left';c.update(snapshot,.01);steeringElapsed+=.01;assert.equal(e.group.scale.z,1);
 }
 snapshot.doors.dl=1;for(let i=0;i<240;i++)c.update(snapshot,1/120);assert.ok(e.driverDoor.motion>.99);assert.equal(e.getState().doors,false);
 snapshot.doors.dl=0;snapshot.doors.dr=1;for(let i=0;i<240;i++)c.update(snapshot,1/120);assert.ok(e.motion.door>.99);assert.ok(e.driverDoor.motion<.01);
 c.dispose();
}
const run=t=>{for(let i=0;i<t*120;i++)g.update(1/120);};
for(const value of [-1,0,1]){
 g.set('steering',value);g.update(0);near(g.cockpit.spin.rotation.z,value*Math.PI);
 for(const w of g.ride.wheels.filter(w=>w.userData.axle==='front'))assert.equal(Math.sign(w.rotation.y-w.userData.parkedYaw),Math.sign(value));
 for(const w of g.ride.wheels.filter(w=>w.userData.axle==='tag'))near(w.rotation.y,w.userData.baseYaw);
}
const wheelNormal=()=>new T.Vector3(0,0,1).applyQuaternion(g.cockpit.wheel.quaternion);
g.set('steering',0);g.update(0);const before=wheelNormal();g.set('steering',1);g.update(0);assert.ok(before.distanceTo(wheelNormal())<1e-8,'steering rotates the rim without changing column tilt');
const hub=g.cockpit.wheel.position.clone();g.set('columnReach',.045);g.set('columnTilt',.12);g.update(0);assert.ok(hub.distanceTo(g.cockpit.wheel.position)>.02,'reach/tilt physically reposition the hub');
const end=new T.Vector3(0,.5,0);g.ergonomics.column.updateMatrix();end.applyMatrix4(g.ergonomics.column.matrix);assert.ok(end.distanceTo(g.cockpit.wheel.position)<1e-8);
g.set('engine',true);g.set('doors',true);run(2);g.set('doors',false);assert.equal(g.set('gear','D'),false);assert.equal(g.set('parkingBrake',false),false);run(2);assert.equal(g.set('gear','D'),true);g.set('gear','N');g.set('driverDoor',true);run(2);g.set('driverDoor',false);assert.equal(g.set('gear','R'),false);run(2);assert.equal(g.set('gear','R'),true);
g.set('gear','N');g.set('throttle',1);run(4);assert.ok(g.getTelemetry().rpm>1900&&g.getTelemetry().rpm<2101);assert.equal(g.getTelemetry().speed,0);
const html=fs.readFileSync('tools/engineer_yard.html','utf8'),server=fs.readFileSync('tools/web_preview.cpp','utf8');for(const token of ['coachSteeringTest','coachCentreSteering','drag.steering','coachSteeringStatus'])assert.ok(html.includes(token));assert.ok(!server.includes('smartReverseLatch'));assert.ok(server.includes('Stop before changing travel direction'));
console.log('PASS: fixed LHD layout across traffic sides/headings, coherent cameras/head-look, left driver/right passenger doors, 360-degree total handwheel travel + matching road-wheel direction, fixed tag, independent column adjustment, physical closure interlocks, current bench rev limits and no brake-to-reverse shortcut.');
