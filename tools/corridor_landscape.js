/* Batch 12. Independent source surfaces and explicitly artistic landscape/references.
 * No repaired source geometry, inferred road joins, building relocation or drive graph edits.
 */
(function(root){
 'use strict';
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage.js'):root.AuraCorridorFrontage;
 function box(poly){return [Math.min(...poly.map(p=>p[0])),Math.min(...poly.map(p=>p[1])),Math.max(...poly.map(p=>p[0])),Math.max(...poly.map(p=>p[1]))];}
 function overlaps(a,b,g=.4){return a[0]<=b[2]+g&&b[0]<=a[2]+g&&a[1]<=b[3]+g&&b[1]<=a[3]+g;}
 function inside(p,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
 function create(T,p,{frame,layers,roads,keepOut,buildRoads,roadProfile,ribbon,cube,tag,mat,facade,roof,structuralConcrete=null}){
  if(p?.schemaVersion!==1||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||p.connectionPolicy!=='none-no-inferred-joins'||JSON.stringify(p.frame)!==JSON.stringify(frame)||!p.park?.footprint||p.references?.length!==5||p.cbdRoads?.length>300||p.airportRoads?.length>40||p.kit?.mapPlacement!==false||JSON.stringify(p.kit.point)!=='[18000,1000]')throw Error('Invalid landscape expansion');
  const targets={},audit=[],treePositions=[],constructed=[],seen=new Set(roads.map(r=>r.sourceId));
  const obstacles=keepOut.map(o=>({...o,bounds:box(o.polygon)}));
  const conflict=poly=>{const b=box(poly);return obstacles.find(o=>overlaps(b,o.bounds)&&F.polygonDistance(poly,o.polygon)<.4);};
  function quads(r){const edges=ribbon(r.points,roadProfile(r).widthM+1);return r.points.slice(1).map((_,i)=>[edges[2*i],edges[2*i+1],edges[2*i+3],edges[2*i+2]]);}
  const newRoads=p.cbdRoads.concat(p.airportRoads);
  for(const r of newRoads){
   if(!/^way\/[1-9]\d*$/.test(r.sourceId)||seen.has(r.sourceId))throw Error('Repeated landscape road');seen.add(r.sourceId);
   const c=quads(r).map(conflict).find(Boolean);
   audit.push({id:r.sourceId,kind:'road',status:c?'withheld-display-conflict':'constructed-retained-alignment',conflictId:c?.id||null,displayShiftM:0});
   if(!c)constructed.push(r);
   const middle=r.points[Math.floor(r.points.length/2)];targets['expansion-road:'+r.sourceId]={point:[middle[0],-middle[1]],distance:Math.max(100,Math.min(1200,r.lengthM*.9)),elevation:.8,name:r.name+' · '+r.sourceId,status:(c?'Surface withheld: artistic road-width envelope conflicts with '+c.id+'. No alignment or approved building moved.':'Constructed pavement on complete retained source geometry; artistic width, paint and flat elevation.')+' No junction topology, entrance or legal turn inferred.',url:r.sourceUrl};
  }
  // Keep existing source-plan buildings/approved references. New conflicting roads
  // are audited and withheld rather than shifting buildings or trimming source lines.
  for(let i=0;i<constructed.length;i+=150)buildRoads(constructed.slice(i,i+150),layers.expansionRoads);
  for(const r of roads.concat(constructed))for(const q of quads(r))obstacles.push({id:r.sourceId,kind:'road-envelope',polygon:q,bounds:box(q)});
  const concrete=mat('#b0ac94'),dark=mat('#3b4846'),paint=mat('#ded9b7'),ochre=mat('#a99566'),leaf=mat('#657448'),bark=mat('#73644e'),water=mat('#5e8580',.36),yellow=mat('#d5ba58');
  const park=p.park,poly=park.footprint;
  if(poly.length<3||poly.length>511||poly.some(v=>v.length!==2||!v.every(Number.isFinite)))throw Error('Invalid park boundary');
  const shape=new T.Shape();poly.forEach((v,i)=>i?shape.lineTo(v[0],-v[1]):shape.moveTo(v[0],-v[1]));shape.closePath();
  const parkMaterial=mat('#a0a17c');parkMaterial.side=T.DoubleSide;parkMaterial.polygonOffset=true;parkMaterial.polygonOffsetFactor=-1;parkMaterial.polygonOffsetUnits=-2;
  const parkMesh=new T.Mesh(new T.ShapeGeometry(shape),parkMaterial);parkMesh.rotation.x=Math.PI/2;parkMesh.position.y=-.015;parkMesh.receiveShadow=true;
  parkMesh.userData={sourceId:park.sourceId,kind:'retained-park-boundary',geometryStatus:park.status};layers.parkBoundary.add(parkMesh);
  const bb=box(poly),centre=[(bb[0]+bb[2])/2,(bb[1]+bb[3])/2];
  targets['nairobi-park']={point:[centre[0],-centre[1]],distance:24000,elevation:1.15,name:park.name+' · full retained boundary',status:park.status,url:park.sourceUrl};
  // Source runway coordinates/width only; flat datum and markings are display choices.
  const rw=p.runway,a=rw.points[0],b=rw.points[1],length=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(-(b[1]-a[1]),b[0]-a[0]),x=(a[0]+b[0])/2,z=-(a[1]+b[1])/2;
  if(!Number.isFinite(length)||length<3000||length>5000||!Number.isFinite(rw.widthM)||rw.widthM<30||rw.widthM>65)throw Error('Invalid runway');
  const runwayGroup=new T.Group();runwayGroup.position.set(x,0,z);runwayGroup.rotation.y=-yaw;runwayGroup.name='jkiaRunway';layers.jkiaRunway.add(runwayGroup);
  const runwayMat=mat('#303b39'),runwayPaint=mat('#ded9b7');for(const [m,f,u]of [[runwayMat,-2,-3],[runwayPaint,-3,-4]]){m.polygonOffset=true;m.polygonOffsetFactor=f;m.polygonOffsetUnits=u;}
  cube(runwayGroup,length,.16,rw.widthM,0,.04,0,runwayMat);for(let q=-length/2+150;q<length/2-150;q+=90)cube(runwayGroup,30,.018,.9,q,.135,0,runwayPaint);
  for(const side of [-1,1]){cube(runwayGroup,length-40,.014,.5,0,.13,side*(rw.widthM/2-1.5),runwayPaint);for(let i=0;i<7;i++)cube(runwayGroup,24,.018,1.6,side*(length/2-45),.135,(i-3)*3.8,runwayPaint);}
  runwayGroup.userData={id:rw.id,sourceGeometry:rw.sourceGeometry,sourceWidthM:rw.widthM,measuredGrade:false};
  const runwayPoly=ribbon(rw.points,rw.widthM+12); // one complete rectangular envelope
  const runwayEnvelope=[runwayPoly[0],runwayPoly[1],runwayPoly[3],runwayPoly[2]];obstacles.push({id:rw.id,polygon:runwayEnvelope,bounds:box(runwayEnvelope)});
  targets[rw.id]={point:[x,z],distance:3100,elevation:.85,name:rw.name,status:rw.status,url:rw.source.url};
  for(const r of p.references){
   const [rx,n]=r.point,rz=-n,w=r.widthM,d=r.depthM,polygon=[[rx-w/2,n-d/2],[rx+w/2,n-d/2],[rx+w/2,n+d/2],[rx-w/2,n+d/2]],c=conflict(polygon);
   audit.push({id:r.id,kind:r.kind,status:c?'withheld-display-conflict':'artistic-area-reference',conflictId:c?.id||null,polygon,displayShiftM:0});
   if(!c){
    const g=new T.Group();g.name='reference-'+r.id;g.position.set(rx,0,rz);g.userData={id:r.id,geometryStatus:r.modelStatus};layers.expansionReferences.add(g);
    const wall=mat(r.kind==='hospital'?'#e2d8b8':r.kind==='camp'?'#939a80':'#b5af96'),glazing=mat('#4b686f',.32);
    if(r.kind==='terminal'){
     // Conceptual curved concourse, not a traced terminal or apron plan.
     for(let j=0;j<12;j++){const t=Math.PI*(.08+j*.84/11),px=Math.cos(t)*w*.34,pz=Math.sin(t)*d*.35;cube(g,w*.10,9,d*.12,px,4.5,pz,wall,-t+Math.PI/2);cube(g,w*.105,.4,d*.125,px,9.2,pz,roof,-t+Math.PI/2);cube(g,w*.095,2.5,d*.122,px,5.8,pz,glazing,-t+Math.PI/2);}
     cube(g,w*.28,15,d*.14,0,7.5,-d*.2,wall);cube(g,w*.30,.6,d*.16,0,15.3,-d*.2,roof);for(const y of [5,10])cube(g,w*.265,2.8,d*.142,0,y,-d*.2,glazing);cube(g,w*.23,.35,d*.10,0,3,d*.02,roof);for(const side of [-1,1])cube(g,.6,3,.6,side*w*.1,1.5,d*.05,concrete);
    }else{
     const h=r.kind==='camp'?6.4:r.kind==='university'?16:9.6;
     cube(g,w*.72,h,d*.28,0,h/2,-d*.23,wall);cube(g,w*.76,.4,d*.30,0,h+.2,-d*.23,roof);
     for(const side of [-1,1]){cube(g,w*.19,h*.6,d*.60,side*w*.27,h*.3,d*.04,wall);cube(g,w*.21,.35,d*.62,side*w*.27,h*.6+.18,d*.04,roof);}
     for(let y=2;y<h;y+=3.2)for(let j=-3;j<=3;j++)cube(g,w*.065,1.55,.22,j*w*.085,y,-d*.23+d*.14+.12,glazing);
     for(const side of [-1,1])for(let y=2;y<h*.6;y+=3.2)for(let j=-1;j<=1;j++)cube(g,w*.12,1.35,.22,side*w*.27,y,d*.04+j*d*.18,glazing);
     cube(g,w*.2,.3,d*.14,0,3,-d*.02,roof);
     if(r.kind==='hospital'){cube(g,1.5,5,.2,0,7,-d*.38,mat('#a44c3b'));cube(g,4.5,1.4,.22,0,7,-d*.38,mat('#a44c3b'));}
    }
    obstacles.push({id:r.id,polygon,bounds:box(polygon)});
   }
   const status=r.positionStatus+'. '+r.modelStatus+'. '+(!r.userIdentityConfirmed?'Candidate institution identity, awaiting user confirmation. ':'')+(c?'Reference geometry withheld because it intersects '+c.id+'; no relocation. ':'Reference is not a source building or campus boundary. ');
   targets[r.id]={point:[rx,rz],distance:r.kind==='terminal'?480:190,elevation:.68,name:r.name,status,url:r.positionUrl};
   tag((r.userIdentityConfirmed?'ARTISTIC AREA · ':'CANDIDATE AREA · ')+r.name,rx,35,rz,r.kind==='terminal'?220:110,layers.expansionLabels);
  }
  let seed=27183;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let tries=0;tries<1600&&treePositions.length<240;tries++){
   const tx=bb[0]+random()*(bb[2]-bb[0]),tn=bb[1]+random()*(bb[3]-bb[1]),rad=5+random()*5,foot=[[tx-rad,tn-rad],[tx+rad,tn-rad],[tx+rad,tn+rad],[tx-rad,tn+rad]];
   if(!foot.every(v=>inside(v,poly))||conflict(foot))continue;
   const h=5+random()*5;treePositions.push({point:[tx,tn],radiusM:rad,heightM:h,synthetic:true});
  }
  // Shared low-poly flattened crowns and forked trunks: acacia-inspired art,
  // not square plates, a vegetation survey or a claim of individual tree species.
  if(treePositions.length){
   const crowns=new T.InstancedMesh(new T.SphereGeometry(1,9,5),leaf,treePositions.length*3),branches=new T.InstancedMesh(new T.CylinderGeometry(.7,1,1,6),bark,treePositions.length*3),dummy=new T.Object3D(),axis=new T.Vector3(0,1,0),delta=new T.Vector3();
   let ci=0,bi=0;
   function limb(a,b,r){delta.subVectors(b,a);dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(axis,delta.clone().normalize());dummy.scale.set(r,delta.length(),r);dummy.updateMatrix();branches.setMatrixAt(bi++,dummy.matrix);}
   for(const t of treePositions){const [x,n]=t.point,z=-n,r=t.radiusM,h=t.heightM;
    for(const [dx,dz,dy,sx,sy,sz]of [[0,0,0,.92,1.25,.72],[-.32,.12,.6,.65,1.05,.58],[.28,-.14,.8,.65,1,.56]]){dummy.position.set(x+dx*r,h+dy,z+dz*r);dummy.quaternion.identity();dummy.scale.set(sx*r,sy,sz*r);dummy.updateMatrix();crowns.setMatrixAt(ci++,dummy.matrix);}
    const root=new T.Vector3(x,0,z),fork=new T.Vector3(x,h*.65,z);limb(root,fork,.38);limb(fork,new T.Vector3(x-r*.45,h-.25,z+r*.15),.23);limb(fork,new T.Vector3(x+r*.40,h,z-r*.12),.22);
   }
   crowns.instanceMatrix.needsUpdate=branches.instanceMatrix.needsUpdate=true;crowns.castShadow=branches.castShadow=true;crowns.frustumCulled=branches.frustumCulled=false;crowns.userData.kind='artistic-acacia-crowns';branches.userData.kind='artistic-forked-trunks';layers.parkNature.add(crowns,branches);
  }
  const northern=treePositions.length?treePositions.reduce((a,b)=>b.point[1]>a.point[1]?b:a).point:centre;targets['park-edge']={point:[northern[0],-northern[1]],distance:150,elevation:.35,name:'National Park · northern savanna detail (artistic)',status:park.status+' Camera centres an artistic tree, not a surveyed vegetation location.',url:park.sourceUrl};
  tag('NAIROBI NATIONAL PARK · SOURCE BOUNDARY / ARTISTIC SAVANNA',centre[0],45,-centre[1],1500,layers.expansionLabels);
  for(const v of p.cbdViews)targets[v.id]={point:[v.point[0],-v.point[1]],distance:350,elevation:.8,name:v.name,status:'Additional retained CBD street pieces; artistic pavement widths and flat datum. Any display conflicts are withheld, not repaired. Camera refers to a street area, not an acquired iconic-building plan.',url:v.sourceUrl};
  // Detached engineering/decoration kit. Never attach these examples to map roads.
  const kit=new T.Group();kit.name='unplaced-streetscape-kit';kit.position.set(18000,0,-1000);kit.userData={mapPlacement:false,navigationReady:false,collision:false};layers.streetscapeKit.add(kit);
  cube(kit,400,.2,280,0,-.1,0,concrete);
  function ring(radius,width,x,z,material){const mesh=new T.Mesh(new T.RingGeometry(radius-width/2,radius+width/2,64),material);mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.08,z);kit.add(mesh);return mesh;}
  const centreIsland=new T.Mesh(new T.CircleGeometry(21.5,48),leaf);centreIsland.rotation.x=-Math.PI/2;centreIsland.position.set(-100,.13,0);kit.add(centreIsland);ring(28,12,-100,0,dark);ring(21.8,.5,-100,0,paint);ring(34.2,.35,-100,0,paint);ring(15,1.2,-100,0,ochre);
  for(let j=0;j<20;j++){const t=j*Math.PI/10;cube(kit,1.5,.45,1.5,-100+Math.cos(t)*18,.4,Math.sin(t)*18,j%2?yellow:leaf);}
  cube(kit,7,1,7,-100,.5,0,ochre);cube(kit,.6,7,.6,-100,4,0,concrete);
  cube(kit,11,.1,70,0,.05,-60,dark);
  function hump(length,height,z){const v=[],ind=[],steps=32;for(let i=0;i<=steps;i++){const s=i/steps,y=height*.5*(1-Math.cos(s*Math.PI*2));for(const x of [-4.3,4.3])v.push(x,.12+y,z+(s-.5)*length);}for(let i=0;i<steps;i++){const k=i*2;ind.push(k,k+2,k+1,k+1,k+2,k+3);}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(ind);geo.computeVertexNormals();const mesh=new T.Mesh(geo,yellow);mesh.userData={kind:'speed-hump-kit',lengthM:length,heightM:height,physics:false,mapPlacement:false};kit.add(mesh);return mesh;}
  hump(3.66,.076,-65);hump(6,.10,-45);
  for(const side of [-1,1]){cube(kit,.15,3,.15,side*7,1.5,-73,concrete);cube(kit,1.2,1.1,.15,side*7,3,-73,yellow);}
  cube(kit,16,.04,230,95,.025,0,water);for(const side of [-1,1])cube(kit,4,.14,230,95+side*10,.07,0,ochre);
  // A generic grade-separated deck crosses a generic channel. This is NOT a
  // surveyed Thika bridge, road profile or river path.
  // Reuse the parent-owned shared finish; do not allocate an untracked material.
  const bridgeConcrete=structuralConcrete||concrete;
  for(let j=0;j<40;j++){const px=25+j*3.5,h=j<10?j*.8:j>30?(40-j)*.8:8;cube(kit,3.6,.6,9,px,h+.3,38,bridgeConcrete);for(const side of [-1,1])cube(kit,3.6,.7,.28,px,h+1,38+side*4.5,paint);}
  for(const px of [67,95,123])cube(kit,1.2,7.9,2,px,4,38,bridgeConcrete);
  targets[p.kit.id]={point:[18000,-1000],distance:340,elevation:.8,name:p.kit.name,status:'Detached artistic engineering kit: 3.66 m / 76 mm half-cosine hump, 6 m / 100 mm example, planted roundabout island, generic channel and grade-separated flyover. Not mapped placements, legal traffic layouts or new drive physics. Named Thika river geometry and current flyover plans remain pending.',url:p.pending[0].url};
  targets['hump-kit']={...targets[p.kit.id],point:[18000,-1065],distance:24,elevation:.28,name:'UNPLACED · 76 mm speed hump detail'};
  tag('UNPLACED ENGINEERING KIT · NOT NAIROBI MAP GEOMETRY',18000,8,-1120,170,layers.expansionLabels);
  return {targets,audit,treePositions,constructedRoads:constructed.length,withheldRoads:newRoads.length-constructed.length,sourceRoads:newRoads.length,artisticReferences:audit.filter(a=>a.status==='artistic-area-reference').length,parkSource:park.sourceId,runwaySource:rw.source,kit:{mapPlacement:false,humps:[{lengthM:3.66,heightM:.076},{lengthM:6,heightM:.1}]},pending:p.pending};
 }
 const api={create,inside};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCorridorLandscape=api;
})(typeof globalThis!=='undefined'?globalThis:this);
