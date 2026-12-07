/* Nairobi35: source-shaped illustrative road/path finish; not engineering or access approval. */
(function(root){
 'use strict';
 const node=typeof module!=='undefined'&&module.exports,S=node?require('./mombasa_links'):root.AuraMombasaLinks,W=node?require('./mombasa_roadwork'):root.AuraMombasaRoadwork,L=node?require('./mombasa_local'):root.AuraMombasaLocal,F=node?require('./corridor_frontage'):root.AuraCorridorFrontage,R=node?require('./road_surface'):root.AuraRoadSurface;
 const SHA='7343dd971f147d5380f63da0125e396c6a6dc4ccd75bdc05a34b8c2cbbc6a0b3',same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),point=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=5000),square=(p,r)=>[[p[0]-r,p[1]-r],[p[0]+r,p[1]-r],[p[0]+r,p[1]+r],[p[0]-r,p[1]+r]],edge=(a,b)=>[a,b].sort((a,b)=>a-b).join(':');
 function simplePolygon(p){
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  if(p.length<3||Math.abs(S.area(p))<.01||p.some((a,i)=>Math.hypot(a[0]-p[(i+1)%p.length][0],a[1]-p[(i+1)%p.length][1])<.01))return false;
  for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){if(j===i+1||i===0&&j===p.length-1)continue;const a=p[i],b=p[(i+1)%p.length],c=p[j],d=p[(j+1)%p.length];if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0||Math.min(L.segmentDistance(a,c,d),L.segmentDistance(b,c,d),L.segmentDistance(c,a,b),L.segmentDistance(d,a,b))<1e-7)return false;}return true;
 }
 async function verifyIntegrity(p){
  const stable=v=>v&&typeof v==='object'?Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}':JSON.stringify(v);
  const cryptoApi=node?require('node:crypto').webcrypto:root.crypto;
  if(!cryptoApi?.subtle||!/^[a-f0-9]{64}$/.test(p?.evidenceSha256||''))throw Error('Missing optional evidence integrity');
  const bytes=new TextEncoder().encode(stable(['roads','paths','lamps','trees','drainageReferences','waterGuards','waterReferences'].map(k=>p[k]))),hash=await cryptoApi.subtle.digest('SHA-256',bytes),actual=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  if(actual!==p.evidenceSha256)throw Error('Nairobi optional evidence integrity mismatch');return true;
 }
 function profile(tags,walking=false){
  const known={asphalt:'asphalt',concrete:'concrete',paving_stones:'sett',sett:'sett',cobblestone:'sett',gravel:'gravel',fine_gravel:'gravel',dirt:'dirt',earth:'dirt',ground:'dirt',sand:'sand'};
  return {widthM:tags.width==null?(walking?1.8:tags.highway==='trunk'?7:6):Number(tags.width),material:known[tags.surface]||'unknown',surfaceStatus:tags.surface?'source-tag-unverified':'unknown-artistic-fallback',shoulderM:walking?.15:.4};
 }
 function policy(r,walking=false){const t=r.tags,q=profile(t,walking);
  if(t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||t.layer&&t.layer!=='0'||t.level&&t.level!=='0'||t.incline&&!['no','0','0%'].includes(t.incline)||t.ford&&t.ford!=='no'||r.gradeContextSourceIds?.length)return 'reference-grade-unresolved';
  if(Object.entries(t).some(([k,v])=>k.includes(':conditional')||['access','vehicle','motor_vehicle','motorcar','foot','bicycle','hgv','bus','psv'].includes(k.split(':')[0])&&!['yes','permissive','designated'].includes(v)))return 'reference-access-unreviewed';
  if(!walking&&['service','construction','proposed','motorway','motorway_link'].includes(t.highway))return 'reference-service-or-major-road-review';
  if(walking&&t.highway==='steps')return 'reference-steps-not-a-flat-path';
  if(t.natural==='water'||t.water)return 'reference-ambiguous-water-tag';
  if(t.area==='yes')return 'reference-area-not-a-strip';
  if(r.nodeIds[0]===r.nodeIds.at(-1))return 'reference-closed-source';
  if(!Number.isFinite(q.widthM)||q.widthM<(walking?.8:3)||q.widthM>(walking?3:11.2))return 'reference-width-review';return null;
 }
 function validate(p,city){
  if(typeof S?.openStrip!=='function'||typeof W?.createGuard!=='function'||typeof R?.createMaterial!=='function')throw Error('Missing road-finish dependency');
  if(p?.schemaVersion!==1||p.id!=='nairobi-roadwork-35'||p.city!=='nairobi'||p.sourceSha256!==SHA||p.source?.sha256!==SHA||!p.policy?.startsWith('SOURCE-BOUND NAIROBI ROAD FINISH:')||['navigationReady','collision','publicAccessVerified','newDrainGeometry','newFlyoverDecks'].some(k=>p[k]!==false)||city?.id!=='nairobi'||city.source?.mirrorSha256!==SHA||!same(p.frame,city.geo)||p.frame.referenceLat!==-1.286389||p.frame.referenceLon!==36.817223||p.frame.earthRadiusM!==6371008.8||p.frame.units!=='metres'||p.frame.scale!==1||p.frame.axis!=='+x east, +y north')throw Error('Invalid Nairobi source/frame/policy');
  for(const [key,max]of [['roads',1500],['paths',500],['lamps',100],['trees',400],['drainageReferences',500],['waterGuards',100],['waterReferences',100]])if(!Array.isArray(p[key])||p[key].length>max)throw Error('Invalid evidence budget');
  const ids=new Set();for(const r of [...p.roads,...p.paths,...p.drainageReferences]){
   if(!/^way\/\d+$/.test(r.sourceId)||ids.has(r.sourceId)||!r.tags||!Array.isArray(r.nodeIds)||r.nodeIds.some(n=>!Number.isSafeInteger(n)||n<=0)||r.points?.length!==r.nodeIds.length||r.points.length<2||r.points.length>256||r.points.some(p=>!point(p))||r.sourceGeometry?.length!==r.points.length||r.sourceGeometry.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)))||r.displayShiftM!==0||!Array.isArray(r.gradeContextSourceIds))throw Error('Invalid original source way');ids.add(r.sourceId);
   for(let i=0;i<r.points.length;i++){const [lon,lat]=r.sourceGeometry[i],xy=[(lon-p.frame.referenceLon)*Math.PI/180*p.frame.earthRadiusM*Math.cos(p.frame.referenceLat*Math.PI/180),(lat-p.frame.referenceLat)*Math.PI/180*p.frame.earthRadiusM];if(xy.some((v,k)=>Math.abs(v-r.points[i][k])>.00051))throw Error('Moved source coordinate');}
  }
  for(const r of [...p.waterGuards,...p.waterReferences])if(!/^way\/\d+$/.test(r.sourceId)||!Array.isArray(r.points)||r.points.length<2||r.points.length>256||r.points.some(v=>!point(v))||!Array.isArray(r.nodeIds)||r.nodeIds.length!==r.points.length||!(r.tags?.natural==='water'||r.tags?.water))throw Error('Invalid water evidence');
  for(const r of p.waterGuards)if(r.nodeIds[0]!==r.nodeIds.at(-1)||!same(r.points[0],r.points.at(-1))||!simplePolygon(r.points.slice(0,-1)))throw Error('Invalid complete water guard');
  for(const r of p.paths)if(!['footway','path','pedestrian','steps'].includes(r.tags.highway))throw Error('Invalid walking evidence');
  const roads=new Map(p.roads.map(r=>[Number(r.sourceId.slice(4)),r])),coverage=new Map();
  for(const lane of city.lanes){const r=roads.get(lane.source.wayId);if(!r||!same(r.tags,lane.source.tags))throw Error('Road/canonical city tags differ');if(!coverage.has(r))coverage.set(r,new Set());
   for(let i=0;i<lane.points.length;i++){const j=r.nodeIds.indexOf(lane.source.nodeIds[i]);if(j<0||!same(r.points[j],lane.points[i]))throw Error('Road/canonical city coordinates differ');if(i){const prev=lane.source.nodeIds[i-1],current=lane.source.nodeIds[i];if(!r.nodeIds.slice(1).some((n,k)=>edge(r.nodeIds[k],n)===edge(prev,current)))throw Error('Invented source edge');coverage.get(r).add(edge(prev,current));}}
  }
  if(coverage.size!==p.roads.length||p.roads.some(r=>r.nodeIds.slice(1).some((n,i)=>!coverage.get(r).has(edge(r.nodeIds[i],n)))))throw Error('Incomplete canonical road partition');
  const nodeIds=new Set();for(const lamp of p.lamps){if(!/^node\/\d+$/.test(lamp.sourceId)||nodeIds.has(lamp.sourceId)||!point(lamp.point)||lamp.tags?.highway!=='street_lamp'||lamp.heightM!==6||lamp.heightStatus!=='artistic-default-not-surveyed'||lamp.displayShiftM!==0||lamp.sourceGeometry?.length!==2)throw Error('Invalid mapped lamp');nodeIds.add(lamp.sourceId);const [lon,lat]=lamp.sourceGeometry,xy=[(lon-p.frame.referenceLon)*Math.PI/180*p.frame.earthRadiusM*Math.cos(p.frame.referenceLat*Math.PI/180),(lat-p.frame.referenceLat)*Math.PI/180*p.frame.earthRadiusM];if(xy.some((v,k)=>!Number.isFinite(v)||Math.abs(v-lamp.point[k])>.00051))throw Error('Moved lamp');}
  for(const t of p.trees)if(!/^node\/\d+$/.test(t.sourceId)||!point(t.position)||!Number.isFinite(t.heightM)||t.heightM<1||t.heightM>30)throw Error('Invalid fixed tree guard');
  if(!same(p.views?.map(v=>v.id),['cbd','kenyatta','east','pathways','lighting'])||p.views.some(v=>!point(v.point)||!Number.isFinite(v.distanceM)||v.distanceM<100||v.distanceM>5000))throw Error('Invalid source views');return true;
 }
 function layout(p,city){
  validate(p,city);
  const obstacles=city.buildings.map(b=>({id:b.sourceId,kind:'building',poly:b.footprint,gap:.4})).concat(p.trees.map(t=>({id:t.sourceId,kind:'palm',poly:square(t.position,t.heightM*.36+.15),gap:.4})),p.waterGuards.map(r=>({id:r.sourceId,kind:'water',poly:r.points.slice(0,-1),gap:.4}))),guard=W.createGuard(obstacles),roads=[],paths=[],references=[],audit=[];
  for(const [list,walking]of [[p.roads,false],[p.paths,true]])for(const r of list){const q=profile(r.tags,walking);let status=policy(r,walking),strip=null,body=null,warning=null,conflicts=[];
   if(!status)try{strip=S.openStrip(r.points,q.widthM+2*q.shoulderM);body=S.openStrip(r.points,q.widthM);for(let i=0;i<body.quads.length;i++)for(const v of body.quads[i])if(!L.inside(v,strip.quads[i])&&!strip.quads[i].some((a,j)=>L.segmentDistance(v,a,strip.quads[i][(j+1)%4])<1e-7))throw Error('Body outside envelope');conflicts=guard(strip);status=conflicts.length?'withheld-known-obstacle':'constructed-source-strip';}catch(e){status='withheld-strip-geometry';warning=e.message;strip=body=null;}
   const lengthM=r.points.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-r.points[i][0],b[1]-r.points[i][1]),0),row={sourceId:r.sourceId,name:r.tags.name||r.sourceId,kind:walking?'path':'road',status,warning,conflicts,...q,lengthM,sourceVertices:r.points.length,displayShiftM:0,publicAccessVerified:false};audit.push(row);
   if(status==='constructed-source-strip')(walking?paths:roads).push({...r,...row,strip,body});else references.push({...r,...row});
  }
  const lamps=[],lampReferences=[];
  for(const lamp of p.lamps){let reason=guard(S.openStrip([[lamp.point[0]-.2,lamp.point[1]],[lamp.point[0]+.2,lamp.point[1]]],.5)).length?'mapped-building-or-tree-conflict':null;
   for(const r of p.roads){const q=profile(r.tags);for(let i=1;i<r.points.length;i++)if(L.segmentDistance(lamp.point,r.points[i-1],r.points[i])<(Number.isFinite(q.widthM)?Math.max(3,Math.min(11.2,q.widthM))/2:3)+.4)reason=reason||'source-road-envelope-review';}
   for(const r of paths)for(let i=1;i<r.points.length;i++)if(L.segmentDistance(lamp.point,r.points[i-1],r.points[i])<r.widthM/2+.7)reason=reason||'source-path-envelope-review';
   (reason?lampReferences:lamps).push({...lamp,status:reason||'mapped-location-artistic-pole',publicAccessVerified:false});
  }
  const inspections=audit.map(row=>{const r=[...p.roads,...p.paths].find(r=>r.sourceId===row.sourceId),xs=r.points.map(p=>p[0]),ys=r.points.map(p=>p[1]);return {...row,id:row.sourceId,point:[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2],distanceM:Math.max(180,Math.min(2000,row.lengthM*1.5))};}).concat([...lamps,...lampReferences].map(l=>({...l,id:l.sourceId,name:l.sourceId,kind:'lamp',distanceM:180})));
  const summary={sourceRoads:p.roads.length,sourcePaths:p.paths.length,constructedRoads:roads.length,constructedPaths:paths.length,referenceWays:references.length,roadLengthM:roads.reduce((s,r)=>s+r.lengthM,0),pathLengthM:paths.reduce((s,r)=>s+r.lengthM,0),mappedLamps:p.lamps.length,displayedLamps:lamps.length,lampReferences:lampReferences.length,mappedDrainReferences:p.drainageReferences.length,guardTrees:p.trees.length,waterGuards:p.waterGuards.length,openWaterReferences:p.waterReferences.length,newNodes:0,newGraphConnections:0,newDrainGeometry:0,newFlyoverDecks:0};
  return {roads,paths,references,lamps,lampReferences,audit,inspections,targets:p.views,summary,navigationReady:false,collision:false};
 }
 function create(T,p,city,options={}){
  const result=layout(p,city),group=new T.Group(),layers={roads:new T.Group(),paths:new T.Group(),lamps:new T.Group(),references:new T.Group()},textures=new Set(),materials=new Set();Object.values(layers).forEach(g=>group.add(g));
  const rough=R.createRoughnessTexture(T);textures.add(rough);const cache=new Map();
  function material(key){if(cache.has(key))return cache.get(key);const spec=R.profiles[key]||R.profiles.unknown,maps={roughnessMap:rough};if(options.loadTextures&&spec.map){for(const [field,suffix]of [['map','c'],['normalMap','n']]){const tex=new T.TextureLoader().load('/environment/'+spec.map+'_'+suffix+'.jpg');tex.wrapS=tex.wrapT=T.RepeatWrapping;if(field==='map')tex.encoding=T.sRGBEncoding;maps[field]=tex;textures.add(tex);}}const m=R.createMaterial(T,key,maps);m.side=T.DoubleSide;materials.add(m);cache.set(key,m);return m;}
  const shoulder=new T.MeshStandardMaterial({color:0x827f70,roughness:1,side:T.DoubleSide});materials.add(shoulder);
  function batch(list,key,mat,y,parent){if(!list.length)return;const pos=[],uv=[],ix=[],ranges=[];for(const r of list){const s=r[key],offset=pos.length/3,start=ix.length;let distance=0;for(let i=0;i<r.points.length;i++){if(i)distance+=Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1]);for(let j=0;j<2;j++){const v=s.vertices[i*2+j];pos.push(v[0],y,-v[1]);uv.push(j*r.widthM/(R.profiles[r.material]?.tileM||1),distance/(R.profiles[r.material]?.tileM||1));}}ix.push(...s.indices.map(i=>i+offset));ranges.push({sourceId:r.sourceId,vertexStart:offset,vertexCount:s.vertices.length,indexStart:start,indexCount:ix.length-start});}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();if(key==='body')R.addEdgeAppearance(T,g);const m=new T.Mesh(g,mat);m.userData={kind:'source-road-finish',ranges,physical:false};parent.add(m);}
  for(const [list,parent]of [[result.roads,layers.roads],[result.paths,layers.paths]]){batch(list,'strip',shoulder,.22,parent);for(const key of new Set(list.map(r=>r.material)))batch(list.filter(r=>r.material===key),'body',material(key),.24,parent);}
  if(result.lamps.length){const metal=new T.MeshStandardMaterial({color:0x80878a,metalness:.55,roughness:.7}),glass=new T.MeshStandardMaterial({color:0xdde9d6,roughness:.5});materials.add(metal);materials.add(glass);for(const [g,m,y]of [[new T.CylinderGeometry(.09,.15,6,8),metal,3],[new T.SphereGeometry(.3,8,6),glass,6]]){const mesh=new T.InstancedMesh(g,m,result.lamps.length),matrix=new T.Matrix4();result.lamps.forEach((l,i)=>{matrix.makeTranslation(l.point[0],y,-l.point[1]);mesh.setMatrixAt(i,matrix);});layers.lamps.add(mesh);}}
  const coords=[];for(const r of result.references)for(let i=1;i<r.points.length;i++)for(const v of [r.points[i-1],r.points[i]])coords.push(v[0],1,-v[1]);if(coords.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(coords,3));const m=new T.LineBasicMaterial({color:0xd99a77});materials.add(m);layers.references.add(new T.LineSegments(g,m));}
  for(const lamp of result.lampReferences){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([lamp.point[0]-.6,1,-lamp.point[1],lamp.point[0]+.6,1,-lamp.point[1],lamp.point[0],1,-lamp.point[1]-.6,lamp.point[0],1,-lamp.point[1]+.6],3));const m=new T.LineBasicMaterial({color:0xe2be78});materials.add(m);layers.references.add(new T.LineSegments(g,m));}layers.references.visible=false;
  let disposed=false;return {group,layers,result,updateWetness:v=>cache.forEach(m=>R.updateMaterial(m,v)),dispose(){if(disposed)return;disposed=true;group.traverse(o=>o.geometry?.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());group.removeFromParent();}};
 }
 const api={verifyIntegrity,profile,policy,validate,layout,create};if(node)module.exports=api;else root.AuraNairobiRoadwork=api;
})(typeof globalThis!=='undefined'?globalThis:this);
