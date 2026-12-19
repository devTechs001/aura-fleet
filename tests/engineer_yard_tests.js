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
// Garage must be commissioned in sequence before any production can start.
const garage=E.createGarageSession(),p=E.createProductionSession(garage);
const good=()=>({vehicle:'mercedes_tourismo',steps:E.productionSteps.map(st=>({id:st.id,pass:true,log:'simulated pass'}))});
assert.equal(p.setEvidence(good()),true);assert.equal(p.run(0),false);
assert.equal(garage.commission(E.productionStations[1].id),false);
for(const f of E.productionStations){assert.equal(garage.next().id,f.id);assert.equal(garage.commission(f.id),true);assert.equal(garage.isReady(f.id),true);}
assert.equal(garage.ready(),true);assert.equal(garage.commission('chassis'),false);
assert.equal(p.stepCount(),22);assert.equal(p.available(0),true);assert.equal(p.available(1),false);
assert.equal(p.run(5),false);assert.equal(p.run(-1),false);assert.equal(p.run(0.5),false);
assert.equal(p.count(),0);assert.equal(p.nextIndex(),0);
// Missing, stale, mismatched and rejected evidence never advances the line.
assert.equal(p.setEvidence(null),false);assert.equal(p.run(0),false);
const bad=good();bad.steps[0].id='wrong';assert.equal(p.setEvidence(bad),false);assert.equal(p.run(0),false);
const failed=good();failed.steps[0].pass=false;assert.equal(p.setEvidence(failed),true);assert.equal(p.run(0),false);
const pending=good();pending.steps[0].pass=null;assert.equal(p.setEvidence(pending),true);assert.equal(p.run(0),false);
assert.equal(p.setEvidence({...good(),vehicle:'scania_touring'}),false);
assert.equal(p.setEvidence(good()),true);
for(let i=0;i<22;i++){assert.equal(p.available(i),true);assert.equal(p.run(i),true);assert.equal(p.nextIndex(),i+1<22?i+1:-1);}
assert.equal(p.count(),22);p.run(0);assert.equal(p.count(),22);
// Phase C slice 2: rework history — attempts recorded per step, cleared on reset.
assert.equal(p.recordAttempt(-1,true,'x'),false);
p.recordAttempt(3,true,'completed — QC evidence held');
p.recordAttempt(3,false,'gate not passed');
p.recordAttempt(3,false,'gate not passed');
assert.equal(p.history(3).length,3,'attempts recorded');
assert.equal(p.history(3)[0].ok,true,'success attempt flagged ok');
assert.equal(p.history(3)[1].ok,false,'rejected attempt flagged fail');
assert.equal(p.history(3)[2].n,3,'attempt numbers increment');
assert.ok(p.history(3)[2].at>0,'attempt timestamp recorded');
assert.equal(p.reworks(),2,'rejected attempts counted');
assert.deepEqual(p.history(4),[],'untouched step has no history');
p.reset();assert.equal(p.history(3).length,0,'reset clears the rework history');
p.reset();assert.equal(p.count(),0);assert.equal(p.nextIndex(),0);garage.reset();assert.equal(garage.ready(),false);assert.equal(p.run(0),false);
// Every production step must map to a built facility.
const yard=E.createYard(THREE);
assert.equal(yard.group.userData.geolocated,false);assert.equal(yard.group.userData.drivableConnection,false);
assert.equal(yard.lamps.length,4,'two training lamps + two production-wing lamps (bounded pool)');
assert.equal(yard.stations.length,4);
assert.equal(yard.productionStations.length,10);
assert.ok(yard.tourismoFrameStudy,'Mercedes frame study available in workshop');
assert.equal(yard.tourismoFrameStudy.group.parent,yard.group,'separate inspectable workshop assembly');
assert.deepEqual(yard.tourismoFrameStudy.group.position.toArray(),[42,0,-26]);
assert.equal(yard.tourismoFrameStudy.sections.length,3);
assert.equal(yard.tourismoFrameStudy.group.userData.visualOnly,true);
assert.ok(yard.tourismoFloorStudy,'Mercedes floor datum sample available in workshop');
assert.equal(yard.tourismoFloorStudy.group.parent,yard.group,'separate from frame and production assembly');
assert.deepEqual(yard.tourismoFloorStudy.group.position.toArray(),[42,0,-35]);
assert.equal(yard.tourismoFloorStudy.group.userData.visualOnly,true);
assert.equal(yard.tourismoFloorStudy.aisleY,1.37);
assert.equal(yard.tourismoFloorStudy.platformRise,0.15);
assert.ok(yard.tourismoWheelArchStudy,'detached wheel-arch sample available');
assert.equal(yard.tourismoWheelArchStudy.group.parent,yard.group);
assert.deepEqual(yard.tourismoWheelArchStudy.group.position.toArray(),[39,0,-36.5]);
assert.equal(yard.tourismoWheelArchStudy.group.userData.visualOnly,true);
assert.ok(Math.abs(yard.tourismoWheelArchStudy.tyreRadius-0.52175)<1e-9);
const workshopHtml=fs.readFileSync(path.join(__dirname,'../tools/engineer_yard.html'),'utf8');
assert.match(workshopHtml,/<button id="inspectFloor">/,'floor inspection control exists');
assert.match(workshopHtml,/el\('inspectFloor'\)\.onclick=/,'floor inspection handler exists');
for(const script of workshopHtml.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
 if(script[1].trim())new (require('node:vm').Script)(script[1]);
}

// Showroom hall: 12 study/part plinths (4x3 grid) + reference-photo panels.
assert.ok(yard.showroom,'showroom hall built');
assert.equal(yard.showroom.plinths.length,19);
const screenPlinth=yard.showroom.plinths.find(p=>p.id==='tourismo_split_screen_study');
assert.ok(screenPlinth && screenPlinth.meshCount>0 && /not verified OEM/.test(screenPlinth.caption));
const screenBounds=new THREE.Box3().setFromObject(screenPlinth.spinner);
assert.ok(screenBounds.min.y>0.73 && screenBounds.max.y<4.9,'study sits above plinth and below roof');
let screenPanes=0;screenPlinth.spinner.traverse(o=>{if(o.userData.type==='tourismoWindscreen')screenPanes++;});
assert.equal(screenPanes,2,'standalone study displays both panes');
assert.ok(yard.showroom.plinths.some(p=>p.id==='tourismo_chassis_study' && p.meshCount>0 && /not OEM/.test(p.caption)));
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
assert.equal(yard.brandShowcase.pads.length,1,'only the current manufactured garage coach, no legacy brand bodies');
assert.ok(yard.brandShowcase.tools.length>=8,'real underbody tools in the pit ('+yard.brandShowcase.tools.length+')');
for(const pad of yard.brandShowcase.pads){
 assert.ok(pad.id&&pad.label&&pad.image,'brand pad fields');
 assert.ok(fs.existsSync(path.join(__dirname,'..','assets','reference_blueprints','parts',pad.id,pad.image)),'brand photo on disk: '+pad.id+'/'+pad.image);
}
console.log('PASS: training work order intact, 22-step production plan, strict gates, 10 facilities + 19-plinth parts showroom with photo panels, finite geometry, four bounded lamps, prop budget.');

// Every direct Production-list entry maps to an existing step and visual target.
assert.equal(E.productionParts.length,24);
assert.equal(new Set(E.productionParts.map(p=>p.id)).size,E.productionParts.length);
let lastStep=-1;
for(const part of E.productionParts){
 const i=E.productionSteps.findIndex(s=>s.id===part.stepId);assert.ok(i>=lastStep&&i>=0,'parts stay in production order');lastStep=i;
 assert.ok(Object.isFrozen(part));assert.ok(part.label&&part.note);
 assert.equal([part.plinthId,part.control,part.bulkTarget,part.facility].filter(Boolean).length,1,'one inspection target');
 if(part.plinthId)assert.ok(yard.showroom.plinths.some(p=>p.id===part.plinthId&&p.meshCount>0));
 if(part.facility)assert.ok(yard.productionStations.some(p=>p.id===part.facility)&&part.proxy);
 if(part.control)assert.ok(workshopHtml.includes('id="'+part.control+'"'));
}
assert.match(workshopHtml,/id="productionParts"/);
console.log('PASS: 24 vehicle parts indexed directly in Production with existing visual targets and explicit study limits');

// Load-order contract (the MAN workspace failed to load): the workshop page
// must evaluate the shared character modules before touring-driver.js, and the
// drivers must never snapshot shared globals at load time (call-time lazy
// resolution is what makes any script order safe).
{
  const html2=fs.readFileSync('tools/engineer_yard.html','utf8');
  const at=s=>html2.indexOf('<script src="'+s+'"></script>');
  assert.ok(at('/driver-life.js')<at('/touring-driver.js'),'driver-life.js must load before touring-driver.js');
  assert.ok(at('/scania-human-head.js')<at('/touring-driver.js'),'scania-human-head.js must load before touring-driver.js');
  for(const file of ['tools/touring_driver.js','tools/scania_driver.js']){
    const src=fs.readFileSync(file,'utf8');
    assert.ok(src.includes('lifeApi()')&&!src.includes('const Life=typeof module'),file+' must resolve driver_life at call time');
    assert.ok(src.includes('humanApi()'),file+' must resolve makehuman_head at call time');
    assert.ok(src.includes('NO_LIFE'),file+' must degrade without driver_life, never crash');
  }
  assert.ok(fs.readFileSync('tools/passenger_figures.js','utf8').includes('humanApi()'),'passenger figures must resolve makehuman_head at call time');
}
console.log('PASS: shared-character load order and call-time resolution pinned for the workshop yard');

// Mercedes manufacture test suite (engine dyno + complete vehicle test suite)
// in /workshop (engineer_yard.html) and /gle (gle_manufacturing.html).
{
  for(const btnId of ['runEngineTest','runVehicleTestSuite','resetTestSuite','coachEngineTest','coachVehicleTestSuite']){
    assert.match(workshopHtml,new RegExp('id="'+btnId+'"'),'workshop button '+btnId);
  }
  const gleHtml=fs.readFileSync(path.join(__dirname,'../tools/gle_manufacturing.html'),'utf8');
  for(const btnId of ['runEngineTest','runVehicleTestSuite','resetTestSuite']){
    assert.match(gleHtml,new RegExp('id="'+btnId+'"'),'gle button '+btnId);
  }
  for(const script of gleHtml.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
    if(script[1].trim())new (require('node:vm').Script)(script[1]);
  }
  const bench=E.createMercedesTestSuite();
  const showcaseCoach=yard.brandShowcase.pads[0].experience;
  assert.equal(garage.ready(),false,'garage starts uncommissioned');
  assert.equal(p.count(),0,'production starts at 0');
  const engRes=bench.runEngineTest(null,showcaseCoach);
  assert.equal(engRes.mode,'engine');
  assert.equal(engRes.pass,true,'OM 470 engine dyno bench passes');
  assert.equal(engRes.gates.length,3);
  assert.equal(showcaseCoach.getState().engine,false,'parked state restored after bench');
  const fullRes=bench.runCompleteSuite(null,showcaseCoach);
  assert.equal(fullRes.mode,'complete');
  assert.equal(fullRes.pass,true,'complete 6-gate Mercedes vehicle suite passes');
  assert.equal(fullRes.gates.length,6);
  // Real C++ /manufacturing.json shape: step pass verdicts live on steps[], while report structs default pass:false.
  const cppOrder={
    vehicle:'mercedes_tourismo',engine:'Mercedes-Benz OM 470 (Euro VI)',certified:true,certificate:'AFC-001-mercedes_tourismo-4fc4d422',
    steps:[{id:'chassis_frame',pass:true},{id:'engine',pass:true},{id:'wheels_tyres',pass:true}],
    reports:{
      dyno:{peakTorqueNm:2200,peakTorqueRpm:950,peakPowerKw:335.64,peakPowerRpm:1650,firingHzIdle:29,firingHzRated:80,pass:false},
      tyres:{peakMuLong:0.999985,peakMuLat:0.849996,tyreDiameterM:1.0436,frontUtilPct:72.55,driveUtilPct:83.0,pass:false},
      geometry:{wheelbaseM:6.09,turningCircleM:21.428,radiusErrPct:1.47e-5,pass:false}
    },
    weighbridge:{frontKg:5325.15,driveKg:8883.75,tagKg:4054.09,totalKg:18263,kenyaLegalPassengers:55},
    road:{topSpeedKmh:113.6,brakeDecelMs2:6.99,maxLateralG:0.24,dashSpeedErrPct:0.09}
  };
  const cppEng=bench.runEngineTest(cppOrder,showcaseCoach);
  assert.equal(cppEng.pass,true,'C++ plant /manufacturing.json engine test passes all 3 gates');
  assert.ok(cppEng.gates.every(g=>g.pass),'all 3 C++ plant engine gates pass');
  const cppFull=bench.runCompleteSuite(cppOrder,showcaseCoach);
  assert.equal(cppFull.pass,true,'C++ plant /manufacturing.json complete suite passes all 6 gates');
  assert.ok(cppFull.gates.every(g=>g.pass),'all 6 C++ plant vehicle gates pass');
  assert.equal(garage.ready(),false,'test suite never bypasses facility commissioning');
  assert.equal(p.count(),0,'test suite never advances production steps');
}
console.log('PASS: Mercedes engine dyno & complete vehicle test suite buttons + non-mutating bench contract verified');
