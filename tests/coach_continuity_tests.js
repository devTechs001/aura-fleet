'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts.js');
const e=P.buildCoachExperience(T),f=e.fabrication,types={};e.group.updateMatrixWorld(true);e.group.traverse(o=>{if(o.userData.type)(types[o.userData.type]??=[]).push(o);});
const run=s=>{for(let i=0;i<Math.round(s*120);i++)e.update(1/120);};
assert.equal(types.continuousSculptedNose.length,1);assert.equal(types.modernTeardropHeadlamp.length,2);
const surface=e.frontFinish.surface;assert.equal(surface.mesh.parent,e.parts.nose.group);const p=surface.mesh.geometry.attributes.position;
for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getX(i)-surface.faceX(p.getY(i),p.getZ(i)))<1e-5,'all fascia rows use one continuous curvature datum');
assert.ok(surface.mesh.geometry.attributes.normal.getX(500)>0.8,'front skin normals face outward');
for(const y of [1.13,0.56])for(const z of [-0.5,0.5]){const ray=new T.Raycaster(new T.Vector3(7,y,z),new T.Vector3(-1,0,0)),hit=ray.intersectObject(e.parts.nose.group,true)[0];assert.notEqual(hit.object.material,surface.mesh.material,'curved grille does not intersect the convex skin');}
assert.ok(surface.mesh.material.clearcoat>=0.9&&surface.mesh.material.roughness<0.25);
assert.equal(e.frontFinish.mark.userData.raised,true);assert.ok(e.frontFinish.mark.children.slice(1).every(o=>o.geometry.type==='ExtrudeGeometry'));
for(const pane of e.parts.nose.windscreens){assert.ok(pane.material.opacity>=0.70);assert.ok(pane.material.color.getHex()<0x202525);}
const lower=types.solidMiddleDoorLowerPanel[0],upper=types.middleDoorUpperGlazing[0];assert.ok(lower.geometry.parameters.height>=0.9);assert.ok(upper.geometry.boundingBox===null||upper.geometry.boundingBox.min.y>1);
upper.geometry.computeBoundingBox();assert.ok(upper.geometry.boundingBox.min.y>1.0,'glass starts above solid waist, no full-height glass overlay');
assert.equal(types.sealedRearServiceSurround.length,1);assert.equal(types.sealedRearServiceSurround[0].geometry.parameters.shapes.holes.length,1,'clean rear frame retains a real opening for the service hatch');
assert.equal(types.entrySeatProtectiveGlass.length,2);assert.equal(types.translucentDriverDeckDivider,undefined,'driver-deck glass explicitly removed in pass09');
for(const shield of types.entrySeatProtectiveGlass){assert.ok(Math.abs(shield.position.x)>0.49);assert.ok(shield.position.z-shield.geometry.parameters.depth/2>0.27,'aisle is not bridged by glass');}
const c=f.records.get('curtains').live;assert.equal(e.getState().curtains,'half');assert.ok(c.drapes.isInstancedMesh);assert.equal(c.drapes.count,c.bays.length*2);assert.equal(c.drapes.userData.coverage,0.5);
assert.equal(e.set('curtains','bogus'),false);assert.equal(e.set('curtains',true),false);
e.set('curtains','wrapped');e.update(1/120);assert.ok(c.drapes.userData.coverage<0.5&&c.drapes.userData.coverage>0.11,'curtains ease rather than jump');run(3);assert.ok(Math.abs(c.drapes.userData.coverage-0.11)<1e-5);
e.set('curtains','closed');run(4);assert.ok(Math.abs(c.drapes.userData.coverage-1)<1e-5);
assert.ok(c.bays.filter(b=>b.side===1).every(b=>b.hi<=-0.54||b.lo>=0.54),'no curtain spans door opening');
assert.equal(e.connected.archLights.length,6);e.set('wheelLights',false);e.update(0);assert.ok(e.connected.archLights.every(o=>o.material.emissiveIntensity===0));e.set('wheelLights',true);e.update(0);assert.ok(e.connected.archLights.every(o=>o.material.emissiveIntensity>1));
e.set('smartBoarding',true);let s=e.getState();assert.ok(s.smartBoarding&&s.doors&&s.parkingBrake&&s.stepLights&&s.cabinLights);assert.equal(s.gear,'N');assert.equal(s.rideMode,'kneel');run(6);assert.ok(e.door.rotation.y>1&&e.ride.pose.roll>0.05);
e.set('doors',false);assert.equal(e.getState().smartBoarding,false,'manual overrides cancel readiness indication');e.set('smartBoarding',true);assert.equal(e.set('gear','D'),false);assert.equal(e.getState().smartBoarding,true,'open entry blocks gear engagement');e.set('smartBoarding',true);e.set('rideMode','normal');assert.equal(e.getState().smartBoarding,false);
e.set('smartBoarding',true);e.set('smartBoarding',false);assert.equal(e.getState().doors,false);assert.equal(e.getState().rideMode,'normal');
for(const id of ['entry_guard','curtains']){assert.equal(f.assemble(id),false);assert.ok(f.manufacture(id));assert.ok(f.assemble(id));assert.equal(f.records.get(id).revision,2);}
e.update(0.1);e.group.updateMatrixWorld(true);let n=0,vertices=0;e.group.traverse(o=>{assert.ok(o.matrixWorld.elements.every(Number.isFinite));if(o.geometry){n++;vertices+=o.geometry.attributes.position.count;assert.ok(Array.from(o.geometry.attributes.position.array).every(Number.isFinite));}});assert.ok(n<850);assert.ok(vertices<800000,'adaptive bending stays within the vertex budget');
assert.equal(e.seatPositions.length,55);assert.equal(e.group.userData.experience.passengerDoors,1);assert.equal(e.group.userData.experience.roadTyres,8);
console.log('PASS: shared smooth fascia datum, teardrop lamps + extruded badge, solid-bottom/glass-top entry, protective screens, animated three-mode pleated curtains, six arch lights, smart boarding + manual overrides; '+n+' geometry objects');
