/* Optional integration smoke: source drafts must be prepared before starting the server. */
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
  await page.goto(base+'/workshop');await page.waitForFunction(()=>window._engineerYard?.prod.evidence(),null,{timeout:90000});
  assert.equal(await page.locator('#trainingPanel').isVisible(),false);
  assert.equal(await page.locator('#productionPanel').isVisible(),false);
  await page.locator('#showProduction').click();assert.equal(await page.locator('#productionPanel').isVisible(),true);
  for(let i=0;i<10;i++)await page.locator('#garageNext').click();
  await page.locator('#prodNext').click();assert.equal(await page.evaluate(()=>_engineerYard.prod.count()),1);
  await page.getByRole('link',{name:'← Back to driving simulator'}).click({noWaitAfter:true});
  await page.waitForURL('**/drive',{waitUntil:'commit',timeout:90000});
  await page.waitForFunction(()=>window._worldLoad?.status==='ready',null,{timeout:120000});
  assert.equal(await page.evaluate(()=>world.sourceDraft),true);
  await page.locator('#start .card h1').click();await page.locator('#displayBtn').click();
  await page.locator('#showRouteStudy').check();assert.equal(await page.locator('#routeStudy').isVisible(),true);
  await page.locator('#showRouteStudy').uncheck();assert.equal(await page.locator('#routeStudy').isVisible(),false);
  await page.locator('#displayMenu a[href="/cities"]').click({noWaitAfter:true});
  await page.waitForURL('**/cities',{waitUntil:'commit',timeout:90000});
  await page.waitForFunction(()=>document.querySelector('#city')&&!document.querySelector('#city').disabled,null,{timeout:90000});
  const names=await page.locator('#city option').allTextContents();
  assert.ok(names.some(n=>n.includes('Nairobi')&&n.includes('source draft')));
  assert.ok(names.some(n=>n.includes('Mombasa')&&n.includes('source draft')));
  assert.deepEqual(errors,[]);
  console.log('PASS workshop panels, Mercedes order, return to drive, city panels and source city viewer');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
