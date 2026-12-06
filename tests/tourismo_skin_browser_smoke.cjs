/* Optional live browser smoke: source city and preview server prepared first. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.AURA_ENV_URL||'http://127.0.0.1:8080';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:900,height:650}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.request.post(base+'/vehicle',{data:{name:'mercedes_tourismo',preview:true}});
  await page.request.post(base+'/livery',{data:{i:0,preview:true}});
  await page.goto(base+'/drive?graphics=low',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{
   if(window._worldLoad?.status!=='ready'||typeof vehGroup==='undefined'||!vehGroup||state?.vehicle!=='mercedes_tourismo'||state?.liv?.i!==0||!vehParts?.className?.includes('|mercedes_tourismo|0|'))return false;
   let found=false;vehGroup.traverse(o=>{if(o.userData.type==='coachSideSkin')found=true;});return found;
  },null,{timeout:120000});
  const skin=()=>page.evaluate(()=>{
   let mesh=null;vehGroup.traverse(o=>{if(o.userData.type==='coachSideSkin')mesh=o;});
   return mesh?{uniform:mesh.material[0]===mesh.material[4]&&mesh.material[0]===mesh.material[5],color:mesh.material[0].color.getHex(),pattern:state.liv.pattern,clearcoat:mesh.material[0].clearcoat}:null;
  });
  function checkSkin(s,expected){
   assert.equal(s.uniform,true);assert.equal(s.pattern,'solid');assert.ok(s.clearcoat>0);
   // Road dirt can darken the paint slightly during scene startup.
   for(const shift of [16,8,0])assert.ok(Math.abs(((s.color>>shift)&255)-((expected>>shift)&255))<=6,'paint colour near selected swatch');
  }
  checkSkin(await skin(),0xe4eaf2);
  await page.locator('#start .card h1').click();await page.locator('#menuBtn').click();await page.locator('[data-tab="skins"]').click();
  const option=page.locator('#livbar button').filter({hasText:'Viper Green Study'});await option.click();
  await page.waitForFunction(()=>state?.liv?.i===3&&vehParts?.className?.includes('|3|'),null,{timeout:90000});
  checkSkin(await skin(),0x789920);
  assert.match(await option.textContent(),/Unbranded solid finish/);
  await page.locator('#livbar button').filter({hasText:'Diamond Silver'}).click();
  await page.waitForFunction(()=>state?.liv?.i===0&&vehParts?.className?.includes('|0|'),null,{timeout:90000});
  checkSkin(await skin(),0xe4eaf2);
  assert.deepEqual(errors,[]);console.log('PASS Tourismo solid finishes, swatches, skin selection and live material rebuild');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
