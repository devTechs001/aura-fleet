/* Actual C++ game geometry/GPU review. Optional Playwright and Chromium selected
 * with AURA_PLAYWRIGHT_MODULE / AURA_CHROMIUM_EXECUTABLE. No remote assets.
 * Camera overrides below are test-only inspection views of the real game scene.
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1100,height:760}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',async r=>{const url=new URL(r.request().url());if(url.origin!==new URL(base).origin){external.push(r.request().url());return r.abort();}if(url.pathname==='/world')await new Promise(resolve=>setTimeout(resolve,700));return r.continue();});
  await page.request.post(base+'/env',{data:{preset:'midday',rain:0}});
  await page.goto(base+'/drive');await page.waitForFunction(()=>window._siteReview?.grounded>0,null,{timeout:90000}).catch(e=>{throw Error(e.message+' Browser errors: '+JSON.stringify(errors));});
  await page.locator('#start').click({position:{x:100,y:300},timeout:90000});
  const audit=await page.evaluate(()=>{
   const roots=groundedObjects.filter(e=>e.object.userData.type==='groundedTree');
   const floating=roots.filter(e=>Math.abs(e.object.position.y-(siteSample(e.x,e.y)?.height??-0.08)-e.offset)>0.001).length;
   const roads=scene.children.filter(o=>o.userData.type==='roadSurface');
   let maxRoadError=0;
   for(const road of roads){const a=road.geometry.attributes.position;world.lanes[road.userData.lane].pts.forEach((p,i)=>{maxRoadError=Math.max(maxRoadError,Math.abs(a.getY(i*2)-(p[3]||0)));});}
   const piers=scene.children.filter(o=>o.userData.type==='flyoverPier');
   const blocked=piers.filter(o=>!siteGeometry.pierAllowed(o.position.x,-o.position.z,o.userData.lane)).length;
   let coveredWater=0;
   for(const bank of channelBanks)for(const p of bank.points)if((siteSample(p[0],p[1])?.height??-1.5)>-0.38)coveredWater++;
   let invalid=0;
   scene.traverse(o=>{const a=o.geometry?.attributes?.position;if(a)for(const n of a.array)if(!Number.isFinite(n))invalid++;});
   return {roots:roots.length,floating,roads:roads.length,maxRoadError,piers:piers.length,blocked,coveredWater,invalid,vertices:siteTerrain.c*siteTerrain.r};
  });
  assert.ok(audit.roots>50 && audit.roads>0 && audit.piers>0);assert.equal(audit.floating,0);assert.equal(audit.blocked,0);
  assert.equal(audit.coveredWater,0);assert.equal(audit.invalid,0);assert.ok(audit.maxRoadError<1e-5 && audit.vertices<=262144);
  const out='data/generated/grounded_world_review';fs.mkdirSync(out,{recursive:true});
  await page.evaluate(()=>{
   const original=renderer.render.bind(renderer);window._inspectionView=null;
   renderer.render=(s,c)=>{if(c===camera&&window._inspectionView){camera.position.set(..._inspectionView.eye);camera.lookAt(..._inspectionView.target);}return original(s,c);};
  });
  const views=await page.evaluate(()=>{
   const tree=groundedObjects.find(e=>e.object.userData.kind===0);
   const z=tree.object.position.y,x=tree.x,n=tree.y;
   const river=channelBanks[0].points[Math.floor(channelBanks[0].points.length/2)];
   const fly=world.flyovers[0];
   const views=[
    {name:'trees',eye:[x+14,z+5,-n+12],target:[x,z+4,-n]},
    {name:'river-crossing',eye:[river[0]+30,16,-river[1]+35],target:[river[0],0,-river[1]]},
    {name:'flyover',eye:[fly[1]+55,18,-fly[2]+42],target:[fly[1],3,-fly[2]]},
    {name:'terrain-overview',eye:[400,650,800],target:[0,0,0]}
   ];
   for(const view of views)view.eye[1]=Math.max(view.eye[1],(siteSample(view.eye[0],-view.eye[2])?.height??0)+5);
   return views;
  });
  for(const v of views){await page.evaluate(v=>{window._inspectionView=v;},v);await page.waitForTimeout(500);await page.screenshot({path:out+'/'+v.name+'.png',timeout:90000});}
  // Source-draft land remains unmodified; no invented foliage/ground relief.
  const source=await(await page.request.get(base+'/world')).json();source.sourceDraft=true;source.sourceAttribution='Synthetic geometry gating test';
  await page.route('**/world',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(source)}));
  await page.reload();await page.waitForFunction(()=>window._naturePresentation?.sourceDraft===true,null,{timeout:90000});
  assert.equal(await page.evaluate(()=>terrainMesh===null),true);assert.equal(await page.evaluate(()=>siteGeometry===null),true);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: grounded roots, shared road heights, clear pier placement, open channels, finite geometry, 4 GPU review views and source gating. '+JSON.stringify(audit));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
