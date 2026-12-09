/* Original posed uniform/steering with MakeHuman CC0 head/eyes; see assets/characters/driver/CREDITS.md. Not OEM ergonomics or driving physics. */
(function(root){'use strict';
const lifeApi=()=>typeof module!=='undefined'&&module.exports?require('./driver_life'):(root.AuraDriverLife||null);
const humanApi=()=>typeof module!=='undefined'&&module.exports?require('../assets/characters/driver/makehuman_head'):(root.AuraScaniaHumanHead||null);
// Call-time resolution + neutral fallback: never crash when a shared script
// loads later (or is missing) — same contract as tools/touring_driver.js.
const NO_LIFE=Object.freeze({create:()=>{const s=Object.freeze({breath:0,yaw:0,pitch:0,blink:0,action:'forward'});return Object.freeze({update:()=>s,react:()=>false,setPersonality:id=>id,setEnabled:()=>false,setReducedMotion:()=>false,setSuspended:()=>{},getState:()=>({...s,clock:0,blinkCount:0,enabled:false,reducedMotion:false,suspended:false,personality:'professional'}),dispose(){}});}});
const clamp=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):0;
 const HANDWHEEL_LIMIT=3*Math.PI;/* researched 2026-12-08: real buses steer 2–3 turns lock-to-lock (ratios 15–20:1); the pinned ±3π = 540° = 3 turns ≈ 17:1 at 32° road lock — a real-bus value, kept. */
function solveSteering(value,axles,track=2.16){const raw=clamp(value,-1,1),input=Math.abs(raw)<.02?0:raw,front=input*32*Math.PI/180,L=axles.front-axles.drive,curvature=Math.tan(front)/L;const angle=(x,z)=>!curvature||x===axles.drive?0:Math.atan((x-axles.drive)*curvature/(1+z*curvature));return {input,handwheel:-input*HANDWHEEL_LIMIT,front,tag:angle(axles.tag,0),curvature,radius:curvature?1/Math.abs(curvature):null,wheels:['front','drive','tag'].flatMap(axle=>[-1,1].map(side=>({axle,side,angle:angle(axles[axle],side*track/2)})))};}
function build(T,cockpit,wheelMount,handwheel){
 const group=new T.Group();group.name='posed touring coach driver';group.userData={partId:'cockpit',design:'MakeHuman CC0 anatomical head/photographic albedo; original posed uniform body and assisted hand regrip; not a specific real person'};cockpit.add(group);
 const mat=(color,roughness=.78)=>new T.MeshStandardMaterial({color,roughness});const skin=mat(0x875338),shirt=mat(0x294957),trousers=mat(0x1a2531),shoe=mat(0x171c21,.43),white=mat(0xe4d7c0),belt=mat(0x20262b),metal=mat(0x77838a,.35);
 function ellipsoid(parent,name,at,scale,material){const mesh=new T.Mesh(new T.SphereGeometry(1,24,16),material);mesh.name=name;mesh.position.set(...at);mesh.scale.set(...scale);parent.add(mesh);return mesh;}
 function link(parent,name,a,b,r1,r2,material){const mesh=new T.Mesh(new T.CylinderGeometry(r2,r1,1,16),material);mesh.name=name;parent.add(mesh);place(mesh,a,b);return mesh;}
 function place(mesh,a,b){const d=new T.Vector3().subVectors(b,a);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.scale.y=d.length();mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());}
 const v=(x,y,z)=>new T.Vector3(x,y,z),hip=v(4.96,1.53,-.72);
 ellipsoid(group,'uniform seated pelvis',hip.toArray(),[.16,.12,.205],trousers);
 // Ring-lofted shirt: shaped hem, waist, chest, shoulders and open neck, with millimetre cloth folds.
 const rings=[[1.53,.115,.175],[1.59,.119,.181],[1.68,.133,.198],[1.78,.135,.207],[1.88,.125,.214],[1.945,.104,.211],[1.985,.077,.130],[2.01,.056,.064]],positions=[],uvs=[],indices=[],segments=40;
 for(let j=0;j<rings.length;j++){const [y,depth,width]=rings[j];for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2,fold=(j===0||j===rings.length-1)?0:Math.sin(a*7+j*1.9)*.0018;positions.push(4.88+Math.cos(a)*(depth+fold),y,-.72+Math.sin(a)*(width+fold));uvs.push(i/segments,j/(rings.length-1));}}
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+1,c=a+segments+1,d=c+1;indices.push(a,c,b,b,c,d);}
 const torsoGeometry=new T.BufferGeometry();torsoGeometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));torsoGeometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));torsoGeometry.setIndex(indices);torsoGeometry.computeVertexNormals();const torso=new T.Mesh(torsoGeometry,shirt);torso.name='tailored woven uniform shirt';group.add(torso);

 // Structured collar, placket and shirt buttons make the clothing read at cockpit scale.
 function clothPatch(name,points,material){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));geometry.computeVertexNormals();const mesh=new T.Mesh(geometry,material);mesh.material.side=T.DoubleSide;mesh.name=name;group.add(mesh);return mesh;}
 for(const side of [-1,1])clothPatch('folded shirt collar',[[4.969,1.996,-.72+side*.028],[4.986,1.973,-.72+side*.082],[5.007,1.932,-.72+side*.040]],shirt);

 for(let i=0;i<5;i++)ellipsoid(group,'shirt button',[5.022,1.68+i*.047,-.72],[.007,.007,.007],white);
 clothPatch('uniform chest pocket',[[5.023,1.86,-.635],[5.023,1.86,-.565],[5.023,1.803,-.565],[5.023,1.86,-.635],[5.023,1.803,-.565],[5.023,1.803,-.635]],shirt);

 const head=new T.Group();head.name='driver head and facial features';head.position.set(4.91,2.16,-.72);group.add(head);
 function geometry(data){const g=new T.BufferGeometry();for(const [name,key,size] of [['position','position',3],['normal','normal',3],['uv','uv',2]])g.setAttribute(name,new T.Float32BufferAttribute(data[key],size));g.setIndex(data.index);return g;}
 head.position.x=4.88;
 const faceSkin=skin.clone(),eyeMaterial=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.26,clearcoat:.6,clearcoatRoughness:.12});
 const collar=new T.Mesh(new T.CylinderGeometry(.105,.120,.070,32,1,true),shirt);collar.name='fitted fabric neck collar';collar.position.set(4.835,2.008,-.72);collar.scale.z=.82;group.add(collar);
 const Human=humanApi();let face=null,eyes=null;
 if(Human&&Human.head){face=new T.Mesh(geometry(Human.head),faceSkin);face.name='MakeHuman anatomical head and neck';head.add(face);
 eyes=new T.Mesh(geometry(Human.eyes),eyeMaterial);eyes.name='fitted anatomical eye pair';head.add(eyes);}
 else{const ph=new T.Mesh(new T.SphereGeometry(1,16,12),faceSkin);ph.name='head placeholder';ph.position.set(.03,.025,0);ph.scale.set(.104,.118,.102);head.add(ph);} // missing makehuman_head.js degrades, never crashes
 // Styled hair: crown cap, nape, sideburns and eyebrows for a human read at
 // cockpit distance (shared look with tools/touring_driver.js).
 const hairMat=new T.MeshStandardMaterial({color:0x241a12,roughness:.58});
 const hair=new T.Mesh(new T.SphereGeometry(1,24,16,0,Math.PI*2,0,Math.PI*.62),hairMat);hair.name='styled hair crown';hair.position.set(-.030,.025,0);hair.scale.set(.108,.115,.105);head.add(hair);
 ellipsoid(head,'hair nape',[-.102,-.032,0],[.026,.058,.078],hairMat);
 for(const side of[-1,1]){
  ellipsoid(head,'hair sideburn',[.046,.002,side*.093],[.028,.038,.008],hairMat);
  const brow=new T.Mesh(new T.TorusGeometry(.021,.0045,6,12,1.15),hairMat);brow.name='eyebrow';brow.position.set(.080,.027,side*.033);
  brow.rotation.set(Math.PI/2,0,side>0?-.55:.55);head.add(brow);
 }
 const resources=new Set(),maps={},assetState={loaded:0,total:4,errors:[]};let disposed=false,tone='warm';
 const tones={deep:0x674b3e,warm:0xb78e79,light:0xc99f89};
 function selectSkin(id){tone=id;skin.color.setHex(tones[id]);faceSkin.map=maps[id]&&!assetState.errors.includes(id)?maps[id]:null;faceSkin.color.setHex(faceSkin.map?0xffffff:tones[id]);faceSkin.roughness=.64;faceSkin.needsUpdate=true;}
 if(typeof document!=='undefined'){
  const loader=new T.TextureLoader();function load(id,url){const t=loader.load(url,()=>{if(disposed){t.dispose();return;}assetState.loaded++;if(id===tone)selectSkin(tone);},undefined,()=>{if(disposed)return;assetState.errors.push(id);if(id===tone)selectSkin(tone);if(id==='eyes'){eyeMaterial.map=null;eyeMaterial.color.setHex(0x534637);eyeMaterial.needsUpdate=true;}});t.encoding=T.sRGBEncoding;t.anisotropy=2;resources.add(t);return t;}
  for(const id of ['deep','warm','light'])maps[id]=load(id,'/driver-assets/head-'+id+'.jpg');eyeMaterial.map=load('eyes','/driver-assets/eyes-brown.jpg');
  // Original subtle twill normal/roughness detail; no baked lighting on the cloth.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d');if(c){const image=c.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4,v=180+((x+y)%6<2?14:0)+(x%2?4:-4);image.data.set([v,v,v,255],i);}c.putImageData(image,0,0);const fabric=new T.CanvasTexture(canvas);fabric.wrapS=fabric.wrapT=T.RepeatWrapping;fabric.repeat.set(8,6);shirt.bumpMap=fabric;shirt.bumpScale=.00035;shirt.roughnessMap=fabric;trousers.bumpMap=fabric;trousers.bumpScale=.0002;resources.add(fabric);}
 }
 selectSkin(tone);
 const arms=[];for(const side of [-1,1]){const z=-.72+side*.155,knee=v(5.32,1.40,z),ankle=v(5.44,1.17,z);link(group,'uniform thigh',hip.clone().add(v(0,0,side*.105)),knee,.090,.075,trousers);ellipsoid(group,'trouser knee',knee.toArray(),[.085,.075,.078],trousers);link(group,'uniform lower leg',knee,ankle,.074,.046,trousers);ellipsoid(group,'driver shoe',[5.49,1.115,z],[.123,.048,.060],shoe);
  const shoulder=v(4.90,1.945,-.72+side*.195),elbow=v(5.03,1.72,-.72+side*.27),wrist=v(5.22,1.84,-.72+side*.19);
  const upper=link(group,'uniform upper sleeve',shoulder,elbow,.069,.055,shirt),lower=link(group,'driver forearm',elbow,wrist,.047,.033,skin),joint=ellipsoid(group,'elbow',elbow.toArray(),[.052,.052,.052],skin),hand=new T.Group();hand.name='rim gripping hand';group.add(hand);
  ellipsoid(hand,'palm',[0,0,0],[.027,.041,.039],skin);
  for(let f=0;f<4;f++){const points=[];for(let j=0;j<=8;j++){const t=j/8*Math.PI*1.45;points.push(v(.008+Math.sin(t)*.022,-.025+f*.016,Math.cos(t)*.026));}const finger=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),12,.007,6,false),skin);finger.name='curled grip finger';hand.add(finger);}
  ellipsoid(hand,'opposed thumb',[-.016,-.025,-side*.028],[.018,.027,.013],skin);arms.push({side,shoulder,upper,lower,joint,hand});
 }
 // Belt is an illustrative visible restraint, not a crash-tested routing.
 const beltPath=[[4.91,1.99,-.925],[5.025,1.82,-.77],[5.07,1.56,-.555]].map(p=>new T.Vector3(...p));const sash=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(beltPath),24,.018,6,false),belt);sash.name='diagonal driver restraint';group.add(sash);ellipsoid(group,'seat belt buckle',[5.07,1.55,-.55],[.018,.035,.027],metal);
 let visible=true,firstPerson=false,appearance='navy';
 const originalFace=face?new Float32Array(face.geometry.attributes.position.array):new Float32Array(0),lidVertices=[];
 for(let i=0;i<originalFace.length;i+=3){const x=originalFace[i],y=originalFace[i+1],z=originalFace[i+2],dz=Math.abs(z)-.03065,dy=y+.0016;if(x>.057&&Math.abs(dz)<.024&&Math.abs(dy)<.022){const weight=(1-Math.pow(Math.abs(dz)/.024,4))*Math.min(1,(.022-Math.abs(dy))/.010);lidVertices.push({i,y,weight});}}
 let lastBlink=-1;
 const life=(lifeApi()||NO_LIFE).create(s=>{torso.scale.x=1+s.breath*.022;torso.position.x=4.88*(1-torso.scale.x);head.position.y=2.16+s.breath*.0018;head.rotation.set(0,s.yaw,s.pitch);collar.position.y=2.008+s.breath*.0008;
  if(face&&s.blink!==lastBlink){const positions=face.geometry.attributes.position;for(const v of lidVertices)positions.array[v.i+1]=v.y+(-.0016-v.y)*v.weight*s.blink;positions.needsUpdate=true;eyes.visible=s.blink<.78;lastBlink=s.blink;}
 });
 const motionPreference=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null,motionChanged=e=>life.setReducedMotion(e.matches);if(motionPreference){life.setReducedMotion(motionPreference.matches);motionPreference.addEventListener('change',motionChanged);}

 function pose(){cockpit.updateMatrixWorld(true);for(const a of arms){const theta=a.side*1.32+Math.sin(handwheel.rotation.x)*.20;
   const target=new T.Vector3(-.026,.225*Math.cos(theta),.225*Math.sin(theta));target.applyMatrix4(wheelMount.matrixWorld);cockpit.worldToLocal(target);
   // Equal two-bone arm IK with an outward/downward elbow pole.
   const d=new T.Vector3().subVectors(target,a.shoulder),distance=d.length(),direction=d.clone().normalize(),mid=a.shoulder.clone().addScaledVector(direction,distance*.5),pole=v(-.05,-1,a.side*.8);pole.addScaledVector(direction,-pole.dot(direction)).normalize();const h=Math.sqrt(Math.max(0,.275*.275-distance*distance/4)),elbow=mid.addScaledVector(pole,h);
   place(a.upper,a.shoulder,elbow);place(a.lower,elbow,target);a.joint.position.copy(elbow);a.hand.position.copy(target);a.hand.quaternion.copy(wheelMount.quaternion).multiply(new T.Quaternion().setFromAxisAngle(v(1,0,0),-theta));a.hand.userData.gripTarget=target.toArray();
  }group.visible=visible;head.visible=!firstPerson;}
 pose();return {group,head,arms,pose,life,update:life.update,react:life.react,setVisible(on){visible=Boolean(on);pose();return visible;},setFirstPerson(on){firstPerson=Boolean(on);head.visible=!firstPerson;},setAppearance(id){if(!['navy','stone'].includes(id))throw Error('Unknown driver uniform');appearance=id;shirt.color.setHex(id==='navy'?0x294957:0xaaa38b);return id;},setSkin(id){if(!Object.hasOwn(tones,id))throw Error('Unknown skin tone');selectSkin(id);return id;},dispose(){if(disposed)return;disposed=true;if(motionPreference)motionPreference.removeEventListener('change',motionChanged);life.dispose();for(const t of resources)t.dispose();},getState:()=>({driverVisible:visible,driverFirstPerson:firstPerson,driverUniform:appearance,driverSkin:tone,driverAssetState:{...assetState,errors:[...assetState.errors]},driverHeadRevision:Human&&Human.revision!==undefined?Human.revision:null,driverLife:life.getState()})};
}
const api={solveSteering,build};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraScaniaDriver=api;
})(typeof globalThis!=='undefined'?globalThis:this);
