/* Live workshop smoke: frame study is independent of simulated order state. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:900,height:650}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'/workshop',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window._engineerYard?.yard?.tourismoFrameStudy,null,{timeout:90000});
  const details=await page.evaluate(()=>{
   const f=_engineerYard.yard.tourismoFrameStudy, members=[];
   f.group.traverse(o=>{if(o.geometry)members.push(o.userData.type);});
   return {visualOnly:f.group.userData.visualOnly,sections:f.sections.map(s=>s.userData.section),
    floor:f.floorY,position:f.group.position.toArray(),floors:members.filter(x=>x==='tourismoFrameFloor').length,
    before:_engineerYard.prod.count()};
  });
  assert.deepEqual(details,{visualOnly:true,sections:['rear','centre','front'],floor:1.37,position:[42,0,-26],floors:7,before:0});
  await page.locator('#showProduction').click();
  await page.locator('[data-production-part="frame"]').click();
  assert.match(await page.locator('#prodStepTitle').textContent(),/frame study — visual only/i);
  assert.match(await page.locator('#stepEvidence').textContent(),/illustrative, not OEM/);
  assert.equal(await page.evaluate(()=>_engineerYard.prod.count()),0,'inspection does not advance simulated production');
  assert.deepEqual(errors,[]);
  console.log('PASS Mercedes framework study: separate sections, dimensions, workshop inspection and unchanged order state');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
