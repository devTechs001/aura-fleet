'use strict';
// Batch33: exact source evidence and synthetic stress/guard cases. No access certification.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),T=require('../tools/web/three.min');
const M=require('../tools/mombasa_construction'),L=require('../tools/mombasa_local'),S=require('../tools/mombasa_links');
const read=p=>JSON.parse(fs.readFileSync(p)),clone=p=>JSON.parse(JSON.stringify(p));
const straight=S.openStrip([[0,0],[20,0]],6.8);
assert.equal(straight.vertices.length,4);assert.equal(straight.indices.length,6);assert.equal(straight.areaM2,136);
for(const [points,width]of [
 [[[0,0]],6.8],[[[0,0],[0,0]],6.8],[[[0,0],[20,0],[0,0]],6.8],
 [[[0,0],[10,10],[0,10],[10,0]],6.8],[[[0,0],[Infinity,0]],6.8],
 [[[0,0],[20,0]],0],[[[0,0],[20,0]],Infinity],[[[0,0],[20,0]],13]
])assert.throws(()=>S.openStrip(points,width));
const p=read('data/generated/mombasa-links.json'),idx=read('data/generated/city_network/index.json'),city=read('data/generated/city_network/'+idx.cities.find(c=>c.id==='mombasa').file),base=M.layout(read('data/generated/mombasa-construction.json'),city),local=L.layout(read('data/generated/mombasa-local.json'),city,base),context={local};
const raw=fs.readFileSync('data/raw/mombasa-mirror.json'),elements=JSON.parse(raw).elements,nodes=new Map(elements.filter(e=>e.type==='node').map(e=>[e.id,e])),prior=read('data/generated/construction-batch32/source-audit.json');
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),p.sourceSha256);
assert.equal(S.validate(p,city,context),true);
for(const r of p.roads.concat(p.waterGuards)){
 const original=elements.find(e=>e.type==='way'&&'way/'+e.id===r.sourceId);
 assert.deepEqual(r.nodeIds,original.nodes);assert.deepEqual(r.tags,original.tags);
 assert.deepEqual(r.sourceGeometry,r.nodeIds.map(n=>[nodes.get(n).lon,nodes.get(n).lat]));
 if(p.roads.includes(r))assert.deepEqual(r,prior.roads.find(a=>a.sourceId===r.sourceId),'canonical earlier reference unchanged');
}
const before=JSON.stringify({p,city,context}),result=S.layout(p,city,context);
assert.equal(result.pavement.length,44);assert.equal(result.references.length,0);assert.equal(result.targets.length,8);assert.equal(result.inspections.length,44);
assert.ok(Math.abs(result.audit.reduce((s,r)=>s+r.lengthM,0)-845.7299754319108)<1e-7);
for(const key of ['newBuildings','newSourceConnections','bridgeDecks','newJunctionFill'])assert.equal(result[key],0);
assert.ok(result.audit.every(r=>r.status==='constructed-source-link-strip'&&r.publicAccessVerified===false&&r.displayShiftM===0&&r.priorStatus==='reference-only-source-audit'));
assert.ok(result.audit.every(r=>r.minimumClearances.buildingM>=.4&&r.minimumClearances.waterM>=.4&&r.minimumClearances.palmM>=1.5));
assert.equal(prior.summary.remainingWays,320);assert.equal(prior.summary.remainingClasses.service,276);assert.equal(prior.summary.constructedWays,0);
const obstacles=city.buildings.map(b=>({poly:b.footprint,gap:.4})).concat(p.waterGuards.map(w=>({poly:w.points.slice(0,-1),gap:.4})),local.palms.map(t=>({poly:[[t.point[0]-4.5,t.point[1]-4.5],[t.point[0]+4.5,t.point[1]-4.5],[t.point[0]+4.5,t.point[1]+4.5],[t.point[0]-4.5,t.point[1]+4.5]],gap:1.5})));
const F=require('../tools/corridor_frontage');
for(const {road,strip,body}of result.pavement){
 for(const poly of strip.quads)for(const o of obstacles)assert.ok(F.polygonDistance(poly,o.poly)>=o.gap);
 for(const mesh of [strip,body]){
  const reversed=S.openStrip(road.points.slice().reverse(),mesh===strip?6.8:6),keys=s=>s.vertices.map(p=>p.map(n=>n.toFixed(7)).join(':')).sort();
  assert.deepEqual(keys(mesh),keys(reversed));assert.ok(Math.abs(mesh.areaM2-reversed.areaM2)<1e-6);
  const edges=new Map();let area=0;
  for(let i=0;i<mesh.indices.length;i+=3){
   const tri=mesh.indices.slice(i,i+3);area+=Math.abs(S.area(tri.map(j=>mesh.vertices[j])));
   for(let j=0;j<3;j++){const key=[tri[j],tri[(j+1)%3]].sort((a,b)=>a-b).join(':');edges.set(key,(edges.get(key)||0)+1);}
  }
  assert.equal(mesh.vertices.length-edges.size+mesh.indices.length/3,1,'one disk per open strip, no invented closing segment');
  assert.ok([...edges.values()].every(n=>n===1||n===2));assert.equal([...edges.values()].filter(n=>n===1).length,road.points.length*2);
  assert.ok(Math.abs(area-mesh.areaM2)<1e-6);
  for(let i=0;i<road.points.length;i++)for(let j=0;j<2;j++)assert.ok(Math.abs((mesh.vertices[2*i][j]+mesh.vertices[2*i+1][j])/2-road.points[i][j])<1e-9);
 }
}
for(const change of [q=>q.collision=true,q=>q.publicAccessVerified=true,q=>q.sourceSha256='bad',q=>q.frame.referenceLat=-1.3,q=>q.roads.pop(),q=>q.roadIds.reverse(),q=>q.roads[0].points[0][0]+=1,q=>q.roads[0].lengthM+=1,q=>q.roads[0].tags.name='invented',q=>q.roads[0].sourceGeometry[0][0]=null,q=>q.views[0].roadIds.pop(),q=>q.views[0].distanceM=1e9,q=>q.waterGuards[0].points.pop()]){
 const q=clone(p);change(q);assert.throws(()=>S.validate(q,city,context));
}
assert.throws(()=>S.validate(p,city,{local:null}));assert.throws(()=>S.validate(p,{...city,id:'nairobi'},context));
// Coherent synthetic source-city tags exercise whole-way policy withholding, not new evidence.
for(const [key,value,status]of [['access','unknown','reference-only-access-unreviewed'],['motorcar','private','reference-only-access-unreviewed'],['motor_vehicle:conditional','yes @ (Mo-Fr)','reference-only-access-unreviewed'],['bridge','yes','reference-only-grade-unresolved'],['level','-1','reference-only-grade-unresolved'],['width','9','reference-only-width-review'],['width','bad','reference-only-width-review'],['area','yes','reference-only-area-review']]){
 const q=clone(p),c=clone(city);q.roads[0].tags[key]=value;for(const lane of c.lanes)if('way/'+lane.source.wayId===q.roads[0].sourceId)lane.source.tags[key]=value;
 const r=S.layout(q,c,context);assert.equal(r.audit[0].status,status);assert.equal(r.pavement.length,43);
}
// Coherent synthetic source/city node collapse must withhold geometry, never repair it.
const collapsed=clone(p),collapsedCity=clone(city),nodeId=collapsed.roads[0].nodeIds[1],firstPoint=collapsed.roads[0].points[0].slice(),firstCoordinate=collapsed.roads[0].sourceGeometry[0].slice();
for(const r of collapsed.roads){for(let i=0;i<r.nodeIds.length;i++)if(r.nodeIds[i]===nodeId){r.points[i]=firstPoint.slice();r.sourceGeometry[i]=firstCoordinate.slice();}r.lengthM=r.points.slice(1).reduce((s,v,i)=>s+Math.hypot(v[0]-r.points[i][0],v[1]-r.points[i][1]),0);}
for(const lane of collapsedCity.lanes)for(let i=0;i<lane.source.nodeIds.length;i++)if(lane.source.nodeIds[i]===nodeId)lane.points[i]=firstPoint.slice();
assert.equal(S.layout(collapsed,collapsedCity,context).audit[0].status,'reference-only-offset-geometry-review');
const grade=clone(p);grade.roads[0].gradeContextSourceIds=['SYNTHETIC-grade-context'];assert.equal(S.layout(grade,city,context).audit[0].status,'reference-only-grade-unresolved');
const centre=p.roads[0].points[0],square=(p,r)=>[[p[0]-r,p[1]-r],[p[0]+r,p[1]-r],[p[0]+r,p[1]+r],[p[0]-r,p[1]+r]];
const obstructed=clone(city);obstructed.buildings.push({sourceId:'SYNTHETIC-building',footprint:square(centre,4)});
assert.ok(S.layout(p,obstructed,context).audit[0].conflicts.some(c=>c.sourceId==='SYNTHETIC-building'));
const palms=clone(context);palms.local.palms[0].point=centre.slice();assert.ok(S.layout(p,city,palms).audit[0].conflicts.some(c=>c.kind==='palm'));
const q=clone(p),w=q.waterGuards[1];w.points=Array.from({length:26},(_,i)=>[centre[0]+Math.cos(i/26*Math.PI*2)*15,centre[1]+Math.sin(i/26*Math.PI*2)*15]);w.points.push(w.points[0].slice());w.sourceGeometry=w.points.map(v=>[39.668+v[0]/(6371008.8*Math.cos(-4.055*Math.PI/180))*180/Math.PI,-4.055+v[1]/6371008.8*180/Math.PI]);
assert.ok(S.layout(q,city,context).audit[0].conflicts.some(c=>c.kind==='water'));
assert.equal(JSON.stringify({p,city,context}),before,'no previous source/runtime/palm mutation');assert.deepEqual(S.layout(p,city,context),result,'deterministic source geometry');
const model=S.create(T,p,city,context);assert.equal(model.layers.pavement.children.length,2);assert.equal(model.layers.references.children.length,44);assert.equal(model.layers.references.visible,false);
for(const mesh of model.layers.pavement.children){assert.equal(mesh.geometry.attributes.position.count,232);assert.equal(mesh.geometry.index.count,432);assert.equal(mesh.userData.newJunctionFill,false);assert.ok(Array.from(mesh.geometry.attributes.position.array).every(Number.isFinite));}
let disposed=0;const resources=new Set();model.group.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material);});resources.forEach(r=>r.addEventListener('dispose',()=>disposed++));model.dispose();model.dispose();assert.equal(disposed,resources.size);
fs.mkdirSync('data/generated/construction-batch33',{recursive:true});fs.writeFileSync('data/generated/construction-batch33/geometry-audit.json',JSON.stringify({audit:result.audit,targets:result.targets,priorInventoryUnchanged:true,palmsUnchanged:true},null,2)+'\n');
console.log('PASS batch33:44 exact source-link strips, original ends/midpoints, body/envelope topology/areas/reversal, complete obstacle and access/grade/width guards, unchanged prior source/palms and idempotent batched-mesh disposal.');
