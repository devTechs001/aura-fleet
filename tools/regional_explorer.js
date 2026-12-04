/* County source review viewer; no map network, no elevation synthesis. */
'use strict';
(function(){
const $=id=>document.getElementById(id),core=AuraRegions,canvas=$('regionCanvas');
const style={boundary:['County boundary',0x88947d],roads:['Major roads',0xb56a43],streets:['Partial city streets',0x8c6d5d],railways:['Railway source parts',0x536a70],water:['Water features',0x83b8c4],protected:['Protected areas',0xa6bb91],dams:['Dams',0x8e769d],airports:['Aerodromes',0x827b68],buildings:['Building footprints',0xb8aa90],settlements:['Cities & towns',0x435b49]};
let index,doc,entry,renderer,scene,camera,group,selection,epoch=0,auto=false,picks=[],batches={},selectedFile='',loading=false;
let labels=[];
const rig=new AuraAtlas.Orbit();rig.distance=80000;rig.pitch=1.05;
let drag=null,pointers=new Map(),pinch=null,mid=null;
function msg(text){$('message').textContent=text;}
function clear(g){if(!g)return;scene.remove(g);g.traverse(o=>{o.geometry?.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});}
function resetInspector(){clear(selection);selection=null;$('featureName').textContent='Select source geometry';$('featureSource').textContent='Water polygons retain islands and holes. Railways are separate, unconnected source parts.';$('tags').replaceChildren();}
function geometry(data){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));g.computeBoundingSphere();return g;}
function addBatch(layer,features,kind,level){
 if(!features.length)return;
 let data,object;const color=style[layer][1];
 if(kind==='mesh'){data=core.polygonData(THREE,features,doc.originLatLon);const g=geometry(data);g.computeVertexNormals();object=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide,roughness:1,transparent:true,opacity:layer==='protected'?.45:.92,depthWrite:layer!=='protected'}));}
 else if(kind==='points'){
  data={positions:[],owners:[]};features.forEach((f,i)=>{if(f.geometry.type==='Point'){const p=core.project(f.geometry.coordinates,doc.originLatLon);data.positions.push(p[0],0,-p[1]);data.owners.push(i);}});
  object=new THREE.Points(geometry(data),new THREE.PointsMaterial({color,size:layer==='settlements'?6:5,sizeAttenuation:false}));
 }else{data=core.lineData(features,doc.originLatLon);object=new THREE.LineSegments(geometry(data),new THREE.LineBasicMaterial({color}));}
 object.position.y=level;object.userData={layer,features,owners:data.owners,kind};group.add(object);picks.push(object);(batches[layer]??=[]).push(object);
 object.visible=$('layer-'+layer).checked;return object;
}
function addBuildings(features){
 if(!features.length)return;
 const positions=[],owners=[],mat=new THREE.MeshStandardMaterial({color:style.buildings[1],roughness:1});
 for(let i=0;i<features.length;i++){
  const f=features[i],ring=f.geometry.coordinates[0].map(p=>core.project(p,doc.originLatLon));
  const mesh=AuraSourceBuildingMesh.createPrism(THREE,{footprint:ring,heightM:f.heightM,sourceId:f.sourceId,heightStatus:f.heightStatus},[0,0],mat,mat);
  mesh.updateMatrixWorld(true);const g=mesh.geometry.clone();g.applyMatrix4(mesh.matrixWorld);const flat=g.index?g.toNonIndexed():g;
  const p=flat.attributes.position.array;for(const v of p)positions.push(v);for(let n=0;n<p.length/9;n++)owners.push(i);
  if(flat!==g)flat.dispose();g.dispose();mesh.geometry.dispose();
 }
 const g=geometry({positions});g.computeVertexNormals();const object=new THREE.Mesh(g,mat);object.userData={layer:'buildings',features,owners,kind:'mesh'};group.add(object);picks.push(object);batches.buildings=[object];object.visible=$('layer-buildings').checked;
}
function list(){
 if(!index)return;const matches=core.search(index,$('search').value);$('matches').textContent=`${matches.length} results · ${index.counties.length} sourced counties`;$('places').replaceChildren();
 for(const [i,item] of matches.slice(0,100).entries()){
  const b=document.createElement('button');b.type='button';b.classList.toggle('active',item.county.id===entry?.id);
  const n=document.createElement('span');n.textContent=String(i+1).padStart(2,'0');const text=document.createElement('div'),name=document.createElement('b'),small=document.createElement('small');name.textContent=item.name;small.textContent=item.kind==='County'?`${item.county.settlements.length} source settlements`:`${item.county.name} · source settlement`;text.append(name,small);const arrow=document.createElement('span');arrow.textContent='↗';b.append(n,text,arrow);b.onclick=()=>load(item.county,item.lonLat,item.name);$('places').append(b);
 }
 if(!matches.length){const p=document.createElement('p');p.className='empty';p.textContent='No source name matches. Try a county name.';$('places').append(p);}
}
function fit(){if(!doc)return;const b=doc.boundsLonLat,a=core.project(b.slice(0,2),doc.originLatLon),z=core.project(b.slice(2),doc.originLatLon);rig.target=[(a[0]+z[0])/2,(a[1]+z[1])/2];rig.distance=Math.min(2000000,Math.max(2000,Math.max(z[0]-a[0],z[1]-a[1])*1.45));}
function focus(lonLat,name){if(lonLat){rig.target=core.project(lonLat,doc.originLatLon);rig.distance=15000;$('focusName').textContent=name+' / source settlement · 1:1 local metre frame';}else{fit();$('focusName').textContent='County source extent / 1:1 local metre frame';}}
async function json(url){const r=await fetch(url);if(!r.ok)throw Error('Missing regional data. Run acquisitions and build_regional_explorer.py.');const text=await r.text();if(text.length>32*1024*1024)throw Error('Source response exceeds size budget');const d=JSON.parse(text);if(d.error)throw Error(d.error);return {data:d,text};}
async function load(e,lonLat=null,name=e.name){
 const ticket=++epoch;auto=false;$('orbit').setAttribute('aria-pressed','false');resetInspector();clear(group);group=null;doc=null;picks=[];batches={};entry=e;loading=true;labels=[];$('labels').replaceChildren();list();$('countyName').textContent=e.name;$('buildingStatus').textContent='Buildings: loading coverage';$('focusName').textContent='Loading verified source cell…';msg('Loading county geometry…');
 for(const key of Object.keys(style))$('count-'+key).textContent='—';
 try{
  if(!core.validFile(e.file))throw Error('Invalid regional file name');
  const response=await json('/region-data/'+e.file);if(ticket!==epoch)return;
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(response.text));if(ticket!==epoch)return;
  const hex=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');if(hex!==e.sha256)throw Error('County payload hash mismatch');
  const d=response.data;core.validate(d);if(d.id!==e.id)throw Error('County identity mismatch');doc=d;group=new THREE.Group();scene.add(group);
  addBatch('boundary',[{name:e.name,sourceId:doc.sourceId,sourceFile:'kenya_counties_mirror.json',tags:{},geometry:doc.geometry}],'lines',8);
  addBatch('protected',doc.layers.protected,'mesh',.2);addBatch('water',doc.layers.water,'mesh',.5);addBatch('water',doc.layers.water,'lines',1);
  addBatch('roads',doc.layers.roads,'lines',3);addBatch('streets',doc.layers.streets,'lines',4);addBatch('railways',doc.layers.railways,'lines',5);
  for(const key of ['water','protected','railways','dams','airports'])addBatch(key,doc.layers[key].filter(f=>f.geometry.type==='Point'),'points',6);
  addBatch('settlements',doc.settlements,'points',9);addBuildings(doc.layers.buildings);
  for(const key of Object.keys(style))$('count-'+key).textContent=(key==='boundary'?1:key==='settlements'?doc.settlements.length:doc.layers[key].length).toLocaleString();
  $('buildingStatus').textContent=doc.layers.buildings.length?`Buildings: ${doc.layers.buildings.length.toLocaleString()} partial source prisms; heights may be inferred`:'Buildings: awaiting city footprint extract';
  for(const f of doc.settlements.slice(0,40)){const p=core.project(f.geometry.coordinates,doc.originLatLon),label=document.createElement('span');label.textContent=f.name;$('labels').append(label);labels.push({element:label,point:new THREE.Vector3(p[0],9,-p[1])});}
  focus(lonLat,name);const u=new URL(location.href);u.searchParams.set('county',e.id);history.replaceState(null,'',u);msg('Source features loaded. Flat display offsets are not elevation. No routing or rail connectivity is implied.');loading=false;
 }catch(error){if(ticket!==epoch)return;clear(group);group=null;doc=null;picks=[];batches={};loading=false;msg(error.message);$('focusName').textContent='Source cell unavailable — no fallback geometry.';}
}
function inspect(f,layer){
 resetInspector();$('featureName').textContent=f.name||f.sourceId;$('featureSource').textContent=`${style[layer][0]} · ${f.sourceId} · ${f.sourceFile}`;
 const tags={...(f.tags||{}),...(f.heightM?{heightM:f.heightM,heightStatus:f.heightStatus}:{}),geometry:f.geometry.type};for(const [key,value] of Object.entries(tags)){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=String(value);$('tags').append(dt,dd);}
 const d=core.lineData([f],doc.originLatLon);if(d.positions.length){selection=new THREE.LineSegments(geometry(d),new THREE.LineBasicMaterial({color:0xe7bb58,depthTest:false}));selection.position.y=12;selection.renderOrder=10;scene.add(selection);}
}
function pick(e){if(!doc)return;const rect=canvas.getBoundingClientRect(),mouse=new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);const ray=new THREE.Raycaster();ray.params.Line.threshold=rig.distance/Math.max(1,rect.height)*5;ray.params.Points.threshold=ray.params.Line.threshold*1.5;ray.setFromCamera(mouse,camera);const hits=ray.intersectObjects(picks.filter(o=>o.visible),false);if(!hits.length){resetInspector();return;}
 // Prefer narrow line/point features over broad water/protected fills.
 const hit=hits.find(h=>h.object.userData.kind!=='mesh')||hits[0],data=hit.object.userData;
 const i=data.kind==='mesh'?hit.faceIndex:data.kind==='points'?hit.index:Math.floor(hit.index/2),owner=data.owners[i];if(owner!==undefined)inspect(data.features[owner],data.layer);
}
function zoom(delta){rig.distance=Math.max(80,Math.min(2000000,rig.distance*Math.exp(Math.max(-1000,Math.min(1000,delta))*.001)));}
function pan(dx,dy){const s=rig.distance*1.15/Math.max(100,canvas.clientHeight),c=Math.cos(rig.yaw),n=Math.sin(rig.yaw);rig.target[0]+=(-dx*c-dy*n)*s;rig.target[1]+=(-dx*n+dy*c)*s;rig.target=rig.target.map(v=>Math.max(-2000000,Math.min(2000000,v)));}
function theme(){if(!scene)return;const t=Number($('light').value)/100;scene.background=new THREE.Color().lerpColors(new THREE.Color(0x283d45),new THREE.Color(0xe9ede3),t);scene.fog=$('haze').checked?new THREE.Fog(scene.background,rig.distance*1.1,rig.distance*4):null;scene.getObjectByName('sun').intensity=.35+t*.8;scene.getObjectByName('ambient').intensity=.55+t*.45;$('lightValue').textContent=t<.3?'Dusk':t<.6?'Soft light':'Day';}
function animate(){requestAnimationFrame(animate);if(!renderer)return;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;if(canvas.width!==Math.round(w*renderer.getPixelRatio())||canvas.height!==Math.round(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 if(auto&&!loading)rig.yaw+=.0015;const pose=rig.pose();camera.position.fromArray(pose.position);camera.lookAt(...pose.target);camera.near=Math.max(.1,rig.distance/10000);camera.far=Math.max(5000000,rig.distance*6);camera.updateProjectionMatrix();theme();renderer.render(scene,camera);const occupied=[];for(const item of labels){const p=item.point.clone().project(camera),x=(p.x+1)*w/2,y=(-p.y+1)*h/2;const show=p.z<1&&p.z>0&&x>10&&x<w-90&&y>130&&y<h-165&&!occupied.some(a=>Math.abs(a[0]-x)<90&&Math.abs(a[1]-y)<19);item.element.hidden=!show;if(show){item.element.style.left=x+'px';item.element.style.top=y+'px';occupied.push([x,y]);}}$('scale').textContent=(rig.distance/1000).toFixed(1)+' km camera';$('renderStats').textContent=renderer.info.render.calls+' draw calls · '+(doc?.pointCount||0).toLocaleString()+' context vertices';
}
for(const [key,[name,color]] of Object.entries(style)){
 const label=document.createElement('label');label.className='check';const input=document.createElement('input');input.type='checkbox';input.id='layer-'+key;input.checked=true;input.onchange=()=>{for(const b of batches[key]||[])b.visible=input.checked;if(selection)resetInspector();};const swatch=document.createElement('span');swatch.className='swatch';swatch.style.background='#'+color.toString(16).padStart(6,'0');const text=document.createElement('span');text.textContent=name;const count=document.createElement('span');count.className='layer-count';count.id='count-'+key;count.textContent='—';label.append(input,swatch,text,count);$('layers').append(label);
}
$('search').oninput=list;$('fit').onclick=fit;$('plan').onclick=()=>{rig.pitch=1.54;rig.yaw=0;auto=false;$('orbit').setAttribute('aria-pressed','false');};$('orbit').onclick=()=>{auto=!auto;$('orbit').setAttribute('aria-pressed',String(auto));};$('light').oninput=theme;$('haze').onchange=theme;
canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY);},{passive:false});
canvas.addEventListener('pointerdown',e=>{canvas.focus();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);auto=false;$('orbit').setAttribute('aria-pressed','false');drag=pointers.size===1?{id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,pan:e.shiftKey||e.button===2}:null;pinch=null;mid=null;});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pinch&&d)zoom(Math.log(pinch/d)*1000);if(mid)pan(m[0]-mid[0],m[1]-mid[1]);pinch=d;mid=m;return;}if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(drag.pan)pan(dx,dy);else rig.rotate(dx,dy);drag.x=e.clientX;drag.y=e.clientY;});
function end(e){if(drag&&drag.id===e.pointerId&&e.type==='pointerup'&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5)pick(e);pointers.delete(e.pointerId);drag=null;pinch=null;mid=null;}
canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
canvas.addEventListener('keydown',e=>{const actions={ArrowLeft:()=>pan(60,0),ArrowRight:()=>pan(-60,0),ArrowUp:()=>pan(0,60),ArrowDown:()=>pan(0,-60),'+':()=>zoom(-160),'=':()=>zoom(-160),'-':()=>zoom(160),f:fit,F:fit};if(actions[e.key]){e.preventDefault();actions[e.key]();}});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;msg('WebGL context lost. Reload to restore the source view.');});
(async()=>{try{if(typeof THREE==='undefined')throw Error('Local Three.js unavailable');renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(48,1,.5,5000000);const ambient=new THREE.HemisphereLight(0xffffff,0x66705e,1);ambient.name='ambient';scene.add(ambient);const sun=new THREE.DirectionalLight(0xffecd5,1);sun.name='sun';sun.position.set(-50000,90000,20000);scene.add(sun);animate();index=(await json('/region-data/index.json')).data;if(index.type!=='kenya-regional-explorer'||index.counties.length!==47)throw Error('Regional catalog invalid');$('sourcePins').textContent=index.sources.map(s=>s.manifest.split('/').at(-1)+' · '+s.commit.slice(0,10)).join(' / ');list();const id=new URL(location.href).searchParams.get('county')||'nakuru';await load(index.counties.find(c=>c.id===id)||index.counties[0]);}catch(e){msg('Explorer unavailable: '+e.message);}})();
})();
