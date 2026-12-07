'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min'),P=require('../tools/vehicle_parts'),S=require('../tools/coach_systems'),D=require('../tools/coach_drive');
for(const fps of [30,60,144]){
 const n=S.cabin();n.jump('front');for(let i=0;i<fps*10;i++)n.move({KeyW:true},1/fps);assert.equal(n.pose.x,-5.85,'whole aisle reachable');assert.ok(Math.abs(n.pose.z)<.19);n.look(50000,-50000);assert.ok(Math.abs(n.pose.yaw)<=Math.PI&&Math.abs(n.pose.pitch)<=1.35);for(const place of ['driver','front','middle','rear']){n.jump(place);const q=n.points(T);assert.ok(q.eye.distanceTo(q.look)>.99);assert.ok(q.eye.toArray().every(Number.isFinite));}
 n.jump('middle');n.pose.yaw=0;for(let i=0;i<fps*2;i++)n.move({KeyD:true},1/fps);assert.ok(n.pose.z>1&&n.pose.z<1.1,'middle doorway bounded');
}
const e=P.buildCurrentVehicle(T),samples=[];e.set('steering',1);for(let i=0;i<120;i++){e.update(1/120);samples.push(e.motion.steering);}assert.ok(samples[0]>0&&samples[0]<.05,'no lock step');for(let i=1;i<samples.length;i++)assert.ok(samples[i]>=samples[i-1]&&samples[i]<=1);assert.ok(samples.at(-1)>.999);e.set('steering',-1);e.update(1/120);assert.ok(e.motion.steering>.9,'reversal is continuous');
for(const fps of [30,60,144]){const a=P.buildCurrentVehicle(T);a.set('steering',1);for(let i=0;i<fps;i++)a.update(1/fps);assert.ok(Math.abs(a.motion.steering-samples.at(-1))<1e-9);}
const c=D.create(T,P,S),nav=S.cabin();nav.jump('rear');c.group.rotation.y=1.2;c.group.position.set(10,2,4);const cam=c.camera('cabin',0,nav),local=cam.eye.clone().applyMatrix4(c.experience.ride.payload.matrixWorld.clone().invert());assert.ok(local.distanceTo(new T.Vector3(-5.65,2.4,0))<1e-8);c.dispose();
for(const [i,hz]of [[0,[300,350]],[1,[335,435]],[2,[410,510]],[3,[370,370]]])assert.deepEqual(S.horns[i].hz,hz);
const cabinIdle=S.mix({engine:true,rpm:600,inside:true}).engine;
assert.equal(cabinIdle,.22*S.voiceFor({}).level*.64,'cabin idle gain includes the new engine-identity strength');
assert.ok(cabinIdle>0,'cabin engine layer remains active');
assert.equal(S.mix({engine:false,rpm:600,inside:true}).engine,0,'engine-off cabin stays silent');
assert.ok(S.mix({engine:true,inside:true,rearProximity:1}).engine>S.mix({engine:true,inside:true,rearProximity:0}).engine);
assert.equal(S.controlKey({userData:{},parent:{userData:{control:'engine'}}},null),'engine');assert.equal(S.touchKey({x:665/800,y:1-329/480}),'engine');assert.equal(S.touchKey({x:0,y:0}),null);
const html=fs.readFileSync('tools/web_preview3d.html','utf8');for(const token of ['installCityPointerControls','cityControl(hit)','driveEngineFile','walkAllowed()','setInterval(()=>{const now=performance.now()','driveSteering','data-drive-gear'])assert.ok(html.includes(token));
console.log('PASS: bounded full-cabin 360 navigation, frame-independent monotone steering/reversal, vehicle-relative interior camera, researched horn frequencies, cabin/rear engine levels, physical/touch control resolution and independent city input cadence.');
