'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts.js');
const e=P.buildCoachExperience(T),run=t=>{for(let i=0;i<t*120;i++)e.update(1/120);};
const fit=e.ergonomics;
for(const key of ['seatSlide','seatHeight','seatRecline','columnReach','columnTilt','throttle']){assert.equal(e.set(key,NaN),false);assert.equal(e.set(key,'1'),false);}
e.set('seatSlide',99);e.set('seatHeight',99);e.set('seatRecline',99);e.set('columnTilt',99);e.set('columnReach',99);e.update(0);
assert.equal(e.getState().seatSlide,0.115);assert.equal(e.getState().seatHeight,0.11);assert.equal(e.driverSeat.position.z,-0.54);assert.ok(Math.abs(e.driverSeat.position.x-4.065)<1e-9);assert.equal(fit.back.rotation.z,0.21);
const rail=fit.rails.position.clone();
const normal=new T.Vector3(0,0,1),wheelNormal=()=>normal.clone().applyEuler(e.cockpit.wheel.rotation);const beforeSteer=wheelNormal();e.set('steering',1);e.update(0);assert.equal(e.cockpit.spin.rotation.z,Math.PI);assert.ok(wheelNormal().distanceTo(beforeSteer)<1e-10,'steering spins about hub normal; it must not tip the wheel/column');e.set('steering',0);e.update(0);
for(const tilt of [-0.12,0,0.12])for(const reach of [-0.045,0.045]){
 e.set('columnTilt',tilt);e.set('columnReach',reach);e.update(0);
 const end=new T.Vector3(0,0.5,0).applyMatrix4((fit.column.updateMatrix(),fit.column.matrix));
 assert.ok(end.distanceTo(e.cockpit.wheel.position)<1e-8,'column meets actual hub at every adjustment');
 assert.equal(e.cockpit.wheel.rotation.z,0.95+tilt);
}
// Highest/most-forward cushion remains below the rim at every column limit.
e.set('seatHeight',0.11);e.set('seatSlide',0.115);
for(const tilt of [-0.12,0.12])for(const reach of [-0.045,0.045]){e.set('columnTilt',tilt);e.set('columnReach',reach);e.update(0);e.group.updateMatrixWorld(true);const cushion=e.driverSeat.children.find(o=>o.userData.type==='driverSeatCushion');const wheelBounds=new T.Box3().setFromObject(e.cockpit.wheel);assert.ok(wheelBounds.min.y-new T.Box3().setFromObject(cushion).max.y>0.04,'bounded rim/cushion clearance');assert.ok(wheelBounds.max.x<4.69,'rim clears the instrument hood at every column limit');}
e.set('seatSlide',-99);e.set('seatHeight',0);e.update(0);assert.deepEqual(fit.rails.position,rail,'floor rails never slide with chair');assert.equal(e.driverSeat.position.x,3.835);
const saved=e.getState();assert.equal(e.set('engine',null),false);assert.deepEqual(e.getState(),saved,'invalid ignition value has no side effects');assert.equal(e.set('gear','D'),false,'engine off');e.set('engine',true);assert.ok(e.set('gear','D'));e.set('parkingBrake',false);assert.equal(e.set('doors',true),false,'brake required');e.set('serviceBrake',true);assert.ok(e.set('doors',true));assert.equal(e.set('gear','R'),false,'open entry inhibits engagement');e.set('parkingBrake',true);assert.equal(e.set('parkingBrake',false),false);e.set('doors',false);assert.ok(e.set('gear','R'));e.set('engine',false);assert.equal(e.getState().gear,'N');
for(let i=1;i<=6;i++){e.interact(fit.stalks[1]);assert.equal(e.getState().retarder,i%6);}e.interact(fit.stalks[0]);e.update(0);assert.ok(fit.stalks[0].rotation.x>0);
e.set('engine',true);e.set('throttle',0.7);run(4);let t=e.getTelemetry();assert.ok(t.rpm>1700&&t.rpm<1800);assert.equal(t.speed,0);assert.equal(t.voltage,27.8);assert.ok(t.fuel<76&&t.coolant>24);const fuel=t.fuel;t.fuel=0;assert.ok(e.getTelemetry().fuel>0,'telemetry copy');
e.set('cooling',false);run(20);const hot=e.getTelemetry().cabin;e.set('cooling',true);e.set('temperature',18);e.set('fanSpeed',3);run(20);assert.ok(e.getTelemetry().cabin<hot);
e.set('engine',false);run(4);assert.ok(e.getTelemetry().rpm<1);assert.equal(e.getTelemetry().voltage,24.5);assert.ok(e.getTelemetry().fuel<=fuel);
e.set('floorLights',false);e.set('cabinLights',true);e.update(0);assert.ok(e.luxury.floorRibbons.children.every(m=>m.material.emissiveIntensity===0));assert.ok(e.luxury.ribbons.children.every(m=>m.material.emissiveIntensity>0),'ceiling separate from floor');
e.set('dashLights',false);e.set('mirrorLights',true);e.set('frontTopLights',false);e.set('rearTopLights',false);e.set('sideTopLights',true);e.update(0);
assert.equal(fit.dashLamp.material.emissiveIntensity,0);assert.ok(e.driverDeck.switches.every(s=>s.led.material.emissiveIntensity===0));const lights=e.roofCrown.lights.children;
assert.ok(lights.filter(l=>['frontRoofBrow','rearCrownLight'].includes(l.userData.type)).every(l=>l.material.emissiveIntensity<0.1));assert.ok(lights.filter(l=>l.userData.type==='continuousRoofShoulder').every(l=>l.material.emissiveIntensity>0.5));
assert.ok(e.fabrication.records.get('mirrors').live.puddle.every(l=>l.material.emissiveIntensity>0));
e.interact(fit.keys.find(k=>k.userData.control==='wifi'));e.update(0);assert.equal(e.getState().wifi,false);assert.equal(fit.routerLED.material.emissiveIntensity,0);
const hardware=e.fabrication.records.get('running_gear').live;assert.equal(hardware.carriers.count,6);assert.equal(hardware.guidePins.count,12);assert.equal(hardware.rotors.count,6,'one brake per wheel-end, not per tyre');
const tv={name:'test-source'};e.passengerMedia.sourceVideo(tv);assert.ok(e.passengerMedia.faces.every(f=>f.material.map===tv&&f.material.emissiveMap===tv));e.passengerMedia.sourceVideo(null);assert.ok(e.passengerMedia.faces.every(f=>!f.userData.videoSource));
let geometry=0,vertices=0;e.group.updateMatrixWorld(true);e.group.traverse(o=>{assert.ok(o.matrixWorld.elements.every(Number.isFinite));if(o.geometry){geometry++;vertices+=o.geometry.attributes.position.count;}});assert.ok(geometry<850);assert.ok(vertices<800000);assert.equal(e.seatPositions.length,55);assert.equal(e.fabrication.list().length,14);
console.log(`PASS: driver fit, attached adjustable column + stalks, brake/door/gear inhibits, five retarder stages, dynamic telemetry + cooling, independent lighting, mounted Wi-Fi controls, six carriers + twelve guide pins, shared video maps; ${geometry} geometry / ${vertices} vertices`);
