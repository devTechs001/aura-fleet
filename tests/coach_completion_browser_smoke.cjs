'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'/workshop?panel=production',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window._engineerYard?.yard?.bulkPartsStudy,null,{timeout:90000});
  const before=await page.evaluate(()=>({garage:_engineerYard.garage.count(),prod:_engineerYard.prod.count(),lot:localStorage.getItem(AuraBulkLots.KEY)}));
  assert.equal(await page.locator('#productionParts button').count(),24);
  assert.equal(await page.evaluate(()=>_engineerYard.yard.showroom.plinths.length),19);
  const photos=new Set(['floor','fascia','windscreen','engine','wheels','rear','luggage','wipers','cabin','lighting','screens','gearbox','harness','cockpit','doors']);
  if(process.env.AURA_SCREENSHOT_DIR)fs.mkdirSync(process.env.AURA_SCREENSHOT_DIR,{recursive:true});
  const ids=await page.locator('#productionParts button').evaluateAll(bs=>bs.map(b=>b.dataset.productionPart));
  for(const id of ids){
   await page.locator('[data-production-part="'+id+'"]').click();
   assert.equal(await page.locator('#productionPanel').isVisible(),true);assert.equal(await page.locator('#bulkPanel').isVisible(),false);
   assert.match(await page.locator('#productionPartDetail').textContent(),/Inspection only/);
   const result=await page.evaluate(id=>{
    const def=AuraEngineerYard.productionParts.find(p=>p.id===id),plinth=def.plinthId&&_engineerYard.yard.showroom.plinths.find(p=>p.id===def.plinthId);if(!plinth)return null;
    const bounds=new THREE.Box3().setFromObject(plinth.spinner);let texture=0;
    plinth.spinner.traverse(o=>{if(o.userData.type==='monitorFace'&&o.material.map)texture++;});
    return {paused:plinth.spinner.userData.inspectionPaused,meshes:plinth.meshCount,min:bounds.min.y,max:bounds.max.y,texture};
   },id);
   if(result){assert.equal(result.paused,true);assert.ok(result.meshes>0);assert.ok(result.min>=0.73-1e-5,id+' clears plinth');}
   if(id==='screens')assert.equal(result.texture,3,'three original static welcome textures');
   if(id==='floor')assert.ok(await page.evaluate(()=>_engineerYard.yard.tourismoFloorStudy.aisle.material.map),'original procedural floor finish texture');
   if(['gearbox','harness'].includes(id)){assert.match(await page.locator('#productionPartTitle').textContent(),/visual study/);assert.doesNotMatch(await page.locator('#productionPartTitle').textContent(),/bench proxy/);}
   if(['wipers','luggage'].includes(id)){
    const control=page.locator('#inspectionPose');assert.equal(await control.isVisible(),true);const initial=await control.getAttribute('aria-pressed');
    const getAngles=()=>page.evaluate(id=>{const p=_engineerYard.yard.showroom.plinths.find(p=>p.id===(id==='luggage'?'lower_luggage':'wiper_system'));const a=[];p.spinner.traverse(o=>{if(o.userData.type===(id==='luggage'?'luggageHatch':'wiperPivot'))a.push(o.rotation.x);});return a;},id);
    const angles=await getAngles();await control.focus();await page.keyboard.press('Enter');assert.notDeepEqual(await getAngles(),angles);await control.click();assert.equal(await control.getAttribute('aria-pressed'),initial);assert.deepEqual(await getAngles(),angles);
   }else assert.equal(await page.locator('#inspectionPose').isVisible(),false);
   if(photos.has(id)&&process.env.AURA_SCREENSHOT_DIR&&(!process.env.AURA_SCREENSHOT_PARTS||process.env.AURA_SCREENSHOT_PARTS.split(',').includes(id))){await page.waitForTimeout(300);await page.screenshot({path:path.join(process.env.AURA_SCREENSHOT_DIR,id+'.png')});}
  }
  const notes=await page.request.get(base+'/parts-completion-notes');assert.ok(notes.ok());assert.match(await notes.text(),/CLAAS OM470/);
  await page.locator('#overview').click();assert.ok(await page.evaluate(()=>_engineerYard.yard.showroom.plinths.every(p=>p.panel.visible&&(!p.labelSprite||p.labelSprite.visible)&&!p.spinner.userData.inspectionPaused)));
  assert.equal(await page.locator('#inspectionPose').isVisible(),false);
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('[data-production-part="luggage"]').click();await page.locator('#inspectionPose').click();
  assert.equal(await page.locator('#productionPanel').isVisible(),true);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const after=await page.evaluate(()=>({garage:_engineerYard.garage.count(),prod:_engineerYard.prod.count(),lot:localStorage.getItem(AuraBulkLots.KEY)}));assert.deepEqual(after,before);assert.deepEqual(errors,[]);
  console.log('PASS: 24 Production targets, 19 finite visible showroom studies, static monitor textures, keyboard luggage/wiper poses, evidence notes, mobile layout, overview restoration and unchanged checklist/lot state');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
