'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const T=require('../tools/web/three.min');
const Parts=require('../tools/vehicle_parts');
const Coach=require('../tools/man_coach');
const Factory=require('../tools/man_manufacturing');
const model=Coach.build(T,new T.Group(),Parts);
const find=name=>{const o=model.group.getObjectByName(name);assert.ok(o,name);return o;};
const bounds=name=>new T.Box3().setFromObject(find(name));
// v9: whole-chassis + bodywork redo (user: "proper assembling / redo the whole
// chassis / redo whole body works designs"); v8 snapshots are stale by design.
// v10: bodyworks redo part 2 — luggage lids, functional-area break lines, roof
// crown; v9 snapshots are stale by design.
// v11: bodyworks redo part 3 — rounded glazing silhouettes, heated driver
// glass, flat-floor deck lighting; v10 snapshots are stale by design.
assert.equal(model.getState().geometryRevision,'man-reconstruction-v11');
const expected={
 'MAN continuous crowned roof skin':'roof',
 'HVAC faired housing — unmeasured option':'climate',
 'MAN swept silver grille wing':'fascia',
 'MAN rear gloss-black service apron':'rear_body',
 'rear window':'glazing',
 'MAN wraparound dashboard':'cockpit',
 'driver nonslip footwell':'deck',
 'independent front lower-arm proxy':'rolling_chassis',
 'front round low fog lens':'lighting'
};
const entries=Factory.partition(model);
for(const [name,id]of Object.entries(expected)){
 const object=find(name);assert.equal(entries.find(e=>e.object===object).id,id,name+' kit owner');
}
let reconstructed=0;
model.group.traverse(o=>{
 if(!o.userData.visualReconstruction)return;
 reconstructed++;assert.equal(o.userData.dimensionsStatus,'unmeasured-project-surface');
 for(const attr of ['position','normal'])for(const n of o.geometry.attributes[attr].array)assert.ok(Number.isFinite(n),o.name+' '+attr);
});
assert.ok(reconstructed>=15);
// Dense projected surfaces must not interpolate across a curved cap using only polygon corners.
for(const name of ['MAN rear gloss-black service apron','MAN swept silver grille wing'])assert.ok(find(name).geometry.attributes.position.count>1000);
for(const name of ['MAN continuous crowned roof skin','HVAC faired housing — unmeasured option']){
 const box=bounds(name);assert.ok(box.max.y<=3.87);assert.ok(box.min.x>=-12.101/2&&box.max.x<=12.101/2);assert.ok(box.min.z>=-1.275&&box.max.z<=1.275);
}
assert.equal(model.wheels.length,6);assert.equal(model.steerPivots.length,2);assert.ok(Math.abs(model.steerPivots[0].position.x-model.steerPivots[1].position.x)<1e-9);
const xs=[...new Set(model.wheels.map(o=>o.position.x))];assert.ok(Math.abs(Math.abs(xs[0]-xs[1])-6.06)<1e-9);
// Footwell is below the saloon landing; the separate right control stack must not be buried in it.
assert.ok(bounds('driver nonslip footwell').max.y<bounds('front-entry upper landing').min.y);
assert.ok(bounds('7-inch media reference').min.y>bounds('media console').max.y);
assert.ok(bounds('centre-stack climate fascia').min.y>bounds('media console').max.y);
assert.ok(bounds('SmartSelect thumb support').min.y>=bounds('media console').max.y);
// Weather geometry was built in XY; the coach uses x-forward. Both pivots now belong at the front glass.
model.update(.1);model.group.updateMatrixWorld(true);
const pivots=[];model.windscreen.group.traverse(o=>{if(o.name==='wiper pivot')pivots.push(o.getWorldPosition(new T.Vector3()));});
assert.equal(pivots.length,2);for(const v of pivots){assert.ok(v.x>5.8&&v.x<6.13);assert.ok(Math.abs(v.z)<1.2);}assert.ok(Math.abs(pivots[0].x-pivots[1].x)<1e-6);
model.setWiper('lo');for(let i=0;i<12;i++)model.update(.1);assert.equal(model.windscreen.getMode(),'lo');assert.ok(Number.isFinite(model.windscreen.getAngleDeg()));
const original=entries.map(e=>e.object.visible),transforms=entries.map(e=>e.object.position.clone());
assert.equal(model.setReconstructionView('__proto__'),false);
for(let pass=0;pass<3;pass++){
 for(const mode of ['chassis','roof','deck','fascia','rear']){
  assert.equal(model.setReconstructionView(mode),true);model.update(.1);
  assert.ok(entries.some(e=>e.object.visible));
  assert.ok(entries.some(e=>!e.object.visible));
  assert.equal(model.getState().reconstructionView,mode);
 }
 model.setReconstructionView('assembled');
 assert.deepEqual(entries.map(e=>e.object.visible),original,'exact visibility restoration');
 assert.ok(entries.every((e,i)=>!e.object.userData.visualReconstruction||e.object.position.equals(transforms[i])),'inspection never moves geometry');
}
model.setCockpitView(true);model.update(.1);assert.equal(model.driver.group.visible,false,'driver cannot obscure inspection after animation pose');
model.setCockpitView(false);model.update(.1);assert.equal(model.driver.group.visible,true);
const html=fs.readFileSync('tools/man_coach.html','utf8');for(const mode of ['chassis','roof','deck'])assert.ok(html.includes('data-view="'+mode+'"'));
assert.ok(fs.readFileSync('tools/man_factory_ui.js','utf8').includes('totals.installed/F.parts.length*100'));
// Heavyweight styled chassis (user: "need heavyweight chassis, styled, large"):
// deep frame sections, drive-axle mass, driveline casing, fuel/air systems and
// full-width styled fairings — inside the rolling_chassis/powertrain/systems
// kits so the arena bench samples carry them too.
{
  const chassisParts={
    'heavyweight frame web':'rolling_chassis',
    'heavyweight frame top flange':'rolling_chassis',
    'heavyweight rear axle carrier':'rolling_chassis',
    'heavyweight rear axle tube':'rolling_chassis',
    'heavyweight front axle beam':'rolling_chassis',
    'styled chassis side fairing':'rolling_chassis',
    'fairing accent rail':'rolling_chassis',
    'fuel tank 480 l project volume':'systems',
    'fuel tank 200 l project volume':'systems',
    'fuel tank strap':'systems',
    'AdBlue tank packaging':'systems',
    'vertical air reservoir packaging':'systems',
    'D26 engine packaging block':'powertrain',
    'TipMatic gearbox packaging casing':'powertrain',
    'driveline coupling disc':'powertrain',
    'dual 120 A generator packaging':'powertrain'
  };
  for(const [name,id] of Object.entries(chassisParts)){
    const object=find(name);
    assert.equal(entries.find(e=>e.object===object).id,id,name+' kit owner');
  }
}
// Heavy-type side exhaust + side mirrors + 3D finish polish (user: "use side
// exhaust(heavy type), side mirrors, polish the chassis, roof, rear, fascia
// more 3d realistic look"). Identity names keep their powertrain kit; the
// outlet now blows out the LEFT flank behind the rear axle, with the visible
// heavy-type hardware and polished depth details around it.
{
  const out=find('formed exhaust outlet');
  assert.equal(out.userData.exit,'left side','exhaust outlet exits the left flank');
  const lip=bounds('MAN open exhaust lip');
  assert.ok(lip.min.z<-1.25,'heavy exhaust tip protrudes past the left flank');
  assert.ok(lip.min.x>-4.6&&lip.max.x<-3.6,'exhaust tip sits behind the rear axle');
  assert.ok(bounds('aftertreatment packaging canister').max.x<0,'aftertreatment stays rearward of mid-length');
  for(const name of ['heavy exhaust heat shield','exhaust clamp ring','exhaust mounting bracket','mirror lower arm','mirror wide-angle glass','mirror indicator strip','headlamp projector lens','headlamp bezel trim','grille chrome blade','roof transverse rib','rear diffuser fin','rear tow eye','brake chamber','fuel filler cap','air dryer canister','high-level brake strip'])find(name);
  const polishParts={
    'formed exhaust outlet':'powertrain',
    'MAN open exhaust lip':'powertrain',
    'MAN exhaust dark bore':'powertrain',
    'heavy exhaust heat shield':'powertrain',
    'mirror wide-angle glass':'mirrors_wipers',
    'mirror indicator strip':'mirrors_wipers',
    'grille chrome blade':'fascia',
    'headlamp projector lens':'lighting',
    'roof transverse rib':'roof',
    'rear diffuser fin':'rear_body',
    'rear tow eye':'rear_body',
    'high-level brake strip':'lighting'
  };
  for(const [name,id] of Object.entries(polishParts)){
    const object=find(name);
    assert.equal(entries.find(e=>e.object===object).id,id,name+' kit owner');
  }
  for(const n of ['fuel tank 480 l project volume','fuel tank 200 l project volume']){const b=bounds(n);assert.ok(b.min.z>=-1.275&&b.max.z<=1.275,n+' stays inside the body width');}
}
// 3D realism pass 2 (continue the polish): project tread + hub/stud wheel
// dressing, steer-safe wheel-house depth, glazing beltline seals/pillar
// reveals and plug-door hardware. Wheel parts inherit the wheel kit, the
// arch backing lives in body_shell so front steering cannot turn it, and
// seals/reveals join glazing with door parts inheriting entry.
{
  for(const name of ['tyre tread block — project pattern','wheel hub cap','wheel stud — project pattern','wheel arch liner backing','side glazing lower seal','side glazing upper seal','glazing pillar reveal','entry door handle','entry door kick plate','entry door drop seal'])find(name);
  const detailParts={
    'tyre tread block — project pattern':'wheel',
    'wheel hub cap':'wheel',
    'wheel stud — project pattern':'wheel',
    'wheel arch liner backing':'body_shell',
    'side glazing lower seal':'glazing',
    'side glazing upper seal':'glazing',
    'glazing pillar reveal':'glazing',
    'entry door handle':'entry',
    'entry door kick plate':'entry',
    'entry door drop seal':'entry'
  };
  for(const [name,id] of Object.entries(detailParts)){
    const object=find(name);
    assert.equal(entries.find(e=>e.object===object).id,id,name+' kit owner');
  }
}
// Smooth real-bus edges + tinted glazing (user: "edges smooth real (usually
// big round/curved edges not framed/sharp), tinted windows/screen"): large
// body-paint radii that read as flowing surface breaks — no bright frames —
// and one deep smoke tint shared by windows and windscreen.
{
  for(const name of ['roof side soft transition','front corner soft radius','rear corner soft radius','shoulder soft swell','wheel arch soft swell','skirt soft lower edge'])find(name);
  const softParts={
    'roof side soft transition':'roof',
    'front corner soft radius':'body_shell',
    'rear corner soft radius':'body_shell',
    'shoulder soft swell':'body_shell',
    'wheel arch soft swell':'body_shell',
    'skirt soft lower edge':'body_shell'
  };
  for(const [name,id] of Object.entries(softParts)){
    const object=find(name);
    assert.equal(entries.find(e=>e.object===object).id,id,name+' kit owner');
  }
  for(const n of ['rear window','continuous upper saloon glazing','single MAN-style windscreen — unmeasured curvature']){
    const c=find(n).material.color;
    assert.ok(c.r<.12&&c.g<.12&&c.b<.15,n+' carries the dark tint');
  }
}
// Real-bus dark graphic + hardware (photo research: docs/research/
// how_real_buses_look.md): the flowing swoosh/mask contrast edges, small
// amber/red side markers, dark windscreen visor band and handle-height
// crease that make real coaches read as real — no trim frames.
{
  for(const name of ['MAN side mask swoosh','MAN front dark mask band','side marker lamp — amber','side marker lamp — red','roof front visor band','flank character crease'])find(name);
  const realBusParts={
    'MAN side mask swoosh':'body_shell',
    'MAN front dark mask band':'fascia',
    'side marker lamp — amber':'lighting',
    'side marker lamp — red':'lighting',
    'roof front visor band':'roof',
    'flank character crease':'body_shell'
  };
  for(const [name,id] of Object.entries(realBusParts)){
    const object=find(name);
    assert.equal(entries.find(e=>e.object===object).id,id,name+' kit owner');
  }
}
model.dispose();model.dispose();assert.equal(model.setReconstructionView('roof'),false);
console.log('PASS: reference-labelled MAN cap/roof/dashboard surfaces, kit ownership, catalogue datums, raised control stack/low footwell, x-forward working wipers, reversible isolated inspections and driver visibility');
