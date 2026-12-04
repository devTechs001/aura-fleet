/* Optional actual GPU resource sharing and WebGL loss/recovery regression. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:3}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(base+'/drive');await page.waitForFunction(()=>window._worldLoad?.status==='ready',null,{timeout:120000});
  const before=await page.evaluate(()=>{
   const mats=new Set();scene.traverse(o=>{if(o.userData.sourceBuilding&&Array.isArray(o.material))mats.add(o.material[1].uuid);});
   return {sourceWalls:mats.size,sharedFacadeMaterials:_sourceFacadeStats.materials,programs:renderer.info.programs.length,pixels:renderer.domElement.width*renderer.domElement.height,landmarks:_nairobiDetail.landmarks.length};
  });
  assert.ok(before.sharedFacadeMaterials<100);assert.ok(before.sourceWalls<150);assert.ok(before.pixels<=1600000);assert.equal(before.landmarks,20);
  await page.evaluate(()=>{window._testContextExtension=renderer.getContext().getExtension('WEBGL_lose_context');if(!_testContextExtension)throw Error('Context loss test extension unavailable');_testContextExtension.loseContext();});
  await page.waitForFunction(()=>window._graphicsLost===true);
  assert.equal(await page.locator('#sceneRetry').isVisible(),true);assert.match(await page.locator('#sceneLoadText').textContent(),/WebGL context/);assert.match(await page.locator('#sceneRetry').textContent(),/lower graphics/);
  await page.waitForTimeout(250);await page.evaluate(()=>_testContextExtension.restoreContext());await page.waitForFunction(()=>window._graphicsLost===false&&!renderer.getContext().isContextLost(),null,{timeout:30000});
  assert.equal(await page.locator('#sceneLoad').isVisible(),false);
  await page.evaluate(()=>renderer.getContext().getExtension('WEBGL_lose_context').loseContext());await page.waitForFunction(()=>window._graphicsLost===true);
  await page.locator('#sceneRetry').click();await page.waitForURL('**graphics=low');await page.waitForFunction(()=>window._worldLoad?.status==='ready',null,{timeout:120000});
  assert.equal(await page.evaluate(()=>_previewGraphics.low),true);assert.ok(await page.evaluate(()=>renderer.getPixelRatio()<=1));
  await page.setViewportSize({width:3840,height:2160});await page.waitForTimeout(150);
  assert.ok(await page.evaluate(()=>renderer.domElement.width*renderer.domElement.height<=900000));
  assert.deepEqual(errors,[]);console.log('PASS: shared facade allocations, retina/4K pixel budgets, forced GPU loss banner, automatic context restoration, explicit low-graphics reload, 20 landmarks and no page/GLSL errors. '+JSON.stringify(before));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
