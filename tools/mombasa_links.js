/* Batch33: bounded open source-link strips. Illustrative, not legal/drivable roads. */
(function(root){
 'use strict';
 const node=typeof module!=='undefined'&&module.exports;
 const M=node?require('./mombasa_construction'):root.AuraMombasaConstruction;
 const L=node?require('./mombasa_local'):root.AuraMombasaLocal;
 const F=node?require('./corridor_frontage'):root.AuraCorridorFrontage;
 const SHA='249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158';
 const IDS=[99394534,185943061,185943062,185943064,185943068,185943069,643383111,679798721,679798723,680036035,680036046,680036047,680036048,680036050,680036051,680122168,680122170,680122171,680122173,680122175,680122177,680122179,680122181,680122182,680122184,680284718,680288886,680288887,680288888,680288889,680329979,680329980,680387981,680399302,680399303,680867232,680867234,680867235,702607982,702607983,704437583,713194175,713194176,713194925];
 const SECTORS=['north-west','north-central','north-east','middle-west','middle-central','middle-east','south-central','south-east'];
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function area(p){return p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+(a[0]*b[1]-b[0]*a[1])/2;},0);}
 function touches(a,b,c,d){return cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0||Math.min(L.segmentDistance(a,c,d),L.segmentDistance(b,c,d),L.segmentDistance(c,a,b),L.segmentDistance(d,a,b))<1e-7;}
 function simple(p){
  if(p.length<3||Math.abs(area(p))<.01)return false;
  for(let i=0;i<p.length;i++){
   if(Math.hypot(p[i][0]-p[(i+1)%p.length][0],p[i][1]-p[(i+1)%p.length][1])<.01)return false;
   for(let j=i+1;j<p.length;j++)if(j!==i+1&&!(i===0&&j===p.length-1)&&touches(p[i],p[(i+1)%p.length],p[j],p[(j+1)%p.length]))return false;
  }return true;
 }
 function openStrip(points,width){
  if(!Array.isArray(points)||points.length<2||points.length>256||!Number.isFinite(width)||width<.5||width>12||points.some(p=>!point(p))||same(points[0],points.at(-1)))throw Error('Invalid open source strip');
  for(let i=0;i<points.length-1;i++){
   if(Math.hypot(points[i][0]-points[i+1][0],points[i][1]-points[i+1][1])<.01)throw Error('Degenerate source edge');
   for(let j=i+2;j<points.length-1;j++)if(touches(points[i],points[i+1],points[j],points[j+1]))throw Error('Nonsimple source line');
  }
  const vertices=M.ribbon(points,width),boundary=vertices.filter((_,i)=>i%2===0).concat(vertices.filter((_,i)=>i%2===1).reverse());
  if(!simple(boundary))throw Error('Nonsimple offset boundary');
  const indices=[],quads=[];let sign=0,triangleArea=0;
  for(let i=0;i<points.length-1;i++){
   const j=i*2;
   for(const tri of [[j,j+2,j+1],[j+1,j+2,j+3]]){
    const value=cross(...tri.map(n=>vertices[n]));
    if(Math.abs(value)<1e-7||sign&&Math.sign(value)!==sign)throw Error('Folded/degenerate strip triangle');
    sign=Math.sign(value);triangleArea+=Math.abs(value)/2;indices.push(...tri);
   }
   const quad=[vertices[j],vertices[j+1],vertices[j+3],vertices[j+2]],turns=quad.map((v,k)=>cross(v,quad[(k+1)%4],quad[(k+2)%4]));
   if(turns.some(v=>Math.abs(v)<1e-7||Math.sign(v)!==Math.sign(turns[0])))throw Error('Nonconvex strip quad');
   quads.push(quad);
  }
  const areaM2=Math.abs(area(boundary));
  if(Math.abs(triangleArea-areaM2)>Math.max(1e-5,areaM2*1e-8))throw Error('Strip triangle/boundary area mismatch');
  return {vertices,indices,quads,boundary,areaM2};
 }
 function validate(p,city,context){
  if(p?.schemaVersion!==1||p.id!=='mombasa-links-33'||p.city!=='mombasa'||p.sourceSha256!==SHA||p.source?.sha256!==SHA||p.source.repository!=='Verdshy12/HOOD'||p.source.commit!=='f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557'||p.source.dataLicense!=='ODbL-1.0'
    ||['mapPlacement','navigationReady','collision','publicAccessVerified'].some(k=>p[k]!==false)||!same(p.originLatLon,[-4.055,39.668])||!same(p.roadIds,IDS)||p.roads?.length!==44||p.priorSelectionId!=='mombasa-remaining-32'||p.sourceReviewStatus!=='reference-only-source-audit'
    ||p.priorInventory?.remainingWays!==320||p.priorInventory.earlierSelectedWays!==851||p.priorInventory.remainingClasses.service!==276||city?.id!=='mombasa'||city.source?.mirrorSha256!==SHA
    ||p.frame?.referenceLat!==-4.055||p.frame.referenceLon!==39.668||p.frame.earthRadiusM!==6371008.8||p.frame.scale!==1||p.frame.units!=='metres'||p.frame.axis!=='+x east, +y north'||['referenceLat','referenceLon','earthRadiusM','axis','units','scale'].some(k=>p.frame[k]!==city.geo?.[k])
    ||context?.local?.sourceRoads!==222||context.local.palms?.length!==131||!p.policy?.startsWith('SOURCE LINKS / ILLUSTRATIVE CROSS-SECTIONS:')||!same(p.views?.map(v=>v.id),SECTORS))throw Error('Invalid isolated source-link evidence/frame/context');
  const byWay=new Map();
  for(const lane of city.lanes){const id='way/'+lane.source.wayId;if(!byWay.has(id))byWay.set(id,{tags:lane.source.tags,nodes:new Map(),edges:new Set()});const r=byWay.get(id);lane.source.nodeIds.forEach((n,i)=>r.nodes.set(n,lane.points[i]));for(let i=1;i<lane.source.nodeIds.length;i++)r.edges.add([lane.source.nodeIds[i-1],lane.source.nodeIds[i]].sort((a,b)=>a-b).join(':'));}
  const selected=[];
  for(const [i,r]of p.roads.entries()){
   const original=byWay.get(r.sourceId);
   if(r.sourceId!=='way/'+IDS[i]||!original||!['trunk_link','secondary_link','tertiary_link'].includes(r.tags?.highway)||r.displayShiftM!==0||r.status!=='reference-only-source-audit'||r.pavement!==false||r.publicAccessVerified!==false||!Array.isArray(r.points)||r.points.length<2||r.points.length>256||r.nodeIds?.length!==r.points.length||r.sourceGeometry?.length!==r.points.length||r.nodeIds[0]===r.nodeIds.at(-1)||!Array.isArray(r.gradeContextSourceIds)||!Array.isArray(r.sharedSourceNodes)||!SECTORS.includes(r.sector)||Object.keys(original.tags).length!==Object.keys(r.tags).length||Object.keys(original.tags).some(k=>original.tags[k]!==r.tags[k]))throw Error('Source link differs from retained city/reference');
   for(const [j,v]of r.points.entries()){
    const c=r.sourceGeometry[j],q=original.nodes.get(r.nodeIds[j]);
    if(!point(v)||!point(c)||!q||c[0]<=39.61||c[0]>=39.70||c[1]<=-4.09||c[1]>=-3.99||Math.hypot(...M.project(c).map((n,k)=>n-v[k]))>.001||Math.hypot(q[0]-v[0],q[1]-v[1])>.002||j&&!original.edges.has([r.nodeIds[j-1],r.nodeIds[j]].sort((a,b)=>a-b).join(':')))throw Error('Moved/reordered/incomplete source link');
   }
   const length=r.points.slice(1).reduce((s,v,j)=>s+Math.hypot(v[0]-r.points[j][0],v[1]-r.points[j][1]),0);
   if(!Number.isFinite(r.lengthM)||Math.abs(length-r.lengthM)>1e-7)throw Error('Changed source length');
  }
  for(const v of p.views){const ids=p.roads.filter(r=>r.sector===v.id).map(r=>Number(r.sourceId.slice(4)));if(!ids.length||!same(ids,v.roadIds)||!Number.isFinite(v.distanceM)||v.distanceM<100||v.distanceM>2500)throw Error('Invalid/incomplete whole-way link view');selected.push(...ids);}
  if(new Set(selected).size!==44)throw Error('Incomplete link-sector partition');
  if(p.waterGuards?.length!==2)throw Error('Missing bounded water');
  for(const [i,w]of p.waterGuards.entries()){
   if(w.sourceId!=='way/'+[215553805,215553810][i]||w.tags?.natural!=='water'||w.displayShiftM!==0||!Array.isArray(w.points)||w.points.length<4||w.points.length>512||w.nodeIds?.length!==w.points.length||w.sourceGeometry?.length!==w.points.length||w.nodeIds[0]!==w.nodeIds.at(-1)||!same(w.points[0],w.points.at(-1))||!simple(w.points.slice(0,-1)))throw Error('Invalid bounded water exclusion');
   w.points.forEach((v,j)=>{const c=w.sourceGeometry[j];if(!point(v)||!point(c)||c[0]<=39.61||c[0]>=39.70||c[1]<=-4.09||c[1]>=-3.99||Math.hypot(...M.project(c).map((n,k)=>n-v[k]))>.001)throw Error('Moved bounded water exclusion');});
  }
  for(const t of context.local.palms)if(!point(t.point)||t.radiusM!==4.5||t.positionStatus!=='original-artistic-not-surveyed')throw Error('Invalid fixed artistic palm guard');return true;
 }
 function layout(p,city,context){
  validate(p,city,context);
  const square=(p,r)=>[[p[0]-r,p[1]-r],[p[0]+r,p[1]-r],[p[0]+r,p[1]+r],[p[0]-r,p[1]+r]];
  const obstacles=city.buildings.map(b=>({id:b.sourceId,kind:'building',poly:b.footprint,gap:.4})).concat(p.waterGuards.map(w=>({id:w.sourceId,kind:'water',poly:w.points.slice(0,-1),gap:.4})),context.local.palms.map((t,i)=>({id:'batch28-palm/'+i,kind:'palm',poly:square(t.point,t.radiusM),gap:1.5})));
  const audit=[],pavement=[],references=[];
  for(const r of p.roads){
   const t=r.tags,widthM=t.width==null?6:Number(t.width),access=Object.entries(t).filter(([k])=>['access','vehicle','motor_vehicle','motorcar','hgv','bus','psv','foot','bicycle'].includes(k.split(':')[0]));
   let status=t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||t.layer&&t.layer!=='0'||t.level&&t.level!=='0'||t.incline&&!['0','0%','no'].includes(t.incline)||t.ford&&t.ford!=='no'||r.gradeContextSourceIds.length?'reference-only-grade-unresolved':access.some(([k,v])=>k.includes(':conditional')||!['yes','permissive','designated'].includes(v))||Object.keys(t).some(k=>k.endsWith(':conditional'))?'reference-only-access-unreviewed':!Number.isFinite(widthM)||widthM<3||widthM>6?'reference-only-width-review':t.area==='yes'?'reference-only-area-review':null;
   let strip=null,body=null,geometryWarning=null;const conflicts=[],minimumClearances={};
   if(!status)try{
    strip=openStrip(r.points,widthM+.8);body=openStrip(r.points,widthM);
    for(let i=0;i<body.quads.length;i++)for(const v of body.quads[i])if(!L.inside(v,strip.quads[i])&&!strip.quads[i].some((a,j)=>L.segmentDistance(v,a,strip.quads[i][(j+1)%4])<1e-7))throw Error('Body outside shoulder envelope');
   }catch(e){status='reference-only-offset-geometry-review';geometryWarning=e.message;}
   if(!status){for(const kind of ['building','water','palm']){let minimum=Infinity;for(const o of obstacles.filter(o=>o.kind===kind)){const distance=Math.min(...strip.quads.map(q=>F.polygonDistance(q,o.poly)));minimum=Math.min(minimum,distance);if(distance<o.gap)conflicts.push({kind,sourceId:o.id,distanceM:distance});}minimumClearances[kind+'M']=minimum;}if(conflicts.length)status='withheld-source-envelope-conflict';}
   if(!status)status='constructed-source-link-strip';
   const row={sourceId:r.sourceId,status,geometryWarning,conflicts,minimumClearances,widthM,shoulderM:.4,envelopeM:widthM+.8,widthStatus:t.width==null?'estimated-cross-section-not-surveyed':'source-width-tag-unverified',lengthM:r.lengthM,sourceVertices:r.points.length,areaM2:strip?.areaM2||null,pavementAreaM2:body?.areaM2||null,displayShiftM:0,displayTopM:.28,publicAccessVerified:false,priorStatus:r.status};audit.push(row);
   if(status==='constructed-source-link-strip')pavement.push({road:r,strip,body});else references.push(r);
  }
  const centre=points=>[0,1].map(j=>(Math.min(...points.map(p=>p[j]))+Math.max(...points.map(p=>p[j])))/2);
  const targets=p.views.map(v=>{const roads=p.roads.filter(r=>v.roadIds.includes(Number(r.sourceId.slice(4)))),accepted=audit.filter(r=>v.roadIds.includes(Number(r.sourceId.slice(4)))&&r.status==='constructed-source-link-strip').length;return {...v,point:centre(roads.flatMap(r=>r.points)),accepted,status:accepted+' of '+roads.length+' source links surfaced. '+p.policy};});
  const inspections=p.roads.map((r,i)=>({...audit[i],point:centre(r.points),distanceM:Math.max(130,Math.min(500,r.lengthM*2.5)),statusText:r.sourceId+' · '+audit[i].status+' · '+r.lengthM.toFixed(3)+'m original source line. '+p.policy}));
  return {sourceRoads:44,audit,pavement,references,targets,inspections,newBuildings:0,bridgeDecks:0,newSourceConnections:0,newJunctionFill:0,collision:false,navigationReady:false,mapPlacement:false};
 }
 function create(T,p,city,context){
  const result=layout(p,city,context),group=new T.Group(),layers={pavement:new T.Group(),references:new T.Group()},materials=[];group.add(layers.pavement,layers.references);
  function material(color,line=false){const m=line?new T.LineBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:1,side:T.DoubleSide});materials.push(m);return m;}
  const shoulder=material('#838b7b'),asphalt=material('#435154'),reference=material('#d7bc7c',true);
  function surface(key,y,material){const positions=[],indices=[];for(const a of result.pavement){const s=a[key],offset=positions.length/3;positions.push(...s.vertices.flatMap(p=>[p[0],y,-p[1]]));indices.push(...s.indices.map(i=>i+offset));}if(!positions.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();const mesh=new T.Mesh(g,material);mesh.userData={kind:'batched-source-link-strips',physical:false,newJunctionFill:false};layers.pavement.add(mesh);}
  surface('strip',.265,shoulder);surface('body',.28,asphalt);
  for(const r of p.roads){const g=new T.BufferGeometry().setFromPoints(r.points.map(v=>new T.Vector3(v[0],.9,-v[1]))),line=new T.Line(g,reference);line.userData={sourceId:r.sourceId,kind:'nonphysical-source-link-outline'};layers.references.add(line);}
  layers.references.visible=false;group.userData={collision:false,navigationReady:false,mapPlacement:false};let disposed=false;
  function dispose(){if(disposed)return;disposed=true;group.traverse(o=>o.geometry?.dispose());materials.forEach(m=>m.dispose());group.removeFromParent();}
  return {group,layers,result,dispose};
 }
 const api={area,openStrip,validate,layout,create};if(node)module.exports=api;else root.AuraMombasaLinks=api;
})(typeof globalThis!=='undefined'?globalThis:this);
