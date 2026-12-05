/* User-authorized fiction, never an as-built highway asset. Road anchors locate
 * context only; this module must not mutate source geometry or certify parcels.
 */
(function(root){
 'use strict';
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage.js'):root.AuraCorridorFrontage;
 function bounds(ps){return [Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))];}
 function near(a,b){return a[0]<=b[2]+2&&b[0]<=a[2]+2&&a[1]<=b[3]+2&&b[1]<=a[3]+2;}
 function at(points,station){let passed=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(station<=passed+length){const t=(station-passed)/length;return {point:[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],u:[(b[0]-a[0])/length,(b[1]-a[1])/length],segment:i-1};}passed+=length;}throw Error('Concept station beyond source piece');}
 function validate(p,roads,sourceSha){
  if(p?.schemaVersion!==1||p.invented!==true||p.realWorldVerified!==false||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||p.sourceSha256!==sourceSha||p.sites?.length!==2||typeof p.policy!=='string'||!p.policy.length||p.research?.length!==4)throw Error('Invalid fictional Thika concepts');
  const seen=new Set();for(const s of p.sites){if(!['thika-concept-hub','thika-concept-green'].includes(s.id)||seen.has(s.id)||!['mobility-hub','green-pocket'].includes(s.kind)||s.lengthM!==120||s.depthM!==40||!Number.isFinite(s.stationM)||s.stationM<70||s.stationM>4000||![-1,1].includes(s.side)||!Array.isArray(s.offsetsM)||s.offsetsM.length!==2||s.offsetsM.some(v=>!Number.isFinite(v)||v<60||v>100)||!/^#[a-f0-9]{6}$/i.test(s.colour))throw Error('Invalid bounded concept site');seen.add(s.id);
   const rs=roads.filter(r=>r.sourceId===s.sourceId);if(rs.length!==1||rs[0].name!=='Thika Road'||!Array.isArray(rs[0].points)||rs[0].points.length<2||rs[0].points.length>512)throw Error('Missing/ambiguous concept context road');
   const ps=rs[0].points;for(let i=0;i<ps.length;i++){if(!Array.isArray(ps[i])||ps[i].length!==2||!ps[i].every(Number.isFinite))throw Error('Invalid concept road point');if(i){const d=Math.hypot(ps[i][0]-ps[i-1][0],ps[i][1]-ps[i-1][1]);if(d<.01||d>5000)throw Error('Invalid concept road segment');}}
   at(ps,s.stationM+70);
  }return true;
 }
 function create(T,p,{roads,sourceSha,keepOut,layers,pilot,ribbon,roadProfile,cube,mat,tag}){
  validate(p,roads,sourceSha);const targets={},audit=[],obstacles=keepOut.map(o=>({...o,bounds:bounds(o.polygon)})),nightMaterials=[];
  for(const r of roads){const enhanced=pilot?.audit.find(a=>a.sourceId===r.sourceId),width=enhanced?enhanced.estimatedWidthM+2*pilot.displayEstimates.shoulderM:roadProfile(r).widthM+2*roadProfile(r).shoulderM,edges=ribbon(r.points,width);for(let i=1;i<r.points.length;i++){const q=[edges[i*2-2],edges[i*2-1],edges[i*2+1],edges[i*2]];obstacles.push({id:r.sourceId,polygon:q,bounds:bounds(q)});}}
  const concrete=mat('#aca48e'),walk=mat('#c9b88c'),asphalt=mat('#3d4541'),cycle=mat('#9e624d'),soil=mat('#6c6551'),leaf=mat('#577b50'),leafLight=mat('#718d57'),trunk=mat('#655240'),metal=mat('#40595b',.45),glass=mat('#3e717b',.4),ivory=mat('#ddd4b7'),panel=mat('#244a60',.45),rubber=mat('#242f30');
  const treeGeo=new T.SphereGeometry(1,10,6),trunkGeo=new T.CylinderGeometry(.2,.28,3,7);
  function siteGeometry(s,g){
   const accent=mat(s.colour),lamp=mat('#f0d6a2');lamp.emissive.set('#f1bd72');lamp.emissiveIntensity=.15;nightMaterials.push(lamp);
   cube(g,120,.16,40,0,.02,0,concrete);cube(g,112,.06,6,0,.14,-12,asphalt); // disconnected demonstration aisle
   for(let x=-50;x<=50;x+=9)cube(g,3,.012,.12,x,.18,-12,ivory);
   cube(g,112,.08,2.4,0,.19,-4,walk);cube(g,112,.06,2,0,.18,-.8,cycle);
   for(let x=-51;x<52;x+=8)cube(g,2,.01,.1,x,.22,-.8,ivory);
   // Planted drainage demonstration. No hydrological connection/simulation.
   cube(g,108,.04,1.2,0,.12,-7.1,soil);for(let x=-48;x<=48;x+=12){cube(g,1.4,.08,1,x,.17,-7.1,metal);for(let n=-.4;n<=.4;n+=.2)cube(g,.06,.012,.85,x+n,.22,-7.1,ivory);}
   const canopy=s.kind==='mobility-hub'?36:26;
   for(const x of [-canopy/2+2,0,canopy/2-2])for(const z of [4,10])cube(g,.25,4.4,.25,x,2.5,z,metal);
   cube(g,canopy+2,.35,9,0,4.8,7,accent);cube(g,canopy,.12,7,0,5.04,7,panel);
   for(let x=-canopy/2+2;x<canopy/2;x+=3)cube(g,.06,.025,6.8,x,5.12,7,ivory);
   cube(g,canopy,.12,.15,0,4.55,3, lamp);
   for(const x of [-11,0,11]){cube(g,6,.25,1.2,x,.65,8.6,accent);cube(g,6,.7,.15,x,1.1,9.1,metal);for(const side of [-1,1])cube(g,.15,.5,.8,x+side*2.2,.35,8.6,metal);}
   // Low planters and high shade canopies remain inside the authored footprint.
   for(const x of [-49,-35,35,49])for(const z of [13.5]){cube(g,6,.45,5,x,.4,z,soil);const t=new T.Mesh(trunkGeo,trunk);t.position.set(x,2.1,z);t.castShadow=true;g.add(t);for(const [dx,dz,scale]of [[0,0,1],[-1.5,.5,.8],[1.3,-.5,.75]]){const crown=new T.Mesh(treeGeo,dx?leafLight:leaf);crown.position.set(x+dx,5.1,z+dz);crown.scale.set(3*scale,1.5*scale,2.7*scale);crown.castShadow=true;g.add(crown);}}
   for(const x of [-52,-26,26,52]){cube(g,.2,6.7,.2,x,3.5,-17,metal);cube(g,2.3,.12,1.3,x,7,-17,panel);cube(g,1,.12,.55,x,6.4,-16.4,lamp);}
   for(const x of [-44,-41,-38,38,41,44]){for(const z of [3,4.1])cube(g,.1,.9,.1,x,.7,z,metal);cube(g,.1,.1,1.2,x,1.15,3.55,metal);}
   for(const x of [-28,28])cube(g,.8,1.1,.8,x,.7,3.6,accent);
   // Tiny pavilion is an invented design, never a named campus or real business.
   cube(g,9,3.1,5,43,1.8,7.5,accent);cube(g,7.5,2,.12,43,1.9,4.94,glass);cube(g,10,.3,6,43,3.6,7.5,ivory);
   if(s.kind==='mobility-hub'){
    const bus=new T.Group();bus.name=s.id+'-fictional-display-bus';bus.position.set(-18,0,-11.8);g.add(bus);
    cube(bus,12,2.7,2.5,0,2,0,accent);cube(bus,11,1.1,2.55,0,2.65,0,glass);cube(bus,12,.22,2.55,0,3.45,0,ivory);for(let x=-4.5;x<=4.5;x+=1.5)for(const z of [-1.29,1.29])cube(bus,.09,1.15,.04,x,2.65,z,metal);for(const x of [-4,4])for(const z of [-1.25,1.25])cube(bus,1,.85,.35,x,.65,z,rubber);
   }else{for(const x of [-19,19]){cube(g,10,.18,7,x,2.9,7,accent);for(const dx of [-4,4])for(const z of [4,10])cube(g,.2,2.8,.2,x+dx,1.6,z,metal);}}
   g.userData={invented:true,realWorldVerified:false,navigationReady:false,collision:false,kind:s.kind,featureEnvelopeLocal:[-60,-20,60,20],clearFootpathM:2.4,dimensionStatus:'authored-design-not-survey-or-compliance-certification'};
  }
  for(const s of p.sites){
   const r=roads.find(r=>r.sourceId===s.sourceId),a=at(r.points,s.stationM),u=a.u,v=[u[1],-u[0]],attempts=[];let chosen=null;
   for(const offset of s.offsetsM){const c=[a.point[0]+v[0]*offset*s.side,a.point[1]+v[1]*offset*s.side],poly=[[-60,-20],[60,-20],[60,20],[-60,20]].map(([x,z])=>[c[0]+u[0]*x+v[0]*z,c[1]+u[1]*x+v[1]*z]),b=bounds(poly),conflict=obstacles.find(o=>near(b,o.bounds)&&F.polygonDistance(poly,o.polygon)<2);attempts.push({offsetM:offset,conflictId:conflict?.id||null});if(!conflict){chosen={point:c,polygon:poly,offsetM:offset};break;}}
   const centre=chosen?.point||a.point,record={id:s.id,kind:s.kind,invented:true,realWorldVerified:false,sourceContextId:s.sourceId,sourceContextStationM:s.stationM,sourceContextSegment:a.segment,status:chosen?'constructed-fictional-concept':'withheld-known-display-conflict',attempts,polygon:chosen?.polygon||null,selectedOffsetM:chosen?.offsetM||null,sourceRoadShiftM:0};audit.push(record);
   if(chosen){const g=new T.Group();g.name=s.id;g.position.set(centre[0],0,-centre[1]);g.rotation.y=Math.atan2(u[1],u[0]);layers.thikaConcept.add(g);siteGeometry(s,g);obstacles.push({id:s.id,polygon:chosen.polygon,bounds:bounds(chosen.polygon)});tag((s.kind==='mobility-hub'?'CONCEPT A':'CONCEPT B')+' · INVENTED / NOT AS-BUILT',centre[0]+u[0]*80,8,-centre[1]-u[1]*80,88,layers.thikaConceptLabels);}
   targets[s.id]={point:[centre[0],-centre[1]],distance:190,elevation:.75,name:s.name+' · FICTIONAL',status:p.policy+' '+(chosen?'Authored 120 × 40 m site at an invented '+chosen.offsetM+' m context offset; no road connector or service-road claim.':'Concept geometry withheld at known display conflicts; camera shows context only.')+' Features and all dimensions are invented; not a functioning BRT station, approved parcel, accessibility certification or drainage model.',url:'/thika-concept-research'};
  }
  // Shared unused primitives still need disposal if all sites were withheld.
  if(!audit.some(a=>a.status==='constructed-fictional-concept')){treeGeo.dispose();trunkGeo.dispose();}
  return {targets,audit,invented:true,realWorldVerified:false,constructedSites:audit.filter(a=>a.status==='constructed-fictional-concept').length,withheldSites:audit.filter(a=>a.status!=='constructed-fictional-concept').length,policy:p.policy,research:p.research,features:p.features,setNight(t){for(const m of nightMaterials)m.emissiveIntensity=.15+1.6*Math.max(0,Math.min(1,t));}};
 }
 const api={validate,create,at};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraThikaConcepts=api;
})(typeof globalThis!=='undefined'?globalThis:this);
