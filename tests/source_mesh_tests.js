'use strict';
// CPU geometry tests using the actual vendored Three.js, not a renderer mock.
const assert = require('node:assert/strict');
const THREE = require('../tools/web/three.min.js');
const {createPrism} = require('../tools/source_building_mesh.js');
const ring = [[0,0],[10,0],[10,4],[4,4],[4,10],[0,10]];
const material = new THREE.MeshBasicMaterial();
function near(a,b,e=1e-5) { assert.ok(Math.abs(a-b)<e, `${a} != ${b}`); }
for (const points of [ring,[...ring].reverse()]) {
  const source = {footprint:points,heightM:12.8,sourceId:'synthetic:concave',heightStatus:'test'};
  const mesh = createPrism(THREE,source,[5,5],material,material);
  mesh.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(mesh);
  near(bounds.min.x,0);near(bounds.max.x,10);
  near(bounds.min.y,0);near(bounds.max.y,12.8);
  near(bounds.min.z,-10);near(bounds.max.z,0);
  assert.equal(mesh.userData.sourceBuilding,source);
  // The L-shaped top must cover 64 m², NOT its solid 100 m² AABB.
  const positions=mesh.geometry.attributes.position,index=mesh.geometry.index;
  const count=index?index.count:positions.count;
  let capArea=0;
  for(let i=0;i<count;i+=3) {
    const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);
    if(ids.every(k=>Math.abs(positions.getZ(k)-12.8)<1e-5)) {
      const [a,b,c]=ids.map(k=>[positions.getX(k),positions.getY(k)]);
      capArea+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;
    }
  }
  near(capArea,64);
  mesh.geometry.dispose();
}
assert.throws(()=>createPrism(THREE,{footprint:ring,heightM:NaN},[5,5],material,material));
assert.throws(()=>createPrism(THREE,{footprint:[[0,0]],heightM:12},[5,5],material,material));
material.dispose();
console.log('Source prism triangulation, winding and world-axis geometry tests passed (no GPU).');
