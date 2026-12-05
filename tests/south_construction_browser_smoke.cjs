/* Optional real-server Chromium integration. No map source downloads. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const{chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright'),base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],external=[],out='data/generated/south-construction-review';fs.mkdirSync(out,{recursive:true});page.setDefaultTimeout(60000);
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  const before=await (await page.request.get(base+'/world')).json();
  const source=await (await page.request.get(base+'/south-construction.json')).json();assert.equal(source.buildings[0].dimensions.enclosingLengthM,74.982);assert.equal(source.alignments.length,2);
  await page.goto(base+'/south-construction');await page.waitForFunction(()=>constructionStudy.ready||constructionStudy.error);assert.equal(await page.evaluate(()=>constructionStudy.error),undefined);
  for(const key of ['tower','alignments','steel','steel-detail']){
   await page.selectOption('#model',key);await page.waitForFunction(k=>constructionStudy.key===k,key);assert.equal(await page.evaluate(()=>constructionStudy.mapPlacement),false);await page.screenshot({path:out+'/'+key+'.png'});
  }
  await page.selectOption('#model','tower');await page.locator('#wire').click();assert.equal(await page.locator('#wire').getAttribute('aria-pressed'),'true');await page.locator('#wire').click();
  await page.locator('#dims').click();assert.equal(await page.locator('#dims').getAttribute('aria-pressed'),'false');await page.locator('#dims').click();
  await page.locator('#night').click();await page.waitForFunction(()=>constructionStudy.dark);await page.screenshot({path:out+'/tower-night.png'});await page.locator('#night').click();
  await page.waitForFunction(()=>constructionStudy.key==='tower'&&constructionStudy.drawCalls>0);const allocation=await page.evaluate(()=>constructionStudy.geometryAllocations);
  for(let i=0;i<3;i++){await page.selectOption('#model','steel');await page.selectOption('#model','tower');}
  await page.screenshot({path:out+'/tower-final.png'});assert.equal(await page.evaluate(()=>constructionStudy.geometryAllocations),allocation,'model changes release old geometry');
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:out+'/mobile.png'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // Same studio/camera/daylight on the previous implementation and current one.
  const oldFiles={'/streetscape-lab':'tools/streetscape_lab.html','/nairobi-detail.js':'tools/nairobi_detail.js','/road-surface.js':'tools/road_surface.js','/city-lighting.js':'tools/city_lighting.js'};
  // A fixed historical object may be absent in restored/shallow checkouts.
  // Use the current baseline unless the caller explicitly supplies a comparison ref.
  const comparisonRef=process.env.AURA_MATERIAL_BASE_REF||'HEAD',oldBodies={};
  for(const [path,file]of Object.entries(oldFiles))oldBodies[path]=execFileSync('git',['show',comparisonRef+':'+file],{encoding:'utf8'});
  for(const [path,file]of Object.entries(oldFiles))await page.route(base+path,r=>r.fulfill({contentType:file.endsWith('.html')?'text/html':'application/javascript',body:oldBodies[path]}));
  await page.setViewportSize({width:1280,height:800});await page.goto(base+'/streetscape-lab');await page.waitForFunction(()=>streetStudio.ready);await page.locator('#pause').click();await page.screenshot({path:out+'/materials-before.png'});
  for(const path of Object.keys(oldFiles))await page.unroute(base+path);
  await page.reload();await page.waitForFunction(()=>streetStudio.ready||streetStudio.error);assert.equal(await page.evaluate(()=>streetStudio.error),undefined);await page.locator('#pause').click();await page.screenshot({path:out+'/materials-after.png'});
  await page.selectOption('#viewSelect','facade');await page.screenshot({path:out+'/facade-after.png'});
  await page.setViewportSize({width:640,height:480});await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});await page.goto(base+'/drive?graphics=low');await page.waitForFunction(()=>window._worldLoad?.status==='ready'&&window._streetContext,null,{timeout:120000});
  await page.locator('#start .card h1').click();
  const city=await page.evaluate(()=>{
   const datum=scene.children.find(o=>o.userData.type==='sourceUrbanDatum'),roads=scene.children.filter(o=>o.userData.type==='roadSurface');
   const apron=scene.getObjectByProperty('name','Nairobi coach terminal')?.children.find(o=>o.userData.type==='artisticApron');
   if(!apron||apron.geometry.index.count>=62*30*6)throw Error('Artistic apron must not blanket the source carriageway');
   return {landmarks:_nairobiDetail.landmarks.length,datum:datum.material.color.toArray(),roads:roads.length,decoded:roads.every(o=>o.material.userData.colorEncoding==='srgb-decoded'),facades:_sourceFacadeStats.materials};
  });
  // Texture requests finish after world geometry readiness; never review an untextured first frame.
  await page.waitForFunction(()=>scene.children.filter(o=>o.userData.type==='roadSurface').every(o=>o.material.map?.image?.width>0));
  const frame=await page.evaluate(()=>renderer.info.render.frame);
  await page.waitForFunction(f=>renderer.info.render.frame>f+2,frame);
  assert.equal(city.landmarks,20);assert.ok(city.datum.every(v=>v<.15));assert.ok(city.decoded);assert.ok(city.facades<100);await page.screenshot({path:out+'/city-after.png',timeout:120000});
  const after=await (await page.request.get(base+'/world')).json();for(const key of ['lanes','sourceBuildings','buildings','scenario','presentation'])assert.deepEqual(before[key],after[key],key+' must remain unchanged');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: construction routes, four source/sample views, shaders, source measurements, wire/dimension/night controls, bounded model disposal, mobile, before/after materials, actual city natural materials, unchanged world graph/geometry/presentation. '+JSON.stringify(city));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
