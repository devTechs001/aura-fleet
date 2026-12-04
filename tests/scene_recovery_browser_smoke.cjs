/* Actual C++ scene boot under network/optional-helper failure; no remote assets. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:640}}),errors=[];let geometry=0,worlds=0;
  page.on('pageerror',e=>errors.push(e.message));
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});
  await page.route('**/*',route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/world-geometry.js'&&++geometry===1)return route.abort();
   if(path==='/city-lighting.js')return route.abort();
   if(path==='/world'&&++worlds===1)return route.fulfill({status:503,body:'temporary city failure'});
   return route.continue();
  });
  await page.goto(base+'/drive');
  await page.waitForFunction(()=>window._worldLoad?.status==='ready',null,{timeout:90000});
  const audit=await page.evaluate(()=>({status:_worldLoad.status,attempts:_worldLoad.attempts,warnings:_worldLoad.warnings,
   roads:scene.children.filter(o=>o.userData.type==='roadSurface').length,
   buildings:scene.children.filter(o=>o.userData.sourceBuilding||o.userData.type==='nairobiLandmark').length,
   detail:typeof AuraNairobiDetail.setNight,vehicle:!!vehGroup}));
  assert.ok(geometry>=2);assert.equal(worlds,2);assert.equal(audit.attempts,2);assert.ok(audit.roads>1000);assert.ok(audit.buildings>1000);assert.ok(audit.warnings.length>0);assert.equal(audit.detail,'function');
  assert.equal(await page.locator('#sceneRetry').isVisible(),true);
  assert.deepEqual(errors,[]);
  await page.close();
  const failed=await browser.newPage();await failed.route('**/world',r=>r.fulfill({status:503,body:'City unavailable'}));
  await failed.goto(base+'/drive');await failed.waitForFunction(()=>window._worldLoad?.status==='error');
  assert.match(await failed.locator('#sceneLoadText').textContent(),/City scene could not load/);
  assert.equal(await failed.locator('#sceneRetry').isVisible(),true);
  assert.equal(await failed.evaluate(()=>!!vehGroup),false,'never silently show a vehicle without a loaded world');
  await failed.unroute('**/world');await failed.locator('#sceneRetry').click();
  await failed.waitForFunction(()=>window._worldLoad?.status==='ready',null,{timeout:90000});
  await failed.waitForFunction(()=>!!vehGroup,null,{timeout:90000});
  assert.equal(await failed.locator('#sceneLoad').isVisible(),false);
  console.log('PASS: missing world geometry helper + transient world failure recover; optional lighting failure retains city; persistent failure displays retry, no lone vehicle; retry restores complete scene. '+JSON.stringify(audit));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
