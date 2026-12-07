/* Passenger flow: researched bus-stop dwell and walking mechanics. Not a
 * cognitive or social simulation — deterministic physical bounds only.
 *
 * Dwell research (bus stop service time, seconds):
 *   Dueker/TriMet (Portland AVL/APC): DT = 5.136 + 3.481*B - 0.04*B^2
 *                                        + 1.701*A - 0.031*A^2
 *   TriMet OLS: 5.14 + 3.48*B - 0.04*B^2 + 1.70*A - 0.031*A^2
 *   Levinson (1983): DT = 5.0 + 2.75*(B+A)
 *   Observed dwells: mean ~12.5 s, min 2.0 s, max 300 s; door cycle ~5.14 s
 *   constant (open + close). All-door boarding saves ~6.5 s/stop (LA 2019).
 * Walking research (FHWA/MUTCD + UK older-adult cohort):
 *   design crossing speed 1.2 m/s; comfortable range 0.77-1.3 m/s; older
 *   less-capable 0.77-0.9 m/s; curb startup 1.9-2.5 s; gait ~1.8-2.2
 *   steps/s at normal pace.
 * ASSUMPTION (unsourced): intercity luggage adds ~2.0 s per bag-carrying
 * passenger on boarding, applied as a documented factor. */
(function(root){'use strict';
const clamp=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
const WALK_MEAN=1.2,WALK_MIN=0.55,WALK_MAX=2.4,STARTUP_S=1.9,STARTUP_OLDER_S=2.5;
const DWELL_MIN=2.0,DWELL_MAX=300,DOOR_OPEN_S=2.5,DOOR_CLOSE_S=2.64,DOOR_CYCLE_S=DOOR_OPEN_S+DOOR_CLOSE_S;
function dwellDueker(B,A){
 B=clamp(B,0,60);A=clamp(A,0,60);
 return clamp(5.136+3.481*B-0.04*B*B+1.701*A-0.031*A*A,DWELL_MIN,DWELL_MAX);
}
function dwellLevinson(B,A){return clamp(5.0+2.75*(clamp(B,0,60)+clamp(A,0,60)),DWELL_MIN,DWELL_MAX);}
function create(opts={}){
 const boarding=Math.max(0,Math.min(60,Math.round(opts.boarding||0)));
 const alighting=Math.max(0,Math.min(60,Math.round(opts.alighting||0)));
 const luggage=Math.max(0,Math.min(1,Number.isFinite(opts.luggageRatio)?opts.luggageRatio:0));
 const walkSpeed=clamp(opts.walkSpeed||WALK_MEAN,WALK_MIN,WALK_MAX);
 const older=Boolean(opts.older);
 const startup=older?STARTUP_OLDER_S:STARTUP_S;
 const bagFactor=1+luggage*2.0; // seconds per boarding passenger, ASSUMPTION
 const service=dwellDueker(boarding,alighting)-DOOR_CYCLE_S+ (boarding*luggage*2.0);
 const dwellTotal=clamp(DOOR_OPEN_S+Math.max(0,service)+DOOR_CLOSE_S,DWELL_MIN,DWELL_MAX);
 let clock=0,started=false,disposed=false;
 const events=[],schedule=[];
 function buildSchedule(){
  schedule.length=0;
  const serviceT=Math.max(1e-6,dwellTotal-DOOR_CYCLE_S),spacing=serviceT/Math.max(1,boarding);
  const walkDistance=Number.isFinite(opts.walkDistance)?clamp(opts.walkDistance,1,12):4.0;
  const walkTime=startup+walkDistance/walkSpeed;
  for(let i=0;i<boarding;i++){
   const tDoor=DOOR_OPEN_S+(i+0.5)*spacing;
   schedule.push({index:i,tAppear:Math.max(0,tDoor-walkTime),tDoor,tSeated:tDoor+1.5,walkDistance,walkTime,carriesBag:i<Math.round(boarding*luggage)});
  }
  return schedule;
 }
 function phase(){
  if(!started)return'idle';
  if(clock<DOOR_OPEN_S)return'doors_open';
  if(clock<dwellTotal-DOOR_CLOSE_S)return'service';
  if(clock<dwellTotal)return'doors_closing';
  return'ready';
 }
 function update(dt){
  if(disposed||!started)return getTelemetry();
  const t=clamp(dt,0,0.1);clock=Math.min(dwellTotal,clock+t);
  const ph=phase();
  if(ph==='doors_closing'&&events.indexOf('doors_closing')<0)events.push('doors_closing');
  if(ph==='ready'&&events.indexOf('ready')<0)events.push('ready');
  return getTelemetry();
 }
 function getTelemetry(){
  const serviceT=Math.max(0,dwellTotal-DOOR_CYCLE_S);
  const done=clock<DOOR_OPEN_S?0:Math.min(1,(clock-DOOR_OPEN_S)/Math.max(1e-6,serviceT));
  return {
   phase:phase(),clock,dwellTotal,dwellRemaining:Math.max(0,dwellTotal-clock),
   serviceSeconds:serviceT,
   paxBoarding:boarding,paxAlighting:alighting,
   paxProgress:done,paxSeated:Math.round(boarding*done),
   paxAboard:(Number.isFinite(opts.paxStart)?opts.paxStart:0)+Math.round(boarding*done)-Math.round(alighting*done),
   walkSpeed,startup,bagFactor,doorCycleSeconds:DOOR_CYCLE_S,
   // telemetry columns (roadmap contract)
   pax:(Number.isFinite(opts.paxStart)?opts.paxStart:0)+Math.round(boarding*done)-Math.round(alighting*done),
   dwellS:started?Number((dwellTotal-clock).toFixed(3)):0
  };
 }
 return {
  update,start(){started=true;clock=0;events.length=0;events.push('doors_open');buildSchedule();return getTelemetry();},
  getTelemetry,events,schedule,
  dispose(){disposed=true;}
 };
}
const api={create,dwellDueker,dwellLevinson,constants:Object.freeze({WALK_MEAN,WALK_MIN,WALK_MAX,STARTUP_S,STARTUP_OLDER_S,DWELL_MIN,DWELL_MAX,DOOR_OPEN_S,DOOR_CLOSE_S,DOOR_CYCLE_S})};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraPassengerFlow=api;
})(typeof globalThis!=='undefined'?globalThis:this);
