/* Optional actual C++/GPU test. Source data must first be acquired/recompiled.
 * Same AURA_ENV_URL / AURA_PLAYWRIGHT_MODULE / AURA_CHROMIUM_EXECUTABLE conventions
 * as nairobi_game_browser_smoke.cjs. Screenshots stay ignored.
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});
  await page.goto(base+'/drive');
  await page.waitForFunction(()=>window._nairobiDetail?.landmarks.length===10,null,{timeout:90000});
  await page.locator('#start .card h1').click();
  const audit=await page.evaluate(()=>{
   let invalid=0;scene.traverse(o=>{for(const n of o.geometry?.attributes?.position?.array||[])if(!Number.isFinite(n))invalid++;});
   const landmarks=scene.children.filter(o=>o.userData.type==='nairobiLandmark');
   const bounds=landmarks.map(o=>({id:o.userData.sourceId,height:new THREE.Box3().setFromObject(o).max.y}));
   const realm=scene.children.find(o=>o.name==='Source CBD public realm');
   let pavingTriangles=0;realm.traverse(o=>{if(o.userData.type==='sourceFootway')pavingTriangles+=o.geometry.index.count/3;});
   return {..._nairobiDetail,invalid,bounds,pavingTriangles,tags:scene.children.filter(o=>o.userData.type==='landmarkNameTag').length,terrain:terrainMesh===null};
  });
  assert.equal(audit.tags,10);assert.equal(audit.footways,130);assert.equal(audit.greens,28);assert.equal(audit.landmarks.length,10);
  assert.ok(audit.markedLanes>20);assert.ok(audit.pavingTriangles>100);assert.equal(audit.invalid,0);assert.equal(audit.terrain,true);
  assert.ok(Math.abs(audit.bounds.find(b=>b.id==='way/1396270912').height-105)<0.01);
  assert.ok(Math.abs(audit.bounds.find(b=>b.id==='way/123414930').height-34.64)<0.01);
  assert.ok(Math.abs(audit.bounds.find(b=>b.id==='way/101987509').height-120)<0.01);
  assert.match(await page.locator('#manufacturingDistrict').textContent(),/Industrial Area/);
  assert.equal(await page.locator('#landmarkSelect option').count(),11);
  const out='data/generated/nairobi_architecture_review';fs.mkdirSync(out,{recursive:true});
  await page.screenshot({path:out+'/cbd-driving.png',timeout:90000});
  const options=await page.locator('#landmarkSelect option').evaluateAll(nodes=>nodes.slice(1).map(n=>({value:n.value,name:n.textContent})));
  for(const [i,o]of options.entries()){
   await page.locator('#landmarkSelect').selectOption(o.value);await page.waitForTimeout(600);
   await page.screenshot({path:out+'/'+['kicc-tower','kicc-amphitheatre','teleposta','mcmillan-library','afya-centre','national-archives','times-tower','kipande-envelope','nairobi-gallery','city-hall-envelope'][i]+'.png',timeout:90000});
  }
  await page.locator('#landmarkSelect').selectOption('');
  assert.equal(await page.evaluate(()=>camMode),'chase');
  const brief=await page.request.get(base+'/nairobi-engineering');assert.equal(brief.status(),200);
  assert.match(await brief.text(),/parcel: null/);
  const w=await(await page.request.get(base+'/world')).json();
  assert.equal(w.presentation.manufacturing.drivableConnection,false);assert.equal(w.presentation.manufacturing.parcel,null);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: source footways/greens, bounded lane-study paint, KICC tower/conical roof, Teleposta source parts, architecture camera selector and manufacturing handoff. '+JSON.stringify(audit));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
