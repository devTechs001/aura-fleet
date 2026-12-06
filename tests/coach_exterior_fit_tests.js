'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts.js');
const e=P.buildCoachExperience(T),dims={L:13.115,W:2.55},types={};
const run=s=>{for(let i=0;i<s*120;i++)e.update(1/120);};
e.group.traverse(o=>{if(o.userData.type)(types[o.userData.type]??=[]).push(o);});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
assert.equal(types.linkedFrontSideWindow.length,2);
for(const pane of types.linkedFrontSideWindow){const {rows,cols,side}=pane.userData,p=pane.geometry.attributes.position;
 const contains=(attr,q)=>{for(let i=0;i<attr.count;i++)if(Math.abs(attr.getX(i)-q[0])<1e-5&&Math.abs(attr.getY(i)-q[1])<1e-5&&Math.abs(attr.getZ(i)-q[2])<1e-5)return true;return false;};
 for(let j=0;j<=rows;j++)assert.ok(contains(p,P.coachGlazingPoint(dims,j/rows,side)),'front glazing datum survives the driver-door cut');
 const body=types.fixedCockpitQuarter.find(o=>o.userData.side===side).geometry.attributes.position;
 const end=P.coachGlazingPoint(dims,0,side);
 for(let i=0;i<=cols;i++){const f=i/cols;if(!Number.isInteger(f*32))continue;const q=[4.33+(end[0]-4.33)*f,2.31+(end[1]-2.31)*f,side*1.26*(1-f)+end[2]*f];
  if(side<0&&q[0]<4.96&&q[1]>1.16)continue;assert.ok(contains(p,q)&&contains(body,q),'fixed waist join outside the opening');}
}
for(const pane of types.tintedSplitPane){assert.ok(pane.geometry.attributes.position.count>2500,'denser curved front panes');assert.ok(pane.material.opacity>0.7);}
const rp=e.roofCrown.frontBlend.geometry.attributes.position;
for(let i=0;i<=32;i++){const q=P.coachGlazingPoint(dims,1,i/16-1),k=18*33+i;q.forEach((v,j)=>near(rp.array[k*3+j],v));}
const detail=(part,type)=>{let n=0;part.traverse(o=>{n+=o.userData.type===type?1:0;n+=o.userData.detailCounts?.[type]||0;});return n;};
const kit=id=>e.fabrication.records.get(id).live;
assert.equal(detail(kit('mirrors').group,'sealedMirrorHousing'),2);assert.equal(kit('mirrors').faces.length,4);assert.ok(kit('mirrors').faces.every(f=>f.material.metalness===1&&f.material.roughness<0.05));
assert.equal(detail(kit('enclosure').group,'closedWheelArchLiner'),6);assert.equal(detail(kit('enclosure').group,'closedDriverStairRiser'),2);
assert.equal(detail(kit('enclosure').group,'frontOverhangBellyPan'),1);assert.equal(detail(kit('enclosure').group,'raisedExteriorVisibleDashCrown'),1);
e.set('bellyOpen',true);e.update(0.1);assert.equal(kit('enclosure').covers.visible,false);e.set('bellyOpen',false);e.update(0.1);assert.equal(kit('enclosure').covers.visible,true);
assert.equal(detail(kit('rear_lamps').group,'opaqueRearLampBack'),2);assert.equal(detail(kit('rear_lamps').group,'sealedRearLampSocket'),2);assert.equal(detail(kit('rear_lamps').group,'rearLampOuterSealedCover'),2);
e.group.updateMatrixWorld(true);for(const shell of e.cockpit.group.children.slice(0,2))assert.ok(new T.Box3().setFromObject(shell).min.z>-1.16,'dashboard mouldings stay inboard of tapered side skin');const r=kit('rear_lamps').group;
const enclosure=kit('enclosure').group;for(const x of [3.9,4.2,4.8,5.8])for(const z of [-0.4,0.4]){const origin=enclosure.localToWorld(new T.Vector3(x,0.10,z)),dir=new T.Vector3(0,1,0).transformDirection(enclosure.matrixWorld);assert.ok(new T.Raycaster(origin,dir,0,1.3).intersectObject(enclosure,true).length,'covered front/stair underside');}
assert.equal(detail(e.finalFit.group,'closedNoseQuarterCorner'),2);
for(const side of [-1,1])for(const y of [0.5,0.9,1.3]){const fit=e.finalFit.group,origin=fit.localToWorld(new T.Vector3(6.10,y,side*2)),dir=new T.Vector3(0,0,-side).transformDirection(fit.matrixWorld);assert.ok(new T.Raycaster(origin,dir,0,1).intersectObject(fit,true).length,'opaque rounded nose/quarter join');}
// Looking through each lens reaches an opaque backing instead of the coach interior.
for(const side of [-1,1]){const origin=r.localToWorld(new T.Vector3(-0.2,1.03,side*1.025)),dir=new T.Vector3(1,0,0).transformDirection(r.matrixWorld);const hits=new T.Raycaster(origin,dir,0,0.5).intersectObject(r,true);assert.ok(hits.some(h=>!h.object.material.transparent),'closed lamp backs stop an inward ray');}
const exhaust=kit('exhaust').group;let outlet;exhaust.traverse(o=>{if(o.userData.type==='hollowPolishedExhaustOutlet')outlet=o;});assert.ok(outlet);assert.equal(outlet.userData.exit,'left side');near(Math.abs(outlet.rotation.x),Math.PI/2);near(outlet.position.z,-0.69);
assert.equal(types.lowerSkirtRubStrip,undefined,'obsolete straight trim is removed, not just hidden');
assert.equal(kit('running_gear').slots.length,6);assert.equal(kit('running_gear').rotors.count,6);
assert.equal(e.fabrication.records.get('running_gear').mount.parent,e.group,'wheel fastenings stay grounded while body moves');
e.set('steering',0.8);e.set('rideMode','raised');run(1);const hardware=kit('running_gear');const matrix=new T.Matrix4();hardware.rotors.getMatrixAt(0,matrix);near(new T.Vector3().setFromMatrixPosition(matrix).y,0.52175);
const first=hardware.slots[0],wheel=e.ride.wheels.find(w=>w.userData.axle===first.role&&Math.sign(w.position.z)===first.side);near(new T.Euler().setFromRotationMatrix(matrix).y,new T.Euler().setFromRotationMatrix(new T.Matrix4().makeRotationY(wheel.rotation.y)).y);
e.set('wipers',false);run(2);for(const m of e.wipe.mechanisms){near(m.root.position.y,0.94);near(Math.abs(m.blade.rotation.x),Math.PI/2);}
e.set('wipers',true);run(0.4);assert.ok(e.wipe.deployment>0.9);e.set('wipers',false);run(4);assert.ok(e.wipe.parked);assert.ok(e.wipe.deployment<0.01);
e.set('roofMode','arrival');e.update(0.1);const colors=Array.from(e.finalFit.lamps.instanceColor.array);e.update(0.3);assert.notDeepEqual(Array.from(e.finalFit.lamps.instanceColor.array),colors);assert.ok(e.roofCrown.lights.children.some(l=>l.userData.type==='continuousRoofShoulder'));
e.set('roofMode','bad');assert.equal(e.getState().roofMode,'arrival');e.set('roofMode','off');e.update(0.1);assert.ok(e.roofCrown.lights.children.every(l=>l.material.emissiveIntensity<0.1));
e.set('headlights',true);e.update(0.1);let warm=false;e.group.traverse(o=>{if(o.material?.emissive?.getHex()===0xfff3df)warm=true;});assert.ok(warm,'neutral-warm headlamps');
let geometry=0,vertices=0;e.group.updateMatrixWorld(true);e.group.traverse(o=>{assert.ok(o.matrixWorld.elements.every(Number.isFinite));if(o.geometry){geometry++;vertices+=o.geometry.attributes.position.count;assert.ok(Array.from(o.geometry.attributes.position.array).every(Number.isFinite));}});
assert.ok(geometry<850,geometry);assert.ok(vertices<800000,vertices);assert.equal(e.seatPositions.length,55);assert.equal(e.group.userData.experience.roadTyres,8);
console.log(`PASS: shared dense front/side/roof glazing edges, closed cockpit/stairs/wheel wells, fitted mirrors, sealed lamp backs, side exhaust, grounded brakes and steer retention, divider-park wipers, animated top/side/rear lamps; ${geometry} geometry / ${vertices} stored vertices`);
