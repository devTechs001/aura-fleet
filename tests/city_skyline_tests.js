'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min'),S=require('../tools/city_skyline'),A=require('../tools/city_appearance');
const read=p=>JSON.parse(fs.readFileSync(p)),index=read('data/generated/city_network/index.json');
for(const city of Object.keys(S.variants)){
 const source=read('data/generated/city_network/'+index.cities.find(c=>c.id===city).file),before=JSON.stringify(source),targets=S.sourceTargets(source);
 assert.ok(targets.length>0&&targets.length<=8);assert.deepEqual(targets,S.sourceTargets(source));
 for(const [i,t]of targets.entries()){const b=source.buildings.find(b=>b.sourceId===t.id);assert.equal(t.heightM,b.heightM);assert.equal(t.heightStatus,b.heightStatus||'unknown-source-height');assert.equal(t.sourceGeometryModified,false);assert.equal(t.identityVerified,false);assert.ok(t.distanceM>=160);if(i)assert.ok(targets[i-1].heightM>=t.heightM);}
 for(const variant of S.variants[city]){
  const plan=S.layout(city,variant);assert.deepEqual(plan,S.layout(city,variant));assert.equal(plan.rows.length,20);assert.equal(plan.towers.length,3);assert.equal(plan.dimensionsStatus,'artistic-not-surveyed');for(const k of ['sourceGeometry','mapPlacement','collision','navigationReady','replica'])assert.equal(plan[k],false);
  for(const side of [-1,1]){const rows=plan.rows.filter(r=>r.side===side);for(let i=0;i<rows.length;i++){const r=rows[i];assert.ok(Math.abs(r.x)-r.width/2>plan.road.width/2+10);assert.ok(r.heightM<plan.towers[0].heightM*.4);if(i){assert.ok(r.heightM>=rows[i-1].heightM);assert.ok(rows[i-1].z-r.z>r.depth);}}}
  const focal=plan.towers[0];assert.equal(focal.x,0);assert.ok(focal.z+focal.depth*.7<plan.road.endZ);for(const t of plan.towers.slice(1))assert.ok(t.heightM<focal.heightM*.8);
  const model=S.create(T,city,variant),g=new Set(),m=new Set();let meshes=0;
  model.group.traverse(o=>{if(!o.isMesh)return;meshes++;assert.equal(o.userData.synthetic,true);assert.equal(o.userData.mapPlacement,false);assert.equal(o.userData.collision,false);g.add(o.geometry);for(const material of Array.isArray(o.material)?o.material:[o.material])m.add(material);for(const a of Object.values(o.geometry.attributes))assert.ok(Array.from(a.array).every(Number.isFinite));o.geometry.computeBoundingBox();assert.ok(o.geometry.boundingBox.min.y+o.position.y>=-.26);if(o.geometry.attributes.facadeStyle){assert.equal(o.geometry.attributes.facadeStyle.count,o.geometry.attributes.position.count);assert.equal(o.geometry.attributes.facadeUV.count,o.geometry.attributes.position.count);}});
  assert.ok(meshes>=60&&meshes<=120);assert.ok(m.size<=6);let gd=0,md=0;g.forEach(x=>x.addEventListener('dispose',()=>gd++));m.forEach(x=>x.addEventListener('dispose',()=>md++));model.dispose();model.dispose();assert.equal(gd,g.size);assert.equal(md,m.size);assert.equal(model.group.parent,null);
 }
 assert.equal(JSON.stringify(source),before);
 const low={sourceId:'way/1',heightM:44.9},high={...low,heightM:45};assert.ok(A.style(city,low).family<=2);assert.ok((city==='nairobi'?[1,2,3]:[4]).includes(A.style(city,high).family));
}
for(const bad of [{},{id:'other',buildings:[]},{id:'nairobi',buildings:Array(10001).fill({})}])assert.throws(()=>S.sourceTargets(bad));
assert.deepEqual(S.sourceTargets({id:'mombasa',buildings:[{sourceId:'way/1',heightM:200,footprint:[[0,0],[1,0],[NaN,1]]}]}),[]);assert.throws(()=>S.layout('other','prismatic'));assert.throws(()=>S.layout('nairobi','coastal-terraces'));
const routes=fs.readFileSync('tools/web_preview.cpp','utf8'),html=fs.readFileSync('tools/city_network.html','utf8');for(const route of ['/skyline-study','/skyline-study.js','/city-skyline.js','/skyline-research'])assert.ok(routes.includes('route == "'+route+'"'));assert.ok(html.includes('id="sceneTower"'));assert.ok(html.includes('id="skylineStudyLink"'));
console.log('PASS skyline40: both source-only target sets, deterministic four compositions, stepped bilateral rows, road/tower clearance, dominant focal hierarchy, finite meshes, bounded shared resources, complete idempotent disposal, high-rise appearance-only thresholds and unchanged source objects.');
