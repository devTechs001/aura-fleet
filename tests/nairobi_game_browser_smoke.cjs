/* Optional GPU integration test against the default, locally acquired Nairobi game.
 * AURA_ENV_URL, AURA_PLAYWRIGHT_MODULE and AURA_CHROMIUM_EXECUTABLE select tooling.
 * Run tools/acquire_nairobi_draft.py --fetch first. No city data is committed.
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});
  await page.goto(base+'/drive');
  await page.waitForFunction(()=>window._naturePresentation?.sourceDraft && typeof world!=='undefined' && world.scenario.routes,null,{timeout:90000});
  assert.equal(await page.locator('#viewpoints').count(),0);assert.equal(await page.evaluate(()=>scenicViews.every(v=>[...v.pos,...v.target].every(Number.isFinite))),true);
  const report=await page.evaluate(()=>{
   const roads=scene.children.filter(o=>o.userData.type==='roadSurface');
   const keys=roads.map(o=>world.lanes[o.userData.lane].pavementKey);
   let maxError=0,invalid=0;
   for(const road of roads){const pos=road.geometry.attributes.position;world.lanes[road.userData.lane].pts.forEach((p,i)=>{maxError=Math.max(maxError,Math.abs(pos.getY(i*2)-p[3]));});}
   scene.traverse(o=>{for(const n of o.geometry?.attributes?.position?.array||[])if(!Number.isFinite(n))invalid++;});
   return {roads:roads.length,unique:new Set(keys).size,textured:roads.filter(o=>o.material.map && o.material.normalMap).length,
    maxError,invalid,start:scene.children.some(o=>o.userData.type==='authoredStart'),terrain:typeof terrainMesh==='undefined'};
  });
  assert.ok(report.roads>1000);assert.equal(report.unique,report.roads);
  assert.ok(report.textured>report.roads*0.9);assert.ok(report.maxError<1e-5);
  assert.equal(report.invalid,0);assert.ok(report.start && report.terrain);
  const source=JSON.parse(fs.readFileSync('data/generated/nairobi_cbd_source_draft.json'));
  const served=await(await page.request.get(base+'/world')).json();
  for(const [i,l]of source.lanes.entries()) {
   const pts=served.lanes[i].pts;
   for(const p of l.points)assert.ok(pts.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6),'every authored source corner survives export');
   for(const n of l.next)assert.equal(l.source.nodeIds.at(-1),source.lanes[n].source.nodeIds[0]);
  }
  const state=await(await page.request.get(base+'/state')).json();
  assert.equal(state.auto,false);assert.equal(state.agents.length,0);
  await page.locator('#start').click({position:{x:100,y:300},timeout:90000});
  await page.locator('#displayBtn').click();await page.locator('#showRouteStudy').check();
  assert.equal(await page.locator('#routeSelect option').count(),source.scenario.routes.length+1);
  for(const choice of [...source.scenario.routes.map((_,i)=>String(i)),''])await page.locator('#routeSelect').selectOption(choice);
  await page.locator('#routeSelect').selectOption('0');await page.waitForTimeout(500);
  fs.mkdirSync('data/generated/nairobi_game_review',{recursive:true});
  await page.screenshot({path:'data/generated/nairobi_game_review/kenyatta-start.png',timeout:90000});
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: default Nairobi startup, every source corner, textured/deduplicated roads, source-node joins, start marker, all five source-connected route overlays, no invented DEM/traffic. '+JSON.stringify(report));
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
