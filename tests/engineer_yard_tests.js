'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),THREE=require('../tools/web/three.min.js');
globalThis.THREE=THREE; // showroom photo loader + parts catalogue integration
globalThis.AuraVehicleParts=require('../tools/vehicle_parts.js'); // mirror the browser global
const E=require('../tools/engineer_yard.js');
// Training work order (unchanged contract).
const s=E.createSession();assert.equal(s.complete('quality'),false);assert.equal(s.count(),0);
assert.throws(()=>s.complete('not-a-station'));assert.equal(s.complete('fabrication'),false);assert.equal(s.complete('stores'),false);
for(const id of ['diagnostics','fabrication','stores'])assert.equal(s.complete(id),true);
assert.equal(s.complete('quality'),true);assert.equal(s.count(),4);s.complete('quality');assert.equal(s.count(),4);
s.reset();assert.equal(s.count(),0);assert.equal(s.isDone('diagnostics'),false);
// Production plan mirrors the C++ pipeline (src/aura/rt/manufacturing.cpp).
assert.equal(E.productionSteps.length,22);
assert.equal(E.productionSteps.filter(p=>p.kind==='component').length,10);
assert.equal(E.productionSteps.filter(p=>p.kind==='assembly').length,6);
assert.equal(E.productionSteps.filter(p=>p.kind==='acceptance').length,6);
assert.deepEqual(E.productionSteps.map(p=>p.id),
 ['chassis_frame','body_shell','engine','gearbox','axles_suspension','wheels_tyres',
  'wiring_pneumatics','interior_seats','dashboard','paint_livery',
  'a_axles','a_engine','a_body','a_wiring','a_interior','a_fluids',
  't_weighbridge','t_darkroom','t_rain','t_rattle','t_vision','t_road']);
assert.ok(E.productionSteps.every(p=>p.station.length>0&&p.title.length>0&&p.detail.length>0));
// One piece at a time: strict sequential gates, idempotent completion.
const p=E.createProductionSession();
assert.equal(p.stepCount(),22);
assert.equal(p.available(0),true);assert.equal(p.available(1),false);
assert.equal(p.run(5),false);assert.equal(p.count(),0);assert.equal(p.nextIndex(),0);
for(let i=0;i<22;i++){assert.equal(p.available(i),true);assert.equal(p.run(i),true);assert.equal(p.nextIndex(),i+1<22?i+1:-1);}
assert.equal(p.count(),22);p.run(0);assert.equal(p.count(),22);
p.reset();assert.equal(p.count(),0);assert.equal(p.nextIndex(),0);
// Every production step must map to a built facility.
const yard=E.createYard(THREE);
assert.equal(yard.group.userData.geolocated,false);assert.equal(yard.group.userData.drivableConnection,false);
assert.equal(yard.lamps.length,4,'two training lamps + two production-wing lamps (bounded pool)');
assert.equal(yard.stations.length,4);
assert.equal(yard.productionStations.length,10);
// Showroom hall: 8 real-part plinths + reference-photo panels.
assert.ok(yard.showroom,'showroom hall built');
assert.equal(yard.showroom.plinths.length,8);
assert.ok(yard.showroom.plinths.every(p=>p.label&&p.caption&&p.image));
assert.ok(yard.showroom.plinths.every(p=>p.spinner&&p.panel&&p.position.every(Number.isFinite)));
const facilityIds=new Set(yard.productionStations.map(f=>f.id));
for(const step of E.productionSteps)assert.ok(facilityIds.has(stationFacility(step)),step.id);
function stationFacility(step){for(const f of yard.productionStations)if(f.stepIds.includes(step.id))return f.id;return null;}
for(const f of yard.productionStations)assert.ok(f.position.every(Number.isFinite)&&f.title.length>0);
const types=new Set();
yard.group.traverse(o=>{types.add(o.userData.type);for(const n of o.geometry?.attributes.position.array||[])assert.ok(Number.isFinite(n));});
for(const t of ['mobileLift','fabricationBench','qualityBench','partsBin','workshopCanopy','gantryCrane','trainingChassis',
 'paintBooth','boothFilter','dynoEngine','gearboxUnit','axleAssembly','harnessBoard','marriageGantry',
 'bodyInWhite','coachWheel','weighDeck','darkRoom','beamTarget','nozzleBar','rattlePatch','qaGate'])assert.ok(types.has(t),t);
assert.ok(yard.group.children.length<900,'bounded plant prop budget (training yard + production wing + showroom)');
// Brand showcase row: the three manufactured coaches displayed full-size with
// reference-photo stands, plus the inspection pit with real tools.
assert.ok(yard.brandShowcase,'brand showcase present');
assert.equal(yard.brandShowcase.pads.length,3,'three brand pads (Mercedes, Scania, MAN)');
assert.ok(yard.brandShowcase.tools.length>=8,'real underbody tools in the pit ('+yard.brandShowcase.tools.length+')');
for(const pad of yard.brandShowcase.pads){
 assert.ok(pad.id&&pad.label&&pad.image,'brand pad fields');
 assert.ok(fs.existsSync(path.join(__dirname,'..','assets','reference_blueprints','parts',pad.id,pad.image)),'brand photo on disk: '+pad.id+'/'+pad.image);
}
console.log('PASS: training work order intact, 22-step production plan, strict gates, 10 facilities + 8-plinth parts showroom with photo panels, finite geometry, four bounded lamps, prop budget.');
