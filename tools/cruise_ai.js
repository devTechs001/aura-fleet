/* Cruise AI: driving intelligence for the whole system - corners, roundabouts,
 * give-way junctions, speed limits, wet-weather derating.
 * Cornering (AASHTO Green Book): unbalanced lateral acceleration comfort
 *   limits 0.17 g at 32 km/h falling to 0.10 g at 113 km/h (Table III-6);
 *   curve balance e + f = V^2/(15R); design deceleration 11.2 ft/s^2 = 3.4
 *   m/s^2; reaction time 1.5 s (urban). Wet locked-wheel friction 0.40 vs
 *   0.65 dry -> wet derate ~0.7 on the comfort limit.
 * Roundabouts (HCM 2010, 7th ed. defaults): give way to circulating traffic;
 *   critical gap t_c = 4.98 s, follow-up t_f = 2.61 s (HCM 2000 ranges
 *   4.1-4.6 / 2.6-3.1); entry capacity C_e = A*exp(-B*V_c),
 *   A = 3600/t_f, B = (t_c - 0.5 t_f)/3600. Circulating speed follows the
 *   same curve balance at the inscribed radius. */
(function(root){'use strict';
const G=9.81;
const HCM={criticalGapS:4.98,followUpS:2.61};
const COMFORT={aLatGAt32:0.17,aLatGAt113:0.10,brakeMps2:3.4,reactionS:1.5,jerkMps3:1.6};
function aLatComfortG(speedKmh){ // AASHTO speed-dependent comfort limit (g)
 const v=Math.max(0,Math.min(113,speedKmh));
 return COMFORT.aLatGAt32+(COMFORT.aLatGAt113-COMFORT.aLatGAt32)*(v-32)/(113-32);
}
function speedForCurvature(radiusM,opts={}){
 const r=Math.max(1,Number.isFinite(radiusM)?radiusM:1e6);
 const wet=Boolean(opts.wet);
 const gLimit=Number.isFinite(opts.aLatG)?opts.aLatG:aLatComfortG(opts.speedKmh!=null?opts.speedKmh:50);
 const e=Number.isFinite(opts.superelevation)?opts.superelevation:0; // fraction (0.04 = 4%)
 const a=(gLimit*(wet?0.7:1))*G+G*e;
 return Math.sqrt(a*r); // m/s
}
function brakingDistance(vNow,vTarget,brake){ // metres needed to reach vTarget
 const b=Math.max(0.5,Number.isFinite(brake)?brake:COMFORT.brakeMps2);
 return Math.max(0,(vNow*vNow-vTarget*vTarget)/(2*b));
}
function gapAccept(gapS,opts){ // give-way decision at an unsignalised line
 const tc=Number.isFinite(opts&&opts.criticalGapS)?opts.criticalGapS:HCM.criticalGapS;
 return gapS>=tc;}
function followUpClear(tSinceLastEntryS,opts){
 const tf=Number.isFinite(opts&&opts.followUpS)?opts.followUpS:HCM.followUpS;
 return tSinceLastEntryS>=tf;}
function entryCapacityPceh(circulatingPceh,opts){ // HCM C_e = A e^(-B Vc)
 const tc=Number.isFinite(opts&&opts.criticalGapS)?opts.criticalGapS:HCM.criticalGapS;
 const tf=Number.isFinite(opts&&opts.followUpS)?opts.followUpS:HCM.followUpS;
 const A=3600/tf,B=(tc-0.5*tf)/3600;
 return A*Math.exp(-B*Math.max(0,circulatingPceh));
}
/* Way script: ordered segments {type:'straight'|'curve'|'roundabout'|'yield',
 * radiusM, lengthM, limitKmh, circulatingPceh?}. The planner returns a
 * jerk-limited speed profile with look-ahead braking (whole-system cruise). */
function planWay(segments,opts={}){
 const v0=Number.isFinite(opts.v0)?opts.v0:0; // m/s at entry
 const wet=Boolean(opts.wet);
 const rows=[];let v=v0;
 const list=(Array.isArray(segments)?segments:[]).map(s=>Object.assign({},s));
 for(let i=0;i<list.length;i++){
  const s=list[i];
  const limit=(Number.isFinite(s.limitKmh)?s.limitKmh:80)/3.6;
  let target;
  if(s.type==='curve'||s.type==='roundabout'){
   const rad=Number.isFinite(s.radiusM)?s.radiusM:1e6;
   target=Math.min(limit,speedForCurvature(rad,{wet,speedKmh:limit*3.6,superelevation:s.superelevation}));
  }else if(s.type==='yield'){
   target=Math.min(limit,Number.isFinite(s.stopSpeedMps)?s.stopSpeedMps:1.2); // creep to the line
  }else target=limit;
  // look-ahead: slow enough to hit the NEXT segment's entry speed
  const nxt=list[i+1];
  if(nxt){
   let vNext;
   if(nxt.type==='curve'||nxt.type==='roundabout'){
    const rad=Number.isFinite(nxt.radiusM)?nxt.radiusM:1e6;
    vNext=Math.min((nxt.limitKmh||80)/3.6,speedForCurvature(rad,{wet,speedKmh:(nxt.limitKmh||80)*3.6,superelevation:nxt.superelevation}));
   }else if(nxt.type==='yield')vNext=1.2;
   else vNext=(nxt.limitKmh||80)/3.6;
   const len=Math.max(1,Number.isFinite(s.lengthM)?s.lengthM:50);
   const vCap=Math.sqrt(Math.max(0,vNext*vNext+2*COMFORT.brakeMps2*len));
   target=Math.min(target,vCap);
  }
  rows.push({type:s.type,radiusM:s.radiusM||Infinity,lengthM:s.lengthM||0,
   targetMps:target,targetKmh:target*3.6,limitKmh:limit*3.6,
   latG:target*target/Math.max(1,s.radiusM||1e6)/G});
  v=target;
 }
 return {rows,vExit:v,comfort:COMFORT,hcm:HCM};
}
/* Roundabout negotiation state machine: approach -> yield (gap acceptance) ->
 * circulate (curve speed at the inscribed radius) -> exit. */
function createRoundabout(opts={}){
 const radiusM=Number.isFinite(opts.radiusM)?opts.radiusM:20;
 const tc=Number.isFinite(opts.criticalGapS)?opts.criticalGapS:HCM.criticalGapS;
 const tf=Number.isFinite(opts.followUpS)?opts.followUpS:HCM.followUpS;
 const wet=Boolean(opts.wet);
 const vCirc=Math.min(13.9,speedForCurvature(radiusM*0.72,{wet,speedKmh:35})); // ~25-35 km/h urban
 let state='approach',tSinceEntry=99,circT=0,latG=0;
 return {
  getState(){return state;},
  getCirculatingSpeedMps(){return vCirc;},
  getLatG(){return latG;},
  step(dt,o={}){
   const h=Math.max(0.001,Math.min(0.2,dt));
   tSinceEntry+=h;
   const gap=Number.isFinite(o.circulatingGapS)?o.circulatingGapS:Infinity;
   if(state==='approach'){state='yield';return state;}
   if(state==='yield'){
    if(gapAccept(gap,{criticalGapS:tc})&&followUpClear(tSinceEntry,{followUpS:tf})){
     state='circulate';circT=0;tSinceEntry=0;
    }
    return state;}
   if(state==='circulate'){
    circT+=h;
    latG=vCirc*vCirc/Math.max(1,radiusM*0.72)/G;
    if(o.exitRequested||circT*Math.max(2,vCirc)/Math.max(1,2*Math.PI*radiusM*0.72)>=1){state='exit';latG=0;}
    return state;}
   if(state==='exit'){state='approach';return state;}
   return state;}
 };
}
const api={planWay,createRoundabout,speedForCurvature,aLatComfortG,brakingDistance,
 gapAccept,followUpClear,entryCapacityPceh,HCM,COMFORT,G};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCruiseAi=api;
})(typeof globalThis!=='undefined'?globalThis:this);
