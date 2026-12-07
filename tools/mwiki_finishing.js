/* Artistic finishing of existing FICTIONAL massing, not new geographic evidence. */
(function(root){
 'use strict';
 const M=typeof module!=='undefined'&&module.exports?require('./thika_mwiki'):root.AuraThikaMwiki;
 const J=typeof module!=='undefined'&&module.exports?require('./thika_junctions'):root.AuraThikaJunctions;
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage'):root.AuraCorridorFrontage;
 const SHA='01c345fa63fbd48c63e1b2bd4de575d13508a9d4b18fa2a59325aec9eecb4bbb';
 function validate(p,source,sourceSha){
  M.validate(source,source.frame);
  if(p?.schemaVersion!==1||p.id!=='mwiki-bulk-finishing-20'||p.sourcePlan!=='thika_mwiki_expansion.json'||p.sourceSha256!==SHA||sourceSha!==SHA||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||p.asBuiltVerified!==false||p.appearance!=='fictional-finishing-on-existing-fictional-massing'||p.maxBuildings!==473||p.balconyWidthM!==3.2||p.balconyDepthM!==1.25||p.parapetHeightM!==.8||p.storeyM!==3.2||p.externalClearanceM!==.35||p.clusterCount!==12||typeof p.policy!=='string'||!p.policy.startsWith('ARTISTIC / FICTIONAL:'))throw Error('Invalid bounded fictional finishing plan or source digest');
  if(p.groundDetails){const g=p.groundDetails;if(g.revision!==21||g.portalWidthM!==1.6||g.canopyDepthM!==1.1||g.canopyTopM!==3.12||g.rearDepthM!==.42||g.clearanceM!==.35||typeof g.policy!=='string'||!g.policy.startsWith('ARTISTIC / FICTIONAL:'))throw Error('Invalid bounded ground-detail study');}
  return true;
 }
 function box(q){return [Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))];}
 function frame(polygon){
  if(!Array.isArray(polygon)||polygon.length!==4||polygon.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw Error('Invalid fictional parent rectangle');
  const c=polygon.reduce((a,p)=>[a[0]+p[0]/4,a[1]+p[1]/4],[0,0]),u=polygon[1].map((v,i)=>v-polygon[0][i]),v=polygon[3].map((v,i)=>v-polygon[0][i]),w=Math.hypot(...u),d=Math.hypot(...v);
  if(w<10||w>30||d<10||d>30||Math.abs((u[0]*v[0]+u[1]*v[1])/(w*d))>1e-6||Math.hypot(polygon[2][0]-(polygon[1][0]+polygon[3][0]-polygon[0][0]),polygon[2][1]-(polygon[1][1]+polygon[3][1]-polygon[0][1]))>1e-5)throw Error('Nonrectangular fictional parent');
  return {c,w,d,u:u.map(x=>x/w),v:v.map(x=>x/d),angle:Math.atan2(u[1],u[0])};
 }
 function nearest(c,roads){let best=null;for(const r of roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],u=[b[0]-a[0],b[1]-a[1]],l=u[0]*u[0]+u[1]*u[1];if(l<.01)continue;const t=Math.max(0,Math.min(1,((c[0]-a[0])*u[0]+(c[1]-a[1])*u[1])/l)),point=[a[0]+u[0]*t,a[1]+u[1]*t],distance=Math.hypot(c[0]-point[0],c[1]-point[1]);if(!best||distance<best.distance)best={point,distance,sourceId:r.sourceId};}if(!best)throw Error('Missing source road guide');return best;}
 function layout(p,source,sourceSha,mwiki,{roads=[],keepOut=[],ribbon}={}){
  validate(p,source,sourceSha);
  if(!mwiki||mwiki.mapPlacement!==false||mwiki.currentExactReconstructionVerified!==false||!Array.isArray(mwiki.infillAudit)||mwiki.infillAudit.length>700)throw Error('Missing bounded fictional parent audit');
  const parents=mwiki.infillAudit.filter(b=>b.status==='constructed-fictional-massing');if(parents.length>p.maxBuildings||new Set(parents.map(b=>b.id)).size!==parents.length)throw Error('Excessive or duplicate finishing parents');
  for(const b of parents)if(!/^fictional-mwiki-[1-9]\d*$/.test(b.id)||b.sourceFootprint!==null||!Number.isFinite(b.estimatedHeightM)||b.estimatedHeightM<9||b.estimatedHeightM>30)throw Error('Finishing may only decorate fictional parent buildings');
  const guide=source.roads.map(r=>({...r,points:r.nodes.map(n=>J.project(source.nodes[n],source.frame))})),obstacles=keepOut.concat(mwiki.buildingAudit.filter(a=>a.status==='constructed-source-plan').map(a=>({id:a.sourceId,polygon:a.footprint})),parents.map(a=>({id:a.id,polygon:a.polygon})),mwiki.detailAudit.filter(a=>a.status==='constructed-estimated-detail').map(a=>({id:a.id,polygon:a.polygon})));
  for(const r of roads.concat(guide))if(r.points?.length>1){const edges=ribbon(r.points,guide.includes(r)?source.estimates.roadWidthM:12);for(let i=1;i<r.points.length;i++)obstacles.push({id:r.sourceId,polygon:[edges[i*2-2],edges[i*2-1],edges[i*2+1],edges[i*2]]});}
  const indexed=obstacles.map(o=>({...o,box:box(o.polygon)})),yardGuard=M.blockers([]),audit=[];
  for(const b of parents){const f=frame(b.polygon),road=nearest(f.c,guide),side=((road.point[0]-f.c[0])*f.v[0]+(road.point[1]-f.c[1])*f.v[1])>=0?1:-1,height=b.estimatedHeightM,local=(x,z)=>[f.c[0]+f.u[0]*x+f.v[0]*z,f.c[1]+f.u[1]*x+f.v[1]*z],near=indexed.filter(o=>o.id!==b.id&&o.box[0]<f.c[0]+60&&o.box[2]>f.c[0]-60&&o.box[1]<f.c[1]+60&&o.box[3]>f.c[1]-60),guard=M.blockers(near),features=[];
   function external(kind,x,z,w,d){const centre=local(x,z),polygon=M.rectangle(centre,w,d,f.angle),conflict=guard.conflict(polygon,p.externalClearanceM)||(kind==='service-pad'?yardGuard.conflict(polygon,p.externalClearanceM):null),a={kind,local:[x,z],centre,widthM:w,depthM:d,polygon,status:conflict?'withheld-known-envelope-conflict':'constructed-fictional-detail',conflictId:conflict?.id||null};features.push(a);return a;}
   // A single roof audit contains entirely inset geometry. The central 2.6 m
   // tank exclusion is preserved; equipment rooms/solar sit on opposite corners.
   const roof={kind:'roof-terrace',local:[0,0],centre:f.c.slice(),widthM:f.w-.4,depthM:f.d-.4,polygon:M.rectangle(f.c,f.w-.4,f.d-.4,f.angle),status:'constructed-fictional-detail',conflictId:null};features.push(roof);
   for(const x of [-f.w*.26,f.w*.26]){const a=external('balcony-column',x,side*(f.d/2+p.balconyDepthM/2+.06),p.balconyWidthM,p.balconyDepthM);a.floors=Array.from({length:Math.round(height/p.storeyM)-1},(_,i)=>i+1);}
   external('ground-frontage',0,side*(f.d/2+.12),f.w-1,.4);
   const yard=external('service-pad',0,-side*(f.d/2+4.2),f.w-3,5.6);if(yard.status==='constructed-fictional-detail')yardGuard.add({id:b.id+'-service',polygon:yard.polygon});
   audit.push({id:b.id,sourceFootprint:null,status:'finished-fictional-parent',displayShiftM:0,parentPolygon:b.polygon.map(p=>p.slice()),estimatedHeightM:height,frame:f,frontSide:side,roadGuideId:road.sourceId,features});
  }
  return {audit,policy:p.policy,sourceSha256:sourceSha,mapPlacement:false,collision:false,navigationReady:false,asBuiltVerified:false};
 }
 // Separate continuation audit: do not mutate the earlier feature audit.
 function groundLayout(p,source,sourceSha,mwiki,finishing,{roads=[],keepOut=[],ribbon}={}){
  validate(p,source,sourceSha);const g=p.groundDetails;if(!g)return {audit:[],enabled:false};
  const obstacles=keepOut.concat(mwiki.buildingAudit.filter(a=>a.status==='constructed-source-plan').map(a=>({id:a.sourceId,polygon:a.footprint})),mwiki.infillAudit.filter(a=>a.status==='constructed-fictional-massing').map(a=>({id:a.id,owner:a.id,polygon:a.polygon})),mwiki.detailAudit.filter(a=>a.status==='constructed-estimated-detail').map(a=>({id:a.id,polygon:a.polygon})),finishing.audit.flatMap(b=>b.features.filter(f=>f.status==='constructed-fictional-detail').map((f,i)=>({id:b.id+'-finish-'+i,owner:b.id,polygon:f.polygon}))));
  const guide=source.roads.map(r=>({sourceId:r.sourceId,points:r.nodes.map(n=>J.project(source.nodes[n],source.frame))}));
  for(const r of roads.concat(guide))if(r.points?.length>1){const edges=ribbon(r.points,guide.includes(r)?source.estimates.roadWidthM:12);for(let i=1;i<r.points.length;i++)obstacles.push({id:r.sourceId,polygon:[edges[i*2-2],edges[i*2-1],edges[i*2+1],edges[i*2]]});}
  const indexed=obstacles.map(o=>({...o,box:box(o.polygon)})),placed=M.blockers([]),audit=[];
  for(const [index,b]of finishing.audit.entries()){
   const f=b.frame,side=b.frontSide,bays=Math.floor((f.w-2)/3.6),pitch=(f.w-2)/bays,openBay=Array.from({length:bays},(_,i)=>i).find(i=>(i+index)%3===0),entranceX=(openBay-(bays-1)/2)*pitch;
   const guard=M.blockers(indexed.filter(o=>o.owner!==b.id&&o.box[0]<f.c[0]+60&&o.box[2]>f.c[0]-60&&o.box[1]<f.c[1]+60&&o.box[3]>f.c[1]-60)),features=[];
   function candidate(kind,x,z,w,d,minY,maxY){const centre=[f.c[0]+f.u[0]*x+f.v[0]*z,f.c[1]+f.u[1]*x+f.v[1]*z],polygon=M.rectangle(centre,w,d,f.angle),conflict=guard.conflict(polygon,g.clearanceM)||placed.conflict(polygon,g.clearanceM),a={kind,local:[x,z],widthM:w,depthM:d,verticalM:[minY,maxY],polygon,status:conflict?'withheld-known-envelope-conflict':'constructed-fictional-detail',conflictId:conflict?.id||null};features.push(a);return a;}
   const front=b.features.find(f=>f.kind==='ground-frontage');
   const portal=candidate('entrance-portal',entranceX,side*(f.d/2+.2),g.portalWidthM,.34,.08,2.62);
   const shade=candidate('frontage-canopy',0,side*(f.d/2+.65),f.w-1.2,g.canopyDepthM,2.87,g.canopyTopM);
   // A failed base frontage cannot grow a detached entrance/canopy overlay.
   if(front?.status!=='constructed-fictional-detail')for(const a of [portal,shade]){a.status='withheld-parent-frontage';a.conflictId=front?.conflictId||b.id;}
   candidate('rear-service',0,-side*(f.d/2+.24),Math.min(8,f.w-3),g.rearDepthM,.1,Math.min(b.estimatedHeightM-.5,8));
   for(const a of features.filter(a=>a.status==='constructed-fictional-detail'))placed.add({id:b.id+'-'+a.kind,polygon:a.polygon});
   audit.push({id:b.id,parentPolygon:b.parentPolygon.map(p=>p.slice()),displayShiftM:0,sourceFootprint:null,features});
  }
  const count=kind=>audit.reduce((n,b)=>n+b.features.filter(f=>f.kind===kind&&f.status==='constructed-fictional-detail').length,0);
  return {audit,enabled:true,revision:21,policy:g.policy,portals:count('entrance-portal'),canopies:count('frontage-canopy'),rearServices:count('rear-service'),withheld:audit.reduce((n,b)=>n+b.features.filter(f=>f.status!=='constructed-fictional-detail').length,0),mapPlacement:false,collision:false,navigationReady:false,asBuiltVerified:false};
 }
 function create(T,p,source,sourceSha,mwiki,{layers,roads,keepOut,ribbon,cube,mat,tag}){
  const result=layout(p,source,sourceSha,mwiki,{roads,keepOut,ribbon}),targets={},materials={concrete:mat('#a6a18e'),trim:mat('#d4c5a6'),metal:mat('#535b58',.43),glass:mat('#3e5c60',.36),solar:mat('#344d60',.35),pad:mat('#837c68'),earth:mat('#736249'),green:mat('#65774b'),canopies:[mat('#637b73'),mat('#9c815e'),mat('#747d89')],dark:mat('#293c3b'),shutters:[mat('#776e5e'),mat('#617879'),mat('#897c65')]};
  // Spatial instancing: old city batches span kilometres and deliberately skip
  // culling. Finishing can be much denser, so keep its boxes in 250 m buckets
  // with conservative per-batch geometry bounds, also valid for shadow frusta.
  const batches=new Map(),renderBatches=[];
  function draw(parent,f,w,h,d,x,y,z,material){const c=[f.c[0]+f.u[0]*x+f.v[0]*z,f.c[1]+f.u[1]*x+f.v[1]*z],worldZ=-c[1],ox=Math.floor(c[0]/250)*250+125,oz=Math.floor(worldZ/250)*250+125,key=parent.name+':'+material.uuid+':'+ox+':'+oz;let batch=batches.get(key);if(!batch){batch={parent,material,ox,oz,items:[]};batches.set(key,batch);}batch.items.push({w,h,d,x:c[0]-ox,y,z:worldZ-oz,angle:f.angle});}

  let balconyFloors=0,roofTerraces=0,frontages=0,servicePads=0;
  for(const [index,b]of result.audit.entries()){
   const f=b.frame,height=b.estimatedHeightM,side=b.frontSide;
   for(const feature of b.features){if(feature.status!=='constructed-fictional-detail')continue;const [x,z]=feature.local;
    if(feature.kind==='roof-terrace'){
     roofTerraces++;
     for(const s of [-1,1]){draw(layers.mwikiFinishRoofs,f,f.w-.45,p.parapetHeightM,.16,0,height+.25+p.parapetHeightM/2,s*(f.d/2-.3),materials.trim);draw(layers.mwikiFinishRoofs,f,.16,p.parapetHeightM,f.d-.45,s*(f.w/2-.3),height+.25+p.parapetHeightM/2,0,materials.trim);}
     draw(layers.mwikiFinishRoofs,f,3.2,2.1,2.6,-f.w*.26,height+1.3,-f.d*.25,materials.concrete);draw(layers.mwikiFinishRoofs,f,3.5,.18,2.9,-f.w*.26,height+2.45,-f.d*.25,materials.trim);
     // Solar panels are horizontal schematic equipment, not a tilt/energy study.
     for(const dz of [-1.25,1.25]){draw(layers.mwikiFinishRoofs,f,4.2,.2,2.1,f.w*.25,height+.6,f.d*.22+dz,materials.metal);draw(layers.mwikiFinishRoofs,f,4,.05,1.9,f.w*.25,height+.73,f.d*.22+dz,materials.solar);for(const dx of [-1,0,1])draw(layers.mwikiFinishRoofs,f,.025,.025,1.9,f.w*.25+dx,height+.77,f.d*.22+dz,materials.trim);}
     for(const s of [-1,1])draw(layers.mwikiFinishRoofs,f,.12,height,.12,s*(f.w/2-.14),height/2,side*(f.d/2-.08),materials.metal);
    }else if(feature.kind==='balcony-column'){
     for(const floor of feature.floors){const y=floor*p.storeyM+.24;balconyFloors++;draw(layers.mwikiFinishBalconies,f,feature.widthM,.18,feature.depthM,x,y,z,materials.trim);draw(layers.mwikiFinishBalconies,f,feature.widthM,.1,.09,x,y+1, z+side*(feature.depthM/2-.05),materials.metal);for(const dx of [-feature.widthM/2+.06,0,feature.widthM/2-.06])draw(layers.mwikiFinishBalconies,f,.06,.95,.06,x+dx,y+.52,z+side*(feature.depthM/2-.05),materials.metal);for(const dx of [-feature.widthM/2+.06,feature.widthM/2-.06]){draw(layers.mwikiFinishBalconies,f,.08,.1,feature.depthM,x+dx,y+1,z,materials.metal);draw(layers.mwikiFinishBalconies,f,.06,.95,.06,x+dx,y+.52,z-side*(feature.depthM/2-.05),materials.metal);}}
    }else if(feature.kind==='ground-frontage'){
     frontages++;const bays=Math.floor((f.w-2)/3.6),pitch=(f.w-2)/bays;
     for(let i=0;i<bays;i++){const xx=(i-(bays-1)/2)*pitch,w=pitch-.28,closed=(i+index)%3!==0;draw(layers.mwikiFinishFrontages,f,w,2.35,.14,xx,1.25,z,closed?materials.shutters[index%3]:materials.glass);draw(layers.mwikiFinishFrontages,f,.16,2.75,.24,xx-pitch/2,1.4,z,materials.trim);if(closed)for(let k=1;k<9;k++)draw(layers.mwikiFinishFrontages,f,w,.025,.04,xx,.18+k*.25,z+side*.09,materials.metal);else draw(layers.mwikiFinishFrontages,f,.06,2.35,.06,xx,1.25,z+side*.09,materials.metal);}
     draw(layers.mwikiFinishFrontages,f,f.w-1,.22,.4,0,2.7,z,materials.trim);
    }else if(feature.kind==='service-pad'){
     servicePads++;draw(layers.mwikiFinishYards,f,feature.widthM,.1,feature.depthM,x,.03,z,materials.pad);for(const s of [-1,1])draw(layers.mwikiFinishYards,f,.12,.8,feature.depthM,s*(feature.widthM/2-.1),.45,z,materials.concrete);draw(layers.mwikiFinishYards,f,feature.widthM,.8,.12,x,.45,z-side*(feature.depthM/2-.1),materials.concrete);
     for(const dx of [-1.6,0,1.6]){draw(layers.mwikiFinishYards,f,1,.9,.8,dx,.55,z,materials.green);draw(layers.mwikiFinishYards,f,1.1,.12,.9,dx,1.06,z,materials.metal);}for(const dx of [-feature.widthM/2+.5,feature.widthM/2-.5]){draw(layers.mwikiFinishYards,f,.7,.55,1.7,dx,.35,z+side*1.3,materials.concrete);draw(layers.mwikiFinishYards,f,.5,.1,1.5,dx,.65,z+side*1.3,materials.earth);}
    }
   }
  }
  const groundDetails=groundLayout(p,source,sourceSha,mwiki,result,{roads,keepOut,ribbon});
  for(const [index,b]of groundDetails.audit.entries()){
   const base=result.audit[index],f=base.frame,side=base.frontSide;
   for(const a of b.features){if(a.status!=='constructed-fictional-detail')continue;const [x,z]=a.local;
    if(a.kind==='entrance-portal'){
     // Painted dark backing + projecting reveals, not an opening in the body.
     draw(layers.mwikiFinishEntries,f,1.36,2.3,.05,x,1.25,z+side*.04,materials.dark);
     for(const dx of [-.73,.73])draw(layers.mwikiFinishEntries,f,.14,2.54,.34,x+dx,1.35,z,materials.trim);
     draw(layers.mwikiFinishEntries,f,1.6,.16,.34,x,2.54,z,materials.trim);
     draw(layers.mwikiFinishEntries,f,.045,2.25,.06,x,1.25,z+side*.03,materials.metal);
     for(const dx of [-.1,.1])draw(layers.mwikiFinishEntries,f,.035,.4,.06,x+dx,1.25,z+side*.12,materials.trim);
    }else if(a.kind==='frontage-canopy'){
     draw(layers.mwikiFinishShade,f,a.widthM,.12,a.depthM,x,3.06,z,materials.canopies[index%3]);
     draw(layers.mwikiFinishShade,f,a.widthM,.16,.09,x,2.95,z+side*(a.depthM/2-.05),materials.trim);
     for(const dx of [-a.widthM/2+.2,a.widthM/2-.2])draw(layers.mwikiFinishShade,f,.08,.12,a.depthM-.05,dx,2.94,z,materials.metal);
    }else if(a.kind==='rear-service'){
     const back=-side,ymax=a.verticalM[1];
     draw(layers.mwikiFinishRear,f,1.4,2.3,.08,-1.6,1.25,z,materials.dark);
     for(const dx of [-2.35,-.85])draw(layers.mwikiFinishRear,f,.1,2.5,.18,dx,1.35,z+back*.04,materials.trim);
     draw(layers.mwikiFinishRear,f,1.6,.12,.18,-1.6,2.54,z+back*.04,materials.trim);
     draw(layers.mwikiFinishRear,f,1.8,1.1,.12,1.2,2.1,z,materials.dark);
     for(let k=0;k<7;k++)draw(layers.mwikiFinishRear,f,1.75,.045,.16,1.2,1.63+k*.15,z+back*.08,materials.metal);
     for(const dx of [2.5,2.7])draw(layers.mwikiFinishRear,f,.06,ymax-.2,.08,dx,(ymax+.2)/2,z+back*.04,materials.metal);
     draw(layers.mwikiFinishRear,f,.65,.8,.2,2.6,1.1,z+back*.07,materials.concrete);
    }
   }
  }
  const unit=new T.BoxGeometry(1,1,1),dummy=new T.Object3D();
  for(const batch of batches.values()){
   const geometry=unit.clone(),bounds=new T.Box3(),mesh=new T.InstancedMesh(geometry,batch.material,batch.items.length);mesh.position.set(batch.ox,0,batch.oz);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=true;
   batch.items.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.angle,0);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);const c=Math.abs(Math.cos(p.angle)),s=Math.abs(Math.sin(p.angle)),dx=(p.w*c+p.d*s)/2,dz=(p.w*s+p.d*c)/2;bounds.expandByPoint(new T.Vector3(p.x-dx,p.y-p.h/2,p.z-dz));bounds.expandByPoint(new T.Vector3(p.x+dx,p.y+p.h/2,p.z+dz));});
   bounds.expandByScalar(.002);geometry.boundingBox=bounds;geometry.boundingSphere=bounds.getBoundingSphere(new T.Sphere());mesh.instanceMatrix.needsUpdate=true;mesh.userData={kind:'spatial-fictional-finishing',bucketOrigin:[batch.ox,batch.oz]};batch.parent.add(mesh);renderBatches.push({layer:batch.parent.name,instances:batch.items.length,origin:[batch.ox,batch.oz],bounds:[bounds.min.toArray(),bounds.max.toArray()]});
  }
  unit.dispose();
  const url='/mwiki-finishing-research',clusters=[];
  for(let i=0;i<p.clusterCount;i++){const members=result.audit.slice(Math.floor(i*result.audit.length/p.clusterCount),Math.floor((i+1)*result.audit.length/p.clusterCount));if(!members.length)continue;const centre=members[Math.floor(members.length/2)].frame.c,id='mwiki-finish-cluster-'+(i+1),name='Fictional corridor block '+String(i+1).padStart(2,'0')+' · '+members.length+' detailed buildings';clusters.push({id,name,parentIds:members.map(b=>b.id)});targets[id]={point:[centre[0],-centre[1]],distance:240,elevation:.47,name,status:p.policy+' This view contains '+members.length+' fictional parent buildings, not an acquired neighborhood or parcel boundary.',url};}
  const exemplar=result.audit.find(b=>b.features.filter(a=>a.status==='constructed-fictional-detail').length===5)||result.audit[0];
  if(exemplar){const c=exemplar.frame.c;targets['mwiki-finish-roof']={point:[c[0],-c[1]],distance:62,elevation:.9,name:'Fictional roof terrace · bulk construction sample',status:p.policy+' Roof items stay within the fictional parent footprint, clear of the earlier central water tank.',url};targets['mwiki-finish-street']={point:[c[0],-c[1]],distance:58,elevation:.24,angle:Math.atan2(exemplar.frame.v[0]*exemplar.frontSide,-exemplar.frame.v[1]*exemplar.frontSide),name:'Fictional balcony / shutter frontage · sample',status:p.policy+' Abstract bays have no business names or real occupancy claim. Balcony and service-pad candidates are withheld at known conflicts.',url};tag('FICTIONAL BUILDING FINISHING · NOT AN AS-BUILT SURVEY',c[0]+80,exemplar.estimatedHeightM+7,-c[1]-80,75,layers.mwikiFinishLabels);}
  if(groundDetails.enabled&&exemplar){
   // Pick a clear inspection corridor, rather than putting the eye inside the
   // next fictional block. This camera-only choice never moves scenery.
   const cameraObstacles=result.audit.map(b=>({id:b.id,polygon:b.parentPolygon})).concat(mwiki.buildingAudit.map(b=>({id:b.sourceId,polygon:b.footprint})),keepOut||[]);
   let selected=null;
   for(const b of result.audit){const f=b.frame,depth=62-f.d/2,centre=[f.c[0]-b.frontSide*f.v[0]*(f.d/2+depth/2),f.c[1]-b.frontSide*f.v[1]*(f.d/2+depth/2)],polygon=M.rectangle(centre,32,depth,f.angle);if(cameraObstacles.every(o=>o.id===b.id||F.polygonDistance(polygon,o.polygon)>.1)){selected={b,polygon};break;}}
   const b=selected?.b||exemplar,c=b.frame.c;groundDetails.rearInspection={parentId:b.id,viewCorridor:selected?.polygon||null,clear:!!selected};targets['mwiki-finish-rear']={point:[c[0],-c[1]],distance:58,elevation:.24,angle:Math.atan2(-b.frame.v[0]*b.frontSide,b.frame.v[1]*b.frontSide),name:'Fictional rear service facade · sample',status:groundDetails.policy+' No operational utilities, interior or legal access is modeled.',url:'/mwiki-ground-research'};
  }
  return {...result,targets,clusters,renderBatches,groundDetails,roofTerraces,balconyFloors,frontages,servicePads,withheldDetails:result.audit.reduce((n,b)=>n+b.features.filter(a=>a.status!=='constructed-fictional-detail').length,0),setNight(t){materials.glass.emissive.copy(materials.glass.color);materials.glass.emissiveIntensity=Math.max(0,Math.min(1,t))*.65;}};
 }
 const api={validate,frame,nearest,layout,groundLayout,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraMwikiFinishing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
