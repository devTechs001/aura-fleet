/* Optional real WebGL smoke test; build/serve Nakuru models first. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_NAKURU_URL||'http://127.0.0.1:8081';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
 args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],external=[];
 page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
 await page.goto(base);
 await page.waitForFunction(()=>window.__nakuru3d?.loadedTiles>=4&&window.__nakuru3d?.buildingModels>100);
 await page.waitForFunction(()=>!document.querySelector('#status').textContent.includes('loading'));
 const initial=await page.evaluate(()=>window.__nakuru3d);
 assert(initial.triangles>1000);assert.equal(initial.navigationReady,false);
 fs.mkdirSync('data/generated/nakuru-model-smoke',{recursive:true});
 await page.screenshot({path:'data/generated/nakuru-model-smoke/cbd.png'});
 await page.check('#inspect');
 let selected=false;
 for(const [x,y] of [[700,650],[800,650],[900,550],[600,700],[1000,600]]){
  await page.mouse.click(x,y);
  if(await page.locator('#pick').isVisible()){selected=true;break;}
 }
 assert(selected,'A source building can be selected');
 assert.match(await page.locator('#pick').textContent(),/way\/\d+/);
 await page.check('#heightColors');await page.uncheck('#heightColors');await page.check('#heightColors');
 await page.click('#top');await page.screenshot({path:'data/generated/nakuru-model-smoke/top.png'});
 await page.click('#origin');
 await page.waitForFunction(()=>!document.querySelector('#status').textContent.includes('loading'));
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:'data/generated/nakuru-model-smoke/mobile.png'});
 assert.equal(await page.locator('#error').isVisible(),false);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 const corrupted=await browser.newPage();
 await corrupted.route('**/tiles/*.json',r=>r.fulfill({contentType:'application/json',body:'{}'}));
 await corrupted.goto(base);
 await corrupted.waitForFunction(()=>document.querySelector('#error').textContent.includes('checksum mismatch'));
 assert.equal(await corrupted.evaluate(()=>window.__nakuru3d.buildingModels),0);
 await corrupted.close();
 console.log(JSON.stringify({initial,errors,external,mobileOverflow:false,sourcePicking:true,corruptTileRejected:true},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
