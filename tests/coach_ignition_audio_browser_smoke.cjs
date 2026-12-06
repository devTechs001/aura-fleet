'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require(process.env.AURA_PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.AURA_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});try{const p=await b.newPage();await p.goto('about:blank');await p.addScriptTag({content:fs.readFileSync('tools/coach_systems.js','utf8')});const result=await p.evaluate(async()=>{
 async function render(kind,mute=false){const ctx=new OfflineAudioContext(1,96000,48000),a=AuraCoachSystems.create(ctx);await a.unlock();const options={active:true,externalEvents:true},base={volume:1,mute,engine:false,rpm:0,speed:0,brake:0,ignitionState:0};a.update(base,options);
  if(kind==='starter')a.update({...base,ignitionState:1,rpm:200},options);
  if(kind==='catch'){a.event('engine_start_catch');a.event('engine_start_catch');}
  if(kind==='shutdown'){a.update({...base,engine:true,ignitionState:2,rpm:580},options);a.update({...base,ignitionState:3,rpm:420},options);a.event('engine_stop');}
  if(kind==='stop'){a.update({...base,speed:2,brake:1},options);a.update({...base,speed:0,brake:1},options);for(let i=0;i<20;i++)a.update({...base,speed:0,brake:1},options);}
  if(kind==='release'){a.update({...base,brake:1},options);a.update(base,options);}
  const debug=a.debug,buffer=await ctx.startRendering(),data=buffer.getChannelData(0);let sum=0,peak=0;for(const x of data){sum+=x*x;peak=Math.max(peak,Math.abs(x));}a.dispose();return {kind,rms:Math.sqrt(sum/data.length),peak,events:debug.events,nodes:debug.liveNodes};
 }
 return {runs:await Promise.all(['starter','catch','shutdown','stop','release'].map(k=>render(k))),muted:await render('catch',true)};
 });console.log('audio measurements',JSON.stringify(result));for(const r of result.runs){assert.ok(r.rms>.003,r.kind+' missing/inaudible');assert.ok(r.peak<.97&&r.nodes<110);}assert.equal(result.runs.find(r=>r.kind==='catch').events.catch,1,'duplicate catch suppressed');assert.equal(result.runs.find(r=>r.kind==='shutdown').events.shutdown,1);assert.equal(result.runs.find(r=>r.kind==='stop').events.brake_stop,1,'held stop does not spam air release');assert.equal(result.muted.peak,0);console.log('PASS: rendered sustained starter, combustion catch, engine run-down, one-shot stopping air and brake release, persistent-state fallback, deduplication, mute and output ceiling',result);
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
