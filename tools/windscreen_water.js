/* Windscreen water + real wiper: droplets and run-down streaks on the glass
 * cleared by sweeping blades, with researched sounds.
 * Wiper research (FMVSS 104 + typical motors): fast >=45 cycles/min, slow
 * >=20; kit motors 38 spm slow / 56 spm fast; intermittent pauses 2-20 s;
 * sweep angles 90-140 deg (coach ~110). Motor hum is a low DC whir; the
 * rubber blade swipes once per sweep. Rain hiss is broadband, LF-dominated
 * (<500 Hz) with a 1-4 kHz peak (rain-noise research). */
(function(root){'use strict';
const T3=null;
const MODES={off:{rate:0,pause:0},int:{rate:10,pause:6},lo:{rate:38,pause:0},hi:{rate:56,pause:0}}; // cycles/min
function build(T,opts={}){
 const root=opts.root||opts.parent;
 const group=new T.Group();group.name='windscreen water and wipers';
 group.userData={partId:opts.partId||'cockpit',character:'weather effects'};
 if(root)root.add(group);
 const sweepDeg=Number.isFinite(opts.sweepDeg)?opts.sweepDeg:110;
 const wiperCount=Number.isFinite(opts.wiperCount)?opts.wiperCount:2;
 const planeW=Number.isFinite(opts.planeW)?opts.planeW:2.2;
 const planeH=Number.isFinite(opts.planeH)?opts.planeH:1.2;
 const center=Array.isArray(opts.center)?opts.center:[0,0,0];
 const tilt=Number.isFinite(opts.tilt)?opts.tilt:-0.5; // glass rake
 const seed=Number.isFinite(opts.seed)?opts.seed:7;
 const rnd=k=>{let n=(seed*7919+k*104729)>>>0;n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);return ((n^(n>>>15))>>>0)/4294967296;};
 // ---- glass droplets and streaks (u across, v up the glass) ----
 const dropMat=new T.MeshBasicMaterial({color:0xcfe2ef,transparent:true,opacity:0.58});
 const streakMat=new T.MeshBasicMaterial({color:0xb4cde0,transparent:true,opacity:0.42});
 const drops=[];const meshes=[];
 const dropN=Number.isFinite(opts.drops)?opts.drops:110;
 for(let i=0;i<dropN;i++){
  const m=new T.Mesh(new T.CircleGeometry(0.012+0.02*rnd(i*3),6),dropMat);
  m.name='windscreen droplet';
  group.add(m);meshes.push(m);
  drops.push({m,u:(rnd(i*3+1)-0.5)*planeW,v:(rnd(i*3+2)-0.5)*planeH,run:0,size:m.geometry.parameters.radius});
 }
 const streaks=[];
 for(let i=0;i<16;i++){
  const m=new T.Mesh(new T.PlaneGeometry(0.012,0.32+0.2*rnd(i*5)),streakMat);
  m.name='windscreen run-down streak';
  group.add(m);meshes.push(m);
  streaks.push({m,u:(rnd(i*5+1)-0.5)*planeW,v:(rnd(i*5+2)-0.5)*planeH,fall:0.10+0.14*rnd(i*5+3)});
 }
 function place(m,u,v){ // map glass coords to world on the tilted plane
  m.position.set(center[0]+u,center[1]+v*Math.cos(tilt),center[2]+v*Math.sin(tilt)+0.012);
  m.rotation.x=tilt;
 }
 // ---- wiper arms and blades pivoting at the glass base ----
 const armMat=new T.MeshStandardMaterial({color:0x15171a,metalness:.5,roughness:.5});
 const bladeMat=new T.MeshStandardMaterial({color:0x0c0e10,roughness:.85,metalness:.1});
 const wipers=[];
 for(let i=0;i<wiperCount;i++){
  const pivot=new T.Group();pivot.name='wiper pivot';
  const px=center[0]+(wiperCount===1?0:(i-0.5)*planeW*0.52);
  pivot.position.set(px,center[1]-planeH*0.48*Math.cos(tilt),center[2]-planeH*0.48*Math.sin(tilt)+0.02);
  pivot.rotation.x=tilt;
  const arm=new T.Mesh(new T.BoxGeometry(0.035,planeH*0.52,0.022),armMat);
  arm.name='wiper arm';arm.position.y=planeH*0.26;pivot.add(arm);meshes.push(arm);
  const blade=new T.Mesh(new T.BoxGeometry(0.022,planeH*0.50,0.030),bladeMat);
  blade.name='wiper blade';blade.position.y=planeH*0.52;pivot.add(blade);meshes.push(blade);
  group.add(pivot);
  wipers.push({pivot,phase:i*0.5});
 }
 // ---- soundscape (no-op without AudioContext) ----
 let actx=null;
 try{const AC=typeof window!=='undefined'&&(window.AudioContext||window.webkitAudioContext);if(AC)actx=new AC();}catch(e){actx=null;}
 const sfx={rain:null,motor:null};
 if(actx){
  const master=actx.createGain();master.gain.value=0.0001;master.connect(actx.destination);
  const buf=actx.createBuffer(1,actx.sampleRate*2,actx.sampleRate);
  const d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const src=actx.createBufferSource();src.buffer=buf;src.loop=true;
  const lp=actx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=700; // LF-dominated hiss
  const hp=actx.createBiquadFilter();hp.type='highpass';hp.frequency.value=120;
  src.connect(hp);hp.connect(lp);lp.connect(master);src.start();
  sfx.rain=master;
  const osc=actx.createOscillator();osc.type='sawtooth';osc.frequency.value=55; // motor whir
  const mg=actx.createGain();mg.gain.value=0.0001;osc.connect(mg);mg.connect(actx.destination);osc.start();
  sfx.motor=mg;
 }
 function swipe(){ // rubber blade swoosh per sweep
  if(!actx||!sfx.rain)return;
  const t=actx.currentTime;
  const g=actx.createGain();g.gain.setValueAtTime(0.02,t);g.gain.exponentialRampToValueAtTime(0.0005,t+0.28);
  const f=actx.createBiquadFilter();f.type='bandpass';f.frequency.value=1400;f.Q.value=1.2;
  const o=actx.createOscillator();o.type='triangle';o.frequency.setValueAtTime(90,t);o.frequency.exponentialRampToValueAtTime(55,t+0.25);
  o.connect(f);f.connect(g);g.connect(sfx.rain.destination?actx.destination:actx.destination);o.start(t);o.stop(t+0.3);
 }
 let mode='off',rainRate=0,tPhase=0,pauseLeft=0,sweepT=0,angle=0,disposed=false;
 function sweepNow(){return Math.abs(Math.sin(tPhase*Math.PI))*(sweepDeg/2)*Math.PI/180;}
 function update(dt){
  if(disposed)return;
  const h=Math.max(0.001,Math.min(0.1,dt));
  const m=MODES[mode]||MODES.off;
  // blade motion: triangle sweep at the mode rate, or parked at 0
  if(m.rate>0){
   if(pauseLeft>0){pauseLeft-=h;angle=0;}
   else{
    sweepT+=h;
    const period=60/m.rate;
    if(mode==='int'&&sweepT>=period){sweepT=0;pauseLeft=m.pause;swipe();}
    tPhase=(tPhase+h/period*2)%1;
    angle=sweepNow();
    if(sfx.motor)sfx.motor.gain.value=0.006;
   }
  }else{angle=0;if(sfx.motor)sfx.motor.gain.value=0.0001;}
  for(const w of wipers){w.pivot.rotation.z=angle*(w.phase>0.25?1:-1);}
  // droplets: refill from rain, run down, cleared inside the blade arc
  const wet=rainRate>0.02;
  if(sfx.rain)sfx.rain.gain.value=Math.max(0.0001,Math.min(0.06,0.0006*Math.pow(Math.max(0.05,rainRate),0.65)));
  const bladeU=Math.abs(angle)/(sweepDeg/2*Math.PI/180)*planeW*0.5;
  for(const d of drops){
   if(wet){d.run+=h*(0.12+0.10*Math.sin(d.u*3.1));if(d.run>1){d.run=0;d.v=planeH*0.5;d.u=(Math.random()-0.5)*planeW;}}
   const inArc=Math.abs(d.u)<bladeU*1.05&&mode!=='off';
   if(inArc&&Math.abs(angle)>0.02)d.v-=h*0.55; // blade pushes water down/away
   if(d.v<-planeH*0.55){d.v=planeH*0.5;d.u=(Math.random()-0.5)*planeW;}
   d.m.visible=wet;
   place(d.m,d.u,d.v);
  }
  for(const st of streaks){
   st.m.visible=wet&&rainRate>1.5;
   st.v-=h*st.fall;
   if(st.v<-planeH*0.6){st.v=planeH*0.55;st.u=(Math.random()-0.5)*planeW;}
   place(st.m,st.u,st.v);
  }
  return {angle,mode,rainRate};
 }
 return {group,update,
  setMode(m){if(MODES[m]){mode=m;sweepT=0;pauseLeft=0;}return mode;},
  getMode(){return mode;},
  setRate(mmPerHour){rainRate=Math.max(0,Number.isFinite(mmPerHour)?mmPerHour:rainRate);},
  getAngleDeg(){return angle*180/Math.PI;},
  getTelemetry(){return {mode,sweepDeg,angleDeg:angle*180/Math.PI,rainRate,wiperCpm:(MODES[mode]||MODES.off).rate};},
  setRainGainDb(db){if(sfx.rain)sfx.rain.gain.value=Math.max(0.0001,Math.pow(10,(db-80)/20));},
  dispose(){disposed=true;
   if(sfx.rain){try{sfx.rain.disconnect();}catch(e){}}
   if(sfx.motor){try{sfx.motor.disconnect();}catch(e){}}
   for(const m of meshes){if(m.geometry)m.geometry.dispose();}
   dropMat.dispose();streakMat.dispose();armMat.dispose();bladeMat.dispose();
   if(group.parent)group.parent.remove(group);}
 };
}
const api={build,MODES};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraWindscreenWater=api;
})(typeof globalThis!=='undefined'?globalThis:this);
