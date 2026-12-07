'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min'),R=require('../tools/road_surface'),N=require('../tools/nairobi_detail'),W=require('../tools/natural_weather'),Trees=require('../tools/tree_mesh');
const shader=()=>({uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader});
for(const key of ['asphalt','concrete','gravel','unknown']){
 const m=R.createMaterial(T,key),s=shader(),base=m.color.clone(),cache=m.customProgramCacheKey();m.onBeforeCompile(s);assert.equal(s.uniforms.uRoadWet,m.userData.roadWetness);assert.ok(s.fragmentShader.includes('wetPatch'));assert.ok(s.fragmentShader.includes('roadNoise'));assert.ok(!s.vertexShader.includes('transformed.x+='));
 for(const w of [1,1,.3,0,NaN,Infinity,-1,2]){R.updateMaterial(m,w);assert.ok(s.uniforms.uRoadWet.value>=0&&s.uniforms.uRoadWet.value<=1);assert.equal(m.customProgramCacheKey(),cache);}R.updateMaterial(m,0);assert.ok(m.color.equals(base));assert.equal(s.uniforms.uRoadWet.value,0);m.dispose();
}
const materials=[N.facadeMaterial(T),N.streetMaterial(T,'metal'),N.streetMaterial(T,'concrete')],shaders=materials.map(m=>{const s=shader();m.onBeforeCompile(s);return s;});const colors=materials.map(m=>m.color.clone());
assert.notEqual(materials[1].customProgramCacheKey(),materials[2].customProgramCacheKey());assert.ok(shaders[1].vertexShader.includes('streetWorld=instanceMatrix*streetWorld'));assert.ok(shaders[1].fragmentShader.includes('grainFade'));assert.ok(shaders[0].fragmentShader.includes('(1.0-cityWindow)'));
for(const wet of [0,.5,1,NaN,Infinity,-1,2]){N.setWeather(wet);for(const s of shaders){const u=s.uniforms.uNairobiWet||s.uniforms.uStreetWet;assert.ok(u.value>=0&&u.value<=1);}}N.setWeather(0);for(let i=0;i<materials.length;i++){assert.ok(materials[i].color.equals(colors[i]));materials[i].dispose();}
// A canvas-shaped local stub is sufficient for pure deterministic leaf texture data.
const oldDocument=global.document;global.document={createElement:()=>({width:0,height:0,getContext:()=>new Proxy({}, {get:(o,k)=>o[k]||(()=>{})})})};
const bark=new T.MeshStandardMaterial(),lib=Trees.library(T,bark),tree=lib.create(8,0,.4),before=[];tree.traverse(o=>{if(o.geometry)before.push(Buffer.from(o.geometry.attributes.position.array.buffer).toString('base64'));});
lib.update(0,1,1);lib.update(.05,1,1);assert.ok(lib.wind.strength.value>0&&lib.wind.strength.value<1);const time=lib.wind.time.value;lib.update(500,1,1);assert.ok(lib.wind.time.value<=time+.100001);const wind=lib.wind.strength.value,clock=lib.wind.time.value;lib.update(501,0,0,{moving:false});assert.equal(lib.wind.time.value,clock);assert.equal(lib.wind.strength.value,wind);assert.equal(lib.wind.wet.value,0);lib.update(NaN,NaN,NaN);assert.ok(Number.isFinite(lib.wind.time.value));
const after=[];tree.traverse(o=>{if(o.geometry)after.push(Buffer.from(o.geometry.attributes.position.array.buffer).toString('base64'));});assert.deepEqual(after,before);const leaf=tree.children[0].levels[0].object.children[1].material,s=shader();leaf.onBeforeCompile(s);assert.ok(s.vertexShader.includes('treePhase'));assert.ok(s.vertexShader.includes('rootWeight'));assert.equal(s.uniforms.uTreeWet,lib.wind.wet);
let disposed=0;leaf.addEventListener('dispose',()=>disposed++);leaf.map.addEventListener('dispose',()=>disposed++);lib.dispose();lib.dispose();assert.equal(disposed,2);bark.dispose();global.document=oldDocument;
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const c=new T.PerspectiveCamera();c.position.set(10,7,20);const weather=W.create(T,{low:true,random:rng(83),groundHeight:()=>5});let impacts=0;
const options={dt:.05,camera:c,rain:1,wind:.7};const frozen=JSON.stringify(options);
for(let i=0;i<500;i++){
 weather.update(options);impacts=Math.max(impacts,weather.stats.activeImpacts);assert.ok(weather.stats.activeImpacts<=48);const p=weather.rain.geometry.attributes.position;
 for(let n=0;n<weather.rain.geometry.drawRange.count;n++)assert.ok(p.getY(n)>=5,'rain under supplied ground');
 for(const o of [weather.rain,weather.impacts])for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));
}
assert.equal(JSON.stringify(options),frozen);assert.ok(impacts>0);assert.equal(weather.stats.roofOcclusion,false);assert.equal(weather.stats.strikes,0);
const t=weather.stats.time;weather.update({...options,paused:true});assert.equal(weather.stats.time,t);weather.update({...options,reducedMotion:true});assert.equal(weather.stats.activeImpacts,0);weather.update({...options,rain:0});assert.equal(weather.stats.activeDrops,0);assert.equal(weather.stats.activeImpacts,0);assert.equal(weather.impacts.geometry.drawRange.count,0);
let disposedWeather=0;for(const o of [weather.rain,weather.impacts,weather.bolt])for(const r of [o.geometry,o.material])r.addEventListener('dispose',()=>disposedWeather++);weather.dispose();weather.dispose();assert.equal(disposedWeather,6);
for(const groundHeight of [null,()=>NaN,()=>Infinity]){const w=W.create(T,{low:true,random:rng(43),groundHeight});for(let i=0;i<50;i++)w.update(options);assert.equal(w.stats.activeImpacts,0);w.dispose();}
const high=W.create(T,{low:true,random:rng(43),groundHeight:()=>150});for(let i=0;i<5;i++)high.update(options);assert.equal(high.stats.activeImpacts,0);high.dispose();
const html=fs.readFileSync('tools/web_preview3d.html','utf8');assert.ok(html.includes('AuraNairobiDetail.setWeather(stateNow.weather?.wetness||0)'));assert.ok(html.includes("const concrete = AuraNairobiDetail.streetMaterial(THREE,'concrete')"));assert.ok(html.includes("const poleM = AuraNairobiDetail.streetMaterial(THREE,'metal')"));assert.ok(fs.readFileSync('.github/workflows/ci.yml','utf8').includes('node tests/environment_realism_tests.js'));
console.log('PASS environment43: reversible per-profile wet uniforms, unchanged material colours/geometry, distinct concrete/metal caches and instanced coordinates, stable damped/paused tree motion, finite ground-clipped rain, bounded impacts, reduced-motion/dry cleanup, idempotent disposal and existing-drive wiring.');
