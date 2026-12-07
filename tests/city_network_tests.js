'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=require('../tools/city_network_core.js'),THREE=require('../tools/web/three.min.js'),atlas=require('../tools/atlas_core.js'),meshes=require('../tools/source_building_mesh.js');
const lane=(id,nodeIds,points,next=[])=>({id,source:{wayId:100+id,nodeIds,tags:{name:'Synthetic <street> '+id,highway:'residential'}},points,next});
const city={schemaVersion:1,type:'source-city-construction-view',id:'mombasa',
 geo:{projection:'local-equirectangular-sphere',scale:1,axis:'+x east, +y north'},bounds:[0,0,1000,10],
 lanes:[lane(0,[1,2],[[0,0],[10,0]],[1]),lane(1,[2,3],[[10,0],[20,0]],[2]),lane(2,[4,5],[[20,0],[30,0]],[]),lane(3,[6,7],[[1000,0],[1010,0]],[])],
 buildings:[{sourceId:'way/10',heightM:5,heightStatus:'inferred-default',footprint:[[0,1],[10,1],[10,5],[0,5]]}],
 validation:{weakComponentSizes:[2,1,1],warnings:['Synthetic source <script> warning']},source:{attribution:'Synthetic',sha256:'test',url:'https://github.com/example/example',date:null}};
const lanes=core.prepare(city);
assert.deepEqual(core.connection(lanes,0,1).ids,[0,1]);assert.equal(core.connection(lanes,0,1).length,20);
assert.equal(core.connection(lanes,1,0),null); // no invented reverse edge
assert.equal(core.connection(lanes,0,2),null); // XY touch is not a shared OSM node
assert.equal(core.connection(lanes,0,3),null); // no gap interpolation
assert.deepEqual(core.connection(lanes,0,0).ids,[0]);
assert.equal(core.search(lanes,'<street>').length,4);assert.equal(core.search(lanes,'103')[0].id,3);
assert.throws(()=>core.connection(lanes,99,1));
const mismatch=structuredClone(city);mismatch.lanes[1].points[0][0]=10.02;
assert.equal(core.connection(core.prepare(mismatch),0,1),null); // same node ID but invalid geometry
for(const mutate of [c=>c.lanes.push(c.lanes[0]),c=>c.lanes[0].next.push(99),c=>c.lanes[0].points[0][0]=NaN,c=>c.geo.scale=.5,c=>c.buildings[0].heightM=Infinity]){
 const c=structuredClone(city);mutate(c);assert.throws(()=>core.prepare(c));
}
function node(){return {textContent:'',value:'',children:[],disabled:false,checked:true,style:{},handlers:{},clientWidth:900,clientHeight:700,
 append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},setAttribute(k,v){this[k]=v},addEventListener(k,cb){this.handlers[k]=cb},focus(){},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:900,height:700}}};}
const index={schemaVersion:1,type:'source-city-network',cities:[{id:'mombasa',name:'Mombasa',file:'mombasa-test.json',roadWayCount:4,review:'Synthetic coverage'},{id:'nakuru',name:'Nakuru',file:null,review:'Awaiting source'}],corridors:[{name:'Synthetic missing corridor',reviewAreas:['one','two'],referencePolicy:'No geometry'}]};
async function context(options={}){
 const nodes=new Map(),document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)},createElement:node};
 const responses={'/city-data/index.json':index,'/city-data/mombasa-test.json':city,'/survey-world':{name:'synthetic-runtime-world'}};
 let render,resolve,scene,requests=[];
 class Renderer{constructor(){if(options.noWebGL)throw Error('no WebGL');this.info={render:{calls:3}}}setPixelRatio(){}setClearColor(){}setSize(){}render(s,c){scene=s;s.updateMatrixWorld(true);c.updateMatrixWorld(true)}}
 const ctx=vm.createContext({document,THREE:{...THREE,WebGLRenderer:Renderer},AuraAtlas:atlas,AuraCityNetwork:core,AuraSourceBuildingMesh:meshes,devicePixelRatio:1,
 URL,location:{href:'https://example.test/cities'},history:{replaceState(){}},performance:{now:()=>0},requestAnimationFrame:cb=>{render=cb},ResizeObserver:class{constructor(cb){this.cb=cb}observe(){this.cb()}},
 fetch:async url=>{requests.push(url);assert.ok(url in responses,'Unexpected URL '+url);if(options.missing&&url==='/city-data/index.json')return {ok:true,headers:{get:()=>null},json:async()=>({error:'Local index missing'})};if(options.deferred&&url.endsWith('mombasa-test.json'))await new Promise(r=>{resolve=r});return {ok:true,headers:{get:()=>null},json:async()=>structuredClone(responses[url])}}});
 vm.runInContext(fs.readFileSync('tools/city_network.js','utf8'),ctx);
 const flush=async()=>{for(let i=0;i<6;i++)await new Promise(setImmediate)};await flush();
 return {$:id=>document.getElementById(id),flush,tick:time=>render(time),release:()=>resolve(),scene:()=>scene,requests};
}
(async()=>{
 const c=await context();assert.equal(c.$('roads').textContent,'4');assert.equal(c.$('buildings').textContent,'1');assert.equal(c.$('results').children.length,4);
 assert.equal(c.$('constructionWarning').hidden,false);assert.match(c.$('constructionWarning').textContent,/Earlier source streets and buildings remain available/);assert.equal(c.$('mombasaConstruction').hidden,true);
 assert.match(c.$('simulation').textContent,/synthetic-runtime-world/);assert.match(c.$('warnings').children[0].textContent,/<script>/);
 c.tick(50);const meshesInScene=c.scene().children.filter(o=>o.isMesh);assert.equal(meshesInScene.length,1);
 const bounds=new THREE.Box3().setFromObject(meshesInScene[0]);assert.equal(bounds.max.y,5);assert.equal(bounds.min.z,-5);
 c.$('results').children[0].onclick();assert.equal(c.$('selected').textContent,'Synthetic <street> 0');c.$('start').onclick();
 c.$('results').children[1].onclick();c.$('end').onclick();c.$('connect').onclick();assert.match(c.$('routeStatus').textContent,/2 source segments/);assert.equal(c.$('tour').disabled,false);
 c.$('tour').onclick();for(let i=0;i<30;i++)c.tick(100+i*50);assert.match(c.$('routeStatus').textContent,/stopped at end/);assert.match(c.$('position').textContent,/E 20 \/ N 0/);
 c.$('results').children[3].onclick();c.$('end').onclick();c.$('connect').onclick();assert.match(c.$('routeStatus').textContent,/No directed source connection/);assert.equal(c.$('tour').disabled,true);
 c.$('city').value='nakuru';c.$('city').onchange();await c.flush();assert.match(c.$('message').textContent,/source acquisition pending/);assert.equal(c.$('results').children.length,0);assert.equal(c.$('connect').disabled,true);c.tick(2000);assert.equal(c.scene().children.filter(o=>o.isMesh).length,0);
 // A city switch cancels stale fetches, selections, route/tour and geometry.
 const race=await context({deferred:true});race.$('city').value='nakuru';race.$('city').onchange();race.release();await race.flush();assert.match(race.$('message').textContent,/Nakuru: source acquisition pending/);assert.equal(race.$('results').children.length,0);
 const missing=await context({missing:true});assert.match(missing.$('message').textContent,/Local index missing/);
 const broken=await context({noWebGL:true});assert.match(broken.$('message').textContent,/no WebGL/);assert.equal(broken.requests.length,0);
 console.log('City topology, exact seams, one-way/gap rejection, safe text, batched prism geometry, selection, connection-stop tour, city-switch race and missing/WebGL UX passed (stub renderer, actual Three.js geometry)');
})().catch(e=>{console.error(e);process.exitCode=1});
