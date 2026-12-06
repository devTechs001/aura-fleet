/* Live visual-study regression; requires the running preview and Playwright. */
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
  await page.waitForFunction(()=>window._engineerYard?.yard?.tourismoWheelArchStudy,null,{timeout:90000});
  const before=await page.evaluate(()=>({garage:_engineerYard.garage.count(),production:_engineerYard.prod.count(),radius:_engineerYard.yard.tourismoWheelArchStudy.tyreRadius}));
  assert.ok(Math.abs(before.radius-0.52175)<1e-9);
  await page.locator('#showProduction').click();
  await page.locator('[data-production-part="wheel_arch"]').click();
  assert.match(await page.locator('#prodStepTitle').textContent(),/wheel-arch study — visual only/i);
  assert.match(await page.locator('#stepEvidence').textContent(),/0\.52175 m.*illustrative.*not OEM/i);
  const after=await page.evaluate(()=>({garage:_engineerYard.garage.count(),production:_engineerYard.prod.count(),radius:_engineerYard.yard.tourismoWheelArchStudy.tyreRadius}));
  assert.deepEqual(after,before,'inspection does not change production or commissioning');
  assert.deepEqual(errors,[]);
  console.log('PASS M/3 wheel-arch study: inspection, nominal reference tyre and unchanged sessions');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
