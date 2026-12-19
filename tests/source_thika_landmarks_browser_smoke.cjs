/* Optional actual pinned-pack Thika Road regression; no synthetic fallback. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=(process.env.AURA_NAIROBI_MAP_URL||'http://127.0.0.1:8080/nairobi-map').replace(/\/$/,'');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1280,height:850},deviceScaleFactor:.5}),errors=[],out='data/generated/source-thika-landmarks';fs.mkdirSync(out,{recursive:true});page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.emulateMedia({reducedMotion:'reduce'});
 const manifest=await(await page.request.get(base+'/index.json')).text();await page.goto(base+'/');await page.waitForFunction(()=>window.__sourceCity3d?.activeLoads===0&&__sourceCity3d.environment.polish?.texturesLoaded===4);
 assert.equal(await page.evaluate(()=>__sourceCity3d.environment.polish.landmarkPartsAvailable),13);
 const expected=[['way/321619732','trm'],['way/1075984950','mountain'],['relation/2353087','kasarani']];
 for(const[id,name]of expected){assert((await page.locator('#landmarkMenu').textContent()).includes(name==='kasarani'?'Kasarani':name==='mountain'?'Mountain Mall':'TRM'));await page.selectOption('#landmarkMenu',id);await page.waitForFunction(id=>__sourceCity3d.activeLoads===0&&__sourceCity3d.focusedBuilding===id,id);await page.waitForFunction(()=>!document.querySelector('#pick').textContent.startsWith('Loading mapped building'));assert((await page.locator('#pick').textContent()).includes(id));await page.screenshot({path:`${out}/${name}.png`});}
 const audit=await page.evaluate(async()=>{
  const T=await import('./vendor/three.module.js'),P=await import('./source_city_polish.mjs'),H=await import('./source_thika_landmarks.mjs'),materials=P.landmarkMaterials(T),sidecar=await(await fetch('./source_city_polish.json')).json(),records=[];
  const buildings=sidecar.landmarks.filter(H.validKasaraniRecord);
  for(const id of ['x3_y2','x3_y3']){const tile=await(await fetch('./tiles/'+id+'.json')).json();for(const b of tile.buildings)if(H.thikaProfile('nairobi',b))buildings.push(b);}
  for(const b of buildings){const before=JSON.stringify(b),kind=H.thikaProfile('nairobi',b)||b.profile,group=P.makeLandmark(T,b,kind,materials);group.updateMatrixWorld(true);let outside=0,inOpening=0,openingTriangles=0,maxY=-Infinity,meshes=0;
   const distance=(p,ring)=>Math.min(...ring.map((a,i)=>P.segmentDistance(p,a,ring[(i+1)%ring.length])));
   group.traverse(o=>{if(!o.isMesh)return;meshes++;const pos=o.geometry.attributes.position,vertices=[];for(let i=0;i<pos.count;i++){
    const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld),q=[v.x,-v.z];vertices.push(q);maxY=Math.max(maxY,v.y);if(!P.inside(q,b.footprint)&&distance(q,b.footprint)>.001)outside++;if((b.holes||[]).some(h=>P.inside(q,h)&&distance(q,h)>.001))inOpening++;
   }
   const index=o.geometry.index;for(let j=0;j<(index?.count||pos.count);j+=3){const qs=[0,1,2].map(k=>vertices[index?index.getX(j+k):j+k]),q=[qs.reduce((s,p)=>s+p[0],0)/3,qs.reduce((s,p)=>s+p[1],0)/3];if((b.holes||[]).some(h=>P.inside(q,h)&&distance(q,h)>.001))openingTriangles++;}
   });records.push({sourceId:b.sourceId,kind,heightM:b.heightM,maxY,outside,inOpening,openingTriangles,meshes,unchanged:before===JSON.stringify(b),...group.userData});P.disposePolish(group);
  }
  Object.values(materials).forEach(m=>m.dispose());return {records,views:sidecar.views.filter(H.validThikaReference),buildingViews:sidecar.buildingViews};
 });assert.equal(audit.records.length,3);for(const r of audit.records){assert.equal(r.outside,0);assert.equal(r.inOpening,0);assert.equal(r.openingTriangles,0);assert(r.unchanged);assert(Math.abs(r.maxY-r.heightM)<.001);}assert.equal(audit.views.length,2);assert.equal(audit.buildingViews.length,1);
 await page.selectOption('#menuSection','Sky');await page.locator('#architecturePolish').uncheck();await page.locator('#architecturePolish').check();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const warm=await page.evaluate(()=>__sourceCity3d.geometries);await page.locator('#architecturePolish').uncheck();await page.locator('#architecturePolish').check();await page.waitForFunction(n=>__sourceCity3d.geometries===n,warm);
 for(const[id,name]of [['way/1212822215','garden-city'],['node/473447881','safari-park']]){await page.selectOption('#landmarkMenu',id);await page.waitForFunction(()=>__sourceCity3d.activeLoads===0&&__sourceCity3d.focusedBuilding===null);assert((await page.locator('#pick').textContent()).includes('Camera reference only'));await page.screenshot({path:`${out}/${name}.png`});}
 await page.selectOption('#menuSection','Explore');for(const [q,id]of [['TRM','way/321619732'],['Mountain Mall','way/1075984950'],['Kasarani Stadium','relation/2353087'],['Moi International Sports Centre','relation/2353087']]){await page.fill('#buildingSearch',q);assert((await page.locator('#buildingMatch').textContent()).includes(id),q);}
 await page.setViewportSize({width:390,height:844});assert(await page.locator('#landmarkMenu').isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await(await page.request.get(base+'/index.json')).text(),manifest);assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/audit.json',JSON.stringify({...audit,errors},null,2));console.log('PASS actual Thika: three bounded source-envelope studies, stadium opening clear of vertices/triangles, five main-menu destinations, completed inspectors, two explicit camera references, aliases, stable toggle resources, unchanged manifest, mobile and no browser/GLSL errors.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
