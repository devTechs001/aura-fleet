'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto((process.env.AURA_ENV_URL||'http://127.0.0.1:8080')+'/workshop?panel=production',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window._engineerYard?.experience,null,{timeout:90000});
 const before=await page.evaluate(()=>({garage:_engineerYard.garage.count(),prod:_engineerYard.prod.count(),lots:localStorage.getItem(AuraBulkLots.KEY)}));
 await page.locator('#exploreCoach').click();await page.locator('#coachPartsWorkshop summary').click();
 const snap=async name=>{if(!process.env.AURA_SCREENSHOT_DIR)return;fs.mkdirSync(process.env.AURA_SCREENSHOT_DIR,{recursive:true});const frame=await page.evaluate(()=>_engineerYard.renderer.info.render.frame);await page.waitForFunction(frame=>_engineerYard.renderer.info.render.frame>=frame+4,frame,{timeout:90000});await page.screenshot({path:path.join(process.env.AURA_SCREENSHOT_DIR,name+'.png'),timeout:90000});};
 for(const id of ['powerpack','exhaust','underbody','rear_lamps','steering','switchgear','partition']){
 await page.locator('#coachPartSelect').selectOption(id);assert.equal(await page.locator('#coachAssemble').isDisabled(),true);
 await page.locator('#coachManufacture').click();assert.equal(await page.locator('#coachAssemble').isDisabled(),false);
 assert.equal(await page.evaluate(()=>_engineerYard.experience.fabrication.bench.visible),true);
 if(['exhaust','powerpack'].includes(id))await snap(id+'-bench');
 await page.locator('#coachAssemble').click();assert.equal(await page.locator('#coachAssemble').isDisabled(),true);
 assert.equal(await page.evaluate(id=>_engineerYard.experience.fabrication.records.get(id).revision,id),2);
 }
 await page.locator('#coachPartsWorkshop summary').click();await page.locator('[data-coach-view="deck"]').click();
 // Click the actual rendered wheel key, rather than invoking interact directly.
 const at=await page.evaluate(()=>{const k=_engineerYard.experience.fabrication.records.get('steering').live.keys.find(k=>k.key==='mute').mesh,v=k.getWorldPosition(new THREE.Vector3());v.project(_engineerYard.camera);return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2};});
 assert.ok(at.x>0&&at.x<1440&&at.y>0&&at.y<1000,'wheel mute key framed');await page.mouse.click(at.x,at.y);await page.waitForFunction(()=>_engineerYard.experience.getState().mute,null,{timeout:30000});
 await snap('deck');
 await page.locator('[data-coach-view="underbody"]').click();await snap('underbody');
 await page.locator('[data-coach-control="cutaway"]').uncheck();await page.locator('[data-coach-control="headlights"]').check();await page.locator('[data-coach-control="serviceBrake"]').check();await page.locator('#coachGear').selectOption('R');
 await page.locator('[data-coach-view="rear"]').click();await snap('rear');
 await page.locator('[data-coach-control="doors"]').check();await page.waitForFunction(()=>_engineerYard.experience.door.rotation.y>1,null,{timeout:30000});await page.locator('[data-coach-view="middle"]').click();await snap('entry');
 await page.locator('[data-coach-control="wipers"]').check();await page.waitForFunction(()=>{const m=_engineerYard.experience.wipe.mechanisms;return m[0].arms[0].rotation.x>0.3&&m[1].arms[0].rotation.x< -0.3;},null,{timeout:30000});await page.locator('[data-coach-view="exterior"]').click();await snap('front');
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator('#closeCoachExperience').click();
 const after=await page.evaluate(()=>({garage:_engineerYard.garage.count(),prod:_engineerYard.prod.count(),lots:localStorage.getItem(AuraBulkLots.KEY)}));assert.deepEqual(after,before);assert.deepEqual(errors,[]);
 console.log('PASS: manufacture/bench/assemble all seven kits, real canvas wheel-key tap, underbody/entry/rear/front/deck views, inward wipers, mobile and unchanged production/saved lots');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
