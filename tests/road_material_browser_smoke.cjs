/* Optional real-GPU smoke (Playwright + Chromium required, not an npm/CI dependency).
 * AURA_ROAD_URL defaults to http://127.0.0.1:8080, with the actual C++ preview running.
 * AURA_PLAYWRIGHT_MODULE / AURA_CHROMIUM_EXECUTABLE select local installations.
 * Screenshots stay ignored. Synthetic sourceDraft injection is NOT a real map test.
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE || 'playwright');
const base=process.env.AURA_ROAD_URL || 'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE || undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.route('**/*',route=>{if(new URL(route.request().url()).origin!==new URL(base).origin){external.push(route.request().url());return route.abort();}return route.continue();});
  assert.equal((await page.request.get(base+'/road-material-guide')).status(),200);
  await page.goto(base+'/road-lab');await page.waitForFunction(()=>window.roadStudio?.ready);
  const output='data/generated/road_materials';fs.mkdirSync(output,{recursive:true});
  const screenshot=async(name)=>page.screenshot({path:output+'/'+name+'.png'});
  await screenshot('dry-desktop');
  await page.locator('#wet').fill('100');assert.equal(await page.locator('#wetValue').textContent(),'100%');
  assert.equal(await page.evaluate(()=>roadStudio.roughness),0.38);await screenshot('wet-desktop');
  const surfaces=await page.locator('#surface option').evaluateAll(nodes=>nodes.map(n=>n.value));
  assert.equal(surfaces.length,12);
  for(const key of surfaces){
   await page.selectOption('#surface',key);
   for(const moisture of ['0','100']){
    await page.locator('#wet').fill(moisture);
    assert.equal(await page.evaluate(()=>roadStudio.surface),key);
    await page.evaluate(()=>new Promise(requestAnimationFrame));
   }
  }
  await page.selectOption('#surface','asphalt');await page.locator('#detail').click();
  assert.equal(await page.locator('#detail').getAttribute('aria-pressed'),'true');await screenshot('aggregate');
  await page.locator('#sun').fill('3');await page.locator('#overview').click();await screenshot('grazing');
  await page.locator('#driver').click();await page.setViewportSize({width:390,height:844});await screenshot('mobile');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1280,height:800});
  await page.goto(base+'/drive');await page.waitForFunction(()=>window._roadStdMats?.length>0);
  // Allow multiple actual game/weather updates to catch update exceptions.
  await page.waitForTimeout(800);
  assert.ok(await page.evaluate(()=>window._roadStdMats.every(m=>m.metalness===0 && m.roughness>=0.22 && m.roughness<=1)));
  await screenshot('game');
  const world=await (await page.request.get(base+'/world')).json();
  // Exercise the source-unverified textured rendering path with the same bounded training fixture.
  world.sourceDraft=true;for(const lane of world.lanes)lane.surfaceTagged=false;world.sourceAttribution='Synthetic source-safety browser fixture';
  await page.route('**/world',route=>route.fulfill({contentType:'application/json',body:JSON.stringify(world)}));
  await page.reload();await page.waitForFunction(()=>window._roadStdMats?.length>0);await page.waitForTimeout(300);
  assert.ok(await page.evaluate(()=>scene.children.filter(o=>o.userData.type==='roadSurface').every(o=>o.material.userData.roadProfile==='unknown' && o.material.map!==null)));
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: 12 surface shaders dry/wet, lighting/cameras, desktop/mobile, game update, synthetic source-unverified textured path; no console errors or external asset requests.');
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
