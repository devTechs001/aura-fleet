/* Synthetic tile fixture validates the real modern-Three viewer for each city.
 * Not a geographic reconstruction or evidence that full city assets are staged.
 * Requires freshly staged viewer assets and vendor files in AURA_NATURAL_STAGE.
 */
'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const stage=process.env.AURA_NATURAL_STAGE;if(!stage)throw Error('Set AURA_NATURAL_STAGE to a staged viewer with vendor Three');
const buildings=[{sourceId:'way/1',heightM:12.8,heightStatus:'inferred-3.2m-per-source-level',floors:4,footprint:[[0,0],[20,0],[20,15],[0,15]]},{sourceId:'way/2',heightM:66,heightStatus:'source-height-tag-unverified',footprint:[[30,0],[50,0],[50,15],[30,15]]}];
const tile={originLatLon:[0,0],buildings,details:[{sourceId:'node/90',kind:'tree',points:[[4,4]],tags:{natural:'tree'}},{sourceId:'way/91',kind:'boundary',points:[[2,-4],[70,-4]],tags:{barrier:'fence'}},{sourceId:'way/92',kind:'green',points:[[-30,0],[-15,0],[-15,10],[-30,10],[-30,0]],tags:{leisure:'park'}}],roads:[{points:[[0,-15],[80,-15]],widthM:8,highway:'residential',surface:'asphalt'}]},bytes=Buffer.from(JSON.stringify(tile));let city='nakuru';
const server=http.createServer((req,res)=>{const file=new URL(req.url,'http://test').pathname;
 if(file==='/index.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({kind:'source-city-3d-massing-study',navigationReady:false,constructionReady:false,city:{id:city,name:city,views:[{label:'Fixture',latLon:[0,0]},{label:'Origin',latLon:[0,0]}]},sourceReceipt:{id:city==='nairobi'?'nairobi-upload-xml':city+'-bbbike-xml',originLatLon:[0,0]},sourceFrameOriginLatLon:[0,0],buildingModels:2,cellSizeM:1000,tiles:[{id:'fixture',file:'fixture.json',grid:[0,0],sha256:crypto.createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length}]}));}
 if(file==='/fixture.json'){res.setHeader('Content-Type','application/json');return res.end(bytes);}
 const target=path.join(stage,file==='/'?'index.html':file);if(!target.startsWith(path.resolve(stage)+path.sep)||!fs.existsSync(target)){res.statusCode=404;return res.end();}
 res.setHeader('Content-Type',target.endsWith('.html')?'text/html':/\.(js|mjs)$/.test(target)?'application/javascript':'text/plain');let body=fs.readFileSync(target);
 if(path.basename(target).startsWith('source_city_models.'))body=Buffer.from(body.toString()+`\nglobalThis.__naturalTest=()=>({preset:natural,styles:loaded.size?[...loaded.values()][0].group.children.find(o=>o.userData.ranges).geometry.attributes.facadeStyle.count:0,heights:loaded.size?[...loaded.values()][0].data.buildings.map(b=>b.heightM):[],positions:loaded.size?Array.from([...loaded.values()][0].group.children.find(o=>o.userData.ranges).geometry.attributes.position.array):[]});`);
 res.end(body);
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1000,height:720}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});let original;
 for(city of ['nakuru','kisumu','eldoret','kakamega','nairobi']){await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.__sourceCity3d?.buildingModels===2);assert.equal(await page.evaluate(()=>__sourceCity3d.city),city);assert.equal(await page.evaluate(()=>__sourceCity3d.appearance),'natural-city');assert.equal(await page.locator('#error').isVisible(),false);
 const a=await page.evaluate(()=>__naturalTest());assert.equal(a.preset.sunIntensity,2);assert.deepEqual(a.heights,[12.8,66]);assert.ok(a.styles>0);if(original)assert.deepEqual(a.positions,original);else original=a.positions;
 await page.locator('#tabSky').click();await page.locator('#detailsLayer').uncheck();await page.locator('#detailsLayer').check();await page.locator('#tabExplore').click();await page.locator('#heightColors').check();await page.locator('#heightColors').uncheck();assert.deepEqual(await page.evaluate(()=>__naturalTest().positions),original);await page.locator('#top').click();await page.screenshot({path:`data/generated/natural-city-presentation/${city}-fixture.png`});}
 assert.deepEqual(errors,[]);console.log('PASS modern WebGL natural presentation: five city identities, facade shader compilation, shared lighting, source heights/positions preserved across profiles and diagnostic toggles; zero browser/GLSL errors. Synthetic fixtures only.');
}finally{await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
