/* Batch34: staged ORIGINAL-NODE runs, not whole-road acceptance or access approval. */
(function(root){
 'use strict';
 const node=typeof module!=='undefined'&&module.exports;
 const S=node?require('./mombasa_links'):root.AuraMombasaLinks,L=node?require('./mombasa_local'):root.AuraMombasaLocal,F=node?require('./corridor_frontage'):root.AuraCorridorFrontage,C=node?require('./mombasa_connections'):root.AuraMombasaConnections;
 const SHA='249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158',SECTORS=['north-west','north-central','north-east','middle-west','middle-central','middle-east','south-central','south-east'];
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),copy=p=>p.map(v=>v.slice());
 const bounds=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
 function createGuard(obstacles){
  const cells=new Map();
  for(const input of obstacles){
   if(typeof input.id!=='string'||!['building','water','palm'].includes(input.kind)||!Array.isArray(input.poly)||input.poly.length<3||input.poly.length>4096||input.poly.some(v=>!point(v)||v.some(n=>Math.abs(n)>30000))||!Number.isFinite(input.gap)||input.gap<0||input.gap>1.5)throw Error('Invalid road-work exclusion');
   const o={...input,b:bounds(input.poly)};
   for(let x=Math.floor(o.b[0]/100);x<=Math.floor(o.b[2]/100);x++)for(let y=Math.floor(o.b[1]/100);y<=Math.floor(o.b[3]/100);y++){const k=x+':'+y;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(o);}
  }
  return strip=>{
   const seenHits=new Map();
   for(const poly of strip.quads){const b=bounds(poly),seen=new Set();
    for(let x=Math.floor((b[0]-1.5)/100);x<=Math.floor((b[2]+1.5)/100);x++)for(let y=Math.floor((b[1]-1.5)/100);y<=Math.floor((b[3]+1.5)/100);y++)for(const o of cells.get(x+':'+y)||[]){
     if(seen.has(o)||seenHits.has(o.id))continue;seen.add(o);
     if(b[0]<=o.b[2]+o.gap&&o.b[0]<=b[2]+o.gap&&b[1]<=o.b[3]+o.gap&&o.b[1]<=b[3]+o.gap&&F.polygonDistance(poly,o.poly)<o.gap)seenHits.set(o.id,{sourceId:o.id,kind:o.kind});
    }
   }return [...seenHits.values()].sort((a,b)=>a.sourceId.localeCompare(b.sourceId));
  };
 }
 function evaluate(points,widthM,guard){
  try{
   const strip=S.openStrip(points,widthM+.8),body=S.openStrip(points,widthM);
   for(let i=0;i<body.quads.length;i++)for(const v of body.quads[i])if(!L.inside(v,strip.quads[i])&&!strip.quads[i].some((a,j)=>L.segmentDistance(v,a,strip.quads[i][(j+1)%4])<1e-7))throw Error('Body outside shoulder envelope');
   return {strip,body,conflicts:guard(strip),geometryWarning:null};
  }catch(e){return {strip:null,body:null,conflicts:[],geometryWarning:e.message};}
 }
 function partition(road,widthM,guard,policyHold=null){
  if(!Array.isArray(road.points)||road.points.length<2||road.points.length>256||road.points.some(v=>!point(v))||road.nodeIds?.length!==road.points.length||road.sourceGeometry?.length!==road.points.length||!Number.isFinite(widthM)||widthM<3||widthM>5||typeof guard!=='function')throw Error('Invalid original-node partition input');
  const edges=road.points.slice(1).map((v,i)=>({index:i,nodeIds:road.nodeIds.slice(i,i+2),lengthM:Math.hypot(v[0]-road.points[i][0],v[1]-road.points[i][1]),status:policyHold?'reference-only-parent-policy':'candidate-edge',reason:policyHold,conflicts:[],runId:null})),candidates=[];
  if(!policyHold){
   for(const edge of edges){const e=evaluate(road.points.slice(edge.index,edge.index+2),widthM,guard);if(e.geometryWarning||e.conflicts.length){edge.status=e.geometryWarning?'withheld-edge-geometry':'withheld-edge-envelope';edge.reason=e.geometryWarning||'known-obstacle-envelope';edge.conflicts=e.conflicts;}}
   let start=null;
   function candidate(a,b){
    const points=copy(road.points.slice(a,b+1)),e=evaluate(points,widthM,guard),status=e.geometryWarning?'withheld-run-geometry':e.conflicts.length?'withheld-run-envelope':'constructed-source-node-run',runId=road.sourceId+'@'+a+'-'+b;
    const run={runId,sourceId:road.sourceId,startIndex:a,endIndex:b,nodeIds:road.nodeIds.slice(a,b+1),points,sourceGeometry:copy(road.sourceGeometry.slice(a,b+1)),tags:{...road.tags},widthM,envelopeM:widthM+.8,lengthM:edges.slice(a,b).reduce((s,e)=>s+e.lengthM,0),status,displayShiftM:0,publicAccessVerified:false,...e};
    candidates.push(run);for(let i=a;i<b;i++)Object.assign(edges[i],{status,runId,reason:e.geometryWarning||(e.conflicts.length?'whole-run-envelope':null),conflicts:e.conflicts});
   }
   for(let i=0;i<edges.length;i++){if(edges[i].status==='candidate-edge'){if(start===null)start=i;}else if(start!==null){candidate(start,i);start=null;}}
   if(start!==null)candidate(start,edges.length);
  }
  const lengthM=edges.reduce((s,e)=>s+e.lengthM,0),constructedLengthM=edges.filter(e=>e.status==='constructed-source-node-run').reduce((s,e)=>s+e.lengthM,0);
  return {sourceId:road.sourceId,edges,candidates,sourceVertices:road.points.length,lengthM,constructedLengthM,withheldLengthM:lengthM-constructedLengthM,wholeWayConstructed:false,policyHold};
 }
 function validate(p,city,context){
  if(typeof S?.openStrip!=='function'||typeof C?.profile!=='function'||typeof L?.inside!=='function'||typeof F?.polygonDistance!=='function')throw Error('Missing original strip/guard dependency');
  if(p?.schemaVersion!==1||p.id!=='mombasa-roadwork-34'||p.city!=='mombasa'||p.sourceSha256!==SHA||p.source?.sha256!==SHA||p.source.repository!=='Verdshy12/HOOD'||p.source.commit!=='f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557'||p.source.dataLicense!=='ODbL-1.0'||['mapPlacement','navigationReady','collision','publicAccessVerified','wholeWayPromotion'].some(k=>p[k]!==false)||!same(p.originLatLon,[-4.055,39.668])||p.priorSelectionId!=='mombasa-neighborhoods-30'||!p.policy?.startsWith('STAGED SOURCE ROAD WORK / PARTIAL ORIGINAL-NODE RUNS:')||p.roads?.length!==123||p.roadIds?.length!==123||new Set(p.roadIds).size!==123||city?.id!=='mombasa'||city.source?.mirrorSha256!==SHA||p.frame?.referenceLat!==-4.055||p.frame.referenceLon!==39.668||p.frame.earthRadiusM!==6371008.8||p.frame.units!=='metres'||p.frame.scale!==1||p.frame.axis!=='+x east, +y north'||['referenceLat','referenceLon','earthRadiusM','units','scale','axis'].some(k=>p.frame[k]!==city.geo?.[k])||context?.neighborhoods?.sourceRoads!==350||context.neighborhoods.pavement?.length!==222||context.neighborhoods.conflicts?.length!==123||context.neighborhoods.references?.length!==5||context.local?.sourceRoads!==222||context.local.palms?.length!==131||!same(p.views?.map(v=>v.id),SECTORS))throw Error('Invalid isolated staged-work source/frame/context');
  if(!same(p.roadIds,context.neighborhoods.conflicts.map(r=>Number(r.sourceId.slice(4)))))throw Error('Road work must bind exactly to previous123 conflict parents');
  for(const [i,r]of p.roads.entries()){
   const previous=context.neighborhoods.conflicts[i],a=context.neighborhoods.audit.find(a=>a.sourceId===r.sourceId);
   if(!same(r,previous)||!a?.status.startsWith('withheld-')||r.sourceId!=='way/'+p.roadIds[i]||r.tags?.highway!=='residential'||r.tags.name||r.displayShiftM!==0||r.nodeIds[0]===r.nodeIds.at(-1)||r.points.length>256||!Array.isArray(r.gradeContextSourceIds))throw Error('Parent differs from validated original conflict reference');
  }
  if(!same(p.waterGuards,context.waterGuards)||p.waterGuards?.length!==2||p.waterGuards.some((w,i)=>w.sourceId!=='way/'+[215553805,215553810][i]||w.tags?.natural!=='water'))throw Error('Water exclusions differ from validated previous context');
  for(const t of context.local.palms)if(!point(t.point)||t.radiusM!==4.5||t.positionStatus!=='original-artistic-not-surveyed')throw Error('Invalid unchanged palm exclusion');
  for(const v of p.views)if(!Number.isFinite(v.distanceM)||v.distanceM<100||v.distanceM>3500||!v.roadIds?.length||!same(v.roadIds,p.roads.filter(r=>r.sector===v.id).map(r=>Number(r.sourceId.slice(4)))))throw Error('Invalid whole-parent source sector');return true;
 }
 function policy(r){
  const t=r.tags,q=C.profile(r);
  if(t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||t.layer&&t.layer!=='0'||t.level&&t.level!=='0'||t.incline&&!['no','0','0%'].includes(t.incline)||t.ford&&t.ford!=='no'||r.gradeContextSourceIds.length)return 'unresolved-parent-grade';
  if(Object.entries(t).some(([k,v])=>k.includes(':conditional')||['access','vehicle','motor_vehicle','motorcar','hgv','bus','psv','foot','bicycle'].includes(k.split(':')[0])&&!['yes','permissive','designated'].includes(v)))return 'unreviewed-parent-access';
  if(q.envelopeM>5.8||q.widthM<3||t.width!=null&&(!Number.isFinite(Number(t.width))||Number(t.width)<3||Number(t.width)>5))return 'unreviewed-parent-width';
  if(t.area==='yes')return 'source-area-not-road-runs';return null;
 }
 function layout(p,city,context){
  validate(p,city,context);
  const square=(p,r)=>[[p[0]-r,p[1]-r],[p[0]+r,p[1]-r],[p[0]+r,p[1]+r],[p[0]-r,p[1]+r]];
  const obstacles=city.buildings.map(b=>({id:b.sourceId,kind:'building',poly:b.footprint,gap:.4})).concat(p.waterGuards.map(w=>({id:w.sourceId,kind:'water',poly:w.points.slice(0,-1),gap:.4})),context.local.palms.map((t,i)=>({id:'batch28-palm/'+i,kind:'palm',poly:square(t.point,4.5),gap:1.5}))),guard=createGuard(obstacles),parents=[],pavement=[],heldRuns=[];
  for(const r of p.roads){const hold=policy(r),q=C.profile(r);let a=partition(r,hold&&q.widthM>5?5:q.widthM,guard,hold);
   if(a.edges.every(e=>e.status==='constructed-source-node-run'))a=partition(r,q.widthM,guard,'prior-whole-road-exclusion-not-reproduced');
   const previous=context.neighborhoods.audit.find(a=>a.sourceId===r.sourceId);a.priorStatus=previous.status;a.sector=r.sector;a.status=a.constructedLengthM>0?'partially-staged-source-parent':'reference-only-conflict-parent';parents.push(a);
   for(const run of a.candidates)(run.status==='constructed-source-node-run'?pavement:heldRuns).push(run);
  }
  const centre=points=>{const b=bounds(points);return [(b[0]+b[2])/2,(b[1]+b[3])/2];};
  const summary={sourceParents:123,sourceEdges:parents.reduce((s,a)=>s+a.edges.length,0),parentsWithWork:parents.filter(a=>a.constructedLengthM>0).length,acceptedRuns:pavement.length,withheldCandidateRuns:heldRuns.length,acceptedEdges:parents.reduce((s,a)=>s+a.edges.filter(e=>e.status==='constructed-source-node-run').length,0),withheldEdges:parents.reduce((s,a)=>s+a.edges.filter(e=>e.status!=='constructed-source-node-run').length,0),constructedLengthM:pavement.reduce((s,r)=>s+r.lengthM,0),withheldLengthM:parents.reduce((s,a)=>s+a.withheldLengthM,0),sourceLengthM:parents.reduce((s,a)=>s+a.lengthM,0),wholeWaysPromoted:0};
  const targets=p.views.map(v=>{const roads=p.roads.filter(r=>v.roadIds.includes(Number(r.sourceId.slice(4)))),ps=parents.filter(a=>v.roadIds.includes(Number(a.sourceId.slice(4)))),count=ps.reduce((s,a)=>s+a.candidates.filter(r=>r.status==='constructed-source-node-run').length,0);return {...v,point:centre(roads.flatMap(r=>r.points)),status:count+' separately staged runs; '+ps.length+' whole parents remain excluded. '+p.policy};});
  const inspections=parents.map((a,i)=>({id:a.sourceId,sourceId:a.sourceId,status:a.status,point:centre(p.roads[i].points),distanceM:Math.max(180,Math.min(1800,a.lengthM*1.4)),statusText:a.sourceId+' · '+a.status+' · '+a.constructedLengthM.toFixed(3)+'m staged / '+a.withheldLengthM.toFixed(3)+'m unbuilt. Whole parent remains excluded. '+p.policy})).concat(parents.flatMap(a=>a.candidates.map(r=>({id:r.runId,sourceId:r.sourceId,status:r.status,point:centre(r.points),distanceM:Math.max(130,Math.min(1200,r.lengthM*2)),statusText:r.runId+' · '+r.status+' · '+r.lengthM.toFixed(3)+'m · original nodes '+r.nodeIds.join(', ')+'. '+(r.geometryWarning||r.conflicts.map(c=>c.sourceId).join(', ')||'Complete run passes known-obstacle checks')+'. '+p.policy}))));
  return {summary,parents,pavement,heldRuns,targets,inspections,newBuildings:0,bridgeDecks:0,newSourceConnections:0,newJunctionFill:0,newSourceNodes:0,wholeWaysPromoted:0,mapPlacement:false,navigationReady:false,collision:false};
 }
 function create(T,p,city,context){
  const result=layout(p,city,context),group=new T.Group(),layers={pavement:new T.Group(),withheld:new T.Group(),references:new T.Group()},materials=[];Object.values(layers).forEach(l=>group.add(l));
  function mat(color,line=false){const m=line?new T.LineBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:1,side:T.DoubleSide});materials.push(m);return m;}
  const shoulder=mat('#838b7b'),asphalt=mat('#435154'),red=mat('#e69b81',true),gold=mat('#d7bc7c',true);
  function surface(key,y,material){const v=[],ix=[],ranges=[];for(const r of result.pavement){const s=r[key],offset=v.length/3,start=ix.length;v.push(...s.vertices.flatMap(p=>[p[0],y,-p[1]]));ix.push(...s.indices.map(i=>i+offset));ranges.push({runId:r.runId,sourceId:r.sourceId,vertexStart:offset,vertexCount:s.vertices.length,indexStart:start,indexCount:ix.length-start});}if(!v.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();const mesh=new T.Mesh(g,material);mesh.userData={kind:'batched-partial-original-node-road-work',ranges,physical:false,newJunctionFill:false};layers.pavement.add(mesh);}
  surface('strip',.295,shoulder);surface('body',.31,asphalt);
  function segments(list,parent,material,y){if(!list.length)return;const v=[];for(const [a,b]of list)for(const p of [a,b])v.push(p[0],y,-p[1]);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));const line=new T.LineSegments(g,material);line.userData={kind:'nonphysical-original-source-reference'};parent.add(line);}
  const withheld=[],references=[];
  p.roads.forEach((r,j)=>{for(let i=0;i<r.points.length-1;i++){const pair=r.points.slice(i,i+2);references.push(pair);if(result.parents[j].edges[i].status!=='constructed-source-node-run')withheld.push(pair);}});
  segments(withheld,layers.withheld,red,1.15);segments(references,layers.references,gold,.95);layers.withheld.visible=layers.references.visible=false;group.userData={collision:false,navigationReady:false,mapPlacement:false};let disposed=false;
  function dispose(){if(disposed)return;disposed=true;group.traverse(o=>o.geometry?.dispose());materials.forEach(m=>m.dispose());group.removeFromParent();}return {group,layers,result,dispose};
 }
 const api={createGuard,evaluate,partition,validate,policy,layout,create};if(node)module.exports=api;else root.AuraMombasaRoadwork=api;
})(typeof globalThis!=='undefined'?globalThis:this);
