/* Optional live smoke: preview server + prepared source city required. */
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require(process.env.AURA_PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.AURA_ENV_URL || 'http://127.0.0.1:8080';
(async () => {
 const browser = await chromium.launch({headless:true, executablePath:process.env.AURA_CHROMIUM_EXECUTABLE || undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  const page = await browser.newPage({viewport:{width:900,height:650}}), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(base + '/workshop', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window._engineerYard?.yard?.showroom?.plinths?.length, null, {timeout:90000});
  const workshop = await page.evaluate(() => {
   const p = _engineerYard.yard.showroom.plinths.find(p => p.id === 'front_fascia');
   let screen = 0, grille = 0;
   p.spinner.traverse(o => { if(o.userData.type === 'tourismoWindscreen') screen++; if(o.userData.type === 'tourismoGrille') grille++; });
   return {screen, grille, offset:p.spinner.children[0].children[0].position.x};
  });
  assert.equal(workshop.screen, 1); assert.equal(workshop.grille, 1);
  assert.ok(Math.abs(workshop.offset + 13.115/2) < 1e-6, 'front fascia centered on plinth');
  await page.request.post(base+'/vehicle',{data:{name:'mercedes_tourismo',preview:true}});
  await page.request.post(base+'/livery',{data:{i:0,preview:true}});
  await page.goto(base + '/drive?graphics=low', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window._worldLoad?.status === 'ready' && typeof vehGroup !== 'undefined' && vehGroup && vehParts?.windscreen, null, {timeout:120000});
  const drive = await page.evaluate(() => {
   let screen = 0, grille = 0, lamps = 0;
   vehGroup.traverse(o => {if(o.userData.type === 'tourismoWindscreen')screen++; if(o.userData.type === 'tourismoGrille')grille++; if(o.userData.type === 'tourismoLampCase')lamps++;});
   return {screen,grille,lamps,wipers:vehParts.wipers.length,screenType:vehParts.windscreen.userData.type,glassSide:vehParts.windscreen.material.side};
  });
  assert.deepEqual(drive,{screen:1,grille:1,lamps:2,wipers:2,screenType:'tourismoWindscreen',glassSide:2});
  assert.deepEqual(errors, []);
  console.log('PASS Tourismo front: workshop plinth and live drive assembly, glass, grille, lamps and wiper pivots');
 } finally { await browser.close(); }
})().catch(e => {console.error(e);process.exitCode=1});
