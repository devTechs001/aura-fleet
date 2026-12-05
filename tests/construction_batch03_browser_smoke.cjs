/* Optional actual-server GPU checks. Requires locally restored checksum-verified inputs. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright'),base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:850}}),errors=[],external=[],out='data/generated/construction-batch03';fs.mkdirSync(out,{recursive:true});p.setDefaultTimeout(60000);
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  const worldBefore=await(await p.request.get(base+'/world')).json(),data=await(await p.request.get(base+'/south-construction.json')).json(),a=await(await p.request.get(base+'/south-approaches.json')).json();
  assert.equal(a.approaches.length,26);assert.deepEqual(a.frame,data.frame);assert.equal(a.navigationReady,false);assert.equal(a.collision,false);
  await p.goto(base+'/south-construction');await p.waitForFunction(()=>constructionStudy.ready||constructionStudy.error);assert.equal(await p.evaluate(()=>constructionStudy.error),undefined);
  await p.selectOption('#model','approaches');await p.waitForFunction(()=>constructionStudy.key==='approaches');assert.equal(await p.locator('#approach option').count(),26);
  for(const record of a.approaches){
   await p.selectOption('#approach',record.sourceId);assert.equal(await p.evaluate(()=>constructionStudy.approach.sourceId),record.sourceId);
   for(const [value,index] of [['0',0],['1000',record.points.length-1]]){
    await p.locator('#station').fill(value);const point=await p.evaluate(()=>constructionStudy.approach);
    assert.ok(Math.abs(point.x-record.points[index][0])<1e-6);assert.ok(Math.abs(point.north-record.points[index][1])<1e-6);
   }
  }
  await p.selectOption('#approach','way/344476914');await p.locator('#station').fill('500');await p.screenshot({path:out+'/nyayo-station.png'});
  for(const id of ['showSimplified','showDetailed','showMasses'])await p.locator('#'+id).uncheck();assert.deepEqual(await p.evaluate(()=>constructionStudy.layers),{simplified:false,detailed:false,buildings:false});
  await p.locator('#dims').click();await p.locator('#wire').click();await p.locator('#reset').click();assert.deepEqual(await p.evaluate(()=>constructionStudy.layers),{simplified:true,detailed:true,buildings:true});
  await p.locator('#approachOverview').click();await p.screenshot({path:out+'/evidence-overview.png'});
  await p.locator('#night').click();await p.screenshot({path:out+'/evidence-night.png'});await p.locator('#night').click();
  await p.screenshot({path:out+'/evidence-day.png'});const allocations=await p.evaluate(()=>constructionStudy.geometryAllocations);
  for(let i=0;i<3;i++){await p.selectOption('#model','context');await p.selectOption('#model','steel-detail');await p.selectOption('#model','approaches');}
  await p.locator('#approachOverview').click();await p.screenshot({path:out+'/context-return.png'});assert.equal(await p.evaluate(()=>constructionStudy.geometryAllocations),allocations);
  await p.setViewportSize({width:390,height:844});await p.locator('#station').fill('750');await p.screenshot({path:out+'/mobile-station.png'});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const worldAfter=await(await p.request.get(base+'/world')).json();for(const key of ['lanes','sourceBuildings','buildings','scenario','presentation'])assert.deepEqual(worldBefore[key],worldAfter[key]);
  await p.route('**/south-approaches.json',r=>r.fulfill({status:200,contentType:'application/json',body:'{}'}));
  await p.reload();await p.waitForFunction(()=>constructionStudy.ready||constructionStudy.error);assert.equal(await p.evaluate(()=>constructionStudy.error),undefined);assert.equal(await p.locator('#model option[value="approaches"]').isDisabled(),true);assert.equal(await p.locator('#approachWarning').isVisible(),true);await p.selectOption('#model','steel-detail');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: 26 source-feature endpoint stations, common metre frame, evidence controls, day/night/mobile views, bounded GPU resources, graceful missing-context fallback, unchanged driving world and no external requests.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
