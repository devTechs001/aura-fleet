'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts.js');
const e=P.buildCoachExperience(T),f=e.fabrication,ids=f.list().map(r=>r.id),run=(s)=>{for(let i=0;i<s*120;i++)e.update(1/120);};
assert.equal(ids.length,14);assert.deepEqual(f.history.flatMap((h,i)=>i%2===0?[h.event]:[]),ids.map(()=>'manufactured'));
for(let i=0;i<f.history.length;i+=2){assert.equal(f.history[i].event,'manufactured');assert.equal(f.history[i+1].event,'assembled');assert.equal(f.history[i].id,f.history[i+1].id);}
assert.equal(f.manufacture('__proto__'),false);assert.equal(f.assemble('powerpack'),false);
const before=e.getState();
for(const id of ids){
 const r=f.records.get(id),old=r.live.group;let disposed=0;old.traverse(o=>{if(o.geometry)o.geometry.addEventListener('dispose',()=>disposed++);});
 assert.ok(f.manufacture(id));const part=f.pendingPart(id);assert.notEqual(part.group,old);assert.ok(old.parent===r.mount);assert.equal(r.revision,1);assert.equal(f.bench.visible,true);
 const bounds=new T.Box3().setFromObject(part.previewRoot),size=bounds.getSize(new T.Vector3());assert.ok(Math.abs(Math.max(...size.toArray())-2.6)<1e-4);
 assert.ok(f.assemble(id));assert.equal(r.live,part);assert.equal(part.group.parent,r.mount);assert.deepEqual(part.group.position.toArray(),[0,0,0]);assert.equal(r.revision,2);assert.ok(disposed>0);assert.equal(f.bench.visible,false);assert.equal(f.assemble(id),false);
}
assert.deepEqual(e.getState(),before);e.update(1/60);
const types={};e.group.traverse(o=>{if(o.userData.type)(types[o.userData.type]??=[]).push(o);});
assert.equal(types.tintedSplitPane.length,2);assert.equal(types.heavyWindscreenMullion.length,1);assert.equal(e.frontFinish.noseSetback,0.24);
assert.equal(types.steeringTouchKey.length,12);assert.ok(e.roofCrown.group.children.some(o=>o.userData.detailCounts?.smokedRoofInset===2));
const key=id=>types.steeringTouchKey.find(k=>k.userData.control===id),tap=id=>assert.ok(e.interact(key(id)));
tap('volumeUp');assert.equal(e.getState().volume,0.6);tap('volumeDown');assert.equal(e.getState().volume,0.5);
for(const id of ['mute','headlights','hazards','doors','wipers','phone','horn']){tap(id);assert.equal(e.getState()[id],true);}
tap('page');assert.equal(e.getState().dashPage,'comfort');tap('page');assert.equal(e.getState().dashPage,'service');run(0.7);assert.equal(e.getState().horn,false);
for(const id of ['screens','cabinLights']){tap(id);assert.equal(e.getState()[id],false);}
const climate=id=>types.touchResponsiveKey.find(o=>o.userData.control===id);
e.interact(climate('temperatureUp'));assert.equal(e.getState().temperature,23);e.interact(climate('temperatureDown'));assert.equal(e.getState().temperature,22);e.interact(climate('fanSpeed'));assert.equal(e.getState().fanSpeed,3);e.interact(climate('stepLights'));assert.equal(e.getState().stepLights,false);
const under=f.records.get('underbody').live;e.set('bellyOpen',true);e.update(1/60);assert.equal(under.guards.visible,false);e.set('bellyOpen',false);e.update(1/60);assert.equal(under.guards.visible,true);
e.set('headlights',true);e.set('serviceBrake',true);e.set('engine',true);e.set('doors',false);run(2);e.set('gear','R');e.update(1/60);const rear=f.records.get('rear_lamps').live;
assert.ok(rear.tails.every(m=>m.material.emissiveIntensity>1));assert.ok(rear.brakes.every(m=>m.material.emissiveIntensity===3));assert.ok(rear.reverse.every(m=>m.material.emissiveIntensity===2.5));
e.set('wipers',true);run(0.35);const [a,b]=e.wipe.mechanisms;assert.ok(a.arms[0].rotation.x>0&&b.arms[0].rotation.x<0,'mirrored inward sweeps');assert.ok(a.root.position.z+a.carrier.position.z<0&&b.root.position.z+b.carrier.position.z>0,'blades never cross the centre mullion');
assert.ok(e.handles.pulleys.every(p=>e.engine.getObjectById(p.id)),'replacement engine pulleys rebound');
let count=0;e.group.updateMatrixWorld(true);e.group.traverse(o=>{if(o.geometry)count++;assert.ok(o.matrixWorld.elements.every(Number.isFinite));});assert.ok(count<850,'bounded geometry budget');assert.equal(e.seatPositions.length,55);assert.equal(e.group.userData.experience.roadTyres,8);
console.log('PASS: fourteen manufacture-before-assemble kits, actual replacement geometry + disposal/rebinding, split tinted panes, opposed wipers, 12 wheel keys/climate controls, styled tail/brake/reverse lamps, roof inserts and underfloor guards; '+count+' geometry objects');
