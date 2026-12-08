'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1250,height:900},deviceScaleFactor:.5}),errors=[];
  page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.emulateMedia({reducedMotion:'reduce'});
  const base=process.env.AURA_ELDORET_MAP_URL||'http://127.0.0.1:8084',out='.cache/eldoret-road-review';fs.mkdirSync(out,{recursive:true});
  const manifest=await(await page.request.get(base+'/index.json')).json();assert.equal(manifest.city.id,'eldoret');assert.equal(manifest.buildingModels,21335);assert.equal(manifest.tiles.length,527);
  const review=await(await page.request.get(base+'/eldoret_road_review.json')).json();assert.equal(review.records.length,73);
  await page.goto(base+'/');await page.waitForFunction(()=>window.__sourceCity3d?.buildingModels>100&&__sourceCity3d.activeLoads===0&&__sourceCity3d.environment.roadGradeReview.available===73);
  await page.screenshot({path:out+'/central.png'});
  await page.selectOption('#menuSection','Roads');assert.equal(await page.locator('#roadGradeWay option').count(),74);
  assert.ok((await page.locator('label[for="roadGradeWay"]').textContent()).startsWith('Eldoret'));
  assert.equal(await page.locator('#constructionWay').isDisabled(),true);assert.equal(await page.locator('#constructionOverlay').isDisabled(),true);
  assert.ok((await page.locator('#constructionCounts').textContent()).includes('0 construction-tagged'));
  for(const record of [review.records[0],review.records.find(r=>r.name)||review.records[1]]){
   await page.selectOption('#roadGradeWay',record.sourceId);
   await page.waitForFunction(id=>__sourceCity3d.environment.roadGradeReview.selected===id&&__sourceCity3d.activeLoads===0&&document.querySelector('#roadGradeEvidence a')?.href.endsWith('/'+id),record.sourceId);
   const text=await page.locator('#roadGradeEvidence').textContent();assert.ok(text.includes('node/'+record.anchorNodeId));assert.ok(text.includes('No bridge deck'));assert.equal(await page.evaluate(()=>__sourceCity3d.environment.roadGradeReview.geometryAdded),false);
  }
  const deferred=new Set(review.records.map(r=>r.sourceId));for(const id of await page.evaluate(()=>__sourceCity3d.loadedTileIds)){
   const tile=await(await page.request.get(base+'/'+manifest.tiles.find(t=>t.id===id).file)).json();assert.ok(tile.roads.every(r=>!deferred.has(r.sourceId)),'no flat bridge substitutes');
  }
  await page.locator('#roadGradeEvidence').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/grade-review.png'});
  await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:out+'/mobile.png'});
  await page.selectOption('#roadGradeWay','');assert.equal(await page.locator('#roadGradeEvidence a').count(),0);
  // A stale/cross-city receipt must not leave review destinations enabled.
  await page.route(/eldoret_road_review.*\.json/,async route=>route.fulfill({json:{...review,sourceReceipt:{...review.sourceReceipt,id:'nakuru-bbbike-xml'}}}));
  await page.reload();await page.waitForFunction(()=>document.querySelector('#roadGradeWay').textContent.includes('unavailable'));
  assert.equal(await page.locator('#roadGradeWay').isDisabled(),true);assert.equal(await page.locator('#roadGradeEvidence a').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: actual whole-source Eldoret view, 73 exact grade reviews, retained-node links, zero flat substitutes/live-work claims, mobile, stale receipt fails closed and no browser/shader errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
