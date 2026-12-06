'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const context=await browser.newContext({viewport:{width:1200,height:900}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(AuraBulkLots.KEY)));
  await page.goto(base+'/workshop?panel=bulk',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window._engineerYard?.yard?.bulkPartsStudy,null,{timeout:90000});
  await page.fill('#bulkQuantity','1');await page.locator('#openLot').click();await page.locator('#lotCreate').click();
  const id=(await read()).id;assert.match(await page.locator('#lotStatus').textContent(),/DRAFT/);
  assert.equal(await page.locator('#lotfabricate').isDisabled(),true);
  // Planner remains independently editable; frozen demand must not change.
  await page.fill('#bulkQuantity','2');assert.equal((await read()).plan.quantity,1);
  await page.locator('#lotRelease').click();await page.selectOption('#lotLine','wheel_end');
  await page.fill('#lotUnits','6');await page.fill('#lotBatch','TRAINING-BRAKE-1');
  await page.locator('#lotreceive').click();assert.equal(await page.locator('#lotreceive').isDisabled(),true);
  await page.locator('#lotfabricate').click();await page.fill('#lotUnits','2');await page.locator('#lotreject').click();
  await page.fill('#lotUnits','4');await page.locator('#lotaccept').click();
  assert.equal(await page.locator('#lotClose').isDisabled(),true);
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window._engineerYard,null,{timeout:90000});
  assert.equal((await read()).id,id);assert.equal((await read()).lines.find(l=>l.partId==='wheel_end').held,2);
  await page.selectOption('#lotLine','wheel_end');await page.fill('#lotUnits','2');await page.locator('#lotrework').click();await page.locator('#lotaccept').click();
  assert.equal((await read()).lines.find(l=>l.partId==='wheel_end').accepted,6);
  // A same-origin non-WebGL tab changes the record: stale editing is blocked.
  const other=await context.newPage();await other.goto(base+'/bulk-parts-research');
  await other.evaluate(()=>{const k='aurafleet.bulk_lot.v1',v=JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v,null,1));});
  await page.waitForFunction(()=>document.getElementById('lotError').textContent.includes('another tab'));
  assert.equal(await page.locator('#lotreceive').isDisabled(),true);await page.locator('#lotReload').click();
  // Record all remaining lines through the same UI event handlers.
  await page.evaluate(()=>{
   const $=id=>document.getElementById(id),lot=JSON.parse(localStorage.getItem(AuraBulkLots.KEY));
   for(const line of lot.lines.filter(l=>l.accepted!==l.required)){
    $('lotLine').value=line.partId;$('lotLine').dispatchEvent(new Event('change'));
    $('lotUnits').value=line.required;$('lotUnits').dispatchEvent(new Event('input'));
    $('lotBatch').value='TRAINING-'+line.partId;$('lotBatch').dispatchEvent(new Event('input'));
    for(const action of ['receive','fabricate','accept'])$('lot'+action).click();
   }
  });
  assert.equal(await page.locator('#lotClose').isDisabled(),false);await page.locator('#lotClose').click();
  assert.equal((await read()).status,'complete');assert.equal(await page.locator('#lotreceive').isDisabled(),true);
  const downloadPromise=page.waitForEvent('download');await page.locator('#lotExport').click();
  const download=await downloadPromise,exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(exported.id,id);assert.equal(exported.status,'complete');assert.equal(exported.plan.quantity,1);
  assert.equal(exported.lines.find(l=>l.partId==='wheel_end').receipts[0].batch,'TRAINING-BRAKE-1');
  assert.deepEqual(await page.evaluate(()=>({garage:_engineerYard.garage.count(),prod:_engineerYard.prod.count()})),{garage:0,prod:0});
  // Malformed records are preserved, block new lots, and require explicit deletion.
  await other.evaluate(()=>localStorage.setItem('aurafleet.bulk_lot.v1','{broken'));
  await page.locator('#lotReload').click();assert.equal(await page.locator('#lotCreate').isDisabled(),true);
  assert.equal(await page.evaluate(()=>localStorage.getItem(AuraBulkLots.KEY)),'{broken');
  const backupPromise=page.waitForEvent('download');await page.locator('#lotExport').click();
  const backup=await backupPromise;assert.equal(fs.readFileSync(await backup.path(),'utf8'),'{broken');
  page.once('dialog',d=>d.dismiss());await page.locator('#lotDelete').click();assert.equal(await page.evaluate(()=>localStorage.getItem(AuraBulkLots.KEY)),'{broken');
  page.once('dialog',d=>d.accept());await page.locator('#lotDelete').click();assert.equal(await read(),null);
  // A failed write must not publish unsaved progress or replace the old record.
  await page.evaluate(()=>{window._lotOriginalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===AuraBulkLots.KEY)throw new DOMException('Test quota exceeded','QuotaExceededError');return _lotOriginalSetItem.call(this,k,v);};});
  await page.locator('#lotCreate').click();assert.match(await page.locator('#lotError').textContent(),/quota/i);assert.equal(await read(),null);
  await page.evaluate(()=>{Storage.prototype.setItem=window._lotOriginalSetItem;});
  await page.locator('#lotCreate').click();assert.equal((await read()).status,'draft');
  assert.equal((await read()).plan.quantity,10,'reload restores the planner default independently from the previous frozen lot');
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log('PASS: live saved lot creation, frozen plan, reload, reject/rework, closure, JSON, stale-tab and corrupt-record handling, mobile width and untouched vehicle production');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
