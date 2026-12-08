import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './city_appearance.js';
import { makeDetails, disposeDetails } from './source_map_details.mjs';
import { materialKey, ROAD_MATERIALS } from './source_city_materials.mjs';

const appearance=globalThis.AuraCityAppearance,natural=appearance.natural;

// A source-geometry viewer only. No collision world, routing or inferred joins.
const errorBox=document.querySelector('#error');
function fail(error){console.error(error);errorBox.style.display='block';errorBox.textContent=`3D preview error: ${error.message}. No substitute city has been loaded.`;}
window.addEventListener('error',e=>fail(e.error||Error(e.message)));
window.addEventListener('unhandledrejection',e=>fail(e.reason));
const renderer=new THREE.WebGLRenderer({canvas:document.querySelector('#scene'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=natural.exposure;
const scene=new THREE.Scene();scene.background=new THREE.Color(natural.sky);scene.fog=new THREE.Fog(natural.sky,1800,6000);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,1,18000);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.075;controls.maxPolarAngle=Math.PI*.485;controls.minDistance=25;controls.maxDistance=6500;controls.maxTargetRadius=150000;
scene.add(new THREE.HemisphereLight(natural.hemisphere,natural.earthLight,natural.ambientIntensity));
const sun=new THREE.DirectionalLight(natural.sun,natural.sunIntensity);sun.position.set(-1800,2600,900);scene.add(sun);
const groundMaterial=noiseMaterial(natural.ground,.10);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(16000,16000),groundMaterial);ground.rotation.x=-Math.PI/2;ground.position.y=-.08;scene.add(ground);
function noiseMaterial(color,amount){const m=new THREE.MeshStandardMaterial({color,roughness:.96,metalness:0,vertexColors:color===0xffffff});m.onBeforeCompile=s=>{s.vertexShader='varying vec3 vStudyPosition;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvStudyPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');s.fragmentShader='varying vec3 vStudyPosition;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\nfloat grain=fract(sin(dot(floor(vStudyPosition.xz*9.0),vec2(12.9898,78.233)))*43758.5453);\nfloat broad=sin(vStudyPosition.x*.043)*sin(vStudyPosition.z*.037);\ndiffuseColor.rgb*=1.0+${amount.toFixed(3)}*(grain-.5)+.035*broad;`);};return m;}
// Same illustrative metric facade families as the approved natural city view.
const buildingMaterial=appearance.facadeMaterial(THREE,{city:'inland'});
const roadMaterials=Object.fromEntries(Object.entries(ROAD_MATERIALS).map(([key,p])=>[key,noiseMaterial(p.color,p.grain)]));
let detailsVisible=true,buildingFocus=null,selectionOutline=null,selectionOwner=null;
let manifest,tiles=[],loaded=new Map(),inflight=new Set(),failed=new Set(),active=0,started=false;
const earth=6371008.8;let refLat=0,refLon=0,cos=1,views=[],cellSize=1000;
function project(lat,lon){return [earth*(lon-refLon)*Math.PI/180*cos,earth*(lat-refLat)*Math.PI/180];}
function goto(lat,lon,top=false){clearBuildingFocus();const [x,y]=project(lat,lon);controls.target.set(x,0,-y);camera.position.set(x+(top?0:500),top?1600:460,-y+(top?1:650));controls.update();ground.position.set(x,-.08,-y);if(manifest)updateTiles();}
camera.position.set(500,460,650);controls.update();

function buildingColor(model){if(document.querySelector('#heightColors').checked)return model.heightStatus==='source-height-tag-unverified'?'#bdd6d0':'#d8a86b';return appearance.style(manifest.city.id,model).wall;}
function makeBuildings(tile){const positions=[],normals=[],colors=[],facades=[],heights=[],styles=[],ranges=[];let face=0;
 for(const b of tile.buildings){const shape=new THREE.Shape();b.footprint.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();let g=new THREE.ExtrudeGeometry(shape,{depth:b.heightM,bevelEnabled:false,steps:1,curveSegments:1});g.rotateX(-Math.PI/2);if(g.index){const raw=g;g=g.toNonIndexed();raw.dispose();}const p=g.attributes.position,n=g.attributes.normal;const design=appearance.style(manifest.city.id,b),wall=new THREE.Color(buildingColor(b)),roof=new THREE.Color(design.roof);for(let i=0;i<p.count;i++){positions.push(p.getX(i),p.getY(i),p.getZ(i));normals.push(n.getX(i),n.getY(i),n.getZ(i));const c=n.getY(i)>.5?roof:wall;colors.push(c.r,c.g,c.b);facades.push(...appearance.wallUV(p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getZ(i)));heights.push(b.heightM);styles.push(design.bayM,design.storeyM,design.family,design.seed);}ranges.push({start:face,end:face+p.count/3,model:b});face+=p.count/3;g.dispose();}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('facadeUV',new THREE.Float32BufferAttribute(facades,2));g.setAttribute('sourceHeight',new THREE.Float32BufferAttribute(heights,1));g.setAttribute('facadeStyle',new THREE.Float32BufferAttribute(styles,4));g.computeBoundingSphere();const mesh=new THREE.Mesh(g,buildingMaterial);mesh.userData.ranges=ranges;return mesh;}
function makeRoads(tile){const buckets={};for(const road of tile.roads){const key=materialKey(road),p=buckets[key]||(buckets[key]=[]);for(let i=1;i<road.points.length;i++){const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<1e-6)continue;const nx=-dy/len*road.widthM/2,ny=dx/len*road.widthM/2;const v=[[a[0]+nx,.03,-a[1]-ny],[a[0]-nx,.03,-a[1]+ny],[b[0]+nx,.03,-b[1]-ny],[b[0]-nx,.03,-b[1]+ny]];for(const j of [0,1,2,1,3,2])p.push(...v[j]);}}
 const group=new THREE.Group();for(const [key,p] of Object.entries(buckets)){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();group.add(new THREE.Mesh(g,roadMaterials[key]));}return group;}
function dispose(entry){if(selectionOwner===entry.summary.id)clearBuildingFocus();scene.remove(entry.group);entry.details?.removeFromParent();disposeDetails(entry.details);entry.group.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
function tileDistance(t){return Math.max(Math.abs(t.grid[0]-Math.floor(controls.target.x/cellSize)),Math.abs(t.grid[1]-Math.floor(-controls.target.z/cellSize)));}

function drawCoverage(){
 const canvas=document.querySelector('#coverage');if(!canvas||!tiles.length)return;
 const ctx=canvas.getContext('2d'),xs=tiles.map(t=>t.grid[0]),ys=tiles.map(t=>t.grid[1]),minX=Math.min(...xs),maxY=Math.max(...ys),w=Math.max(...xs)-minX+1,h=maxY-Math.min(...ys)+1,scale=Math.min(canvas.width/w,canvas.height/h),ox=(canvas.width-w*scale)/2,oy=(canvas.height-h*scale)/2;
 ctx.clearRect(0,0,canvas.width,canvas.height);for(const t of tiles){ctx.fillStyle=loaded.has(t.id)?'#dfbb77':failed.has(t.id)?'#be6960':'#648176';ctx.fillRect(ox+(t.grid[0]-minX)*scale,oy+(maxY-t.grid[1])*scale,Math.max(1,scale-.5),Math.max(1,scale-.5));}
 canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height,key=[Math.floor((x-ox)/scale)+minX,maxY-Math.floor((y-oy)/scale)],t=tiles.find(t=>t.grid[0]===key[0]&&t.grid[1]===key[1]);if(t){document.querySelector('#sourceArea').value=t.id;goto(...t.originLatLon);}};
}

function updateStatus(){applyBuildingFocus();let b=0,r=0;for(const e of loaded.values()){b+=e.data.buildings.length;r+=e.data.roads.length;}document.querySelector('#status').textContent=`${b.toLocaleString()} building models · ${loaded.size} visible tiles${active?' · loading…':''}`;drawCoverage();document.querySelector('#stats').textContent=`${manifest.buildingModels.toLocaleString()} compiled models across full source · ${r.toLocaleString()} loaded road fragments · ${[...loaded.values()].reduce((n,e)=>n+(e.data.details?.length||0),0)} mapped detail records`;}
async function loadTile(t){inflight.add(t.id);active++;try{const response=await fetch(`${t.file}?sha256=${t.sha256}`,{cache:'no-store'});if(!response.ok)throw Error(`Tile ${t.id}: HTTP ${response.status}`);const bytes=await response.arrayBuffer();const digest=await crypto.subtle.digest('SHA-256',bytes);const hash=[...new Uint8Array(digest)].map(v=>v.toString(16).padStart(2,'0')).join('');if(hash!==t.sha256||bytes.byteLength!==t.bytes)throw Error(`Tile ${t.id} checksum mismatch`);const data=JSON.parse(new TextDecoder().decode(bytes));if(tileDistance(t)>2)return;const group=new THREE.Group();group.userData.tileId=t.id;const details=makeDetails(THREE,data);details.visible=detailsVisible;group.add(details,makeBuildings(data),makeRoads(data));const [x,y]=project(...data.originLatLon);group.position.set(x,0,-y);group.scale.x=cos/Math.cos(data.originLatLon[0]*Math.PI/180);scene.add(group);loaded.set(t.id,{group,details,data,summary:t});}catch(e){failed.add(t.id);fail(e);}finally{inflight.delete(t.id);active--;updateStatus();updateTiles();}}
function updateTiles(){if(!manifest)return;for(const [id,e] of loaded){if(tileDistance(e.summary)>2){dispose(e);loaded.delete(id);}}const wanted=tiles.filter(t=>tileDistance(t)<=1&&!loaded.has(t.id)&&!inflight.has(t.id)&&!failed.has(t.id)).sort((a,b)=>tileDistance(a)-tileDistance(b));while(active<2&&wanted.length)loadTile(wanted.shift());updateStatus();}
let lastUpdate=0;
renderer.setAnimationLoop(time=>{controls.update();if(time-lastUpdate>600){lastUpdate=time;if(manifest)updateTiles();ground.position.x=controls.target.x;ground.position.z=controls.target.z;}renderer.render(scene,camera);if(started){window.__sourceCity3d={ready:true,city:manifest.city.id,loadedTiles:loaded.size,buildingModels:[...loaded.values()].reduce((n,e)=>n+e.data.buildings.length,0),triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,navigationReady:false,appearance:'natural-city',sourceHeightsUnchanged:true,sourceDetails:[...loaded.values()].reduce((n,e)=>n+(e.data.details?.length||0),0),totalTiles:tiles.length,loadedTileIds:[...loaded.keys()],failedTiles:failed.size,activeLoads:active,focusedBuilding:buildingFocus?.sourceId||null};if(manifest.city.id==='nakuru')window.__nakuru3d=window.__sourceCity3d;}});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
document.querySelector('#cbd').onclick=()=>{if(views.length)goto(...views[0].latLon);};
document.querySelector('#origin').onclick=()=>{if(views.length>1)goto(...views[1].latLon);};
document.querySelector('#top').onclick=()=>{const t=controls.target.clone();camera.position.set(t.x,1600,t.z+1);controls.update();};
document.querySelector('#heightColors').onchange=()=>{for(const e of loaded.values()){const old=e.group.children.find(o=>o.userData.ranges),replacement=makeBuildings(e.data);e.group.remove(old);old.geometry.dispose();e.group.add(replacement);}};
document.querySelector('#detailsLayer').onchange=e=>{detailsVisible=e.target.checked;for(const v of loaded.values())v.details.visible=detailsVisible;};
document.querySelector('#inspect').onchange=e=>document.body.classList.toggle('inspecting',e.target.checked);
function clearBuildingFocus(){document.body.classList.remove('buildingSelected');buildingFocus=null;selectionOwner=null;if(selectionOutline){scene.remove(selectionOutline);selectionOutline.geometry.dispose();selectionOutline.material.dispose();selectionOutline=null;}document.querySelector('#pick').style.display='none';}
function inspectBuilding(b,group){
 document.body.classList.add('buildingSelected');selectionOwner=group.userData.tileId;
 const panel=document.querySelector('#pick'),design=appearance.style(manifest.city.id,b),tags=b.tags||{};panel.replaceChildren();
 const lines=[b.name||'Unnamed source building',b.sourceId,`${b.heightM.toFixed(1)} m · ${b.heightStatus}`,`Wall colour: ${design.colorStatus} · roof colour: ${design.roofColorStatus}`,`Facade: ${design.materialStatus} · pattern/bay dimensions illustrative`,tags['building:levels']?`Source levels: ${tags['building:levels']} (unverified map tag)`:'Source building:levels absent; visual floor rhythm is estimated',tags['building:material']?`Source material: ${tags['building:material']} (unverified map tag)`:'Source facade material absent; palette is illustrative',tags['roof:shape']?`Source roof:shape=${tags['roof:shape']} · shape not reconstructed; current roof is a flat estimate`:'Roof shape and ground elevation unverified'];
 for(const text of lines){const el=document.createElement('p');el.textContent=text;panel.append(el);}
 const source=document.createElement('a');source.textContent='Original mapped way ↗';source.href='https://www.openstreetmap.org/'+b.sourceId;source.target='_blank';source.rel='noopener noreferrer';panel.append(source);panel.style.display='block';
 if(selectionOutline){scene.remove(selectionOutline);selectionOutline.geometry.dispose();selectionOutline.material.dispose();}
 const points=b.footprint.map(([x,y])=>group.localToWorld(new THREE.Vector3(x,b.heightM+.08,-y))),g=new THREE.BufferGeometry().setFromPoints(points);
 selectionOutline=new THREE.LineLoop(g,new THREE.LineBasicMaterial({color:0xe0bd77,depthTest:false}));selectionOutline.renderOrder=3;selectionOutline.userData.physical=false;scene.add(selectionOutline);
}
function applyBuildingFocus(){if(!buildingFocus||selectionOutline)return;const entry=loaded.get(buildingFocus.tileId),b=entry?.data.buildings.find(b=>b.sourceId===buildingFocus.sourceId);if(b){entry.group.updateMatrixWorld(true);inspectBuilding(b,entry.group);}}
function focusBuilding(focus){
 goto(...focus.latLon);buildingFocus=focus;const [x,y]=project(...focus.latLon),distance=Math.max(45,Math.min(2000,Math.max(focus.spanM,focus.heightM)*1.8));
 controls.target.set(x,focus.heightM*.35,-y);camera.position.set(x+distance*.7,focus.heightM*.35+distance*.6,-y+distance*.8);controls.update();
 document.querySelector('#buildingMatch').value=focus.sourceId;const panel=document.querySelector('#pick');panel.textContent='Loading mapped building '+focus.sourceId+'…';panel.style.display='block';applyBuildingFocus();
}
function searchBuildings(){const q=document.querySelector('#buildingSearch').value.trim().toLocaleLowerCase(),select=document.querySelector('#buildingMatch');select.replaceChildren(new Option('Choose a source building…',''));
 const matches=q.length>=2?(manifest.buildingIndex||[]).filter(b=>(b.name+' '+b.sourceId).toLocaleLowerCase().includes(q)):[];
 for(const b of matches.slice(0,40))select.add(new Option((b.name||'Unnamed tagged-height building')+' · '+b.sourceId,b.sourceId));
 document.querySelector('#buildingMatches').textContent=q.length<2?'Enter at least two characters.':`${matches.length} source matches${matches.length>40?' · showing first 40; refine search':''}. Names/height tags are unverified map evidence.`;
}
const ray=new THREE.Raycaster();let down=null;
renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
renderer.domElement.addEventListener('pointerup',e=>{if(!document.querySelector('#inspect').checked||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);const meshes=[];for(const v of loaded.values())v.group.traverse(o=>{if(o.userData.ranges)meshes.push(o);});const hit=ray.intersectObjects(meshes)[0],panel=document.querySelector('#pick');if(!hit){clearBuildingFocus();return;}const range=hit.object.userData.ranges.find(r=>hit.faceIndex>=r.start&&hit.faceIndex<r.end);if(!range)return;clearBuildingFocus();const entry=[...loaded.values()].find(e=>e.group===hit.object.parent);if(entry){entry.group.updateMatrixWorld(true);inspectBuilding(range.model,entry.group);}});

try{
 const response=await fetch('./index.json',{cache:'no-store'});if(!response.ok)throw Error(`Manifest HTTP ${response.status}`);
 manifest=await response.json();
 if(manifest.navigationReady!==false||manifest.constructionReady!==false||!['nakuru-source-3d-massing-study','source-city-3d-massing-study'].includes(manifest.kind))throw Error('Invalid construction-study readiness/schema');
 // Old Nakuru manifests remain viewable; only that legacy kind permits fallback.
 if(!manifest.city&&manifest.kind==='nakuru-source-3d-massing-study')manifest.city={id:'nakuru',name:'Nakuru',views:[{label:'CBD view',latLon:[-.2831,36.0699]},{label:'South view',latLon:[-.3031,36.08]}]};
 const city=manifest.city,receipt=manifest.sourceReceipt,origin=manifest.sourceFrameOriginLatLon;
 if(!city||!['nakuru','kisumu','eldoret','kakamega','nairobi'].includes(city.id)||receipt?.id!==(city.id==='nairobi'?'nairobi-upload-xml':`${city.id}-bbbike-xml`))throw Error('Source receipt/city identity mismatch');
 if(!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite)||Math.abs(origin[0])>85||Math.abs(origin[1])>180||JSON.stringify(origin)!==JSON.stringify(receipt.originLatLon))throw Error('Invalid or mismatched city source frame');
 if(manifest.kind==='nakuru-source-3d-massing-study'&&city.id!=='nakuru')throw Error('Legacy Nakuru study cannot be relabeled');
 views=city.views;
 if(!Array.isArray(views)||views.length!==2||!views.every(v=>Array.isArray(v.latLon)&&v.latLon.length===2&&v.latLon.every(Number.isFinite)&&Math.abs(v.latLon[0])<=85&&Math.abs(v.latLon[1])<=180))throw Error('Invalid city viewing positions');
 cellSize=manifest.cellSizeM??1000;if(![1000,2000,4000].includes(cellSize))throw Error('Invalid source-cell size');
 [refLat,refLon]=origin;cos=Math.cos(refLat*Math.PI/180);
 document.title=`${city.name} · 3D construction study`;
 document.querySelector('#cityLabel').textContent=`AURAFLEET / ${city.name.toUpperCase()} · FIRST MODELS`;
 document.querySelector('#cityName').textContent=city.name;
 document.querySelector('#cbd').textContent=views[0].label;document.querySelector('#origin').textContent=views[1].label;
 tiles=manifest.tiles;
 document.querySelector('#buildingSearch').oninput=searchBuildings;
 document.querySelector('#buildingMatch').onchange=e=>{const b=(manifest.buildingIndex||[]).find(b=>b.sourceId===e.target.value);if(b)focusBuilding(b);};
 searchBuildings();
 const places=document.querySelector('#sourcePlace');places.replaceChildren(new Option('Choose a mapped place…',''));
 for(const p of manifest.places||[]){const o=new Option(p.name+' · '+p.sourceId,p.sourceId);places.add(o);}
 places.onchange=()=>{const p=(manifest.places||[]).find(p=>p.sourceId===places.value);if(p)goto(...p.latLon);};
 const areas=document.querySelector('#sourceArea');areas.replaceChildren(new Option('Choose any retained source tile…',''));
 for(const t of tiles)areas.add(new Option(t.id+' · '+t.buildings+' buildings',t.id));
 areas.onchange=()=>{const t=tiles.find(t=>t.id===areas.value);if(t)goto(...t.originLatLon);};
 document.querySelector('#coverageSummary').textContent=`Full source: ${tiles.length} retained tiles · ${manifest.sourceCounts?.node?.toLocaleString()||'—'} nodes. Click the coverage grid to load an area. Not a road map or administrative boundary.`;
 started=true;goto(...views[0].latLon);
}catch(e){manifest=null;started=false;fail(e);}
