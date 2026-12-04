'use strict';
// Execute the real atlas viewer against synthetic fetches and DOM/WebGL stubs.
// Geometry, scene graph, cameras and ray math are actual vendored Three.js.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../tools/web/three.min.js'),core=require('../tools/atlas_core.js');
const meshes=require('../tools/source_building_mesh.js');
function node(){return {textContent:'',value:'',children:[],disabled:false,checked:true,hidden:true,style:{},handlers:{},clientWidth:900,clientHeight:700,
 append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items;},
 setAttribute(k,v){this[k]=v;},addEventListener(k,cb){this.handlers[k]=cb;},focus(){},setPointerCapture(){},
 getContext(){return {fillRect(){},fillText(){}};},getBoundingClientRect(){return {left:0,top:0,width:900,height:700};}};}
const frame={originLatLon:[-1.286389,36.817223],earthRadiusM:6371008.8};
const road={id:'inventory/1',name:'Synthetic Road <img>',ref:'X',county:'Kiambu',class:'C',surface:'Paved',condition:'Unknown',lengthM:20,bounds:[0,0,1010,0],detailFile:'v1-test-cell-0-0.json',parts:[[[0,0],[10,0]],[[1000,0],[1010,0]]]};
const detail={...road,properties:{OBJECTID:1,unsafe:'<script>not executable</script>'}};
const index={schemaVersion:1,type:'local-evaluation-road-atlas',generation:'test',source:{attribution:'Synthetic',license:'test',sha256:'test',originalSnapshotDate:null},
 overview:'v1-test-overview.json',tiles:[{file:road.detailFile,pointCount:4,bounds:road.bounds}],summary:{byCountyAttribute:{Kiambu:1}},
 views:[{id:'test',name:'Test target',target:[0,0],distanceM:500}],countyTargets:[{name:'Kiambu'},{name:'Kajiado'}],limitations:['Synthetic test only'],bounds:[0,0,1010,10],frame};
async function context(missing=false,broken=false){
 const nodes=new Map(),document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);},createElement:node};
 document.getElementById('speed').value='25';
 const responses={
 '/atlas-data/index.json':missing?{error:'Run local atlas build'}:index,
 '/atlas-data/v1-test-overview.json':{type:'atlas-overview-not-runtime-world',generation:'test',roads:[road]},
 ['/atlas-data/'+road.detailFile]:{type:'atlas-detail-not-runtime-world',generation:'test',roads:[detail]},
 '/survey-world':{geo:{projection:'local-equirectangular-sphere',scale:1,axis:'+x east, +y north',referenceLat:frame.originLatLon[0],referenceLon:frame.originLatLon[1],earthRadiusM:frame.earthRadiusM,source:{attribution:'Synthetic'}},environment:{sourceBuildings:[{sourceId:'way/test',heightM:4,footprint:[[0,0],[10,0],[10,10],[0,10]]}]}}
 };
 let render;
 class Renderer{constructor(){if(broken)throw Error('no WebGL');this.info={render:{calls:0,lines:0}};}setPixelRatio(){}setClearColor(){}setSize(){}render(scene,camera){scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);}}
 const ctx=vm.createContext({document,THREE:{...THREE,WebGLRenderer:Renderer},AuraAtlas:core,AuraSourceBuildingMesh:meshes,
 devicePixelRatio:1,ResizeObserver:class{constructor(cb){this.cb=cb;}observe(){this.cb();}},
 performance:{now:()=>0},requestAnimationFrame:cb=>{render=cb;},
 fetch:async url=>{assert.ok(url in responses,'Unexpected URL: '+url);return {ok:true,headers:{get:()=>null},json:async()=>structuredClone(responses[url])};}});
 vm.runInContext(fs.readFileSync('tools/kenya_atlas.js','utf8'),ctx);
 const flush=async()=>{for(let i=0;i<5;i++)await new Promise(setImmediate);};await flush();
 return {$:id=>document.getElementById(id),flush,tick:time=>render(time)};
}
(async()=>{
 const c=await context();assert.equal(c.$('roadCount').textContent,'1');assert.equal(c.$('results').children.length,1);
 assert.match(c.$('buildingsStatus').textContent,/1 current-world source building prisms/);
 assert.match(c.$('coverage').children[1].textContent,/Kajiado · awaiting source/);
 c.$('results').children[0].onclick();await c.flush();
 assert.equal(c.$('selectedName').textContent,'Synthetic Road <img>');assert.equal(c.$('part').children.length,2);assert.equal(c.$('tour').disabled,false);
 assert.match(c.$('selection').children[1].children[1].textContent,/<script>not executable<\/script>/);
 c.$('tour').onclick();for(let i=0;i<20;i++)c.tick(100+i*50);
 assert.match(c.$('tourStatus').textContent,/End of source part/);assert.match(c.$('position').textContent,/E 10 \/ N 0/);
 c.$('detail').onclick();await c.flush();assert.match(c.$('lod').textContent,/1 local detail cells/);
 // A filter change invalidates any in-flight source selection.
 c.$('results').children[0].onclick();c.$('county').value='Nairobi';c.$('county').onchange();await c.flush();
 assert.equal(c.$('tour').disabled,true);assert.equal(c.$('results').children.length,0);
 const broken=await context(false,true);assert.match(broken.$('error').textContent,/3D renderer unavailable/);assert.equal(broken.$('empty').hidden,true);
 const missing=await context(true);assert.equal(missing.$('empty').hidden,false);assert.match(missing.$('error').textContent,/Run local atlas build/);
 console.log('Real atlas script load, safe text, source overlay, detail load, part-stop tour, filter race and missing-data UX passed (stubbed WebGL/DOM)');
})().catch(e=>{console.error(e);process.exitCode=1;});
