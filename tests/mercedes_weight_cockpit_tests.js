'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min'),P=require('../tools/vehicle_parts'),S=require('../tools/coach_systems');
const def=JSON.parse(fs.readFileSync('data/vehicles/mercedes_tourismo.json'));
assert.equal(def.chassis.massKg,17400,'no invented kerb/payload uplift');assert.equal(def.chassis.yawInertiaKgM2,182874);
assert.equal(S.pedals.thUp,3);assert.equal(def.controls.throttleRateUp,S.pedals.thUp);
assert.equal(S.pedals.thDown,16);assert.equal(S.pedals.brUp,12);assert.equal(S.pedals.brDown,20);
for(const fps of [30,60,120]){
 let th=0;for(let i=0;i<fps/10;i++)th=S.slew(th,1,S.pedals.thUp,S.pedals.thDown,1/fps);
 assert.ok(Math.abs(th-.3)<1e-9,'progressive demand, not immediate full torque');
 for(let i=0;i<fps;i++)th=S.slew(th,0,S.pedals.thUp,S.pedals.thDown,1/fps);assert.equal(th,0);
 const r=S.suspension();for(let i=0;i<fps*3;i++)r.update(1/fps,{ax:3,yawRate:.1,u:15,jolt:2});
 for(const n of Object.values(r.pose))assert.ok(Number.isFinite(n)&&Math.abs(n)<.06);
 for(let i=0;i<fps*10;i++)r.update(1/fps);for(const n of Object.values(r.pose))assert.ok(Math.abs(n)<1e-6);
}
const e=P.buildCurrentVehicle(T),kit=e.fabrication.records.get('dashboard').live.group;kit.updateMatrixWorld(true);
// Inspect the moulding in dashboard-local coordinates: open knee underside,
// but an actual continuous shelf remains above it. No control anchors moved.
function localHits(y,z){const origin=kit.localToWorld(new T.Vector3(1,y,z));const dir=new T.Vector3(-1,0,0).transformDirection(kit.matrixWorld);return new T.Raycaster(origin,dir,0,1.5).intersectObject(kit,true);}
assert.equal(localHits(-.18,.14).length,0,'knee bay is actually open, not a dark overlay');
assert.ok(localHits(.18,.14).length>0,'upper shelf retained');
let count=0,vertices=0;e.group.traverse(o=>{if(o.geometry){count++;vertices+=o.geometry.attributes.position.count;for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));}});
assert.ok(count<850&&vertices<800000,'existing rendering budget retained');assert.equal(e.seatPositions.length,55);assert.equal(e.fabrication.list().length,14);
console.log('PASS: progressive Mercedes throttle with unchanged braking/mass, stable bounded planted-body presentation, physically open knee bay/retained shelf, shared current assembly and geometry budget');
