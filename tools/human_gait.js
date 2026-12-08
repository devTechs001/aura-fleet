/* Human gait engine: researched walking mechanics shared by every figure.
 * Sources (docs/research/human_gait.md):
 * - Rancho Los Amigos gait phases: stance 60-61% (IC 0%, loading 0-10%,
 *   midstance 10-30%, terminal stance 30-50%, preswing 50-60%), swing
 *   39-40% (initial 60-73%, mid 73-87%, terminal 87-100%); double support
 *   ~20% of the cycle (two 10% windows).
 * - Stride 1.4-1.7 m at comfortable speed, increasing LOGARITHMICALLY with
 *   speed while cadence rises linearly (Musculoskeletal Key, gait review).
 * - Comfortable speed 1.2-1.4 m/s; cadence 90-120 steps/min, 115-120 at
 *   comfortable pace; walking speed = step length x cadence.
 * - Joint sagittal arcs: hip +30 deg flexion at heel strike to -10 deg
 *   extension at terminal stance (~40 deg arc); knee 0-5 deg at contact,
 *   15-20 deg loading-response flexion, ~60 deg peak in initial swing;
 *   ankle neutral at contact, ~10 deg dorsiflexion at heel rise, 15-20 deg
 *   plantarflexion at toe-off.
 * - Seated coach passengers: cushion 39-50 cm above floor, backrest recline
 *   105-125 deg seat-to-back (15-25 deg from vertical), hip 95-120 deg,
 *   knee 95-135 deg (Rebiffe), feet flat.
 * Stride fit: strideM(v) = 0.25 + 1.35*ln(1+v) m -> 1.43 m at 1.4 m/s
 * (step 0.72 m, cadence 117 spm inside the researched 115-120 band).
 * The phase rate is ALWAYS coupled to ground speed (v = step x cadence), so
 * planted feet stay planted: no skating. */
(function(root){'use strict';
const GAIT=Object.freeze({
  strideBaseM:0.25, strideLogGain:1.35,
  stanceFraction:0.61, swingFraction:0.39, doubleSupportFraction:0.10,
  comfortSpeedMps:1.4, cadenceSpmAtComfort:117,
  hipFlexAtContactDeg:30, hipExtAtTerminalDeg:-10,
  kneeAtContactDeg:5, kneeLoadingDeg:18, kneeSwingPeakDeg:60,
  ankleHeelRiseDfDeg:10, ankleToeOffPfDeg:20,
  armSwingDeg:18, pelvisRotationDeg:4, pelvisDropDeg:4,
  comSwayM:0.024, comBobM:0.045, shoulderWidthM:0.37,
  seatedCushionM:0.43, seatedBackrestDeg:15, seatedHipDeg:100, seatedKneeDeg:100
});
function clamp(v,a,b){return Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;}
function strideM(v){ // metres per full gait cycle (two steps), log-increasing
  return GAIT.strideBaseM+GAIT.strideLogGain*Math.log(1+Math.max(0,v));
}
function stepFreqHz(v){ // steps per second = 2v/stride; cadence x2 is spm
  return 2*Math.max(0,v)/strideM(v);
}
function cadenceSpm(v){return stepFreqHz(v)*60;}
function cycleS(v){const f=stepFreqHz(v);return f>1e-6?2/f:Infinity;} // seconds per cycle
// Smooth keyframe interpolation over phase phi in [0,1).
function keyframes(pairs){
  return function(phi){
    const p=((phi%1)+1)%1;
    for(let i=0;i<pairs.length-1;i++){
      const [t0,y0]=pairs[i],[t1,y1]=pairs[i+1];
      if(p>=t0&&p<=t1){
        const u=(p-t0)/Math.max(1e-6,t1-t0);
        const s=u*u*(3-2*u); // smoothstep
        return y0+(y1-y0)*s;
      }
    }
    return pairs[pairs.length-1][1];
  };
}
// One leg's sagittal joint angles in DEGREES across its own cycle
// (phi=0 at that leg's heel strike). Sign: hip + = flexion forward,
// knee + = flexion, ankle + = dorsiflexion.
const hipDeg=keyframes([[0,30],[0.10,22],[0.30,2],[0.50,-10],[0.60,-4],[0.73,18],[0.87,30],[1,30]]);
const kneeDeg=keyframes([[0,5],[0.10,18],[0.30,5],[0.50,22],[0.60,40],[0.73,60],[0.87,28],[1,5]]);
const ankleDeg=keyframes([[0,0],[0.05,-8],[0.25,2],[0.45,10],[0.55,-2],[0.60,-20],[0.70,-5],[0.85,2],[1,0]]);
// Full-body pose for phase phi (LEFT leg at phi, RIGHT leg at phi+0.5).
function pose(phi,opts={}){
  const amp=clamp(Number.isFinite(opts.amount)?opts.amount:1,0,1);
  const sit=clamp(Number.isFinite(opts.seated)?opts.seated:0,0,1);
  const strideScale=clamp(Number.isFinite(opts.strideScale)?opts.strideScale:1,0.85,1.2);
  const swing=amp*(1-sit);
  const legSide=(ph)=>({
    hip:hipDeg(ph)*Math.PI/180*swing*strideScale,
    knee:Math.max(0,kneeDeg(ph)*Math.PI/180)*swing,
    ankle:ankleDeg(ph)*Math.PI/180*swing
  });
  const seated=Object.freeze({hip:-1.52,knee:1.48,ankle:0.06});
  // Build properly (leg phase in turns):
  const left=legSide(phi),right=legSide(phi+0.5);
  const blend=(walkV,sitV)=>walkV*(1-sit)+sitV*sit;
  const out={
    leftLeg:{hip:blend(left.hip,seated.hip),knee:blend(left.knee,seated.knee),ankle:blend(left.ankle,seated.ankle)},
    rightLeg:{hip:blend(right.hip,seated.hip),knee:blend(right.knee,seated.knee),ankle:blend(right.ankle,seated.ankle)},
    // Arms counter-swing the same-side leg (researched ~18 deg).
    leftArm:{shoulder:-Math.sin(Math.PI*2*phi)*GAIT.armSwingDeg*Math.PI/180*swing-0.30*sit,
             elbow:-0.32-0.18*swing*0.5-0.22*sit},
    rightArm:{shoulder:-Math.sin(Math.PI*2*(phi+0.5))*GAIT.armSwingDeg*Math.PI/180*swing-0.30*sit,
              elbow:-0.32-0.18*swing*0.5-0.22*sit},
    trunk:{recline:-GAIT.seatedBackrestDeg*Math.PI/180*sit+0.035*swing,
           bobM:(1-sit)*GAIT.comBobM*Math.abs(Math.sin(Math.PI*2*phi))*amp,
           swayM:(1-sit)*-GAIT.comSwayM*Math.sin(Math.PI*2*phi)*amp,
           pelvisRot:GAIT.pelvisRotationDeg*Math.PI/180*Math.sin(Math.PI*2*phi)*swing,
           pelvisDrop:-GAIT.pelvisDropDeg*Math.PI/180*Math.sin(Math.PI*2*phi)*swing},
    head:{pitch:GAIT.seatedBackrestDeg*Math.PI/180*sit*0.8-0.02*swing}
  };
  return out;
}
// Phase advance for ground coupling: dPhase/dt = v/stride (cycles/s), so the
// foot that plants at heel strike travels backward relative to the body at
// exactly v and stays planted through stance (no skating).
function phaseRateHz(v,strideScale=1){return Math.max(0,v)/Math.max(0.2,strideM(v)*strideScale);}
const api={GAIT,strideM,stepFreqHz,cadenceSpm,cycleS,hipDeg,kneeDeg,ankleDeg,pose,phaseRateHz,keyframes,clamp};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraHumanGait=api;
})(typeof globalThis!=='undefined'?globalThis:this);
