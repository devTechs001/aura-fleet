/* Passenger figures: real head/skin (MakeHuman CC0, assets/characters/driver),
 * clothed bodies with an ankle-jointed rig driven by the researched human gait
 * engine (tools/human_gait.js): speed-coupled cadence (v = step x cadence, no
 * foot skating), heel-strike/toe-off ankle pitch, stance knee flexion, pelvis
 * bob/sway/rotation, counter-swinging arms and level head. Seated poses follow
 * coach-seat anthropometry (cushion 39-50 cm, backrest 15-25 deg recline, hip
 * 95-120 deg, knee 95-135 deg, feet flat). Characters only: not perception,
 * not social simulation. */
(function(root){'use strict';
const Human=typeof module!=='undefined'&&module.exports?require('../assets/characters/driver/makehuman_head'):root.AuraScaniaHumanHead;
const Gait=typeof module!=='undefined'&&module.exports?require('./human_gait'):root.AuraHumanGait;
const clamp=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
const TONES={deep:0x674b3e,warm:0xb78e79,light:0xc99f88};
const JACKETS=[0x2c3e50,0x7b2d26,0x274d3c,0x5d4a6e,0xb08442,0x2f3438,0x8a6f52,0x33566b];
const TROUSERS=[0x22282e,0x2d2a26,0x3a4046,0x4a3f35,0x1d2733];
const HAIRS=[0x241a12,0x3c2c1c,0x151210,0x59463a,0x8a7a68];
let headGeom=null,eyeGeom=null;
function sharedHeadGeometry(T){
 if(!headGeom){
  const g=data=>{const b=new T.BufferGeometry();for(const [n,k,s]of[['position','position',3],['normal','normal',3],['uv','uv',2]])b.setAttribute(n,new T.Float32BufferAttribute(data[k],s));b.setIndex(data.index);return b;};
  headGeom=g(Human.head);eyeGeom=g(Human.eyes);
 }
 return {headGeom,eyeGeom};
}
function build(T,opts={}) {
 const {headGeom,eyeGeom}=sharedHeadGeometry(T);
 const rnd=opts.seed||1,seeded=k=>((Math.sin(rnd*91.7+k*37.3)*43758.5453)%1+1)%1;
 const skin=new T.MeshStandardMaterial({color:TONES[opts.skinTone]||Object.values(TONES)[Math.floor(seeded(1)*3)],roughness:.6});
 const jacket=new T.MeshStandardMaterial({color:opts.jacket||JACKETS[Math.floor(seeded(2)*JACKETS.length)],roughness:.82});
 const trousers=new T.MeshStandardMaterial({color:opts.trousers||TROUSERS[Math.floor(seeded(3)*TROUSERS.length)],roughness:.85});
 const hairMat=new T.MeshStandardMaterial({color:opts.hair||HAIRS[Math.floor(seeded(4)*HAIRS.length)],roughness:.6});
 const shoe=new T.MeshStandardMaterial({color:0x171c21,roughness:.5});
 const group=new T.Group();group.name='passenger figure';
 const ell=(parent,name,at,scale,mat)=>{const m=new T.Mesh(new T.SphereGeometry(1,12,9),mat);m.name=name;m.position.set(...at);m.scale.set(...scale);parent.add(m);return m;};
 const seg=(parent,name,at,scale,mat)=>{const m=new T.Mesh(new T.CylinderGeometry(1,1,1,10),mat);m.name=name;m.position.set(...at);m.scale.set(...scale);parent.add(m);return m;};
 // Pelvis + torso (jacket), neck, real head with eyes, hair + brows.
 const pelvis=ell(group,'passenger pelvis',[0,.96,0],[.135,.10,.17],trousers);
 const torso=new T.Group();torso.name='passenger torso';torso.position.set(0,1.02,0);group.add(torso);
 seg(torso,'jacket torso',[0,.19,0],[.148,.36,.19],jacket);
 ell(torso,'jacket shoulder L',[-.175,.345,0],[.062,.058,.075],jacket);
 ell(torso,'jacket shoulder R',[.175,.345,0],[.062,.058,.075],jacket);
 seg(torso,'neck',[0,.405,0],[.048,.075,.052],skin);
 const head=new T.Group();head.name='passenger head';head.position.set(0,.56,0);head.rotation.y=-Math.PI/2;torso.add(head); // face along body forward (+z)
 const face=new T.Mesh(headGeom,skin);face.name='MakeHuman anatomical head and neck';head.add(face);
 const eyes=new T.Mesh(eyeGeom,new T.MeshStandardMaterial({color:0xffffff,roughness:.3}));eyes.name='fitted anatomical eye pair';head.add(eyes);
 const hair=new T.Mesh(new T.SphereGeometry(1,16,11,0,Math.PI*2,0,Math.PI*.62),hairMat);hair.name='passenger hair';hair.position.set(-.030,.025,0);hair.scale.set(.108,.115,.105);head.add(hair);
 for(const side of[-1,1]){ell(head,'hair sideburn',[.046,.002,side*.093],[.028,.038,.008],hairMat);const b=new T.Mesh(new T.TorusGeometry(.021,.0045,5,10,1.15),hairMat);b.name='eyebrow';b.position.set(.080,.027,side*.033);b.rotation.set(Math.PI/2,0,side>0?-.55:.55);head.add(b);}
 // Arms: shoulder group → sleeve → elbow group → forearm → hand.
 const arms=[];
 for(const side of[-1,1]){
  const shoulder=new T.Group();shoulder.name='shoulder joint';shoulder.position.set(side*.185,.335,0);torso.add(shoulder);
  seg(shoulder,'upper sleeve',[0,-.145,0],[.052,.155,.052],jacket);
  const elbow=new T.Group();elbow.name='elbow joint';elbow.position.set(0,-.295,0);shoulder.add(elbow);
  ell(elbow,'elbow',[0,0,0],[.042,.042,.042],skin);
  seg(elbow,'forearm',[0,-.135,0],[.038,.14,.04],skin);
  ell(elbow,'hand',[0,-.295,0],[.032,.052,.038],skin);
  arms.push({shoulder,elbow,side});
 }
 // Legs: hip group → thigh → knee group → shin → ANKLE group → shoe. The
 // ankle pitch carries heel strike and toe-off from the gait engine.
 const legs=[];
 for(const side of[-1,1]){
  const hip=new T.Group();hip.name='hip joint';hip.position.set(side*.088,.94,0);group.add(hip);
  seg(hip,'thigh',[0,-.19,0],[.075,.21,.078],trousers);
  const knee=new T.Group();knee.name='knee joint';knee.position.set(0,-.395,0);hip.add(knee);
  ell(knee,'knee',[0,0,0],[.062,.058,.062],trousers);
  seg(knee,'shin',[0,-.19,0],[.055,.2,.058],trousers);
  const ankle=new T.Group();ankle.name='ankle joint';ankle.position.set(0,-.395,0);knee.add(ankle);
  ell(ankle,'shoe',[.038,-.020,.0],[.105,.042,.058],shoe);
  legs.push({hip,knee,ankle,side});
 }
 // Research-driven variation: every figure has its own stride scale (±7%) and
 // gait phase offset — crowds never march in lockstep.
 const strideScale=0.93+seeded(7)*0.14;
 let walkPhase=seeded(11)%1,sitting=opts.seated?1:0,walkAmp=0,disposed=false;
 let walkSpeed=Number.isFinite(opts.walkSpeed)?opts.walkSpeed:1.2;
 let basePos=[0,opts.baseY||0,0],cushionY=Number.isFinite(opts.cushionY)?opts.cushionY:null;
 let manualLook=false,lookYaw=0,lookPitch=0;
 function surfaceY(){
  // Seated: hip joint rides 0.07 m above the cushion top (gluteal tissue),
  // so groupY = cushion + 0.07 - 0.94. Floor-only fallback keeps feet flat
  // on the floor (ankle 0.07 above floor, shin 0.395, hip offset 0.94).
  const seatY=cushionY!=null?cushionY+0.07-0.94:(basePos[1]-0.475);
  return seatY*sitting+basePos[1]*(1-sitting);
 }
 function applyPose(){
  const P=Gait.pose(walkPhase,{amount:walkAmp,seated:sitting,strideScale});
  for(let i=0;i<legs.length;i++){
   const L=legs[i],j=i===0?P.leftLeg:P.rightLeg;
   L.hip.rotation.x=j.hip;L.knee.rotation.x=Math.min(2.2,j.knee);L.ankle.rotation.x=j.ankle;
  }
  for(let i=0;i<arms.length;i++){
   const a=arms[i],j=i===0?P.leftArm:P.rightArm;
   a.shoulder.rotation.x=j.shoulder;a.elbow.rotation.x=j.elbow;a.shoulder.rotation.z=a.side*.08;
  }
  torso.rotation.x=P.trunk.recline;torso.rotation.y=P.trunk.pelvisRot*0.6;torso.rotation.z=P.trunk.pelvisDrop*(1-sitting);
  torso.position.x=P.trunk.swayM*0.7;torso.position.y=1.02+P.trunk.bobM*0.35;
  pelvis.position.x=P.trunk.swayM;
  group.position.x=basePos[0]+P.trunk.swayM*0.3;
  group.position.y=surfaceY()+P.trunk.bobM*(1-sitting);
  group.position.z=basePos[2];
  if(!manualLook)head.rotation.set(P.head.pitch,-Math.PI/2+lookYaw,0);
 }
 applyPose();
 return {group,head,torso,arms,legs,
  setWalkPhase(p){walkPhase=Number.isFinite(p)?p:0;applyPose();return walkPhase;},
  setWalkAmount(a){walkAmp=clamp(a,0,1);applyPose();return walkAmp;},
  setWalkSpeed(v){walkSpeed=Number.isFinite(v)?Math.max(0,v):0;return walkSpeed;},
  getWalkSpeed:()=>walkSpeed,
  getStrideScale:()=>strideScale,
  setSitting(t){sitting=clamp(t,0,1);applyPose();return sitting;},
  getSitting:()=>sitting,
  setSurface(y){basePos[1]=Number.isFinite(y)?y:0;applyPose();return basePos[1];},
  setCushionY(y){cushionY=Number.isFinite(y)?y:null;applyPose();return cushionY;},
  setPosition(x,y,z){basePos=[Number.isFinite(x)?x:0,Number.isFinite(y)?y:0,Number.isFinite(z)?z:0];applyPose();},
  setLook(yaw,pitch){manualLook=true;lookYaw=clamp(yaw||0,-1,1);lookPitch=clamp(pitch||0,-.6,.6);head.rotation.set(lookPitch,-Math.PI/2+lookYaw,0);},
  clearLook(){manualLook=false;applyPose();},
  update(dt){
   if(disposed)return;
   const step=Number.isFinite(dt)?Math.max(0,Math.min(0.1,dt)):0;
   if(walkAmp>0&&sitting<1&&walkSpeed>0.01){
    // Speed-coupled phase: one gait cycle per stride length travelled, so a
    // planted foot stays planted (researched v = step x cadence).
    walkPhase+=step*Gait.phaseRateHz(walkSpeed,strideScale);
    walkPhase%=1;
   }
   applyPose();
  },
  dispose(){if(disposed)return;disposed=true;for(const m of[skin,jacket,trousers,hairMat,shoe,eyes.material])m.dispose();group.traverse(o=>{if(o.geometry&&o.geometry!==headGeom&&o.geometry!==eyeGeom)o.geometry.dispose();});if(group.parent)group.parent.remove(group);}
 };
}
const api={build,TONES,JACKETS,TROUSERS,HAIRS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraPassengerFigures=api;
})(typeof globalThis!=='undefined'?globalThis:this);
