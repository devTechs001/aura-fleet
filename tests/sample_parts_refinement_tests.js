'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts.js'),Y=require('../tools/engineer_yard.js');
const specs=require('../data/manufacturing/reference_specs.json').vehicles.find(v=>v.id==='mercedes_tourismo');
const m=P.makeMaterials(T,{});
function types(g){const out={};g.traverse(o=>{if(o.userData.type)(out[o.userData.type]??=[]).push(o);});return out;}
function finite(g,max){let n=0;g.updateMatrixWorld(true);g.traverse(o=>{for(const v of o.matrixWorld.elements)assert.ok(Number.isFinite(v));if(o.geometry){n++;for(const key of ['position','normal','uv'])for(const v of o.geometry.attributes[key]?.array||[])assert.ok(Number.isFinite(v));}});assert.ok(n>0&&n<max,'bounded mesh budget '+n);return n;}
function refs(g){for(const file of g.userData.sampleReferences||[]){const path=file.startsWith('data/')?file:'assets/reference_blueprints/'+file;assert.ok(fs.existsSync(path),path);}}
const ch=P.buildMercedesChassis(T,m,{}),ct=types(ch.group);
assert.ok(Math.abs(ch.frontX-ch.driveX-specs.chassis.wheelbaseFrontDriveM)<1e-9);
assert.ok(Math.abs(ch.driveX-ch.tagX-specs.chassis.tagAxleSpacingM)<1e-9);
assert.equal(ct.tourismoIndependentEnd.length,4);assert.equal(ct.tourismoDriveMarker.length,1);
assert.equal(ct.chassisDamper.length,6);assert.equal(ct.chassisEbsModulator.length,6);assert.equal(ct.brakeFlexHose.length,6);assert.equal(ct.chassisAirReservoir.length,2);assert.equal(ct.chassisHarnessTrunk.length,2);
assert.equal(ch.group.userData.visualOnly,true);refs(ch.group);finite(ch.group,120);
const override=P.buildMercedesChassis(T,m,{frontX:4,driveX:-2,tagX:-3.4});assert.deepEqual(override.group.userData.axleDatums,{frontX:4,driveX:-2,tagX:-3.4});
const lights=P.buildInteriorLightingKit(T,m,{L:9.5}).group,lc=lights.userData.detailCounts;
assert.equal(lc.luggageRackShelf,2);assert.equal(lc.luggageRackLip,2);assert.equal(lc.passengerServiceUnit,18);assert.equal(lc.passengerAirVent,36);assert.equal(lc.passengerCallKey,18);
assert.ok(types(lights).batchedSaloonDetail.length<=5,'rack detail batched by material');finite(lights,60);refs(lights);
for(const L of [1.9,5,12])finite(P.buildInteriorLightingKit(T,m,{L}).group,70);
const door=P.buildDoorAssembly(T,m,{}).group,dt=types(door);
assert.equal(door.userData.nominalLeafWidthM,specs.interior.doorOneWidthMm/1000);
assert.equal(door.userData.clearOpeningValidated,false);
for(const type of ['entryStepTread','entryStepRiser','entryStepNosing','entryStepLamp'])assert.equal(dt[type].length,3,type);
assert.equal(dt.entryGrabRail.length,2);finite(door,50);refs(door);
const screens=P.buildPassengerScreens(T,m,{}).group,mt=types(screens);
assert.equal(mt.passengerScreenHinge.length,3);assert.equal(mt.screenHingePin.length,3);
for(const hinge of mt.passengerScreenHinge){assert.ok(hinge.children.some(o=>o.userData.type==='monitorFace'));assert.ok(hinge.children.some(o=>o.userData.type==='monitorHousing'));assert.equal(hinge.rotation.x,-0.20);}
finite(screens,25);refs(screens);
const cool=P.buildRadiatorPack(T,m),co=types(cool);
assert.equal(co.coolingFanBlade.length,9);assert.equal(co.coolingFanShroud.length,1);assert.equal(co.coolantHose.length,2);assert.equal(cool.userData.thermalValidated,false);finite(cool,50);
const dash=P.buildCockpit(T,m,{W:2.55}).group,da=types(dash);
assert.equal(da.driverConsoleSwitch.length,10);assert.equal(da.wheelMultifunctionKey.length,6);assert.equal(da.driverCupRim.length,1);finite(dash,80);refs(dash);
const seat=P.buildSeat(T,m),st=types(seat);assert.equal(st.seatContrastPiping.length,2);assert.equal(st.leatherCushion[0].material.color.getHex(),0x206571);finite(seat,40);refs(seat);
assert.equal(Y.productionParts.length,19);assert.equal(P.showroomKit(T).length,12);
for(const id of ['chassis','axles','lighting','screens','doors','seats','cockpit','cooling']){
 const part=Y.productionParts.find(p=>p.id===id);assert.ok(Object.isFrozen(part.sampleSources));assert.ok(part.sampleSources.length);
 for(const {url} of part.sampleSources)if(url.startsWith('/blueprints/'))assert.ok(fs.existsSync('assets/reference_blueprints/'+url.slice(12)));
}
assert.equal(specs.interior.seats,55,'capacity data not changed by visual refinement');
console.log('PASS: supplied sample provenance, stored axle/door datums, chassis systems, batched rack/service units, coherent monitor hinges, entry steps, cooling fan and cockpit controls; bounded finite geometry and unchanged 19-part workflow');
