/* Transit scene: passengers on board (seated figures), onboarders (walking
 * figures boarding at the open door), sidewalk pedestrians, and the bus wait
 * (researched dwell from tools/passenger_flow.js) with door sounds
 * (tools/transit_sfx.js). Characters from tools/passenger_figures.js. */
(function(root){'use strict';
const Figures=typeof module!=='undefined'&&module.exports?require('./passenger_figures'):root.AuraPassengerFigures;
const Flow=typeof module!=='undefined'&&module.exports?require('./passenger_flow'):root.AuraPassengerFlow;
const Sfx=typeof module!=='undefined'&&module.exports?require('./transit_sfx'):root.AuraTransitSfx;
const clamp=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
function create(T,opts={}){
 const rootGroup=opts.root,seats=Array.isArray(opts.seats)?opts.seats.slice():[];
 const door=Array.isArray(opts.door)?opts.door.slice():[6,0,0];
 const seed=Number.isFinite(opts.seed)?opts.seed:7,rand=k=>((Math.sin(seed*91.7+k*37.3)*43758.5453)%1+1)%1;
 const sfx=opts.sfx||(Sfx&&Sfx.create?Sfx.create():null);
 const group=new T.Group();group.name='transit scene';group.userData.partId=opts.partId||'interior_trim';rootGroup.add(group);
 const floorY=Number.isFinite(opts.floorY)?opts.floorY:0,groundY=Number.isFinite(opts.groundY)?opts.groundY:0;
 const figures=[],walkers=[],pedestrians=[];
 let disposed=false,doorOpen=false,flow=null,dwellTotal=0,boardingCount=opts.boarding||8,events=[];
 // Seated passengers fill a deterministic subset of the discovered seats.
 const filled=Math.min(seats.length,Math.max(0,opts.seated!=null?opts.seated:Math.min(12,seats.length)));
 for(let i=0;i<filled;i++){
  const s=seats[(i*7+3)%seats.length];
  const f=Figures.build(T,{seed:seed+i*13,seated:true,baseY:floorY,cushionY:s.cushionY});
  f.setPosition(s.x,floorY,s.z);f.group.rotation.y=(s.yaw!=null?s.yaw:Math.PI/2)+(rand(i*3)>0.5?0:0.06); // face coach front (+x)
  f.setSitting(1);group.add(f.group);figures.push(f);
 }
 function addWalker(target,slot){
  const f=Figures.build(T,{seed:seed+100+slot,baseY:floorY});
  const startX=door[0]+(slot%2?0.5:-0.5),startZ=door[2]+2.0+slot*0.55;
  f.setPosition(startX,floorY,startZ);f.setWalkAmount(1);
  const path=[
   new T.Vector3(startX,floorY,startZ),
   new T.Vector3(door[0],floorY,door[2]+0.35),
   new T.Vector3(door[0]-1.2,floorY,0.1),
   new T.Vector3(target.x+0.7,floorY,target.z)
  ];
  group.add(f.group);
  const speed=1.15+rand(slot*17)*0.35; // researched 1.15-1.5 m/s boarding walk
  f.setWalkSpeed(speed);
  walkers.push({fig:f,path,seg:0,u:0,speed,target,sitting:0,done:false});
 }
 // Sidewalk pedestrians loop along the kerb line at researched walking speeds.
 const pedCount=opts.pedestrians!=null?opts.pedestrians:3;
 for(let i=0;i<pedCount;i++){
  const f=Figures.build(T,{seed:seed+200+i,baseY:groundY});
  const z=door[2]+3.2+i*0.9,x=-9+rand(i*5)*18;
  f.setPosition(x,groundY,z);f.setWalkAmount(1);
  group.add(f.group);
  const speed=0.77+rand(i*11)*0.53; // 0.77-1.3 m/s researched
  f.setWalkSpeed(speed);
  pedestrians.push({fig:f,x,z,dir:rand(i*9)>0.5?1:-1,speed});
 }
 function beginBoarding(){
  if(disposed)return null;
  walkers.length=0;events=[];
  flow=Flow.create({boarding:boardingCount,alighting:Math.max(1,Math.round(boardingCount*0.4)),luggageRatio:0.25,paxStart:figures.length});
  const t=flow.start();dwellTotal=t.dwellTotal;
  const free=seats.slice(filled).sort((a,b)=>(a.x-b.x)*(rand(31)>0.5?1:-1));
  for(let i=0;i<boardingCount;i++){
   const target=free[i%Math.max(1,free.length)]||seats[i%Math.max(1,seats.length)]||{x:0,y:0,z:0};
   addWalker(target,i);
  }
  if(sfx){sfx.doorOpen();}
  return t;
 }
 function setDoorOpen(on){
  const next=Boolean(on);
  if(next&&!doorOpen)beginBoarding();
  if(!next&&doorOpen&&sfx)sfx.doorClose();
  doorOpen=next;
  return doorOpen;
 }
 function update(dt){
  if(disposed)return null;
  const t=clamp(dt,0,0.1);
  for(const f of figures)f.update(t);
  for(const w of walkers){
   w.fig.update(t);
   if(w.done){
    if(w.sitting<1){w.sitting=Math.min(1,w.sitting+t*0.7);w.fig.setSitting(w.sitting);
     if(w.sitting>=1&&w.target){w.fig.setPosition(w.target.x,w.target.y,w.target.z);w.fig.group.rotation.y=w.target.yaw!=null?w.target.yaw:Math.PI/2;}}
    continue;
   }
   const seg=w.path[w.seg],nxt=w.path[w.seg+1];
   if(!nxt){w.done=true;continue;}
   const d=new T.Vector3().subVectors(nxt,seg),len=Math.max(1e-5,d.length());
   w.u+=w.speed*t/len;
   if(w.u>=1){w.u=0;w.seg++;if(!w.path[w.seg+1]){w.done=true;w.fig.setWalkAmount(0);w.fig.setSitting(0);}}
   const p=seg.clone().lerp(nxt||seg,Math.min(1,w.u));
   w.fig.setPosition(p.x,p.y,p.z);
   w.fig.group.rotation.y=Math.atan2((nxt.x-seg.x),(nxt.z-seg.z));
   if(w.done&&w.sitting<1){w.sitting=Math.min(1,w.sitting+t*0.7);w.fig.setSitting(w.sitting);
    if(w.sitting>=1&&w.target){w.fig.setPosition(w.target.x,w.target.y,w.target.z);w.fig.group.rotation.y=w.target.yaw||0;}
   }
  }
  for(const p of pedestrians){
   p.fig.update(t);
   p.x+=p.dir*p.speed*t;
   if(p.x>10){p.dir=-1;}if(p.x<-10){p.dir=1;}
   p.fig.setPosition(p.x,groundY,p.z);
   p.fig.group.rotation.y=p.dir>0?Math.PI/2:-Math.PI/2;
  }
  let tele=null;
  if(flow){
   tele=flow.update(t);
   if(tele.phase==='doors_closing'&&events.indexOf('warn')<0){events.push('warn');if(sfx)sfx.beep();}
   if(tele.phase==='ready'&&events.indexOf('done')<0){events.push('done');doorOpen=false;}
  }
  return tele||{phase:doorOpen?'service':'idle',pax:figures.length+walkers.filter(w=>w.sitting>=1).length,dwellS:flow?Math.max(0,dwellTotal-flow.getTelemetry().clock):0};
 }
 return {group,figures,walkers,pedestrians,update,beginBoarding,setDoorOpen,
  getDwell(){if(!flow)return 0;return Math.max(0,dwellTotal-flow.getTelemetry().clock);},
  getStats(){return{seated:figures.length+walkers.filter(w=>w.sitting>=1).length,walking:walkers.filter(w=>!w.done).length,pedestrians:pedestrians.length,doorOpen,dwellRemaining:this.getDwell()};},
  dispose(){if(disposed)return;disposed=true;if(flow)flow.dispose();if(sfx)sfx.dispose();for(const f of figures)f.dispose();for(const w of walkers)w.fig.dispose();for(const p of pedestrians)p.fig.dispose();if(group.parent)group.parent.remove(group);}
 };
}
const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraTransitScene=api;
})(typeof globalThis!=='undefined'?globalThis:this);
