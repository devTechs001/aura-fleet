'use strict';
// Real camera/geometry helpers with actual vendored Three.js math; no GPU claim.
const assert=require('node:assert/strict'),THREE=require('../tools/web/three.min.js');
const core=require('../tools/atlas_core.js');
function near(a,b,e=1e-8){assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);}
const orbit=new core.Orbit();orbit.target=[12000,-18000];orbit.distance=45000;
const original=orbit.pose();orbit.rotate(2*Math.PI/.006,0);
original.position.forEach((n,i)=>near(n,orbit.pose().position[i])); // full 360°, not vehicle-relative
const camera=new THREE.PerspectiveCamera();camera.position.set(...orbit.pose().position);camera.lookAt(...orbit.pose().target);camera.updateMatrixWorld(true);
const ray=new THREE.Vector3();camera.getWorldDirection(ray);const wanted=new THREE.Vector3(...orbit.pose().target).sub(camera.position).normalize();near(ray.distanceTo(wanted),0);
orbit.zoom(-1e8);assert.equal(orbit.distance>0,true);for(let i=0;i<20;i++)orbit.zoom(-1000);assert.equal(orbit.distance,25);
for(let i=0;i<20;i++)orbit.zoom(1000);assert.equal(orbit.distance,120000);
orbit.rotate(0,1e8);assert.equal(orbit.pitch,1.54);orbit.rotate(0,-1e8);assert.equal(orbit.pitch,.06);
const before=orbit.target.slice();orbit.pan(100,50);assert.notDeepEqual(orbit.target,before);assert.ok(orbit.target.every(Number.isFinite));
orbit.fit([100,200,300,400]);assert.deepEqual(orbit.target,[200,300]);assert.ok(orbit.distance>200);
const tour=core.partTour([[0,0],[10,0],[10,10]]);near(tour.length,20);
assert.deepEqual(tour.sample(15).point,[10,5]);assert.equal(tour.sample(15).done,false);
assert.deepEqual(tour.sample(1e6),{point:[10,10],done:true}); // no wrap/jump to a second part
assert.deepEqual(tour.sample(-1).point,[0,0]);
assert.throws(()=>core.partTour([[[0,0],[10,0]],[[100,100],[110,100]]]));
assert.throws(()=>core.partTour([[0,0],[0,0]]));
const tile=(file,n,x)=>({file,pointCount:n,bounds:[x,0,x+100,100]});
const choice=core.detailCells([tile('a',100,0),tile('b',200,500),tile('c',400,1000),tile('d',1,1e6)],[0,0],2,350);
assert.equal(choice.selected.length,2);assert.equal(choice.points,300);assert.equal(choice.budgetLimited,true);
const frame={originLatLon:[-1.286389,36.817223],earthRadiusM:6371008.8};
const world={geo:{projection:'local-equirectangular-sphere',scale:1,axis:'+x east, +y north',referenceLat:frame.originLatLon[0],referenceLon:frame.originLatLon[1],earthRadiusM:frame.earthRadiusM}};
const transform=core.buildingTransform(world,frame);const source=[800,-600];const transformed=transform(source);source.forEach((n,i)=>near(n,transformed[i],1e-6));
const shifted=structuredClone(world);shifted.geo.referenceLon+=.1;const p=core.buildingTransform(shifted,frame)([0,0]);assert.ok(p[0]>11000&&p[0]<11200);near(p[1],0);
const compressed=structuredClone(world);compressed.geo.scale=.1;assert.throws(()=>core.buildingTransform(compressed,frame));
const roads=[{id:'inventory/1',name:'Thika Road',ref:'A2',county:'Kiambu',parts:[[[0,0],[10,0]]]},
{id:'inventory/2',name:'Other',ref:'X',county:'Nairobi',parts:[[[10,-5],[10,5]]]}];
assert.equal(core.validateRoads(roads),4);assert.equal(core.search(roads,' thika ','Kiambu').length,1);assert.equal(core.search(roads,'A2','Nairobi').length,0);
assert.equal(core.search(roads,'<script>','').length,0);assert.throws(()=>core.validateRoads([roads[0],roads[0]]));
const invalid=structuredClone(roads);invalid[0].parts[0][0][0]=NaN;assert.throws(()=>core.validateRoads(invalid));
console.log('Atlas 360 orbit/pan/zoom, true-north frame, no-gap tours, detail budgets, source alignment and search passed (CPU)');
