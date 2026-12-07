/* Optional actual C++/Chromium integration: synthetic asset lab + source city. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],external=[];page.setDefaultTimeout(90000);
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>{if(new URL(route.request().url()).origin!==new URL(base).origin){external.push(route.request().url());return route.abort();}return route.continue();});
  const doc=await page.request.get(base+'/nairobi-west-research');assert.match(await doc.text(),/7th floor/);
  const out='data/generated/streetscape_refinement';fs.mkdirSync(out,{recursive:true});
  await page.goto(base+'/streetscape-lab');await page.waitForFunction(()=>window.streetStudio?.ready);
  assert.equal(await page.evaluate(()=>streetStudio.mapPlacement),false);assert.ok(await page.evaluate(()=>streetStudio.batches<=7));
  await page.locator('#wind').evaluate(e=>{e.value='100';e.dispatchEvent(new Event('input',{bubbles:true}));});await page.waitForFunction(()=>streetStudio.wind>.3);
  for(const view of ['street','tree','boundary','utility','facade']){
   await page.selectOption('#viewSelect',view);await page.waitForFunction(v=>streetStudio.view===v,view);
   await page.screenshot({path:out+'/'+view+'.png',timeout:90000});
  }
  await page.locator('#pause').click();await page.waitForFunction(()=>streetStudio.paused);const time=await page.evaluate(()=>streetStudio.time);await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>streetStudio.time),time);
  await page.locator('#wet').evaluate(e=>{e.value='100';e.dispatchEvent(new Event('input',{bubbles:true}));});await page.waitForFunction(()=>streetStudio.wet===1);assert.equal(await page.evaluate(()=>streetStudio.time),time);
  await page.locator('#night').click();await page.waitForFunction(()=>streetStudio.dark);await page.screenshot({path:out+'/night.png',timeout:90000});
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:out+'/mobile.png',timeout:90000});
  await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await page.waitForFunction(()=>window.streetStudio?.ready&&streetStudio.paused);assert.equal(await page.evaluate(()=>streetStudio.time),0);
  await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:1000,height:740});
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});await page.goto(base+'/drive');await page.waitForFunction(()=>window._worldLoad?.status==='ready'&&window._streetContext&&window._ambientPresentation,null,{timeout:120000});
  await page.locator('#start .card h1').click();
  const before=await page.evaluate(()=>JSON.stringify([world.lanes,world.sourceBuildings,world.scenario,world.presentation.streetscape]));
  const audit=await page.evaluate(()=>{
   const g=_streetContext,crown=g.children.find(o=>o.userData.kind==='crown'),trunk=g.children.find(o=>o.userData.kind==='trunk');
   const matrix=new THREE.Matrix4();let exact=true,invalid=0;
   world.presentation.streetscape.trees.forEach((t,i)=>{trunk.getMatrixAt(i,matrix);if(Math.abs(matrix.elements[12]-t.position[0])>.001||Math.abs(matrix.elements[14]+t.position[1])>.001)exact=false;});
   g.traverse(o=>{for(const x of o.geometry?.attributes.position.array||[])if(!Number.isFinite(x))invalid++;});
   const t=world.presentation.streetscape.trees[0];scenicIndex=scenicViews.length;scenicViews.push({pos:[t.position[0]+7,t.heightM*.8,-t.position[1]+10],target:[t.position[0],t.heightM*.6,-t.position[1]]});camMode='scenic';
   return {trees:g.userData.treeSources.length,boundaries:g.userData.boundarySources.length,batches:g.children.length,leafVertices:crown.geometry.attributes.position.count,exact,invalid,mesh:g.children.some(o=>o.userData.kind==='mesh'),landmarks:_nairobiDetail.landmarks.length,sourceBuildings:world.sourceBuildings.length,footways:world.presentation.footways.length,patterns:_publicRealm.children.filter(o=>o.userData.type==='sourceFootway').map(o=>o.material.userData.pavingPattern)};
  });
  assert.equal(audit.trees,268);assert.equal(audit.boundaries,93);assert.equal(audit.batches,6);assert.equal(audit.leafVertices,256);assert.equal(audit.exact,true);assert.equal(audit.invalid,0);assert.equal(audit.mesh,false);assert.equal(audit.landmarks,20);assert.equal(audit.sourceBuildings,1225);assert.ok(audit.patterns.includes('blocks')&&audit.patterns.includes('neutral'));
  // Keep the software-rasterized integration run bounded after auditing normal mode.
  // Detailed screenshots above use the small shared-material lab instead.
  await page.evaluate(()=>{renderer.setPixelRatio(.4);renderer.setSize(480,320,false);renderer.shadowMap.enabled=false;});
  await page.request.post(base+'/env',{data:{preset:'night',rain:.9}});await page.waitForFunction(()=>cityLighting.group.userData.nightLevel>.8);await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});await page.waitForFunction(()=>cityLighting.group.userData.nightLevel===0);
  assert.equal(await page.evaluate(()=>JSON.stringify([world.lanes,world.sourceBuildings,world.scenario,world.presentation.streetscape])),before);
  await page.goto(base+'/drive?graphics=low');await page.waitForFunction(()=>window._worldLoad?.status==='ready'&&window._streetContext,null,{timeout:120000});
  assert.equal(await page.evaluate(()=>_streetContext.children.find(o=>o.userData.kind==='crown').geometry.attributes.position.count),128);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: real city/studio GLSL, five study views, wind/pause/wet/night, mobile/reduced motion, exact source anchors, normal/low foliage budgets, unchanged source geometry/scenario, existing lights, no page errors or external requests. '+JSON.stringify(audit));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
