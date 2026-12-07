/* Traffic AI: Intelligent Driver Model car-following (Treiber, Hennecke,
 * Helbing 2000) with researched parameters and ETS2-style realism:
 *   dv/dt = a * [1 - (v/v0)^4 - (sStar/s)^2],  sStar = s0 + v*T + v*dv/(2*sqrt(a*b))
 * Benchmark (Wikipedia/Treiber): v0 30 m/s, T 1.5 s, a 0.73, b 1.67, s0 2 m,
 * delta 4. Class table (Treiber): highway cars v0 120 km/h T 1.0 s0 2 a 1.5
 * b 1.5; trucks v0 80 km/h T 1.8 s0 3 a 0.5 b 1.0; city cars v0 50 km/h.
 * ETS2-style variety: per-driver speed factor 0.85-1.15 (AI may exceed the
 * limit by up to 35% but trucks keep to theirs), patience-scaled headway,
 * density profile peaking 08:30/17:00 with night trucking (3.5x truck share). */
(function(root){'use strict';
const rnd=(seed,k)=>((Math.sin(seed*91.7+k*37.3)*43758.5453)%1+1)%1;
const IDM={v0:30,T:1.5,a:0.73,b:1.67,s0:2,delta:4,length:5};
const CLASS_PARAMS={
 car:{v0:33.333,T:1.0,s0:2,a:1.5,b:1.5,length:4.7,delta:4},
 truck:{v0:22.222,T:1.8,s0:3,a:0.5,b:1.0,length:9.5,delta:4},
 city:{v0:13.889,T:1.0,s0:2,a:2.0,b:2.0,length:4.5,delta:4},
 bicycle:{v0:5.556,T:0.6,s0:0.4,a:1.0,b:1.5,length:1.8,delta:4}
};
function sStar(v,dv,p){return Math.max(p.s0,v*p.T+v*dv/(2*Math.sqrt(Math.max(1e-6,p.a*p.b))));}
function accel(v,dv,gap,p){
 if(gap<=0.5)return -Math.max(p.b*3,4); // hard brake: contact imminent
 const d=Number.isFinite(p.delta)?p.delta:4;const free=1-Math.pow(v/p.v0,d);
 const inter=-Math.pow(sStar(v,dv,p)/Math.max(gap,0.5),2);
 return p.a*(free+inter);
}
/* Time-of-day density (ETS2 Real Traffic Density): rush peaks 08:30 and 17:00,
 * light nights (minimum near 00:00), 6 daily periods. Returns 0..1. */
function densityAt(hour){
 const h=((hour%24)+24)%24;
 const morning=0.92*Math.exp(-Math.pow((h-8.5)/1.9,2));
 const evening=1.00*Math.exp(-Math.pow((h-17.0)/2.1,2));
 const midday=0.45*Math.exp(-Math.pow((h-12.5)/3.2,2));
 const night=0.10+0.06*Math.exp(-Math.pow((h-2.0)/2.6,2));
 return Math.min(1,Math.max(morning,evening,midday,night));
}
/* Truck share of spawns: ~12% day -> ~3.5x at night (22:00-06:00). */
function truckShareAt(hour){
 const h=((hour%24)+24)%24;
 return (h>=22||h<6)?0.42:0.12;
}
/* Ring-road platoon: N vehicles following the one ahead (wrapping). */
function create(opts={}){
 const seed=Number.isFinite(opts.seed)?opts.seed:7;
 const count=Math.max(1,Math.round(opts.count||12));
 const roadLength=Number.isFinite(opts.roadLength)?opts.roadLength:Math.max(60,count*22);
 const vehicles=[];
 for(let i=0;i<count;i++){
  const isTruck=(rnd(seed,i*3+1))<truckShareAt(opts.hour!=null?opts.hour:12);
  const p=Object.assign({},CLASS_PARAMS[isTruck?'truck':'car'],opts.params||{});
  const style=0.85+rnd(seed,i*3+2)*(isTruck?0.15:0.30); // trucks keep closer to limits
  vehicles.push({
   x:i*roadLength/count,v:(opts.v0Start!=null?opts.v0Start:p.v0*style*0.8),
   v0:p.v0*style,T:p.T*(0.9+rnd(seed,i*3+3)*0.3), // patience-scaled headway
   params:p,length:p.length,isTruck,
   minGap:Infinity,maxDecel:0
  });
 }
 let t=0,disposed=false;
 const events=[];
 function step(dt){
  const n=vehicles.length;
  const accels=[];
  for(let i=0;i<n;i++){
   const veh=vehicles[i],lead=vehicles[(i+1)%n];
   let gap=lead.x-veh.x-veh.length;
   if(gap<0)gap+=roadLength; // wrap on the ring
   const dv=veh.v-lead.v;    // approaching rate (positive = closing)
   const p=Object.assign({},veh.params,{v0:veh.v0,T:veh.T});
   const acc=Math.max(-8,Math.min(p.a*1.5,accel(veh.v,dv,gap,p)));
   accels.push(acc);
   if(gap<veh.minGap)veh.minGap=gap;
   if(-acc>veh.maxDecel)veh.maxDecel=-acc;
  }
  for(let i=0;i<n;i++){
   const veh=vehicles[i];
   veh.v=Math.max(0,veh.v+accels[i]*dt);
   veh.x+=veh.v*dt;
   if(veh.x>=roadLength)veh.x-=roadLength;
  }
  t+=dt;
 }
 function getTelemetry(){
  let sum=0,minGap=Infinity,cnt=0,jams=0;
  for(const veh of vehicles){sum+=veh.v;cnt++;minGap=Math.min(minGap,veh.minGap);if(veh.v<1)jams++;}
  const meanSpeed=cnt?sum/cnt:0;
  const density=cnt/roadLength*1000; // veh/km
  return {t,count:cnt,meanSpeed,meanKmh:meanSpeed*3.6,density,
   flowVehPerHour:density*meanSpeed*3.6,minGapEver:minGap,jamVehicles:jams,
   truckShare:vehicles.filter(v=>v.isTruck).length/Math.max(1,cnt)};
 }
 return {vehicles,update(dt){if(disposed)return getTelemetry();const h=Math.max(0.001,Math.min(0.5,dt));step(h);return getTelemetry();},
  getTelemetry,getVehicles(){return vehicles;},
  dispose(){disposed=true;events.length=0;vehicles.length=0;}};
}
const api={create,accel,sStar,IDM,CLASS_PARAMS,densityAt,truckShareAt};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraTrafficAi=api;
})(typeof globalThis!=='undefined'?globalThis:this);
