'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  fs.mkdirSync('.cache/man-reconstruction',{recursive:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],bad=[];
  page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/.test(m.text()))errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url());});
  await page.addInitScript(()=>Object.defineProperty(window,'devicePixelRatio',{get:()=>.4}));
  const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8082';
  await page.goto(base+'/man-coach',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.__manStudy);
  for(const view of ['front','rear','chassis','roof','deck','cockpit','exterior']){
   await page.locator('[data-view="'+view+'"]').click();
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await page.evaluate(()=>__manStudy.model.getState().reconstructionView),['cockpit','deck'].includes(view)?'deck':['chassis','roof'].includes(view)?view:'assembled');
   await page.screenshot({path:'.cache/man-reconstruction/'+view+'.png'});
  }
  await page.locator('[data-view="cockpit"]').click();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  // A visible display centre must be in front of the inspection camera and within its viewport.
  const screenPositions=await page.evaluate(()=>['12-inch cluster reference','7-inch media reference'].map(name=>{
   const p=__manStudy.model.group.getObjectByName(name).getWorldPosition(new THREE.Vector3()).project(__manStudy.camera);return p.toArray();
  }));
  for(const [x,y,z]of screenPositions)assert.ok(Math.abs(x)<.94&&Math.abs(y)<.94&&z>-1&&z<1,'both HMI displays framed');
  assert.equal(await page.evaluate(()=>__manStudy.model.driver.group.visible),false);
  await page.locator('[data-view="exterior"]').click();
  assert.equal(await page.evaluate(()=>__manStudy.model.driver.group.visible),true);
  await page.locator('#doors').check();await page.waitForFunction(()=>__manStudy.model.getState().doorAngle===1.1);
  await page.locator('#steer').fill('.6');await page.locator('#steer').dispatchEvent('input');
  assert.equal(await page.evaluate(()=>__manStudy.model.getState().steering),.6);
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-view="deck"]').click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:'.cache/man-reconstruction/mobile-deck.png'});
  console.log('PASS: studio reconstruction views, framed HMI, door/steering, visibility reset and mobile');
  await page.setViewportSize({width:1440,height:1000});
  await page.goto(base+'/man',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.manFactory);
  assert.equal(await page.locator('#installed').textContent(),'0/21');
  await page.evaluate(()=>{
   localStorage.setItem('aura.reconstruction.other-brand','preserve');
   for(const part of AuraManManufacturing.parts){manFactory.select(part.id);for(const action of ['manufacture','inspect','install'])document.getElementById(action).click();if(!manFactory.order.snapshot().records[part.id].installed)throw Error('Unfitted '+part.id);}
  });
  assert.equal(await page.locator('#installed').textContent(),'21/21');
  assert.equal(await page.locator('#places').textContent(),'41/41');
  assert.equal(await page.locator('#progress').evaluate(o=>o.style.width),'100%');
  assert.equal(await page.evaluate(()=>manFactory.order.totals().roadReleased),false);
  await page.locator('#assemblyView').click();await page.screenshot({path:'.cache/man-reconstruction/factory.png'});
  await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.manFactory);
  assert.equal(await page.evaluate(()=>manFactory.order.totals().complete),true);
  assert.equal(await page.evaluate(()=>localStorage.getItem('aura.reconstruction.other-brand')),'preserve');
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  console.log('PASS: all 21 UI batches manufactured/checked/installed, 41 places, 100% progress, reload, unrelated storage intact; no page/HTTP/shader errors. Dedicated pages only; native runtime/shared yard not exercised.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
