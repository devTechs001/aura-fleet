import { CITY_GROUND_COLOR, makeCitySurface, landmarkAliasMatches, canonicalPolishKind, loadPolishTextures, grassMaterial, landmarkMaterials, tileLandmarkKind, makeTilePolish, disposePolish, validateCityPolish, setPolishPresentation } from './source_city_polish.mjs';
import { validateRoadFurniture, createRoadFurnitureMaterials, makeRoadFurniture, disposeRoadFurniture } from './source_road_furniture.mjs';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './city_appearance.js';
import { isPath, streetPose, validateFurnishings, makeFurnishings, keepOrbitAboveGround } from './source_city_views.mjs';
import { validateLandscape, landscapeMatches, makeCalming, coverOwnerTiles } from './source_landscape.mjs';
import { makeDetails, disposeDetails, setDetailPresentation } from './source_map_details.mjs';
import { makeConstructionReview, disposeConstructionReview, loadedRoadMatches, validateConstructionIndex, validateRoadSearchIndex, roadSearchMatches, validateSourceRoadReview } from './source_road_construction.mjs';
import { makeAtmosphere, CLOUD_PRESETS } from './source_atmosphere.mjs';
import { makeWaterways, updateWaterways, disposeWaterways, loadedWaterways, waterWidth } from './source_waterways.mjs';
import { ROAD_MATERIALS, materialKey, surfaceMaterial, roadBuffers, roadBendBuffers, setSurfaceTextureLibrary, surfacePolishUniform } from './source_city_materials.mjs';
import { validateRoadWorksIndex, createRoadWorksMaterials, makeTileRoadWorks, createLoadedObstacleGuard, buildElevatedBridgeGroup, buildBridgeSurfaceFrames, elevatedBridgeMatches, disposeRoadWorksGroup } from './source_road_works.mjs';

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
const controls=new OrbitControls(camera,renderer.domElement);controls.screenSpacePanning=false;controls.enableDamping=true;controls.dampingFactor=.075;controls.maxPolarAngle=Math.PI*.485;controls.minDistance=25;controls.maxDistance=6500;controls.maxTargetRadius=150000;
// Run the floor guard AFTER controls apply pending damping/pan/zoom deltas.
function updateCityControls(){
 controls.update();
 keepOrbitAboveGround(camera,controls);
}
const skyLight=new THREE.HemisphereLight(natural.hemisphere,natural.earthLight,natural.ambientIntensity);scene.add(skyLight);
const sun=new THREE.DirectionalLight(natural.sun,natural.sunIntensity);sun.position.set(-1800,2600,900);scene.add(sun);
const polishTextures=loadPolishTextures(THREE,renderer.capabilities.getMaxAnisotropy());setSurfaceTextureLibrary(polishTextures);
const polishMaterials=landmarkMaterials(THREE),bladeMaterial=grassMaterial(THREE);let cityPolishIndex=null,citySurfaceGroup=null;
const groundMaterial=surfaceMaterial(THREE,'ground',{color:natural.ground,grain:.10});
const groundGeometry=new THREE.PlaneGeometry(16000,16000);groundGeometry.rotateX(-Math.PI/2);const ground=new THREE.Mesh(groundGeometry,groundMaterial);ground.position.y=-.08;scene.add(ground);
// Same illustrative metric facade families as the approved natural city view.
let buildingMaterial=appearance.facadeMaterial(THREE,{city:'inland'});
const roadMaterials=Object.fromEntries(Object.keys(ROAD_MATERIALS).map(key=>[key,surfaceMaterial(THREE,key,{road:true})]));
const roadBendMaterials=Object.fromEntries(Object.keys(ROAD_MATERIALS).map(key=>[key,surfaceMaterial(THREE,key,{road:true,worldProjected:true})]));
const roadWorksMaterials=createRoadWorksMaterials(THREE);
const roadFurnitureMaterials=createRoadFurnitureMaterials(THREE);
let roadFurnitureIndex=null;
const bridgeWorksGroup=new THREE.Group();bridgeWorksGroup.userData={estimatedBridgeGroup:true,collision:false};scene.add(bridgeWorksGroup);
const loadedBridges=new Map();
let bridgeSurfaceFrameIndex=new Map();
let roadWorksIndex=null,selectedBridgeId='',bridgeOutline=null;
const atmosphere=makeAtmosphere(THREE);scene.add(atmosphere.group);
let fullRoadIndex=null,pendingRoadFocus=null,manifestDigest='',roadSearchTimer=null;
let landscapeIndex=null,furnishingIndex=null,cameraMode='elevated',cameraSource=null;
const pathHighlightMaterial=new THREE.MeshBasicMaterial({color:0xc1ac7c,transparent:true,opacity:.75,depthWrite:false});
let roadGradeReview=null,gradeWaySelection='';
const constructionUrls={nairobi:'./nairobi_road_construction_index.json',kisumu:'./kisumu_road_construction_index.json'};
let constructionIndex=null,roadOutline=null,roadSelection='',roadOptionsKey=null;
let waterVisible=true,waterSelection='',waterOutline=null,waterOptionsKey=null,authorityData=null;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');document.querySelector('#ambientMotion').checked=!reducedMotion.matches;
reducedMotion.addEventListener('change',e=>{if(e.matches)document.querySelector('#ambientMotion').checked=false;});
let detailsVisible=true,detailPresentation={trees:true,lamps:true,dusk:false},buildingFocus=null,selectionOutline=null,selectionOwner=null;
let highestBuildingM=0;
const cloudUI=Object.fromEntries(['Preset','Coverage','Contrast','Speed','Direction','Evolve'].map(key=>[key,document.querySelector('#cloud'+key)]));
function readCloudControls(){return {cloudPreset:cloudUI.Preset.value,cloudCoverage:Number(cloudUI.Coverage.value),cloudContrast:Number(cloudUI.Contrast.value),cloudSpeed:Number(cloudUI.Speed.value),cloudDirection:Number(cloudUI.Direction.value),cloudEvolve:cloudUI.Evolve.checked};}
function cloudReadouts(){for(const key of ['Coverage','Contrast','Speed'])document.querySelector('#cloud'+key+'Value').textContent=key==='Speed'?Number(cloudUI[key].value).toFixed(1)+'×':Math.round(Number(cloudUI[key].value)*100)+'%';}
for(const key of ['Coverage','Contrast','Speed'])cloudUI[key].addEventListener('input',cloudReadouts);
cloudUI.Preset.onchange=()=>{const p=CLOUD_PRESETS[cloudUI.Preset.value];cloudUI.Coverage.value=p.coverage;cloudUI.Contrast.value=p.contrast;cloudReadouts();};
document.querySelector('#cloudReset').onclick=()=>{cloudUI.Preset.value='fair';cloudUI.Speed.value=1;cloudUI.Direction.value=0;cloudUI.Evolve.checked=true;cloudUI.Preset.onchange();document.querySelector('#cloudLayer').checked=true;};
// IDs curate the selection; displayed names and anchors come only from retained records.
const iconicIds=new Set(['way/1393762602','way/140320795','way/123357804','way/1579741701','way/101987509','way/1547851522','way/1154588450','way/699395720','way/239051499','way/239051782','way/222009878','way/1558267697','way/26772773','way/1585904862','way/105268971']);
const nakuruIconicIds=new Set(['way/258889719','way/352171209','way/206638770','way/488348619','way/376384898','way/488362366']);
const mombasaIconicIds=new Set(['way/114199185','way/127188278','way/216710013','way/216717417','way/216717419','way/216717447','way/263829121','way/549557327','way/549901618','way/549901622']);
let supplementalBuildingFocus=[],landmarkRecords=[],labelNodes=new Map(),lastLabels=-Infinity,labelVisibleCount=0;
const labelLayer=document.querySelector('#buildingLabels'),labelRay=new THREE.Raycaster();
function initLandmarkLabels(){const curated=manifest.city.id==='nakuru'?nakuruIconicIds:manifest.city.id==='mombasa'?mombasaIconicIds:iconicIds;landmarkRecords=(manifest.buildingIndex||[]).filter(b=>curated.has(b.sourceId)&&b.name);const select=document.querySelector('#landmarkJump');for(const b of landmarkRecords){select.add(new Option(b.name,b.sourceId));const button=document.createElement('button');button.className='buildingTag';button.textContent=b.name;button.dataset.sourceId=b.sourceId;button.title=b.name+' · '+b.sourceId+' · retained source name; inspect building';button.hidden=true;button.onclick=()=>focusBuilding(b);labelLayer.append(button);labelNodes.set(b.sourceId,button);}select.onchange=()=>{const b=landmarkRecords.find(b=>b.sourceId===select.value);if(b)focusBuilding(b);};}
function updateLandmarkLabels(time){if(time-lastLabels<200)return;lastLabels=time;labelVisibleCount=0;for(const node of labelNodes.values())node.hidden=true;if(!document.querySelector('#landmarkLabels').checked)return;
 scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 const meshes=[];for(const e of loaded.values())e.group.traverse(o=>{if(o.userData.ranges&&o.visible&&o.parent?.visible&&o.parent?.parent?.visible!==false)meshes.push(o);});
 const occupied=[document.querySelector('header'),document.querySelector('footer'),...(document.querySelector('#pick').style.display==='block'?[document.querySelector('#pick')]:[])].map(e=>e.getBoundingClientRect());
 const candidates=[];
 for(const record of landmarkRecords){const entry=loaded.get(record.tileId),b=entry?.data.buildings.find(b=>b.sourceId===record.sourceId);if(!b||!b.footprint.length)continue;
 const center=b.footprint.reduce((a,p)=>[a[0]+p[0]/b.footprint.length,a[1]+p[1]/b.footprint.length],[0,0]);const anchor=entry.group.localToWorld(new THREE.Vector3(center[0],b.heightM+10,-center[1]));const distance=anchor.distanceTo(camera.position),projected=anchor.clone().project(camera);if(distance>4500||projected.z< -1||projected.z>1||Math.abs(projected.x)>1||Math.abs(projected.y)>1)continue;candidates.push({record,anchor,distance,projected});}
 candidates.sort((a,b)=>a.distance-b.distance);
 const intersects=(a,b)=>a.left<b.right+6&&a.right>b.left-6&&a.top<b.bottom+6&&a.bottom>b.top-6;
 for(const {record,anchor,distance,projected} of candidates){if(labelVisibleCount>=(innerWidth<650?4:8))break;
 labelRay.set(camera.position,anchor.clone().sub(camera.position).normalize());labelRay.far=Math.max(0,distance-2);if(labelRay.intersectObjects(meshes,false).length)continue;
 const node=labelNodes.get(record.sourceId);node.hidden=false;const w=node.offsetWidth,h=node.offsetHeight,x=(projected.x*.5+.5)*innerWidth-w/2,y=(-projected.y*.5+.5)*innerHeight-h;const box={left:x,right:x+w,top:y,bottom:y+h};
 if(x<8||x+w>innerWidth-8||y<8||y+h>innerHeight-48||occupied.some(r=>intersects(box,r))){node.hidden=true;continue;}node.style.left=x+'px';node.style.top=y+'px';occupied.push(box);labelVisibleCount++;
 }
}
document.querySelector('#landmarkLabels').onchange=()=>{lastLabels=-Infinity;if(!document.querySelector('#landmarkLabels').checked){for(const node of labelNodes.values())node.hidden=true;labelVisibleCount=0;}};

let manifest,tiles=[],loaded=new Map(),inflight=new Set(),failed=new Set(),active=0,sidecarsLoading=0,started=false;
const earth=6371008.8;let refLat=0,refLon=0,cos=1,views=[],cellSize=1000;
function project(lat,lon){return [earth*(lon-refLon)*Math.PI/180*cos,earth*(lat-refLat)*Math.PI/180];}
function goto(lat,lon,top=false){cameraMode=top?'plan':'elevated';cameraSource=null;controls.minDistance=25;controls.maxPolarAngle=Math.PI*.485;document.querySelector('#cameraView').value=cameraMode;clearRoadGradeFocus();clearBridgeFocus();pendingRoadFocus=null;clearRoadFocus();clearWaterFocus();clearBuildingFocus();const [x,y]=project(lat,lon);controls.target.set(x,0,-y);camera.position.set(x+(top?0:500),top?1600:460,-y+(top?1:650));updateCityControls();ground.position.set(x,-.08,-y);if(manifest)updateTiles();}
camera.position.set(500,460,650);updateCityControls();

function buildingColor(model){if(document.querySelector('#heightColors').checked)return model.heightStatus==='source-height-tag-unverified'?'#bdd6d0':'#d8a86b';return appearance.style(manifest.city.id,model).wall;}
function makeBuildings(tile,role='base'){const positions=[],normals=[],colors=[],facades=[],heights=[],styles=[],ranges=[];let face=0;
 for(const b of tile.buildings){const landmark=tileLandmarkKind(manifest.city.id,b);if(role==='base'?!!landmark:!landmark)continue;const shape=new THREE.Shape();b.footprint.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();let g=new THREE.ExtrudeGeometry(shape,{depth:b.heightM,bevelEnabled:false,steps:1,curveSegments:1});g.rotateX(-Math.PI/2);if(g.index){const raw=g;g=g.toNonIndexed();raw.dispose();}const p=g.attributes.position,n=g.attributes.normal;const design=appearance.style(manifest.city.id,b),wall=new THREE.Color(buildingColor(b)),roof=new THREE.Color(design.roof);for(let i=0;i<p.count;i++){positions.push(p.getX(i),p.getY(i),p.getZ(i));normals.push(n.getX(i),n.getY(i),n.getZ(i));const c=n.getY(i)>.5?roof:wall;colors.push(c.r,c.g,c.b);facades.push(...appearance.wallUV(p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getZ(i)));heights.push(b.heightM);styles.push(design.bayM,design.storeyM,design.family,design.seed);}ranges.push({start:face,end:face+p.count/3,model:b});face+=p.count/3;g.dispose();}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('facadeUV',new THREE.Float32BufferAttribute(facades,2));g.setAttribute('sourceHeight',new THREE.Float32BufferAttribute(heights,1));g.setAttribute('facadeStyle',new THREE.Float32BufferAttribute(styles,4));g.computeBoundingSphere();const mesh=new THREE.Mesh(g,buildingMaterial);mesh.userData.ranges=ranges;mesh.userData.buildingBatch=role;mesh.visible=role==='base';return mesh;}
function makeRoads(tile){
 const finish=document.querySelector('#roadBends').checked,{buckets,stats}=finish?roadBendBuffers(tile):{buckets:roadBuffers(tile),stats:{addedBends:0,addedTriangles:0,skippedObstacle:0,skippedJunction:0,skippedGeometry:0}},group=new THREE.Group();group.userData={roadSurface:true,bendFinish:finish,bendStats:stats,physical:false,sourceCenterlinesUnchanged:true};for(const [key,b] of Object.entries(buckets)){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.positions,3));g.setAttribute('sourceEdge',new THREE.Float32BufferAttribute(b.edges,1));g.computeVertexNormals();group.add(new THREE.Mesh(g,(finish?roadBendMaterials:roadMaterials)[key]));}return group;
}
function readRoadWorksOptions(){return {junctionFills:document.querySelector('#roadJunctionFills').checked,shouldersKerbs:document.querySelector('#roadShouldersKerbs').checked,laneMarkings:document.querySelector('#roadLaneMarkings').checked,bridgeDecks:document.querySelector('#roadBridgeDecks').checked};}
function makeTileWorks(data){return makeTileRoadWorks(THREE,data,readRoadWorksOptions(),roadBendMaterials,roadWorksMaterials,roadWorksIndex?.laneTags||null);}
function dispose(entry){disposePolish(entry.polish);if(roadSelection.startsWith(entry.summary.id+':'))clearRoadFocus();disposeConstructionReview(entry.construction);if(waterSelection.startsWith(entry.summary.id+':'))clearWaterFocus();disposeWaterways(entry.waterways);if(selectionOwner===entry.summary.id)clearBuildingFocus();disposeRoadWorksGroup(entry.roadWorks);disposeRoadFurniture(entry.roadFurniture);scene.remove(entry.group);entry.details?.removeFromParent();disposeDetails(entry.details);disposeDetails(entry.calming);entry.calming?.removeFromParent();disposeDetails(entry.furniture);entry.furniture?.removeFromParent();entry.group.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
function tileDistance(t){return Math.max(Math.abs(t.grid[0]-Math.floor(controls.target.x/cellSize)),Math.abs(t.grid[1]-Math.floor(-controls.target.z/cellSize)));}

function drawCoverage(){
 const canvas=document.querySelector('#coverage');if(!canvas||!tiles.length)return;
 const ctx=canvas.getContext('2d'),xs=tiles.map(t=>t.grid[0]),ys=tiles.map(t=>t.grid[1]),minX=Math.min(...xs),maxY=Math.max(...ys),w=Math.max(...xs)-minX+1,h=maxY-Math.min(...ys)+1,scale=Math.min(canvas.width/w,canvas.height/h),ox=(canvas.width-w*scale)/2,oy=(canvas.height-h*scale)/2;
 ctx.clearRect(0,0,canvas.width,canvas.height);for(const t of tiles){ctx.fillStyle=loaded.has(t.id)?'#dfbb77':failed.has(t.id)?'#be6960':'#648176';ctx.fillRect(ox+(t.grid[0]-minX)*scale,oy+(maxY-t.grid[1])*scale,Math.max(1,scale-.5),Math.max(1,scale-.5));}
 canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height,key=[Math.floor((x-ox)/scale)+minX,maxY-Math.floor((y-oy)/scale)],t=tiles.find(t=>t.grid[0]===key[0]&&t.grid[1]===key[1]);if(t){document.querySelector('#sourceArea').value=t.id;goto(...t.originLatLon);}};
}

function updateStatus(){updateRoadFinishStatus();updateRoadFurnitureStatus();updateBulkRoadStatus();applyBuildingFocus();applyFullRoadFocus();let b=0,r=0;for(const e of loaded.values()){b+=e.data.buildings.length;r+=e.data.roads.length;}document.querySelector('#status').textContent=`${b.toLocaleString()} building models · ${loaded.size} visible tiles${active+sidecarsLoading?' · loading…':''}`;drawCoverage();refreshWaterMenu();refreshRoadMenu();document.querySelector('#stats').textContent=`${manifest.buildingModels.toLocaleString()} compiled models across full source · ${r.toLocaleString()} loaded road fragments · ${[...loaded.values()].reduce((n,e)=>n+(e.data.details?.length||0),0)} mapped detail records`;}
async function loadTile(t){inflight.add(t.id);active++;try{const response=await fetch(`${t.file}?sha256=${t.sha256}`,{cache:'no-store'});if(!response.ok)throw Error(`Tile ${t.id}: HTTP ${response.status}`);const bytes=await response.arrayBuffer();const digest=await crypto.subtle.digest('SHA-256',bytes);const hash=[...new Uint8Array(digest)].map(v=>v.toString(16).padStart(2,'0')).join('');if(hash!==t.sha256||bytes.byteLength!==t.bytes)throw Error(`Tile ${t.id} checksum mismatch`);const data=JSON.parse(new TextDecoder().decode(bytes));for(const b of data.buildings)highestBuildingM=Math.max(highestBuildingM,b.heightM);if(tileDistance(t)>2&&!landscapeOwners().has(t.id))return;const group=new THREE.Group();group.userData.tileId=t.id;const details=makeDetails(THREE,data);details.visible=detailsVisible;setDetailPresentation(details,detailPresentation);const construction=makeConstructionReview(THREE,data,constructionIndex);construction.visible=document.querySelector('#constructionOverlay').checked;const waterways=makeWaterways(THREE,data);updateWaterways(waterways,{visible:detailsVisible&&waterVisible});const roadFurniture=createTileRoadFurniture(data);const roads=makeRoads(data),roadWorks=makeTileWorks(data),calming=createCalming(data),furniture=createFurniture(data),pathOverlay=makePathOverlay(data);const polish=makeTilePolish(THREE,data,manifest.city.id,cityPolishIndex,polishMaterials,bladeMaterial,cellSize);group.add(polish);applyPolishOptions(polish);group.add(roadFurniture,furniture,pathOverlay,calming,details,waterways,construction,makeBuildings(data),makeBuildings(data,'landmarks'),roads,roadWorks);applyPolishOptions(polish);const [x,y]=project(...data.originLatLon);group.position.set(x,0,-y);group.scale.x=cos/Math.cos(data.originLatLon[0]*Math.PI/180);scene.add(group);loaded.set(t.id,{group,polish,roadFurniture,details,calming,furniture,pathOverlay,waterways,construction,roads,roadWorks,data,summary:t});syncElevatedBridges({nearGrid:t.grid});}catch(e){failed.add(t.id);fail(e);}finally{inflight.delete(t.id);active--;updateStatus();updateTiles();}}
function updateTiles(){if(!manifest)return;const owners=landscapeOwners();for(const [id,e] of loaded){if(tileDistance(e.summary)>2&&!owners.has(id)){dispose(e);loaded.delete(id);}}const wanted=tiles.filter(t=>(tileDistance(t)<=1||owners.has(t.id))&&!loaded.has(t.id)&&!inflight.has(t.id)&&!failed.has(t.id)).sort((a,b)=>tileDistance(a)-tileDistance(b));while(active<2&&wanted.length)loadTile(wanted.shift());syncElevatedBridges();updateStatus();}
let lastUpdate=0,lastFrame=null;
renderer.setAnimationLoop(time=>{const delta=lastFrame===null?0:(time-lastFrame)/1000;lastFrame=time;updateCityControls();atmosphere.update(delta,camera,controls.target,{...readCloudControls(),clouds:document.querySelector('#cloudLayer').checked,birds:document.querySelector('#birdLayer').checked,motion:document.querySelector('#ambientMotion').checked,hidden:document.hidden,highestBuildingM,dusk:detailPresentation.dusk});const skyState=atmosphere.state();for(const e of loaded.values())updateWaterways(e.waterways,{visible:detailsVisible&&waterVisible,time:skyState.time,dusk:detailPresentation.dusk});if(time-lastUpdate>600){lastUpdate=time;if(manifest)updateTiles();ground.position.x=controls.target.x;ground.position.z=controls.target.z;}renderer.render(scene,camera);if(started)updateLandmarkLabels(time);if(started){window.__sourceCity3d={ready:true,city:manifest.city.id,loadedTiles:loaded.size,buildingModels:[...loaded.values()].reduce((n,e)=>n+e.data.buildings.length,0),geometries:renderer.info.memory.geometries,shaderPrograms:renderer.info.programs.length,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,navigationReady:false,appearance:'natural-city',cameraView:{mode:cameraMode,sourceId:cameraSource,position:camera.position.toArray(),target:controls.target.toArray(),collision:false},sourceHeightsUnchanged:true,environment:{...detailPresentation,citySurface:{...(citySurfaceGroup?.userData||{}),visible:citySurfaceGroup?.visible||false,base:'neutral-unmapped-context-not-imagery',sourceGeometryUnchanged:true},polish:{texturesLoaded:polishTextures.loaded,texturesFailed:polishTextures.failed,roundaboutsAvailable:cityPolishIndex?.roundabouts.length||0,landmarkPartsAvailable:cityPolishIndex?.landmarks.length||0,islandsLoaded:[...loaded.values()].reduce((n,e)=>n+(e.polish?.userData.islands||0),0),grassClumps:[...loaded.values()].reduce((n,e)=>n+(e.polish?.userData.clumps||0),0),landmarksLoaded:[...loaded.values()].reduce((n,e)=>n+(e.polish?.userData.landmarks||0),0)},pathways:{highlight:document.querySelector('#pathEmphasis').checked,sourceWidthsUnchanged:true,routingReady:false},roadFurniture:{...readRoadFurnitureOptions(),visible:detailsVisible,lampArmsLoaded:[...loaded.values()].reduce((n,e)=>n+(e.details.userData.mappedLampArms||0),0),lampsEnabled:detailPresentation.lamps,available:roadFurnitureIndex?.counts||null,loaded:roadFurnitureTotals(),sourceAnchorsUnchanged:true,collision:false},furnishings:{available:furnishingIndex?.counts||null,formsLoaded:[...loaded.values()].reduce((n,e)=>n+(e.furniture?.userData.forms||0),0),referencesLoaded:[...loaded.values()].reduce((n,e)=>n+(e.furniture?.userData.references||0),0),boundariesLoaded:[...loaded.values()].reduce((n,e)=>n+(e.furniture?.userData.boundaries||0),0),visible:detailsVisible&&document.querySelector('#furnishingLayer').checked,collision:false},landscape:{available:landscapeIndex?.counts||null,raisedLoaded:[...loaded.values()].reduce((n,e)=>n+(e.calming?.userData.raised||0),0),referenceLoaded:[...loaded.values()].reduce((n,e)=>n+(e.calming?.userData.references||0),0),visible:detailsVisible&&document.querySelector('#mappedCalming').checked,collision:false},roadSurfaces:{bendFinish:document.querySelector('#roadBends').checked,addedBends:[...loaded.values()].reduce((n,e)=>n+e.roads.userData.bendStats.addedBends,0),sourceCenterlinesUnchanged:true,engineered:false},bulkRoadWorks:{...readRoadWorksOptions(),surfaceModel:'shared-cross-sections',deferredSurfaceJoins:[...loadedBridges.values()].reduce((n,g)=>n+(g.userData.deferredSurfaceJoins||0),0),addedJunctions:[...loaded.values()].reduce((n,e)=>n+(e.roadWorks?.userData.stats.junctions||0),0),junctionTriangles:[...loaded.values()].reduce((n,e)=>n+(e.roadWorks?.userData.stats.junctionTriangles||0),0),kerbSegments:[...loaded.values()].reduce((n,e)=>n+(e.roadWorks?.userData.stats.kerbSegments||0),0),shoulderSegments:[...loaded.values()].reduce((n,e)=>n+(e.roadWorks?.userData.stats.shoulderSegments||0),0),markedFragments:[...loaded.values()].reduce((n,e)=>n+(e.roadWorks?.userData.stats.markedFragments||0),0),dashCount:[...loaded.values()].reduce((n,e)=>n+(e.roadWorks?.userData.stats.dashCount||0),0),availableLaneTaggedWays:roadWorksIndex?.counts.laneTaggedWays||0,availableBridges:roadWorksIndex?.counts.elevatedBridgeWays||0,loadedBridges:loadedBridges.size,loadedBridgePiers:[...loadedBridges.values()].reduce((n,g)=>n+(g.userData.piers||0),0),constructionDeferredWays:roadWorksIndex?.counts.constructionDeferredWays||0,tunnelDeferredWays:roadWorksIndex?.counts.tunnelDeferredWays||0,selectedBridge:selectedBridgeId,sourceCenterlinesUnchanged:true,pinnedTileReceiptsUnchanged:true,heightStatus:'estimate',collision:false,engineered:false},roadGradeReview:{available:roadGradeReview?.records.length||0,selected:gradeWaySelection,geometryAdded:false},fullRoadSearch:{available:fullRoadIndex?.roadCount||0,pending:pendingRoadFocus?.sourceId||null},buildingLabels:{enabled:document.querySelector('#landmarkLabels').checked,available:landmarkRecords.length,visible:labelVisibleCount,namePolicy:'exact-retained-source-names'},constructionReview:{taggedWays:constructionIndex?.records.length||0,overlay:document.querySelector('#constructionOverlay').checked,activeSiteClaim:false,sourceSegments:[...loaded.values()].reduce((n,e)=>n+e.construction.userData.sourceSegments,0),selectedRoad:roadSelection},atmosphere:skyState,waterVisible,waterReach:waterSelection,sourceLocationsUnchanged:true,pointLights:0,mappedTrees:[...loaded.values()].reduce((n,e)=>n+e.details.userData.mappedTrees,0),mappedLamps:[...loaded.values()].reduce((n,e)=>n+e.details.userData.mappedLamps,0)},sourceDetails:[...loaded.values()].reduce((n,e)=>n+(e.data.details?.length||0),0),totalTiles:tiles.length,loadedTileIds:[...loaded.keys()],failedTiles:failed.size,activeLoads:active+sidecarsLoading,focusedBuilding:buildingFocus?.sourceId||null};if(manifest.city.id==='nakuru')window.__nakuru3d=window.__sourceCity3d;}});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
document.querySelector('#cbd').onclick=()=>{if(views.length)goto(...views[0].latLon);};
document.querySelector('#origin').onclick=()=>{if(views.length>1)goto(...views[1].latLon);};
document.querySelector('#top').onclick=()=>applyCameraView('plan');
document.querySelector('#heightColors').onchange=()=>{for(const e of loaded.values()){for(const role of ['base','landmarks']){const old=e.group.children.find(o=>o.userData.buildingBatch===role);if(old){e.group.remove(old);old.geometry.dispose();}e.group.add(makeBuildings(e.data,role));}applyPolishOptions(e.polish);}};
document.querySelector('#detailsLayer').onchange=e=>{detailsVisible=e.target.checked;applyCitySurfaceOptions();if(!detailsVisible)clearWaterFocus();for(const v of loaded.values()){applyPolishOptions(v.polish);v.roadFurniture.visible=detailsVisible;v.details.visible=detailsVisible;v.calming.visible=detailsVisible&&document.querySelector('#mappedCalming').checked;v.furniture.visible=detailsVisible&&document.querySelector('#furnishingLayer').checked;}};
document.querySelector('#inspect').onchange=e=>document.body.classList.toggle('inspecting',e.target.checked);
function clearBuildingFocus(){document.body.classList.remove('buildingSelected');buildingFocus=null;selectionOwner=null;if(selectionOutline){scene.remove(selectionOutline);selectionOutline.geometry.dispose();selectionOutline.material.dispose();selectionOutline=null;}document.querySelector('#pick').style.display='none';}
function inspectBuilding(b,group){
 document.body.classList.add('buildingSelected');selectionOwner=group.userData.tileId;
 const panel=document.querySelector('#pick'),design=appearance.style(manifest.city.id,b),tags=b.tags||{};panel.replaceChildren();
 const authored=tileLandmarkKind(manifest.city.id,b)||b.profile;
 const lines=[...(buildingFocus?.sourceId===b.sourceId&&buildingFocus.evidenceNodeSourceId?['Mountain Mall: source POI '+buildingFocus.evidenceNodeSourceId+' lies inside this unnamed building; association is not an explicit source relation.']:[]),...(b.profile==='kasarani'?['Stadium ring and opening retained; 9.6 m default height and sloping canopy study are illustrative, not a measured roof reconstruction.']:[]),...(authored?['Reference-informed landmark study · source footprint/height; facade detail illustrative']:[]),b.name||'Unnamed source building',b.sourceId,`${b.heightM.toFixed(1)} m · ${b.heightStatus}`,authored?`Colour: reference-informed palette · source building:colour=${tags['building:colour']||'absent'}`:`Wall colour: ${design.colorStatus} · roof colour: ${design.roofColorStatus}`,authored?'Facade: reference-informed study · openings, columns and roof details approximate':`Facade: ${design.materialStatus} · pattern/bay dimensions illustrative`,tags['building:levels']?`Source levels: ${tags['building:levels']} (unverified map tag)`:'Source building:levels absent; visual floor rhythm is estimated',tags['building:material']?`Source material: ${tags['building:material']} (unverified map tag)`:'Source facade material absent; palette is illustrative',b.profile==='amphitheatre'?'Conical roof study inside the source part plan; pitch is an estimate':tags['roof:shape']?`Source roof:shape=${tags['roof:shape']} · shape not reconstructed; current roof is a flat estimate`:'Roof shape and ground elevation unverified'];
 for(const text of lines){const el=document.createElement('p');el.textContent=text;panel.append(el);}
 const source=document.createElement('a');source.textContent='Original mapped object ↗';source.href='https://www.openstreetmap.org/'+b.sourceId;source.target='_blank';source.rel='noopener noreferrer';panel.append(source);panel.style.display='block';
 if(selectionOutline){scene.remove(selectionOutline);selectionOutline.geometry.dispose();selectionOutline.material.dispose();}
 const points=b.footprint.map(([x,y])=>group.localToWorld(new THREE.Vector3(x,b.heightM+.08,-y))),g=new THREE.BufferGeometry().setFromPoints(points);
 selectionOutline=new THREE.LineLoop(g,new THREE.LineBasicMaterial({color:0xe0bd77,depthTest:false}));selectionOutline.renderOrder=3;selectionOutline.userData.physical=false;scene.add(selectionOutline);
}
function applyBuildingFocus(){if(!buildingFocus||selectionOutline)return;const entry=loaded.get(buildingFocus.tileId),b=entry?.data.buildings.find(b=>b.sourceId===buildingFocus.sourceId)||(entry&&(cityPolishIndex?.landmarks||[]).find(b=>b.sourceId===buildingFocus.sourceId&&b.tileId===entry.summary.id));if(b){entry.group.updateMatrixWorld(true);inspectBuilding(b,entry.group);}}
function focusBuilding(focus){
 goto(...focus.latLon);buildingFocus=focus;const [x,y]=project(...focus.latLon),distance=Math.max(45,Math.min(2000,Math.max(focus.spanM,focus.heightM)*1.8));
 controls.target.set(x,focus.heightM*.35,-y);camera.position.set(x+distance*.7,focus.heightM*.35+distance*.6,-y+distance*.8);updateCityControls();
 document.querySelector('#buildingMatch').value=focus.sourceId;const panel=document.querySelector('#pick');panel.textContent='Loading mapped building '+focus.sourceId+'…';panel.style.display='block';applyBuildingFocus();
}
function populateLandmarkMenu(source,target){
 const labels={
  'way/123414928':'KICC · Kenyatta International Convention Centre',
  'way/123414930':'KICC Amphitheatre',
  'way/1579741701':'Times Tower', 'relation/3224460':'Parliament Buildings',
  'way/1585904862':'Kenya National Archives', 'way/1393762602':'Afya Centre',
  'way/101987509':'Teleposta Towers', 'way/222009878':'Nyayo House',
  'way/140320795':'Jamia Mosque', 'way/123357804':'McMillan Memorial Library · main outline',
  'way/123357801':'McMillan Library · additional outline 1', 'way/123357803':'McMillan Library · additional outline 2',
  'way/1548466192':'Airtel Centre · Parkside Towers', 'way/895826899':'Sameer Business Park · campus view',
  'way/663146547':'Panari Sky Centre', 'way/456321428':'Nextgen Shopping Mall',
  'way/1228202050':'Emara Ole-Sereni · tower', 'way/150473477':'Ole-Sereni · mapped lower wing',
  'way/1212822215':'Garden City Mall · area camera reference only', 'way/321619732':'TRM · Thika Road Mall',
  'way/1075984950':'Mountain Mall · POI-matched building', 'relation/2353087':'Kasarani Stadium · Moi International Sports Centre',
  'node/473447881':'Safari Park Hotel · POI camera reference only',
  'reference:otc-area':'OTC / Wholesale Mall area · camera reference only',
 };
 const sections=[['KICC & neighbours',['way/123414928','way/123414930','way/1579741701','relation/3224460']],
  ['CBD landmarks',['way/1585904862','way/1393762602','way/101987509','way/222009878','way/140320795','way/123357804','way/123357801','way/123357803']],
  ['Mombasa Road corridor',['way/1548466192','way/895826899','way/663146547','way/456321428','way/150473477','way/1228202050']],
  ['Thika Road · A2 corridor',['way/1212822215','way/321619732','way/1075984950','relation/2353087','node/473447881']],
  ['Area references · camera only',['reference:otc-area']]];
 const available=new Set([...source.options].map(o=>o.value));
 target.replaceChildren(new Option('Choose a landmark…',''));
 for(const [title,ids]of sections){const group=document.createElement('optgroup');group.label=title;
  for(const id of ids)if(available.has(id))group.append(new Option(labels[id],id));
  if(group.children.length)target.append(group);
 }
}
function buildingFocusRecord(id){return (manifest.buildingIndex||[]).find(b=>b.sourceId===id)||supplementalBuildingFocus.find(b=>b.sourceId===id);}
function searchBuildings(){const q=document.querySelector('#buildingSearch').value.trim().toLocaleLowerCase(),select=document.querySelector('#buildingMatch');select.replaceChildren(new Option('Choose a source building…',''));
 const matches=q.length>=2?[...(manifest.buildingIndex||[]),...supplementalBuildingFocus].filter(b=>((b.name+' '+b.sourceId).toLocaleLowerCase().includes(q)||landmarkAliasMatches(manifest.city.id,b,q))):[];
 for(const b of matches.slice(0,40))select.add(new Option((b.name||'Unnamed tagged-height building')+' · '+b.sourceId,b.sourceId));
 document.querySelector('#buildingGo').disabled=matches.length===0;
 document.querySelector('#buildingMatches').textContent=q.length<2?'Enter at least two characters.':`${matches.length} source matches${matches.length>40?' · showing first 40; refine search':''}. Names/height tags are unverified map evidence.`;
}
const ray=new THREE.Raycaster();let down=null;
renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
renderer.domElement.addEventListener('pointerup',e=>{if(!document.querySelector('#inspect').checked||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);const meshes=[];for(const v of loaded.values())v.group.traverse(o=>{if(o.userData.ranges&&o.visible&&o.parent?.visible&&o.parent?.parent?.visible!==false)meshes.push(o);});const hit=ray.intersectObjects(meshes)[0],panel=document.querySelector('#pick');if(!hit){clearBuildingFocus();return;}const range=hit.object.userData.ranges.find(r=>hit.faceIndex>=r.start&&hit.faceIndex<r.end);if(!range)return;clearBuildingFocus();const entry=[...loaded.values()].find(e=>e.group===hit.object.parent||e.group.getObjectById(hit.object.id)===hit.object);if(entry){entry.group.updateMatrixWorld(true);inspectBuilding(range.model,entry.group);}});

try{
 const response=await fetch('./index.json',{cache:'no-store'});if(!response.ok)throw Error(`Manifest HTTP ${response.status}`);
 const manifestBytes=await response.arrayBuffer();manifestDigest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',manifestBytes))].map(v=>v.toString(16).padStart(2,'0')).join('');manifest=JSON.parse(new TextDecoder().decode(manifestBytes));
 if(manifest.navigationReady!==false||manifest.constructionReady!==false||!['nakuru-source-3d-massing-study','source-city-3d-massing-study'].includes(manifest.kind))throw Error('Invalid construction-study readiness/schema');
 // Old Nakuru manifests remain viewable; only that legacy kind permits fallback.
 if(!manifest.city&&manifest.kind==='nakuru-source-3d-massing-study')manifest.city={id:'nakuru',name:'Nakuru',views:[{label:'CBD view',latLon:[-.2831,36.0699]},{label:'South view',latLon:[-.3031,36.08]}]};
 if(manifest.city.id==='nairobi'){const r=await fetch('./source_city_polish.json');if(r.ok)cityPolishIndex=validateCityPolish(await r.json(),manifest,manifestDigest);}
 const city=manifest.city,receipt=manifest.sourceReceipt,origin=manifest.sourceFrameOriginLatLon;
 if(!city||!['nakuru','kisumu','eldoret','kakamega','nairobi','mombasa'].includes(city.id)||receipt?.id!==(city.id==='nairobi'?'nairobi-upload-xml':city.id==='mombasa'?'mombasa-mirror-xml':`${city.id}-bbbike-xml`))throw Error('Source receipt/city identity mismatch');
 if(!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite)||Math.abs(origin[0])>85||Math.abs(origin[1])>180||JSON.stringify(origin)!==JSON.stringify(receipt.originLatLon))throw Error('Invalid or mismatched city source frame');
 if(manifest.kind==='nakuru-source-3d-massing-study'&&city.id!=='nakuru')throw Error('Legacy Nakuru study cannot be relabeled');
 if(city.id==='mombasa'){buildingMaterial.dispose();buildingMaterial=appearance.facadeMaterial(THREE,{city:'mombasa'});}
 views=city.views;
 if(!Array.isArray(views)||views.length!==2||!views.every(v=>Array.isArray(v.latLon)&&v.latLon.length===2&&v.latLon.every(Number.isFinite)&&Math.abs(v.latLon[0])<=85&&Math.abs(v.latLon[1])<=180))throw Error('Invalid city viewing positions');
 cellSize=manifest.cellSizeM??1000;if(![1000,2000,4000].includes(cellSize))throw Error('Invalid source-cell size');
 [refLat,refLon]=origin;cos=Math.cos(refLat*Math.PI/180);
 if(city.id==='nairobi'){groundMaterial.color.setHex(CITY_GROUND_COLOR);citySurfaceGroup=makeCitySurface(THREE,cityPolishIndex?.surfaceAreas||[],surfaceMaterial);scene.add(citySurfaceGroup);applyCitySurfaceOptions();}
 document.title=`${city.name} · 3D construction study`;
 document.querySelector('#roadBends').checked=city.id==='nakuru';
 const scope=document.querySelector('#sourceCoverage');scope.hidden=!receipt.coverageSummary;scope.textContent=receipt.coverageSummary||'';
 if(city.id==='nakuru'){document.querySelector('#buildingSearch').placeholder='Westside Mall, Gate House, way/…';document.querySelector('#allRoadSearch').placeholder='Kenyatta, Kanu Street, way/…';document.querySelector('#waterSearch').placeholder='River name, stream, source ID…';}
 if(city.id==='mombasa'){document.querySelector('#buildingSearch').placeholder='MacKinnon Market, Cotts House, way/…';document.querySelector('#allRoadSearch').placeholder='Moi Avenue, Digo Road, Makupa, way/…';document.querySelector('#waterSearch').placeholder='Tudor, creek, channel, source ID…';}
 document.querySelector('#cityLabel').textContent=`AURAFLEET / ${city.name.toUpperCase()} · FIRST MODELS`;
 document.querySelector('#cityName').textContent=city.name;
 document.querySelector('#cbd').textContent=views[0].label;document.querySelector('#origin').textContent=views[1].label;
 tiles=manifest.tiles;controls.maxTargetRadius=Math.max(150000,...tiles.map(t=>Math.hypot(t.grid[0]*cellSize,t.grid[1]*cellSize)+cellSize*3));highestBuildingM=(manifest.buildingIndex||[]).reduce((height,b)=>Math.max(height,Number.isFinite(b.heightM)?b.heightM:0),9.6);
 document.querySelector('#buildingSearch').oninput=searchBuildings;
 document.querySelector('#buildingSearchForm').onsubmit=e=>{e.preventDefault();const select=document.querySelector('#buildingMatch'),id=select.value||select.options[1]?.value,b=buildingFocusRecord(id);if(b){select.value=id;focusBuilding(b);}};
 document.querySelector('#buildingMatch').onchange=e=>{const b=buildingFocusRecord(e.target.value);if(b)focusBuilding(b);};
 supplementalBuildingFocus=(cityPolishIndex?.landmarks||[]).map(b=>{const n=b.footprint.length,cx=b.footprint.reduce((s,p)=>s+p[0],0)/n,cy=b.footprint.reduce((s,p)=>s+p[1],0)/n,xs=b.footprint.map(p=>p[0]),ys=b.footprint.map(p=>p[1]);return {...b,latLon:[b.originLatLon[0]+cy/6371008.8*180/Math.PI,b.originLatLon[1]+cx/(6371008.8*Math.cos(b.originLatLon[0]*Math.PI/180))*180/Math.PI],spanM:Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)),anchorStatus:'mean-of-source-part-vertices-camera-only'};});
 supplementalBuildingFocus.push(...(cityPolishIndex?.buildingViews||[]));
 searchBuildings();initLandmarkLabels();
 const landmarkViews=document.querySelector('#polishLandmarkView');
 const studyRecords=(cityPolishIndex?.landmarks||[]).filter(b=>['kicc','amphitheatre','parliament','parkside-tower','emara','ole-sereni','kasarani'].includes(b.profile));
 for(const b of studyRecords)landmarkViews.add(new Option((b.profile==='ole-sereni'?'Ole-Sereni · mapped lower wing':b.name)+' · '+b.sourceId,b.sourceId));
 for(const v of cityPolishIndex?.views||[])landmarkViews.add(new Option(v.name+(v.cameraOnly?' · camera reference only':' · source campus view'),v.sourceId));
 for(const v of cityPolishIndex?.buildingViews||[])landmarkViews.add(new Option(v.name+' · POI-matched source building',v.sourceId));
 for(const b of manifest.buildingIndex||[])if(city.id==='nairobi'&&(landmarkAliasMatches(city.id,b,'')||['way/1579741701','way/1585904862'].includes(b.sourceId)))landmarkViews.add(new Option(b.name+' · '+b.sourceId,b.sourceId));
 if(city.id==='nairobi')landmarkViews.add(new Option('OTC / Wholesale Mall area · camera reference only','reference:otc-area'));
 landmarkViews.onchange=()=>{if(landmarkViews.value==='reference:otc-area'){clearBuildingFocus();goto(-1.2850,36.8303);const panel=document.querySelector('#pick');panel.textContent='OTC / Wholesale Mall area — approximate user-supplied camera reference, not a mapped building match. No façade or map identity is asserted. Racecourse/Tuskys candidates are not substituted.';panel.style.display='block';return;}const compound=(cityPolishIndex?.views||[]).find(v=>v.sourceId===landmarkViews.value);if(compound){clearBuildingFocus();goto(...compound.latLon);const [x,y]=project(...compound.latLon),d=Math.max(100,compound.spanM*1.25);controls.target.set(x,compound.heightM*.35,-y);camera.position.set(x+d*.4,d*.8,-y+d*.7);updateCityControls();const panel=document.querySelector('#pick');panel.textContent=compound.cameraOnly?compound.name+' · '+compound.sourceId+' — '+compound.description:compound.name+' · '+compound.sourceId+' — mapped commercial parcel, not a single building. Five retained, fully-contained building plans get contextual facade studies; individual tenant identities and current operation are not asserted.';panel.style.display='block';return;}const b=studyRecords.find(b=>b.sourceId===landmarkViews.value);if(!b){const source=buildingFocusRecord(landmarkViews.value);if(source)focusBuilding(source);return;}focusBuilding(buildingFocusRecord(b.sourceId));};
 // Keep landmark navigation in the main menu, not buried below sky controls.
 const landmarkMenu=document.querySelector('#landmarkMenu');
 populateLandmarkMenu(landmarkViews,landmarkMenu);
 document.querySelector('#landmarkQuickMenu').hidden=landmarkMenu.options.length<=1;
 const focusLandmark=landmarkViews.onchange;
 landmarkViews.onchange=()=>{landmarkMenu.value=landmarkViews.value;focusLandmark();};
 landmarkMenu.onchange=()=>{landmarkViews.value=landmarkMenu.value;focusLandmark();};
 const places=document.querySelector('#sourcePlace');places.replaceChildren(new Option('Choose a mapped place…',''));
 for(const p of manifest.places||[]){const o=new Option(p.name+' · '+p.sourceId,p.sourceId);places.add(o);}
 places.onchange=()=>{const p=(manifest.places||[]).find(p=>p.sourceId===places.value);if(p)goto(...p.latLon);};
 const areas=document.querySelector('#sourceArea');areas.replaceChildren(new Option('Choose any retained source tile…',''));
 for(const t of tiles)areas.add(new Option(t.id+' · '+t.buildings+' buildings',t.id));
 areas.onchange=()=>{const t=tiles.find(t=>t.id===areas.value);if(t)goto(...t.originLatLon);};
 document.querySelector('#coverageSummary').textContent=`Full source: ${tiles.length} retained tiles · ${manifest.sourceCounts?.node?.toLocaleString()||'—'} nodes. Click the coverage grid to load an area. Not a road map or administrative boundary.`;
 started=true;goto(...views[0].latLon);loadAuthorityEvidence(city.id);loadConstructionIndex(city.id);loadFullRoadIndex();loadRoadGradeReview(city.id);loadRoadWorks(city.id);loadRoadFurniture(city.id);loadLandscape(city.id);loadFurnishings(city.id);
}catch(e){manifest=null;started=false;fail(e);}

function updateEnvironment(){
 document.querySelector('#roadFurnitureLighting').checked=document.querySelector('#mappedLamps').checked;
 detailPresentation={cover:document.querySelector('#mappedCover').checked,forest:document.querySelector('#mappedForest').checked,trees:document.querySelector('#mappedTrees').checked,lamps:document.querySelector('#mappedLamps').checked,water:waterVisible,dusk:document.querySelector('#duskPreview').checked};
 const dusk=detailPresentation.dusk;skyLight.intensity=natural.ambientIntensity*(dusk?.45:1);sun.intensity=natural.sunIntensity*(dusk?.22:1);
 scene.background.set(dusk?'#7c8b9b':natural.sky);scene.fog.color.copy(scene.background);
 for(const e of loaded.values()){setDetailPresentation(e.details,detailPresentation);applyPolishOptions(e.polish);}
}
for(const id of ['mappedCover','mappedForest','mappedTrees','mappedLamps','duskPreview'])document.querySelector('#'+id).onchange=updateEnvironment;

function showPanel(name,{focus=false}={}){document.querySelector('#menuSection').value=name;for(const tab of document.querySelectorAll('[role=tab]')){const active=tab.dataset.panel===name;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;document.querySelector('#panel'+tab.dataset.panel).hidden=!active;if(active&&focus)tab.focus();}}
document.querySelector('#menuSection').onchange=e=>{showPanel(e.target.value);document.querySelector('#panel'+e.target.value).scrollIntoView({block:'start'});};
const menuTabs=[...document.querySelectorAll('#menuTabs [role=tab]')];
menuTabs.forEach((tab,i)=>{tab.onclick=()=>showPanel(tab.dataset.panel);tab.onkeydown=e=>{let next;if(e.key==='ArrowRight')next=(i+1)%menuTabs.length;else if(e.key==='ArrowLeft')next=(i+menuTabs.length-1)%menuTabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=menuTabs.length-1;if(next!==undefined){e.preventDefault();showPanel(menuTabs[next].dataset.panel,{focus:true});}};});
document.querySelector('#menuToggle').onclick=()=>{const body=document.querySelector('#menuBody'),button=document.querySelector('#menuToggle');body.hidden=!body.hidden;button.setAttribute('aria-expanded',String(!body.hidden));button.textContent=body.hidden?'+':'−';button.setAttribute('aria-label',body.hidden?'Expand map menu':'Collapse map menu');};
function clearWaterFocus(){waterSelection='';document.querySelector('#waterReach').value='';if(waterOutline){scene.remove(waterOutline);waterOutline.geometry.dispose();waterOutline.material.dispose();waterOutline=null;}document.querySelector('#waterEvidence').textContent='Select a loaded source reach to inspect its evidence.';}
function refreshWaterMenu(){
 const records=loadedWaterways(loaded.values()),query=document.querySelector('#waterSearch').value.trim().toLocaleLowerCase(),matches=records.filter(r=>(r.name+' '+r.type+' '+r.sourceId).toLocaleLowerCase().includes(query)),signature=matches.map(r=>r.key).join('|');
 if(signature!==waterOptionsKey){waterOptionsKey=signature;const select=document.querySelector('#waterReach');select.replaceChildren(new Option('Choose a loaded source reach…',''));for(const r of matches)select.add(new Option(r.name+' · '+r.type+' · '+r.sourceId,r.key));if(matches.some(r=>r.key===waterSelection))select.value=waterSelection;}
 const counts=document.querySelector('#waterCounts'),label=`${matches.length} matching / ${records.length} loaded source reaches · not a complete river network`;if(counts.textContent!==label)counts.textContent=label;
 if(waterSelection&&!matches.some(r=>r.key===waterSelection))clearWaterFocus();
}
document.querySelector('#waterSearch').oninput=refreshWaterMenu;
document.querySelector('#waterLayer').onchange=e=>{waterVisible=e.target.checked;if(!waterVisible)clearWaterFocus();detailPresentation.water=waterVisible;for(const v of loaded.values())setDetailPresentation(v.details,detailPresentation);};
document.querySelector('#waterReach').onchange=e=>{
 const r=loadedWaterways(loaded.values()).find(r=>r.key===e.target.value);clearWaterFocus();if(!r)return;clearRoadGradeFocus();clearBuildingFocus();waterSelection=r.key;document.querySelector('#waterReach').value=r.key;const entry=loaded.get(r.tileId),f=r.feature;entry.group.updateMatrixWorld(true);
 const anchor=f.points[Math.floor(f.points.length/2)],point=entry.group.localToWorld(new THREE.Vector3(anchor[0],0,-anchor[1]));controls.target.copy(point);camera.position.set(point.x+150,180,point.z+210);updateCityControls();
 const geometry=new THREE.BufferGeometry().setFromPoints(f.points.map(([x,y])=>entry.group.localToWorld(new THREE.Vector3(x,.24,-y))));waterOutline=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:0xe3c17e,depthTest:false}));waterOutline.renderOrder=3;scene.add(waterOutline);
 const width=waterWidth(f),panel=document.querySelector('#waterEvidence');panel.replaceChildren();for(const text of [r.name,r.sourceId+' · '+r.type,`Ribbon: ${width.metres} m · ${width.status}`,'Source centerline unchanged. Ripples are artistic, not measured flow.']){const p=document.createElement('p');p.textContent=text;panel.append(p);}const a=document.createElement('a');a.href='https://www.openstreetmap.org/'+r.sourceId;a.textContent='Original mapped waterway ↗';a.target='_blank';a.rel='noopener noreferrer';panel.append(a);
};
async function loadAuthorityEvidence(cityId){
 const panel=document.querySelector('#authorityEvidence'),select=document.querySelector('#authorityView');if(cityId!=='nairobi'){panel.textContent='This document review concerns Nairobi; no authority geometry is asserted for this city.';select.disabled=true;return;}
 try{const response=await fetch('./nairobi_authority_evidence.json',{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(data.schemaVersion!==1||data.geometryAccepted!==false||!Array.isArray(data.sources)||!Array.isArray(data.referenceViews))throw Error('invalid document evidence schema');authorityData=data;panel.replaceChildren();
 for(const source of data.sources){const card=document.createElement('article');card.className='evidenceCard';const title=document.createElement('h3');title.textContent=source.title;card.append(title);for(const text of [source.publisher+' · '+(source.documentDate||'date not established'),source.section,source.evidence,source.geometryGap]){const p=document.createElement('p');p.textContent=text;card.append(p);}const a=document.createElement('a'),url=new URL(source.url);if(url.protocol!=='https:'||!['kura.go.ke','kenha.co.ke','nema.go.ke','www.afdb.org','maps.krb.go.ke','energydata.info'].includes(url.hostname))throw Error('invalid authority URL');a.href=url.href;a.textContent='Read original authority document ↗';a.target='_blank';a.rel='noopener noreferrer';card.append(a);panel.append(card);}
 for(const view of data.referenceViews){if(!Array.isArray(view.latLon)||view.latLon.length!==2||!view.latLon.every(Number.isFinite)||Math.abs(view.latLon[0])>85||Math.abs(view.latLon[1])>180)throw Error('invalid reference coordinate');select.add(new Option(view.name,view.id));}document.querySelector('#authorityViewEvidence').textContent=data.referenceViewStatus;
 }catch(error){panel.textContent='Authority document review unavailable: '+error.message+'. No geometry or progress has been inferred.';select.disabled=true;}
}
document.querySelector('#authorityView').onchange=e=>{const view=authorityData?.referenceViews.find(v=>v.id===e.target.value);if(view){clearWaterFocus();goto(...view.latLon);document.querySelector('#authorityViewEvidence').textContent=view.name+' · '+authorityData.referenceViewStatus;}};

document.querySelector('#skyView').onclick=()=>{clearRoadGradeFocus();clearBuildingFocus();const t=controls.target.clone();controls.target.set(t.x,60,t.z);camera.position.set(t.x+700,180,t.z+950);updateCityControls();};

function clearRoadFocus(){roadSelection='';document.querySelector('#roadMatch').value='';document.querySelector('#roadEvidence').textContent='Choose a loaded source fragment to inspect its width, surface and original nodes.';if(roadOutline){scene.remove(roadOutline);roadOutline.geometry.dispose();roadOutline.material.dispose();roadOutline=null;}}
function appendEvidence(panel,lines,sourceId){panel.replaceChildren();for(const text of lines){const p=document.createElement('p');p.textContent=text;panel.append(p);}const link=document.createElement('a');link.href='https://www.openstreetmap.org/'+sourceId;link.textContent='Original mapped way ↗';link.target='_blank';link.rel='noopener noreferrer';panel.append(link);}
function refreshRoadMenu(){const query=document.querySelector('#roadSearch').value,key=query+'|'+[...loaded.keys()].join('|');if(key===roadOptionsKey)return;roadOptionsKey=key;
 const {matches,total}=loadedRoadMatches(loaded.values(),query),select=document.querySelector('#roadMatch');select.replaceChildren(new Option(total?'Choose a road…':'No loaded roads match…',''));for(const r of matches)select.add(new Option((r.road.name||'Unnamed road')+' · '+r.road.sourceId+' · nodes '+r.road.startNodeIndex+'–'+r.road.endNodeIndex,r.key));if(matches.some(r=>r.key===roadSelection))select.value=roadSelection;else if(roadSelection)clearRoadFocus();
 select.disabled=total===0;
 document.querySelector('#roadCounts').textContent=`${total} ${query.trim()?'matching':'available'} loaded road fragments · showing ${matches.length}. ${total>matches.length?'Type a name or source ID to narrow the list.':'Choose a road to inspect and frame it.'} Only nearby loaded roads are listed.`;
}
document.querySelector('#roadSearch').oninput=refreshRoadMenu;
document.querySelector('#roadMatch').onchange=e=>{pendingRoadFocus=null;focusRoadFragment(loadedRoadMatches(loaded.values(),document.querySelector('#roadSearch').value).matches.find(r=>r.key===e.target.value));};
function focusRoadFragment(selected){clearRoadGradeFocus();clearRoadFocus();if(!selected)return;clearBuildingFocus();clearWaterFocus();roadSelection=selected.key;document.querySelector('#roadMatch').value=roadSelection;const entry=loaded.get(selected.tileId),r=selected.road;entry.group.updateMatrixWorld(true);const anchor=r.points[Math.floor(r.points.length/2)],p=entry.group.localToWorld(new THREE.Vector3(anchor[0],0,-anchor[1]));controls.target.copy(p);camera.position.set(p.x+150,170,p.z+220);updateCityControls();const geometry=new THREE.BufferGeometry().setFromPoints(r.points.map(([x,y])=>entry.group.localToWorld(new THREE.Vector3(x,.12,-y))));roadOutline=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:0xeec079}));scene.add(roadOutline);
 appendEvidence(document.querySelector('#roadEvidence'),[r.name||'Unnamed source road',r.sourceId+' · '+r.highway,`Compiled width ${r.widthM} m · ${r.widthStatus}`,`Source surface: ${r.surface} · visual material: ${materialKey(r)}`,`Original node interval ${r.startNodeIndex}–${r.endNodeIndex}; no extra edges, junctions or grading added.`],r.sourceId);
}
async function loadConstructionIndex(cityId){const select=document.querySelector('#constructionWay'),overlay=document.querySelector('#constructionOverlay');if(!Object.hasOwn(constructionUrls,cityId)){select.replaceChildren(new Option('No construction index asserted for this city',''));select.disabled=true;overlay.checked=false;overlay.disabled=true;return;}
 try{const response=await fetch(constructionUrls[cityId],{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);constructionIndex=validateConstructionIndex(await response.json(),manifest.sourceReceipt);select.replaceChildren(new Option('Choose a source-tagged construction way…',''));for(const r of constructionIndex.records)select.add(new Option((r.name||r.sourceId)+' · '+r.renderStatus,r.sourceId));select.disabled=constructionIndex.records.length===0;overlay.disabled=constructionIndex.counts.eligibleFlatReviewWays===0;document.querySelector('#constructionCounts').textContent=`${constructionIndex.counts.sourceTaggedWays} tagged ways · ${constructionIndex.counts.eligibleFlatReviewWays} flat review candidates · ${constructionIndex.counts.gradeDeferredWays} grade-deferred · source date unknown`;
 for(const entry of loaded.values()){disposeConstructionReview(entry.construction);entry.construction=makeConstructionReview(THREE,entry.data,constructionIndex);entry.construction.visible=overlay.checked;entry.group.add(entry.construction);}
 }catch(error){select.replaceChildren(new Option('Source construction review unavailable',''));select.disabled=true;overlay.checked=false;overlay.disabled=true;document.querySelector('#constructionEvidence').textContent=error.message+'. No worksite or geometry inferred.';}
}
document.querySelector('#constructionOverlay').onchange=e=>{for(const entry of loaded.values())entry.construction.visible=e.target.checked;};
document.querySelector('#constructionWay').onchange=e=>{const r=constructionIndex?.records.find(r=>r.sourceId===e.target.value);if(!r)return;goto(...r.latLon);document.querySelector('#constructionOverlay').checked=r.renderStatus==='eligible-source-fragment-review-only';for(const entry of loaded.values())entry.construction.visible=document.querySelector('#constructionOverlay').checked;
 appendEvidence(document.querySelector('#constructionEvidence'),[r.name||r.sourceId,r.status,r.renderStatus,JSON.stringify(r.tags),`Camera anchor: source node/${r.anchorNodeId}. Source snapshot date unknown; this is not current progress, closure or site-safety advice.`,r.renderStatus==='grade-deferred-camera-only'?'No bridge, deck, ramp or missing connection has been constructed here.':'Dashed review line uses only existing exact source fragments; it is not lane paint, barriers or live works.'],r.sourceId);
};

function refreshFullRoadMenu(){if(!fullRoadIndex)return;const mode=document.querySelector('#roadTypeFilter').value,records=fullRoadIndex.records.filter(r=>mode==='all'||(mode==='paths')===isPath(r)),{matches,total}=roadSearchMatches(records,document.querySelector('#allRoadSearch').value),select=document.querySelector('#allRoadMatch'),previous=select.value;
 select.replaceChildren(new Option(total?'Choose a road anywhere in the map…':'No matching source roads…',''));for(const r of matches)select.add(new Option((r.name||'Unnamed road')+' · '+r.highway+' · '+r.sourceId,r.sourceId));if(matches.some(r=>r.sourceId===previous))select.value=previous;select.disabled=total===0;
 document.querySelector('#allRoadCounts').textContent=`${total.toLocaleString()} matching / ${fullRoadIndex.roadCount.toLocaleString()} indexed source ways · showing ${matches.length}. ${total>matches.length?'Refine your search for more results.':''}`;
}
async function loadFullRoadIndex(){try{const response=await fetch('./source_road_index.json',{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);fullRoadIndex=validateRoadSearchIndex(await response.json(),manifest,manifestDigest);document.querySelector('#pathCoverage').textContent=`${fullRoadIndex.records.filter(isPath).length} distinct rendered source path/footway/steps/cycleway ways across this extract. Steps remain flat pending surveyed grades.`;refreshFullRoadMenu();}catch(error){document.querySelector('#allRoadMatch').replaceChildren(new Option('Full-map road search unavailable',''));document.querySelector('#allRoadMatch').disabled=true;document.querySelector('#allRoadCounts').textContent=error.message+'. Nearby-road selection is still available; no substitute roads loaded.';}}
document.querySelector('#allRoadSearch').oninput=()=>{clearTimeout(roadSearchTimer);roadSearchTimer=setTimeout(refreshFullRoadMenu,120);};
document.querySelector('#allRoadMatch').onchange=e=>{const record=fullRoadIndex?.records.find(r=>r.sourceId===e.target.value);if(!record)return;goto(...record.latLon);pendingRoadFocus=record;document.querySelector('#roadSearch').value=record.sourceId;roadOptionsKey=null;refreshRoadMenu();document.querySelector('#roadEvidence').textContent='Loading source road '+record.sourceId+'…';applyFullRoadFocus();};
function applyFullRoadFocus(){if(!pendingRoadFocus)return;const record=pendingRoadFocus,entry=loaded.get(record.tileId);if(!entry){if(failed.has(record.tileId)){pendingRoadFocus=null;document.querySelector('#roadEvidence').textContent='Source tile could not load; no substitute geometry shown.';}return;}const road=entry.data.roads.find(r=>r.sourceId===record.sourceId&&r.startNodeIndex===record.startNodeIndex);
 pendingRoadFocus=null;if(!road||!road.nodeIds.includes(record.anchorNodeId)){document.querySelector('#roadEvidence').textContent='Road index/loaded source fragment mismatch; no substitute selected.';return;}focusRoadFragment({key:record.tileId+':'+road.sourceId+':'+road.startNodeIndex,tileId:record.tileId,road});
}

function clearRoadGradeFocus(){gradeWaySelection='';document.querySelector('#roadGradeWay').value='';document.querySelector('#roadGradeEvidence').textContent='Choose an unresolved source way. No bridge, deck, ramp, support or connection is inferred.';}
async function loadRoadGradeReview(cityId){const urls={nairobi:'./nairobi_road_review.json',nakuru:'./nakuru_road_review.json',eldoret:'./eldoret_road_review.json',kisumu:'./kisumu_road_review.json',kakamega:'./kakamega_road_review.json',mombasa:'./mombasa_road_review.json'};if(!Object.hasOwn(urls,cityId))return;document.querySelector('label[for=roadGradeWay]').textContent=cityId[0].toUpperCase()+cityId.slice(1)+' source way · camera only';document.querySelector('#roadGradeReview').hidden=false;const select=document.querySelector('#roadGradeWay');
 try{const response=await fetch(urls[cityId],{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);roadGradeReview=validateSourceRoadReview(await response.json(),manifest);select.replaceChildren(new Option('Choose an unresolved source way…',''));for(const r of roadGradeReview.records)select.add(new Option((r.name||'Unnamed source road')+' · '+r.tags.highway+' · '+r.sourceId,r.sourceId));select.disabled=roadGradeReview.records.length===0;document.querySelector('#roadGradeCounts').textContent=`${roadGradeReview.counts.deferredRoadWays} grade-deferred source ways · ${roadGradeReview.counts.constructionTaggedRoadWays} construction-tagged highway ways in this extract · snapshot date unknown`;
 if(!Object.hasOwn(constructionUrls,cityId)){
  document.querySelector('#constructionCounts').textContent=`${roadGradeReview.counts.constructionTaggedRoadWays} construction-tagged highway ways found in the pinned extract. This does not establish current construction activity or its absence.`;
  if(roadGradeReview.counts.constructionTaggedRoadWays===0){document.querySelector('#constructionWay').replaceChildren(new Option('0 construction-tagged road ways in this extract',''));document.querySelector('#constructionOverlay').checked=false;document.querySelector('#constructionOverlay').disabled=true;}
 }
 }catch(error){select.replaceChildren(new Option('Road-grade review unavailable',''));select.disabled=true;document.querySelector('#roadGradeEvidence').textContent=error.message+'. No substitute geometry or source evidence loaded.';}
}
document.querySelector('#roadGradeWay').onchange=e=>{const r=roadGradeReview?.records.find(r=>r.sourceId===e.target.value);gradeWaySelection=r?.sourceId||'';if(!r){document.querySelector('#roadGradeEvidence').textContent='Choose an unresolved source way. No bridge, deck, ramp, support or connection is inferred.';return;}goto(...r.latLon);gradeWaySelection=r.sourceId;document.querySelector('#roadGradeWay').value=r.sourceId;appendEvidence(document.querySelector('#roadGradeEvidence'),[r.name||'Unnamed source road',r.sourceId+' · '+r.tags.highway,r.renderStatus,JSON.stringify(r.tags),`Camera anchor: retained source node/${r.anchorNodeId}. ${r.nodeIds.length} original node references.`, 'This source way is not rendered as a flat road. No bridge deck, ramp, support or missing connection has been constructed. Source tags are unverified; this is not live works, routing or safety advice.'],r.sourceId);};

function updateRoadFinishStatus(){const stats=[...loaded.values()].reduce((s,e)=>{const b=e.roads.userData.bendStats;for(const key of Object.keys(s))s[key]+=b[key]||0;return s;},{addedBends:0,skippedObstacle:0,skippedJunction:0,skippedGeometry:0});document.querySelector('#roadFinishStatus').textContent=document.querySelector('#roadBends').checked?`${stats.addedBends} illustrative bend fills · ${stats.skippedObstacle} known obstacle / ${stats.skippedJunction} junction / ${stats.skippedGeometry} sharp or short-turn candidates withheld in loaded tiles. Original source centerlines and widths unchanged; not engineering.`:'Original per-edge road surfaces restored. No bend fills; source centerlines and widths unchanged.';}
document.querySelector('#roadBends').onchange=()=>{for(const entry of loaded.values()){entry.group.remove(entry.roads);entry.roads.traverse(o=>o.geometry?.dispose());entry.roads=makeRoads(entry.data);entry.group.add(entry.roads);}updateRoadFinishStatus();};

function clearBridgeFocus(){selectedBridgeId='';const sel=document.querySelector('#elevatedBridgeWay');if(sel)sel.value='';if(bridgeOutline){scene.remove(bridgeOutline);bridgeOutline.geometry.dispose();bridgeOutline.material.dispose();bridgeOutline=null;}}
function bridgeWanted(b){if(b.sourceId===selectedBridgeId)return true;const cx=Math.floor(controls.target.x/cellSize),cy=Math.floor(-controls.target.z/cellSize);return b.grids.some(([gx,gy])=>Math.max(Math.abs(gx-cx),Math.abs(gy-cy))<=2);}
function syncElevatedBridges({nearGrid=null,forceRebuild=false}={}){
 const enabled=document.querySelector('#roadBridgeDecks').checked;
 bridgeWorksGroup.visible=enabled;
 if(!manifest||!roadWorksIndex||!enabled){
  for(const g of loadedBridges.values())disposeRoadWorksGroup(g);
  loadedBridges.clear();
  return;
 }
 const wantedRecords=roadWorksIndex.elevatedBridges.filter(bridgeWanted);
 const wantedIds=new Set(wantedRecords.map(b=>b.sourceId));
 for(const [id,g] of loadedBridges){
  const overlapsNewTile=nearGrid&&roadWorksIndex.byId.get(id)?.grids.some(([gx,gy])=>Math.abs(gx-nearGrid[0])<=1&&Math.abs(gy-nearGrid[1])<=1);
  if(!wantedIds.has(id)||forceRebuild||overlapsNewTile){disposeRoadWorksGroup(g);loadedBridges.delete(id);}
 }
 const missing=wantedRecords.filter(b=>!loadedBridges.has(b.sourceId));
 if(!missing.length)return;
 const guard=createLoadedObstacleGuard(loaded.values()),laneMarkings=document.querySelector('#roadLaneMarkings').checked;
 for(const b of missing){
  const g=buildElevatedBridgeGroup(THREE,b,guard,roadBendMaterials,roadWorksMaterials,{laneMarkings,surfaceFrames:bridgeSurfaceFrameIndex.get(b.sourceId)});
  bridgeWorksGroup.add(g);
  loadedBridges.set(b.sourceId,g);
 }
}
function updateBulkRoadStatus(){
 const el=document.querySelector('#bulkRoadStatus');if(!el)return;
 const totals=[...loaded.values()].reduce((s,e)=>{const st=e.roadWorks?.userData.stats||{};s.j+=st.junctions||0;s.k+=st.kerbSegments||0;s.sh+=st.shoulderSegments||0;s.m+=st.markedFragments||0;s.d+=st.dashCount||0;return s;},{j:0,k:0,sh:0,m:0,d:0});
 const piers=[...loadedBridges.values()].reduce((n,g)=>n+(g.userData.piers||0),0);
 const bridgeMsg=roadWorksIndex?`${loadedBridges.size}/${roadWorksIndex.counts.elevatedBridgeWays} continuous 3D bridges loaded (${piers} clearance-checked piers)`:'bridge index pending';
 el.textContent=`Loaded tiles: ${totals.j} shared-node junctions · ${totals.k} kerb + ${totals.sh} shoulder edges · ${totals.m} lane-marked fragments (${totals.d} dashes) · ${bridgeMsg}. Visual estimates; pinned tile receipts unchanged.`;
}
function rebuildTileRoadWorks({includeBridges=false}={}){
 for(const entry of loaded.values()){
  disposeRoadWorksGroup(entry.roadWorks);
  entry.roadWorks=makeTileWorks(entry.data);
  entry.group.add(entry.roadWorks);
 }
 if(includeBridges)syncElevatedBridges({forceRebuild:true});
 updateBulkRoadStatus();
}
for(const id of ['roadJunctionFills','roadShouldersKerbs','roadLaneMarkings']){
 document.querySelector('#'+id).onchange=()=>rebuildTileRoadWorks({includeBridges:id==='roadLaneMarkings'});
}
document.querySelector('#roadBridgeDecks').onchange=()=>{syncElevatedBridges({forceRebuild:true});updateBulkRoadStatus();};
function refreshElevatedBridgeMenu(){
 const select=document.querySelector('#elevatedBridgeWay');if(!roadWorksIndex){select.disabled=true;return;}
 const {matches,total}=elevatedBridgeMatches(roadWorksIndex.elevatedBridges,document.querySelector('#elevatedBridgeSearch').value);
 select.replaceChildren(new Option(total?'Choose an estimated 3D bridge / flyover…':'No matching bridge ways…',''));
 for(const b of matches)select.add(new Option(`${b.name||'Unnamed bridge'} · ${b.highway} · +${b.deckHeightM.toFixed(1)} m · ${b.sourceId}`,b.sourceId));
 if(matches.some(b=>b.sourceId===selectedBridgeId))select.value=selectedBridgeId;
 select.disabled=total===0;
 document.querySelector('#elevatedBridgeCounts').textContent=`${total} matching / ${roadWorksIndex.counts.elevatedBridgeWays} bridge ways (${roadWorksIndex.counts.motorBridgeWays} motor · ${roadWorksIndex.counts.pathBridgeWays} foot/path · ${roadWorksIndex.counts.constructionDeferredWays} construction + ${roadWorksIndex.counts.tunnelDeferredWays} tunnel deferred)`;
}
document.querySelector('#elevatedBridgeSearch').oninput=refreshElevatedBridgeMenu;
document.querySelector('#elevatedBridgeWay').onchange=e=>{
 const b=roadWorksIndex?.byId.get(e.target.value);
 clearBridgeFocus();
 if(!b){document.querySelector('#elevatedBridgeEvidence').textContent='Bridge heights, 5% cosine approach ramps, parapets and clearance-checked piers are labelled visual estimates (not surveyed engineering or collision). Construction bridges and tunnels stay deferred.';return;}
 goto(...b.latLon);
 selectedBridgeId=b.sourceId;
 document.querySelector('#elevatedBridgeWay').value=b.sourceId;
 document.querySelector('#roadBridgeDecks').checked=true;
 const [x,y]=project(...b.latLon),span=Math.max(55,Math.min(420,b.lengthM*.85));
 controls.target.set(x,b.deckHeightM,-y);
 camera.position.set(x+span*.85,b.deckHeightM+span*.65,-y+span);
 updateCityControls();
 syncElevatedBridges();
 updateBulkRoadStatus();
 const [ax,ay]=b.anchorXY;
 const linePts=b.localPoints.map(([dx,dy,z])=>new THREE.Vector3(ax+dx,z+.18,-(ay+dy)));
 bridgeOutline=new THREE.Line(new THREE.BufferGeometry().setFromPoints(linePts),new THREE.LineBasicMaterial({color:0xf0c97d,depthTest:false}));
 bridgeOutline.renderOrder=3;scene.add(bridgeOutline);
 appendEvidence(document.querySelector('#elevatedBridgeEvidence'),[
  b.name||'Unnamed source bridge',
  `${b.sourceId} · highway=${b.highway} · bridge=${b.bridge} · layer=${b.layer||'1'}`,
  `Estimated deck height: +${b.deckHeightM.toFixed(2)} m (${b.heightStatus} · ${b.method} · confidence: ${b.confidence}) · crossed: ${b.crossedFeature}`,
  `Width: ${b.widthM} m (${b.widthStatus})${b.lanes?` · source lanes=${b.lanes}`:''} · length ${b.lengthM} m · ${b.rampIn||b.rampOut?`5% cosine ramps (${b.rampLenM} m)`:'connected interior span'}`,
  'Visual estimate only: deck, 5% cosine approach ramps, parapets and clearance-checked piers are not surveyed engineering, clearance proof or collision geometry.'
 ],b.sourceId);
};
async function loadRoadWorks(cityId){
 if(!['nairobi','nakuru','eldoret','kisumu','kakamega','mombasa'].includes(cityId))return;
 sidecarsLoading++;
 try{
  const response=await fetch('./source_road_works.json',{cache:'no-store'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const parsed=validateRoadWorksIndex(await response.json(),manifest,manifestDigest);
  parsed.byId=new Map(parsed.elevatedBridges.map(b=>[b.sourceId,b]));
  roadWorksIndex=parsed;
  bridgeSurfaceFrameIndex=buildBridgeSurfaceFrames(parsed.elevatedBridges);
  refreshElevatedBridgeMenu();
  rebuildTileRoadWorks({includeBridges:true});
 }catch(error){
  roadWorksIndex=null;
  bridgeSurfaceFrameIndex.clear();
  document.querySelector('#elevatedBridgeWay').replaceChildren(new Option('Bridge-deck index unavailable',''));
  document.querySelector('#elevatedBridgeWay').disabled=true;
  document.querySelector('#elevatedBridgeCounts').textContent=error.message+'. Tile junction/kerb estimates remain active; no substitute bridges added.';
  updateBulkRoadStatus();
 }finally{sidecarsLoading--;updateStatus();}
}


function landscapeOwners(){return coverOwnerTiles(landscapeIndex?.records||[],project,controls.target.x,-controls.target.z,cellSize*1.2);}
function createCalming(data){const [lat,lon]=data.originLatLon,c=Math.cos(lat*Math.PI/180);const group=makeCalming(THREE,landscapeIndex?.records||[],data,(a,b)=>[earth*(b-lon)*Math.PI/180*c,earth*(a-lat)*Math.PI/180]);group.visible=detailsVisible&&document.querySelector('#mappedCalming').checked;return group;}
async function loadLandscape(cityId){if(!['nairobi','nakuru','eldoret','kisumu','kakamega','mombasa'].includes(cityId))return;document.querySelector('#landscapeTitle').textContent='Vegetation, lamps & bumps · '+manifest.city.name;document.querySelector('#landscapeReview').hidden=false;sidecarsLoading++;
 try{const response=await fetch('./landscape_features.json',{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);landscapeIndex=validateLandscape(await response.json(),manifest,manifestDigest);
 const c=landscapeIndex.counts;document.querySelector('#landscapeCounts').textContent=`Whole extract: ${c.cover} vegetation polygons (${c.forest} forest/wood), ${c.tree} tree nodes, ${c.lamp} lamps, ${c.calming} traffic-calming features. ${c.raisedCalming} illustrative raised forms; ${c.referenceCalming} reference-only. Snapshot date unknown.`;
 for(const e of loaded.values()){disposeDetails(e.calming);e.calming.removeFromParent();e.calming=createCalming(e.data);e.group.add(e.calming);}refreshLandscapeMenu();updateTiles();
 }catch(error){landscapeIndex=null;document.querySelector('#landscapeCounts').textContent=error.message+'. Landscape index unavailable; no substitute bumps added.';document.querySelector('#landscapeMatch').disabled=true;}
 finally{sidecarsLoading--;updateStatus();}
}
function refreshLandscapeMenu(){if(!landscapeIndex)return;const {matches,total}=landscapeMatches(landscapeIndex.records,document.querySelector('#landscapeKind').value,document.querySelector('#landscapeSearch').value),select=document.querySelector('#landscapeMatch');select.replaceChildren(new Option(total?'Choose a source feature…':'No matching source features…',''));for(const r of matches)select.add(new Option((r.name||r.type)+' · '+r.sourceId,r.key));select.disabled=!total;document.querySelector('#landscapeMatches').textContent=`${total} matching · showing ${matches.length}. Search a source ID or name to narrow the list.`;}
document.querySelector('#landscapeKind').onchange=refreshLandscapeMenu;
document.querySelector('#landscapeSearch').oninput=refreshLandscapeMenu;
document.querySelector('#mappedCalming').onchange=e=>{for(const v of loaded.values())v.calming.visible=detailsVisible&&e.target.checked;};
document.querySelector('#landscapeMatch').onchange=e=>{const r=landscapeIndex?.records.find(r=>r.key===e.target.value);if(!r)return;const view=r.kind==='cover'?r.cameraLatLon:r.latLon;goto(...view);const [x,y]=project(...view),distance=r.kind==='cover'?Math.max(300,Math.min(850,r.cameraSpanM*1.2)):65;camera.position.set(x+(r.kind==='cover'?distance*.35:45),distance,-y+distance);updateCityControls();
 const panel=document.querySelector('#landscapeEvidence');panel.replaceChildren();for(const text of [r.name||r.type,r.sourceId+' · '+r.renderStatus,`Source anchor: node/${r.anchorNodeId}. Original ${r.nodeIds.length} node references retained.${r.kind==='cover'?' Camera shows derived polygon-bounds centre; large polygons extend beyond this local view.':''}`,JSON.stringify(r.tags),r.form?`Illustrative ${r.form.widthM.toFixed(2)} × ${r.form.lengthM} × ${r.form.heightM} m; aligned to ${r.form.parentSourceId}. Parent width: ${r.form.parentWidthStatus}. No surveyed bump dimensions or collision.`:r.kind==='calming'?`Reference only: ${r.reason}. No built shape asserted.`:'Original mapped geometry/location; shapes, material finish and untagged dimensions are illustrative. No operational lighting claim.']){const p=document.createElement('p');p.textContent=text;panel.append(p);}const a=document.createElement('a');a.href='https://www.openstreetmap.org/'+r.sourceId;a.textContent='Original mapped feature ↗';a.target='_blank';a.rel='noopener noreferrer';panel.append(a);
};

function applyCameraView(mode){
 if(!manifest)return;
 if(mode==='street'){
  let selected=null;
  for(const e of loaded.values()){
   e.group.updateMatrixWorld(true);const local=e.group.worldToLocal(controls.target.clone());
   for(const road of e.data.roads){if(roadSelection&&roadSelection!==e.summary.id+':'+road.sourceId+':'+road.startNodeIndex)continue;const pose=streetPose(road,[local.x,-local.z]);if(pose&&pose.distance<250&&(!selected||pose.distance<selected.pose.distance))selected={e,pose};}
  }
  if(!selected){document.querySelector('#cameraEvidence').textContent='No suitable nearby loaded source edge. Select a road/path first; no camera road was invented.';return;}
  const {e,pose}=selected,p=e.group.localToWorld(new THREE.Vector3(...pose.position)),t=e.group.localToWorld(new THREE.Vector3(...pose.target));controls.minDistance=.5;controls.maxPolarAngle=Math.PI/2;camera.position.copy(p);controls.target.copy(t);cameraSource=pose.sourceId;document.querySelector('#cameraEvidence').textContent=`Street-eye study on ${pose.sourceId}, source edge nodes ${pose.nodeIds.join(' → ')}. Eye height 1.7 m is illustrative; flat map support, no terrain/collision or walking readiness.`;
 }else{
  controls.minDistance=25;controls.maxPolarAngle=Math.PI*.485;cameraSource=null;const t=controls.target.clone();
  if(mode==='building'){
   if(!buildingFocus){document.querySelector('#cameraEvidence').textContent='Select a source building first to frame its retained roof and facade.';return;}
   const [x,y]=project(...buildingFocus.latLon),d=Math.max(35,Math.min(1800,buildingFocus.spanM*1.5));controls.target.set(x,buildingFocus.heightM*.65,-y);camera.position.set(x+d,buildingFocus.heightM+d*.6,-y+d);cameraSource=buildingFocus.sourceId;
  }else camera.position.set(t.x+(mode==='plan'?0:250),t.y+(mode==='plan'?1600:240),t.z+(mode==='plan'?1:320));
  document.querySelector('#cameraEvidence').textContent=mode==='building'?'Retained building footprint and compiled height. Roof/facade material and height defaults are illustrative; no invented roof equipment.':'Camera-only '+mode+' view. Flat source study, not surveyed terrain.';
 }
 cameraMode=mode;document.querySelector('#cameraView').value=mode;updateCityControls();updateTiles();
}
document.querySelector('#cameraView').onchange=e=>applyCameraView(e.target.value);
document.querySelector('#applyCameraView').onclick=()=>applyCameraView(document.querySelector('#cameraView').value);
document.querySelector('#roadTypeFilter').onchange=refreshFullRoadMenu;
function makePathOverlay(data){const group=new THREE.Group(),buckets=roadBuffers({roads:data.roads.filter(isPath)});for(const b of Object.values(buckets)){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.positions,3));const mesh=new THREE.Mesh(g,pathHighlightMaterial);mesh.position.y=.012;group.add(mesh);}group.visible=document.querySelector('#pathEmphasis').checked;group.userData={visualEstimate:true,originalWidths:true};return group;}
document.querySelector('#pathEmphasis').onchange=e=>{for(const v of loaded.values())v.pathOverlay.visible=e.target.checked;};
function createFurniture(data){const [lat,lon]=data.originLatLon,c=Math.cos(lat*Math.PI/180),group=makeFurnishings(THREE,data,furnishingIndex?.records||[],(a,b)=>[earth*(b-lon)*Math.PI/180*c,earth*(a-lat)*Math.PI/180]);group.visible=detailsVisible&&document.querySelector('#furnishingLayer').checked;return group;}
async function loadFurnishings(cityId){if(!['nairobi','nakuru','eldoret','kisumu','kakamega','mombasa'].includes(cityId))return;document.querySelector('#furnishingReview').hidden=false;sidecarsLoading++;
 try{const response=await fetch('./source_furnishings.json',{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);furnishingIndex=validateFurnishings(await response.json(),manifest,manifestDigest);document.querySelector('#furnishingCounts').textContent=Object.entries(furnishingIndex.counts).map(([k,n])=>`${n} ${k}`).join(' · ')+'. Source records, not a completeness or operating-status claim.';
 for(const e of loaded.values()){disposeDetails(e.furniture);e.furniture.removeFromParent();e.furniture=createFurniture(e.data);e.group.add(e.furniture);}refreshFurnitureMenu();
 }catch(error){document.querySelector('#furnishingCounts').textContent=error.message+'. No substitute furnishings added.';document.querySelector('#furnishingMatch').disabled=true;}
 finally{sidecarsLoading--;updateStatus();}
}
function refreshFurnitureMenu(){const select=document.querySelector('#furnishingMatch'),q=document.querySelector('#furnishingSearch').value.trim().toLocaleLowerCase(),records=(furnishingIndex?.records||[]).filter(r=>(r.name+' '+r.sourceId+' '+r.kind).toLocaleLowerCase().includes(q));select.replaceChildren(new Option(`${records.length} matches · choose a source feature…`,''));for(const r of records.slice(0,100))select.add(new Option((r.name||r.kind)+' · '+r.sourceId,r.sourceId));select.disabled=!records.length;}
document.querySelector('#furnishingSearch').oninput=refreshFurnitureMenu;
document.querySelector('#furnishingLayer').onchange=e=>{for(const v of loaded.values())v.furniture.visible=detailsVisible&&e.target.checked;};
document.querySelector('#furnishingMatch').onchange=e=>{const r=furnishingIndex?.records.find(r=>r.sourceId===e.target.value);if(!r)return;goto(...r.latLon);const [x,y]=project(...r.latLon);camera.position.set(x+16,15,-y+20);updateCityControls();const panel=document.querySelector('#furnishingEvidence');panel.replaceChildren();for(const text of [r.name||r.kind,r.sourceId+' · '+r.renderStatus,JSON.stringify(r.tags),'Mapped anchor; dimensions and orientation are visual estimates. Reference symbols do not prove physical signage, paint, access or operating status. No collision.']){const p=document.createElement('p');p.textContent=text;panel.append(p);}};

function readRoadFurnitureOptions(){return {signs:document.querySelector('#roadFurnitureSigns').checked,barriers:document.querySelector('#roadFurnitureBarriers').checked,drains:document.querySelector('#roadFurnitureDrains').checked};}
function createTileRoadFurniture(tile){
 const [lat,lon]=tile.originLatLon,c=Math.cos(lat*Math.PI/180);
 const group=makeRoadFurniture(THREE,tile,roadFurnitureIndex?.records||[],(a,b)=>[earth*(b-lon)*Math.PI/180*c,earth*(a-lat)*Math.PI/180],readRoadFurnitureOptions(),roadFurnitureMaterials);
 group.visible=detailsVisible;return group;
}
function roadFurnitureTotals(){
 const totals={signs:0,references:0,barriers:0,drains:0,deferred:0,budgetWithheld:0};
 for(const e of loaded.values())for(const key of Object.keys(totals))totals[key]+=e.roadFurniture?.userData.stats[key]||0;
 return totals;
}
function updateRoadFurnitureStatus(){
 const el=document.querySelector('#roadFurnitureStatus');if(!el)return;
 const s=roadFurnitureTotals();
 el.textContent=`Loaded: ${s.signs} generic sign forms · ${s.references} sign/control references · ${s.barriers} mapped guard rails · ${s.drains} mapped drain/ditch channels · ${[...loaded.values()].reduce((n,e)=>n+(e.details.userData.mappedLamps||0),0)} mapped lamps · ${s.deferred} grade/lifecycle deferred · ${s.budgetWithheld} budget withheld. ${roadFurnitureIndex?'Sign source index verified.':'Sign source index unavailable or loading.'} All forms/bearings/support spacing are visual estimates; no traffic authority, hydrology or collision.`;
}
function rebuildRoadFurniture(){for(const e of loaded.values()){disposeRoadFurniture(e.roadFurniture);e.roadFurniture=createTileRoadFurniture(e.data);e.group.add(e.roadFurniture);}updateRoadFurnitureStatus();}
for(const id of ['roadFurnitureSigns','roadFurnitureBarriers','roadFurnitureDrains'])document.querySelector('#'+id).onchange=rebuildRoadFurniture;
document.querySelector('#roadFurnitureLighting').onchange=e=>{document.querySelector('#mappedLamps').checked=e.target.checked;updateEnvironment();};
function refreshRoadFurnitureMenu(){
 const query=document.querySelector('#roadFurnitureSearch').value.trim().toLocaleLowerCase();
 const records=(roadFurnitureIndex?.records||[]).filter(r=>(r.name+' '+r.sourceId+' '+r.kind+' '+JSON.stringify(r.tags)).toLocaleLowerCase().includes(query));
 const select=document.querySelector('#roadFurnitureMatch');select.replaceChildren(new Option(`${records.length} sign/control source records · choose to inspect…`,''));
 for(const r of records.slice(0,100))select.add(new Option((r.name||r.kind)+' · '+r.sourceId,r.sourceId));select.disabled=!records.length;
}
document.querySelector('#roadFurnitureSearch').oninput=refreshRoadFurnitureMenu;
document.querySelector('#roadFurnitureMatch').onchange=e=>{
 const r=roadFurnitureIndex?.records.find(r=>r.sourceId===e.target.value);if(!r)return;
 goto(...r.latLon);const [x,y]=project(...r.latLon);camera.position.set(x+15,12,-y+18);updateCityControls();
 appendEvidence(document.querySelector('#roadFurnitureEvidence'),[r.name||r.kind,r.sourceId,JSON.stringify(r.tags),'Exact source anchor. A generic blank sign is drawn only for an explicit traffic_sign node with a nearby ground-road placement that passes loaded-tile guards. Stop/give-way/signal control nodes remain reference symbols. Form, height and facing are estimates—not surveyed signage, current instructions or signal phases. No collision.'],r.sourceId);
};
async function loadRoadFurniture(cityId){
 if(!['nairobi','nakuru','eldoret','kisumu','kakamega','mombasa'].includes(cityId))return;
 sidecarsLoading++;
 try{
  const response=await fetch('./source_road_furniture.json',{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);
  roadFurnitureIndex=validateRoadFurniture(await response.json(),manifest,manifestDigest);
  rebuildRoadFurniture();refreshRoadFurnitureMenu();
 }catch(error){
  roadFurnitureIndex=null;rebuildRoadFurniture();
  document.querySelector('#roadFurnitureMatch').disabled=true;
  document.querySelector('#roadFurnitureEvidence').textContent=error.message+'. No substitute sign/control anchors added. Verified tile-derived guard rails/drains and existing mapped lamps remain independent.';
 }finally{sidecarsLoading--;updateStatus();}
}

function rebuildPolish(){for(const e of loaded.values())applyPolishOptions(e.polish);}
function applyPolishOptions(group){const fallback=group.parent?.children.find(o=>o.userData.buildingBatch==='landmarks');if(fallback)fallback.visible=!document.querySelector('#architecturePolish').checked||document.querySelector('#heightColors').checked;setPolishPresentation(group,{cover:detailPresentation.cover,details:detailsVisible});for(const c of group.children){if(c.userData.landmark)c.visible=document.querySelector('#architecturePolish').checked&&(!canonicalPolishKind(c.userData.landmark)||!document.querySelector('#heightColors').checked);else if(c.userData.polishCover)c.visible&&=document.querySelector('#grassBlades').checked;else c.visible&&=document.querySelector('#roundaboutPolish').checked;}}
document.querySelector('#surfacePolish').onchange=e=>{surfacePolishUniform.value=e.target.checked?1:0;};
document.querySelector('#architecturePolish').onchange=rebuildPolish;
for(const id of ['grassBlades','roundaboutPolish'])document.querySelector('#'+id).onchange=()=>{for(const e of loaded.values())applyPolishOptions(e.polish);};

function applyCitySurfaceOptions(){if(citySurfaceGroup)citySurfaceGroup.visible=detailsVisible&&document.querySelector('#mappedCitySurface').checked;}
document.querySelector('#mappedCitySurface').onchange=applyCitySurfaceOptions;
