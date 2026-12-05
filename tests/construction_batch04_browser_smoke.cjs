/* Optional actual-server Chromium/GPU regression. Restore pinned inputs before running. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1350,height:900}}),errors=[],external=[],out='data/generated/construction-batch04';fs.mkdirSync(out,{recursive:true});p.setDefaultTimeout(60000);
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await p.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  const worldBefore=await(await p.request.get(base+'/world')).json(),data=await(await p.request.get(base+'/south-corridor.json')).json();
  assert.equal(data.buildings.length,107);assert.equal(data.roads.length,62);assert.equal(data.stadium.sourceId,'way/9931524');assert.equal(data.anchors.length,3);for(const a of data.anchors)assert.equal(a.footprint,null);
  await p.goto(base+'/south-corridor');await p.waitForFunction(()=>corridorStudy.ready||corridorStudy.error);assert.equal(await p.evaluate(()=>corridorStudy.error),undefined);assert.equal(await p.locator('#building option').count(),108);
  for(const focus of ['nyayo','roads','airtel','sameer','gm','overview']){await p.selectOption('#focus',focus);await p.waitForFunction(k=>corridorStudy.focus===k,focus);await p.screenshot({path:out+'/'+focus+'.png'});assert.ok((await p.locator('#evidence').textContent()).length>60);}
  const allocated=await p.evaluate(()=>corridorStudy.geometries);assert.ok(allocated<1600);
  for(let i=0;i<3;i++)for(const focus of ['airtel','sameer','nyayo','roads','overview'])await p.selectOption('#focus',focus);
  await p.screenshot({path:out+'/overview-repeat.png'});assert.equal(await p.evaluate(()=>corridorStudy.geometries),allocated,'focus changes reuse existing meshes');
  for(const key of ['ground','expressway','buildings','stadium','references','landscape','labels']){await p.locator('#'+key).uncheck();assert.equal(await p.evaluate(k=>corridorStudy.layers[k],key),false);await p.locator('#'+key).check();}
  await p.selectOption('#focus','roads');await p.locator('#expressway').uncheck();await p.screenshot({path:out+'/ground-roads-only.png'});await p.locator('#expressway').check();
  for(const b of data.buildings){await p.selectOption('#building',b.sourceId);assert.equal(await p.evaluate(()=>corridorStudy.focus),b.sourceId);assert.ok((await p.locator('#evidence').textContent()).includes('source-tagged levels'));}
  await p.selectOption('#focus','airtel');await p.locator('#light').fill('50');await p.waitForFunction(()=>corridorStudy.light===.5);await p.screenshot({path:out+'/airtel-dusk.png'});await p.locator('#night').click();await p.waitForFunction(()=>corridorStudy.light===1);await p.screenshot({path:out+'/airtel-night.png'});await p.locator('#day').click();assert.equal(await p.evaluate(()=>corridorStudy.light),0);
  await p.locator('#wire').click();assert.equal(await p.evaluate(()=>corridorStudy.wire),true);await p.locator('#wire').click();await p.locator('#reset').click();
  await p.setViewportSize({width:390,height:844});await p.selectOption('#focus','nyayo');await p.screenshot({path:out+'/mobile-nyayo.png'});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.emulateMedia({reducedMotion:'reduce'});await p.selectOption('#focus','sameer');
  const worldAfter=await(await p.request.get(base+'/world')).json();for(const key of ['lanes','sourceBuildings','buildings','scenario','presentation'])assert.deepEqual(worldBefore[key],worldAfter[key]);
  assert.equal(await p.evaluate(()=>corridorStudy.mapPlacement),false);assert.equal(await p.evaluate(()=>corridorStudy.navigationReady),false);assert.equal(await p.evaluate(()=>corridorStudy.collision),false);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: Nyayo/source outline, retained southern road source plus optional CBD extension, 107 southern source-building cameras, three reference landmarks, independent layers, day/dusk/night, geometry/reset/mobile/reduced-motion, stable GPU allocations, no browser network dependencies and unchanged driving world.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
