/* Optional actual GPU check of supplemental source buildings and depth-tested names. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.request.post(base+'/env',{data:{preset:'night'}});await page.goto(base+'/drive');await page.waitForFunction(()=>window._nairobiDetail?.landmarks.length===20,null,{timeout:90000});await page.locator('#start .card h1').click();await page.locator('#displayBtn').click();await page.locator('#showRouteStudy').check();
  const result=await page.evaluate(()=>{
   const tags=scene.children.filter(o=>o.userData.type==='landmarkNameTag');
   return {tags:tags.map(o=>({sourceId:o.userData.sourceId,depthTest:o.material.depthTest,depthWrite:o.material.depthWrite})),levels:scene.children.filter(o=>['way/1393762602','way/78308386','way/1436349700'].includes(o.userData.sourceId)&&o.userData.type==='nairobiLandmark').map(o=>({id:o.userData.sourceId,height:new THREE.Box3().setFromObject(o).max.y}))};
  });assert.equal(result.tags.length,20);assert.equal(result.levels.length,3);assert.ok(result.tags.every(t=>t.depthTest&&!t.depthWrite));
  assert.ok(Math.abs(result.levels.find(b=>b.id==='way/1393762602').height-67.2)<0.01);
  const option=await page.locator('#landmarkSelect option').evaluateAll(nodes=>nodes.find(n=>n.textContent==='Afya Centre').value);await page.locator('#landmarkSelect').selectOption(option);
  await page.waitForFunction(()=>state?.tod?.dark>0.8,null,{timeout:30000});await page.waitForTimeout(300);
  fs.mkdirSync('data/generated/nairobi_lighting_review',{recursive:true});await page.screenshot({path:'data/generated/nairobi_lighting_review/afya-night.png',timeout:90000});
  assert.ok(await page.locator('a[href="/workshop"]').count()>=1);assert.deepEqual(errors,[]);
  console.log('PASS: twenty depth-tested landmark tags, all three exact source-bound supplement envelopes, Afya night view, no browser/GLSL errors.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
