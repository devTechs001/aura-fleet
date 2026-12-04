'use strict';
// Actual Three.js scene objects; CPU-only, no WebGL/screenshot assertion.
const assert = require('node:assert/strict');
const THREE = require('../tools/web/three.min.js');
const solar = require('../tools/solar_lighting.js');
function sample(enu) { return {solar:{valid:true, model:'noaa-fractional-year', directionENU:enu}}; }
function near(a,b,e=1e-12) { assert.ok(Math.abs(a-b)<e,`${a} != ${b}`); }
assert.deepEqual(solar.direction(sample([1,0,0])),[1,0,-0]); // east
assert.deepEqual(solar.direction(sample([0,1,0])),[0,0,-1]); // north -> -z
assert.deepEqual(solar.direction(sample([0,0,1])),[0,1,-0]); // up
assert.equal(solar.direction({}),null);
assert.equal(solar.direction({solar:{valid:false}}),null);
assert.equal(solar.direction(sample([0,0,0])),null);
assert.equal(solar.direction(sample([1,NaN,0])),null);
assert.equal(solar.direction(sample([1,0])),null);
assert.equal(solar.direction({solar:{...sample([1,0,0]).solar,model:'stylized'}}),null);
const light = new THREE.DirectionalLight();
const scene = new THREE.Scene(); scene.add(light,light.target);
const enu = [0.6,0,0.8];
const direction = solar.direction(sample(enu));
for(const [x,north] of [[0,0],[1000,-2300],[-750,415]]) {
  assert.equal(solar.applySun(light,direction,x,north),true);
  scene.updateMatrixWorld(true);
  const rendered = light.position.clone().sub(light.target.position).normalize();
  direction.forEach((v,i)=>near(rendered.getComponent(i),v));
  near(light.target.position.x,x);near(light.target.position.z,-north);
  near(light.position.distanceTo(light.target.position),180);
}
const before = light.position.clone();
assert.equal(solar.applySun(light,null,0,0),false);
assert.ok(light.position.equals(before));
console.log('Core ENU -> Three mapping and player-relative light target passed (actual Three.js, no GPU)');
