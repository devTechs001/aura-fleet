/* Passenger flow physical bounds: researched dwell equation clamps, walking
 * speed range, monotone service time, telemetry columns. */
const assert=require('assert');
const PF=require('../tools/passenger_flow');

// Dwell equation bounds (Dueker/TriMet clamps: observed min 2 s, max 300 s).
{
  assert.ok(PF.dwellDueker(0,0)>=PF.constants.DWELL_MIN-1e-9,'empty stop still has the door cycle');
  assert.ok(PF.dwellDueker(0,0)<=PF.constants.DOOR_CYCLE_S+0.2,'empty dwell ≈ door cycle');
  for(let b=0;b<=60;b+=3)for(let a=0;a<=60;a+=7){
    const d=PF.dwellDueker(b,a);
    assert.ok(d>=PF.constants.DWELL_MIN-1e-9,'dwell floor');
    assert.ok(d<=PF.constants.DWELL_MAX+1e-9,'dwell ceiling');
    assert.ok(Number.isFinite(d),'finite');
  }
  // Mean stop (1.2 board + 1.3 alight) lands near the 12.5 s observed mean.
  const mean=PF.dwellDueker(1.2,1.28);
  assert.ok(mean>8&&mean<17,'mean dwell near observed 12.5 s: '+mean.toFixed(2));
  // Monotone in activity up to the quadratic turning point (~43 boardings).
  for(let b=1;b<=40;b++)assert.ok(PF.dwellDueker(b,0)>=PF.dwellDueker(b-1,0)-1e-9,'monotone in boardings at '+b);
  for(let a=1;a<=27;a++)assert.ok(PF.dwellDueker(0,a)>=PF.dwellDueker(0,a-1)-1e-9,'monotone in alightings at '+a);
  assert.ok(PF.dwellLevinson(3,2)>=PF.constants.DWELL_MIN,'levinson fallback bounds');
}

// Walking: researched range clamp and defaults.
{
  const c=PF.constants;
  assert.ok(c.WALK_MEAN===1.2,'MUTCD design speed 1.2 m/s');
  assert.ok(c.STARTUP_OLDER_S>c.STARTUP_S,'older curb startup slower');
  const slow=PF.create({boarding:1,walkSpeed:0.1});
  assert.ok(slow.getTelemetry().walkSpeed>=c.WALK_MIN-1e-9,'walk speed clamped low');
  const fast=PF.create({boarding:1,walkSpeed:99});
  assert.ok(fast.getTelemetry().walkSpeed<=c.WALK_MAX+1e-9,'walk speed clamped high');
}

// Timeline + telemetry columns (roadmap contract: pax, dwellS).
{
  const f=PF.create({boarding:10,alighting:4,paxStart:20,luggageRatio:0.3});
  const t0=f.start();
  assert.equal(t0.phase,'doors_open','starts with doors opening');
  assert.equal(t0.pax,20,'starts at paxStart');
  assert.ok(f.schedule.length===10,'one schedule slot per boarding');
  for(const s of f.schedule){
    assert.ok(s.tAppear>=0&&s.tDoor>s.tAppear&&s.tSeated>s.tDoor,'schedule ordered');
    assert.ok(s.walkTime>1.9&&s.walkTime<12,'walk time physical: '+s.walkTime.toFixed(2));
    assert.ok(s.walkDistance>0&&s.walkDistance<=12,'walk distance bounded');
  }
  let tele=null,inRange=true;
  for(let i=0;i<2000;i++){tele=f.update(0.05);if(tele.pax<20||tele.pax>26)inRange=false;if(tele.phase==='ready')break;}
  assert.ok(inRange,'pax stays within start+board-alight bounds');
  assert.ok(Object.hasOwn(tele,'pax')&&Object.hasOwn(tele,'dwellS'),'telemetry columns present');
  assert.ok(tele.dwellS>=0&&tele.dwellS<=tele.dwellTotal+1e-9,'dwellS in range');
  assert.equal(tele.phase,'ready','timed out to ready');
  assert.ok(f.events.includes('doors_open')&&f.events.includes('ready'),'door lifecycle events');
  assert.ok(Math.abs(tele.pax-26)<3||tele.pax===26,'pax converges to start+board-alight: '+tele.pax);
}

// Luggage factor is a documented assumption and adds time monotonically.
{
  const noBag=PF.create({boarding:6,luggageRatio:0}).start().dwellTotal;
  const bags=PF.create({boarding:6,luggageRatio:1}).start().dwellTotal;
  assert.ok(bags>noBag,'luggage extends dwell (assumption factor)');
}

console.log('PASS: passenger flow dwell bounds (Dueker/Levinson clamps, mean ~12.5 s), walking speed range, schedule ordering, telemetry pax/dwellS columns, luggage assumption');
