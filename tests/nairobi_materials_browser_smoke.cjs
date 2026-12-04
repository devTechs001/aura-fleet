/* Optional real C++/Chromium material + architecture study regression. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  const source=JSON.parse(fs.readFileSync('data/generated/nairobi_cbd_source_draft.json'));
  const out='data/generated/nairobi_material_review';fs.mkdirSync(out,{recursive:true});
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});await page.goto(base+'/drive');
  await page.waitForFunction(()=>window._nairobiDetail?.landmarks.length===20,null,{timeout:120000});
  await page.locator('#start .card h1').click();await page.locator('#displayBtn').click();await page.locator('#showRouteStudy').check();
  const served=await(await page.request.get(base+'/world')).json();
  assert.equal(served.sourceBuildings.length,1225);assert.equal(served.lanes.length,2128);assert.ok(served.sourceBuildings.every(b=>Number.isInteger(b.floors)&&b.floors>0));
  const hilton=served.sourceBuildings.find(b=>b.sourceId==='way/239055333');assert.equal(hilton.heightM,80);assert.equal(hilton.floors,22);
  assert.deepEqual(hilton.footprint,source.environment.sourceBuildings.find(b=>b.sourceId===hilton.sourceId).footprint);
  const city=await page.evaluate(()=>{
   let invalid=0,facadeMeshes=0;scene.traverse(o=>{if(o.geometry?.attributes.facadeUV)facadeMeshes++;for(const a of Object.values(o.geometry?.attributes||{}))for(const n of a.array)if(!Number.isFinite(n))invalid++;});
   return {invalid,facadeMeshes,tags:scene.children.filter(o=>o.userData.type==='landmarkNameTag').length,hilton:scene.children.find(o=>o.userData.sourceId==='way/239055333')?.userData};
  });assert.equal(city.invalid,0);assert.equal(city.tags,20);assert.ok(city.facadeMeshes>1200);assert.ok(city.hilton);
  assert.equal(await page.locator('a[href="/architecture-studies"]').count(),1);
  for(const [name,file]of [['Afya Centre','afya-materials'],['Hilton Nairobi · circular tower','hilton-source-ring']]){
   const value=await page.locator('#landmarkSelect option').evaluateAll((nodes,name)=>nodes.find(n=>n.textContent===name).value,name);await page.locator('#landmarkSelect').selectOption(value);await page.waitForTimeout(250);await page.screenshot({path:out+'/'+file+'.png',timeout:90000});
  }
  await page.goto(base+'/architecture-studies');await page.waitForFunction(()=>window._architectureStudy?.key==='cooperative');
  assert.equal(await page.evaluate(()=>_architectureStudy.mapPlacement),false);assert.match(await page.locator('.badge').textContent(),/not map placement/i);
  await page.screenshot({path:out+'/cooperative-study.png',timeout:90000});
  await page.locator('#orbit').evaluate(e=>{e.value='-25';e.dispatchEvent(new Event('input',{bubbles:true}));});await page.locator('#night').click();assert.equal(await page.locator('#night').getAttribute('aria-pressed'),'true');
  await page.screenshot({path:out+'/cooperative-night.png',timeout:90000});
  await page.locator('#model').selectOption('farmers');await page.locator('#night').click();await page.locator('#reset').click();
  const study=await page.evaluate(()=>{let invalid=0;model.traverse(o=>{for(const a of Object.values(o.geometry?.attributes||{}))for(const n of a.array)if(!Number.isFinite(n))invalid++;});return {invalid,bounds:new THREE.Box3().setFromObject(model).max.y,scope:model.userData};});
  assert.equal(study.invalid,0);assert.ok(Math.abs(study.bounds-43)<.01);assert.equal(study.scope.mapPlacement,false);assert.match(await page.locator('#subtitle').textContent(),/behind Afya/);
  await page.screenshot({path:out+'/farmers-study.png',timeout:90000});
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.ok(await page.locator('#model').isVisible());
  assert.equal((await page.request.get(base+'/architecture-research')).status(),200);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS: 20 city landmarks, 1225 floor-aware source buildings, exact Hilton ring/height, metre facade attributes, isolated Co-op/Farmers day/night/mobile studies, no external/browser/GLSL errors. '+JSON.stringify({city,study}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
