'use strict';
const assert=require('node:assert/strict');const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
await page.goto((process.env.AURA_ENV_URL||'http://127.0.0.1:8080')+'/workshop?panel=production',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window._engineerYard?.experience,null,{timeout:90000});await page.evaluate(()=>_engineerYard.renderer.setPixelRatio(0.75));
const before=await page.evaluate(()=>({garage:_engineerYard.garage.count(),prod:_engineerYard.prod.count(),lots:localStorage.getItem(AuraBulkLots.KEY)}));await page.locator('#exploreCoach').click();
await page.locator('#coachRoofMode').selectOption('arrival');assert.equal(await page.evaluate(()=>_engineerYard.experience.getState().roofMode),'arrival');
await page.waitForFunction(()=>_engineerYard.experience.finalFit.lamps.instanceColor!==null);const colors=await page.evaluate(()=>Array.from(_engineerYard.experience.finalFit.lamps.instanceColor.array));
await page.waitForFunction(old=>_engineerYard.experience.finalFit.lamps.instanceColor.array.some((v,i)=>v!==old[i]),colors,{timeout:30000});
await page.locator('#coachRoofMode').selectOption('off');assert.equal(await page.evaluate(()=>_engineerYard.experience.getState().roofMode),'off');await page.locator('#coachRoofMode').selectOption('steady');
for(const view of ['cockpit-bottom','exhaust']){await page.locator(`[data-coach-view="${view}"]`).click();assert.equal(await page.locator(`[data-coach-view="${view}"]`).getAttribute('aria-pressed'),'true');}
await page.locator('#coachPartsWorkshop summary').click();assert.equal(await page.locator('#coachPartSelect option').count(),14);
for(const id of ['enclosure','mirrors','running_gear']){await page.locator('#coachPartSelect').selectOption(id);assert.equal(await page.locator('#coachAssemble').isDisabled(),true);await page.locator('#coachManufacture').click();assert.equal(await page.locator('#coachAssemble').isDisabled(),false);await page.locator('#coachAssemble').click();assert.equal(await page.evaluate(id=>_engineerYard.experience.fabrication.records.get(id).revision,id),2);}
assert.equal(await page.evaluate(()=>_engineerYard.experience.fabrication.records.get('running_gear').mount.parent===_engineerYard.experience.group),true);
const labels=await page.evaluate(()=>{let n=0;_engineerYard.experience.group.traverse(o=>{if(['obsidianCoachSideName','obsidianFrontName'].includes(o.userData.type))n++;});return n;});assert.equal(labels,3);
await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator('#closeCoachExperience').click();
assert.deepEqual(await page.evaluate(()=>({garage:_engineerYard.garage.count(),prod:_engineerYard.prod.count(),lots:localStorage.getItem(AuraBulkLots.KEY)})),before);assert.deepEqual(errors,[]);
console.log('PASS: live roof-light animation + three modes, underside/exhaust views, fourteen kits and three new manufacture/assemble replacements, browser name decals, mobile and unchanged saved Production/lots');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
