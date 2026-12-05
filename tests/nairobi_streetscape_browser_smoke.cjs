/* Optional GPU test; source acquisition required. Env conventions match Nairobi suites. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});await page.goto(base+'/drive');
  await page.waitForFunction(()=>window._worldLoad?.status==='ready'&&window._streetContext&&window._nairobiDetail?.landmarks.length===20,null,{timeout:120000});
  await page.locator('#start .card h1').click();await page.locator('#displayBtn').click();await page.locator('#showRouteStudy').check();
  const audit=await page.evaluate(()=>{
   let invalid=0;scene.traverse(o=>{for(const n of o.geometry?.attributes?.position?.array||[])if(!Number.isFinite(n))invalid++;});
   const roads=scene.children.filter(o=>o.userData.type==='roadSurface');
   return {invalid,trees:_streetContext.userData.treeSources.length,boundaries:_streetContext.userData.boundarySources.length,
    contextDraws:_streetContext.children.length,roads:roads.length,edges:roads.filter(o=>o.geometry.attributes.roadEdge).length,
    tags:scene.children.filter(o=>o.userData.type==='landmarkNameTag').length,
    studies:world.presentation.streetscape.studies.map(s=>({kind:s.kind,closed:s.points.length>1&&JSON.stringify(s.points[0])===JSON.stringify(s.points.at(-1)),island:s.islandGeometry}))};
  });
  assert.equal(audit.invalid,0);assert.equal(audit.trees,268);assert.equal(audit.boundaries,93);assert.ok(audit.contextDraws<=7);assert.equal(audit.roads,audit.edges);assert.equal(audit.tags,20);
  assert.equal(audit.studies.filter(s=>s.kind==='roundabout').length,7);assert.ok(audit.studies.filter(s=>s.kind==='roundabout').every(s=>s.closed&&s.island===null));
  const out='data/generated/nairobi_streetscape_review';fs.mkdirSync(out,{recursive:true});
  await page.locator('#streetStudySelect').selectOption('0');await page.locator('#streetStudyOverlay').check();await page.waitForTimeout(500);
  assert.equal(await page.evaluate(()=>scene.children.filter(o=>o.userData.type==='sourceStreetStudy').length),1);
  await page.screenshot({path:out+'/kenyatta-roundabout-study.png',timeout:90000});
  await page.locator('#streetStudySelect').selectOption('7');await page.waitForTimeout(400);await page.screenshot({path:out+'/city-hall-junction.png',timeout:90000});
  assert.match(await page.locator('#streetStudyNotice').textContent(),/NOT turn permission/);
  await page.locator('#streetStudySelect').selectOption('');assert.equal(await page.evaluate(()=>camMode),'chase');
  assert.equal(await page.evaluate(()=>scene.children.filter(o=>o.userData.type==='sourceStreetStudy').length),0);
  for(const text of ['Kipande House · main envelope','Nairobi Gallery','Nairobi City Hall · main block']){
   const value=await page.locator('#landmarkSelect option').evaluateAll((nodes,t)=>nodes.find(n=>n.textContent===t).value,text);
   await page.locator('#landmarkSelect').selectOption(value);await page.waitForTimeout(400);
   await page.screenshot({path:out+'/'+text.split(' ')[0].toLowerCase()+'.png',timeout:90000});
  }
  assert.deepEqual(errors,[]);console.log('PASS: restored preview, twenty landmarks/tags, exact source-bound roadside context, seven closed source roundabouts, shared-node junction views, bounded instancing and source-only overlays. '+JSON.stringify(audit));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
