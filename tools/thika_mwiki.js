/* Batch 19: retained map geometry and explicitly fictional roadside massing.
 * No driving/collision integration. Unknown market and walkover plans stay unknown.
 */
(function(root){
 'use strict';
 const J=typeof module!=='undefined'&&module.exports?require('./thika_junctions'):root.AuraThikaJunctions;
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage'):root.AuraCorridorFrontage;
 const P=typeof module!=='undefined'&&module.exports?require('./source_building_mesh'):root.AuraSourceBuildingMesh;
 const buildingIds=[308236928,1063528818,1063528819,1063528820,1066013777,1066013782,1066013783,1066013784,1066013786,1066013787,1066013788,1066013790,1318780936];
 const roadIds=[515100445,986594310,25786712,1107999679,25786642,1107999678];
 function validate(p,frame){
  if(p?.schemaVersion!==1||JSON.stringify(p.frame)!==JSON.stringify(frame)||frame.referenceLat!==-1.3064||frame.referenceLon!==36.8255||p.mapPlacement!==false||p.collision!==false||p.navigationReady!==false||p.currentExactReconstructionVerified!==false||p.dataLicense!=='ODbL-1.0'||p.roads?.length!==6||p.buildings?.length!==13||!p.nodes||Object.keys(p.nodes).length!==203||p.market?.status!=='unresolved-current-boundary-no-historic-kiosks-placed'||p.walkover?.status!=='image-informed-unplaced-not-actual-plan')throw Error('Invalid bounded Mwiki study');
  const e={roadWidthM:7,roadTopM:.22,footpathM:2,cycleTrackM:1.5,drainWidthM:.6,pierHeightM:6.55,pierSpacingM:30};
  if(JSON.stringify(p.estimates)!==JSON.stringify(e)||JSON.stringify(p.infill)!==JSON.stringify({enabled:true,spacingM:38,rows:2,setbacksM:[26,55],maxCandidates:700,status:'fictional-corridor-massing-not-source-footprints'}))throw Error('Unvalidated Mwiki dimensions');
  for(const c of Object.values(p.nodes))if(!Array.isArray(c)||c.length!==2||!c.every(Number.isFinite)||c[0]<-1.234||c[0]>-1.216||c[1]<36.891||c[1]>36.928)throw Error('Invalid Mwiki coordinate');
  const seen=new Set();for(const [i,r]of [...p.roads,...p.buildings].entries()){
   if(!/^way\/[1-9]\d*$/.test(r.sourceId)||seen.has(r.sourceId)||r.sourceUrl!=='https://www.openstreetmap.org/api/0.6/'+r.sourceId+'/full.json'||!Number.isInteger(r.version)||r.version<1||!/^\d{4}-\d\d-\d\dT/.test(r.timestamp)||!Array.isArray(r.nodes)||r.nodes.length<3||r.nodes.length>100||r.nodes.some(n=>!Number.isSafeInteger(n)||!p.nodes[n]))throw Error('Invalid Mwiki source record');seen.add(r.sourceId);
   if(i<6){if(r.sourceId!=='way/'+roadIds[i]||r.tags.name!=='Kasarani Mwiki Road'||r.tags.highway!=='secondary'||r.tags.bridge||r.tags.layer)throw Error('Invalid Mwiki road role');}
   else if(r.sourceId!=='way/'+buildingIds[i-6]||!r.tags.building||r.nodes[0]!==r.nodes.at(-1)||new Set(r.nodes.slice(0,-1)).size!==r.nodes.length-1)throw Error('Invalid Mwiki footprint');
   for(let k=1;k<r.nodes.length;k++){const a=J.project(p.nodes[r.nodes[k-1]],frame),b=J.project(p.nodes[r.nodes[k]],frame),d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.1||d>1000)throw Error('Invalid Mwiki edge');}
  }
  const r=p.roads;if(r[0].nodes.at(-1)!==r[1].nodes.at(-1)||r[1].nodes[0]!==r[2].nodes.at(-1)||r[2].nodes[0]!==r[3].nodes[0]||r[3].nodes.at(-1)!==r[4].nodes[0]||r[4].nodes.at(-1)!==r[5].nodes[0])throw Error('Broken mapped Mwiki endpoint chain');
  return true;
 }
 function rectangle(c,w,d,angle=0){const u=[Math.cos(angle),Math.sin(angle)],v=[-u[1],u[0]];return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[c[0]+a*w/2*u[0]+b*d/2*v[0],c[1]+a*w/2*u[1]+b*d/2*v[1]]);}
 function bounds(q){return [Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))];}
 function blockers(records){const out=records.map(r=>({...r,box:bounds(r.polygon)}));return {add(r){out.push({...r,box:bounds(r.polygon)});},conflict(q,margin=.5){const b=bounds(q);return out.find(r=>b[0]-margin<=r.box[2]&&b[2]+margin>=r.box[0]&&b[1]-margin<=r.box[3]&&b[3]+margin>=r.box[1]&&F.polygonDistance(q,r.polygon)<margin);}};}
 function stations(points,spacing,start=spacing/2){const out=[];let distance=0,next=start;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len];while(next<=distance+len){const t=next-distance;out.push({point:[a[0]+u[0]*t,a[1]+u[1]*t],u,n:[-u[1],u[0]],distance:next});next+=spacing;}distance+=len;}return out;}
 function create(T,p,{frame,group,layers,roads,keepOut,junctions,junctionAudit,ribbon,cube,mat,tag,facade,roof}){
  validate(p,frame);const targets={},roadAudit=[],buildingAudit=[],infillAudit=[],detailAudit=[],pierAudit=[],url='/mwiki-research',e=p.estimates;
  const concrete=mat('#9d9986'),asphalt=mat('#42443d'),cabro=mat('#a3947b'),cycle=mat('#7d8067'),drain=mat('#393d35'),steel=mat('#555e61',.4),bark=mat('#6b5840'),leaves=mat('#697b4c'),tank=mat('#303b39'),amber=mat('#ceb35f');
  for(const m of [asphalt,cabro,cycle,drain]){m.polygonOffset=true;m.polygonOffsetFactor=-3;m.polygonOffsetUnits=-5;}
  const records=p.roads.map(r=>({...r,points:r.nodes.map(n=>J.project(p.nodes[n],frame))})),sourceBuildings=p.buildings.map(b=>({...b,footprint:b.nodes.slice(0,-1).map(n=>J.project(p.nodes[n],frame))})),known=keepOut.concat(sourceBuildings.map(b=>({id:b.sourceId,polygon:b.footprint}))),buildGuard=blockers(known),allRoadPolys=[];
  const upperIds=new Set(junctions?.roads.filter(r=>r.role==='upper').map(r=>r.sourceId)||[]);
  function roadPolys(r,width){const edges=ribbon(r.points,width);return r.points.slice(1).map((_,i)=>({id:r.sourceId,polygon:[edges[i*2],edges[i*2+1],edges[i*2+3],edges[i*2+2]]}));}
  for(const r of roads.concat(records))if(r.points?.length>1&&!upperIds.has(r.sourceId))allRoadPolys.push(...roadPolys(r,records.includes(r)?e.roadWidthM:12));
  if(junctions)for(const r of junctions.roads.filter(r=>r.role!=='upper'))allRoadPolys.push(...roadPolys({...r,points:r.nodes.map(n=>J.project(junctions.nodes[n],frame))},6));
  const roadGuard=blockers(allRoadPolys),assetGuard=blockers(known.concat(allRoadPolys));
  function surface(parent,points,width,y,material,offset=0){const edges=ribbon(points,width,offset),v=[],idx=[];for(const [x,n]of edges)v.push(x,y,-n);for(let i=1;i<points.length;i++){const k=(i-1)*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  // Retain acquired node coordinates, including very short source curve edges.
  // Buildings are never moved to make a road look clear.
  for(const r of records){let built=0;const polys=roadPolys(r,e.roadWidthM);for(let i=1;i<r.points.length;i++){const conflict=buildGuard.conflict(polys[i-1].polygon,.25);roadAudit.push({sourceId:r.sourceId,segment:i-1,status:conflict?'withheld-known-building-conflict':'constructed-source-alignment',conflictId:conflict?.id||null,sourceNodes:[r.nodes[i-1],r.nodes[i]],displayShiftM:0});if(!conflict){surface(layers.mwikiRoads,r.points.slice(i-1,i+1),e.roadWidthM,e.roadTopM,asphalt);built++;}}
   const mid=r.points[Math.floor(r.points.length/2)];targets['mwiki-road:'+r.sourceId]={point:[mid[0],-mid[1]],distance:r.points.length>30?540:180,elevation:.62,name:'Kasarani–Mwiki · '+r.sourceId,status:p.policy+' '+built+' retained segments. No centre-line paint or guessed bumps. Endpoint continuity is mapped, not a traffic or driving connection.',url:r.sourceUrl};
  }
  // Acquire-plan buildings are not duplicated when already in earlier scenery.
  for(const b of sourceBuildings){const old=keepOut.find(o=>o.id===b.sourceId),conflict=roadGuard.conflict(b.footprint,.35)||blockers(keepOut.filter(o=>o.id!==b.sourceId)).conflict(b.footprint,.35),levels=Number(b.tags['building:levels'])||(b.tags.building==='commercial'?2:3),height=levels*3.2,centre=b.footprint.reduce((a,c)=>[a[0]+c[0]/b.footprint.length,a[1]+c[1]/b.footprint.length],[0,0]);
   buildingAudit.push({sourceId:b.sourceId,status:old?'existing-source-plan-not-duplicated':conflict?'withheld-known-display-conflict':'constructed-source-plan',conflictId:conflict?.id||null,footprint:b.footprint,estimatedHeightM:height,sourceLevels:b.tags['building:levels']?levels:null,displayShiftM:0});
   if(!old&&!conflict){const mesh=P.createPrism(T,{...b,heightM:height,floors:levels},centre,roof,facade('#b3a287','city',3.2));mesh.userData={sourceId:b.sourceId,kind:'mwiki-source-building',estimatedHeightM:height};layers.mwikiBuildings.add(mesh);}
   targets['mwiki-building:'+b.sourceId]={point:[centre[0],-centre[1]],distance:100,elevation:.6,name:'Kasarani source building · '+b.sourceId,status:'Acquired footprint, zero shift. '+(old?'Already in earlier source layer; not duplicated. ':conflict?'Withheld at known display conflict. ':'')+'Height/facade estimated; no business identity inferred.',url:b.sourceUrl};
  }
  // Authoring stations are continuous along the source-connected chain, not
  // restarted on every tiny OSM edge (which would cause dense duplicate props).
  const chain=[...records[0].points,...records[1].points.slice().reverse().slice(1),...records[2].points.slice().reverse().slice(1),...records.slice(3).flatMap(r=>r.points.slice(1))];
  const treeItems=[];let candidates=0;
  const infillMaterials=new Map();function infillFacade(color){if(!infillMaterials.has(color)){const m=facade(color,'mwiki-infill',3.2),compile=m.onBeforeCompile,cache=m.customProgramCacheKey.bind(m);m.onBeforeCompile=shader=>{compile(shader);shader.vertexShader=shader.vertexShader.replace('vFacadeUV=facadeUV; vCityPosition=(modelMatrix*vec4(transformed,1.0)).xyz;',`vFacadeUV=facadeUV; vCityPosition=(modelMatrix*vec4(transformed,1.0)).xyz;
#ifdef USE_INSTANCING
 vec3 instanceSize=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec3 localMetres=position*instanceSize;
 vFacadeUV=abs(normal.y)>0.5?vec2(0.0):vec2(abs(normal.x)>0.5?localMetres.z:localMetres.x,localMetres.y+instanceSize.y*0.5);
 vCityPosition=(modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz;
#endif
`);};m.customProgramCacheKey=()=>cache()+'-mwiki-instanced-metres-v1';infillMaterials.set(color,m);}return infillMaterials.get(color);}
  const colors=['#b8a88c','#a79b84','#c0b49c','#a19480','#b1aaa0'];
  for(const s of stations(chain,p.infill.spacingM))for(const side of [-1,1])for(const [row,setback]of p.infill.setbacksM.entries()){
   if(++candidates>p.infill.maxCandidates)continue;const i=candidates,c=[s.point[0]+s.n[0]*side*setback,s.point[1]+s.n[1]*side*setback],w=15+(i*7%9),d=13+(i*11%8),angle=Math.atan2(s.u[1],s.u[0]),polygon=rectangle(c,w,d,angle),conflict=assetGuard.conflict(polygon,2),id='fictional-mwiki-'+i,height=9.6+(i%6)*3.2;
   infillAudit.push({id,status:conflict?'withheld-known-conflict':'constructed-fictional-massing',conflictId:conflict?.id||null,polygon,sourceFootprint:null,estimatedHeightM:height,row});if(conflict)continue;
   assetGuard.add({id,polygon});cube(layers.mwikiInfill,w,height,d,c[0],height/2,-c[1],infillFacade(colors[i%colors.length]),angle);cube(layers.mwikiInfill,w+.3,.25,d+.3,c[0],height+.12,-c[1],roof,angle);cube(layers.mwikiInfill,1.6,1.5,1.6,c[0],height+.9,-c[1],tank,angle);
  }
  // Dry channel / cabro / trees and luminaires are a design study, not a
  // representation that the reported NMT project was completed along this road.
  const detailGuard=blockers([]);
  for(const s of stations(chain,24))for(const side of [-1,1]){
   const angle=Math.atan2(s.u[1],s.u[0]);
   for(const [kind,offset,w,d]of [['footpath',5.25,12,e.footpathM],['cycle-track',7.15,12,e.cycleTrackM],['drain',8.7,12,e.drainWidthM],...(Math.round(s.distance/24)%3===0?[['light',9.8,1,1]]:[]),...(Math.round(s.distance/24)%2===0?[['tree',12.5,5,5]]:[])]){
    const c=[s.point[0]+s.n[0]*side*offset,s.point[1]+s.n[1]*side*offset],polygon=rectangle(c,w,d,angle),conflict=assetGuard.conflict(polygon,.6)||detailGuard.conflict(polygon,.1),id='mwiki-'+kind+'-'+s.distance+'-'+side;detailAudit.push({id,kind,status:conflict?'withheld-known-conflict':'constructed-estimated-detail',polygon,conflictId:conflict?.id||null});if(conflict)continue;detailGuard.add({id,polygon});
    if(kind==='tree'){cube(layers.mwikiDetails,.35,3.6,.35,c[0],1.8,-c[1],bark);treeItems.push([c[0],4.2,-c[1]]);}
    else if(kind==='light'){cube(layers.mwikiDetails,.16,8,.16,c[0],4,-c[1],steel);cube(layers.mwikiDetails,2.2,.15,.18,c[0]-s.n[0]*side*.9,8,-c[1]+s.n[1]*side*.9,steel,angle+Math.PI/2);cube(layers.mwikiDetails,.7,.12,.3,c[0]-s.n[0]*side*1.7,7.9,-c[1]+s.n[1]*side*1.7,amber,angle);}
    else {const a=[c[0]-s.u[0]*w/2,c[1]-s.u[1]*w/2],b=[c[0]+s.u[0]*w/2,c[1]+s.u[1]*w/2];surface(layers.mwikiDetails,[a,b],d,kind==='drain'?.03:.18,kind==='footpath'?cabro:kind==='cycle-track'?cycle:drain);if(kind==='drain')for(const edge of [-1,1])surface(layers.mwikiDetails,[a,b],.1,.16,concrete,edge*(d/2+.05));}
   }
  }
  if(treeItems.length){const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),leaves,treeItems.length),dummy=new T.Object3D();treeItems.forEach((v,i)=>{dummy.position.set(...v);dummy.scale.set(2.3,2,2.3);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.castShadow=true;mesh.frustumCulled=false;layers.mwikiDetails.add(mesh);}
  // Generic, conservative piers: no as-built style evidence was found. Only
  // source-tagged upper decks actually displayed by batch18 receive candidates.
  if(junctions&&junctionAudit){const pierGuard=blockers(known.concat(allRoadPolys));for(const r of junctions.roads.filter(r=>r.role==='upper'&&junctionAudit.some(a=>a.sourceId===r.sourceId&&a.status.startsWith('constructed')))){
   const points=r.nodes.map(n=>J.project(junctions.nodes[n],frame));for(const [i,s]of stations(points,e.pierSpacingM).entries()){
    const angle=Math.atan2(s.u[1],s.u[0]),polygon=rectangle(s.point,2.6,4.8,angle),conflict=pierGuard.conflict(polygon,1),id='estimated-pier:'+r.sourceId+':'+i;
    pierAudit.push({id,sourceId:r.sourceId,status:conflict?'withheld-known-road-building-conflict':'constructed-generic-estimated-pier',conflictId:conflict?.id||null,polygon,sourcePierPlan:null,estimatedTopM:e.pierHeightM});if(conflict)continue;pierGuard.add({id,polygon});
    for(const side of [-1,1])cube(layers.mwikiPiers,1.15,6,1.15,s.point[0]+s.n[0]*side*1.65,3,-s.point[1]-s.n[1]*side*1.65,concrete,angle);
    cube(layers.mwikiPiers,2,.55,r.area==='roysambu'?7.8:6.5,s.point[0],6.275,-s.point[1],concrete,angle);
   }
  }}
  // Photo-informed steel vocabulary in a deliberately separated model bay.
  // The two-span diagram is NOT the acquired Allsops pedestrian network.
  const bay=new T.Group();bay.name='image-informed-unplaced-allsops';bay.position.set(-35000,0,35300);bay.userData={mapPlacement:false,sourceFootprint:null,kind:'unplaced-photo-informed-walkover'};layers.mwikiWalkover.add(bay);
  function beam(a,b,width,material){const v=new T.Vector3(...b).sub(new T.Vector3(...a)),mesh=new T.Mesh(new T.BoxGeometry(width,v.length(),width),material);mesh.position.copy(new T.Vector3(...a).add(new T.Vector3(...b)).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());mesh.castShadow=true;bay.add(mesh);}
  // Direct geometry, rather than queued cubes: this bay has its own transform.
  function box(w,h,d,x,y,z,m){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;bay.add(o);}
  box(150,.3,110,5,-.2,12,cycle);
  const spans=[{a:[-48,7,0],b:[36,7,0]},{a:[36,7,0],b:[36,7,54]}];
  for(const {a,b}of spans){const len=Math.hypot(b[0]-a[0],b[2]-a[2]),u=[(b[0]-a[0])/len,(b[2]-a[2])/len],n=[-u[1],u[0]],count=Math.ceil(len/6);for(const side of [-1,1]){
   let previous=null;for(let i=0;i<=count;i++){const t=i/count,c=[a[0]+u[0]*len*t+side*n[0]*1.7,7,a[2]+u[1]*len*t+side*n[1]*1.7],top=[c[0],9.3+1.2*Math.sin(Math.PI*t),c[2]];beam(c,top,.12,steel);if(previous){beam(previous.top,top,.2,steel);beam(previous.c,c,.22,steel);beam(i%2?previous.c:previous.top,i%2?top:c,.12,steel);}previous={c,top};}
   }
   beam([a[0],6.75,a[2]],[b[0],6.75,b[2]],.65,concrete);
   // Full-width deck panels and transverse ties.
   for(let i=0;i<count;i++){const t=(i+.5)/count,c=[a[0]+u[0]*len*t,6.9,a[2]+u[1]*len*t];const panel=new T.Mesh(new T.BoxGeometry(len/count+.02,.28,3.4),concrete);panel.position.set(...c);panel.rotation.y=-Math.atan2(u[1],u[0]);panel.receiveShadow=true;bay.add(panel);}
  }
  for(const [x,z]of [[-48,0],[36,0],[36,54]]){for(const dx of [-1.5,1.5])for(const dz of [-1.5,1.5])beam([x+dx,.1,z+dz],[x+dx,6.7,z+dz],.25,steel);for(const dx of [-1.5,1.5]){beam([x+dx,.1,z-1.5],[x+dx,6.7,z+1.5],.14,steel);beam([x+dx,.1,z+1.5],[x+dx,6.7,z-1.5],.14,steel);}}
  for(const [x,z,side]of [[-48,0,-1],[36,54,1]])for(let i=0;i<35;i++){const zz=z+side*(3+i*.38),y=6.8-i*.194;box(3,.194,.4,x,y,zz,concrete);if(i%4===0)for(const dx of [-1.6,1.6])beam([x+dx,y,zz],[x+dx,y+1,zz],.08,steel);}
  for(const [x,z,side]of [[-48,0,-1],[36,54,1]])for(const dx of [-1.6,1.6])beam([x+dx,7.8,z+side*3],[x+dx,1.2,z+side*15.92],.09,steel);
  tag('PHOTO-INFORMED · UNPLACED · NOT THE ACTUAL WALKWAY PLAN',-35000,16,35257,155,layers.mwikiWalkover);
  function target(id,name,c,d,status){targets[id]={point:[c[0],-c[1]],distance:d,elevation:.65,name,status,url};}
  target('mwiki-overview','Kasarani–Mwiki · mapped road / fictional infill',chain[Math.floor(chain.length/2)],1250,p.policy);
  target('mwiki-entry','Roysambu → Kasarani · mapped exit',chain[0],330,p.policy);
  target('mwiki-end','Mwiki · acquired road endpoint',chain.at(-1),360,p.policy+' Source coverage stops here, not a real road closure.');
  target('mwiki-source-block','Kasarani · acquired building cluster',sourceBuildings[0].footprint[0],230,'13 selected source plans, not all neighborhood buildings. Grey/tan corridor infill outside this cluster is separately switchable FICTIONAL massing.');
  target('allsops-photo-walkover','Allsops steel walkover · photo-informed / UNPLACED',[-35000,-35300],145,'Grey arched through-trusses and cross-braced towers follow reference photos. Span count, layout, dimensions and stairs are authored. NOT the actual measured walkway network or a geolocated crossing.');targets['allsops-photo-walkover'].url=p.walkover.sourceUrl;targets['allsops-photo-walkover'].elevation=.25;
  const market=J.project([-1.2196491,36.8918055],frame);target('roysambu-market-review','Roysambu market · location unresolved',market,310,'Current market boundary unverified. March 2026 roadside kiosk clearance reported. No fictional market or historic kiosks placed on cleared reserve.');targets['roysambu-market-review'].url=p.market.sourceUrl;
  if(pierAudit.length)target('thika-piers','Thika flyover · estimated concrete piers',J.project(junctions.nodes[junctions.roads[0].nodes[2]],frame),160,'Generic twin concrete columns/caps, not a verified Roysambu pier style. Dimensions and stations authored; candidates intersecting known lower roads/buildings withheld. Toggle independent pier layer.');
  const shownPier=pierAudit.find(a=>a.status==='constructed-generic-estimated-pier');if(shownPier){const c=shownPier.polygon.reduce((a,p)=>[a[0]+p[0]/4,a[1]+p[1]/4],[0,0]);targets['thika-piers'].point=[c[0],-c[1]];targets['thika-piers'].distance=68;targets['thika-piers'].elevation=.09;targets['thika-piers'].angle=.8;}
  tag('KASARANI–MWIKI · MAPPED ROAD / FICTIONAL INFILL',chain[0][0]+80,26,-chain[0][1]-70,190,layers.mwikiLabels);
  return {targets,roadAudit,buildingAudit,infillAudit,detailAudit,pierAudit,setNight(value){amber.emissive.copy(amber.color);amber.emissiveIntensity=Math.max(0,Math.min(1,value))*.85;},sourceRoads:6,sourceBuildings:13,roadLengthM:stations(chain,1,0).length-1,market:p.market,walkover:p.walkover,policy:p.policy,mapPlacement:false,collision:false,navigationReady:false,currentExactReconstructionVerified:false};
 }
 const api={validate,rectangle,blockers,stations,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraThikaMwiki=api;
})(typeof globalThis!=='undefined'?globalThis:this);
