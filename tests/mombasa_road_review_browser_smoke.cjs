'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1250,height:900},deviceScaleFactor:.75}),errors=[];
  page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.emulateMedia({reducedMotion:'reduce'});
  const base=(process.env.AURA_MOMBASA_MAP_URL||'http://127.0.0.1:8082/mombasa-map').replace(/\/$/,''),out='.cache/mombasa-road-review';fs.mkdirSync(out,{recursive:true});
  const manifest=await(await page.request.get(base+'/index.json')).json();assert.equal(manifest.city.id,'mombasa');assert.equal(manifest.buildingModels,3498);assert.equal(manifest.tiles.length,12);
  const review=await(await page.request.get(base+'/mombasa_road_review.json')).json();assert.equal(review.records.length,11);assert.equal(review.counts.constructionTaggedRoadWays,0);
  await page.goto(base+'/');await page.waitForFunction(()=>window.__sourceCity3d?.city==='mombasa'&&__sourceCity3d.buildingModels>200&&__sourceCity3d.activeLoads===0&&__sourceCity3d.environment.roadGradeReview.available===11&&__sourceCity3d.environment.constructionReview.taggedWays===0);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await page.locator('#cityName').textContent(),'Mombasa · source extract');
  assert.ok((await page.locator('#sourceCoverage').textContent()).includes('no Indian Ocean, Tudor Creek or Kilindini Harbour coastline inferred'));
  await page.screenshot({path:out+'/central.png'});
  await page.selectOption('#menuSection','Roads');assert.equal(await page.locator('#roadGradeWay option').count(),12);
  assert.ok((await page.locator('label[for="roadGradeWay"]').textContent()).startsWith('Mombasa'));
  assert.equal(await page.locator('#constructionWay').isDisabled(),true);
  assert.equal(await page.locator('#constructionOverlay').isDisabled(),true);
  assert.ok((await page.locator('#constructionCounts').textContent()).includes('0 construction-tagged highway ways'));
  for(const record of [review.records[0],review.records.find(r=>r.name)||review.records[1]]){
   await page.selectOption('#roadGradeWay',record.sourceId);
   await page.waitForFunction(id=>__sourceCity3d.environment.roadGradeReview.selected===id&&__sourceCity3d.activeLoads===0&&document.querySelector('#roadGradeEvidence a')?.href.endsWith('/'+id),record.sourceId);
   const text=await page.locator('#roadGradeEvidence').textContent();assert.ok(text.includes('node/'+record.anchorNodeId));assert.ok(text.includes('No bridge deck'));assert.equal(await page.evaluate(()=>__sourceCity3d.environment.roadGradeReview.geometryAdded),false);
  }
  const deferred=new Set(review.records.map(r=>r.sourceId));for(const id of await page.evaluate(()=>__sourceCity3d.loadedTileIds)){
   const tile=await(await page.request.get(base+'/'+manifest.tiles.find(t=>t.id===id).file)).json();assert.ok(tile.roads.every(r=>!deferred.has(r.sourceId)),'no flat bridge substitutes');
  }
  await page.locator('#roadGradeEvidence').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/grade-review.png'});
  await page.selectOption('#menuSection','Sky');
  await page.waitForFunction(()=>document.querySelector('#landscapeCounts').textContent.includes('33 vegetation polygons')&&document.querySelector('#furnishingCounts').textContent.includes('2 bus_stop'));
  await page.screenshot({path:out+'/sky-furnishings.png'});
  await page.setViewportSize({width:390,height:844});await page.selectOption('#menuSection','Explore');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:out+'/mobile.png'});
  await page.selectOption('#menuSection','Roads');await page.selectOption('#roadGradeWay','');assert.equal(await page.locator('#roadGradeEvidence a').count(),0);
  // Stale/cross-city receipts must fail closed.
  await page.route(/mombasa_road_review.*\.json/,async route=>route.fulfill({json:{...review,sourceReceipt:{...review.sourceReceipt,id:'kakamega-bbbike-xml'}}}));
  await page.reload();await page.waitForFunction(()=>document.querySelector('#roadGradeWay').textContent.includes('unavailable'));
  assert.equal(await page.locator('#roadGradeWay').isDisabled(),true);assert.equal(await page.locator('#roadGradeEvidence a').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: actual whole-source Mombasa view (3,498 buildings / 12 tiles), 11 exact grade reviews, 0 construction-tagged ways, coastal facade & furnishings, zero flat substitutes/live-work claims, mobile, stale receipts fail closed and no browser/shader errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
