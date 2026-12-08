'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min'),N=require('../tools/nairobi_detail'),A=require('../tools/city_appearance');
const buildings=Array.from({length:1200},(_,i)=>({sourceId:'way/'+(120000+i),heightM:60,floors:18,footprint:[[0,0],[12,0],[12,18],[0,18]]})),saved=JSON.stringify(buildings);
const appearances=buildings.map(b=>N.buildingAppearance(b,{style:'city',color:'#919c9d',colorStatus:'artistic-palette'}));
assert.equal(new Set(appearances.map(a=>a.color)).size,12);
assert.deepEqual(appearances,[...buildings].reverse().map(b=>N.buildingAppearance(b,{style:'city',color:'#919c9d',colorStatus:'artistic-palette'})).reverse());
assert.ok(new Set(appearances.map(a=>N.facadeKey(a))).size<=12,'bounded material palette, not one material per source');
for(const tag of ['building:colour','building:color']){
 const b={...buildings[0],tags:{[tag]:'#296bb3'}};
 assert.equal(N.buildingAppearance(b).color,'#296bb3');assert.equal(A.style('nairobi',b).wall,'#296bb3');
 assert.equal(N.buildingAppearance(b).colorStatus,'source-tag-unverified');
}
assert.equal(N.buildingAppearance(buildings[0],{color:'#336699',colorStatus:'source-tag-unverified'}).color,'#336699');
for(const style of ['heritage','afya','tower','times','coop','anniversary','hospital'])assert.equal(N.buildingAppearance(buildings[0],{style,color:'#427185'}).color,'#427185');
const glass={...buildings[0],tags:{'building:material':'glass'}};
assert.equal(N.buildingAppearance(glass).style,'tower');assert.equal(A.style('nairobi',glass).family,3);
const designs=buildings.map(b=>A.style('nairobi',b));
assert.equal(new Set(designs.map(a=>a.wall)).size,12);
assert.deepEqual([...new Set(designs.map(a=>a.family))].sort(),[1,2,3]);
assert.ok(designs.filter(a=>a.family===3).length<buildings.length*.4,'not every high-rise is a curtain wall');
assert.equal(JSON.stringify(buildings),saved);
function shader(material){const s={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};material.onBeforeCompile(s);assert.ok(!s.fragmentShader.includes('${'));return s.fragmentShader;}
const city=shader(N.facadeMaterial(T,{style:'city'})),sameer=shader(N.facadeMaterial(T,{style:'sameer-approved'})),tower=shader(N.facadeMaterial(T,{style:'tower'}));
assert.ok(city.includes('vec3(0.24,0.235,0.22)'));assert.ok(city.includes('step(0.28,course)'));assert.ok(city.includes('step(0.80,bay)'));
assert.ok(sameer.includes('vec3(0.22,0.30,0.34)'));assert.ok(sameer.includes('step(0.23,course)'));assert.ok(sameer.includes('step(0.86,bay)'));assert.ok(tower.includes('vec3(0.29,0.40,0.45)'));
assert.ok(shader(A.facadeMaterial(T,{city:'nairobi'})).includes('vec3(.050,.046,.037)'));
assert.ok(shader(A.facadeMaterial(T,{city:'mombasa'})).includes('vec3(.028,.053,.061)'));
assert.notEqual(A.facadeMaterial(T,{city:'nairobi'}).customProgramCacheKey(),A.facadeMaterial(T,{city:'mombasa'}).customProgramCacheKey());
for(const f of ['tools/web_preview3d.html','tools/south_corridor.js','tools/corridor_neighborhoods.js','tools/corridor_bulk.js','tools/southern_ecosystem.js'])assert.ok(fs.readFileSync(f,'utf8').includes('buildingAppearance('),f);
assert.match(fs.readFileSync('tools/south_corridor.js','utf8'),/asset.depth,'sameer-approved','#b09f7d'/);
console.log('PASS: 12 deterministic bounded Nairobi colours across drive/construction, mixed tall-building families, source/profile colour precedence, neutral masonry panes, unchanged Sameer shader proportions and deliberate glass, no source mutation.');
