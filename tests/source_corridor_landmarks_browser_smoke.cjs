/* Optional real pinned-pack Mombasa Road corridor landmark regression. No source data fallback. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=(process.env.AURA_NAIROBI_MAP_URL||'http://127.0.0.1:8080/nairobi-map').replace(/\/$/,'');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1280,height:850},deviceScaleFactor:.5});page.setDefaultTimeout(120000);const errors=[],out='data/generated/source-corridor-landmarks';fs.mkdirSync(out,{recursive:true});
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.emulateMedia({reducedMotion:'reduce'});
 const manifest=await(await page.request.get(base+'/index.json')).text();await page.goto(base+'/');await page.waitForFunction(()=>window.__sourceCity3d?.activeLoads===0&&__sourceCity3d.environment.polish?.texturesLoaded===4);
 assert.equal(await page.evaluate(()=>__sourceCity3d.environment.polish.landmarksLoaded),14);assert.equal(await page.evaluate(()=>__sourceCity3d.environment.polish.landmarkPartsAvailable),13);
 await page.selectOption('#menuSection','Sky');
 const views=[['way/1548466192','parkside'],['way/663146547','panari'],['way/456321428','nextgen'],['way/1228202050','emara'],['way/150473477','ole-sereni']];
 for(const[id,name]of views){await page.selectOption('#polishLandmarkView',id);await page.waitForFunction(id=>__sourceCity3d.activeLoads===0&&__sourceCity3d.focusedBuilding===id,id);await page.screenshot({path:`${out}/${name}.png`});console.log('Captured '+name);}
 // Analyse actual source envelopes and all generated vertices, not a bounding box
 // around just the base geometry. Raw records and tags must survive unchanged.
 const audit=await page.evaluate(async()=>{
  const T=await import('./vendor/three.module.js'),P=await import('./source_city_polish.mjs'),C=await import('./source_corridor_landmarks.mjs'),materials=P.landmarkMaterials(T),records=[];
  const sidecar=await(await fetch('./source_city_polish.json')).json();const buildings=sidecar.landmarks.filter(b=>C.corridorPartProfile(b));
  for(const tile of ['x1_y-3','x2_y-3']){
   const data=await(await fetch(`./tiles/${tile}.json`)).json();
   buildings.push(...data.buildings.filter(b=>C.corridorProfile('nairobi',b)));}
  for(const b of buildings){const kind=C.corridorProfile('nairobi',b)||C.corridorPartProfile(b);if(!kind)continue;
    const before=JSON.stringify(b),group=P.makeLandmark(T,b,kind,materials);group.updateMatrixWorld(true);let outside=0,maxY=-Infinity,meshCount=0;
    group.traverse(o=>{if(!o.isMesh)return;meshCount++;const pos=o.geometry.attributes.position;
     for(let i=0;i<pos.count;i++){const p=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld),q=[p.x,-p.z];maxY=Math.max(maxY,p.y);
      if(!P.inside(q,b.footprint)&&Math.min(...b.footprint.map((a,j)=>P.segmentDistance(q,a,b.footprint[(j+1)%b.footprint.length])))>.001)outside++;
     }
    });records.push({sourceId:b.sourceId,kind,heightM:b.heightM,maxY,outside,meshCount,unchanged:JSON.stringify(b)===before,...group.userData});P.disposePolish(group);
   }
  Object.values(materials).forEach(m=>m.dispose());return records;
 });assert.equal(audit.length,14);for(const r of audit){assert.equal(r.outside,0);assert.equal(r.unchanged,true);assert(Math.abs(r.maxY-r.heightM)<.001);}
 assert.equal(audit.find(r=>r.kind==='panari').heightM,9.6);assert.equal(audit.find(r=>r.kind==='parkside-tower').displayBottomM,9.600000000000001);assert.equal(audit.filter(r=>r.kind==='sameer').length,5);
 await page.selectOption('#polishLandmarkView','way/895826899');await page.waitForFunction(()=>__sourceCity3d.activeLoads===0&&__sourceCity3d.focusedBuilding===null);assert((await page.locator('#pick').textContent()).includes('not a single building'));await page.screenshot({path:out+'/sameer.png'});
 await page.locator('#architecturePolish').uncheck();await page.locator('#architecturePolish').check();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const warmed=await page.evaluate(()=>__sourceCity3d.geometries);await page.locator('#architecturePolish').uncheck();await page.locator('#architecturePolish').check();await page.waitForFunction(n=>__sourceCity3d.geometries===n,warmed);
 await page.selectOption('#menuSection','Explore');
 for(const [query,id] of [['Airtel Centre','way/1548466192'],['Nextgen','way/456321428'],['Panari hotel','way/663146547'],['Sameer','way/895824926'],['Ole Sereni','way/150473477'],['Emara','way/1228202050']]){
  await page.fill('#buildingSearch',query);assert((await page.locator('#buildingMatch').textContent()).includes(id),query+' alias');await page.selectOption('#buildingMatch',id);await page.waitForFunction(id=>__sourceCity3d.activeLoads===0&&__sourceCity3d.focusedBuilding===id,id);await page.waitForFunction(()=>!document.querySelector('#pick').textContent.startsWith('Loading mapped building'));assert((await page.locator('#pick').textContent()).includes(id));
 }
 assert.equal(await(await page.request.get(base+'/index.json')).text(),manifest);assert.equal(await page.evaluate(()=>__sourceCity3d.navigationReady),false);
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/audit.json',JSON.stringify({records:audit,errors},null,2));console.log('PASS actual corridor: 7 canonical envelopes + 7 relation parts, 6 camera destinations, source-matched height maxima, Parkside podium split, Sameer camera-only parcel, original data unchanged, stable toggle resources, aliases/inspector, mobile and no browser/GLSL errors.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
