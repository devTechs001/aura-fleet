/* Actual lab + Nairobi renderer. Optional before-reference is a local baseline file.
 * No photographed/surveyed condition, full-drive performance or gameplay claim. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
const out='data/generated/road44';

(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({headless:true,
    executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
    args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle',
      '--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:1000,height:720}});
    page.setDefaultTimeout(120000);
    const errors=[],external=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text());}});
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin!==new URL(base).origin){
        external.push(route.request().url());return route.abort();
      }
      return route.continue();
    });
    const originalWorld=await(await page.request.get(base+'/world')).json();
    const baseline=process.env.AURA_ROAD_BASELINE;
    const images={};
    for(const version of baseline?['before','after']:['after']) {
      if(version==='before')await page.route('**/road-surface.js',r=>r.fulfill({
        contentType:'application/javascript',body:fs.readFileSync(baseline,'utf8')}));
      if(version==='after'&&baseline)await page.unroute('**/road-surface.js');
      await page.goto(base+'/road-lab');
      await page.waitForFunction(()=>window.roadStudio?.ready);
      assert.equal(await page.evaluate(()=>roadStudio.textureError),undefined);
      for(const angle of ['driver','detail']) {
        await page.click('#'+angle);
        images[version+'-'+angle]=await page.screenshot({path:`${out}/${version}-${angle}-dry.png`});
      }
      await page.locator('#wet').evaluate(e=>{e.value='100';e.dispatchEvent(new Event('input',{bubbles:true}));});
      const wet=await page.screenshot({path:`${out}/${version}-detail-wet.png`});
      assert.notDeepEqual(wet,images[version+'-detail'],'wet/dry must visibly differ');
    }
    if(baseline)assert.notDeepEqual(images['before-detail'],images['after-detail'],'finish must visibly change');
    // Check every profile's actual shader, including nonprojected source surfaces.
    for(const key of ['fresh','unknown','gravel','sett','dirt','concrete']) {
      await page.selectOption('#surface',key);
      await page.waitForFunction(key=>roadStudio.surface===key,key);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    }
    await page.setViewportSize({width:390,height:844});
    await page.selectOption('#surface','asphalt');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.screenshot({path:out+'/after-mobile-wet.png'});
    assert.deepEqual(errors,[]);

    console.log('Actual Nairobi road/junction inspection cameras (not a driving run)');
    await page.setViewportSize({width:800,height:600});
    await page.goto(base+'/drive?graphics=low');
    await page.waitForFunction(()=>window._nairobiDetail?.landmarks.length===20&&window._roadStdMats?.length>0);
    // Stop future animation scheduling to make inspection cameras deterministic.
    await page.evaluate(()=>{
      window.requestAnimationFrame=()=>0;
      const label=document.createElement('div');label.id='road44-caption';
      label.style.cssText='position:fixed;top:14px;left:14px;padding:9px 12px;background:#102027ed;color:#e0f2ef;font:12px system-ui;z-index:999';
      document.getElementById('gl').append(label);
    });
    await page.addStyleTag({content:'body > :not(#gl) { display:none !important; }'});
    const inspection=await page.evaluate(()=>{
      renderer.compile(scene,camera);
      const roads=scene.children.filter(o=>o.userData.type==='roadSurface');
      const joins=scene.children.filter(o=>o.userData.type==='sourceJunctionPatch');
      const digest=()=>{
        let hash=2166136261;
        for(const o of [...roads,...joins]) {
          for(const key of ['position','uv','normal']) {
            const a=o.geometry.attributes[key]?.array;if(!a)continue;
            const bytes=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
            for(const b of bytes)hash=Math.imul(hash^b,16777619)>>>0;
          }
          if(o.geometry.index)for(const v of o.geometry.index.array)hash=Math.imul(hash^v,16777619)>>>0;
        }
        return hash;
      };
      window.road44Inspect={roads,joins,digest,before:digest()};
      const projected=_roadStdMats.filter(m=>m.userData.roadProjection==='world-xz-offset-blend');
      return {roads:roads.length,junctions:joins.length,projectedMaterials:projected.length,
        programs:renderer.info.programs.length,geometryDigest:road44Inspect.before,
        mappedFlyovers:world.flyovers.length,sourceTrees:world.presentation.streetscape.trees.length};
    });
    assert.ok(inspection.roads>0&&inspection.junctions>0&&inspection.projectedMaterials>0);
    // Choose existing, asphalt-like geometry only; do not author new bends/junctions.
    const view=async(kind,wet)=>{
      await page.evaluate(({kind,wet})=>{
        for(const m of _roadStdMats)AuraRoadSurface.updateMaterial(m,wet);
        const {roads,joins}=road44Inspect;
        let center,direction;
        if(kind==='junction'||kind==='roundabout') {
          const study=world.presentation.streetscape.studies.find(s=>s.kind===kind);
          const c=AuraNairobiDetail.center(study.points);
          const radius=Math.max(18,...study.points.map(p=>Math.hypot(p[0]-c[0],p[1]-c[1])));
          center=new THREE.Vector3(c[0],0,-c[1]);
          camera.position.set(c[0]+radius*1.25,radius*1.1+12,-c[1]+radius*1.3);
          camera.lookAt(center);
        } else {
          const road=roads.filter(o=>o.material.userData.roadProjection==='world-xz-offset-blend')
            .sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count)[0];
          const a=road.geometry.attributes.position,n=Math.floor(a.count/2),i=Math.min(n-2,Math.max(1,Math.floor(n*.5)));
          const midpoint=k=>new THREE.Vector3((a.getX(2*k)+a.getX(2*k+1))/2,
            (a.getY(2*k)+a.getY(2*k+1))/2,(a.getZ(2*k)+a.getZ(2*k+1))/2);
          center=midpoint(i);direction=midpoint(i+1).sub(center).normalize();
          camera.position.copy(center).addScaledVector(direction,-9);camera.position.y+=2.2;
          camera.lookAt(center.clone().addScaledVector(direction,14));
        }
        document.getElementById('road44-caption').textContent=
          'Nairobi source-scene '+kind+' · '+(wet?'wet':'dry')+' material inspection · historical layout, not surveyed condition';
        camera.updateProjectionMatrix();renderer.render(scene,camera);
      },{kind,wet});
      await page.screenshot({path:`${out}/nairobi-${kind}-${wet?'wet':'dry'}-inspection.png`});
    };
    await view('road',0);await view('road',1);await view('junction',0);await view('roundabout',0);
    const reset=await page.evaluate(()=>{
      for(let i=0;i<40;i++)for(const m of _roadStdMats)AuraRoadSurface.updateMaterial(m,i%2);
      for(const m of _roadStdMats)AuraRoadSurface.updateMaterial(m,0);
      renderer.render(scene,camera);
      return {digest:road44Inspect.digest(),allDry:_roadStdMats.every(m=>m.userData.roadWetness.value===0)};
    });
    assert.equal(reset.digest,inspection.geometryDigest);assert.equal(reset.allDry,true);
    assert.deepEqual(await(await page.request.get(base+'/world')).json(),originalWorld);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    fs.writeFileSync(out+'/browser-audit.json',JSON.stringify({inspection,reset,errors,external,
      worldUnchanged:true,baselineCompared:!!baseline,fullDrivingPerformanceClaim:false},null,2)+'\n');
    console.log('PASS road44 Chromium: before/after when supplied, dry/wet/detail/mobile, profile shaders, actual source-road/junction cameras, immutable geometry/world, no errors or external requests.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
