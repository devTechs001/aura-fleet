/* Original OM470-style synthesis, instrumental showcase score and coach response.
 * No recorded/OEM audio, downloads or autoplay. Physics inputs remain authoritative. */
(function(root){
 'use strict';
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0));
 // Progressive pull-away demand only; prompt lift-off and service braking are retained.
 const pedals=Object.freeze({thUp:3,thDown:16,brUp:12,brDown:20,hardBrake:0.5,brakeLight:0.08});
 // Gearbox mesh teeth proxy per gear (GMF = teeth * inputRpm / 60): whine
 // pitch is distinct per gear ratio and exact in rpm (research ledger §4).
 const MESH_TEETH=Object.freeze([19,22,25,29,33,38,43,48,52]);
 // Measured bus resonance bands, Hz (docs/research/engine_firing_frequency.md
 // §2): idle/order resonance 35; 3rd order 45/55; 4th/4.5th 80; 6th 118/130.
 const RESONANCE_BANDS=Object.freeze([35,45,55,80,118,130]);
 const profiles=Object.freeze({mercedes_tourismo:pedals,man_lions_coach:Object.freeze({thUp:2.6,thDown:4.5,brUp:4.1,brDown:6,hardBrake:.55,brakeLight:.07}),scania_touring:Object.freeze({thUp:3,thDown:5,brUp:4.6,brDown:6.5,hardBrake:.55,brakeLight:.06})});
 function slew(value,target,up,down,dt){return value+clamp(target-value,-down*clamp(dt,0,0.25),up*clamp(dt,0,0.25));}
 // Frequency references: HELLA commercial-vehicle catalogue, Europe 2023
 // (verified: S92 335/435, TE30 410/510, CA30 370, CA32 370/415, CA34
 // 300/350, DL50 310/380, S92E 300/400 Hz; 110-122 dB(A) @2 m).
 const horns=Object.freeze([
  Object.freeze({id:'air',label:'CA34-style air trumpets · 300 / 350 Hz',hz:[300,350],type:'sawtooth',level:.23}),
  Object.freeze({id:'disc',label:'S92-style disc pair · 335 / 435 Hz',hz:[335,435],type:'square',level:.18}),
  Object.freeze({id:'trumpet',label:'TE30-style electric trumpets · 410 / 510 Hz',hz:[410,510],type:'sawtooth',level:.20}),
  Object.freeze({id:'low',label:'CA30-style low air trumpet · 370 Hz',hz:[370,370],type:'triangle',level:.26}),
  Object.freeze({id:'s130',label:'S130-style disc set · 280 / 380 Hz',hz:[280,380],type:'square',level:.19}),
  Object.freeze({id:'dl50',label:'DL50-style disc set · 310 / 380 Hz',hz:[310,380],type:'square',level:.19}),
  Object.freeze({id:'ca32',label:'CA32-style twin air · 370 / 415 Hz',hz:[370,415],type:'sawtooth',level:.24}),
  Object.freeze({id:'s92e',label:'S92E electronic pair · 300 / 400 Hz',hz:[300,400],type:'triangle',level:.17})
 ]);
 // Sound research (sound engine v4) - verified ranges used by the synthesis:
 //  * Engine orders (NVH): firing = rpm/60*cyl/2 (4-stroke). Inline-six is
 //    dominated by the 3rd/6th/9th orders and cancels 1st/2nd; inline-four
 //    carries a strong 2nd order (= firing) plus 1st-order imbalance; a
 //    crossplane V8 alternates bank firings and burbles at half-order; half
 //    orders (2.5x/3.5x firing) add exhaust throat. Firing harmonics build
 //    the timbre; injector clatter sits 500-2000 Hz; turbo whistle 2-6 kHz.
 //  * Brakes: judder 10-100 Hz, creep groan 15-500 Hz (stick-slip near
 //    standstill), moan ~100 Hz, squeal 1-5 kHz, squeak >5 kHz.
 //  * Door close: impact burst 500 Hz-10 kHz in the first ~100 ms + body/
 //    cavity mode 30-40 Hz, door panel mode 60-70 Hz, ~100 Hz decay; the
 //    1720-3150 Hz band correlates NEGATIVELY with quality (good slams roll
 //    it off); whole event ~0.5 s. Door open = latch claw/striker click.
 //  * Pneumatics: quick-release valve hiss ~100-500 Hz core ("psshh",
 //    0.2-1 s), AMT/clutch-servo vent hiss on every shift, air-suspension
 //    dump valves hiss on ride-height changes, governor purges softly.
 //  * Tyre/road: multi-coincidence peak 700-1300 Hz (air pumping 1-3 kHz,
 //    horn effect 600-2000 Hz); rough surfaces shift energy down to
 //    200-1000 Hz snap-out impacts + 20-500 Hz megatexture thumps
 //    (off-road/gravel).
 const layouts=Object.freeze({
  i4:Object.freeze({pattern:[1,.97,1.03,.99],bank:0,half:.04,label:'inline four'}),
  i6:Object.freeze({pattern:[1,.985,1.015,.995,1.01,.99],bank:0,half:.05,label:'inline six'}),
  v8cross:Object.freeze({pattern:[1,.96,1.02,.98],bank:.11,half:.10,label:'crossplane V8'}),
  v8flat:Object.freeze({pattern:[1,.99,1.01,.995],bank:.03,half:.03,label:'flat-plane V8'}),
  v12:Object.freeze({pattern:[1,.995,1.005],bank:.015,half:.02,label:'vee twelve'}),
 i5:Object.freeze({pattern:[1,.985,1.015,.99,1.01],bank:0,half:.045,label:'inline five'})
 });
 // Per-vehicle engine identities (sound engine v3): each model gets its own
 // firing pattern, combustion pulse train, rumble, clatter and strength. The
 // patterns follow the real configuration (inline-six smoothness, V8
 // crossplane rumble, small four-pot clatter), not recorded OEM audio.
 const engineVoices=Object.freeze({
  om470_i6:    Object.freeze({cyl:6,layout:'i6',sub:0,   tone:1.00,level:.84,clatter:.15,boost:1.0,label:'OM470-style inline six'}),
  garage_om470:Object.freeze({cyl:6,layout:'i6',sub:0,   tone:.98, level:.85,clatter:.16,boost:1.0,label:'garage OM470 inline six'}),
  man_d26:     Object.freeze({cyl:6,layout:'i6',sub:0,   tone:.93, level:.80,clatter:.19,boost:.9, label:'D26-style inline six'}),
  volvo_d11:   Object.freeze({cyl:6,layout:'i6',sub:0,   tone:1.10,level:.82,clatter:.13,boost:1.1,label:'D11-style inline six'}),
  scania_dc13: Object.freeze({cyl:6,layout:'i6',sub:0,   tone:.95, level:.86,clatter:.14,boost:1.0,label:'DC13-style inline six'}),
  scania_dc09: Object.freeze({cyl:5,layout:'i5',sub:.02, tone:.97, level:.83,clatter:.16,boost:.9, label:'DC09 five-cylinder'}),
  scania_v8:   Object.freeze({cyl:8,layout:'v8cross',sub:.20,tone:.86,level:.95,clatter:.11,boost:.8,crossplane:true,label:'V8 crossplane diesel'}),
  isuzu_di:    Object.freeze({cyl:4,layout:'i4',sub:.06, tone:1.30,level:.70,clatter:.24,boost:.6, label:'small DI four-cylinder'}),
  vintage_om352:Object.freeze({cyl:6,layout:'i6',sub:.03, tone:1.14,level:.75,clatter:.28,boost:.5, label:'vintage mechanical diesel'}),
  amg_m177_v8: Object.freeze({cyl:8,layout:'v8cross',sub:.13,tone:1.60,level:.98,clatter:.08,boost:1.2,crossplane:true,label:'high-performance V8'}),
  mb_m256_i6:  Object.freeze({cyl:6,layout:'i6',sub:0,   tone:1.25,level:.80,clatter:.07,boost:1.3,label:'smooth turbo inline six'}),
  cummins_isl: Object.freeze({cyl:6,layout:'i6',sub:0,   tone:1.08,level:.88,clatter:.17,boost:1.0,label:'ISL-style inline six'})
 });
 function voiceFor(s={}){if(s.voice&&engineVoices[s.voice])return engineVoices[s.voice];
  // Unknown identity: read the configuration hint out of the id, else fall
  // back to the served cylinder count.
  const id=String(s.voice||'');
  const hinted=/v8/i.test(id)?8:/i4|_di|di_/i.test(id)?4:/i5|dc09/i.test(id)?5:/i6|_i6/i.test(id)?6:0;
  const cyl=Math.max(2,Math.min(12,Math.round(hinted||Number(s.cyl)||6)));
  return Object.freeze({cyl,sub:cyl>=8?.10:0,tone:1,level:.82,clatter:.16,boost:.9,crossplane:cyl>=8,generic:true});}
 // One 720-degree crank cycle as a periodic wave: `cyl` combustion pulses
 // shaped by the layout's firing pattern (even-fire inline smoothness vs
 // crossplane bank unevenness), bank-level half-order modulation, sharp
 // pressure rise + blowdown tail. Per NVH order analysis: the wave's n-th
 // harmonic = engine order n/2, so firing harmonics (n = cyl, 2cyl, ...)
 // carry the timbre and n = cyl/2 is the half-order bank burble.
 function buildCombustionWave(ctx,voice){
  const cyl=voice.cyl,layout=layouts[voice.layout]||layouts.i6,
        real=new Float32Array(129),imag=new Float32Array(129),N=2048,pulses=new Float32Array(N);
  for(let i=0;i<N;i++){const cycle=i/N*cyl,k=Math.floor(cyl*(i/N))%cyl,t=cycle-Math.floor(cycle);
   const bank=1+layout.bank*((k>>1)%2?1:-1),half=1+layout.half*Math.sin(Math.PI*(k%cyl)/cyl*2);
   const jitter=layout.pattern[k%layout.pattern.length]*bank*half;
   pulses[i]=jitter*(Math.exp(-t*19)-.38*Math.exp(-t*5)+.17*Math.exp(-t*9)*Math.sin(t*42));}
  for(let n=1;n<real.length;n++)for(let i=0;i<N;i++){real[n]+=pulses[i]*Math.cos(2*Math.PI*n*i/N)*2/N;imag[n]+=pulses[i]*Math.sin(2*Math.PI*n*i/N)*2/N;}
  return ctx.createPeriodicWave(real,imag);
 }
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
  const voice=voiceFor(s);
  // Firing rate: prefer the sim's cylinder-aware figure; fall back to the
  // voice's own 4-stroke rate (cyl/2 firings per revolution).
  const firing=(s.fire>0?s.fire:rpm/60*voice.cyl*0.5)||0;
  // Overrun: throttle closed with the engine spinning (engine braking /
  // downhill) - the diesel rattle layer real trucks make on deceleration.
  const throttle=clamp(s.throttle),overrunBase=run*clamp((rpm-750)/900)*(1-throttle)*clamp(speed/6),overrun=overrunBase*voice.clatter*2.2;
  // Compression-release (Jake)/exhaust-brake rapping: one vent per cylinder
  // per 2 revs = firing-rate AM; effective band 1200-2100 rpm.
  const jake=overrunBase*clamp((rpm-1000)/700)*(1-clamp((rpm-2150)/250))*1.15;
  // Idle: firing fundamental meets the ~35 Hz body band at 600-700 rpm.
  const idleRes=run*clamp((820-rpm)/260)*(1-throttle);
  // Unloaded-gear rattle (200-2000 Hz backlash) while the clutch is open -
  // through the shift AND after it, until torque re-engages.
  const rattle=run*clamp((rpm-350)/700)*((s.shifting||!s.gear)?1:0)*.55;
  // Per-gear transmission mesh whine: distinct pitch per gear.
  const gearIdx=Math.min(MESH_TEETH.length,Math.max(1,Math.abs(Math.round(s.gear||0))))-1;
  const gearHz=s.engine&&!s.shifting&&s.gear?MESH_TEETH[gearIdx]*rpm/60:0;
  // Off-road: rough surfaces shift tyre energy down (200-1000 Hz snap-out +
  // 20-500 Hz megatexture thumps) with gravel crackle on top.
  const offroad=clamp((rough-.28)/.72)*clamp(speed/9)*(.05+.09*rough);
  // Brake friction families: creep groan (15-500 Hz stick-slip, near
  // standstill at light pressure) and occasional high-speed squeal (1-5 kHz).
  const brakeN=clamp(s.brake);
  const groan=brakeN*clamp((2.6-speed)/2.6)*clamp(speed/.35)*.09;
  const squeal=brakeN*clamp((speed-7)/12)*(.006+.01*rough);
  return {firing,engine:run*(.22+.30*load)*voice.level*(inside?(.64+.26*clamp(s.rearProximity)):1),starter:ignition===1?.15:0,ignition,turbo:s.engine?load*clamp((rpm-650)/1500)*0.025*(voice.boost||1):0,
   road:clamp(speed/27)*(.018+.045*rough+.025*wet),roadHz:180+rough*1300+wet*700,
   brake:clamp(s.brake)*clamp(speed/3)*0.045,retarder:clamp(s.retarder,0,5)/5*clamp(speed/8)*0.035,
   wind:clamp(speed/32)*0.025,gear:s.engine&&s.gear&&!s.shifting?clamp(speed/18)*(.006+.01*load):0,
   overrun,jake,idleRes,rattle,gearHz,offroad,groan,squeal,voice,voiceId:s.voice||null,horn:s.horn?(horns.find(h=>h.id===s.hornStyle)||horns[0]).level:0,wet,load,rpm,speed};
 }
 // Authoritative driving state -> the same garage sound graph. No catalogue
 // voice selector and no second throttle/RPM simulation.
 function fromDrivingSnapshot(s={},view={}){
  const p=s.player||{},d=s.dash||{},v=s.drive||{},a=s.audio||{};
  return {rpm:d.rpm||0,speed:p.u||0,load:clamp(p.engineLoad??a.load),engine:v.engState===2,ignitionState:v.engState??0,acceleration:p.ax||0,throttle:clamp(s.input?.th),
   fire:a.fire||p.firingHz||0,voice:a.voice||null,cyl:a.cyl||0,
   rough:clamp(a.rough??((p.surf||0)>=2?.7:.1)),wet:clamp(s.weather?.wetness??s.weather?.rain),
   brake:clamp(s.input?.br),retarder:clamp(v.retarder)*5,gear:d.gear??v.mode??0,shifting:v.shifting??(a.gG===0),
   parkingBrake:!!d.handbrake,doors:s.doors?.dr>0.01,
   driverDoor:s.doors?.dl>0.01,
   inside:!!view.inside,rearProximity:view.rearProximity||0,volume:1};
 }
 // Inertial chase rig (physics, not scripting): a second-order spring pulls
 // the camera toward an anchor behind the vehicle. Under-damped enough to
 // boom and settle like a real camera jib; heading is its own spring so
 // corner exit keeps the rig trailing through the turn. No exponential
 // lerp: response is velocity-continuous and converges for any dt.
 function chaseRig(){
  const state={x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,yawV:0,fov:62};
  function reset(p={}){state.x=+p.x||0;state.y=+p.y||0;state.z=+p.z||0;state.vx=state.vy=state.vz=0;
   state.yaw=+p.yaw||0;state.yawV=0;state.fov=Number.isFinite(p.fov)?p.fov:62;return state;}
  function update(dt,anchor={},opts={}){
   const h=clamp(dt,0,0.25)/Math.max(1,Math.ceil(clamp(dt,0,0.25)*240));
   const w=clamp(opts.stiffness??3.1,0.2,12),zeta=clamp(opts.damping??0.85,0.15,1.25);
   const steps=Math.max(1,Math.ceil(clamp(dt,0,0.25)*240));
   for(let k=0;k<steps;k++){
    state.vx+=(w*w*((anchor.x||0)-state.x)-2*zeta*w*state.vx)*h;
    state.vy+=(w*w*((anchor.y||0)-state.y)-2*zeta*w*state.vy)*h;
    state.vz+=(w*w*((anchor.z||0)-state.z)-2*zeta*w*state.vz)*h;
    state.x+=state.vx*h;state.y+=state.vy*h;state.z+=state.vz*h;
    const dy=Math.atan2(Math.sin((anchor.yaw||0)-state.yaw),Math.cos((anchor.yaw||0)-state.yaw));
    state.yawV+=(w*w*dy-2*zeta*w*state.yawV)*h;state.yaw+=state.yawV*h;
   }
   const fovGoal=Number.isFinite(opts.fov)?opts.fov:62;
   state.fov+=(fovGoal-state.fov)*(1-Math.exp(-2.4*Math.max(dt,0)));
   return state;
  }
  return {state,update,reset};
 }
 function suspension(){
  const pose={pitch:0,roll:0,heave:0},velocity={pitch:0,roll:0,heave:0};
  return {pose,update(dt,p={}){dt=clamp(dt,0,0.25);const goals={pitch:clamp((p.ax||0)*0.0034,-0.045,0.035)+(p.roadPitch||0),roll:clamp((p.yawRate||0)*(p.u||0)*0.0035,-0.055,0.055),heave:clamp(-(p.jolt||0)*0.0025,-0.04,0.04)};
   const n=Math.max(1,Math.ceil(dt*240)),h=dt/n;for(let i=0;i<n;i++)for(const key of Object.keys(pose)){const w=2*Math.PI*({pitch:1.10,roll:.90,heave:1.25}[key]);velocity[key]+=(w*w*(goals[key]-pose[key])-2*0.94*w*velocity[key])*h;pose[key]+=velocity[key]*h;pose[key]=clamp(pose[key],-0.12,0.12);}return pose;
  }};
 }
 function create(providedContext){
  let ctx=providedContext||null,initialized=false,master,engineBus,sfxBus,musicBus,noiseBuffer,voices=[],turbo,road,wind,gear,brakes,retarder,starter,starterNoise,mechanical,fan,engineFilter,overrun,rapping,rappingG,rattle,resonanceBank,gravel,gravelHi,groan,squeal,currentVoiceKey=null,sample=null,sampleGain,horn=[],last=null,nextBeat=0,beat=0,musicWas=false,disposed=false,starterTail=0,coolTimers=[],dtSafe=1/60;
  const eventCounts={},eventTimes={};let stopLatched=false;
  const live=new Set();let lastMix=mix(),scheduledNotes=0;
  function track(source,...nodes){live.add(source);source.onended=()=>{source.disconnect();nodes.forEach(n=>n.disconnect());live.delete(source);};return source;}
  function gain(parent,value=0){const g=ctx.createGain();g.gain.value=value;g.connect(parent);return g;}
  function osc(parent,type='sine'){const o=ctx.createOscillator(),g=gain(parent);o.type=type;o.connect(g);o.start();live.add(o);return {o,g};}
  function noise(parent){const o=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=gain(parent);o.buffer=noiseBuffer;o.loop=true;f.type='lowpass';o.connect(f).connect(g);o.start();live.add(o);return {o,f,g};}
  function init(){if(initialized)return;master=ctx.createGain();master.gain.value=0;const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-10;limiter.knee.value=12;limiter.ratio.value=8;limiter.attack.value=.004;limiter.release.value=.18;const ceiling=ctx.createWaveShaper(),curve=new Float32Array(4096);for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=.96*Math.tanh(x/.96);}ceiling.curve=curve;master.connect(limiter).connect(ceiling).connect(ctx.destination);
   engineBus=gain(master,1);sfxBus=gain(master,1);musicBus=gain(master,0);
   noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=noiseBuffer.getChannelData(0);let seed=231;for(let i=0;i<d.length;i++){seed=(1664525*seed+1013904223)>>>0;d[i]=(seed/2147483648-1)*0.6;}
   engineFilter=ctx.createBiquadFilter();engineFilter.type='lowpass';engineFilter.frequency.value=1500;engineFilter.Q.value=.65;
   // Measured bus resonance bands as peaking filters on the engine path: the
   // order lines excite them exactly where the bus study measured peaks.
   resonanceBank=RESONANCE_BANDS.map((hz,i)=>{const r=ctx.createBiquadFilter();r.type='peaking';r.frequency.value=hz;r.Q.value=i===0?3.2:5.5;r.gain.value=i===0?9:7;return r;});
   let chain=engineFilter;for(const r of resonanceBank)chain=chain.connect(r);chain.connect(engineBus);
   // Combustion pulse train per 720-degree crank cycle, rebuilt per vehicle
   // voice (setEngineVoice): real firing patterns, not a musical triangle.
   const combustion=osc(engineFilter);
   voices=[{...combustion,ratio:1/6,weight:.84},{...osc(engineFilter,'triangle'),ratio:.5,weight:0}];
   mechanical=noise(engineFilter);mechanical.f.type='bandpass';mechanical.f.Q.value=.7;fan=noise(engineFilter);sampleGain=gain(engineFilter);
   turbo=osc(engineBus);road=noise(engineBus);wind=noise(engineBus);gear=osc(engineBus);brakes=noise(engineBus);brakes.f.type='bandpass';brakes.f.frequency.value=1100;brakes.f.Q.value=.55;
   overrun=noise(engineBus);overrun.f.type='bandpass';overrun.f.frequency.value=380;overrun.f.Q.value=1.1;
   // Jake rapping: the overrun layer amplitude-modulated at the firing rate.
   rapping=ctx.createOscillator();rappingG=ctx.createGain();rappingG.gain.value=0;rapping.frequency.value=30;rapping.connect(rappingG);rappingG.connect(overrun.g.gain);rapping.start();live.add(rapping);
   // Unloaded-gear rattle band (backlash impacts, 200-2000 Hz family).
   rattle=noise(engineBus);rattle.f.type='bandpass';rattle.f.frequency.value=760;rattle.f.Q.value=.42;
   // Off-road layers: snap-out tread impacts (200-1000 Hz) + gravel crackle
   // air-pumping (1-3 kHz); creep groan (15-500 Hz) and squeal (1-5 kHz).
   gravel=noise(engineBus);gravel.f.type='bandpass';gravel.f.frequency.value=560;gravel.f.Q.value=.55;
   gravelHi=noise(engineBus);gravelHi.f.type='bandpass';gravelHi.f.frequency.value=2200;gravelHi.f.Q.value=.8;
   groan=noise(engineBus);groan.f.type='bandpass';groan.f.frequency.value=170;groan.f.Q.value=1.2;
   squeal=noise(engineBus);squeal.f.type='bandpass';squeal.f.frequency.value=2800;squeal.f.Q.value=2.6;
   starter=osc(sfxBus,'sawtooth');starterNoise=noise(sfxBus);starterNoise.f.type='bandpass';starterNoise.f.frequency.value=950;retarder=osc(engineBus,'triangle');horn=[osc(sfxBus,'sawtooth'),osc(sfxBus,'sawtooth')];
   initialized=true;applyVoice(null);
  }
  // (Re)build the combustion wave + bookkeeping for one engine identity.
  function applyVoice(profile){
   const v=profile||voiceFor({});
   currentVoiceKey=profileKey(profile);
   if(initialized){
    voices[0].o.setPeriodicWave(buildCombustionWave(ctx,v));
    voices[0].ratio=1/Math.max(2,v.cyl);
    voices[1].weight=v.sub||0;
   }
   return v;
  }
  function profileKey(profile){return profile?(profile.label||profile.cyl):'auto';}
  async function unlock(){if(disposed)return false;try{if(!ctx){const C=root.AudioContext||root.webkitAudioContext;if(!C)return false;ctx=new C();}init();if(ctx.startRendering)return true;if(ctx.state==='suspended'&&ctx.resume)await ctx.resume();return ctx.state==='running'||ctx.state==='offline';}catch(_){return false;}}
  function note(hz,start,duration,level,bus=musicBus,type='sine'){
   if(live.size>110)return;const o=ctx.createOscillator(),g=gain(bus);o.type=type;o.frequency.value=hz;o.connect(g);g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(level,start+0.025);g.gain.exponentialRampToValueAtTime(0.0001,start+duration);track(o,g);o.start(start);o.stop(start+duration+0.05);scheduledNotes++;
  }
  function burst(level=0.06,duration=0.20,hz=1500,hold=0){if(!initialized||live.size>110)return;const o=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=gain(sfxBus);o.buffer=noiseBuffer;f.type='bandpass';f.frequency.value=hz;f.Q.value=0.7;o.connect(f).connect(g);const t=ctx.currentTime;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+0.012);if(hold>.012)g.gain.setValueAtTime(level,t+hold);g.gain.exponentialRampToValueAtTime(0.0001,t+duration);track(o,f,g);o.start();o.stop(t+duration+0.03);}
  function impact(strength=0.5){if(!initialized)return;const i=clamp(strength);
   // Body impact: 30-120 Hz boom + 300-1200 Hz structural clatter; heavier
   // hits add a panel ring. Scales with closing speed.
   burst(i*0.16,0.30,520);note(42+i*22,ctx.currentTime,0.34,i*0.13,sfxBus,'triangle');
   burst(i*0.07,0.18,1150);if(i>0.55)note(150,ctx.currentTime+0.02,0.22,i*0.05,sfxBus,'square');
  }
  function click(level=0.02,hz=3500){ // tactile switch: ~10-20 ms, 2-5 kHz
   if(!initialized||live.size>110)return;burst(level,0.022,hz);
  }
  function hiss(level=0.1,duration=0.35,hz=320){ // pneumatic valve exhaust
   if(!initialized||live.size>110)return;burst(level,duration,hz,duration*0.45);
  }
  function update(s={},options={}){
   lastMix=mix(s);dtSafe=Math.max(0,Math.min(.25,options.dt||1/60));if(!initialized||disposed){last={...s};return lastMix;}
   const voice=lastMix.voice;
   if(profileKey(voice)!==currentVoiceKey)applyVoice(voice);
   const active=options.active!==false&&!root.document?.hidden,enabled=active&&options.effects!==false&&!s.mute,now=ctx.currentTime;
   master.gain.setTargetAtTime(active&&!s.mute?clamp(s.volume??0.8)*1.35:0,now,0.06);
   engineBus.gain.setTargetAtTime(enabled?1:0,now,0.06);sfxBus.gain.setTargetAtTime(enabled?1:0,now,0.03);
   for(const v of voices){v.o.frequency.setTargetAtTime(Math.max(1,lastMix.firing*v.ratio),now,0.045);v.g.gain.setTargetAtTime((sample?0:lastMix.engine*v.weight),now,0.06);}
   engineFilter.frequency.setTargetAtTime((s.inside?650+650*clamp(s.rearProximity)+lastMix.load*350:1500+lastMix.load*1100)*voice.tone,now,.15);
   mechanical.f.frequency.setTargetAtTime(550+lastMix.rpm*.35,now,.08);mechanical.g.gain.setTargetAtTime(sample?0:lastMix.engine*(.13+.17*lastMix.load)*(voice.clatter/.15),now,.05);
   fan.f.frequency.setTargetAtTime(160+lastMix.rpm*.13,now,.15);fan.g.gain.setTargetAtTime(sample?0:lastMix.engine*.15,now,.12);
   if(sample){sample.source.playbackRate.setTargetAtTime(clamp(lastMix.rpm/sample.rpm,.35,3),now,.08);sampleGain.gain.setTargetAtTime(s.engine?lastMix.engine*.85:0,now,.08);}
   turbo.o.frequency.setTargetAtTime(1050+lastMix.rpm*0.8,now,0.10);turbo.g.gain.setTargetAtTime(lastMix.turbo,now,0.12);
   overrun.f.frequency.setTargetAtTime(320+lastMix.rpm*.22,now,.10);overrun.g.gain.setTargetAtTime(sample?0:lastMix.overrun*.055,now,.08);
   gravel.f.frequency.setTargetAtTime(420+lastMix.speed*22,now,.12);gravel.g.gain.setTargetAtTime(lastMix.offroad*(s.inside?.55:1),now,.09);
   gravelHi.f.frequency.setTargetAtTime(1800+lastMix.speed*38,now,.12);gravelHi.g.gain.setTargetAtTime(lastMix.offroad*.8*(s.inside?.4:1),now,.09);
   groan.f.frequency.setTargetAtTime(90+lastMix.speed*42,now,.08);groan.g.gain.setTargetAtTime(lastMix.groan,now,.06);
   squeal.g.gain.setTargetAtTime(lastMix.squeal,now,.12);
   road.f.frequency.setTargetAtTime(lastMix.roadHz,now,0.10);road.g.gain.setTargetAtTime(lastMix.road,now,0.10);
   wind.f.frequency.setTargetAtTime(600+lastMix.speed*35,now,.15);wind.g.gain.setTargetAtTime(lastMix.wind*(s.inside?.4:1),now,.15);
   gear.o.frequency.setTargetAtTime(lastMix.gearHz>0?lastMix.gearHz:180+lastMix.speed*22,now,.08);gear.g.gain.setTargetAtTime(lastMix.gear,now,.1);
   resonanceBank[0].gain.setTargetAtTime(7+6*lastMix.idleRes,now,.15);
   rattle.f.frequency.setTargetAtTime(500+lastMix.rpm*.25,now,.08);rattle.g.gain.setTargetAtTime(lastMix.rattle*.06,now,.05);
   rapping.frequency.setTargetAtTime(Math.max(8,lastMix.firing),now,.05);rappingG.gain.setTargetAtTime(lastMix.jake*.05,now,.08);
   starter.o.frequency.setTargetAtTime(85+Math.max(0,lastMix.rpm)*.24,now,.035);
   // Compression pulses track the cranking speed (once per ~rev), and the
   // starter tail decays over ~0.25 s at disengage instead of cutting.
   const compression=.6+.4*Math.sin(now*Math.PI*2*Math.max(2.5,lastMix.rpm)/30);
   starterTail=Math.max(lastMix.starter,starterTail*Math.exp(-dtSafe*4.2));
   starter.g.gain.setTargetAtTime(starterTail*.48*compression,now,.03);
   starterNoise.g.gain.setTargetAtTime(starterTail*.7*compression,now,.03);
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
   if(last&&enabled&&!options.externalEvents){if(s.gear!==last.gear)event(s.gear>(last.gear||0)?'gear_shift':'gear_shift_down');
    if(last.shifting&&!s.shifting&&s.gear)event('gear_engage');
    if(s.parkingBrake!==last.parkingBrake)event(s.parkingBrake?'park_apply':'air_brake_release');
    if(s.doors!==last.doors||s.driverDoor!==last.driverDoor)event(s.doors||s.driverDoor?'door_open':'door_close');
    if((s.brake||0)>(last.brake||0)+0.15)event('pedal_brake');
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
  // Procedural starter/catch/shutdown/halt transients (research ledger
  // docs/research/engine_ignition_shutdown_sound.md §4): every buffer is
  // raised-cosine windowed (no edge clicks), the catch is a compression
  // glide pitched from the flare note down onto the idle note, run-down is
  // an exponential wind-down, and the halt is a soft damped thud.
  function engineTransient(kind,level){
   const seconds=kind==='catch'?.65:kind==='shutdown'?.60:kind==='halt'?.30:.30,
    N=Math.ceil(ctx.sampleRate*seconds),buffer=ctx.createBuffer(1,N,ctx.sampleRate),data=buffer.getChannelData(0);let phase=0,seed=743,pulseS=0,nS=0;
   const ss=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
   const win=t=>ss(t/.012)*ss((seconds-t)/.045); // >=12 ms in, >=45 ms out
   for(let i=0;i<N;i++){
    const t=i/ctx.sampleRate;
    // Pitch glides (research §1/§2): catch flares high and settles onto the
    // idle note; shutdown winds down; crank holds starter speed; halt dies.
    const rpm=kind==='catch'?620+560*Math.exp(-t*4.5)
      :kind==='shutdown'?580*Math.exp(-t*4.2)
      :kind==='halt'?60*Math.exp(-t*9):180;
    phase+=rpm/20/ctx.sampleRate;const cycle=phase%1,pulseRaw=Math.exp(-cycle*22)-.24*Math.exp(-cycle*4);
    pulseS+=(pulseRaw-pulseS)*.38;const pulse=pulseS; // ~1-pole smear: no sample-step crack at the pressure rise
    seed=(1664525*seed+1013904223)>>>0;const nRaw=seed/2147483648-1;
    nS+=(nRaw-nS)*.35;const n=nS; // band-limited whirr, not hiss crackle
    const shape=kind==='halt'?Math.exp(-t*13):1;
    const pulseG=kind==='crank'?.30:kind==='halt'?.55:.62;
    data[i]=level*win(t)*shape*(pulse*pulseG+n*(kind==='crank'?.38:.13));
   }
   const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();source.buffer=buffer;filter.type='lowpass';filter.frequency.value=kind==='crank'?1800:kind==='halt'?420:1200;source.connect(filter).connect(sfxBus);track(source,filter);source.start();
  }
  // Post-shutdown (research §2): fan overrun fading + sparse thermal ticks of
  // the manifold/catalyst over the first seconds after the halt.
  function coolDown(){
   if(!initialized||disposed)return;
   hiss(.05,.9,520); // fan overrun wash, decaying
   const marks=[.75,1.5,2.4,3.5,4.8,6.2];
   marks.forEach((ms,k)=>{const id=setTimeout(()=>{if(!disposed)burst(.012-(k*.0015),.05,2300+(k*370)%1400,.012);},ms*1000);coolTimers.push(id);});
  }
  function event(name,intensity=1){
   if(!initialized||disposed||root.document?.hidden)return;
   const i=clamp(intensity),now=ctx.currentTime;
   const category=name==='engine_start'||name==='engine_start_catch'?'catch':name==='engine_stop'?'shutdown':name==='engine_crank'?'crank':name==='engine_starter_out'?'starter_out':name==='engine_halt'?'halt':name==='engine_cool_tick'?'cool_tick':name==='brake_stop'?'brake_stop':name.includes('shift')?'gear_shift':name.includes('door')?'door':name.includes('pedal')?'pedal':name==='menu_hover'?'menu_hover':name.includes('menu')?'menu':name.includes('money')||name.includes('coin')||name.includes('token')?'money':name;
   if(eventTimes[category]!=null&&now-eventTimes[category]<.18)return;eventTimes[category]=now;eventCounts[category]=(eventCounts[category]||0)+1;
   if(category==='catch'||category==='shutdown'||category==='crank')engineTransient(category,.65*i);
   else if(category==='starter_out'){ // starter pinion disengage: tiny click
    click(.02*i,1700);
   }
   else if(category==='halt'){ // final compression halt + cooling-down layers
    engineTransient('halt',.5*i);coolDown();
   }
   else if(category==='cool_tick'){ // single manifold/catalyst tick
    burst(.012*i,.05,2300+(i*700),.012);
   }
   else if(category==='brake_stop'){ // final stick-slip groan + air release
    burst(.16*i,.55,180,.35);hiss(.16*i,.42,260);note(64,now,0.32,i*.05,sfxBus,'triangle');
   }
   else if(name==='air_brake_release'){ // quick-release valve: sharp psshh + pop
    hiss(.30*i,.55,340);burst(.12*i,.05,2600);note(118,now,0.05,.05*i,sfxBus,'square');
   }
   else if(name==='park_apply'){ // spring brake: dump + mechanical lock
    hiss(.22*i,.45,220);burst(.10*i,.12,140);note(88,now,0.14,.07*i,sfxBus,'triangle');
   }
   else if(name==='air_suspension'||name==='kneel'||name==='level'||name==='ride'){ // dump/level valves
    hiss(.13*i,.32,300);
   }
   else if(name==='impact'||name==='collision'||name==='suspension_thump'||name==='vehicle_hit'||name==='pothole_thud'||name==='tree_hit'||name==='tree_impact'||name==='building_hit'||name==='object_hit')impact(i);
   else if(name==='rail_graze'){burst(.09*i,.25,1600);burst(.05*i,.35,3400);}
   else if(name==='tire_blowout'){burst(.22*i,.30,900);note(70,now,0.4,i*.12,sfxBus,'triangle');burst(.10*i,.8,1400);}
   else if(name==='water_splash'||name==='mud_splash'||name==='ford_cross'){
    burst(.12*i,.45,1100);burst(.07*i,.6,2600);note(95,now,0.3,i*.04,sfxBus,'triangle');
   }
   else if(name==='jake_brake'){note(120,now,0.5,.07*i,sfxBus,'square');burst(.06*i,.45,220);}
   else if(name==='handbrake_ratchet'){for(let k=0;k<5;k++)note(1900+k*240,now+k*.055,.035,.030*i,sfxBus,'square');}
   else if(name==='handbrake_release'){hiss(.12*i,.22,300);click(.028*i,2100);}
   else if(name==='door_air'){hiss(.10*i,.20,340);click(.026*i,2600);}
   else if(category==='gear_shift'){
    // AMT: pneumatic actuator vent hiss (100-500 Hz core + broadband,
    // ~90-160 ms) + torque-path engagement clunk; a missed shift grinds.
    // Upshift clunk sits higher than the downshift's deeper re-coupling.
    if(name.includes('grind')||name.includes('bad')){burst(.10*i,.26,1250);burst(.07*i,.22,1850);}
    else{hiss(.10*i,.14,name.includes('down')?240:300);burst(.07*i,.09,name.includes('down')?130:170);note(name.includes('down')?70:84,now,0.10,.06*i,sfxBus,'triangle');}
   }
   else if(name==='gear_engage'){
    // After the change: torque re-engagement transient at the new gear's
    // mesh pitch - the third distinct gear sound around every shift.
    burst(.06*i,.10,190);hiss(.05*i,.10,320);note(70,now,0.12,.05*i,sfxBus,'triangle');
   }
   else if(category==='door'){
    if(name.includes('open')){
     // Latch claw releases the striker: click + handle spring, light event.
     click(.032*i,3200);burst(.022*i,.07,900);note(190,now,0.06,.014*i,sfxBus,'triangle');
    }else{
     // Slam: broad impact 500 Hz-10 kHz in the first ~100 ms, body/cavity
     // boom ~35 Hz + door panel ~66 Hz ringing ~0.35 s; quality = rich low
     // end with the tinny 1.7-3.2 kHz band rolled off.
     burst(.11*i,.12,900);note(36,now,0.42,i*.10,sfxBus,'triangle');note(66,now+0.01,0.30,i*.045,sfxBus,'triangle');
     click(.022*i,2800);
    }
   }
   else if(category==='pedal'){
    // Foot controls: short tap = mechanical click + tiny groan; long press
    // = full actuation (creep groan at low speed / air application).
    const long=name.includes('long');
    if(name.includes('brake')){
     click(.028*i,2400);burst((long?.075:.035)*i,long?.30:.12,170);
     if(long)hiss(.07*i,.18,320);
    }else{ // throttle / accelerator
     click(.020*i,2900);if(long)burst(.026*i,.16,320);
    }
   }
   else if(category==='menu_hover')click(.010,4500);
   else if(category==='menu'){
    if(name.includes('confirm')||name.includes('accept')){note(660,now,0.10,.028,sfxBus,'sine');note(880,now+0.07,0.16,.028,sfxBus,'sine');}
    else if(name.includes('cancel')||name.includes('back')){note(620,now,0.10,.026,sfxBus,'sine');note(440,now+0.07,0.16,.026,sfxBus,'sine');}
    else if(name.includes('error')||name.includes('deny')){note(140,now,0.22,.035,sfxBus,'square');}
    else if(name.includes('open'))burst(.02,.12,2600);
    else if(name.includes('close'))burst(.02,.12,1400);
    else click(.02,3800);
   }
   else if(category==='money'){
    // Coin/token: two-partial bell (988/1319 Hz) + register ding.
    note(988,now,0.22,.030,sfxBus,'sine');note(1319,now+0.06,0.30,.026,sfxBus,'sine');
    if(name.includes('in')||name.includes('earn'))note(1568,now+0.16,0.35,.022,sfxBus,'sine');
   }
   else if(name==='turbo_flutter'){burst(.05*i,.12,2400);burst(.032*i,.10,2850);burst(.022*i,.09,3200);}
   else if(name==='fuel_pump'||name==='refuel'){burst(.018,.05,2600);note(1200,now,0.05,.02,sfxBus,'square');}
   else if(name==='tool_ratchet'){for(let k=0;k<3;k++)note(2400+k*380,now+k*.07,.045,.018,sfxBus,'square');}
   else if(name==='tool_impact'){ // air impact wrench: ~30 Hz hammering bursts
    for(let k=0;k<7;k++)note(82+k*15,now+k*0.042,0.028,.042*i,sfxBus,'square');
    note(70,now,0.28,.05*i,sfxBus,'triangle');
   }
   else if(name==='service_done'){note(523,now,0.18,.035,sfxBus);note(659,now+0.12,0.22,.035,sfxBus);note(784,now+0.26,0.3,.03,sfxBus);}
   else if(name==='thunder'){burst(.12*i,1.2,90);note(38,now,1.5,.07*i,sfxBus,'triangle');}
   else if(name==='button'){click(.024*i,3500);}
   else if(name==='horn_switch'){click(.02,2200);}
  }
  async function loadEngineRecording(bytes,rpm=600){if(bytes.byteLength>24*1024*1024)throw Error('Choose an engine recording under 24 MB');if(!await unlock())throw Error('Audio unavailable');const decoded=await ctx.decodeAudioData(bytes.slice(0));if(decoded.duration<1||decoded.duration>120)throw Error('Use a steady engine clip between 1 and 120 seconds');clearEngineRecording();const source=ctx.createBufferSource();const fade=Math.min(Math.floor(decoded.sampleRate*.04),Math.floor(decoded.length/8)),loop=ctx.createBuffer(decoded.numberOfChannels,decoded.length-fade,decoded.sampleRate);
   for(let ch=0;ch<decoded.numberOfChannels;ch++){const input=decoded.getChannelData(ch),out=loop.getChannelData(ch);out.set(input.subarray(fade));for(let i=0;i<fade;i++){const t=i/fade;out[out.length-fade+i]=input[input.length-fade+i]*(1-t)+input[i]*t;}}
   source.buffer=loop;source.loop=true;source.connect(sampleGain);source.start();live.add(source);sample={source,rpm:clamp(Number(rpm),400,2200)};return true;}
  function clearEngineRecording(){if(sample){sample.source.stop();sample.source.disconnect();live.delete(sample.source);sample=null;}if(sampleGain)sampleGain.gain.value=0;}
  return {unlock,update,impact,event,loadEngineRecording,clearEngineRecording,pause(){if(initialized){master.gain.setTargetAtTime(0,ctx.currentTime,0.02);musicWas=false;}},dispose(){disposed=true;coolTimers.forEach(id=>clearTimeout(id));coolTimers=[];if(initialized){master.gain.value=0;for(const o of live){try{o.stop();}catch(_){}o.disconnect();}live.clear();if(!providedContext)ctx.close?.();}},get context(){return ctx;},get debug(){return {initialized,engineSource:sample?'local recording':'six-cylinder combustion synthesis',liveNodes:live.size,scheduledNotes,events:{...eventCounts},music:musicWas,mix:{...lastMix}};}};
 }
 // Brand horn preference (researched sets): air trumpets on the heavy trucks
 // and the OM470 coach, electric pairs on the light-duty ids.
 function hornFor(voiceId){
  const id=String(voiceId||'');
  if(/om470|mercedes|garage|mb_/i.test(id))return 'air';
  if(/man_|volvo/i.test(id))return 'trumpet';
  if(/scania_v8|cummins/i.test(id))return 'ca32';
  if(/isuzu/i.test(id))return 's92e';
  if(/vintage/i.test(id))return 'low';
  return 'disc';
 }
 // ---- Pose glide: continuous, non-robotic render motion ---------------------
 // Server polls arrive stepped (~10 Hz) and can jitter; the render pose must
 // be one continuous trajectory. A critically damped second-order tracker
 // pursues the authoritative pose while integrating filtered body velocity
 // between polls: frame-rate continuity, bounded overshoot, no stair-steps.
 function poseGlider(opts={}){
  const k=Math.max(0.5,opts.stiffness??7.5);                 // 1/s^2 pursuit gain
  const zeta=Math.max(0.5,opts.damping??Math.sqrt(7.5));     // critical damping
  const velLp=Math.max(1,opts.velFilter??6);                 // velocity low-pass
  const snap=opts.snap??12;                                  // teleport distance m
  const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
  let init=false,x=0,y=0,yaw=0,vx=0,vy=0,wy=0,steer=0,fu=0,fv=0,fyr=0;
  function reset(s){init=false;if(s&&Number.isFinite(s.x)){x=s.x;y=s.y;yaw=+s.yaw||0;vx=vy=wy=0;steer=+s.steer||0;init=true;}}
  function update(sample,dt){
   if(!sample||!Number.isFinite(sample.x)||!Number.isFinite(sample.y)||!Number.isFinite(sample.yaw))return null;
   dt=clamp(dt||0,0,0.1);
   const kv=1-Math.exp(-velLp*Math.max(dt,1/240));
   fu+=((+sample.u||0)-fu)*kv;fv+=((+sample.v||0)-fv)*kv;fyr+=((+sample.yawRate||0)-fyr)*kv;
   const steerGoal=+sample.steer||0;
   if(!init){reset(sample);return{x,y,yaw,steer,u:fu,v:fv,yawRate:fyr};}
   if(Math.hypot(sample.x-x,sample.y-y)>snap){reset(sample);return{x,y,yaw,steer,u:fu,v:fv,yawRate:fyr};}
   if(dt>0){
    // Velocity feedforward (filtered body velocity) + spring-damper on the
    // residual: zero steady-state lag on a moving target, continuous accel.
    const cy=Math.cos(yaw),sy=Math.sin(yaw);
    const vxw=cy*fu-sy*fv, vyw=sy*fu+cy*fv, wn=Math.sqrt(k), c=2*zeta*wn;
    const ax=k*(sample.x-x)-c*(vx-vxw), ay=k*(sample.y-y)-c*(vy-vyw);
    const dy=wrap(sample.yaw-yaw), aw=k*dy-c*(wy-fyr);
    vx+=ax*dt;x+=vx*dt;vy+=ay*dt;y+=vy*dt;wy+=aw*dt;yaw=wrap(yaw+wy*dt);
   }
   steer+=(steerGoal-steer)*(1-Math.exp(-9*dt));
   return{x,y,yaw,steer,u:fu,v:fv,yawRate:fyr};
  }
  return{update,reset,get state(){return{x,y,yaw,steer,u:fu,v:fv,yawRate:fyr};}};
 }
 // ---- Gauge layout: ONE angle mapping for arc, ticks and needle ------------
 // Value gauges misalign when the fill arc and the needle use different
 // mappings. gaugeLayout owns the mapping: 0 -> a0, max -> a1, clamped.
 function gaugeLayout(cx,cy,r,max,o={}){
  const a0=o.startAngle??0.76*Math.PI,a1=o.endAngle??2.24*Math.PI;
  const f=v=>clamp(Number.isFinite(v)?v/max:0,0,1);
  return{cx,cy,r,max,a0,a1,
   fracFor:f,
   angleFor(v){return a0+f(v)*(a1-a0);},
   tickAngle(i,ticks){return a0+(ticks>0?clamp(i/ticks,0,1):0)*(a1-a0);},
   pointAt(v,rr){const a=this.angleFor(v);return[cx+Math.cos(a)*rr,cy+Math.sin(a)*rr];}};
 }
 // Mercedes commercial-vehicle tell-tale semantics (ISO 2575 pictogram
// classes as used on the coach cluster): red = stop/danger (park brake,
// oil pressure, coolant), amber = warning (fuel low, ABS, door), green /
// blue = active systems (retarder, main beam, indicators). Pure: a state
// snapshot in, an authoritative lamp map out.
function tellTales(s={}){
 const speed=Math.abs(s.speed||0),rpm=clamp(s.rpm,0,2600),engine=!!s.engine;
 const program={economy:'economy',comfort:'comfort',manual:'manual'}[s.shiftProgram]||'comfort';
 return Object.freeze({
  park: s.parkBrake? 'red':null,
  epbc: s.epbc? 'amber':null,
  oil: engine&&rpm>50&&rpm<380? 'red':null,
  coolant: (s.coolant??24)>=98? 'red':null,
  fuel: (s.fuel??1)<0.12? 'amber':null,
  door: s.doors? 'amber':null,
  abs: s.absFault? 'amber':null,
  beam: s.highBeam? 'blue':(s.headlights? 'green':null),
  ret: (s.retarder||0)>0? 'green':null,
  indL: s.indL? 'green':null,
  indR: s.indR? 'green':null,
  hazard: s.hazard? 'amber':null,
  warn: s.warn? 'red':null,
  program
 });
}
const api={horns,hornFor,engineVoices,engineLayouts:layouts,voiceFor,cabin,controlKey,touchKey,pedals,vehiclePedals:slug=>profiles[slug]||null,fromDrivingSnapshot,mix,slew,suspension,chaseRig,poseGlider,gaugeLayout,tellTales,create};root.AuraCoachSystems=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
