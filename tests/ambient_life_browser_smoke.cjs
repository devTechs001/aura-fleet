/* Optional Chromium integration against the actual C++ preview; no remote assets. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:740}}),errors=[],external=[];
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>{if(new URL(route.request().url()).origin!==new URL(base).origin){external.push(route.request().url());return route.abort();}return route.continue();});
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});
  const helper=await page.request.get(base+'/ambient-life.js');assert.match(helper.headers()['content-type'],/javascript/);assert.match(await helper.text(),/AuraAmbientLife/);
  await page.goto(base+'/drive?graphics=low');
  await page.waitForFunction(()=>window._worldLoad?.status==='ready'&&window._ambientPresentation?.birds===12,null,{timeout:120000});
  await page.locator('#start').click({position:{x:10,y:100}});await page.locator('#displayBtn').click();
  assert.equal(await page.locator('#ambientMotion').isChecked(),true);
  await page.locator('#ambientMotion').focus();await page.keyboard.press('Tab');
  assert.equal(await page.locator('#menuDrawer').evaluate(el=>el.classList.contains('open')),false,'Tab in sky controls must navigate, not open command menu');
  assert.equal(await page.locator('#ambientBirds').evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Space');await page.waitForFunction(()=>_ambientLife.stats.visible===0);
  await page.keyboard.press('Space');await page.waitForFunction(()=>_ambientLife.stats.visible===12);
  assert.equal(await page.evaluate(()=>!!keys.Space),false,'checkbox activation must not issue a driving key');
  const worldBefore=await page.evaluate(()=>JSON.stringify([world.lanes,world.sourceBuildings,world.scenario]));
  const phase=await page.evaluate(()=>_ambientPresentation.cloudPhase);
  await page.waitForFunction(p=>_ambientPresentation.cloudPhase>p,phase,{timeout:30000});
  await page.locator('#ambientMotion').uncheck();
  await page.waitForFunction(()=>!_ambientPresentation.moving&&_ambientLife.stats.paused);
  const paused=await page.evaluate(()=>({time:_ambientLife.stats.time,phase:natureSky.uniforms.phase.value,matrices:Array.from(_ambientLife.mesh.instanceMatrix.array)}));
  await page.waitForTimeout(350);
  assert.deepEqual(await page.evaluate(()=>({time:_ambientLife.stats.time,phase:natureSky.uniforms.phase.value,matrices:Array.from(_ambientLife.mesh.instanceMatrix.array)})),paused);
  const out='data/generated/ambient_review';fs.mkdirSync(out,{recursive:true});
  for(const [kind,index]of [['clear',0],['cirrus',1],['cumulus',2],['stratocumulus',3],['stratus',4],['nimbostratus',5]]){
   await page.selectOption('#ambientCloud',kind);await page.waitForFunction(i=>natureSky.state.index===i,index,{timeout:30000});
  }
  await page.selectOption('#ambientCloud','cumulus');await page.locator('#ambientBirds').uncheck();await page.waitForFunction(()=>_ambientLife.stats.visible===0);
  await page.locator('#ambientBirds').check();await page.waitForFunction(()=>_ambientLife.stats.visible===12);
  await page.locator('#ambientMotion').check();await page.waitForFunction(()=>!_ambientLife.stats.paused);
  await page.request.post(base+'/env',{data:{preset:'night',rain:0}});await page.waitForFunction(()=>_ambientLife.stats.visible===0,null,{timeout:30000});
  await page.request.post(base+'/env',{data:{preset:'midday',rain:1}});await page.waitForFunction(()=>_ambientLife.stats.visible===0);
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});await page.waitForFunction(()=>_ambientLife.stats.visible===12);
  assert.equal(await page.evaluate(()=>JSON.stringify([world.lanes,world.sourceBuildings,world.scenario])),worldBefore);
  const audit=await page.evaluate(()=>({instances:_ambientLife.mesh.count,draws:_ambientLife.stats.drawCalls,skyDetail:natureSky.uniforms.detail.value,landmarks:_nairobiDetail.landmarks.length,facadeMaterials:_sourceFacadeStats.materials,synthetic:_ambientLife.mesh.userData.synthetic,casts:_ambientLife.mesh.castShadow,pixels:renderer.domElement.width*renderer.domElement.height}));
  assert.equal(audit.draws,1);assert.equal(audit.skyDetail,0);assert.equal(audit.landmarks,20);assert.equal(audit.casts,false);assert.ok(audit.facadeMaterials<100);assert.ok(audit.pixels<=900000);
  console.log('City motion, clouds, activity and geometry checks passed.');
  await page.screenshot({path:out+'/city-controls.png',timeout:90000});
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const bounds=await page.locator('#displayMenu').boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=390);
  await page.screenshot({path:out+'/city-mobile.png',timeout:90000});
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>!_ambientPresentation.moving&&_ambientLife.stats.visible===0);
  assert.equal(await page.locator('#ambientMotion').isChecked(),false);assert.equal(await page.locator('#ambientBirds').isChecked(),false);
  await page.reload();await page.waitForFunction(()=>window._worldLoad?.status==='ready'&&window._ambientPresentation?.moving===false,null,{timeout:120000});
  assert.equal(await page.evaluate(()=>_ambientLife.stats.visible),0);
  console.log('Mobile and reduced-motion reload checks passed.');
  // Shared two-layer shader compiled on the lightweight studio's normal mode.
  await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:1280,height:800});await page.goto(base+'/terrain-lab');
  await page.waitForFunction(()=>window.natureStudio?.ready&&natureStudio.birds===18,null,{timeout:60000});
  for(const cloud of ['clear','cirrus','cumulus','stratocumulus','stratus','nimbostratus']){
   await page.selectOption('#cloud',cloud);await page.waitForFunction(c=>natureStudio.cloud===c,cloud);
  }
  assert.equal(await page.evaluate(()=>natureStudio.birds),0,'storm suppresses birds');
  await page.selectOption('#cloud','cumulus');await page.waitForFunction(()=>natureStudio.birds===18);
  await page.locator('#skyView').click();await page.waitForFunction(()=>natureStudio.view==='skyView');
  await page.screenshot({path:out+'/sky-and-birds.png',timeout:90000});
  await page.locator('#pause').click();const studioTime=await page.evaluate(()=>natureStudio.time);await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>natureStudio.time),studioTime);
  await page.locator('#hour').fill('0');await page.waitForFunction(()=>natureStudio.birds===0);
  await page.locator('#hour').fill('10');await page.locator('#birds').uncheck();await page.waitForFunction(()=>natureStudio.birds===0);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});
  console.log('PASS: actual city + studio, six cloud forms, drift/pause, bird toggles, day/night/storm response, source immutability, low budgets, mobile controls, reduced motion across reload, no browser/GLSL errors or external requests. '+JSON.stringify(audit));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
