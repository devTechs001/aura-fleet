/* Rain fall physics: researched real-rain numbers — drops like flakes, each
 * with its own size and terminal velocity.
 *   Terminal velocity (Gunn & Kinzer 1949 fit): v(D) = 9.65 - 10.3*exp(-0.6*D)
 *     D in mm, v in m/s; raindrops ~4-9 m/s, max ~9.2 m/s near D=5 mm; drops
 *     break up above 5-5.8 mm. Drops reach terminal velocity after ~12 m.
 *   Size distribution (Marshall-Palmer 1948, stratiform): N(D) = N0*exp(-L*D)
 *     N0 = 8000 m^-3 mm^-1, L = 4.1*R^-0.21 mm^-1, R in mm/h.
 *   Rate R = (pi/6) * integral D^3 * v(D) * N(D) dD (converted to mm/h).
 * Intensity classes (Met Office bands): drizzle <0.25, light 0.25-2.5,
 * moderate 2.5-7.6, heavy 7.6-50, violent >50 mm/h. */
(function(root){'use strict';
const hash=n=>{n=(n^61)^(n>>>16);n=(n+(n<<3))>>>0;n=n^(n>>>4);n=Math.imul(n,0x27d4eb2d);n=n^(n>>>15);return (n>>>0)/4294967296;};
const rnd=(seed,k)=>hash(((seed|0)*7919+(k|0)*104729)>>>0);
const N0=8000; // m^-3 mm^-1 (Marshall-Palmer intercept)
function lambdaFor(R){return 4.1*Math.pow(Math.max(0.05,R),-0.21);} // mm^-1
function terminalV(D){ // Gunn-Kinzer, D mm -> m/s
 const v=9.65-10.3*Math.exp(-0.6*Math.max(0.1,Math.min(5.5,D)));
 return Math.max(0.5,Math.min(9.2,v));}
const cdfGrid=[];
function fluxCDF(R){
 const key=(R*100|0);
 if(cdfGrid[key])return cdfGrid[key];
 const L=lambdaFor(R);const grid=[];let acc=0;
 for(let D=0.1;D<=5.5;D+=0.05){acc+=N0*Math.exp(-L*D)*terminalV(D)*0.05;grid.push([D,acc]);}
 for(const g of grid)g[1]/=acc;
 cdfGrid[key]=grid;return grid;}
function sampleFluxD(R,seed,k){ // inverse-transform N(D)*v(D) flux law
 const grid=fluxCDF(R),u=rnd(seed,k);
 let lo=0,hi=grid.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(grid[mid][1]<u)lo=mid+1;else hi=mid;}
 return grid[lo][0];}
function sampleD(R,seed,k){ // inverse-transform Marshall-Palmer
 const L=lambdaFor(R);
 const D=-Math.log(Math.max(1e-6,1-rnd(seed,k)))/L;
 return Math.max(0.1,Math.min(5.5,D));}
function fluxPerM2s(R){ // drop impacts per m^2 per s (analytic M-P + Gunn-Kinzer)
 let sum=0;const L=lambdaFor(R);
 for(let D=0.05;D<6;D+=0.05){sum+=N0*Math.exp(-L*D)*terminalV(D)*0.05;}
 return sum;}
function rateFromDSD(R){ // self-consistency: integrate R back from N(D),v(D)
 let sum=0;const L=lambdaFor(R);
 for(let D=0.05;D<6;D+=0.05){
  const n=N0*Math.exp(-L*D); // m^-3 mm^-1
  sum+=Math.pow(D,3)*terminalV(D)*n*0.05; // mm^3 m^-3 mm^-1 m/s
 }
 return sum*Math.PI/6*3.6e-3; // -> mm/h
}
function classOf(R){return R<0.25?'drizzle':R<2.5?'light':R<7.6?'moderate':R<50?'heavy':'violent';}
function create(opts={}){
 const seed=Number.isFinite(opts.seed)?opts.seed:7;
 let rate=Math.max(0.05,Number.isFinite(opts.rate)?opts.rate:4);
 const windX=Number.isFinite(opts.windX)?opts.windX:0;
 const windZ=Number.isFinite(opts.windZ)?opts.windZ:0;
 const vol=Object.assign({w:30,h:14,d:30},opts.volume||{});
 const count=Math.max(20,Math.round(opts.count||220));
 const drops=[];
 for(let i=0;i<count;i++){
  const D=sampleD(rate,seed,i*3+1);
  drops.push({D,v:terminalV(D),
   x:(rnd(seed,i*3+2)-0.5)*vol.w,y:rnd(seed,i*3+3)*vol.h,z:(rnd(seed,i*3+4)-0.5)*vol.d,
   streak:0});
 }
 let t=0,landed=0,disposed=false;
 function update(dt){
  if(disposed)return;
  const h=Math.max(0.001,Math.min(0.1,dt));
  for(let i=0;i<drops.length;i++){
   const dr=drops[i];
   dr.y-=dr.v*h;
   dr.x+=windX*h;dr.z+=windZ*h;
   dr.streak=Math.min(1.2,dr.v*h*12); // streak length ~ v*dt (motion streak)
   if(dr.y<0){
    landed++;
    const D=sampleFluxD(rate,seed,(t*1000|0)+i);
    dr.D=D;dr.v=terminalV(D);
    dr.y=vol.h;dr.x=(rnd(seed,(t*7919|0)+i)-0.5)*vol.w;dr.z=(rnd(seed,(t*6271|0)+i)-0.5)*vol.d;
   }
  }
  t+=h;
 }
 return {drops,update,
  setRate(r){rate=Math.max(0.05,Number.isFinite(r)?r:rate);
   for(const dr of drops){dr.D=sampleD(rate,seed,(t*131|0)+(dr.x*97|0));dr.v=terminalV(dr.D);}},
  getRate(){return rate;},
  getTelemetry(){let vSum=0,dSum=0;
   for(const dr of drops){vSum+=dr.v;dSum+=dr.D;}
   return {t,rate,class:classOf(rate),meanV:vSum/drops.length,meanD:dSum/drops.length,
    fluxPerM2s:fluxPerM2s(rate),landed,windX,windZ};},
  dispose(){disposed=true;drops.length=0;}
 };
}
function buildVisual(T,opts={}){
 const count=Math.max(20,Math.round(opts.count||160));
 const sim=create(Object.assign({count},opts));
 const group=new T.Group();group.name='rain flakes';
 group.userData.partId=opts.partId||'cockpit'; // manufacturing ownership (MAN partition)
 if(opts.root)opts.root.add(group);
 const mat=new T.MeshBasicMaterial({color:opts.color!=null?opts.color:0x9db8cc,transparent:true,opacity:0.34});
 const meshes=[];
 for(let i=0;i<sim.drops.length;i++){
  const d=sim.drops[i];
  const m=new T.Mesh(new T.PlaneGeometry(0.012,0.34),mat);
  m.name='rain flake';
  group.add(m);meshes.push(m);
 }
 function update(dt){
  sim.update(dt);
  for(let i=0;i<meshes.length;i++){
   const d=sim.drops[i],m=meshes[i];
   m.position.set(d.x,d.y,d.z);
   m.scale.y=0.4+d.v*0.12; // streak length follows the fall speed (motion streak)
  }
  return sim.getTelemetry();
 }
 return {group,sim,update,setRate:r=>sim.setRate(r),getRate:()=>sim.getRate(),getTelemetry:()=>sim.getTelemetry(),
  dispose(){sim.dispose();for(const m of meshes)if(m.geometry)m.geometry.dispose();mat.dispose();
   if(group.parent)group.parent.remove(group);}};
}
const api={create,buildVisual,terminalV,lambdaFor,sampleD,sampleFluxD,fluxPerM2s,rateFromDSD,classOf,N0};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraRainFx=api;
})(typeof globalThis!=='undefined'?globalThis:this);
