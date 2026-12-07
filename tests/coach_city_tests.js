'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts'),S=require('../tools/coach_systems'),D=require('../tools/coach_drive');
for(const trafficSide of ['left','right']){
 const c=D.create(T,P,S,{trafficSide}),e=c.experience,side=1;
 const snapshot={trafficSide,player:{u:10,ax:2,steer:.3,stSt:.6,wSpin:19,wSpinF:18,cgFront:3.9854,wb:6.09,roadWheelHeight:[.03,.01,-.01,0],tireDeflection:[.015,.02,.025,.03]},input:{th:.4,br:0},dash:{speed:36,rpm:1400,fuel:.6,gear:3,handbrake:false,lights:true},drive:{mode:1,engState:2,retarder:.4},doors:{dl:0,dr:0}};
 // Needle gliding is presentation-only: live telemetry is exact even before convergence.
 c.update(snapshot,0,{camera:'cockpit',cabinLights:true});
 assert.equal(e.getTelemetry().speed,36);assert.equal(e.getTelemetry().rpm,1400);
 c.update(snapshot,.01,{camera:'cockpit',cabinLights:true});
 assert.equal(e.getTelemetry().speed,36);assert.equal(e.getTelemetry().rpm,1400);
 assert.ok(e.clusterFace.userData.engineRpm<1400,'cluster needles retain live-poll smoothing without filtering authoritative telemetry');
 for(let i=0;i<120;i++)c.update(snapshot,1/120,{camera:'cockpit',cabinLights:true});c.group.updateMatrixWorld(true);
 assert.equal(e.parts.underbody.visible,false,'obsolete inspection chassis must not reappear or overflow the shell');assert.equal(c.subGroups.chassis,e.fabrication.records.get('underbody').mount);
 assert.equal(c.wheelStates.length,8);assert.equal(e.seatPositions.length,55);assert.equal(e.fabrication.list().length,14);assert.equal(e.getTelemetry().speed,36);assert.equal(e.getTelemetry().rpm,1400);assert.equal(e.getTelemetry().fuel,60);assert.equal(e.getState().retarder,2);assert.equal(e.getState().driving,true);
 for(const w of c.wheelStates){assert.ok(Math.abs(w.angle)>.1);const p=w.wheel.getWorldPosition(new T.Vector3());if(w.front)assert.ok(Math.abs(p.x-3.9854)<1e-6,'rendered axle agrees with authoritative CG-to-front distance');assert.ok(w.wheel.scale.y<1);if(w.wheel.userData.axle==='tag')assert.ok(Math.abs(w.wheel.rotation.y+w.side*Math.PI/2)<1e-9,'tag fixed in road driving, not an independent demo steering command');}
 assert.ok(c.response.pose.pitch>0);assert.equal(e.driverSeat.visible,false);const camera=c.camera('cockpit');assert.ok(camera.eye.toArray().every(Number.isFinite));assert.ok(Math.sign(camera.eye.z)===-side,'driver camera matches lateral installation');assert.ok(c.camera('cockpit',.2).look.distanceTo(camera.look)>.2,'head look preserved');
 // Physical brake carriers and steer wheels share steering/road-height offsets.
 const kit=e.fabrication.records.get('running_gear').live,m=new T.Matrix4();kit.calipers.getMatrixAt(0,m);const wheel=c.wheelStates.find(w=>w.front&&w.side===kit.slots[0].side);assert.ok(Math.abs(m.elements[0]-Math.cos(wheel.wheel.rotation.y))<1e-5);
 snapshot.dash.speed=0;snapshot.player.u=0;snapshot.drive.mode=0;snapshot.dash.handbrake=true;snapshot.doors.dl=1;
 for(let i=0;i<240;i++)c.update(snapshot,1/120);assert.ok(e.driverDoor.motion>.999);assert.equal(e.getState().doors,false);assert.equal(e.driverDoor.stairCover.parent,e.driverDoor.leaf);
 // Treads do not translate outward on opening. They stay within the shell.
 const bounds=new T.Box3().setFromObject(e.driverDoor.stairs);e.driverDoor.group.updateWorldMatrix(true,true);const inv=e.driverDoor.group.matrixWorld.clone().invert(),points=[];e.driverDoor.stairs.traverse(o=>{if(o.geometry){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)points.push(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv));}});assert.ok(points.every(p=>p.z>=-1.275&&p.z<=-.50&&p.x>4.37&&p.x<4.95&&p.y>=.26));assert.equal(e.driverDoor.stairs.userData.fitment,'recessed');assert.deepEqual(e.driverDoor.stairs.position.toArray(),[0,0,0]);
 assert.ok(bounds.min.toArray().every(Number.isFinite));c.inspect({body:false,axles:false},true,false);c.update(snapshot,.01);assert.equal(e.parts.roof.visible,false);assert.ok(c.wheelStates.every(w=>!w.wheel.visible));c.inspect({},false,false);c.update(snapshot,.01);assert.equal(e.parts.roof.visible,true);assert.ok(c.wheelStates.every(w=>w.wheel.visible));
 let n=0,v=0;c.group.traverse(o=>{if(o.geometry){n++;v+=o.geometry.attributes.position.count;}o.updateMatrix();assert.ok(o.matrix.elements.every(Number.isFinite));});assert.ok(n<850);assert.ok(v<800000);c.dispose();
}
console.log('PASS: shared city coach, 55 seats/eight tyres/14 kits, CG-aligned front axle, fixed LHD installation / door mapping, actual speed/RPM/fuel, steering+road/brake alignment, rolling duals, inboard stairwell and shared-hinge lower plug, body cameras/look, inspection + bounded geometry');
