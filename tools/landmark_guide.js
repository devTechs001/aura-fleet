/* Source-backed orientation overlays, never physical buildings or routes. */
(function(root){
 'use strict';
 const J=typeof module!=='undefined'&&module.exports?require('./thika_junctions'):root.AuraThikaJunctions;
 const M=typeof module!=='undefined'&&module.exports?require('./thika_mwiki'):root.AuraThikaMwiki;
 const expected=[['wilson','Wilson Airport','way/305663625','airports'],['rongai','Ongata Rongai','node/44931662','towns'],['kiserian','Kiserian','node/44989849','towns'],['ngong','Ngong','node/44924787','towns'],['national-park','Nairobi National Park','relation/21601065','park']];
 const shas={airports:'bdca3fd6922103cd9ff205b2ec7d77800324a1c68e9b771b22c1510f4962f7bc',towns:'d3e2255c4d883acb612855665a32453b8cc093d915d026b3fd20a9c743a50804',park:'0ad4768393453b257f7b7a20ed9730820d58d3812c4280698c70e684726f396a',runways:'a0d5a133724eac1b111995bb6c0e9aa7d67f93db4c11f85db1fea14d208390e0'};
 function coordinate(c){return Array.isArray(c)&&c.length===2&&c.every(Number.isFinite)&&c[0]>36.60&&c[0]<37.1&&c[1]>-1.51&&c[1]<-1.30;}
 function validate(p,frame){
  if(p?.schemaVersion!==1||p.id!=='southern-landmark-guide-24'||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||p.physicalConstruction!==false||p.overlayDefault!==false||p.nearbyLimitM!==15000||p.landmarks?.length!==5||p.wilsonRunwayRows?.length!==2||typeof p.policy!=='string'||!p.policy.startsWith('SOURCE CONTEXT / NOT NAVIGATION:')||frame?.referenceLat!==-1.3064||frame.referenceLon!==36.8255||frame.axes!=='metres east/north; renderer x/up/-north')throw Error('Invalid bounded landmark-reference guide');
  for(const [key,sha]of Object.entries(shas))if(p.sources?.[key]?.sha256!==sha||typeof p.sources[key].url!=='string'||!p.sources[key].url.startsWith('https://github.com/'))throw Error('Unrecognized landmark source metadata');
  for(const [index,e]of expected.entries()){
   const r=p.landmarks[index],f=r?.feature;if(r?.id!==e[0]||r.sourceKey!==e[3]||f?.type!=='Feature'||f.properties?.name!==e[1]||f.properties.osm_id!==e[2])throw Error('Wrong landmark identity or source');
   if(index<4){if(f.geometry?.type!=='Point'||!coordinate(f.geometry.coordinates))throw Error('Invalid published landmark point');}
   else{const rings=f.geometry?.coordinates;if(f.geometry?.type!=='Polygon'||rings?.length!==1||!Array.isArray(rings[0])||rings[0].length<4||rings[0].length>512||rings[0].some(c=>!coordinate(c))||JSON.stringify(rings[0][0])!==JSON.stringify(rings[0].at(-1)))throw Error('Missing complete park reference boundary');const projected=rings[0].slice(0,-1).map(c=>J.project([c[1],c[0]],frame));closestOnBoundary(projected[0],projected);}
  }
  for(const [i,r]of p.wilsonRunwayRows.entries()){
   if(r.id!==['237271','237272'][i]||r.airport_ident!=='HKNW'||r.le_ident!==['07','14'][i]||r.he_ident!==['25','32'][i]||r.closed!=='0'||r.surface!=='ASP'||!coordinate([Number(r.le_longitude_deg),Number(r.le_latitude_deg)])||!coordinate([Number(r.he_longitude_deg),Number(r.he_latitude_deg)])||Number(r.width_ft)!==[72,76][i])throw Error('Invalid bounded Wilson runway-reference row');const a=J.project([Number(r.le_latitude_deg),Number(r.le_longitude_deg)],frame),b=J.project([Number(r.he_latitude_deg),Number(r.he_longitude_deg)],frame),length=Math.hypot(a[0]-b[0],a[1]-b[1]);if(length<1000||length>2000)throw Error('Invalid Wilson reference endpoints');
  }
  return true;
 }
 function closestOnBoundary(point,polygon){if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||!Array.isArray(polygon)||polygon.length<3)throw Error('Invalid landmark boundary query');let best=null;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;if(den<.0001)throw Error('Degenerate landmark reference edge');const t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/den)),q=[a[0]+dx*t,a[1]+dy*t],distance=Math.hypot(q[0]-point[0],q[1]-point[1]);if(!best||distance<best.distanceM)best={point:q,distanceM:distance};}return best;}
 function layout(p,frame){
  validate(p,frame);const project=c=>J.project([c[1],c[0]],frame),records=p.landmarks.map((l,i)=>{const f=l.feature,boundary=i===4?f.geometry.coordinates[0].slice(0,-1).map(project):null,point=boundary?boundary.reduce((best,q)=>q[1]>best[1]?q:best,boundary[0]).slice():project(f.geometry.coordinates);if(boundary)closestOnBoundary(point,boundary);return {id:l.id,name:f.properties.name,sourceId:f.properties.osm_id,kind:i===0?'published-aerodrome-point':i===4?'retained-park-boundary':'published-town-point',point,boundary,sourceFeature:f,url:p.sources[l.sourceKey].url,targetId:'landmark-'+l.id};});
  const runways=p.wilsonRunwayRows.map(r=>({id:r.id,name:r.le_ident+' / '+r.he_ident,sourceRow:r,points:[[Number(r.le_longitude_deg),Number(r.le_latitude_deg)],[Number(r.he_longitude_deg),Number(r.he_latitude_deg)]].map(project),widthM:Number(r.width_ft)*.3048}));
  function nearest(worldPoint){if(!Array.isArray(worldPoint)||worldPoint.length!==2||!worldPoint.every(Number.isFinite))throw Error('Invalid landmark query point');const q=[worldPoint[0],-worldPoint[1]];return records.map(r=>{const match=r.boundary?closestOnBoundary(q,r.boundary):{point:r.point,distanceM:Math.hypot(q[0]-r.point[0],q[1]-r.point[1])};return {id:r.id,name:r.name,targetId:r.targetId,kind:r.kind,distanceM:match.distanceM,referencePoint:match.point.slice(),distanceKind:r.boundary?'straight-line to retained boundary':'straight-line to published point'};}).filter(r=>r.distanceM<=p.nearbyLimitM).sort((a,b)=>a.distanceM-b.distanceM||a.id.localeCompare(b.id)).slice(0,3);}
  return {records,runways,nearest,mapPlacement:false,navigationReady:false,collision:false,physicalConstruction:false,overlayDefault:false,nearbyLimitM:p.nearbyLimitM,policy:p.policy};
 }
 function create(T,p,{frame,layers,remember,tag}){
  const guide=layout(p,frame),targets={},material=remember(new T.LineBasicMaterial({color:0x74d0c0,transparent:true,opacity:.8,depthTest:false,depthWrite:false}));
  layers.landmarkGuide.visible=false;
  function line(points,closed=false){const v=points.map(q=>new T.Vector3(q[0],2,-q[1]));if(closed)v.push(v[0].clone());const geometry=new T.BufferGeometry().setFromPoints(v),mesh=new T.Line(geometry,material);mesh.renderOrder=5;mesh.userData={kind:'nonphysical-source-reference',collision:false};layers.landmarkGuide.add(mesh);}
  for(const r of guide.records){const c=r.point;line(Array.from({length:32},(_,i)=>[c[0]+18*Math.cos(i/32*Math.PI*2),c[1]+18*Math.sin(i/32*Math.PI*2)]),true);line([[c[0]-25,c[1]],[c[0]+25,c[1]]]);line([[c[0],c[1]-25],[c[0],c[1]+25]]);if(r.boundary)line(r.boundary,true);tag(r.name.toUpperCase()+' · REFERENCE ONLY',c[0],10,-c[1],90,layers.landmarkGuide);
   targets[r.targetId]={point:[c[0],-c[1]],distance:r.id==='wilson'?1600:r.boundary?1100:700,elevation:.8,name:r.name+' · source landmark reference',status:p.policy+' '+(r.id==='wilson'?'Published aerodrome point and historical runway endpoint/width diagrams only. No terminal, airport boundary or entrance inferred.':r.boundary?'Retained boundary reference, NOT a park gate or entrance.':'Published town point, NOT a built town centre, urban boundary or entrance.'),url:r.url};
  }
  for(const r of guide.runways){const a=r.points[0],b=r.points[1],c=[(a[0]+b[0])/2,(a[1]+b[1])/2],length=Math.hypot(b[0]-a[0],b[1]-a[1]);line(M.rectangle(c,length,r.widthM,Math.atan2(b[1]-a[1],b[0]-a[0])),true);line(r.points);}
  return {...guide,targets};
 }
 const api={validate,layout,create,closestOnBoundary};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraLandmarkGuide=api;
})(typeof globalThis!=='undefined'?globalThis:this);
