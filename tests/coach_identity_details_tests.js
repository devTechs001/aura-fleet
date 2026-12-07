'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min'),P=require('../tools/vehicle_parts'),S=require('../tools/scania_irizar'),M=require('../tools/man_coach'),SF=require('../tools/scania_manufacturing'),MF=require('../tools/man_manufacturing');
const scania=S.build(T,P),man=M.build(T,new T.Scene(),P);
function find(root,name){const o=root.getObjectByName(name);assert.ok(o,name);return o;}
for(const name of ['Scania crowned bird logo study','Irizar front wordmark','Scania front nametag','Irizar rear nametag','Scania rear powertrain badge','passenger television study','passenger TV screen','visible open exhaust outlet','exhaust dark bore','wiper spindle cover','wiper blade'])find(scania.group,name);
assert.equal(find(scania.group,'passenger TV screen').userData.text,'AURAFLEET  |  WELCOME');
scania.group.updateMatrixWorld(true);const outlet=find(scania.group,'visible open exhaust outlet').getWorldPosition(new T.Vector3());assert.ok(outlet.x< -7.50&&outlet.y>.25,'outlet visible below rear bumper, not buried in body');
for(const name of ['aftertreatment packaging canister','formed exhaust outlet','MAN open exhaust lip','MAN exhaust dark bore','MAN passenger television study','MAN TV screen backing','graphic WELCOME · MAN STUDY','MAN parked wiper blade','MAN wiper spindle'])find(man.group,name);
const entries=MF.partition(man);for(const [name,id]of [['formed exhaust outlet','powertrain'],['MAN open exhaust lip','powertrain'],['MAN TV bezel','interior_trim'],['graphic WELCOME · MAN STUDY','interior_trim'],['MAN parked wiper blade','mirrors_wipers']])assert.equal(entries.find(e=>e.object===find(man.group,name)).id,id,name);
const rear=man.group.children.find(g=>g.name==='MAN body study').children.find(o=>o.name==='graphic MAN'&&o.position.x<0);assert.ok(rear);assert.equal(rear.userData.partId,'rear_body');
for(const model of [scania,man])model.group.traverse(o=>{assert.ok(o.position.toArray().every(Number.isFinite));if(o.geometry?.attributes.position)for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));});
assert.equal(SF.parts.length,26);assert.equal(MF.parts.length,21);assert.equal(scania.seatPositions.length,47);assert.equal(man.getState().passengerPlaces,41);
// Additive detailing belongs to the existing kit, remains hidden until fitted and
// does not reinterpret saved quantities or change geometry-check semantics.
const order=MF.createOrder();MF.applyOrder(man,order);assert.ok(entries.every(e=>!e.object.visible));const before=order.snapshot();order.manufacture('powertrain');assert.equal(order.inspect('powertrain',{profile:'wrong'}),false);assert.equal(before.revision,order.snapshot().revision);
const studio=fs.readFileSync('tools/man_coach.html','utf8');for(const preset of ['exhaust','television'])assert.ok(studio.includes('data-view="'+preset+'"'));new Function(studio.split('<script>').at(-1).split('</script>')[0]);
scania.dispose();man.dispose();console.log('PASS: Scania exhaust/logo/name badges/TV/wipers, independent MAN exhaust/badges/TV/wipers, finite geometry and existing kit ownership/quantities');
