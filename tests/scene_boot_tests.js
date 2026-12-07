/* Execute the actual inline boot controller with fake IO, never a second implementation. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('tools/web_preview3d.html','utf8');
const code=html.split('// SCENE_BOOT_BEGIN')[1].split('\n').slice(1).join('\n').split('async function startCityScene(){')[0];
function harness({fail=0,missing=false}={}){
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{style:{},hidden:false,textContent:''});return nodes.get(id);};
 const w={AuraAmbientLife:{create(){}},AuraRoadSurface:{createEnvironment(){}},AuraTerrainNature:{exclusion(){}},AuraWorldGeometry:{lanePoint(){}},AuraSourceBuildingMesh:{createPrism(){}},AuraNairobiDetail:{facadeMaterial(){},setNight(){},facadeKey(){}},AuraCityLighting:{create(){}}};
 const paths={'/road-surface.js':'AuraRoadSurface','/world-geometry.js':'AuraWorldGeometry','/nairobi-detail.js':'AuraNairobiDetail'};
 let calls=0,loads=[];
 if(missing)delete w.AuraWorldGeometry;
 const globals={window:w,$:get,console:{warn(){}},AbortController,setTimeout,clearTimeout,Date,Error,
  document:{getElementById:get,createElement(){return {remove(){}};},head:{appendChild(s){const path=s.src.split('?')[0];loads.push(path);w[paths[path]]=path==='/world-geometry.js'?{lanePoint(){}}:{facadeMaterial(){},setNight(){},facadeKey(){}};s.onload();}}},
  fetch:async()=>{calls++;return {ok:calls>fail,status:503,json:async()=>({lanes:[{}],buildings:[]})};}};
 vm.createContext(globals);vm.runInContext(code,globals);
 return {globals,w,get,get calls(){return calls;},loads,run:s=>vm.runInContext(s,globals)};
}
(async()=>{
 const good=harness();await good.run('ensureSceneDependencies()');assert.equal(good.loads.length,0);
 const retry=harness({fail:1,missing:true});await retry.run('ensureSceneDependencies()');assert.deepEqual(retry.loads,['/world-geometry.js','/nairobi-detail.js']);
 const absentBirds=harness();delete absentBirds.w.AuraAmbientLife;absentBirds.globals.document.head.appendChild=s=>s.onerror();
 await absentBirds.run('ensureSceneDependencies()');assert.match(absentBirds.run('worldLoad.warnings.join()'),/Some city detail could not load/);
 const world=await retry.run('fetchSceneWorld()');assert.ok(world.lanes.length);assert.equal(retry.calls,2);
 assert.match(retry.get('sceneLoadText').textContent,/Retrying city/);
 const broken=harness({missing:true});let scriptAttempts=0;
 broken.globals.document.head.appendChild=s=>{scriptAttempts++;s.onerror();};
 await assert.rejects(broken.run('ensureSceneDependencies()'),/Could not load/);assert.equal(scriptAttempts,2);
 const invalid=harness();let invalidAttempts=0;
 invalid.globals.fetch=async()=>{invalidAttempts++;return {ok:true,json:async()=>({error:'No city'})};};
 await assert.rejects(invalid.run('fetchSceneWorld()'),/missing roads/);assert.equal(invalidAttempts,3);
 const failed=harness({fail:99});await assert.rejects(failed.run('fetchSceneWorld()'),/HTTP 503/);assert.equal(failed.calls,3);
 assert.match(html,/state && worldLoad.status==='ready'/,'do not display a vehicle floating in an unloaded city');
 assert.match(html,/worldLoad.status='error'/);assert.match(html,/sceneRetry/);
 console.log('PASS: actual scene boot retries network/helpers, repairs captured dependencies and gates gameplay until the city is ready.');
})().catch(e=>{console.error(e);process.exitCode=1;});
