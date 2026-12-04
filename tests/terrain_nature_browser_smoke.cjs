/* Optional Chromium + Playwright smoke against the actual C++ preview.
 * AURA_NATURE_URL defaults to http://127.0.0.1:8080 (sandbox-side test only).
 * AURA_PLAYWRIGHT_MODULE and AURA_CHROMIUM_EXECUTABLE select ignored local tools.
 * All source mode assertions use SYNTHETIC injected metadata, not surveyed maps.
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_NATURE_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>{if(new URL(route.request().url()).origin!==new URL(base).origin){external.push(route.request().url());return route.abort();}return route.continue();});
  assert.equal((await page.request.get(base+'/terrain-nature-guide')).status(),200);
  await page.goto(base+'/terrain-lab');await page.waitForFunction(()=>window.natureStudio?.ready && natureStudio.textureReady);
  const out='data/generated/terrain_study';fs.mkdirSync(out,{recursive:true});
  const snap=name=>page.screenshot({path:out+'/'+name+'.png',timeout:90000});
  await page.locator('#pause').click();await snap('mixed');
  const initial=await page.evaluate(()=>natureStudio.count);assert.ok(initial>0 && initial<=12000);
  const time=await page.evaluate(()=>natureStudio.time);await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>natureStudio.time),time);
  for(const profile of ['short','tall','mixed','dry']){
   await page.selectOption('#grass',profile);assert.equal(await page.evaluate(()=>natureStudio.profile),profile);
   assert.ok(await page.evaluate(()=>natureStudio.count>0));if(profile==='tall')await snap('tall');
  }
  for(const terrain of ['flat','steep','rolling']){await page.selectOption('#terrain',terrain);assert.equal(await page.evaluate(()=>natureStudio.terrain),terrain);}
  for(const cloud of ['clear','cirrus','cumulus','stratocumulus','stratus','nimbostratus']){
   await page.selectOption('#cloud',cloud);await page.waitForFunction(c=>natureStudio.cloud===c,cloud);
   if(cloud==='nimbostratus')await snap('rain-cloud-layer');
  }
  await page.locator('#hour').fill('0');await page.waitForFunction(()=>natureStudio.dark===1);await snap('night');
  await page.locator('#hour').fill('17');await page.selectOption('#cloud','cirrus');await page.locator('#overview').click();await snap('terrain-overview');
  await page.locator('#source').check();assert.equal(await page.evaluate(()=>natureStudio.count),0);await snap('source-neutral');
  await page.locator('#source').uncheck();await page.selectOption('#grass','mixed');assert.equal(await page.evaluate(()=>natureStudio.count),initial);
  await page.selectOption('#cloud','cumulus');await page.locator('#hour').fill('10');await page.locator('#eye').click();
  await page.setViewportSize({width:390,height:844});await snap('mobile');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1000,height:740});await page.goto(base+'/drive');await page.waitForFunction(()=>window._naturePresentation?.grassCount>0);
  await page.waitForTimeout(400);await snap('game');
  // Ensure same-sized edits and non-square grids rebuild the actual rendered terrain.
  const rebuilt=await page.evaluate(()=>{
   const t={c:3,r:2,cell:10,x0:0,y0:0,h:[0,1,2,3,4,5]};ensureTerrain({terrain:t});
   const first=terrainMesh.geometry.attributes.position.getY(5);t.h[5]=7;ensureTerrain({terrain:t});
   return [first,terrainMesh.geometry.attributes.position.getY(5)];
  });assert.deepEqual(rebuilt,[5,7]);
  const world=await (await page.request.get(base+'/world')).json();world.sourceDraft=true;world.sourceAttribution='Synthetic nature gating fixture';
  await page.route('**/world',route=>route.fulfill({contentType:'application/json',body:JSON.stringify(world)}));
  await page.reload();await page.waitForFunction(()=>window._naturePresentation?.sourceDraft===true);await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>window._naturePresentation.grassCount),0);
  assert.equal(await page.evaluate(()=>terrainMesh===null),true);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: 4 grass profiles, 3 terrains, 6 skies, pause, day/night, desktop/mobile, game integration, terrain edits and synthetic source gating; no console errors or remote assets.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
