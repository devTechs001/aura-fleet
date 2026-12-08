/* Optional real WebGL smoke test; build/serve the selected source city first. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const city=process.env.AURA_SOURCE_CITY||'nakuru';
assert(['nakuru','kisumu','eldoret','kakamega'].includes(city));
const base=process.env.AURA_CITY_MODELS_URL||process.env.AURA_NAKURU_URL||'http://127.0.0.1:8081';
const output=`data/generated/${city}-model-smoke`;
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
 await page.waitForFunction(()=>window.__sourceCity3d?.loadedTiles>=4&&window.__sourceCity3d?.buildingModels>100);
 await page.waitForFunction(()=>!document.querySelector('#status').textContent.includes('loading'));
 const initial=await page.evaluate(()=>window.__sourceCity3d);
 assert(initial.triangles>1000);assert.equal(initial.navigationReady,false);assert.equal(initial.city,city);
 assert.equal(await page.locator('#cityName').textContent(),{nakuru:'Nakuru',kisumu:'Kisumu',eldoret:'Eldoret',kakamega:'Kakamega County'}[city]);
 if(city!=='nakuru')assert.equal(await page.evaluate(()=>window.__nakuru3d),undefined);
 fs.mkdirSync(output,{recursive:true});
 await page.screenshot({path:output+'/cbd.png'});
 await page.check('#inspect');
 let selected=false;
 for(const [x,y] of [...Array.from({length:5},(_,i)=>[500+i*150,600]),...Array.from({length:5},(_,i)=>[500+i*150,700]),[700,500],[900,500]]){
  await page.mouse.click(x,y);
  if(await page.locator('#pick').isVisible()){selected=true;break;}
 }
 assert(selected,'A source building can be selected');
 assert.match(await page.locator('#pick').textContent(),/way\/\d+/);
 await page.check('#heightColors');await page.uncheck('#heightColors');await page.check('#heightColors');
 await page.click('#top');await page.screenshot({path:output+'/top.png'});
 await page.click('#origin');
 await page.waitForFunction(()=>!document.querySelector('#status').textContent.includes('loading'));
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:output+'/mobile.png'});
 assert.equal(await page.locator('#error').isVisible(),false);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 const corrupted=await browser.newPage();
 await corrupted.route(url=>url.pathname.includes('/tiles/')&&url.pathname.endsWith('.json'),r=>r.fulfill({contentType:'application/json',body:'{}'}));
 await corrupted.goto(base);
 await corrupted.waitForFunction(()=>document.querySelector('#error').textContent.includes('checksum mismatch'));
 assert.equal(await corrupted.evaluate(()=>window.__sourceCity3d.buildingModels),0);
 await corrupted.close();
 const wrongCity=await browser.newPage();
 await wrongCity.route('**/index.json',async r=>{const response=await r.fetch(),data=await response.json();data.sourceReceipt.id=city==='kisumu'?'nakuru-bbbike-xml':'kisumu-bbbike-xml';return r.fulfill({json:data});});
 await wrongCity.goto(base);
 await wrongCity.waitForFunction(()=>document.querySelector('#error').textContent.includes('city identity mismatch'));
 assert.equal(await wrongCity.evaluate(()=>window.__sourceCity3d),undefined);
 await wrongCity.close();
 const wrongFrame=await browser.newPage();
 await wrongFrame.route('**/index.json',async r=>{const response=await r.fetch(),data=await response.json();data.sourceFrameOriginLatLon[0]+=.01;return r.fulfill({json:data});});
 await wrongFrame.goto(base);
 await wrongFrame.waitForFunction(()=>document.querySelector('#error').textContent.includes('mismatched city source frame'));
 assert.equal(await wrongFrame.evaluate(()=>window.__sourceCity3d),undefined);
 await wrongFrame.close();
 if(city==='nakuru'){
  const legacy=await browser.newPage();
  await legacy.route('**/index.json',async r=>{const response=await r.fetch(),data=await response.json();delete data.city;return r.fulfill({json:data});});
  await legacy.goto(base);
  await legacy.waitForFunction(()=>window.__nakuru3d?.buildingModels>100);
  assert.equal(await legacy.evaluate(()=>window.__nakuru3d.city),'nakuru');
  await legacy.close();
 }

 console.log(JSON.stringify({initial,errors,external,mobileOverflow:false,sourcePicking:true,corruptTileRejected:true,crossCityReceiptRejected:true,wrongFrameRejected:true},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
