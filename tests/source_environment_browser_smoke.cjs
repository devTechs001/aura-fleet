/* Actual source-map viewer plus real Three shader/instance lifecycle checks. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright'),base=process.env.AURA_NAIROBI_MAP_URL||'http://127.0.0.1:8080/nairobi-map';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1280,height:850},deviceScaleFactor:.7}),errors=[],out='data/generated/source-environment';fs.mkdirSync(out,{recursive:true});page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto(base+'/');await page.waitForFunction(()=>window.__sourceCity3d?.buildingModels>1000&&__sourceCity3d.activeLoads===0);
 const day=await page.evaluate(()=>__sourceCity3d);assert.ok(day.environment.mappedTrees>0);assert.ok(day.environment.mappedLamps>0);assert.equal(day.environment.pointLights,0);
 const shaderAndInstances=await page.evaluate(async()=>{
  const T=await import('./vendor/three.module.js'),{makeDetails,disposeDetails,setDetailPresentation}=await import('./source_map_details.mjs'),{surfaceMaterial,ROAD_MATERIALS,roadBuffers}=await import('./source_city_materials.mjs');
  const tile={details:[{sourceId:'node/1',kind:'tree',points:[[5,3]],tags:{height:'8',diameter_crown:'4'}},{sourceId:'node/2',kind:'lamp',points:[[12,-2]],tags:{}},{sourceId:'way/3',kind:'green',points:[[0,0],[0,15],[15,15],[15,0],[0,0]],tags:{landuse:'grass'}}]},snapshot=JSON.stringify(tile),details=makeDetails(T,tile);
  const counts=details.children.filter(o=>o.isInstancedMesh).map(o=>o.count),matrix=new T.Matrix4(),translation=new T.Vector3(),errors=[];
  for(const mesh of details.children.filter(o=>o.isInstancedMesh)){mesh.getMatrixAt(0,matrix);translation.setFromMatrixPosition(matrix);const form=mesh.userData.forms[0];if(translation.x!==form.point[0]||translation.z!==-form.point[1])errors.push('source anchor moved');}
  setDetailPresentation(details,{trees:false,lamps:true,dusk:true});if(details.children.filter(o=>o.userData.detailKind==='tree').some(o=>o.visible))errors.push('tree toggle');
  const scene=new T.Scene();scene.add(details,new T.HemisphereLight(0xffffff,0x555555,2));const keys=Object.keys(ROAD_MATERIALS),materials=[];
  for(const [i,key]of keys.entries()){
   const road={widthM:2,points:[[i*3,20],[i*3,35]],surface:key==='pavers'?'paving_stones':key,highway:key==='construction'?'construction':'path'},bucket=Object.values(roadBuffers({roads:[road]}))[0],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(bucket.positions,3));g.setAttribute('sourceEdge',new T.Float32BufferAttribute(bucket.edges,1));g.computeVertexNormals();const material=surfaceMaterial(T,key,{road:true});materials.push(material);scene.add(new T.Mesh(g,material));
  }
  for(const [i,key]of ['ground','water'].entries()){const g=new T.PlaneGeometry(5,5);g.rotateX(-Math.PI/2);const mat=surfaceMaterial(T,key),mesh=new T.Mesh(g,mat);mesh.position.x=25+i*6;materials.push(mat);scene.add(mesh);}
  const camera=new T.PerspectiveCamera(55,1,.1,1000);camera.position.set(20,65,60);camera.lookAt(15,0,-5);const renderer=new T.WebGLRenderer({antialias:false});renderer.setSize(300,300);renderer.render(scene,camera);const programs=renderer.info.programs.length;
  if(JSON.stringify(tile)!==snapshot)errors.push('source mutation');
  // Disposing an instance must release renderer-side instance buffers too.
  let released=0;details.children.filter(o=>o.isInstancedMesh).forEach(o=>o.addEventListener('dispose',()=>released++));disposeDetails(details);
  scene.remove(details);scene.traverse(o=>{o.geometry?.dispose();});materials.forEach(m=>m.dispose());renderer.dispose();return {counts,errors,programs,released};
 });assert.deepEqual(shaderAndInstances.errors,[]);assert.deepEqual(shaderAndInstances.counts,[1,1,1,1]);assert.equal(shaderAndInstances.released,4);assert.ok(shaderAndInstances.programs>=10);
 await page.screenshot({path:out+'/day.png'});await page.locator('#duskPreview').check();await page.waitForFunction(()=>__sourceCity3d.environment.dusk);await page.screenshot({path:out+'/dusk.png'});
 await page.locator('#mappedTrees').uncheck();await page.locator('#mappedLamps').uncheck();await page.waitForFunction(()=>!__sourceCity3d.environment.trees&&!__sourceCity3d.environment.lamps);
 const off=await page.evaluate(()=>__sourceCity3d);assert.equal(off.buildingModels,day.buildingModels);assert.equal(off.sourceDetails,day.sourceDetails);assert.equal(off.environment.mappedTrees,day.environment.mappedTrees);assert.equal(off.navigationReady,false);
 await page.locator('#detailsLayer').uncheck();await page.locator('#detailsLayer').check();await page.locator('#mappedTrees').check();await page.locator('#mappedLamps').check();await page.locator('#duskPreview').uncheck();
 // Load another region with presentation controls active, then return to CBD.
 const places=await page.locator('#sourcePlace option').evaluateAll(options=>options.map(o=>({value:o.value,text:o.textContent})));const karen=places.find(o=>o.text.startsWith('Karen ·'));assert.ok(karen);await page.locator('#duskPreview').check();await page.waitForFunction(()=>__sourceCity3d.environment.dusk);await page.selectOption('#sourcePlace',karen.value);await page.waitForFunction(ids=>__sourceCity3d.activeLoads===0&&__sourceCity3d.loadedTileIds.some(id=>!ids.includes(id)),day.loadedTileIds);
 assert.equal(await page.evaluate(()=>__sourceCity3d.environment.dusk),true);await page.locator('#duskPreview').uncheck();await page.locator('#cbd').click();await page.waitForFunction(()=>__sourceCity3d.activeLoads===0);await page.setViewportSize({width:390,height:844});await page.screenshot({path:out+'/mobile.png'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/audit.json',JSON.stringify({day,off,shaderAndInstances,errors},null,2));console.log('PASS actual source-map environment: mapped trees/lamps, day/dusk/layer controls, unchanged model/detail counts, all surface shaders, exact instance anchors, GPU disposal and mobile; no browser/GLSL errors.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
