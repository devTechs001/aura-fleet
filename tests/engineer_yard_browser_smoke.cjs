/* Optional live C++/Chromium test. Env conventions match Nairobi smoke suites. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  await page.goto(base+'/workshop');await page.waitForFunction(()=>window._engineerYard?.yard.group.children.length>100,null,{timeout:60000});
  assert.equal(await page.locator('#error').isVisible(),false);
  const report=await page.evaluate(()=>{
   const y=_engineerYard;let invalid=0;y.scene.traverse(o=>{for(const n of o.geometry?.attributes.position.array||[])if(!Number.isFinite(n))invalid++;});
   return {invalid,children:y.yard.group.children.length,lamps:y.yard.lamps.length,geolocated:y.yard.group.userData.geolocated,drivableConnection:y.yard.group.userData.drivableConnection,
    prodSteps:_engineerYard.prod.stepCount(),facilities:y.yard.productionStations.length};
  });assert.equal(report.invalid,0);assert.equal(report.lamps,4);assert.equal(report.geolocated,false);assert.equal(report.drivableConnection,false);
  assert.equal(report.prodSteps,22);assert.equal(report.facilities,10);
  const out='data/generated/engineer_yard_review';fs.mkdirSync(out,{recursive:true});
  await page.waitForTimeout(500);await page.screenshot({path:out+'/yard-day.png',timeout:60000});
  // Training work order (unchanged contract).
  await page.getByRole('button',{name:'04 / Quality control',exact:true}).click();assert.equal(await page.locator('#complete').isDisabled(),true);
  for(const name of ['01 / Inspection bay','02 / Fabrication line','03 / Parts store','04 / Quality control']){
   await page.getByRole('button',{name,exact:true}).click();assert.equal(await page.locator('#complete').isEnabled(),true);await page.locator('#complete').click();
  }
  assert.match(await page.locator('#status').textContent(),/Work order complete/);
  // Production order: gates first (step rows before the next one are closed),
  // then one piece at a time through the whole 22-step line.
  await page.locator('#prodSteps .step').nth(10).click();
  assert.match(await page.locator('#prodStatus').textContent(),/Gate closed/);
  assert.equal(await page.locator('#prodNext').isEnabled(),true);
  for(let i=0;i<22;i++){
   await page.locator('#prodNext').click();
   const expected=(i+1)+' / 22';
   // The status line advances one piece per click (first click builds piece 1).
   if(i<21)assert.match(await page.locator('#prodStatus').textContent(),new RegExp(String(i+2).replace(/\//g,'\\/')+' \\/ 22'));
  }
  assert.match(await page.locator('#prodStatus').textContent(),/Production order complete/);
  assert.equal(await page.locator('#prodNext').isDisabled(),true);
  await page.screenshot({path:out+'/production-certified.png',timeout:60000});
  await page.locator('#prodReset').click();assert.equal(await page.evaluate(()=>_engineerYard.prod.count()),0);
  // Facility camera + night shift + return link + no external requests.
  await page.getByRole('button',{name:'Marriage bay',exact:true}).click();
  await page.locator('#night').click();await page.waitForTimeout(500);await page.screenshot({path:out+'/quality-night.png',timeout:60000});
  assert.equal(await page.locator('#night').getAttribute('aria-pressed'),'true');
  await page.locator('#overview').click();await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);await page.screenshot({path:out+'/yard-mobile.png',timeout:60000});
  assert.ok(await page.locator('#complete').isVisible());
  assert.match(await page.getByRole('link',{name:'← Back to Nairobi'}).getAttribute('href'),/^\/drive$/);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: engineer yard rendering/day/night/mobile, training work order, 22-step gated production order (one piece at a time, reset), plant QC data, return link, no external requests or GLSL errors. '+JSON.stringify(report));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
