/* Rain physics + cabin acoustics pins: Gunn-Kinzer terminal velocities,
 * Marshall-Palmer sizes (flux-corrected steady state), researched rain noise
 * bands, closed-screen isolation vs structure-borne engine. */
const assert=require('assert');
const Rain=require('../tools/rain_fx');
const Cabin=require('../tools/cabin_acoustics');

// Gunn-Kinzer terminal velocity: v(D) = 9.65 - 10.3 e^(-0.6D) m/s.
{
  const v1=Rain.terminalV(1),v2=Rain.terminalV(2),v5=Rain.terminalV(5);
  assert.ok(Math.abs(v1-4.0)<0.3,'v(1 mm) ~ 4.0 m/s: '+v1.toFixed(2));
  assert.ok(Math.abs(v2-6.55)<0.4,'v(2 mm) ~ 6.55 m/s: '+v2.toFixed(2));
  assert.ok(Math.abs(v5-9.14)<0.3,'v(5 mm) ~ 9.1 m/s: '+v5.toFixed(2));
  assert.ok(v5>v2&&v2>v1,'terminal velocity monotone in D');
  assert.ok(Rain.terminalV(0.2)>0.5&&Rain.terminalV(0.2)<2,'drizzle drops slow');
  assert.ok(Rain.terminalV(5.5)<=9.2+1e-9,'max ~9.2 m/s at breakup');
}
// Marshall-Palmer: Lambda = 4.1 R^-0.21, N0 = 8000; rate self-consistency.
{
  assert.equal(Rain.N0,8000,'M-P N0');
  assert.ok(Math.abs(Rain.lambdaFor(1)-4.1)<1e-6,'Lambda(1)=4.1');
  assert.ok(Math.abs(Rain.lambdaFor(10)-2.528)<0.01,'Lambda(10)~2.53');
  for(const R of [1,4,15]){
   const self=Rain.rateFromDSD(R);
   assert.ok(self>R*0.7&&self<R*1.35,'rate self-consistency at '+R+': '+self.toFixed(1));
  }
  assert.ok(Rain.fluxPerM2s(15)>Rain.fluxPerM2s(4)&&Rain.fluxPerM2s(4)>Rain.fluxPerM2s(1),'flux monotone in R');
  assert.equal(Rain.classOf(0.2),'drizzle','class drizzle');
  assert.equal(Rain.classOf(1),'light','class light');
  assert.equal(Rain.classOf(4),'moderate','class moderate');
  assert.equal(Rain.classOf(15),'heavy','class heavy');
  assert.equal(Rain.classOf(60),'violent','class violent');
}
// Flakes: flux-corrected respawn settles the volume to the M-P population
// (occupancy bias corrected via N(D)*v(D) boundary sampling).
{
  const sim=Rain.create({rate:15,seed:3,count:220});
  let nonFinite=false;
  for(let i=0;i<900;i++){
   sim.update(0.05);
   for(const d of sim.drops)if(!Number.isFinite(d.D)||!Number.isFinite(d.v))nonFinite=true;
  }
  assert.ok(!nonFinite,'all flakes finite');
  const ds=sim.drops.map(d=>d.D);
  const mean=ds.reduce((a,b)=>a+b,0)/ds.length;
  assert.ok(mean>0.35&&mean<0.65,'steady mean D near M-P 0.43: '+mean.toFixed(3));
  assert.ok(ds.filter(d=>d<=0.101).length/ds.length<0.25,'no clamp pile-up (occupancy corrected)');
  for(const d of ds)assert.ok(d>=0.1-1e-9&&d<=5.5+1e-9,'D in physical bounds');
  const tele=sim.getTelemetry();
  assert.ok(tele.landed>100,'flakes land');
  assert.ok(tele.meanV>0.5&&tele.meanV<4,'population mean fall speed (small drops dominate): '+tele.meanV.toFixed(2));
  assert.ok(tele.fluxPerM2s>1000,'impact flux positive');
  sim.setRate(0.2);
  assert.equal(sim.getRate(),0.2,'rate settable');
  sim.dispose();
}
// Rain exterior noise bands (researched midpoints, dB).
{
  assert.equal(Cabin.rainDbFor('drizzle'),42.5,'drizzle 40-45 dB');
  assert.equal(Cabin.rainDbFor('light'),47.5,'light 45-50 dB');
  assert.equal(Cabin.rainDbFor('moderate'),52.5,'moderate 50-55 dB');
  assert.equal(Cabin.rainDbFor('heavy'),57.5,'heavy 55-60 dB');
  assert.equal(Cabin.rainDbFor('violent'),62.5,'violent 60-65 dB');
}
// Cabin isolation: screens closed = minimal outside noise (the user ask);
// window gap penalty 5-8 dB; engine is structure-borne (windows irrelevant).
{
  const c=Cabin.create({aperture:0});
  const closed=c.levels({rainDb:57.5,trafficDb:70,engineDb:85,speedKmh:80});
  const open=Cabin.create({aperture:1}).levels({rainDb:57.5,trafficDb:70,engineDb:85,speedKmh:80});
  assert.ok(closed.cabinDb<open.cabinDb-14,'closed screens much quieter: '+(open.cabinDb-closed.cabinDb).toFixed(1)+' dB');
  const openRain=Cabin.create({aperture:1}).levels({rainDb:57.5});
  assert.ok(openRain.cabinDb<60,'open cabin under heavy rain alone: '+openRain.cabinDb.toFixed(1));
  // engine: airborne part quiets with the screens, structure-borne drone is
  // the floor (SAE 2009-01-2138) - delta bounded, never fully silent
  const eDelta=open.sources.engine-closed.sources.engine;
  assert.ok(eDelta>8&&eDelta<22,'engine quiets with closed screens but floors: '+eDelta.toFixed(1)+' dB');
  assert.ok(closed.sources.engine>85-25,'structure-borne floor keeps a hum: '+closed.sources.engine.toFixed(1));
  assert.ok(closed.sources.engine>closed.sources.rain,'engine dominates the closed cabin');
  // gap penalty 5-8 dB at a small aperture (CarInterior 2026 vortex shedding)
  const crack=Cabin.create({aperture:0.1}).levels({rainDb:57.5});
  assert.ok(crack.cabinDb>closed.sources.rain-0.1,'crack lets rain in');
  const isoGap=Cabin.isolationAirborne(0.1);
  assert.ok(22-isoGap>=5&&22-isoGap<=8,'gap penalty 5-8 dB at 10% aperture: '+(22-isoGap).toFixed(1));
  assert.ok(Math.abs(Cabin.isolationAirborne(0)-22)<1e-9,'closed isolation 22 dB');
  assert.ok(Cabin.isolationAirborne(1)>=4,'open floor 4 dB');
  // wet roads +4 dB traffic (Minho motorway study)
  const dry=Cabin.create({aperture:0}).levels({trafficDb:70}).sources.traffic;
  const wet=Cabin.create({aperture:0}).levels({trafficDb:70,wet:true}).sources.traffic;
  assert.ok(Math.abs((wet-dry)-4)<1e-9,'wet road +4 dB');
  // acoustic glazing -6 dB airborne (SAE 2008-36-0507)
  const ag=Cabin.create({aperture:0,acousticGlass:true}).levels({rainDb:57.5});
  assert.ok(Math.abs((closed.sources.rain-ag.sources.rain)-6)<1e-9,'acoustic glass -6 dB');
  // gains usable for audio: closed cabin gain << open
  assert.ok(closed.gains.rain<open.gains.rain/2,'audio gain reflects isolation');
  // energy sum sanity
  assert.ok(Math.abs(Cabin.energySumDb([60,60])-63.01)<0.05,'+3 dB per doubling');
}

console.log('PASS: rain physics — Gunn-Kinzer 4/6.5/9.1 m/s, Marshall-Palmer Lambda + flux-corrected flakes (no occupancy pile-up), Met Office classes, researched rain bands; cabin acoustics — closed screens -14+ dB, gap +5-8 dB, engine structure-borne, wet +4 dB, acoustic glass -6 dB');
