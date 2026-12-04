/* Existing AuraFleet preview's city-scale inspection mode. Not driving/routing. */
'use strict';
(function(){
const $=id=>document.getElementById(id), core=AuraAtlas;
let index=null,roads=[],byId=new Map(),selected=null,overviewGroup=null,detailGroup=null,highlightGroup=null;
let selectionEpoch=0,detailEpoch=0,autoOrbit=false,tour=null,tourStation=0,drag=null;
const cache=new Map(),pending=new Map(),cameraRig=new core.Orbit(),canvas=$('atlasCanvas');
let renderer,scene,camera,grid,buildings=new THREE.Group();
const colors={Nairobi:0x80cbb4,Kiambu:0x81abd4,Machakos:0xe5ba7c};
const roof=new THREE.MeshStandardMaterial({color:0x9eaeb6,roughness:1});
const wall=new THREE.MeshStandardMaterial({color:0x72858e,roughness:1});
function error(message){$('error').textContent=message||'';}
function countyRoads(list){return list.filter(r=>!$('county').value||r.county===$('county').value);}
function dispose(group){if(!group)return;scene.remove(group);group.traverse(o=>{o.geometry?.dispose();if(o.isLineSegments||o.isLine)o.material?.dispose();});}
function roadGroup(list,highlight=false,y=1){
  const group=new THREE.Group(),buckets=new Map();
  for(const road of list){const key=highlight?'selected':road.county;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(road);}
  for(const [key,items]of buckets){let segments=0;for(const r of items)for(const part of r.parts)segments+=part.length-1;
    const positions=new Float32Array(segments*6),owners=[];let k=0;
    for(const r of items)for(const part of r.parts)for(let i=1;i<part.length;i++){
      for(const p of [part[i-1],part[i]]){positions[k++]=p[0];positions[k++]=y;positions[k++]=-p[1];}owners.push(r.id);
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const material=new THREE.LineBasicMaterial({color:highlight?0xffe1a0:(colors[key]||0xa7bdc5),transparent:true,opacity:highlight?1:.8,depthTest:!highlight});
    const line=new THREE.LineSegments(geometry,material);line.userData.owners=owners;group.add(line);
  }
  scene.add(group);return group;
}
function redrawOverview(){dispose(overviewGroup);overviewGroup=roadGroup(countyRoads(roads));overviewGroup.visible=$('roadsLayer').checked;}
function extent(list){const b=[Infinity,Infinity,-Infinity,-Infinity];for(const r of list){b[0]=Math.min(b[0],r.bounds[0]);b[1]=Math.min(b[1],r.bounds[1]);b[2]=Math.max(b[2],r.bounds[2]);b[3]=Math.max(b[3],r.bounds[3]);}return b;}
function highlight(list,fit=false){dispose(highlightGroup);highlightGroup=roadGroup(list,true,2);if(fit&&list.length)cameraRig.fit(extent(list));}
async function json(url){const response=await fetch(url);if(!response.ok)throw Error('Cannot load '+url);if(Number(response.headers.get('Content-Length'))>32*1024*1024)throw Error('Atlas response exceeds 32 MiB');const data=await response.json();if(data.error)throw Error(data.error);return data;}
async function tile(file){
  if(!/^[a-z0-9-]+\.json$/.test(file))throw Error('Invalid tile reference');
  if(cache.has(file)){const value=cache.get(file);cache.delete(file);cache.set(file,value);return value;}
  if(pending.has(file))return pending.get(file);
  const request=(async()=>{const data=await json('/atlas-data/'+file);
    if(data.generation!==index.generation||data.type!=='atlas-detail-not-runtime-world')throw Error('Atlas generation mismatch; reload index');
    core.validateRoads(data.roads);cache.set(file,data);while(cache.size>8)cache.delete(cache.keys().next().value);return data;
  })();
  pending.set(file,request);try{return await request;}finally{pending.delete(file);}
}
function stopTour(){tour=null;$('tour').textContent='Start tour';}
function searchResults(){
  const found=core.search(roads,$('search').value,$('county').value);
  $('matchCount').textContent=`${found.length.toLocaleString()} source features match · showing first ${Math.min(30,found.length)}. No connected route inferred.`;
  $('results').replaceChildren();
  for(const r of found.slice(0,30)){const button=document.createElement('button');button.type='button';button.textContent=r.name||'Unnamed inventory road';
    const note=document.createElement('small');note.textContent=`${r.ref||'No ref'} · ${r.county} · ${r.id}`;button.append(note);button.onclick=()=>selectRoad(r);$('results').append(button);}
}
function inspect(road){
  $('selectedName').textContent=road.name||'Unnamed inventory road';
  const dl=document.createElement('dl');
  const fields={'Source feature':road.id,'County attribute':road.county,'Reference / class':`${road.ref} / ${road.class}`,
    'Source surface / condition':`${road.surface} / ${road.condition} (unverified)`,
    'Geometry length':`${(road.lengthM/1000).toFixed(3)} km, feature-part sum; NOT a legal route`,
    'Alignment':'Source XY; elevation/deck/access/turn topology unknown',
    'Display':'Centerline stroke, not physical road width',
    'Detail':road.properties?'Full source shape (local millimetre rounding)':'Overview only (25 m simplification)'};
  for(const [key,value]of Object.entries(fields)){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=value;dl.append(dt,dd);}
  $('selection').replaceChildren(dl);
  if(road.properties){const details=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre');summary.textContent='Original source attributes';pre.textContent=JSON.stringify(road.properties,null,2);details.append(summary,pre);$('selection').append(details);}
}
async function selectRoad(road){
  const epoch=++selectionEpoch;stopTour();selected=null;$('part').disabled=true;$('tour').disabled=true;
  inspect(road);highlight([road],true);$('tourStatus').textContent='Loading full source geometry before enabling a tour…';
  try{const data=await tile(road.detailFile||byId.get(road.id)?.detailFile);if(epoch!==selectionEpoch)return;
    const detail=data.roads.find(r=>r.id===road.id);if(!detail)throw Error('Feature missing from owning tile');
    selected=detail;inspect(detail);highlight([detail]);$('part').replaceChildren();
    detail.parts.forEach((part,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=`Part ${i+1} · ${part.length} source positions`;$('part').append(option);});
    $('part').disabled=false;$('tour').disabled=false;$('tourStatus').textContent='Full source part ready. Tour stops at its end; no links or legal access inferred.';
  }catch(e){if(epoch===selectionEpoch){error(e.message);$('tourStatus').textContent='Tour unavailable; never substitutes a simplified or guessed route.';}}
}
async function loadDetail(){
  if(!index)return;const epoch=++detailEpoch;const choice=core.detailCells(index.tiles,cameraRig.target);
  $('lod').textContent='Loading local source detail…';
  try{const batches=await Promise.all(choice.selected.map(t=>tile(t.file)));if(epoch!==detailEpoch)return;
    dispose(detailGroup);detailGroup=roadGroup(countyRoads(batches.flatMap(b=>b.roads)),false,1.2);
    $('lod').textContent=`${choice.selected.length} local detail cells · ${choice.points.toLocaleString()} source positions${choice.budgetLimited?' · budget-limited; not all nearby detail loaded':''}. Elsewhere: 25 m simplified overview. Cells are whole-feature ownership, not county boundaries.`;
  }catch(e){if(epoch===detailEpoch){error(e.message);$('lod').textContent='Local detail failed; overview remains simplified. Do not use it as full-resolution geometry.';}}
}
async function overlayBuildings(){
  try{const w=await json('/survey-world');const transform=core.buildingTransform(w,index.frame),source=w.environment?.sourceBuildings||[];
    if(!source.length)throw Error('No source prisms in the current simulation world');
    if(source.length>5000)throw Error('Building overlay exceeds 5,000-prism view budget');
    let accepted=0,rejected=0;
    for(const original of source){try{const sourceBuilding={...original,footprint:original.footprint.map(transform)};
      if(sourceBuilding.footprint.some(p=>p.some(n=>Math.abs(n)>200000)))throw Error('Outside atlas');
      const ring=sourceBuilding.footprint,center=ring.reduce((a,p)=>[a[0]+p[0]/ring.length,a[1]+p[1]/ring.length],[0,0]);
      buildings.add(AuraSourceBuildingMesh.createPrism(THREE,sourceBuilding,center,roof,wall));accepted++;
    }catch(_){rejected++;}}
    buildings.visible=$('buildingsLayer').checked;scene.add(buildings);
    $('buildingsStatus').textContent=`${accepted} current-world source building prisms, ${rejected} rejected. Coordinate-aligned only; source heights/epochs remain unverified. Outer-city buildings absent. Building source: ${w.geo.source?.attribution||'unrecorded'}; map date ${w.geo.source?.date||'unknown'}.`;
  }catch(e){$('buildingsStatus').textContent='No compatible source-building overlay: '+e.message+'. Start the preview with the Nairobi source draft for CBD prisms. No random buildings substituted.';}
}
function addLabel(view){
  const c=document.createElement('canvas');c.width=512;c.height=80;const ctx=c.getContext('2d');ctx.fillStyle='#112730e8';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#dbf2e8';ctx.font='28px system-ui';ctx.fillText(view.name,14,48);
  const texture=new THREE.CanvasTexture(c),sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true}));
  sprite.position.set(view.target[0],90,-view.target[1]);sprite.scale.set(2400,375,1);scene.add(sprite);
}
function initScene(){
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));renderer.setClearColor(0x0b161e);
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(50,1,1,400000);
  scene.add(new THREE.HemisphereLight(0xc6e1ef,0x263039,1.3));const sun=new THREE.DirectionalLight(0xffeed4,1);sun.position.set(-200,500,100);scene.add(sun);
  // Neutral engineering datum. No invented mountains, roads or flyover heights.
  grid=new THREE.GridHelper(200000,200,0x344952,0x1b303c);grid.position.y=-2;scene.add(grid);
  new ResizeObserver(()=>{const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();}).observe(canvas);
}
async function boot(){
  try{initScene();}catch(e){error('3D renderer unavailable: '+e.message+'. Use the source inspector or a WebGL-capable browser.');return;}
  try{index=await json('/atlas-data/index.json');
    if(index.schemaVersion!==1||index.type!=='local-evaluation-road-atlas')throw Error('No supported local atlas. Run python3 tools/build_kenya_atlas.py --fetch');
    const overview=await json('/atlas-data/'+index.overview);
    if(overview.generation!==index.generation||overview.type!=='atlas-overview-not-runtime-world')throw Error('Overview generation/schema mismatch');
    core.validateRoads(overview.roads);roads=overview.roads;byId=new Map(roads.map(r=>[r.id,r]));
    $('roadCount').textContent=roads.length.toLocaleString();$('tileCount').textContent=index.tiles.length;
    $('provenance').textContent=`${index.source.attribution}\nSnapshot: ${index.source.originalSnapshotDate||'unknown'}\nRetrieved: ${index.source.retrievedDate}\nLicense: ${index.source.license}\nSHA-256: ${index.source.sha256}\nEvaluation only; release blocked pending rights/provenance review.`;
    for(const county of Object.keys(index.summary.byCountyAttribute)){const o=document.createElement('option');o.value=o.textContent=county;$('county').append(o);}
    for(const target of index.countyTargets){const p=document.createElement('span');const count=index.summary.byCountyAttribute[target.name];p.textContent=count?`${target.name} · ${count.toLocaleString()} features · partial source`:`${target.name} · awaiting source`;$('coverage').append(p);}
    for(const limit of index.limitations){const li=document.createElement('li');li.textContent=limit;$('limits').append(li);}
    for(const view of index.views){const option=document.createElement('option');option.value=view.id;option.textContent=view.name;$('view').append(option);addLabel(view);}
    redrawOverview();cameraRig.fit(index.bounds);searchResults();overlayBuildings();
  }catch(e){error(e.message);$('empty').hidden=false;}
}
$('fit').onclick=()=>{if(index){stopTour();cameraRig.fit(index.bounds);}};
$('top').onclick=()=>{stopTour();cameraRig.pitch=1.54;cameraRig.yaw=0;};
$('orbit').onclick=()=>{autoOrbit=!autoOrbit;$('orbit').setAttribute('aria-pressed',String(autoOrbit));};
$('view').onchange=()=>{const view=index?.views.find(v=>v.id===$('view').value);if(view){stopTour();cameraRig.target=view.target.slice();cameraRig.distance=view.distanceM;cameraRig.pitch=.75;loadDetail();}};
$('county').onchange=()=>{stopTour();++selectionEpoch;selected=null;$('tour').disabled=true;$('part').disabled=true;dispose(highlightGroup);highlightGroup=null;$('selectedName').textContent='Inspect an alignment.';$('selection').replaceChildren();++detailEpoch;dispose(detailGroup);detailGroup=null;redrawOverview();searchResults();const r=countyRoads(roads);if(r.length)cameraRig.fit(extent(r));$('lod').textContent='County attribute filter changed. Load local detail at the new camera target.';};
$('search').oninput=searchResults;
$('highlight').onclick=()=>{const matches=core.search(roads,$('search').value,$('county').value);stopTour();highlight(matches,true);};
$('detail').onclick=loadDetail;
$('roadsLayer').onchange=()=>{if(overviewGroup)overviewGroup.visible=$('roadsLayer').checked;};
$('buildingsLayer').onchange=()=>buildings.visible=$('buildingsLayer').checked;
$('gridLayer').onchange=()=>{if(grid)grid.visible=$('gridLayer').checked;};
$('stop').onclick=()=>{stopTour();$('tourStatus').textContent='Tour stopped. No automatic jumps to another part.';};
$('part').onchange=stopTour;
$('tour').onclick=()=>{if(tour){stopTour();return;}if(!selected)return;try{tour=core.partTour(selected.parts[Number($('part').value)]);tourStation=0;cameraRig.distance=Math.min(cameraRig.distance,450);cameraRig.pitch=.4;$('tour').textContent='Stop tour';}catch(e){error(e.message);}};
const pointers=new Map();let pinch=null,pinchCenter=null;
canvas.addEventListener('pointerdown',e=>{canvas.focus();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===1)drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,pan:e.button===2||e.shiftKey};if(pointers.size===2){drag=null;const [a,b]=[...pointers.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);pinchCenter=[(a[0]+b[0])/2,(a[1]+b[1])/2];}stopTour();});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2){const[a,b]=[...pointers.values()],distance=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch>0)cameraRig.zoom(Math.log(pinch/Math.max(1,distance))*1000);const center=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pinchCenter)cameraRig.pan(center[0]-pinchCenter[0],center[1]-pinchCenter[1],canvas.clientHeight);pinchCenter=center;pinch=distance;return;}if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(drag.pan||e.shiftKey)cameraRig.pan(dx,dy,canvas.clientHeight);else cameraRig.rotate(dx,dy);drag.x=e.clientX;drag.y=e.clientY;});
canvas.addEventListener('pointerup',e=>{if(drag&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5&&scene){const rect=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();ray.params.Line.threshold=cameraRig.distance*.002;ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);const objects=[...(overviewGroup?.visible?overviewGroup.children:[]),...(detailGroup?.children||[])];const hit=ray.intersectObjects(objects,false)[0];const id=hit?.object.userData.owners[Math.floor(hit.index/2)];if(byId.has(id))selectRoad(byId.get(id));}pointers.delete(e.pointerId);drag=null;pinch=null;pinchCenter=null;});
for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{pointers.delete(e.pointerId);drag=null;pinch=null;pinchCenter=null;});
canvas.addEventListener('wheel',e=>{e.preventDefault();stopTour();cameraRig.zoom(e.deltaY);},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('keydown',e=>{const pan={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]};if(pan[e.key]){e.preventDefault();stopTour();cameraRig.pan(...pan[e.key],canvas.clientHeight);}if(e.key==='+'||e.key==='=')cameraRig.zoom(-150);if(e.key==='-')cameraRig.zoom(150);if(e.key.toLowerCase()==='f'&&index)cameraRig.fit(index.bounds);});
let previous=performance.now();function frame(now){const dt=Math.min(.05,(now-previous)/1000);previous=now;if(renderer&&scene){
  if(autoOrbit&&!drag)cameraRig.yaw+=dt*.12;
  if(tour){tourStation+=dt*Number($('speed').value);const p=tour.sample(tourStation);cameraRig.target=p.point;$('tourStatus').textContent=`Source part · ${Math.min(tourStation,tour.length).toFixed(0)} / ${tour.length.toFixed(0)} m`;if(p.done){stopTour();$('tourStatus').textContent='End of source part. Stopped—no gap interpolation or inferred next road.';}}
  const pose=cameraRig.pose();camera.position.set(...pose.position);camera.lookAt(...pose.target);camera.near=Math.max(.5,cameraRig.distance/10000);camera.updateProjectionMatrix();renderer.render(scene,camera);
  $('northArrow').style.transform=`rotate(${Math.atan2(Math.sin(cameraRig.yaw),Math.sin(cameraRig.pitch)*Math.cos(cameraRig.yaw))*180/Math.PI}deg)`;
  $('position').textContent=`E ${cameraRig.target[0].toFixed(0)} / N ${cameraRig.target[1].toFixed(0)} m\nOrbit ${(cameraRig.yaw*180/Math.PI%360+360)%360|0}° · Range ${(cameraRig.distance/1000).toFixed(2)} km`;
  $('renderStats').textContent=`${renderer.info.render.calls} draws · ${renderer.info.render.lines.toLocaleString()} line segments`;
}requestAnimationFrame(frame);}boot();requestAnimationFrame(frame);
})();
