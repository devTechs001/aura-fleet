'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'/workshop?panel=production',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window._engineerYard?.yard?.bulkPartsStudy,null,{timeout:90000});
  if(process.env.AURA_SOFTWARE_REVIEW){page.setDefaultTimeout(90000);await page.evaluate(()=>_engineerYard.renderer.setPixelRatio(0.60));}
  assert.equal(await page.locator('#productionPanel').isVisible(),true);
  assert.equal(await page.locator('#bulkPanel').isVisible(),false);
  assert.equal(await page.locator('#productionParts button').count(),24);
  const before=await page.evaluate(()=>({garage:_engineerYard.garage.count(),production:_engineerYard.prod.count(),saved:localStorage.getItem(AuraBulkLots.KEY)}));
  const ids=await page.locator('#productionParts button').evaluateAll(buttons=>buttons.map(b=>b.dataset.productionPart));
  for(const id of ids){
   const button=page.locator('[data-production-part="'+id+'"]');assert.equal(await button.isDisabled(),false);
   await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#productionPanel').isVisible(),true);
   assert.equal(await page.locator('#inspectorPanel').isVisible(),false);
   assert.match(await page.locator('#productionPartDetail').textContent(),/Inspection only/);
  }
  await page.locator('[data-production-part="gearbox"]').click();
  assert.match(await page.locator('#productionPartTitle').textContent(),/visual study/);
  assert.equal(await page.locator('#showroomPhoto').isVisible(),true);
  await page.locator('[data-production-part="seats"]').focus();await page.keyboard.press('Enter');
  assert.match(await page.locator('#productionPartDetail').textContent(),/55 seats.*59/);
  assert.equal(await page.locator('#showroomPhoto').isVisible(),true);
  const after=await page.evaluate(()=>({garage:_engineerYard.garage.count(),production:_engineerYard.prod.count(),saved:localStorage.getItem(AuraBulkLots.KEY)}));
  assert.deepEqual(after,before,'part inspection changes no production, garage or saved lot state');
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('[data-production-part="brakes"]').click();
  assert.equal(await page.locator('#bulkPanel').isVisible(),false);
  assert.equal(await page.locator('#productionPanel').isVisible(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS: 24 production parts inspect in place, targets available, external-study labels, keyboard, mobile and unchanged progress');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
