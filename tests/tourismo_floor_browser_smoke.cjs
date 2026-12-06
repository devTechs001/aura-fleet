/* Live workshop smoke; requires a running preview and Playwright/Chromium. */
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
  await page.waitForFunction(()=>window._engineerYard?.yard?.tourismoFloorStudy,null,{timeout:90000});
  const before=await page.evaluate(()=>({garage:_engineerYard.garage.count(),production:_engineerYard.prod.count()}));
  await page.locator('#showProduction').click();
  await page.locator('[data-production-part="floor"]').click();
  assert.match(await page.locator('#prodStepTitle').textContent(),/floor datum study — visual only/i);
  assert.match(await page.locator('#stepEvidence').textContent(),/1\.370 m.*0\.150 m.*illustrative/i);
  const after=await page.evaluate(()=>({garage:_engineerYard.garage.count(),production:_engineerYard.prod.count()}));
  assert.deepEqual(after,before,'inspection does not alter either session');
  assert.deepEqual(errors,[]);
  console.log('PASS Mercedes floor study: inspection and unchanged workshop sessions');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
