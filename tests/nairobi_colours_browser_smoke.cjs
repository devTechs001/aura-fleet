/* Optional actual GPU smoke; run tools/run_preview.py first. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright'),base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],external=[],out='data/generated/nairobi-colour-review';fs.mkdirSync(out,{recursive:true});p.setDefaultTimeout(90000);
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}return r.continue();});
  const get=async path=>(await p.request.get(base+path)).json(),world=await get('/world');
  await p.goto(base+'/nairobi');await p.waitForFunction(()=>window.cityConstruction?.ready);assert.equal(await p.evaluate(()=>cityConstruction.error),null);
  const city=await p.evaluate(()=>{
   const sample=Array.from({length:120},(_,i)=>({sourceId:'way/'+(120000+i),heightM:60})),designs=sample.map(b=>AuraCityAppearance.style('nairobi',b));
   return {colours:new Set(designs.map(a=>a.wall)).size,families:[...new Set(designs.map(a=>a.family))].sort(),audit:cityConstruction.appearance};
  });assert.equal(city.colours,12);assert.deepEqual(city.families,[1,2,3]);
  await p.screenshot({path:out+'/nairobi-street.png'});await p.locator('#sceneAerial').click();await p.screenshot({path:out+'/nairobi-aerial.png'});
  await p.setViewportSize({width:390,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await p.screenshot({path:out+'/nairobi-mobile.png'});
  await p.setViewportSize({width:1440,height:900});await p.goto(base+'/south-corridor?focus=sameer');await p.waitForFunction(()=>window.corridorStudy?.ready||window.corridorStudy?.error);assert.equal(await p.evaluate(()=>corridorStudy.error),undefined);
  const sameer=await p.evaluate(()=>({height:corridorStudy.sameerFrontage.appearanceReview.bodyTopM,shift:corridorStudy.sameerFrontage.displayShiftM}));assert.deepEqual(sameer,{height:22,shift:0});await p.screenshot({path:out+'/sameer-preserved.png'});
  await p.goto(base+'/drive');await p.waitForFunction(()=>window._nairobiDetail?.landmarks.length===20);await p.locator('#start .card h1').click();
  assert.ok(await p.evaluate(()=>_sourceFacadeStats.materials>0));await p.screenshot({path:out+'/drive.png'});
  assert.deepEqual(await get('/world'),world);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  fs.writeFileSync(out+'/browser-audit.json',JSON.stringify({city,sameer,errors,external,worldUnchanged:true},null,2)+'\n');
  console.log('PASS Nairobi colours Chromium: street/aerial/mobile, 12 varied colours and three tall-building families, corridor Sameer 22m/zero shift, drive landmarks, zero WebGL errors or external requests, driving world unchanged.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
