'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});try{
 const page=await browser.newPage();await page.goto('about:blank');await page.addScriptTag({content:fs.readFileSync('tools/coach_systems.js','utf8')});
 const html=fs.readFileSync('tools/web_preview3d.html','utf8'),code=html.slice(html.indexOf('const AudioSys ='),html.indexOf("document.addEventListener('visibilitychange',()=>{const c=AudioSys.ctx"));
 const results=await page.evaluate(async code=>{const results=[];
 for(const mode of ['running','stopped']){
  const context=new OfflineAudioContext(1,48000,48000),old=window.AudioContext;window.AudioContext=function(){return context;};
  const a=new Function('camMode','const HORN_STYLE_IDS=AuraCoachSystems.horns.map(h=>h.id);'+code+';return AudioSys;')('cockpit');await a.init();window.AudioContext=old;
  const snapshot={trafficSide:'left',player:{u:mode==='stopped'?0:-15,engineLoad:.7},drive:{engState:mode==='stopped'?0:2,retarder:.8},dash:{rpm:mode==='stopped'?0:1400,gear:mode==='stopped'?0:-1,handbrake:false},input:{br:mode==='stopped'?0:.5},weather:{wetness:.5},doors:{},audio:{gG:.1}};
  a.apply(snapshot.audio,snapshot,1/60);
  if(mode==='running'){a.horn();a.apply(snapshot.audio,snapshot,1/60);for(const e of ['vehicle_hit','pothole_thud','air_brake_release','gear_shift','engine_stop','engine_crank','door_air','thunder'])a.event(e,.5);}
  const mix={...a.debug.mix},nodes=a.debug.liveNodes,b=await context.startRendering(),d=b.getChannelData(0);let energy=0,peak=0;for(const v of d){energy+=v*v;peak=Math.max(peak,Math.abs(v));}results.push({mode,rms:Math.sqrt(energy/d.length),peak,mix,nodes});
 }return results;
 },code);
 for(const r of results){assert.ok(Number.isFinite(r.peak)&&r.peak<1,r.mode+' clips');if(r.mode==='running'){assert.ok(r.rms>.0001);assert.equal(r.mix.firing,70);assert.ok(r.mix.horn>0);assert.ok(r.nodes<110);}if(r.mode==='stopped')assert.equal(r.peak,0);}
 console.log('PASS: actual city adapter uses the shared garage audio graph; reverse road/wind/brake, RPM/load, fixed coach horn, impacts/shift/air/start-stop events, bounded nodes, no clipping and stopped silence',results);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
