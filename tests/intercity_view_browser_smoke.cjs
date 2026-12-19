/* Run against the real preview: BASE_URL=http://127.0.0.1:8081 node ...
 * Optional AURA_BUNDLED_CHROMIUM=1 uses an externally installed serverless
 * Chromium package (never a committed binary or application dependency).
 */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
  let pw;try{pw=require('playwright');}catch{pw=require('playwright-core');}
  let args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'],executablePath=process.env.CHROMIUM_EXECUTABLE;
  if(process.env.AURA_BUNDLED_CHROMIUM==='1'){
    const mod=require('@sparticuz/chromium'),chromium=mod.default||mod;
    const libs=path.resolve(path.dirname(require.resolve('@sparticuz/chromium')),'../bin/al2023.tar.br');
    const inflated=await mod.inflate(libs);mod.setupLambdaEnvironment(path.join(inflated,'lib'));
    executablePath=await chromium.executablePath();args=chromium.args;
  }
  const browser=await pw.chromium.launch({headless:true,args,...(executablePath?{executablePath}:{})});
  const base=process.env.BASE_URL||'http://127.0.0.1:8081',errors=[];
  try{
    const page=await browser.newPage({viewport:{width:1440,height:960}});page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/intercity');await page.waitForFunction(()=>window.intercityView?.ready&&window.intercityView.renderedFrames>0);
    assert.equal(await page.locator('#pair option').count(),21);assert.equal(await page.locator('#corridor option').count(),16);
    assert.equal(await page.evaluate(()=>window.intercityView.mode),'3d');
    assert.equal(await page.locator('#error').isVisible(),false,'3D must actually initialize, not silently pass via 2D fallback');
    const initial=await page.evaluate(()=>window.intercityView.camera),view=await page.locator('#viewport').boundingBox();
    await page.mouse.move(view.x+view.width*.82,view.y+view.height*.45);await page.mouse.down();await page.mouse.move(view.x+view.width*.82+50,view.y+view.height*.45+15);await page.mouse.up();
    await page.waitForFunction(yaw=>window.intercityView.camera.yaw!==yaw,initial.yaw);
    await page.click('#in');await page.waitForFunction(distance=>window.intercityView.camera.distance<distance,initial.distance);
    const report=await (await page.request.get(base+'/intercity.json')).json();
    for(let i=0;i<report.network.pairs.length;i++){
      await page.selectOption('#pair',String(i));
      assert.equal(await page.locator('#chain option').count(),report.network.pairs[i].chainCount+1);
      const audit=await page.evaluate(()=>window.intercityView);assert.equal(audit.drivable,false);assert.equal(audit.connectorsAdded,0);
    }
    await page.selectOption('#corridor','malindi-tsavo');assert.match(await page.textContent('#evidence'),/BLOCKED/);
    assert.equal(await page.evaluate(()=>window.intercityView.selectedPartCount),0);assert.equal(await page.evaluate(()=>window.intercityView.renderedSegmentCount),0);
    await page.selectOption('#corridor','rift-upper');await page.selectOption('#part','0');
    assert.deepEqual(await page.evaluate(()=>window.intercityView.focusedPart),{corridorId:'rift-upper',partIndex:0});
    await page.click('#fit');await page.click('#all');await page.click('#view2d');
    await page.waitForFunction(()=>window.intercityView.mode==='2d'&&document.querySelectorAll('#map polyline').length===324);
    assert.equal(await page.locator('#map').isVisible(),true,'2D SVG must actually be visible, not merely populated');
    assert.equal(await page.locator('#map line,#map path').count(),0,'no cross-gap connectors');
    assert.equal(await page.locator('#map .boundaryMarker').count(),622);
    await page.uncheck('#gaps');await page.waitForFunction(()=>document.querySelectorAll('#map .boundaryMarker').length===0);
    await page.check('#gaps');await page.click('#view3d');await page.waitForFunction(()=>window.intercityView.mode==='3d');
    fs.mkdirSync('data/generated/intercity_review',{recursive:true});await page.screenshot({path:'data/generated/intercity_review/3d-network.png'});
    await page.click('#view2d');await page.waitForFunction(()=>window.intercityView.mode==='2d');await page.screenshot({path:'data/generated/intercity_review/2d-network.png'});
    assert.deepEqual(errors,[]);
    // The real city construction page owns the launcher; opening and closing
    // the modal does not navigate away, mutate its city data or retain a GPU iframe.
    const host=await browser.newPage();await host.goto(base+'/cities');await host.locator('#intercityLauncher').click();
    const frame=host.frameLocator('#intercityDialog iframe');await frame.locator('#summary').filter({hasText:'21/21'}).waitFor();
    assert.equal(await host.locator('#intercityDialog').evaluate(d=>d.open),true);
    await host.locator('#intercityClose').click();assert.equal(await host.locator('#intercityDialog').evaluate(d=>d.open),false);
    assert.equal(await host.locator('#intercityDialog iframe').getAttribute('src'),'about:blank');
    assert.equal(await host.locator('#intercityLauncher').evaluate(b=>document.activeElement===b),true);
    await host.locator('#intercityLauncher').click();await host.locator('#intercityClose').focus();await host.keyboard.press('Escape');
    await host.waitForFunction(()=>!document.querySelector('#intercityDialog').open);
    assert.equal(await host.locator('#intercityDialog iframe').getAttribute('src'),'about:blank');
    assert.match(host.url(),/\/cities$/);await host.close();
    await page.setViewportSize({width:390,height:844});await page.goto(base+'/intercity?view=2d&city=kakamega');
    await page.waitForFunction(()=>window.intercityView?.ready&&window.intercityView.mode==='2d'&&window.intercityView.renderedFrames>0);
    assert.equal(await page.locator('#map').isVisible(),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.ok((await page.locator('#viewport').boundingBox()).height>=280);
    await page.screenshot({path:'data/generated/intercity_review/mobile-routes.png'});
    // Deliberately remove WebGL asset: a visible warning and working 2D map.
    const fallback=await browser.newPage();await fallback.route('**/three.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
    await fallback.goto(base+'/intercity');await fallback.waitForFunction(()=>window.intercityView?.ready&&window.intercityView.mode==='2d');
    assert.equal(await fallback.locator('#map').isVisible(),true);assert.match(await fallback.textContent('#error'),/3D unavailable/);assert.ok(await fallback.locator('#map polyline').count()>0);await fallback.close();
    console.log('PASS actual WebGL 3D, all 21 pairs, blocked alternatives, exact 324-part 2D map, gap toggles, city modal lifecycle, mobile layout and 2D fallback');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
