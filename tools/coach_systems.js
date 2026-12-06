/* Original OM470-style synthesis, instrumental showcase score and coach response.
 * No recorded/OEM audio, downloads or autoplay. Physics inputs remain authoritative. */
(function(root){
 'use strict';
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0));
 const pedals=Object.freeze({thUp:8,thDown:16,brUp:12,brDown:20,hardBrake:0.5,brakeLight:0.08});
 const profiles=Object.freeze({mercedes_tourismo:pedals,man_lions_coach:Object.freeze({thUp:2.6,thDown:4.5,brUp:4.1,brDown:6,hardBrake:.55,brakeLight:.07}),scania_touring:Object.freeze({thUp:3,thDown:5,brUp:4.6,brDown:6.5,hardBrake:.55,brakeLight:.06})});
 function slew(value,target,up,down,dt){return value+clamp(target-value,-down*clamp(dt,0,0.25),up*clamp(dt,0,0.25));}
 // Frequency references: HELLA commercial-vehicle catalogue, Europe 2023.
 const horns=Object.freeze([
  Object.freeze({id:'air',label:'CA34-style air trumpets · 300 / 350 Hz',hz:[300,350],type:'sawtooth',level:.23}),
  Object.freeze({id:'disc',label:'S92-style disc pair · 335 / 435 Hz',hz:[335,435],type:'square',level:.18}),
  Object.freeze({id:'trumpet',label:'TE30-style electric trumpets · 410 / 510 Hz',hz:[410,510],type:'sawtooth',level:.20}),
  Object.freeze({id:'low',label:'CA30-style low air trumpet · 370 Hz',hz:[370,370],type:'triangle',level:.26})
 ]);
 function controlKey(object,root,uv){
  let o=object;while(o&&o!==root){if(o.userData.control)return o.userData.control;
   const key={animatedParkingBrake:'parkingBrake',ignitionKey:'engine',animatedGearLever:'gear'}[o.userData.type];if(key)return key;
   if(o.userData.type==='coachMediaTouchFace'&&uv)return touchKey(uv);o=o.parent;}return null;
 }
 function touchKey(uv){const x=uv.x*800,y=(1-uv.y)*480;if(x<22||x>788||y<80||y>407||(x-22)%260>246||(y-80)%172>155)return null;return ['headlights','doors','wipers','gear','parkingBrake','engine'][Math.floor((y-80)/172)*3+Math.floor((x-22)/260)];}
 function cabin(){
  const pose={x:3.70,y:2.12,z:-.54,yaw:0,pitch:-.03,fov:68};
  function jump(where){Object.assign(pose,({driver:{x:3.70,y:2.12,z:-.54,yaw:0,pitch:-.03},front:{x:2.70,y:2.40,z:0,yaw:Math.PI,pitch:0},middle:{x:0,y:2.40,z:0,yaw:Math.PI,pitch:0},rear:{x:-5.65,y:2.40,z:0,yaw:0,pitch:0}})[where]||{});return pose;}
  function look(dx,dy){pose.yaw-=dx*.004;pose.yaw=Math.atan2(Math.sin(pose.yaw),Math.cos(pose.yaw));pose.pitch=clamp(pose.pitch-dy*.004,-1.35,1.35);}
  function move(keys,dt){const f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),r=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),n=Math.hypot(f,r)||1,step=clamp(dt,0,.1)*(keys.ShiftLeft?2.4:1.3);
   pose.x=clamp(pose.x+(Math.cos(pose.yaw)*f-Math.sin(pose.yaw)*r)/n*step,-5.85,4.1);
   const bounds=pose.x>3.15?[-.67,.18]:pose.x< -5.2?[-.75,.75]:Math.abs(pose.x)<.34?[-.18,1.02]:[-.18,.18];
   pose.z=clamp(pose.z+(Math.sin(pose.yaw)*f+Math.cos(pose.yaw)*r)/n*step,...bounds);
   const t=clamp((3.8-pose.x)/.8);pose.y=2.12+.28*t;return pose;
  }
  function points(T){return {eye:new T.Vector3(pose.x,pose.y,pose.z),look:new T.Vector3(pose.x+Math.cos(pose.yaw)*Math.cos(pose.pitch),pose.y+Math.sin(pose.pitch),pose.z+Math.sin(pose.yaw)*Math.cos(pose.pitch))};}
  return {pose,jump,look,move,points};
 }
 function mix(s={}){
  const ignition=s.ignitionState??(s.engine?2:0),run=ignition===3?clamp((s.rpm||0)/580):s.engine?1:0;
  const rpm=clamp(s.rpm,0,2300),speed=Math.abs(s.speed||0),load=clamp(s.load),rough=clamp(s.rough),wet=clamp(s.wet),inside=!!s.inside;
  return {firing:rpm/20,engine:run*(.22+.30*load)*(inside?(.64+.26*clamp(s.rearProximity)):1),starter:ignition===1?.15:0,ignition,turbo:s.engine?load*clamp((rpm-650)/1500)*0.025:0,
   road:clamp(speed/27)*(.018+.045*rough+.025*wet),roadHz:180+rough*1300+wet*700,
   brake:clamp(s.brake)*clamp(speed/3)*0.045,retarder:clamp(s.retarder,0,5)/5*clamp(speed/8)*0.035,
   wind:clamp(speed/32)*0.025,gear:s.engine&&s.gear&&!s.shifting?clamp(speed/18)*(.006+.01*load):0,
   horn:s.horn?(horns.find(h=>h.id===s.hornStyle)||horns[0]).level:0,wet,load,rpm,speed};
 }
 // Authoritative driving state -> the same garage sound graph. No catalogue
 // voice selector and no second throttle/RPM simulation.
 function fromDrivingSnapshot(s={},view={}){
  const p=s.player||{},d=s.dash||{},v=s.drive||{},a=s.audio||{};
  return {rpm:d.rpm||0,speed:p.u||0,load:clamp(p.engineLoad),engine:v.engState===2,ignitionState:v.engState??0,acceleration:p.ax||0,throttle:clamp(s.input?.th),
   rough:clamp(a.rough??((p.surf||0)>=2?.7:.1)),wet:clamp(s.weather?.wetness??s.weather?.rain),
   brake:clamp(s.input?.br),retarder:clamp(v.retarder)*5,gear:d.gear??v.mode??0,shifting:v.shifting??(a.gG===0),
   parkingBrake:!!d.handbrake,doors:s.doors?.dr>0.01,
   driverDoor:s.doors?.dl>0.01,
   inside:!!view.inside,rearProximity:view.rearProximity||0,volume:1};
 }
 function suspension(){
  const pose={pitch:0,roll:0,heave:0},velocity={pitch:0,roll:0,heave:0};
  return {pose,update(dt,p={}){dt=clamp(dt,0,0.25);const goals={pitch:clamp((p.ax||0)*0.0034,-0.045,0.035)+(p.roadPitch||0),roll:clamp((p.yawRate||0)*(p.u||0)*0.0035,-0.055,0.055),heave:clamp(-(p.jolt||0)*0.0025,-0.04,0.04)};
   const n=Math.max(1,Math.ceil(dt*240)),h=dt/n;for(let i=0;i<n;i++)for(const key of Object.keys(pose)){const w=2*Math.PI*({pitch:1.35,roll:1.05,heave:1.55}[key]);velocity[key]+=(w*w*(goals[key]-pose[key])-2*0.86*w*velocity[key])*h;pose[key]+=velocity[key]*h;pose[key]=clamp(pose[key],-0.12,0.12);}return pose;
  }};
 }
 function create(providedContext){
  let ctx=providedContext||null,initialized=false,master,engineBus,sfxBus,musicBus,noiseBuffer,voices=[],turbo,road,wind,gear,brakes,retarder,starter,starterNoise,mechanical,fan,engineFilter,sample=null,sampleGain,horn=[],last=null,nextBeat=0,beat=0,musicWas=false,disposed=false;
  const eventCounts={},eventTimes={};let stopLatched=false;
  const live=new Set();let lastMix=mix(),scheduledNotes=0;
  function track(source,...nodes){live.add(source);source.onended=()=>{source.disconnect();nodes.forEach(n=>n.disconnect());live.delete(source);};return source;}
  function gain(parent,value=0){const g=ctx.createGain();g.gain.value=value;g.connect(parent);return g;}
  function osc(parent,type='sine'){const o=ctx.createOscillator(),g=gain(parent);o.type=type;o.connect(g);o.start();live.add(o);return {o,g};}
  function noise(parent){const o=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=gain(parent);o.buffer=noiseBuffer;o.loop=true;f.type='lowpass';o.connect(f).connect(g);o.start();live.add(o);return {o,f,g};}
  function init(){if(initialized)return;master=ctx.createGain();master.gain.value=0;const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-10;limiter.knee.value=12;limiter.ratio.value=8;limiter.attack.value=.004;limiter.release.value=.18;const ceiling=ctx.createWaveShaper(),curve=new Float32Array(4096);for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=.96*Math.tanh(x/.96);}ceiling.curve=curve;master.connect(limiter).connect(ceiling).connect(ctx.destination);
   engineBus=gain(master,1);sfxBus=gain(master,1);musicBus=gain(master,0);
   noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=noiseBuffer.getChannelData(0);let seed=231;for(let i=0;i<d.length;i++){seed=(1664525*seed+1013904223)>>>0;d[i]=(seed/2147483648-1)*0.6;}
   engineFilter=ctx.createBiquadFilter();engineFilter.type='lowpass';engineFilter.frequency.value=1500;engineFilter.Q.value=.65;engineFilter.connect(engineBus);
   // Six combustion pulses per 720-degree crank cycle, not a musical triangle.
   const real=new Float32Array(129),imag=new Float32Array(129),N=2048,pulses=new Float32Array(N);
   for(let i=0;i<N;i++){const cycle=i/N*6,k=Math.floor(cycle),t=cycle-k;const strength=[1,.94,1.03,.97,1.01,.95][k];pulses[i]=strength*(Math.exp(-t*19)-.38*Math.exp(-t*5)+.17*Math.exp(-t*9)*Math.sin(t*42));}
   for(let n=1;n<real.length;n++)for(let i=0;i<N;i++){real[n]+=pulses[i]*Math.cos(2*Math.PI*n*i/N)*2/N;imag[n]+=pulses[i]*Math.sin(2*Math.PI*n*i/N)*2/N;}
   const combustion=osc(engineFilter);combustion.o.setPeriodicWave(ctx.createPeriodicWave(real,imag));
   voices=[{...combustion,ratio:1/6,weight:.84},{...osc(engineFilter,'sine'),ratio:.5,weight:.16}];
   mechanical=noise(engineFilter);mechanical.f.type='bandpass';mechanical.f.Q.value=.7;fan=noise(engineFilter);sampleGain=gain(engineFilter);
   turbo=osc(engineBus);road=noise(engineBus);wind=noise(engineBus);gear=osc(engineBus);brakes=noise(engineBus);brakes.f.type='bandpass';brakes.f.frequency.value=1100;brakes.f.Q.value=.55;starter=osc(sfxBus,'sawtooth');starterNoise=noise(sfxBus);starterNoise.f.type='bandpass';starterNoise.f.frequency.value=950;retarder=osc(engineBus,'triangle');horn=[osc(sfxBus,'sawtooth'),osc(sfxBus,'sawtooth')];initialized=true;
  }
  async function unlock(){if(disposed)return false;try{if(!ctx){const C=root.AudioContext||root.webkitAudioContext;if(!C)return false;ctx=new C();}init();if(ctx.startRendering)return true;if(ctx.state==='suspended'&&ctx.resume)await ctx.resume();return ctx.state==='running'||ctx.state==='offline';}catch(_){return false;}}
  function note(hz,start,duration,level,bus=musicBus,type='sine'){
   if(live.size>110)return;const o=ctx.createOscillator(),g=gain(bus);o.type=type;o.frequency.value=hz;o.connect(g);g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(level,start+0.025);g.gain.exponentialRampToValueAtTime(0.0001,start+duration);track(o,g);o.start(start);o.stop(start+duration+0.05);scheduledNotes++;
  }
  function burst(level=0.06,duration=0.20,hz=1500,hold=0){if(!initialized||live.size>110)return;const o=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=gain(sfxBus);o.buffer=noiseBuffer;f.type='bandpass';f.frequency.value=hz;f.Q.value=0.7;o.connect(f).connect(g);const t=ctx.currentTime;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+0.012);if(hold>.012)g.gain.setValueAtTime(level,t+hold);g.gain.exponentialRampToValueAtTime(0.0001,t+duration);track(o,f,g);o.start();o.stop(t+duration+0.03);}
  function impact(strength=0.5){if(!initialized)return;const i=clamp(strength);burst(i*0.18,0.24,350);note(58,ctx.currentTime,0.28,i*0.10,sfxBus,'triangle');}
  function update(s={},options={}){
   lastMix=mix(s);if(!initialized||disposed){last={...s};return lastMix;}
   const active=options.active!==false&&!root.document?.hidden,enabled=active&&options.effects!==false&&!s.mute,now=ctx.currentTime;
   master.gain.setTargetAtTime(active&&!s.mute?clamp(s.volume??0.8)*1.35:0,now,0.06);
   engineBus.gain.setTargetAtTime(enabled?1:0,now,0.06);sfxBus.gain.setTargetAtTime(enabled?1:0,now,0.03);
   for(const v of voices){v.o.frequency.setTargetAtTime(Math.max(1,lastMix.firing*v.ratio),now,0.045);v.g.gain.setTargetAtTime((sample?0:lastMix.engine*v.weight),now,0.06);}
   engineFilter.frequency.setTargetAtTime(s.inside?650+650*clamp(s.rearProximity)+lastMix.load*350:1500+lastMix.load*1100,now,.15);
   mechanical.f.frequency.setTargetAtTime(550+lastMix.rpm*.35,now,.08);mechanical.g.gain.setTargetAtTime(sample?0:lastMix.engine*(.13+.17*lastMix.load),now,.05);
   fan.f.frequency.setTargetAtTime(160+lastMix.rpm*.13,now,.15);fan.g.gain.setTargetAtTime(sample?0:lastMix.engine*.15,now,.12);
   if(sample){sample.source.playbackRate.setTargetAtTime(clamp(lastMix.rpm/sample.rpm,.35,3),now,.08);sampleGain.gain.setTargetAtTime(s.engine?lastMix.engine*.85:0,now,.08);}
   turbo.o.frequency.setTargetAtTime(1050+lastMix.rpm*0.8,now,0.10);turbo.g.gain.setTargetAtTime(lastMix.turbo,now,0.12);
   road.f.frequency.setTargetAtTime(lastMix.roadHz,now,0.10);road.g.gain.setTargetAtTime(lastMix.road,now,0.10);
   wind.f.frequency.setTargetAtTime(600+lastMix.speed*35,now,.15);wind.g.gain.setTargetAtTime(lastMix.wind*(s.inside?.4:1),now,.15);
   gear.o.frequency.setTargetAtTime(180+lastMix.speed*22,now,.08);gear.g.gain.setTargetAtTime(lastMix.gear,now,.1);
   starter.o.frequency.setTargetAtTime(85+Math.max(0,lastMix.rpm)*.24,now,.035);const compression=.6+.4*Math.sin(now*Math.PI*20);starter.g.gain.setTargetAtTime(lastMix.starter*.48*compression,now,.012);starterNoise.g.gain.setTargetAtTime(lastMix.starter*.8*compression,now,.012);
   brakes.f.frequency.setTargetAtTime(550+lastMix.speed*35,now,.06);
   brakes.g.gain.setTargetAtTime(lastMix.brake,now,0.06);retarder.o.frequency.setTargetAtTime(260+lastMix.speed*18,now,0.08);retarder.g.gain.setTargetAtTime(lastMix.retarder,now,0.1);
   const hp=horns.find(h=>h.id===s.hornStyle)||horns[0];horn.forEach((v,i)=>{if(v.o.type!==hp.type)v.o.type=hp.type;v.o.frequency.setTargetAtTime(hp.hz[i],now,.02);v.g.gain.setTargetAtTime(lastMix.horn/2,now,hp.id==='air'?.045:.012);});
   if(last&&enabled){
    const before=last.ignitionState??(last.engine?2:0),after=lastMix.ignition;
    if(after!==before){if(after===1)event('engine_crank');else if(after===2&&(before===1||before===0))event('engine_start_catch');else if(after===3||after===0&&before===2)event('engine_stop');}
    if(lastMix.speed>.6)stopLatched=false;
    if(!stopLatched&&Math.abs(last.speed||0)>.12&&lastMix.speed<=.12&&(s.brake||0)>.15){event('brake_stop');stopLatched=true;}
    if((last.brake||0)>.15&&(s.brake||0)<.1)event('air_brake_release');
   }
   if(last&&enabled&&!options.externalEvents){if(s.gear!==last.gear)burst(0.035,0.08,600);
    if(s.parkingBrake!==last.parkingBrake)burst(0.07,0.32,1250);if(s.doors!==last.doors||s.driverDoor!==last.driverDoor)burst(0.05,0.35,1800);
    if((s.brake||0)>(last.brake||0)+0.15)burst(0.045,0.14,1900);
    if((last.load||0)-(s.load||0)>0.3&&lastMix.rpm>1000)burst(0.025,0.18,1100);if(s.announcement&&!last.announcement){note(659,now,0.35,0.04,sfxBus);note(523,now+0.3,0.4,0.04,sfxBus);}
   }
   const music=active&&!!options.music&&!s.mute;musicBus.gain.setTargetAtTime(music?(s.horn||s.announcement?0.20:0.7):0,now,0.12);
   if(music){if(!musicWas||nextBeat<now-0.25){nextBeat=now+0.04;beat=0;}const chords=[[50,57,62,65],[46,53,58,62],[48,53,57,60],[48,55,60,64]];
    while(nextBeat<now+0.18){const chord=chords[Math.floor(beat/8)%4],step=beat%8,midi=chord[[0,1,2,3,2,1,3,1][step]]+12;note(440*Math.pow(2,(midi-69)/12),nextBeat,0.75,0.028);
     if(step===0||step===4)note(440*Math.pow(2,(chord[0]-12-69)/12),nextBeat,1.1,0.035,musicBus,'triangle');
     if(step===0)for(const n of chord)note(440*Math.pow(2,(n-69)/12),nextBeat,2.7,0.009);nextBeat+=60/84/2;beat++;}
   }musicWas=music;last={...s};return lastMix;
  }
  // Original procedural starter/catch/shutdown transients: mechanical
  // compression, combustion and run-down, not pitched notification notes.
  function engineTransient(kind,level){
   const seconds=kind==='catch'?.65:kind==='shutdown'?.55:.18,N=Math.ceil(ctx.sampleRate*seconds),buffer=ctx.createBuffer(1,N,ctx.sampleRate),data=buffer.getChannelData(0);let phase=0,seed=743;
   for(let i=0;i<N;i++){const t=i/ctx.sampleRate,q=t/seconds,rpm=kind==='catch'?280+620*(1-Math.exp(-t*13)):kind==='shutdown'?580*(1-q):180;phase+=rpm/20/ctx.sampleRate;const cycle=phase%1,pulse=Math.exp(-cycle*22)-.24*Math.exp(-cycle*4);seed=(1664525*seed+1013904223)>>>0;const n=seed/2147483648-1,envelope=Math.min(1,t/.014)*Math.pow(1-q,kind==='catch'?.55:1.2);data[i]=level*envelope*(pulse*.75+n*(kind==='crank'?.45:.16));}
   const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();source.buffer=buffer;filter.type='lowpass';filter.frequency.value=kind==='crank'?1800:1200;source.connect(filter).connect(sfxBus);track(source,filter);source.start();
  }
  function event(name,intensity=1){
   if(!initialized||disposed||root.document?.hidden)return;
   const i=clamp(intensity),now=ctx.currentTime;
   const category=name==='engine_start'||name==='engine_start_catch'?'catch':name==='engine_stop'?'shutdown':name==='engine_crank'?'crank':name==='brake_stop'?'brake_stop':name.includes('brake')||name.includes('air')?'air_release':name;
   if(eventTimes[category]!=null&&now-eventTimes[category]<.18)return;eventTimes[category]=now;eventCounts[category]=(eventCounts[category]||0)+1;
   if(category==='catch'||category==='shutdown'||category==='crank')engineTransient(category,.65*i);
   else if(category==='brake_stop'){burst(.38*i,.55,1100,.12);burst(.10*i,.20,160);}
   else if(category==='air_release')burst(.38*i,.60,1550,.12);
   else if(name==='impact'||name==='collision'||name==='suspension_thump'||name==='vehicle_hit'||name==='pothole_thud'||name==='tree_hit')impact(i);
   else if(name.includes('shift'))burst(.055*i,.08,600);
   else if(name.includes('door'))burst(.08*i,.35,1800);
   else if(name==='thunder'){burst(.12*i,1.2,90);note(38,now,1.5,.07*i,sfxBus,'triangle');}
  }
  async function loadEngineRecording(bytes,rpm=600){if(bytes.byteLength>24*1024*1024)throw Error('Choose an engine recording under 24 MB');if(!await unlock())throw Error('Audio unavailable');const decoded=await ctx.decodeAudioData(bytes.slice(0));if(decoded.duration<1||decoded.duration>120)throw Error('Use a steady engine clip between 1 and 120 seconds');clearEngineRecording();const source=ctx.createBufferSource();const fade=Math.min(Math.floor(decoded.sampleRate*.04),Math.floor(decoded.length/8)),loop=ctx.createBuffer(decoded.numberOfChannels,decoded.length-fade,decoded.sampleRate);
   for(let ch=0;ch<decoded.numberOfChannels;ch++){const input=decoded.getChannelData(ch),out=loop.getChannelData(ch);out.set(input.subarray(fade));for(let i=0;i<fade;i++){const t=i/fade;out[out.length-fade+i]=input[input.length-fade+i]*(1-t)+input[i]*t;}}
   source.buffer=loop;source.loop=true;source.connect(sampleGain);source.start();live.add(source);sample={source,rpm:clamp(Number(rpm),400,2200)};return true;}
  function clearEngineRecording(){if(sample){sample.source.stop();sample.source.disconnect();live.delete(sample.source);sample=null;}if(sampleGain)sampleGain.gain.value=0;}
  return {unlock,update,impact,event,loadEngineRecording,clearEngineRecording,pause(){if(initialized){master.gain.setTargetAtTime(0,ctx.currentTime,0.02);musicWas=false;}},dispose(){disposed=true;if(initialized){master.gain.value=0;for(const o of live){try{o.stop();}catch(_){}o.disconnect();}live.clear();if(!providedContext)ctx.close?.();}},get context(){return ctx;},get debug(){return {initialized,engineSource:sample?'local recording':'six-cylinder combustion synthesis',liveNodes:live.size,scheduledNotes,events:{...eventCounts},music:musicWas,mix:{...lastMix}};}};
 }
 const api={horns,cabin,controlKey,touchKey,pedals,vehiclePedals:slug=>profiles[slug]||null,fromDrivingSnapshot,mix,slew,suspension,create};root.AuraCoachSystems=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
