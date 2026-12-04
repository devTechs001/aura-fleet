/* Optional actual Chromium smoke against the C++ game server.
 * AURA_ENV_URL, AURA_PLAYWRIGHT_MODULE, AURA_CHROMIUM_EXECUTABLE may select local tools.
 * No external requests are allowed. Screenshots stay in ignored data/generated.
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  const page=await browser.newPage({viewport:{width:1100,height:760}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  const world=await(await page.request.get(base+'/world')).json();
  assert.ok(world.potholes.length>0 && world.potholes.every(p=>p.length===4 && p[2]>0 && p[3]>0));
  assert.ok(world.roadWear.length>0 && world.roadWear.every(w=>w.s1>w.s0 && w.severity>=0 && w.severity<=1));
  const telemetry=await(await page.request.get(base+'/state')).json();
  assert.ok(telemetry.river.length>0 && telemetry.river.every(r=>Number.isFinite(r.v)&&r.v>=0));
  await page.goto(base+'/drive');
  await page.waitForFunction(()=>typeof state!=='undefined' && state && window._riverFlows?.length>0 && typeof scene!=='undefined');
  await page.locator('#start').click({position:{x:100,y:300}});
  await page.waitForFunction(()=>AudioSys.ctx?.state==='running');
  await page.waitForTimeout(500);
  const result=await page.evaluate(()=>{
   const wear=scene.children.find(c=>c.userData.type==='roadWear');
   const attr=wear.geometry.attributes.position;
   return {rivers:window._riverFlows.length,wearVertices:attr.count,
    finite:Array.from(attr.array).every(Number.isFinite),
    normal:window._riverFlows[0].material.normalScale.x,
    offset:window._riverFlows[0].texture.offset.y};
  });
  assert.equal(result.rivers,world.rivers.length);assert.ok(result.wearVertices>0 && result.finite && result.normal>0);
  await page.waitForFunction(previous=>window._riverFlows[0].texture.offset.y!==previous,result.offset,{timeout:60000});
  const out='data/generated/environment_review';fs.mkdirSync(out,{recursive:true});
  await page.screenshot({path:out+'/driving.png',timeout:90000});
  // Source-draft metadata must continue to suppress invented scenic ground/grass.
  world.sourceDraft=true;world.sourceAttribution='Synthetic environment gating test';
  await page.route('**/world',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(world)}));
  await page.reload();await page.waitForFunction(()=>window._naturePresentation?.sourceDraft===true);
  assert.equal(await page.evaluate(()=>window._naturePresentation.grassCount),0);
  assert.equal(await page.evaluate(()=>scene.children.find(c=>c.userData.type==='roadWear').geometry.attributes.position.count),0);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: pothole depth/wear/current telemetry, finite wear geometry, animated flow, source gating; no browser errors or external assets.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
