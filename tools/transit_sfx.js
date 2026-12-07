/* Transit SFX: synthesized, researched character sounds — pneumatic door
 * release hiss (broadband noise, fast decay), door motor whir, ~1 kHz door
 * closing warning buzz, footstep ticks. No samples; no-op without WebAudio. */
(function(root){'use strict';
function create(){
 let ctx=null,master=null,disposed=false;
 function ensure(){
  if(ctx||disposed)return ctx;
  const AC=typeof AudioContext!=='undefined'?AudioContext:(typeof webkitAudioContext!=='undefined'?webkitAudioContext:null);
  if(!AC)return null;
  ctx=new AC();master=ctx.createGain();master.gain.value=.22;master.connect(ctx.destination);
  return ctx;
 }
 function noiseBurst({dur=.4,freq=4200,type='highpass',level=.32,decay=2.6}={}){
  const c=ensure();if(!c)return false;
  if(c.state==='suspended')c.resume();
  const n=Math.max(1,Math.floor(c.sampleRate*dur)),buf=c.createBuffer(1,n,c.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,decay);
  const src=c.createBufferSource();src.buffer=buf;
  const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq;
  const g=c.createGain();g.gain.value=level;
  src.connect(f);f.connect(g);g.connect(master);src.start();
  return true;
 }
 function tone({freq=220,dur=.35,type='sawtooth',level=.12,slide=0}={}){
  const c=ensure();if(!c)return false;
  if(c.state==='suspended')c.resume();
  const o=c.createOscillator(),g=c.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,c.currentTime);
  if(slide)o.frequency.linearRampToValueAtTime(Math.max(40,freq+slide),c.currentTime+dur);
  g.gain.setValueAtTime(level,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+dur);
  o.connect(g);g.connect(master);o.start();o.stop(c.currentTime+dur);
  return true;
 }
 return {
  get available(){return Boolean(ensure());},
  // Pneumatic release + door motor: the researched open character.
  doorOpen(){noiseBurst({dur:.5,freq:3800,level:.34,decay:2.2});tone({freq:170,dur:.42,type:'sawtooth',level:.08,slide:60});},
  doorClose(){tone({freq:150,dur:.38,type:'sawtooth',level:.09,slide:-40});noiseBurst({dur:.14,freq:900,type:'lowpass',level:.30,decay:4});},
  // Door closing warning: ~1 kHz buzz (three pulses) before the leaves move.
  beep(){for(let i=0;i<3;i++)setTimeout(()=>tone({freq:980,dur:.16,type:'square',level:.10}),i*260);},
  step(){noiseBurst({dur:.06,freq:340,type:'lowpass',level:.22,decay:5});},
  dispose(){disposed=true;if(ctx&&ctx.close)ctx.close();ctx=null;}
 };
}
const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraTransitSfx=api;
})(typeof globalThis!=='undefined'?globalThis:this);
