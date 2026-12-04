/* Optional real C++/Chromium test: acquire default Nairobi world first.
 * AURA_PLAYWRIGHT_MODULE, AURA_CHROMIUM_EXECUTABLE, AURA_ENV_URL as in architecture test.
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});await page.goto(base+'/drive');
  await page.waitForFunction(()=>window._cityLighting?.records.length>0&&window._nairobiDetail?.landmarks.length===20,null,{timeout:90000});
  await page.locator('#start .card h1').click();await page.locator('#displayBtn').click();await page.locator('#showRouteStudy').check();
  const libraryOption=await page.locator('#landmarkSelect option').evaluateAll(opts=>opts.find(o=>o.textContent.includes('McMillan')).value);
  await page.locator('#landmarkSelect').selectOption(libraryOption);await page.waitForTimeout(400);
  const report=await page.evaluate(()=>{
   const library=scene.children.find(o=>o.userData.sourceId==='way/123357804');
   const fixtures=_cityLighting.records.map(r=>r.fixture.userData);
   let invalid=0;scene.traverse(o=>{for(const n of o.geometry?.attributes?.position?.array||[])if(!Number.isFinite(n))invalid++;});
   return {fixtures:fixtures.length,mapped:fixtures.filter(f=>f.sourceId).length,artistic:fixtures.filter(f=>!f.sourceId).length,
    columns:library.children.filter(o=>o.userData.type==='libraryColumn').length,lights:_cityLighting.lights.length,invalid};
  });
  assert.equal(report.fixtures,34);assert.equal(report.mapped,3);assert.equal(report.artistic,31);assert.equal(report.columns,6);assert.equal(report.lights,4);assert.equal(report.invalid,0);
  const out='data/generated/nairobi_lighting_review';fs.mkdirSync(out,{recursive:true});
  await page.screenshot({path:out+'/mcmillan-day.png',timeout:90000});
  await page.request.post(base+'/env',{data:{preset:'night'}});
  await page.waitForFunction(()=>state?.tod?.dark>0.8&&_cityLighting.group.userData.nightLevel>0.95,null,{timeout:30000});
  await page.screenshot({path:out+'/mcmillan-night.png',timeout:90000});
  await page.locator('#streetLightingView').click();await page.waitForTimeout(500);
  assert.ok(await page.evaluate(()=>_cityLighting.group.userData.activeLights>0));
  await page.screenshot({path:out+'/street-night.png',timeout:90000});
  const night=await page.evaluate(()=>({lens:_cityLighting.lens.emissiveIntensity,pool:_cityLighting.pool.uniforms.night.value}));
  await page.request.post(base+'/env',{data:{preset:'morning'}});
  await page.waitForFunction(()=>state?.tod?.h>6&&state?.tod?.h<8&&_cityLighting.group.userData.nightLevel<0.95,null,{timeout:30000});
  await page.screenshot({path:out+'/street-morning.png',timeout:90000});
  await page.request.post(base+'/env',{data:{preset:'midday'}});
  await page.waitForFunction(()=>_cityLighting.group.userData.nightLevel===0,null,{timeout:30000});
  assert.equal(await page.evaluate(()=>_cityLighting.lights.reduce((n,l)=>n+l.intensity,0)),0);
  assert.equal(await page.evaluate(()=>_cityLighting.lens.emissiveIntensity),0);
  assert.ok(night.lens>1.5&&night.pool>0.95);
  assert.match(await(await page.request.get(base+'/nairobi-streets')).text(),/McMillan/);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: McMillan source-bound portico, warm facade shaders, 3 mapped + 31 artistic fixtures, four-light pool, night→morning→day dimming, archive handoff; no GLSL/console errors. '+JSON.stringify(report));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
