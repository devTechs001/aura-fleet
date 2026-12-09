'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1250,height:900},deviceScaleFactor:.75}),errors=[];
  page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.emulateMedia({reducedMotion:'reduce'});
  const base=(process.env.AURA_NAIROBI_MAP_URL||'http://127.0.0.1:8082/nairobi-map').replace(/\/$/,''),out='.cache/nairobi-road-review';fs.mkdirSync(out,{recursive:true});
  const manifest=await(await page.request.get(base+'/index.json')).json();assert.equal(manifest.city.id,'nairobi');assert.equal(manifest.buildingModels,615961);assert.equal(manifest.tiles.length,698);
  const review=await(await page.request.get(base+'/nairobi_road_review.json')).json();assert.equal(review.records.length,1011);assert.equal(review.counts.constructionTaggedRoadWays,5);
  const construction=await(await page.request.get(base+'/nairobi_road_construction_index.json')).json();assert.deepEqual(construction.counts,{sourceTaggedWays:5,eligibleFlatReviewWays:3,gradeDeferredWays:2});
  await page.goto(base+'/');await page.waitForFunction(()=>window.__sourceCity3d?.city==='nairobi'&&__sourceCity3d.buildingModels>1000&&__sourceCity3d.activeLoads===0&&__sourceCity3d.environment.roadGradeReview.available===1011&&__sourceCity3d.environment.constructionReview.taggedWays===5);
  await page.screenshot({path:out+'/cbd.png'});
  await page.selectOption('#menuSection','Roads');assert.equal(await page.locator('#roadGradeWay option').count(),1012);
  assert.ok((await page.locator('label[for="roadGradeWay"]').textContent()).startsWith('Nairobi'));
  assert.ok((await page.locator('#roadGradeCounts').textContent()).includes('1011 grade-deferred source ways · 5 construction-tagged highway ways'));
  assert.equal(await page.locator('#constructionWay option').count(),6);
  assert.equal(await page.locator('#constructionWay').isDisabled(),false);
  assert.equal(await page.locator('#constructionOverlay').isDisabled(),false);
  assert.ok((await page.locator('#constructionCounts').textContent()).includes('5 tagged ways · 3 flat review candidates · 2 grade-deferred'));
  for(const id of ['way/1053752439','way/43270172','way/881142923']){
   const record=review.records.find(r=>r.sourceId===id);assert.ok(record,id);
   await page.selectOption('#roadGradeWay',record.sourceId);
   await page.waitForFunction(id=>__sourceCity3d.environment.roadGradeReview.selected===id&&__sourceCity3d.activeLoads===0&&document.querySelector('#roadGradeEvidence a')?.href.endsWith('/'+id),record.sourceId);
   const text=await page.locator('#roadGradeEvidence').textContent();assert.ok(text.includes('node/'+record.anchorNodeId));assert.ok(text.includes('No bridge deck'));assert.equal(await page.evaluate(()=>__sourceCity3d.environment.roadGradeReview.geometryAdded),false);
   if(id==='way/1053752439'){await page.locator('#roadGradeEvidence').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/expressway-grade-review.png'});}
   if(id==='way/43270172'){await page.locator('#roadGradeEvidence').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/underpass-grade-review.png'});}
  }
  await page.selectOption('#constructionWay','way/501395797');
  await page.waitForFunction(()=>__sourceCity3d.activeLoads===0&&document.querySelector('#constructionEvidence a')?.href.endsWith('/way/501395797'));
  assert.equal(await page.locator('#constructionOverlay').isChecked(),true);
  await page.selectOption('#constructionWay','way/881142923');
  await page.waitForFunction(()=>__sourceCity3d.activeLoads===0&&document.querySelector('#constructionEvidence a')?.href.endsWith('/way/881142923'));
  assert.equal(await page.locator('#constructionOverlay').isChecked(),false);
  assert.ok((await page.locator('#constructionEvidence').textContent()).includes('No bridge, deck, ramp'));
  const deferred=new Set(review.records.map(r=>r.sourceId));for(const id of await page.evaluate(()=>__sourceCity3d.loadedTileIds)){
   const tile=await(await page.request.get(base+'/'+manifest.tiles.find(t=>t.id===id).file)).json();assert.ok(tile.roads.every(r=>!deferred.has(r.sourceId)),'no flat bridge substitutes');
  }
  await page.setViewportSize({width:390,height:844});await page.selectOption('#menuSection','Roads');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:out+'/mobile.png'});
  await page.selectOption('#roadGradeWay','');assert.equal(await page.locator('#roadGradeEvidence a').count(),0);
  // Stale/cross-city receipts must fail closed.
  await page.route(/nairobi_road_review.*\.json/,async route=>route.fulfill({json:{...review,sourceReceipt:{...review.sourceReceipt,id:'nakuru-bbbike-xml'}}}));
  await page.route(/nairobi_road_construction_index.*\.json/,async route=>route.fulfill({json:{...construction,sourceReceipt:{...construction.sourceReceipt,id:'kisumu-bbbike-xml'}}}));
  await page.reload();await page.waitForFunction(()=>document.querySelector('#roadGradeWay').textContent.includes('unavailable')&&document.querySelector('#constructionWay').textContent.includes('unavailable'));
  assert.equal(await page.locator('#roadGradeWay').isDisabled(),true);assert.equal(await page.locator('#constructionWay').isDisabled(),true);assert.equal(await page.locator('#constructionOverlay').isDisabled(),true);assert.equal(await page.locator('#roadGradeEvidence a').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: actual whole-upload Nairobi view (615,961 buildings / 698 tiles), 1,011 exact grade reviews, 5 construction-tagged reviews (3 flat / 2 grade-deferred), zero flat substitutes/live-work claims, mobile, stale receipts fail closed and no browser/shader errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
