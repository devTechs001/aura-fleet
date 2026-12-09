/* Optional actual-pack city-ground regression. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=(process.env.AURA_NAIROBI_MAP_URL||'http://127.0.0.1:8080/nairobi-map').replace(/\/$/,'');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1280,height:850},deviceScaleFactor:.75}),errors=[],out='data/generated/source-city-surface';fs.mkdirSync(out,{recursive:true});page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.emulateMedia({reducedMotion:'reduce'});
 const manifest=await(await page.request.get(base+'/index.json')).text();await page.goto(base+'/');await page.waitForFunction(()=>window.__sourceCity3d?.activeLoads===0&&__sourceCity3d.environment.citySurface?.areas>0);
 const audit=await page.evaluate(async()=>{
  const T=await import('./vendor/three.module.js'),S=await import('./source_city_surface.mjs'),D=await(await fetch('./source_city_polish.json')).json(),P=await import('./source_city_polish.mjs');
  const snapshot=JSON.stringify(D.surfaceAreas),group=S.makeCitySurface(T,D.surfaceAreas),byId=new Map(D.surfaceAreas.map(r=>[r.sourceId,r])),counts={};let outside=0,triangles=0;
  for(const mesh of group.children){if(mesh.material.depthWrite!==false)throw Error('Surface depth must be read-only');const p=mesh.geometry.attributes.position;
   for(const range of mesh.userData.surfaceRanges){const r=byId.get(range.sourceId);counts[r.surfaceKind]=(counts[r.surfaceKind]||0)+1;
    for(let i=range.start;i<range.start+range.count;i+=3){const qs=[0,1,2].map(k=>[p.getX(i+k),-p.getZ(i+k)]),q=[qs.reduce((s,q)=>s+q[0],0)/3,qs.reduce((s,q)=>s+q[1],0)/3];triangles++;if(!P.inside(q,r.points)&&Math.min(...r.points.map((a,j)=>P.segmentDistance(q,a,r.points[(j+1)%r.points.length])))>.02)outside++;}
   }
  }
  const result={...group.userData,counts,outside,triangles,unchanged:snapshot===JSON.stringify(D.surfaceAreas)};S.disposeCitySurface(group);return result;
 });assert(audit.areas>1000);assert(audit.batches<=12);assert.equal(audit.tiledAreas,3);assert.equal(audit.finish,'mostly-grey-selective-pedestrian-tiles');assert.equal(audit.outside,0);assert(audit.unchanged);assert.equal(audit.pavingSurvey,false);assert.equal(audit.terrain,false);await page.screenshot({path:out+'/cbd.png'});
 await page.selectOption('#menuSection','Sky');await page.locator('#mappedCitySurface').uncheck();await page.waitForFunction(()=>!__sourceCity3d.environment.citySurface.visible);await page.locator('#mappedCitySurface').check();await page.waitForFunction(()=>__sourceCity3d.environment.citySurface.visible);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const warm=await page.evaluate(()=>__sourceCity3d.geometries);
 for(let i=0;i<3;i++){await page.locator('#mappedCitySurface').uncheck();await page.locator('#mappedCitySurface').check();}await page.waitForFunction(n=>__sourceCity3d.geometries===n,warm);
 await page.locator('#detailsLayer').uncheck();await page.waitForFunction(()=>!__sourceCity3d.environment.citySurface.visible);await page.locator('#detailsLayer').check();await page.waitForFunction(()=>__sourceCity3d.environment.citySurface.visible);
 await page.selectOption('#landmarkMenu','way/895826899');await page.waitForFunction(()=>__sourceCity3d.activeLoads===0);await page.screenshot({path:out+'/sameer.png'});
 await page.locator('#duskPreview').check();await page.screenshot({path:out+'/dusk.png'});await page.locator('#duskPreview').uncheck();
 // Close-up of an actual retained paved pedestrian polygon: force its tile
 // shader to compile and inspect the fine joints, not just a distant flat tint.
 await page.evaluate(async()=>{
  const T=await import('./vendor/three.module.js'),S=await import('./source_city_surface.mjs'),M=await import('./source_city_materials.mjs'),P=await import('./source_city_polish.mjs'),D=await(await fetch('./source_city_polish.json')).json();
  const r=D.surfaceAreas.find(r=>S.citySurfaceFinish(r)==='pedestrian-tiles'),xs=r.points.map(p=>p[0]),ys=r.points.map(p=>p[1]);let center=r.points[0],clearance=-1;
  for(let i=1;i<16;i++)for(let j=1;j<16;j++){const p=[Math.min(...xs)+(Math.max(...xs)-Math.min(...xs))*i/16,Math.min(...ys)+(Math.max(...ys)-Math.min(...ys))*j/16];if(!P.inside(p,r.points))continue;const d=Math.min(...r.points.map((a,k)=>P.segmentDistance(p,a,r.points[(k+1)%r.points.length])));if(d>clearance){center=p;clearance=d;}}
  const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(600,450);renderer.outputColorSpace=T.SRGBColorSpace;renderer.domElement.id='surfaceDetailAudit';renderer.domElement.style='position:fixed;inset:10px;z-index:10000';document.body.append(renderer.domElement);
  const scene=new T.Scene();scene.background=new T.Color(S.CITY_GROUND_COLOR);scene.add(new T.HemisphereLight(0xffffff,0x8a9297,2));const group=S.makeCitySurface(T,[r],M.surfaceMaterial);scene.add(group);
  const camera=new T.OrthographicCamera(-8,8,6,-6,.1,100);camera.position.set(center[0],20,-center[1]);camera.up.set(0,0,-1);camera.lookAt(center[0],0,-center[1]);renderer.render(scene,camera);
  window.__surfaceDetailCleanup=()=>{S.disposeCitySurface(group);renderer.dispose();renderer.domElement.remove();};
 });await page.locator('#surfaceDetailAudit').screenshot({path:out+'/pedestrian-tiles-closeup.png'});await page.evaluate(()=>{__surfaceDetailCleanup();delete window.__surfaceDetailCleanup;});
 assert.equal(await(await page.request.get(base+'/index.json')).text(),manifest);assert.equal(await page.evaluate(()=>__sourceCity3d.navigationReady),false);await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/audit.json',JSON.stringify({...audit,errors},null,2));console.log('PASS city surface: '+audit.areas+' exact source areas, '+audit.batches+' batches, all triangle centroids inside source plans, no terrain/paving assumptions, stable layer toggles, CBD/corridor/day/dusk, unchanged manifest, mobile and no browser/GLSL errors.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
