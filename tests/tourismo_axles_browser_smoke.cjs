/* Live preview smoke: prepared source city and a restarted server required. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
function checkPairs(wheels, label) {
 assert.equal(wheels.length,6,label+' six wheels');
 for(const [role,x] of [['front',3.6675],['drive',-2.4225],['tag',-3.7725]]) {
  const pair=wheels.filter(w=>w.role===role);
  assert.equal(pair.length,2,label+' '+role+' pair');
  for(const w of pair) assert.ok(Math.abs(w.x-x)<0.0002,label+' '+role+' longitudinal datum: '+w.x);
  assert.ok(pair[0].z*pair[1].z<0,label+' '+role+' sides');
 }
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:900,height:650}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'/workshop',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window._engineerYard?.yard?.brandShowcase?.pads?.length,null,{timeout:90000});
  const display=await page.evaluate(()=>{
   let bus=null;_engineerYard.yard.brandShowcase.group.traverse(o=>{if(o.userData.type==='tourismoDisplayCoach')bus=o;});
   if(!bus)return null;const wheels=[];
   bus.traverse(o=>{if(o.userData.type==='displayAxleWheel')wheels.push({role:o.userData.axle,x:o.position.x,z:o.position.z,rotation:o.rotation.y});});
   return wheels;
  });
  assert.ok(display,'workshop M/3 present');checkPairs(display,'workshop');
  for(const w of display)assert.ok(Math.abs(Math.abs(w.rotation)-Math.PI/2)<1e-6,'workshop tyre lateral');
  await page.request.post(base+'/vehicle',{data:{name:'mercedes_tourismo',preview:true}});
  await page.goto(base+'/drive?graphics=low',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window._worldLoad?.status==='ready'&&typeof vehGroup!=='undefined'&&vehGroup&&vehParts?.wheels?.length===6,null,{timeout:120000});
  const live=await page.evaluate(()=>{
   const wheels=vehParts.wheels.map(w=>({role:w.knuckle.userData.axle,x:w.knuckle.position.x,z:w.knuckle.position.z,front:w.front,radius:w.radius}));
   const arches=[];vehGroup.traverse(o=>{if(o.userData.type==='tourismoWheelArch')arches.push({x:o.position.x,z:o.position.z,rotation:o.rotation.y});});
   return {wheels,arches};
  });
  checkPairs(live.wheels,'drive');
  assert.ok(live.wheels.filter(w=>w.role==='front').every(w=>w.front));
  assert.ok(live.wheels.filter(w=>w.role==='tag').every(w=>!w.front),'tag is not falsely front steered');
  assert.ok(live.wheels.every(w=>Math.abs(w.radius-0.52175)<1e-8));
  assert.equal(live.arches.length,6);
  for(const [role,x] of [['front',3.6675],['drive',-2.4225],['tag',-3.7725]]) {
   assert.equal(live.arches.filter(a=>Math.abs(a.x-x)<0.0002&&a.rotation===0).length,2,role+' aligned arches');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS M/3 workshop and drive wheels: three axle datums, mirrored pairs, lateral orientation and arches');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
