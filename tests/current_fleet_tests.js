'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts'),S=require('../tools/coach_systems'),D=require('../tools/coach_drive');
assert.throws(()=>P.buildCurrentVehicle(T,'truck'),/No current garage assembly/);
assert.throws(()=>D.create(T,P,S,{vehicle:'scania'}),/No current garage assembly/);
const c=D.create(T,P,S,{vehicle:P.currentVehicle.id,trafficSide:'left'}),e=c.experience;
assert.equal(c.group.userData.assemblyRevision,P.currentVehicle.revision);
assert.equal(c.group.userData.drivingCoach.factory,'buildCurrentVehicle');
assert.equal(e.parts.underbody.parent,null,'retired underbody must not be retained anywhere in the assembly');
assert.equal(e.parts.underbody.children.length,0,'old tank/exhaust/frame are not even built');
const retired=new Set(['lowerSkirtRubStrip','cargoSeam','cargoHandle','rearUpperShell','rearVentShadow','rearHatchSeam','rearHatchLatch']);
function check(){c.group.traverse(o=>assert.ok(!retired.has(o.userData.type),'retired mesh remains attached: '+o.userData.type));}
check();for(const xray of [false,true])for(const explode of [false,true]){c.inspect({},xray,explode);c.update({player:{},dash:{handbrake:true},drive:{engState:0,mode:0},doors:{}},.02);check();assert.equal(e.parts.underbody.parent,null);}
c.dispose();
const snapshot={trafficSide:'left',player:{u:-12,engineLoad:.73},dash:{rpm:1300,gear:-1,handbrake:false},drive:{engState:2,retarder:.6},input:{th:.1,br:.5},weather:{wetness:.8},doors:{dr:0,dl:1},audio:{gG:.1}};
const input=S.fromDrivingSnapshot(snapshot,{inside:true});assert.equal(input.load,.73,'crank load, not pedal or legacy engine voice');assert.equal(input.speed,-12);assert.equal(input.driverDoor,true);assert.equal(input.doors,false);assert.equal(input.retarder,3);assert.equal(input.wet,.8);
assert.equal(S.mix(input).firing,65);assert.ok(S.mix(input).wind>0);assert.ok(S.mix(input).gear>0);assert.equal(S.mix({...input,gear:0}).gear,0);assert.equal(S.mix({...input,shifting:true}).gear,0);
assert.equal(S.mix(S.fromDrivingSnapshot({...snapshot,drive:{engState:0}})).engine,0);
const html=fs.readFileSync('tools/web_preview3d.html','utf8'),server=fs.readFileSync('tools/web_preview.cpp','utf8');
for(const old of ['function makeCabFrontTexture','function buildPassengerSaloon','function drawDashCluster','dsp-worklet.js','AuraVehicleParts.buildBrandDisplayCoach','All 24 Unlocked'])assert.ok(!html.includes(old),'retired runtime path: '+old);
assert.ok(html.includes('AuraCoachSystems.create()'));assert.ok(html.includes('AuraCoachSystems.fromDrivingSnapshot'));
// Inspect the static initializer only: the intervening launched-vehicle loader
// legitimately references vehicles/ too, but is not another factory roster entry.
const roster=server.match(/static constexpr CatalogueItem kRoster\[\]\s*=\s*\{([\s\S]*?)\n    \};/)[1];
assert.equal((roster.match(/vehicles\//g)||[]).length,1);assert.ok(!server.includes('vehicles/rigid_truck.json'));assert.ok(!server.includes('worlds/four_biome_loop.json'));assert.ok(!server.includes('tools/dsp_worklet.js'));
const def=JSON.parse(fs.readFileSync('data/vehicles/mercedes_tourismo.json'));assert.equal(def.body.liveries.length,3,'factory paint range: Obsidian + Polar White + Silver Arrow');assert.equal(def.body.rig.cabinFlavour,'obsidian_cognac');assert.equal(def.body.rig.hornStyle,'coach_dual_air');
console.log('PASS: single current garage factory, rejected retired IDs, no attached legacy geometry even after inspection toggles, current-only server roster/config, shared authoritative sound inputs and no old city builder/worklet path.');
