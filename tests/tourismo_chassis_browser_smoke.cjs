/* Live workshop regression for the independently displayed M/3 study. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:700}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'/workshop',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window._engineerYard?.yard?.showroom?.plinths.some(p=>p.id==='tourismo_chassis_study'),null,{timeout:90000});
  const info=await page.evaluate(()=>{
   const p=_engineerYard.yard.showroom.plinths.find(p=>p.id==='tourismo_chassis_study');
   const roles=[],study=[];p.spinner.traverse(o=>{if(o.userData.type==='tourismoIndependentEnd')roles.push([o.userData.role,o.position.x]);if(o.userData.type==='tourismoChassisStudy')study.push(o.userData.visualOnly);});
   return {roles,study,garage:_engineerYard.garage.count(),production:_engineerYard.prod.count()};
  });
  assert.equal(info.study[0],true);assert.equal(info.roles.length,4);
  assert.equal(info.roles.filter(r=>r[0]==='front').length,2);
  assert.equal(info.roles.filter(r=>r[0]==='tag').length,2);
  assert.ok(info.roles.filter(r=>r[0]==='tag').every(r=>Math.abs(r[1]+3.7725)<1e-6));
  await page.locator('#showProduction').click();
  await page.locator('[data-kit-id="tourismo_chassis_study"]').click();
  assert.match(await page.locator('#showroomCaption').textContent(),/not OEM/);
  assert.match(await page.locator('#prodModel').textContent(),/55 standard seats.*59 passengers/);
  assert.equal(await page.evaluate(()=>_engineerYard.garage.count()),info.garage);
  assert.equal(await page.evaluate(()=>_engineerYard.prod.count()),info.production);
  assert.deepEqual(errors,[]);
  console.log('PASS M/3 chassis study: tri-axle datums, selectable showroom, unverified geometry notice and unchanged sessions');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
