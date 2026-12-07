/* Batch 25: original savannah scenery on a retained source polygon, not a survey. */
(function(root){
 'use strict';
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage'):root.AuraCorridorFrontage;
 const IDS=[40131525,40350413,100126230,173793757,173793758,173820857,173820859,173820861,173820865,173959637,188442931,188442932,297313743,659024530,659024531,659024533,659024535,1063322657,1063322691,1063322696,1071850656,1117240020,1120644701,1120644702,1224791352];
 const ROAD_SHA='9fe8fb27ea85e289d713f0a9bab0e089a7da4be4e5b3f70fbf7c6e23754fa037',PARK_SHA='0ad4768393453b257f7b7a20ed9730820d58d3812c4280698c70e684726f396a';
 const frame={referenceLat:-1.3064,referenceLon:36.8255,axes:'metres east/north; renderer x/up/-north'};
 const box=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
 const overlap=(a,b,g=2)=>a[0]<=b[2]+g&&b[0]<=a[2]+g&&a[1]<=b[3]+g&&b[1]<=a[3]+g;
 function polygon(p){return Array.isArray(p)&&p.length>=3&&p.length<=511&&p.every((v,i)=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&Math.hypot(v[0]-p[(i+1)%p.length][0],v[1]-p[(i+1)%p.length][1])>.001);}
 function validate(p,contextFrame,park){
  if(p?.schemaVersion!==1||p.id!=='nairobi-park-finish-25'||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||p.exactReconstruction!==false||JSON.stringify(p.frame)!==JSON.stringify(frame)||JSON.stringify(contextFrame)!==JSON.stringify(frame)||p.roadSourceSha256!==ROAD_SHA||p.roadSource?.sha256!==ROAD_SHA||p.parkSourceSha256!==PARK_SHA||p.park?.sha256!==PARK_SHA||p.park.sourceId!=='relation/21601065'||!polygon(p.park.footprint)||!park||JSON.stringify(park)!==JSON.stringify(p.park)||park.sha256!==PARK_SHA||JSON.stringify(p.roadIds)!==JSON.stringify(IDS)||JSON.stringify(p.traceOnlyIds)!==JSON.stringify(IDS.slice(17,20))||p.roads?.length!==25||typeof p.policy!=='string'||!p.policy.startsWith('SOURCE BOUNDARY / ARTISTIC SAVANNA:'))throw Error('Invalid bounded park evidence');
  for(const [k,v]of Object.entries({tileStepM:500,tileSizeM:460,treeGroups:1800,shrubGroups:700,grassPatches:3600,rockGroups:320,maxAttempts:16000,edgeClearanceM:3,sourceClearanceM:2,seed:250427}))if(p[k]!==v)throw Error('Changed park scenery bounds');
  if(!p.roadSource.url?.startsWith('https://github.com/gflexx/Angani-Labs-Geo-Data/blob/81414c26b31af76fad4c96c917c9355c3beb0af5/')||p.roadSource.dataLicense!=='ODbL-1.0')throw Error('Invalid park provenance');
  for(const [i,r]of p.roads.entries()){
   if(r.sourceId!=='way/'+IDS[i]||r.sourceUrl!==p.roadSource.url||r.properties?.osm_id!==r.sourceId||!['trunk','motorway'].includes(r.properties.highway)||r.name!==(r.properties.name||'Unnamed source corridor')||!Array.isArray(r.points)||r.points.length<2||r.points.length>512||r.sourceGeometry?.length!==r.points.length||r.stationsM?.length!==r.points.length)throw Error('Incomplete park road');
   let length=0;
   for(const [j,c]of r.sourceGeometry.entries()){
    if(!Array.isArray(c)||c.length!==2||!c.every(Number.isFinite)||c[0]<=36.65||c[0]>=37.12||c[1]<=-1.53||c[1]>=-1.28)throw Error('Invalid park source coordinate');
    const projected=[(c[0]-frame.referenceLon)*Math.PI/180*6371008.8*Math.cos(frame.referenceLat*Math.PI/180),(c[1]-frame.referenceLat)*Math.PI/180*6371008.8],v=r.points[j];
    if(!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)||Math.hypot(v[0]-projected[0],v[1]-projected[1])>.001)throw Error('Moved park road');
    if(j){const d=Math.hypot(v[0]-r.points[j-1][0],v[1]-r.points[j-1][1]);if(d<.01||d>5000)throw Error('Degenerate park road');length+=d;}
    if(Math.abs(r.stationsM[j]-length)>.001)throw Error('Invalid park stations');
   }
   if(Math.abs(r.lengthM-length)>.001)throw Error('Invalid park road length');
  }return true;
 }
 function circle(x,n,r,count=12){return Array.from({length:count},(_,i)=>[x+Math.cos(i/count*Math.PI*2)*r,n+Math.sin(i/count*Math.PI*2)*r]);}
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function inside(p,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
 function pointSegment(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;if(l<1e-10)throw Error('Degenerate park edge');const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
 function contained(poly,boundary,gap=3){
  if(!poly.every(v=>inside(v,boundary)))return false;
  for(let i=0;i<poly.length;i++)for(let j=0;j<boundary.length;j++){
   const a=poly[i],b=poly[(i+1)%poly.length],c=boundary[j],d=boundary[(j+1)%boundary.length];
   if(cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0&&overlap(box([a,b]),box([c,d]),0))return false;
   if(Math.min(pointSegment(a,c,d),pointSegment(b,c,d),pointSegment(c,a,b),pointSegment(d,a,b))<gap)return false;
  }return true;
 }
 function index(obstacles){
  const cells=new Map();function keys(b){const out=[];for(let x=Math.floor((b[0]-2)/500);x<=Math.floor((b[2]+2)/500);x++)for(let n=Math.floor((b[1]-2)/500);n<=Math.floor((b[3]+2)/500);n++)out.push(x+':'+n);return out;}
  function add(o){const v={...o,bounds:box(o.polygon)};for(const key of keys(v.bounds)){if(!cells.has(key))cells.set(key,[]);cells.get(key).push(v);}}
  for(const o of obstacles)add(o);
  function conflict(poly){const b=box(poly),seen=new Set();for(const key of keys(b))for(const o of cells.get(key)||[]){if(seen.has(o))continue;seen.add(o);if(overlap(b,o.bounds)&&F.polygonDistance(poly,o.polygon)<2)return o;}return null;}
  return {add,conflict};
 }
 function layout(p,env){
  validate(p,env.frame,env.park);
  const obstacles=env.keepOut.slice(),existing=new Set(env.roads.map(r=>r.sourceId)),roadAudit=[],constructed=[],traces=[],targets={},items=[];
  function quads(r){const e=env.ribbon(r.points,env.roadProfile(r).widthM+1);return r.points.slice(1).map((_,i)=>[e[2*i],e[2*i+1],e[2*i+3],e[2*i+2]]);}
  const ix=index(obstacles);
  for(const t of env.existingTrees||[])ix.add({id:'prior-artistic-acacia',polygon:circle(t.point[0],t.point[1],t.radiusM*1.25)});
  for(const r of p.roads){
   const trace=p.traceOnlyIds.includes(Number(r.sourceId.slice(4)));let conflict=null;
   if(!existing.has(r.sourceId)&&!trace)conflict=quads(r).map(q=>ix.conflict(q)||(F.polygonDistance(q,p.park.footprint)<2?{id:'retained-national-park'}:null)).find(Boolean);
   const status=existing.has(r.sourceId)?'already-owned-not-duplicated':trace?'reference-only-grade-unresolved':conflict?'withheld-display-conflict':'constructed-retained-alignment';
   roadAudit.push({sourceId:r.sourceId,status,conflictId:conflict?.id||null,displayShiftM:0,lengthM:r.lengthM});
   if(status==='constructed-retained-alignment')constructed.push(r);if(trace)traces.push(r);
   const v=r.points[Math.floor(r.points.length/2)];targets['park-road:'+r.sourceId]={point:[v[0],-v[1]],distance:Math.min(1400,Math.max(160,r.lengthM*.35)),elevation:.6,name:r.name+' · eastern approach · '+r.sourceId,status:p.policy+' Piece status: '+status+(conflict?' ('+conflict.id+')':'')+'. Source line remains complete and unmoved.',url:r.sourceUrl};
  }
  // All known road envelopes remain excluded even if a display surface is withheld.
  const roadIds=new Set();for(const r of env.roads.concat(p.roads)){if(roadIds.has(r.sourceId))continue;roadIds.add(r.sourceId);for(const q of quads(r))ix.add({id:r.sourceId,polygon:q});}

  const bounds=box(p.park.footprint);let seed=p.seed;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const rejected={boundary:0,obstacle:0},counts={ground:0,tree:0,shrub:0,grass:0,rock:0};
  function offer(kind,x,n,r,variant){const poly=circle(x,n,r,kind==='ground'?24:8);if(!contained(poly,p.park.footprint)){rejected.boundary++;return false;}if(ix.conflict(poly)){rejected.obstacle++;return false;}items.push({id:'park-'+kind+'-'+counts[kind]++,kind,point:[x,n],radiusM:r,variant,polygon:poly,artistic:true});return true;}
  // Broad, softly colored irregular dry-ground patches; no survey or terrain change.
  for(let x=bounds[0]+250;x<bounds[2];x+=p.tileStepM)for(let n=bounds[1]+250;n<bounds[3];n+=p.tileStepM)offer('ground',x+(random()-.5)*150,n+(random()-.5)*150,140+random()*p.tileSizeM*.2,random());
  const clusters=[];
  for(const [kind,goal,min,range]of [['tree',p.treeGroups,7,5],['shrub',p.shrubGroups,3,3],['grass',p.grassPatches,4,8],['rock',p.rockGroups,2,4]]){
   for(let attempt=0;attempt<p.maxAttempts&&counts[kind]<goal;attempt++){
    let x=bounds[0]+random()*(bounds[2]-bounds[0]),n=bounds[1]+random()*(bounds[3]-bounds[1]);
    if(clusters.length&&random()<(kind==='tree'?.35:kind==='grass'?.85:.65)){const anchor=clusters[Math.floor(random()*clusters.length)],angle=random()*Math.PI*2,d=kind==='tree'?25+random()*85:5+random()*35;x=anchor[0]+Math.cos(angle)*d;n=anchor[1]+Math.sin(angle)*d;}
    if(offer(kind,x,n,min+random()*range,random())&&kind==='tree')clusters.push([x,n]);
   }
  }
  const ordered=items.filter(t=>t.kind==='tree').sort((a,b)=>b.point[1]-a.point[1]);
  for(const [id,t,distance,name]of [['park-finish-north',ordered[12],130,'Northern savannah · original acacia detail'],['park-finish-interior',ordered[Math.floor(ordered.length/2)],180,'Park interior · original savannah scenery'],['park-finish-south',ordered.at(-20),240,'Southern park · original open woodland']])if(t)targets[id]={point:[t.point[0],-t.point[1]],distance,elevation:.22,name,status:p.policy+' Camera centres procedural vegetation, not a gate, trail or surveyed habitat.',url:p.park.sourceUrl};
  return {items,counts,rejected,roadAudit,constructed,traces,targets,sourceRoads:p.roads.length,mapPlacement:false,navigationReady:false,collision:false,exactReconstruction:false,connectionPolicy:'none-no-inferred-joins'};
 }
 function create(T,p,env){
  const result=layout(p,env),{layers,mat,remember}=env,batches=new Map(),shapes={crown:new T.SphereGeometry(1,8,4),stem:new T.CylinderGeometry(.65,1,1,5),rock:new T.IcosahedronGeometry(1,0),ground:new T.CircleGeometry(1,24),grass:new T.BufferGeometry()};
  const blades=[];for(let i=0;i<9;i++){const angle=i*2.39996,x=Math.cos(angle)*.55,z=Math.sin(angle)*.55,h=.55+(i%3)*.2,dx=Math.cos(angle)*.13,dz=Math.sin(angle)*.13;blades.push(x-dx,0,z-dz,x+dx,0,z+dz,x+dx*2,h,z+dz*2);}
  shapes.grass.setAttribute('position',new T.Float32BufferAttribute(blades,3));shapes.grass.computeVertexNormals();
  shapes.ground.rotateX(-Math.PI/2);
  const colors={crown:['#64764c','#728152','#7d8857'],stem:['#74604a'],rock:['#8c8773','#9b927a'],ground:['#989c70','#aba379','#909867'],grass:['#9e9b65','#999964','#a7a271']},materials={};
  for(const [kind,palette]of Object.entries(colors))materials[kind]=palette.map(c=>mat(c));
  for(const m of materials.grass)m.side=T.DoubleSide;
  for(const m of materials.ground){m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-4;
   m.onBeforeCompile=shader=>{shader.vertexShader='varying vec2 vParkUV;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvParkUV=uv;');shader.fragmentShader='varying vec2 vParkUV;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float feather=1.0-smoothstep(0.24,0.49,length(vParkUV-0.5));
    float dry=0.9+0.1*sin(vParkUV.x*25.0+sin(vParkUV.y*19.0));
    diffuseColor.rgb=mix(vec3(0.351533,0.356400,0.201556),diffuseColor.rgb*dry,feather);`);};m.customProgramCacheKey=()=> 'original-park-ground-feather-v1';}
  const dummy=new T.Object3D();
  function add(kind,item,x,y,z,sx,sy,sz,rotation=0){const variant=Math.min(materials[kind].length-1,Math.floor(item.variant*materials[kind].length)),key=kind+':'+variant+':'+Math.floor(x/2500)+':'+Math.floor(z/2500);if(!batches.has(key))batches.set(key,{kind,material:materials[kind][variant],ox:Math.floor(x/2500)*2500,oz:Math.floor(z/2500)*2500,items:[]});batches.get(key).items.push({x,y,z,sx,sy,sz,rotation});}
  for(const item of result.items){const [x,n]=item.point,z=-n,r=item.radiusM,v=item.variant;
   if(item.kind==='ground')add('ground',item,x,.003,z,r*.86,1,r*.86,v*6);
   if(item.kind==='tree'){
    const h=5+v*5;add('stem',item,x,h*.37,z,.42,h*.74,.42);
    for(const side of [-1,1]){add('stem',item,x+side*r*.14,h*.67,z,.24,h*.45,.24,side*.5);add('crown',item,x+side*r*.25,h,z+side*r*.1,r*.52,1.2+v*.5,r*.4);}
    add('crown',item,x,h+.7,z,r*.56,1.2,r*.5);
   }
   if(item.kind==='shrub')for(const s of [-1,0,1])add('crown',item,x+s*r*.25,.8+v,z+s*r*.1,r*.4,.8+v*.5,r*.34);
   if(item.kind==='rock')for(const s of [-1,0,1])add('rock',item,x+s*r*.26,.6+v,z+s*r*.15,r*.32,.8+v,r*.27,v*4);
   if(item.kind==='grass')for(const s of [-1,0,1])add('grass',item,x+s*r*.25,.25+v*.2,z+s*r*.14,r*.2,.5+v*.4,r*.15,v*6);
  }
  for(const batch of batches.values()){
   const g=shapes[batch.kind].clone(),mesh=new T.InstancedMesh(g,batch.material,batch.items.length);mesh.position.set(batch.ox,0,batch.oz);
   for(const [i,a]of batch.items.entries()){dummy.position.set(a.x-batch.ox,a.y,a.z-batch.oz);dummy.rotation.set(0,batch.kind==='stem'?0:a.rotation,batch.kind==='stem'?a.rotation:0);dummy.scale.set(a.sx,a.sy,a.sz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}
   // Conservative local bounds for older Three revisions; preserve spatial culling.
   g.boundingSphere=new T.Sphere(new T.Vector3(1250,10,1250),2100);mesh.frustumCulled=true;mesh.receiveShadow=true;mesh.castShadow=batch.kind!=='ground'&&batch.kind!=='grass';mesh.instanceMatrix.needsUpdate=true;mesh.userData={kind:'artistic-park-'+batch.kind,collision:false};layers[batch.kind==='ground'?'parkFinishGround':'parkFinishNature'].add(mesh);
  }
  Object.values(shapes).forEach(g=>g.dispose());
  if(result.constructed.length)env.buildRoads(result.constructed,layers.parkFinishRoads);
  const lineMaterial=remember(new T.LineBasicMaterial({color:0xd6b87a}));
  for(const r of result.traces){const g=new T.BufferGeometry().setFromPoints(r.points.map(v=>new T.Vector3(v[0],.5,-v[1]))),line=new T.Line(g,lineMaterial);line.userData={kind:'reference-only-grade-unresolved',sourceId:r.sourceId,collision:false};layers.parkFinishTraces.add(line);}layers.parkFinishTraces.visible=false;
  for(const [id,t]of Object.entries(result.targets))if(!id.startsWith('park-road:'))env.tag('ARTISTIC PARK SCENERY · NOT A GATE',t.point[0],18,t.point[1],130,layers.parkFinishLabels);
  layers.parkFinishLabels.visible=false;
  result.spatialBatches=batches.size;
  return result;
 }
 const api={inside,validate,layout,create,contained,circle,index};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraParkFinish=api;
})(typeof globalThis!=='undefined'?globalThis:this);
