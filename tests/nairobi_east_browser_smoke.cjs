/* Optional real-source + real GPU regression. Fetch/build the pinned world first. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const source=JSON.parse(fs.readFileSync('data/generated/nairobi_cbd_source_draft.json'));
 assert.equal(source.lanes.length,2128);assert.equal(source.environment.sourceBuildings.length,1225);
 assert.equal(source.geo.sharedNodeCoordinateUpdates.length,3);
 assert.ok(source.geo.sharedNodeCoordinateUpdates.every(n=>n.distanceM<3));
 const approaches=source.scenario.routes.filter(r=>r.status==='source-connected-approach-not-a-verified-entrance');
 assert.equal(approaches.length,2);
 for(const route of approaches){
  assert.equal(route.lanes[0],source.spawn.lane);
  for(let i=1;i<route.lanes.length;i++){
   const a=source.lanes[route.lanes[i-1]],b=source.lanes[route.lanes[i]];
   assert.ok(a.next.includes(b.id));assert.equal(a.source.nodeIds.at(-1),b.source.nodeIds[0]);
  }
 }
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});await page.goto(base+'/drive');
  await page.waitForFunction(()=>window._nairobiDetail?.landmarks.length===20,null,{timeout:120000});
  await page.locator('#start .card h1').click();await page.locator('#displayBtn').click();await page.locator('#showRouteStudy').check();
  const audit=await page.evaluate(()=>{
   let invalid=0;scene.traverse(o=>{for(const n of o.geometry?.attributes?.position?.array||[])if(!Number.isFinite(n))invalid++;});
   const entries=scene.children.filter(o=>o.userData.type==='nairobiLandmark');
   return {invalid,lanes:world.lanes.length,buildings:world.sourceBuildings.length,
    landmarks:entries.map(o=>({id:o.userData.sourceId,height:new THREE.Box3().setFromObject(o).max.y,identity:o.userData.identityStatus})),
    tags:scene.children.filter(o=>o.userData.type==='landmarkNameTag').length};
  });
  assert.equal(audit.invalid,0);assert.equal(audit.lanes,2128);assert.equal(audit.buildings,1225);assert.equal(audit.tags,20);
  const candidate=audit.landmarks.find(b=>b.id==='way/687444197');
  assert.equal(candidate.identity,'candidate-location-match-not-source-named');assert.ok(Math.abs(candidate.height-32)<0.01);
  assert.equal(await page.locator('#routeSelect option').count(),6);
  assert.ok(!await page.locator('#landmarkSelect option').evaluateAll(nodes=>nodes.some(n=>/farmers|femers/i.test(n.textContent))));
  const out='data/generated/nairobi_east_review';fs.mkdirSync(out,{recursive:true});
  for(const [name,file] of [['Afya Centre','afya-context-day'],['OTC / Wholesale Mall · candidate','otc-candidate-day'],['Nairobi Central Railway Station','railway-station-day']]){
   const value=await page.locator('#landmarkSelect option').evaluateAll((nodes,name)=>nodes.find(n=>n.textContent===name).value,name);
   await page.locator('#landmarkSelect').selectOption(value);await page.waitForTimeout(400);
   await page.screenshot({path:out+'/'+file+'.png',timeout:90000});
  }
  await page.request.post(base+'/env',{data:{preset:'night'}});
  const value=await page.locator('#landmarkSelect option').evaluateAll(nodes=>nodes.find(n=>n.textContent==='Afya Centre').value);
  await page.locator('#landmarkSelect').selectOption(value);await page.waitForFunction(()=>state?.tod?.dark>0.8,null,{timeout:30000});
  await page.screenshot({path:out+'/afya-context-night.png',timeout:90000});
  assert.deepEqual(errors,[]);console.log('PASS: source-connected Afya/OTC approaches, 2128 lanes, 1225 buildings, 20 GPU landmarks/tags, candidate identity retained, finite geometry, day/night views, no browser/GLSL errors. '+JSON.stringify(audit));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
