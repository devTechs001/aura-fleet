'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'/workshop?panel=production',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window._engineerYard?.yard?.bulkPartsStudy,null,{timeout:90000});
  const before=await page.evaluate(()=>({garage:_engineerYard.garage.count(),prod:_engineerYard.prod.count(),lot:localStorage.getItem(AuraBulkLots.KEY)}));
  for(const [part,plinth,type] of [['seats','passenger_seat','leatherSeatStudy'],['cockpit','cockpit_deck','dashboardDetailStudy'],['lamps','headlamp_module','headlampDetailStudy'],['chassis','tourismo_chassis_study','tourismoChassisStudy'],['lighting','interior_lighting','saloonServiceStudy'],['doors','door_assembly','doorDetailStudy'],['screens','passenger_screens','passengerMonitorStudy'],['cooling','cooling_system','coolingDetailStudy']].filter(([id])=>!process.env.AURA_PARTS_FILTER||process.env.AURA_PARTS_FILTER.split(',').includes(id))){
   await page.locator('[data-production-part="'+part+'"]').click();
   const result=await page.evaluate(({plinth,type})=>{
    const p=_engineerYard.yard.showroom.plinths.find(p=>p.id===plinth);let refined=0,textured=0;
    p.spinner.traverse(o=>{if(o.userData.type===type)refined++;if(o.material?.bumpMap)textured++;});
    return {refined,textured,paused:p.spinner.userData.inspectionPaused,meshCount:p.meshCount};
   },{plinth,type});
   assert.equal(result.refined,1);assert.ok(result.meshCount>0);assert.equal(result.paused,true);assert.ok(await page.locator('#productionPartSources a').count()>=1);if(part==='seats')assert.ok(result.textured>0);
   assert.equal(await page.locator('#productionPanel').isVisible(),true);assert.equal(await page.locator('#bulkPanel').isVisible(),false);
   assert.match(await page.locator('#productionPartDetail').textContent(),/Enhanced/);
   for(const url of await page.locator('#productionPartSources a').evaluateAll(links=>links.map(a=>a.getAttribute('href')).filter(u=>u.startsWith('/')))){
    const response=await page.request.get(base+url);assert.ok(response.ok(),url);
    if(url.endsWith('.jpg'))assert.match(response.headers()['content-type'],/image\/jpeg/);
    if(url==='/reference-specs.json')assert.equal((await response.json()).vehicles[0].interior.seats,55);
    if(url==='/parts-reference-notes')assert.match(await response.text(),/not a validated coach design/);
   }
   if(['screens','cooling'].includes(part))assert.ok(await page.evaluate(plinth=>{
    const p=_engineerYard.yard.showroom.plinths.find(p=>p.id===plinth);
    return new THREE.Box3().setFromObject(p.spinner).min.y>0.73;
   },plinth),'lower geometry clears the plinth');
   assert.ok(await page.evaluate(()=>_engineerYard.yard.showroom.plinths.every(p=>!p.panel.visible&&(!p.labelSprite||!p.labelSprite.visible))));
   await page.waitForTimeout(1200);
   if(process.env.AURA_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.AURA_SCREENSHOT_DIR,part+'.png')});
  }
  await page.locator('#overview').click();
  assert.ok(await page.evaluate(()=>_engineerYard.yard.showroom.plinths.every(p=>p.panel.visible&&(!p.labelSprite||p.labelSprite.visible)&&!p.spinner.userData.inspectionPaused)));
  const after=await page.evaluate(()=>({garage:_engineerYard.garage.count(),prod:_engineerYard.prod.count(),lot:localStorage.getItem(AuraBulkLots.KEY)}));
  assert.deepEqual(after,before);assert.deepEqual(errors,[]);
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('PASS: eight sample-refined Production inspections, live supplied-photo/spec/evidence routes, browser leather texture, stable close-ups, overview restore, mobile containment and unchanged checklist/lot state');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
