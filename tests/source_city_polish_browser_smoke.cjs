/* Optional full pinned Nairobi pack check. Screenshots/audit stay ignored. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=(process.env.AURA_NAIROBI_MAP_URL||'http://127.0.0.1:8080/nairobi-map').replace(/\/$/,'');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:850},deviceScaleFactor:.5});page.setDefaultTimeout(120000);
 const out='data/generated/source-city-polish';fs.mkdirSync(out,{recursive:true});const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.emulateMedia({reducedMotion:'reduce'});
 const manifest=await(await page.request.get(base+'/index.json')).text();
 await page.goto(base+'/');await page.waitForFunction(()=>window.__sourceCity3d?.activeLoads===0&&__sourceCity3d.environment.polish?.texturesLoaded===4);
 const initial=await page.evaluate(()=>__sourceCity3d);assert.equal(initial.environment.polish.texturesFailed,0);assert.equal(initial.environment.polish.landmarkPartsAvailable,13);assert(initial.environment.polish.landmarksLoaded>=7);assert(initial.environment.polish.grassClumps>0);assert(initial.environment.polish.islandsLoaded>0);
 await page.selectOption('#menuSection','Sky');
 for(const [id,name]of [['way/123414928','kicc'],['way/1579741701','times'],['way/1585904862','archives'],['relation/3224460','parliament']]){
  await page.selectOption('#polishLandmarkView',id);await page.waitForFunction(()=>__sourceCity3d.activeLoads===0);
  await page.screenshot({path:`${out}/${name}.png`});
 }
 console.log('Landmark close-ups captured');
 await page.locator('#architecturePolish').uncheck();await page.locator('#architecturePolish').check();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const warmed=await page.evaluate(()=>({geometry:__sourceCity3d.geometries,clumps:__sourceCity3d.environment.polish.grassClumps,landmarks:__sourceCity3d.environment.polish.landmarksLoaded}));
 for(let i=0;i<2;i++){for(const id of ['architecturePolish','grassBlades','roundaboutPolish'])await page.locator('#'+id).uncheck();for(const id of ['architecturePolish','grassBlades','roundaboutPolish'])await page.locator('#'+id).check();}
 await page.waitForFunction(expected=>__sourceCity3d.geometries===expected.geometry,warmed);
 assert.deepEqual(await page.evaluate(()=>({geometry:__sourceCity3d.geometries,clumps:__sourceCity3d.environment.polish.grassClumps,landmarks:__sourceCity3d.environment.polish.landmarksLoaded})),warmed);
 await page.locator('#surfacePolish').uncheck();await page.locator('#surfacePolish').check();
 await page.locator('#duskPreview').check();await page.waitForFunction(()=>__sourceCity3d.environment.dusk);await page.screenshot({path:out+'/dusk.png'});
 await page.locator('#mappedLamps').uncheck();await page.locator('#mappedLamps').check();await page.locator('#detailsLayer').uncheck();await page.locator('#detailsLayer').check();
 assert.equal(await(await page.request.get(base+'/index.json')).text(),manifest);assert.equal(await page.evaluate(()=>__sourceCity3d.navigationReady),false);
 // Compile the optional photographic paths, blades and lamp-pool shader even if
 // this region contains no explicitly asphalt-tagged roads or near-camera grass.
 const synthetic=await page.evaluate(async()=>{
  const T=await import('./vendor/three.module.js'),P=await import('./source_city_polish.mjs'),M=await import('./source_city_materials.mjs'),D=await import('./source_map_details.mjs');
  const textures=P.loadPolishTextures(T,1);M.setSurfaceTextureLibrary(textures);
  const tile={buildings:[],roads:[],details:[{kind:'green',sourceId:'way/1',tags:{landuse:'grass'},points:[[-10,-10],[10,-10],[10,10],[-10,10]]},{kind:'lamp',sourceId:'node/2',tags:{},points:[[4,4]]}]};
  const scene=new T.Scene(),blade=P.grassMaterial(T),grass=P.makeGrass(T,tile,blade,100),details=D.makeDetails(T,tile);D.setDetailPresentation(details,{dusk:true});scene.add(grass,details,new T.HemisphereLight(0xffffff,0x666666,2));
  const materials=[];
  for(const [i,key]of ['asphalt','green'].entries()){const g=new T.PlaneGeometry(12,12);g.rotateX(-Math.PI/2);if(key==='asphalt')g.setAttribute('sourceEdge',new T.Float32BufferAttribute(new Array(g.attributes.position.count).fill(0),1));const material=M.surfaceMaterial(T,key,{road:key==='asphalt'}),mesh=new T.Mesh(g,material);mesh.position.x=i*16;scene.add(mesh);materials.push(material);}
  const camera=new T.PerspectiveCamera(55,1,.1,500);camera.position.set(15,25,35);camera.lookAt(0,0,0);const renderer=new T.WebGLRenderer();renderer.setSize(300,300);renderer.render(scene,camera);
  const programs=renderer.info.programs.length,clumps=grass.userData.clumps,pools=details.userData.mappedLampPools;
  P.disposePolish(grass);D.disposeDetails(details);materials.forEach(m=>m.dispose());scene.traverse(o=>o.geometry?.dispose());blade.dispose();Object.values(textures).forEach(t=>t?.isTexture&&t.dispose());renderer.dispose();return{programs,clumps,pools};
 });assert(synthetic.programs>=5&&synthetic.clumps>0&&synthetic.pools===1);
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:out+'/mobile.png'});
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'/audit.json',JSON.stringify({initial:initial.environment.polish,warmed,synthetic,errors},null,2));
 console.log('PASS Nairobi visual polish: four texture loads, source-bound landmark studies, masked grass/islands, close-up views, leak-free layer toggles, dusk lamp pools, photographic/grass GLSL, mobile and immutable manifest.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
