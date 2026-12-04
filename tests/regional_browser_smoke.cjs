/* Optional actual-browser smoke. Requires Playwright and a Chromium binary.
 * AURA_REGION_URL defaults to http://127.0.0.1:8081. No network except that URL.
 * AURA_PLAYWRIGHT_MODULE may point to an ignored local install; set
 * AURA_CHROMIUM_EXECUTABLE when Playwright-managed Chromium is unavailable.
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const url=process.env.AURA_REGION_URL||'http://127.0.0.1:8081';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url+'/regions');
  const loaded=()=>page.waitForFunction(()=>document.querySelector('#message').textContent.includes('features loaded.'),null,{timeout:30000});
  await loaded();
  const index=await (await page.request.get(url+'/region-data/index.json')).json();
  assert.equal(index.counties.length,47);
  const choose=async(name)=>{await page.locator('#search').fill(name);await page.locator('#places button').first().click();await loaded();};
  for(const county of index.counties){await choose(county.name);assert.equal(await page.locator('#countyName').textContent(),county.name);}
  await choose('Nairobi');assert.equal(await page.locator('#count-buildings').textContent(),'1,203');
  await page.locator('#search').fill('Nairobi');
  const settlement=page.locator('#places button').filter({hasText:/· source settlement$/}).first();
  if(await settlement.count()){await settlement.click();await loaded();assert.match(await page.locator('#focusName').textContent(),/source settlement/);}
  await page.locator('#layer-buildings').uncheck();await page.locator('#layer-buildings').check();
  await page.locator('#light').fill('10');await page.locator('#haze').uncheck();assert.equal(await page.locator('#lightValue').textContent(),'Dusk');
  await page.locator('#light').fill('70');await page.locator('#haze').check();
  await choose('Mombasa');assert.equal(await page.locator('#count-buildings').textContent(),'3,498');
  await page.locator('#plan').click();await page.locator('#orbit').click();assert.equal(await page.locator('#orbit').getAttribute('aria-pressed'),'true');await page.locator('#orbit').click();
  await choose('Kisumu');await page.locator('#plan').click();
  const screenshots='data/generated/region-review';fs.mkdirSync(screenshots,{recursive:true});
  await page.screenshot({path:screenshots+'/kisumu-desktop.png'});
  await page.setViewportSize({width:390,height:844});await choose('Lamu');await page.screenshot({path:screenshots+'/lamu-mobile.png',fullPage:true});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // Failed source loading must clear old coverage and must never synthesize a fallback.
  await page.route('**/region-data/nakuru-*.json',r=>r.fulfill({status:404,body:'missing'}));
  await page.locator('#search').fill('Nakuru');await page.locator('#places button').first().click();
  await page.waitForFunction(()=>document.querySelector('#focusName').textContent.includes('unavailable'));
  assert.equal(await page.locator('#count-buildings').textContent(),'—');assert.equal(await page.locator('#labels').textContent(),'');
  await page.unroute('**/region-data/nakuru-*.json');await choose('Nakuru');
  for(const path of ['/region-data/../README.md','/region-data/%2e%2e%2findex.json','/.git/config'])assert.equal((await page.request.get(url+path)).status(),404);
  assert.deepEqual(errors,[]);console.log('PASS: 47 county renders, building overlays, settlement focus, layers, lighting, mobile and missing-data clearing.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
