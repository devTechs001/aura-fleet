/* Passenger figures: real head/skin (MakeHuman CC0, assets/characters/driver),
 * clothed bodies with a small joint rig — standing, walking (gait cycle at
 * researched 1.8-2.2 steps/s) and sitting transitions. Characters only: not
 * perception, not social simulation. */
(function(root){'use strict';
const humanApi=()=>typeof module!=='undefined'&&module.exports?require('../assets/characters/driver/makehuman_head'):(root.AuraScaniaHumanHead||null);
const clamp=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
const TONES={deep:0x674b3e,warm:0xb78e79,light:0xc99f89};
const JACKETS=[0x2c3e50,0x7b2d26,0x274d3c,0x5d4a6e,0xb08442,0x2f3438,0x8a6f52,0x33566b];
const TROUSERS=[0x22282e,0x2d2a26,0x3a4046,0x4a3f35,0x1d2733];
const HAIRS=[0x241a12,0x3c2c1c,0x151210,0x59463a,0x8a7a68];
let headGeom=null,eyeGeom=null;
function sharedHeadGeometry(T){
 if(!headGeom){
  const g=data=>{const b=new T.BufferGeometry();for(const [n,k,s]of[['position','position',3],['normal','normal',3],['uv','uv',2]])b.setAttribute(n,new T.Float32BufferAttribute(data[k],s));b.setIndex(data.index);return b;};
  const Human=humanApi();
  if(Human&&Human.head){headGeom=g(Human.head);eyeGeom=g(Human.eyes);}
 }
 return {headGeom,eyeGeom};
}
function build(T,opts={}){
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
 ell(group,'passenger pelvis',[0,.96,0],[.135,.10,.17],trousers);
 const torso=new T.Group();torso.name='passenger torso';torso.position.set(0,1.02,0);group.add(torso);
 seg(torso,'jacket torso',[0,.19,0],[.148,.36,.19],jacket);
 ell(torso,'jacket shoulder L',[-.175,.345,0],[.062,.058,.075],jacket);
 ell(torso,'jacket shoulder R',[.175,.345,0],[.062,.058,.075],jacket);
 seg(torso,'neck',[0,.405,0],[.048,.075,.052],skin);
 const head=new T.Group();head.name='passenger head';head.position.set(0,.56,0);head.rotation.y=-Math.PI/2;torso.add(head); // face along body forward (+z)
 let face=null,eyes=null;
 if(headGeom){face=new T.Mesh(headGeom,skin);face.name='MakeHuman anatomical head and neck';head.add(face);
 eyes=new T.Mesh(eyeGeom,new T.MeshStandardMaterial({color:0xffffff,roughness:.3}));eyes.name='fitted anatomical eye pair';head.add(eyes);}
 else{ell(head,'head placeholder',[.012,.02,0],[.102,.116,.1],skin);} // missing makehuman_head.js degrades, never crashes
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
 // Legs: hip group → thigh → knee group → shin → shoe. (Standing rest pose.)
 const legs=[];
 for(const side of[-1,1]){
  const hip=new T.Group();hip.name='hip joint';hip.position.set(side*.088,.94,0);group.add(hip);
  seg(hip,'thigh',[0,-.19,0],[.075,.21,.078],trousers);
  const knee=new T.Group();knee.name='knee joint';knee.position.set(0,-.395,0);hip.add(knee);
  ell(knee,'knee',[0,0,0],[.062,.058,.062],trousers);
  seg(knee,'shin',[0,-.19,0],[.055,.2,.058],trousers);
  ell(knee,'shoe',[.038,-.415,.0],[.105,.042,.058],shoe);
  legs.push({hip,knee,side});
 }
 let walkPhase=0,sitting=opts.seated?1:0,walkAmp=0,disposed=false;
 function applyPose(){
  const sit=sitting;
  for(const l of legs){
   // Standing: slight rest bend; seated: thigh horizontal, shin down.
   const hipX=-1.48*sit+Math.sin(walkPhase+l.side*Math.PI)*.52*walkAmp*(1-sit*.6);
   const kneeX=.10*sit+1.52*sit+Math.max(0,Math.sin(walkPhase+l.side*Math.PI+Math.PI))*.75*walkAmp*(1-sit*.6);
   l.hip.rotation.x=hipX;
   l.knee.rotation.x=Math.min(2.1,kneeX);
  }
  for(const a of arms){
   a.shoulder.rotation.x=.18*sit+(-Math.sin(walkPhase+a.side*Math.PI)*.42*walkAmp)*(1-sit*.7);
   a.elbow.rotation.x=-.35*sit-.25-Math.max(0,Math.sin(walkPhase+a.side*Math.PI))*.35*walkAmp*(1-sit*.7);
   a.shoulder.rotation.z=a.side*.08;
  }
  group.position.y=(opts.baseY||0)-.42*sit-((1-sit)*Math.abs(Math.sin(walkPhase*2))*.022*walkAmp);
  torso.rotation.x=.02*sit+.045*walkAmp;
  torso.scale.x=1+Math.sin(walkPhase*2)*.006*walkAmp;
 }
 applyPose();
 return {group,head,torso,arms,legs,
  setWalkPhase(p){walkPhase=Number.isFinite(p)?p:0;applyPose();return walkPhase;},
  setWalkAmount(a){walkAmp=clamp(a,0,1);applyPose();return walkAmp;},
  setSitting(t){sitting=clamp(t,0,1);applyPose();return sitting;},
  getSitting:()=>sitting,
  setLook(yaw,pitch){head.rotation.set(clamp(pitch||0,-.6,.6),-Math.PI/2+clamp(yaw||0,-1,1),0);},
  update(dt){if(walkAmp>0){walkPhase+=dt*2*Math.PI*1.05;applyPose();}},
  dispose(){if(disposed)return;disposed=true;for(const m of[skin,jacket,trousers,hairMat,shoe].concat(eyes?[eyes.material]:[]))m.dispose();group.traverse(o=>{if(o.geometry&&o.geometry!==headGeom&&o.geometry!==eyeGeom)o.geometry.dispose();});if(group.parent)group.parent.remove(group);}
 };
}
const api={build,TONES,JACKETS,TROUSERS,HAIRS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraPassengerFigures=api;
})(typeof globalThis!=='undefined'?globalThis:this);
