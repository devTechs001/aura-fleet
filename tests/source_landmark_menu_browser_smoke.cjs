/* Optional real-pack check for the main-menu landmark shortcuts. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=(process.env.AURA_NAIROBI_MAP_URL||'http://127.0.0.1:8080/nairobi-map').replace(/\/$/,'');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1280,height:850},deviceScaleFactor:.5}),errors=[];page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto(base+'/');await page.waitForFunction(()=>window.__sourceCity3d?.activeLoads===0);
 assert(await page.locator('#landmarkMenu').isVisible());assert.equal(await page.locator('#menuSection').inputValue(),'Explore');
 const options=await page.locator('#landmarkMenu option').evaluateAll(os=>os.map(o=>({id:o.value,label:o.textContent})));
 for(const [id,label]of [['way/123414928','KICC'],['way/123414930','Amphitheatre'],['way/1579741701','Times Tower'],['relation/3224460','Parliament'],['way/1548466192','Airtel'],['way/895826899','Sameer'],['way/663146547','Panari'],['way/456321428','Nextgen'],['way/150473477','Ole-Sereni'],['way/1228202050','Emara']])assert(options.some(o=>o.id===id&&o.label.includes(label)),label);
 assert.equal(new Set(options.map(o=>o.id)).size,options.length);
 for(const id of ['way/123414928','way/123414930','way/1579741701','way/1548466192']){
  await page.selectOption('#landmarkMenu',id);await page.waitForFunction(id=>__sourceCity3d.activeLoads===0&&__sourceCity3d.focusedBuilding===id,id);await page.waitForFunction(()=>!document.querySelector('#pick').textContent.startsWith('Loading mapped building'));assert((await page.locator('#pick').textContent()).includes(id));assert.equal(await page.locator('#polishLandmarkView').inputValue(),id);
 }
 await page.selectOption('#menuSection','Sky');await page.selectOption('#polishLandmarkView','way/456321428');assert.equal(await page.locator('#landmarkMenu').inputValue(),'way/456321428');
 await page.selectOption('#landmarkMenu','way/895826899');await page.waitForFunction(()=>__sourceCity3d.activeLoads===0&&__sourceCity3d.focusedBuilding===null);assert((await page.locator('#pick').textContent()).includes('not a single building'));
 await page.selectOption('#landmarkMenu','reference:otc-area');assert((await page.locator('#pick').textContent()).includes('not a mapped building match'));
 await page.setViewportSize({width:390,height:844});await page.selectOption('#menuSection','Explore');assert(await page.locator('#landmarkMenu').isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
 console.log('PASS main menu browser: KICC/amphitheatre/neighbours/corridor available, direct focus and completed inspectors, two-way Sky sync, campus/OTC camera-only, mobile visibility and no browser/GLSL errors.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
