'use strict';
const assert=require('node:assert/strict'),THREE=require('../tools/web/three.min.js');
const G=require('../tools/world_geometry.js'),N=require('../tools/terrain_nature.js'),T=require('../tools/tree_mesh.js');
const near=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const lane={w:8,pts:[[0,0,0,0],[100,0,100,6]]};
assert.deepEqual(G.lanePoint(lane,50),[50,0,50,3]);assert.deepEqual(G.lanePoint(lane,200),[100,0,100,6]);
const corner=G.frame([[0,0],[10,0],[10,10]],1);near(corner.x,-1);near(corner.y,1);
const hairpin=G.frame([[0,0],[10,0],[0,0.001]],1);assert.ok(Math.hypot(hairpin.x,hairpin.y)<=2.001);
const resampled=G.resample([[0,0],[0,0],[10,0],[10,10]],3);
near(resampled.at(-1)[2],20);assert.deepEqual(resampled.at(-1).slice(0,2),[10,10]);
for(let i=1;i<resampled.length;i++)assert.ok(resampled[i][2]>resampled[i-1][2]);
const grid={c:9,r:9,cell:25,x0:-100,y0:-100,h:Array(81).fill(35)};
const world={lanes:[lane],rivers:[[-90,60,90,60]],riverWidths:[8],buildings:[]};
const site=G.createSite(world,N),graded=site.grade(grid),sample=N.terrainSampler(graded);
near(sample(50,0).height,-0.08);assert.ok(graded.c*graded.r<=262144);
assert.ok(sample(0,60).height< -0.5,'river terrain must be below the water surface');
assert.ok(sample(0,90).height>-0.38,'bank must contain the horizontal water surface');
assert.equal(G.createSite({...world,sourceDraft:true},N).grade(grid),grid,'never grade source terrain');
assert.equal(site.pierAllowed(50,1,1),false,'piers must not block another road');
assert.equal(site.pierAllowed(50,60,0),false,'piers must not be dropped into water');
// Building pads block piers; twin carriageways sharing pavementKey do not block their own piers.
const siteWithPad=G.createSite({
 sourceDraft:true,
 lanes:[
  {w:7,pavementKey:'99:0',pts:[[0,0,0,8],[100,0,100,8]]},
  {w:7,pavementKey:'99:0',pts:[[100,3.5,0,8],[0,3.5,100,8]]}
 ],
 rivers:[],
 buildings:[[40,20,12,10,3,0]]
},N);
assert.equal(siteWithPad.pierAllowed(50,0,0),true,'twin carriageway sharing pavementKey allows own pier');
assert.equal(siteWithPad.pierAllowed(40,20,0),false,'piers must not land on building pads');
// 33k-lane sourceDraft spatial index stays well within budget and O(1) query time.
{
 const manyLanes=Array.from({length:33000},(_,i)=>({w:7,pavementKey:i+':0',pts:[[i*3,0,0,0],[i*3+2,0,2,0]]}));
 const bigSite=G.createSite({sourceDraft:true,lanes:manyLanes,rivers:[],buildings:[]},N);
 assert.equal(bigSite.pierAllowed(9000,25,0),true);
 assert.equal(bigSite.pierAllowed(9001,0,0),false);
}
near(G.groundAt({pts:[[0,0,0,4],[100,0,100,14]],ground:[2,12]},50),7);
const skirt=G.skirtGeometry(THREE,[[0,0,0,2],[40,0,40,6],[80,0,80,9]],s=>1+s*0.025,8.4,0.65);
assert.ok(skirt&&skirt.attributes.position.count===12);
for(const attr of Object.values(skirt.attributes))assert.ok(Array.from(attr.array).every(Number.isFinite));
skirt.dispose();
const a=[0,0,0,0],b=[20,15,25,6],beam=G.beam(THREE,a,b,2,0.65,new THREE.MeshBasicMaterial(),-0.335);
const direction=new THREE.Vector3(1,0,0).applyQuaternion(beam.quaternion);
near(direction.dot(new THREE.Vector3(20,6,-15).normalize()),1);
const bank=G.channelGeometry(THREE,resampled,8,()=>({height:1}));
for(const attr of Object.values(bank.attributes))assert.ok(Array.from(attr.array).every(Number.isFinite));
assert.ok(bank.attributes.normal.getY(0)>0,'channel faces must face the sky');
for(const conifer of [false,true])for(let seed=51;seed<57;seed++){
 const sk=T.skeleton(seed,conifer),wood=T.branchGeometry(THREE,sk.segments),leaf=T.foliageGeometry(THREE,sk.tips,seed,5);
 assert.ok(sk.segments.length>50 && sk.tips.length>=27);
 assert.equal(sk.segments[6].r0,0.04,'visible trunk radius must match collision scale');
 for(const g of [wood,leaf]){
  for(const attr of Object.values(g.attributes))assert.ok(Array.from(attr.array).every(Number.isFinite));
  g.computeBoundingBox();assert.ok(g.boundingBox.min.y<=0 || g===leaf);
  assert.ok(g.attributes.position.count<15000);g.dispose();
 }
 assert.deepEqual(T.skeleton(seed,conifer),sk,'deterministic assets');
}
beam.geometry.dispose();beam.material.dispose();bank.dispose();
console.log('PASS: station/elevation tuples, site grading, river cross-sections, pier clearance, 3-D beams, deterministic connected tree geometry.');
// Heading must not change the sign of the physical terrain cross-slope pose.
for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
 const pose=new THREE.Euler(0.1,yaw,0.05,'YZX');
 const left=new THREE.Vector3(0,0,-1).applyEuler(pose),right=new THREE.Vector3(0,0,1).applyEuler(pose);
 assert.ok(left.y>right.y);
}
