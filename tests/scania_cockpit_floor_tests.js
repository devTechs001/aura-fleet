'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min'),S=require('../tools/scania_irizar'),P=require('../tools/vehicle_parts');
const a=S.build(T,P),b=S.build(T,P);a.group.updateMatrixWorld(true);
for(const n of ['closed cockpit belly pan','insulated passenger floor underside','front footwell bulkhead','driver side footwell liner','centre footwell liner','fitted forward footwell floor','forward footwell underside'])assert.ok(a.deck.getObjectByName(n),n);
// Downward rays at real driver/aisle/forward footwell locations must hit manufactured floor, not the studio ground.
const ray=new T.Raycaster(),meshes=[];a.deck.traverse(o=>{if(o.isMesh)meshes.push(o);});a.experience.groups['finished stairs'].traverse(o=>{if(o.isMesh)meshes.push(o);});meshes.push(...a.stairs);
for(const [x,z,minY] of [[6.2,-.72,1.0],[5.3,0,1.5],[5.7,.05,1.5],[6.1,.35,1.0],[6.5,.8,1.0],[6.9,1.14,1.0],[-2,0,1.5]]){ray.set(new T.Vector3(x,2.2,z),new T.Vector3(0,-1,0));const hits=ray.intersectObjects(meshes,false);assert.ok(hits.length&&hits[0].point.y>=minY,JSON.stringify({x,z,hit:hits[0]?.point}));}
// These are closed volumes from below too, not one-sided plane decals.
for(const [x,z] of [[6.2,-.72],[6.9,.8],[-2,0]]){ray.set(new T.Vector3(x,.15,z),new T.Vector3(0,1,0));const hits=ray.intersectObjects(meshes,false);assert.ok(hits.length&&hits[0].point.y<1.45);}
for(const step of a.stairs){const box=new T.Box3().setFromObject(step);for(const wheel of a.wheels.filter(w=>w.axle==='front'&&w.side===1))assert.ok(!box.intersectsBox(new T.Box3().setFromObject(wheel.pivot)),'stair treads do not intrude into the front tyre');}
assert.ok(a.deck.getObjectByName('front wheelhouse inner closure'));
const shell=a.cockpit.getObjectByName('continuous wraparound dashboard shell');assert.ok(shell.userData.closedReturns);assert.ok(shell.geometry.attributes.position.count>=49*8);
assert.equal(a.handwheel.userData.spokes,3);for(const name of ['leather flat-bottom wheel rim','handwheel stitched seam','padded multifunction wheel hub','steering column bellows shroud','stitched instrument hood perimeter'])assert.ok(a.cockpit.getObjectByName(name),name);
assert.equal(a.wheelTargets.length,4);for(const key of a.wheelTargets){assert.ok(key.userData.control);assert.equal(key.parent,a.handwheel);}
for(const degrees of [0,15,25,40,90,NaN,Infinity]){const applied=a.setWheelTilt(degrees);assert.ok(applied>=15&&applied<=40);assert.ok(Math.abs(a.cockpitAssembly.wheelMount.rotation.z+applied*Math.PI/180)<1e-9);}assert.equal(b.getState().wheelTilt,20);
a.interact('dashboard:toggle');assert.equal(a.getState().dashboardMode,'night');assert.equal(a.getState().lighting.dashboardMode,'night');a.interact('hmi:overview');assert.equal(a.getState().hmiPage,'overview');assert.equal(b.getState().dashboardMode,'day');
const html=fs.readFileSync('tools/scania_irizar.html','utf8');assert.ok(!html.includes("else{setView('cabin');"),'interior presets must not hide the enclosing shell');for(const mode of ['floor','underbody'])assert.ok(html.includes('data-camera="'+mode+'"'));assert.ok(html.includes('...assembly.wheelTargets'));
a.dispose();b.dispose();console.log('PASS: closed cockpit/deck/forward floor from both sides, assembled interior presets, redesigned dual-level fascia, three-spoke leather steering, isolated tilt and functioning wheel controls');
