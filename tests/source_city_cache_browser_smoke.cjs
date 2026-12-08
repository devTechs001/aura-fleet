/* Actual browser-cache regression, not Playwright routes (which disable cache).
 * The legacy loader below is a synthetic pre-Eldoret allowlist fixture. Geometry
 * in the fixed phase is served from the actual built Eldoret preview. */
'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const upstream=process.env.AURA_CITY_MODELS_URL||'http://127.0.0.1:8083';
(async()=>{
 const htmlResponse=await fetch(upstream+'/');assert(htmlResponse.ok);
 const html=await htmlResponse.text();assert.match(html,/source_city_models\.[a-f0-9]+\.js/);
 let phase='seed',oldScriptRequests=0;
 const legacy=`window.__legacyCityLoader=true;
 const response=await fetch('./index.json',{cache:'no-store'}),data=await response.json();
 if(!['nakuru','kisumu'].includes(data.city.id)){
  document.querySelector('#error').style.display='block';
  document.querySelector('#error').textContent='Source receipt/city identity mismatch';
 }else window.__cacheSeeded=true;`;
 const server=http.createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://test').pathname;
   if(path==='/'){
    res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});
    return res.end(phase==='fixed'?html:html.replace(/src="\.\/source_city_models\.[a-f0-9]+\.js"/,'src="./nakuru_models.js"'));
   }
   if(path==='/nakuru_models.js'){
    oldScriptRequests++;
    res.writeHead(200,{'Content-Type':'application/javascript','Cache-Control':'public, max-age=3600'});
    return res.end(legacy);
   }
   if(path==='/index.json'&&phase==='seed'){
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
    return res.end(JSON.stringify({city:{id:'kisumu'}}));
   }
   const result=await fetch(upstream+req.url);
   res.writeHead(result.status,{'Content-Type':result.headers.get('content-type')||'application/octet-stream','Cache-Control':'no-store'});
   res.end(Buffer.from(await result.arrayBuffer()));
  }catch(e){res.writeHead(500);res.end(String(e));}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}`;
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
   args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1000,height:720}});
  page.setDefaultTimeout(120000);
  await page.goto(base+'/?phase=seed');await page.waitForFunction(()=>window.__cacheSeeded);
  assert.equal(oldScriptRequests,1);
  phase='unversioned-eldoret';
  await page.goto(base+'/?phase=unversioned-eldoret');
  await page.waitForFunction(()=>document.querySelector('#error').textContent.includes('city identity mismatch'));
  assert.equal(oldScriptRequests,1,'old module really came from browser cache');
  phase='fixed';
  await page.goto(base+'/?phase=fixed');
  await page.waitForFunction(()=>window.__sourceCity3d?.city==='eldoret'&&window.__sourceCity3d?.buildingModels>100);
  assert.equal(await page.locator('#error').isVisible(),false);
  assert.equal(await page.evaluate(()=>window.__legacyCityLoader),undefined);
  assert.equal(oldScriptRequests,1,'fingerprinted HTML never requested the stale module URL');
  console.log('Warm-cache city-switch regression PASS: reproduced old allowlist error; fingerprinted Eldoret loaded actual models.');
 }finally{
  if(browser)await browser.close();
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 }
})().catch(e=>{console.error(e);process.exit(1);});
