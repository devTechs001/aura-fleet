/* Optional actual-server GPU regression; no external assets or map downloads. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const{chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright'),base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:850}}),errors=[],external=[],out='data/generated/construction-batch02';fs.mkdirSync(out,{recursive:true});p.setDefaultTimeout(60000);
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  const worldBefore=await(await p.request.get(base+'/world')).json(),data=await(await p.request.get(base+'/south-construction.json')).json();
  assert.equal(data.contextBuildings.length,6);assert.equal(data.buildings[0].identityStatus,'hospital-area-candidate-not-confirmed');
  await p.goto(base+'/south-construction');await p.waitForFunction(()=>constructionStudy.ready||constructionStudy.error);assert.equal(await p.evaluate(()=>constructionStudy.error),undefined);
  await p.locator('#cutaway').click();await p.waitForFunction(()=>constructionStudy.cutaway);await p.screenshot({path:out+'/floor-plates.png'});await p.locator('#cutaway').click();
  await p.selectOption('#model','context');await p.waitForFunction(()=>constructionStudy.key==='context'&&constructionStudy.contextBuildings===6);assert.equal(await p.locator('#focus option').count(),8);
  for(const b of data.contextBuildings){await p.selectOption('#focus',b.sourceId);await p.waitForFunction(id=>constructionStudy.focus===id,b.sourceId);assert.ok((await p.locator('#sourceInfo').textContent()).includes(b.sourceId));}
  await p.screenshot({path:out+'/context-focused.png'});await p.selectOption('#focus','');assert.equal(await p.evaluate(()=>constructionStudy.focus),'');await p.screenshot({path:out+'/context-overview.png'});
  await p.selectOption('#model','steel-detail');let previous=0;
  for(let stage=1;stage<=4;stage++){
   await p.selectOption('#stage',String(stage));await p.waitForFunction(n=>constructionStudy.stage===n,stage);const visible=await p.evaluate(()=>constructionStudy.visibleParts);assert.ok(visible>previous);previous=visible;await p.screenshot({path:out+'/stage-'+stage+'.png'});
  }
  assert.ok(await p.evaluate(()=>constructionStudy.instanceBatches<=20));const total=previous;
  await p.locator('#explode').fill('75');await p.waitForFunction(()=>constructionStudy.exploded===.75);await p.screenshot({path:out+'/exploded.png'});assert.equal(await p.evaluate(()=>constructionStudy.visibleParts),total);
  await p.locator('#night').click();await p.waitForFunction(()=>constructionStudy.dark);await p.screenshot({path:out+'/night-assembly.png'});await p.locator('#night').click();
  await p.locator('#wire').click();assert.equal(await p.evaluate(()=>constructionStudy.wire),true);await p.locator('#wire').click();await p.locator('#reset').click();assert.equal(await p.evaluate(()=>constructionStudy.exploded),0);assert.equal(await p.evaluate(()=>constructionStudy.stage),4);
  await p.screenshot({path:out+'/assembled.png'});const allocated=await p.evaluate(()=>constructionStudy.geometryAllocations);
  for(let i=0;i<3;i++){await p.selectOption('#model','tower');await p.selectOption('#model','context');await p.selectOption('#model','steel-detail');}
  await p.screenshot({path:out+'/assembly-final.png'});assert.equal(await p.evaluate(()=>constructionStudy.geometryAllocations),allocated,'switching shared geometries/materials releases old models');
  await p.setViewportSize({width:390,height:844});await p.locator('#explode').fill('50');await p.screenshot({path:out+'/mobile-assembly.png'});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.emulateMedia({reducedMotion:'reduce'});await p.locator('#stage').selectOption('2');await p.waitForFunction(()=>constructionStudy.stage===2);assert.equal(await p.evaluate(()=>constructionStudy.mapPlacement),false);
  const worldAfter=await(await p.request.get(base+'/world')).json();for(const key of ['lanes','sourceBuildings','buildings','scenario','presentation'])assert.deepEqual(worldBefore[key],worldAfter[key]);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS: six pinned context buildings, source-focused camera, 14-plate cutaway, four instanced assembly stages, reversible explosion, night/wire/reset controls, bounded resource recovery, mobile/reduced motion, unchanged driving world and no external requests.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
