/* Traffic AI physics pins: IDM (Treiber) equilibrium and bounds, ETS2
 * time-of-day density/truck-share curves, platoon safety on the ring. */
const assert=require('assert');
const AI=require('../tools/traffic_ai');

// IDM formula: free-road accel a at rest, 0 at v0, standstill gap s0,
// monotone braking as the gap closes, hard brake near contact.
{
  const p=AI.IDM;
  assert.ok(Math.abs(AI.accel(0,0,1000,p)-p.a)<1e-4,'accel at rest free road = a');
  assert.ok(Math.abs(AI.accel(p.v0,0,1000,p))<0.01,'accel at v0 free road ~ 0');
  assert.ok(Math.abs(AI.sStar(0,0,p)-p.s0)<1e-6,'s* at standstill = s0');
  assert.ok(Math.abs(AI.accel(0,0,p.s0,p))<1e-6,'standstill equilibrium at gap s0');
  assert.ok(AI.accel(0,0,p.s0*0.5,p)<-p.a,'braking below s0');
  assert.ok(AI.accel(20,0,200,p)>AI.accel(20,0,40,p),'closer gap brakes harder');
  assert.ok(AI.accel(20,0,1000,p)>-0.01,'free road barely brakes');
  assert.ok(AI.accel(10,8,30,p)<AI.accel(10,0,30,p),'closing on leader brakes harder');
  assert.ok(AI.accel(0,0,0.3,p)<-p.b*2,'hard brake near contact');
  // research pins: benchmark + class table
  assert.equal(p.v0,30,'benchmark v0 30 m/s');assert.equal(p.T,1.5,'benchmark T 1.5 s');
  assert.equal(p.delta,4,'delta 4');
  assert.equal(p.s0,2,'s0 2 m');
  assert.equal(p.a,0.73,'benchmark a');
  assert.equal(p.b,1.67,'benchmark b');
  const car=AI.CLASS_PARAMS.car,truck=AI.CLASS_PARAMS.truck,city=AI.CLASS_PARAMS.city;
  assert.ok(Math.abs(car.v0-33.333)<0.01,'highway cars 120 km/h');
  assert.ok(Math.abs(truck.v0-22.222)<0.01,'trucks 80 km/h');
  assert.ok(Math.abs(city.v0-13.889)<0.01,'city 50 km/h');
  assert.ok(truck.T>car.T&&truck.s0>car.s0,'trucks keep larger gaps');
  assert.ok(truck.a<car.a&&truck.b<=car.b,'trucks accelerate/decelerate gentler');
}

// ETS2 time-of-day realism: rush peaks at 08:30/17:00, light nights,
// night truck share 3.5x day share.
{
  const d85=AI.densityAt(8.5),d17=AI.densityAt(17),d2=AI.densityAt(2),d12=AI.densityAt(12);
  assert.ok(d85>0.8&&d17>0.85,'rush peaks high: '+d85.toFixed(2)+'/'+d17.toFixed(2));
  assert.ok(d2<0.25,'night low: '+d2.toFixed(2));
  assert.ok(d85>d12&&d17>d12,'peaks above midday');
  assert.ok(Math.abs(AI.truckShareAt(23)-0.42)<1e-9,'night truck share 0.42');
  assert.ok(Math.abs(AI.truckShareAt(12)-0.12)<1e-9,'day truck share 0.12');
  assert.ok(AI.truckShareAt(23)/AI.truckShareAt(12)>3.4,'night trucks 3.5x');
  assert.ok(Math.abs(AI.densityAt(24+8.5)-d85)<1e-9,'hour wraps');
}

// Ring platoon: converges to uniform flow, no collisions, bounded speeds.
{
  const sim=AI.create({count:14,roadLength:300,seed:5,v0Start:15});
  let minGap=Infinity,maxV=0,nonFinite=false;
  for(let i=0;i<2400;i++){
   const tele=sim.update(0.05);
   if(!Number.isFinite(tele.meanSpeed))nonFinite=true;
   for(const v of sim.getVehicles()){
    const lead=sim.getVehicles()[(sim.getVehicles().indexOf(v)+1)%14];
    let gap=lead.x-v.x-v.length;if(gap<0)gap+=300;
    minGap=Math.min(minGap,gap);maxV=Math.max(maxV,v.v);
   }
  }
  const tele=sim.getTelemetry();
  assert.ok(!nonFinite&&Number.isFinite(tele.meanSpeed),'finite telemetry');
  assert.ok(minGap>0.5,'no collisions, gap stays positive: '+minGap.toFixed(2));
  assert.ok(tele.minGapEver>0,'ring min gap record: '+tele.minGapEver.toFixed(2));
  const speeds=sim.getVehicles().map(v=>v.v);
  assert.ok(Math.max(...speeds)-Math.min(...speeds)<3,'flow converges: spread '+(Math.max(...speeds)-Math.min(...speeds)).toFixed(2));
  assert.ok(tele.meanKmh>10&&tele.meanKmh<130,'mean speed physical: '+tele.meanKmh.toFixed(1));
  assert.ok(maxV<=33.333*1.15+0.5,'no runaway above 1.15x limit: '+maxV.toFixed(1));
  assert.ok(tele.flowVehPerHour>0&&tele.density>0,'flow/density positive');
  assert.ok(tele.truckShare>=0&&tele.truckShare<=1,'truck share bounded');
  sim.dispose();
}

// Trucks slow the mix: same ring with trucks keeps mean speed below the
// all-car ring (researched class speeds 80 vs 120 km/h).
{
  const cars=AI.create({count:12,roadLength:300,seed:9,v0Start:10,params:{v0:33.333,T:1.0,s0:2,a:1.5,b:1.5,length:4.7}});
  const mixed=AI.create({count:12,roadLength:300,seed:9,v0Start:10,hour:23});
  for(let i=0;i<1800;i++){cars.update(0.05);mixed.update(0.05);}
  assert.ok(mixed.getTelemetry().truckShare>0.2,'night mix is truck-heavy: '+mixed.getTelemetry().truckShare.toFixed(2));
  assert.ok(mixed.getTelemetry().meanSpeed<=cars.getTelemetry().meanSpeed+0.5,'trucks do not speed up the flow');
  cars.dispose();mixed.dispose();
}

console.log('PASS: traffic AI — IDM (Treiber) free-road/equilibrium/braking bounds, benchmark + class parameters (120/80/50 km/h), ETS2 density peaks 08:30/17:00 with 3.5x night trucks, ring platoon converges without collisions');
