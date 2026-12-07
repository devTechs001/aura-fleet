/* Original fictional building ensembles. Context lines are not parcel evidence. */
(function(root){
 'use strict';
 const M=typeof module!=='undefined'&&module.exports?require('./thika_mwiki'):root.AuraThikaMwiki;
 const C=typeof module!=='undefined'&&module.exports?require('./thika_concepts'):root.AuraThikaConcepts;
 const TYPES=['courtyard-homes','duplex-row','walkup-apartments','mixed-use','office-midrise','workshop-sheds','warehouse','construction-frame'];
 const IDS=['way/231502886','way/97815369','way/97816393','way/169041727','way/233060431'];
 const NAMES=['Courtyard homes','Duplex row','Walkup apartments','Mixed-use block','Office midrise','Workshop sheds','Warehouse','Open construction frame'];
 function validate(p,roads,sourceSha){
  if(p?.schemaVersion!==1||p.id!=='thika-building-ecosystem-22'||p.sourceSha256!=='9fe8fb27ea85e289d713f0a9bab0e089a7da4be4e5b3f70fbf7c6e23754fa037'||p.sourceSha256!==sourceSha||p.invented!==true||p.realWorldVerified!==false||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||p.maxCandidates!==160||p.stationsPerRoad!==16||p.plotWidthM!==68||p.plotDepthM!==64||p.clearanceM!==3||JSON.stringify(p.offsetsM)!=='[110,185]'||JSON.stringify(p.types)!==JSON.stringify(TYPES)||JSON.stringify(p.contextRoadIds)!==JSON.stringify(IDS)||typeof p.policy!=='string'||!p.policy.startsWith('ARTISTIC / FICTIONAL:'))throw Error('Invalid bounded fictional ecosystem plan');
  for(const id of IDS){const matches=roads.filter(r=>r.sourceId===id);if(matches.length!==1||matches[0].name!=='Thika Road'||!Array.isArray(matches[0].points)||matches[0].points.length<2||matches[0].points.length>512)throw Error('Missing or ambiguous ecosystem context road');const ps=matches[0].points;for(let i=0;i<ps.length;i++){if(!Array.isArray(ps[i])||ps[i].length!==2||!ps[i].every(Number.isFinite))throw Error('Invalid ecosystem context coordinate');if(i){const l=Math.hypot(ps[i][0]-ps[i-1][0],ps[i][1]-ps[i-1][1]);if(l<.01||l>5000)throw Error('Invalid ecosystem context edge');}}}
  return true;
 }
 function layout(p,{roads,sourceSha,keepOut=[],ribbon,roadProfile,pilot}){
  validate(p,roads,sourceSha);const obstacles=keepOut.slice(),audit=[];
  for(const r of roads)if(r.points?.length>1){const enhanced=pilot?.audit.find(a=>a.sourceId===r.sourceId),profile=roadProfile(r),width=Math.max(12,profile.widthM+2*profile.shoulderM,enhanced?enhanced.estimatedWidthM+2*pilot.displayEstimates.shoulderM:0),e=ribbon(r.points,width);for(let i=1;i<r.points.length;i++)obstacles.push({id:r.sourceId,polygon:[e[i*2-2],e[i*2-1],e[i*2+1],e[i*2]]});}
  const guard=M.blockers(obstacles);
  // Interleave typologies across all five context pieces, not just the first.
  for(const [ri,id]of IDS.entries()){
   const road=roads.find(r=>r.sourceId===id),length=road.points.slice(1).reduce((n,b,i)=>n+Math.hypot(b[0]-road.points[i][0],b[1]-road.points[i][1]),0);
   for(let station=0;station<p.stationsPerRoad;station++)for(const side of [-1,1]){
    const stationM=(station+.5)*length/p.stationsPerRoad,a=C.at(road.points,stationM),angle=Math.atan2(a.u[1],a.u[0]),index=audit.length,type=TYPES[(station+ri*3+(side===1?4:0))%TYPES.length],attempts=[];let chosen=null;
    for(const offset of p.offsetsM){const centre=[a.point[0]-a.u[1]*side*offset,a.point[1]+a.u[0]*side*offset],polygon=M.rectangle(centre,p.plotWidthM,p.plotDepthM,angle),conflict=guard.conflict(polygon,p.clearanceM);attempts.push({offsetM:offset,conflictId:conflict?.id||null});if(!conflict){chosen={centre,polygon,offsetM:offset};break;}}
    const entry={id:'fictional-thika-ensemble-'+(index+1),type,status:chosen?'constructed-fictional-ensemble':'withheld-known-envelope-conflict',sourceContextId:id,stationM,sourceSegment:a.segment,side,angle,attempts,centre:chosen?.centre||null,polygon:chosen?.polygon||null,selectedOffsetM:chosen?.offsetM||null,sourceFootprint:null,sourceRoadShiftM:0};audit.push(entry);if(chosen)guard.add({id:entry.id,polygon:entry.polygon});
   }
  }
  return {audit,policy:p.policy,invented:true,realWorldVerified:false,mapPlacement:false,collision:false,navigationReady:false,constructed:audit.filter(a=>a.polygon).length,withheld:audit.filter(a=>!a.polygon).length,types:Object.fromEntries(TYPES.map(t=>[t,audit.filter(a=>a.type===t&&a.polygon).length]))};
 }
 function create(T,p,env){return render(T,p,layout(p,env),env);}
 // Reusable rendering only; each area module validates and audits its layout first.
 function render(T,p,result,env){
  const {layers,mat,tag}=env,style=env.style||{},prefix=style.layerPrefix||'ecosystem',targetPrefix=style.targetPrefix||'ecosystem',researchUrl=style.researchUrl||'/thika-ecosystem-research',title=style.title||'Thika building ecosystem',targets={},batches=new Map(),renderBatches=[],featureAudit=[],stats={buildingVolumes:0,constructionFrames:0,trees:0,lights:0,gardenBeds:0,dryDrains:0},glass=mat('#405f65',.35),metal=mat('#566261',.45),trim=mat('#dbd1b4'),roof=mat('#596568'),earth=mat('#7b715a'),green=mat('#5f7851'),bark=mat('#6d5948'),paving=mat('#98917d'),shade=mat('#7c8e7e'),warm=mat('#e6cb8a'),colors=['#b5a17d','#ac987e','#b6b3a4','#b99a81','#8c9b97','#a79d82','#a7a69a','#999588'].map(c=>mat(c));
  warm.emissive.copy(warm.color);warm.emissiveIntensity=.12;
  function draw(site,layer,w,h,d,x,y,z,material,shape='box'){
   layer=layer.replace(/^ecosystem/,prefix);
   if(![w,h,d,x,y,z].every(Number.isFinite)||Math.min(w,h,d)<=0||Math.abs(x)+w/2>34.001||Math.abs(z)+d/2>32.001||y-h/2<-.051||y+h/2>35)throw Error('Ecosystem feature outside bounded scene envelope');
   const u=[Math.cos(site.angle),Math.sin(site.angle)],v=[-u[1],u[0]],wx=site.centre[0]+u[0]*x+v[0]*z,wz=-site.centre[1]-u[1]*x-v[1]*z,ox=Math.floor(wx/250)*250+125,oz=Math.floor(wz/250)*250+125,key=[layer,shape,material.uuid,ox,oz].join(':');let batch=batches.get(key);if(!batch){batch={layer,shape,material,ox,oz,items:[]};batches.set(key,batch);}batch.items.push({w,h,d,x:wx-ox,y,z:wz-oz,angle:site.angle});featureAudit.push({parentId:site.id,layer,shape,local:[x,y,z],size:[w,h,d]});
  }
  for(const [index,s]of result.audit.entries())if(s.polygon){
   const color=colors[TYPES.indexOf(s.type)],D=(layer,w,h,d,x,y,z,m,shape)=>draw(s,layer,w,h,d,x,y,z,m,shape),B=(w,h,d,x,z,pitched=false)=>{
    stats.buildingVolumes++;D('ecosystemBuildings',w,h,d,x,h/2+.15,z,color);D('ecosystemBuildings',w+.6,pitched?2:.28,d+.6,x,h+(pitched?1.2:.32),z,roof,pitched?'gable':'box');
    const floors=Math.max(1,Math.floor(h/3.2));for(let floor=0;floor<floors;floor++){const y=1.8+floor*3.2;if(y+1<h+.15)for(let xx=-w/2+2;xx<w/2-1;xx+=3.6)for(const side of [-1,1])D('ecosystemBuildings',1.65,1.6,.1,x+xx,y,z+side*(d/2+.06),glass);}
    for(let floor=0;floor<floors;floor++)for(const side of [-1,1])for(let zz=-d/2+2;zz<d/2-1;zz+=4)D('ecosystemBuildings',.1,1.6,1.6,x+side*(w/2+.06),1.8+floor*3.2,z+zz,glass);
    D('ecosystemBuildings',1.6,2.4,.16,x,1.35,z+d/2+.12,metal);
   };
   D('ecosystemGrounds',66,.12,62,0,.01,0,paving);
   if(s.type==='courtyard-homes'){for(const x of [-13,13])for(const z of [-9,8])B(15,4,12,x,z,true);D('ecosystemGrounds',8,.08,34,0,.12,0,shade);}
   if(s.type==='duplex-row'){for(const x of [-18,-6,6,18]){B(10,6.4,15,x,-3,true);D('ecosystemBuildings',9,.16,1.1,x,3.4,5.1,trim);}}
   if(s.type==='walkup-apartments'){B(25,12.8,22,0,-3);D('ecosystemBuildings',4,14,17,13,7.15,-3,trim);for(let y=3.4;y<13;y+=3.2){D('ecosystemBuildings',23,.18,1.5,0,y,9,trim);D('ecosystemBuildings',23,.8,.08,0,y+.5,9.7,metal);}}
   if(s.type==='mixed-use'){B(31,19.2,22,0,-3);for(const x of [-11,-5.5,0,5.5,11]){D('ecosystemBuildings',4.8,2.6,.15,x,1.5,8.2,index%2?metal:glass);D('ecosystemBuildings',5.1,.2,2,x,3,9,shade);}for(let y=6.6;y<20;y+=3.2)D('ecosystemBuildings',32,.2,.45,0,y,8.15,trim);}
   if(s.type==='office-midrise'){B(38,4,28,0,-3);B(28,24,20,0,-3);for(const x of [-13,-8,-3,3,8,13])D('ecosystemBuildings',.18,23,1,x,12.2,7.5,trim);D('ecosystemBuildings',12,.2,3,0,3.1,12.5,metal);}
   if(s.type==='workshop-sheds'){for(const x of [-18,0,18]){B(14,5.2,23,x,-3,true);D('ecosystemBuildings',8,3.7,.22,x,2.1,8.7,metal);for(let y=.6;y<3.9;y+=.4)D('ecosystemBuildings',7.8,.04,.08,x,y,8.85,trim);}}
   if(s.type==='warehouse'){B(44,8,30,0,-5,true);for(const x of [-14,0,14]){D('ecosystemBuildings',9,4,.2,x,2.3,10.2,metal);D('ecosystemGrounds',10,.3,4,x,.28,12.5,trim);}for(const x of [-18,-12,-6,0,6,12,18])D('ecosystemBuildings',.15,7.9,.3,x,4.15,10.1,trim);}
   if(s.type==='construction-frame'){
    stats.constructionFrames++;
    for(const y of [3.4,6.6,9.8,13]){D('ecosystemBuildings',28,.23,24,0,y,-3,color);for(const x of [-12,-4,4,12])for(const z of [-13,-3,7])D('ecosystemBuildings',.5,3.2,.5,x,y-1.6,z,color);}
    for(const x of [-12,12])for(const z of [-13,7])D('ecosystemBuildings',.12,1,.12,x,13.6,z,metal);for(const x of [-12,12])D('ecosystemBuildings',.08,.08,20,x,14,-3,metal);for(const x of [-8,0,8])D('ecosystemGrounds',3,1.2,2,x,.72,16,earth);
   }
   // Internal forecourt only: paint is not a connector or a real parking claim.
   for(const x of [-20,-14,-8,8,14,20])D('ecosystemGrounds',.09,.02,5,x,.09,21,trim);
   D('ecosystemGrounds',52,.05,.65,0,.11,28,earth);stats.dryDrains++;
   for(const x of [-27,27])for(const z of [-24,23]){
    D('ecosystemGrounds',4,.4,5,x,.28,z,trim);D('ecosystemGrounds',3.7,.08,4.7,x,.52,z,earth);stats.gardenBeds++;
    D('ecosystemNature',.35,3.8,.35,x,2.4,z,bark,'trunk');D('ecosystemNature',5.8,3.6,5.8,x,5,z,green,'crown');stats.trees++;
   }
   for(const x of [-25,25]){D('ecosystemFixtures',.16,6,.16,x,3.1,15,metal);D('ecosystemFixtures',1,.18,.5,x,6.1,15,warm);stats.lights++;}
   const key=targetPrefix+'-'+s.type;if(!targets[key])targets[key]={point:[s.centre[0],-s.centre[1]],distance:120,elevation:.6,angle:s.angle+Math.PI+.25,name:'Fictional '+NAMES[TYPES.indexOf(s.type)]+' · '+title,status:p.policy+' Scene envelope and all buildings/details are original designs; not acquired footprints or a real development.',url:researchUrl};
  }
  const box=new T.BoxGeometry(1,1,1),crown=new T.SphereGeometry(.5,8,6),trunk=new T.CylinderGeometry(.5,.5,1,6),gable=new T.BufferGeometry();gable.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,-.5,.5,-.5,-.5,-.5,-.5,.5,.5,-.5,.5,-.5,.5,0,.5,.5,0],3));gable.setIndex([0,1,4,1,5,4,4,5,2,5,3,2,0,2,1,1,2,3,0,4,2,1,3,5]);gable.computeVertexNormals();
  const shapes={box,crown,trunk,gable:gable.toNonIndexed()},dummy=new T.Object3D();shapes.gable.computeVertexNormals();gable.dispose();
  for(const batch of batches.values()){
   const geometry=shapes[batch.shape].clone(),bounds=new T.Box3(),unitBounds=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5)),mesh=new T.InstancedMesh(geometry,batch.material,batch.items.length);mesh.position.set(batch.ox,0,batch.oz);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=true;
   batch.items.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.angle,0);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);bounds.union(unitBounds.clone().applyMatrix4(dummy.matrix));});bounds.expandByScalar(.003);geometry.boundingBox=bounds;geometry.boundingSphere=bounds.getBoundingSphere(new T.Sphere());mesh.instanceMatrix.needsUpdate=true;mesh.userData.kind=style.kind||'fictional-thika-ecosystem';layers[batch.layer].add(mesh);renderBatches.push({layer:batch.layer,shape:batch.shape,count:mesh.count,bounds:[bounds.min.toArray(),bounds.max.toArray()]});
  }
  Object.values(shapes).forEach(g=>g.dispose());
  const first=result.audit.find(s=>s.polygon);if(first){targets[targetPrefix+'-overview']={point:[first.centre[0],-first.centre[1]],distance:650,elevation:.85,name:title+' · FICTIONAL ensembles',status:p.policy,url:researchUrl};tag(style.label||'THIKA ECOSYSTEM · FICTIONAL BUILDING VARIETY',first.centre[0]+80,12,-first.centre[1]-80,100,layers[prefix+'Labels']);}
  return {...result,targets,stats,featureAudit,renderBatches,setNight(t){warm.emissiveIntensity=.12+1.5*Math.max(0,Math.min(1,t));}};
 }
 const api={validate,layout,create,render,types:TYPES.slice()};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraThikaEcosystem=api;
})(typeof globalThis!=='undefined'?globalThis:this);
