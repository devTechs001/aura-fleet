/* Bounded source-road construction overlays for the Mombasa city cell only. */
(function(root){
 'use strict';
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage'):root.AuraCorridorFrontage;
 const SHA='249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158',VIEW_IDS=['makupa-bridge','makupa-circus','lumumba','moi','tusks','digo','nyali-bridge','nyali-road','old-town'];
 const point=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<15000);
 const bounds=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
 const overlap=(a,b)=>a[0]<=b[2]+.4&&b[0]<=a[2]+.4&&a[1]<=b[3]+.4&&b[1]<=a[3]+.4;
 function project(c){return [(c[0]-39.668)*Math.PI/180*6371008.8*Math.cos(-4.055*Math.PI/180),(c[1]+4.055)*Math.PI/180*6371008.8];}
 function validate(p,city){
  if(p?.schemaVersion!==1||p.id!=='mombasa-construction-26'||p.city!=='mombasa'||p.sourceSha256!==SHA||p.source?.sha256!==SHA||p.source.repository!=='Verdshy12/HOOD'||p.source.commit!=='f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557'||p.source.dataLicense!=='ODbL-1.0'||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||JSON.stringify(p.originLatLon)!=='[-4.055,39.668]'||p.frame?.referenceLat!==-4.055||p.frame.referenceLon!==39.668||p.frame.earthRadiusM!==6371008.8||p.frame.axis!=='+x east, +y north'||p.frame.units!=='metres'||p.frame.scale!==1||city?.id!=='mombasa'||city.geo?.referenceLat!==-4.055||city.geo.referenceLon!==39.668||city.geo.scale!==1||city.geo.earthRadiusM!==6371008.8||city.geo.axis!=='+x east, +y north'||city.geo.units!=='metres'||city.source?.mirrorSha256!==SHA||p.roads?.length!==125||p.roadIds?.length!==125||new Set(p.roadIds).size!==125||!p.roadIds.every(Number.isSafeInteger)||JSON.stringify(p.views?.map(v=>v.id))!==JSON.stringify(VIEW_IDS)||typeof p.policy!=='string'||!p.policy.startsWith('Source-backed arterial visual construction'))throw Error('Invalid isolated Mombasa construction evidence');
  const sourceNodes=new Map(),sourceTags=new Map();for(const l of city.lanes){sourceTags.set('way/'+l.source.wayId,l.source.tags);for(const [i,id]of l.source.nodeIds.entries())sourceNodes.set(id,l.points[i]);}
  function way(r,road){
   if(!/^way\/[1-9]\d*$/.test(r.sourceId)||r.displayShiftM!==0||!Array.isArray(r.points)||r.points.length<2||r.points.length>512||r.nodeIds?.length!==r.points.length||r.sourceGeometry?.length!==r.points.length||!r.nodeIds.every(v=>Number.isSafeInteger(v)&&v>0))throw Error('Incomplete Mombasa source way');
   for(const [i,v]of r.points.entries()){
    const c=r.sourceGeometry[i];if(!point(v)||!point(c)||c[0]<39.61||c[0]>39.70||c[1]<-4.09||c[1]>-3.99||Math.hypot(...project(c).map((n,j)=>n-v[j]))>.001||i&&Math.hypot(v[0]-r.points[i-1][0],v[1]-r.points[i-1][1])<.01)throw Error('Moved/nonlocal source way');
    if(road){const s=sourceNodes.get(r.nodeIds[i]);if(!s||Math.hypot(s[0]-v[0],s[1]-v[1])>.002)throw Error('Road differs from retained city source nodes');}
   }
   if(road&&JSON.stringify(sourceTags.get(r.sourceId))!==JSON.stringify(r.tags)){
    const a=sourceTags.get(r.sourceId);if(!a||Object.keys(a).length!==Object.keys(r.tags).length||Object.keys(a).some(k=>a[k]!==r.tags[k]))throw Error('Road tags differ from city source');
   }
  }
  for(const [i,r]of p.roads.entries()){if(r.sourceId!=='way/'+p.roadIds[i]||!['trunk','primary','secondary'].includes(r.tags?.highway))throw Error('Unexpected arterial selection');way(r,true);}
  way(p.bridgeFootprint,false);const f=p.bridgeFootprint;
  if(f.sourceId!=='way/1451340418'||f.tags.man_made!=='bridge'||f.nodeIds[0]!==f.nodeIds.at(-1)||JSON.stringify(f.points[0])!==JSON.stringify(f.points.at(-1))||p.bridgeRelation?.id!==1085459||JSON.stringify(p.bridgeRelation.members)!=='[{"type":"way","role":"across","ref":26396716},{"type":"way","role":"across","ref":69250425}]')throw Error('Invalid plan-only bridge evidence');
  if(p.landmarks?.length!==4||JSON.stringify(p.landmarks.map(n=>n.sourceId))!==JSON.stringify([1131445602,8280330717,11521427810,10243346427].map(id=>'node/'+id)))throw Error('Invalid source landmark points');
  for(const n of p.landmarks)if(![n.lon,n.lat].every(Number.isFinite)||!point(n.point)||Math.hypot(...project([n.lon,n.lat]).map((v,i)=>v-n.point[i]))>.001||!['Mombasa Tusks','Old Town'].includes(n.tags?.name))throw Error('Moved landmark reference');
  for(const v of p.views)if(!Number.isFinite(v.distanceM)||v.distanceM<100||v.distanceM>2000||(!v.roadIds?.length&&!v.nodeIds?.length)||(v.roadIds||[]).some(id=>!p.roadIds.includes(id))||(v.nodeIds||[]).some(id=>!p.landmarks.some(n=>n.sourceId==='node/'+id)))throw Error('Unacquired view anchor');
  return true;
 }
 function ribbon(points,width){
  const out=[],closed=points.length>3&&points[0][0]===points.at(-1)[0]&&points[0][1]===points.at(-1)[1];for(let i=0;i<points.length;i++){const seam=closed&&(i===0||i===points.length-1),a=seam?points.at(-2):points[Math.max(0,i-1)],b=seam?points[1]:points[Math.min(points.length-1,i+1)],p=points[i],dx=b[0]-a[0],dn=b[1]-a[1],l=Math.hypot(dx,dn);if(l<.01){ // Closed source rings use the adjacent nonduplicate vertices at their seam.
    const c=i===0?points.at(-2):points[1],d=i===0?points[1]:points.at(-2),len=Math.hypot(d[0]-c[0],d[1]-c[1]);if(len<.01)throw Error('Degenerate ribbon');for(const side of [-1,1])out.push([p[0]-(d[1]-c[1])/len*side*width/2,p[1]+(d[0]-c[0])/len*side*width/2]);
   }else for(const side of [-1,1])out.push([p[0]-dn/l*side*width/2,p[1]+dx/l*side*width/2]);}return out;
 }
 function profile(r){const t=r.tags,n=Number(t.lanes),width=Number(t.width),tagged=typeof t.width==='string'&&width>=3&&width<=24;return {widthM:tagged?width:Number.isInteger(n)&&n>=1&&n<=6?Math.min(18,n*3.2):t.highway==='trunk'?8:t.highway==='primary'?7:6,widthStatus:tagged?'source-width-tag-unverified':'estimated-cross-section-not-surveyed',sourceLaneCount:t.lanes||null,displayTopM:.12,shoulderM:.4,deckHeightM:null};}
 function layout(p,city){
  validate(p,city);const buildings=city.buildings.map(b=>({...b,bounds:bounds(b.footprint)})),audit=[],pavement=[],traces=[];
  const cells=new Map();for(const b of buildings)for(let x=Math.floor(b.bounds[0]/250);x<=Math.floor(b.bounds[2]/250);x++)for(let n=Math.floor(b.bounds[1]/250);n<=Math.floor(b.bounds[3]/250);n++){const key=x+':'+n;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(b);}
  function conflict(poly){const bb=bounds(poly),seen=new Set();for(let x=Math.floor((bb[0]-.4)/250);x<=Math.floor((bb[2]+.4)/250);x++)for(let n=Math.floor((bb[1]-.4)/250);n<=Math.floor((bb[3]+.4)/250);n++)for(const b of cells.get(x+':'+n)||[]){if(seen.has(b))continue;seen.add(b);if(overlap(bb,b.bounds)&&F.polygonDistance(poly,b.footprint)<.4)return b;}return null;}
  for(const r of p.roads){const pr=profile(r),t=r.tags,grade=t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||t.layer&&t.layer!=='0',restricted=['no','private'].includes(t.access)||['no','private'].includes(t.motor_vehicle),e=ribbon(r.points,pr.widthM+pr.shoulderM*2),quads=r.points.slice(1).map((_,i)=>[e[i*2],e[i*2+1],e[i*2+3],e[i*2+2]]),c=grade||restricted?null:quads.map(conflict).find(Boolean),status=grade?'reference-only-grade-unresolved':restricted?'reference-only-access-unreviewed':c?'withheld-building-envelope-conflict':'constructed-source-alignment';
   audit.push({sourceId:r.sourceId,name:t.name||'Unnamed arterial',status,conflictId:c?.sourceId||null,displayShiftM:0,...pr});if(status==='constructed-source-alignment')pavement.push(r);else traces.push(r);
  }
  const targets=p.views.map(v=>{const points=(v.roadIds||[]).flatMap(id=>p.roads.find(r=>r.sourceId==='way/'+id).points).concat((v.nodeIds||[]).map(id=>p.landmarks.find(n=>n.sourceId==='node/'+id).point)),bb=bounds(points);return {...v,point:[(bb[0]+bb[2])/2,(bb[1]+bb[3])/2],status:p.policy+' View: '+v.name+'. '+(v.nodeIds?'Published source points only; no landmark mesh, boundary or entrance inferred.':'Complete source pieces retained; displayed crossings do not establish legal turns or deck levels.')};});
  return {audit,pavement,traces,targets,sourceRoads:p.roads.length,collision:false,navigationReady:false,mapPlacement:false,bridgeDecks:0,newSourceConnections:0};
 }
 function create(T,p,city){
  const result=layout(p,city),group=new T.Group(),layers={pavement:new T.Group(),references:new T.Group()},materials=[];group.add(layers.pavement,layers.references);
  function material(color){const m=new T.MeshStandardMaterial({color,roughness:.95,side:T.DoubleSide});materials.push(m);return m;}
  const asphalt=material('#34474b'),shoulder=material('#5e6b68'),paint=material('#cecfb4'),gold=new T.LineBasicMaterial({color:0xe0b477});materials.push(gold);
  function surface(r,w,y,m){const e=ribbon(r.points,w),v=[],indices=[];for(const a of e)v.push(a[0],y,-a[1]);for(let i=0;i<r.points.length-1;i++){const j=i*2;indices.push(j,j+2,j+1,j+1,j+2,j+3);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(indices);g.computeVertexNormals();const mesh=new T.Mesh(g,m);mesh.userData={sourceId:r.sourceId,kind:'estimated-arterial-cross-section'};layers.pavement.add(mesh);}
  for(const r of result.pavement){const q=profile(r);surface(r,q.widthM+.8,.09,shoulder);surface(r,q.widthM,.12,paint);surface(r,q.widthM-.18,.14,asphalt);}
  for(const r of result.traces.concat([p.bridgeFootprint])){const g=new T.BufferGeometry().setFromPoints(r.points.map(v=>new T.Vector3(v[0],.8,-v[1]))),line=new T.Line(g,gold);line.userData={sourceId:r.sourceId,kind:'nonphysical-plan-reference'};layers.references.add(line);}
  for(const n of p.landmarks){const [x,y]=n.point,g=new T.BufferGeometry().setFromPoints([new T.Vector3(x-3,1,-y),new T.Vector3(x+3,1,-y),new T.Vector3(x,1,-y),new T.Vector3(x,1,-y-3),new T.Vector3(x,1,-y+3)]);layers.references.add(new T.Line(g,gold));}
  layers.references.visible=false;group.userData={mapPlacement:false,collision:false,navigationReady:false};let disposed=false;
  function dispose(){if(disposed)return;disposed=true;group.traverse(o=>o.geometry?.dispose());materials.forEach(m=>m.dispose());group.removeFromParent();}
  return {group,layers,result,dispose};
 }
 const api={validate,layout,create,profile,ribbon,project};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraMombasaConstruction=api;
})(typeof globalThis!=='undefined'?globalThis:this);
